import crypto from 'crypto';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { User } from '../models/User.js';
import { Expense } from '../models/Expense.js';
import { Notification } from '../models/Notification.js';
import { Settlement } from '../models/Settlement.js';
import { emitToTrip, evictTripRoom, evictUserFromTripRoom } from '../socket/index.js';
import { notifyActiveTripMembers } from '../utils/notifications.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { calculateMemberBalances } from '../utils/money.js';
import { solveMinimumSettlements } from '../utils/settlementSolver.js';
import { signInviteToken } from '../utils/auth.js';
import { buildLedgerMembers } from '../utils/tripLedger.js';
import { env } from '../config/env.js';

export const createTrip = asyncHandler(async (req, res) => {
  const {
    title,
    subtitle,
    location = '',
    budgetPaise = 0,
    currency = 'INR',
    theme,
    illustration,
    category,
    dateRange,
    memberIds = [],
    memberEmails = [],
  } = req.body;

  const createdBy = String(req.user._id);

  let resolvedEmailIds = [];
  if (memberEmails.length > 0) {
    const emailUsers = await User.find({ email: { $in: memberEmails } }).select('_id email');
    if (emailUsers.length !== memberEmails.length) {
      throw new ApiError(404, 'One or more invited email addresses have no Trip Split account yet', {
        code: 'USER_NOT_FOUND',
      });
    }
    resolvedEmailIds = emailUsers.map((u) => String(u._id));
  }

  const uniqueUserIds = Array.from(new Set([createdBy, ...memberIds, ...resolvedEmailIds]));
  const existingUsers = await User.find({ _id: { $in: uniqueUserIds } }).select('_id');
  if (existingUsers.length !== uniqueUserIds.length) {
    throw new ApiError(404, 'One or more referenced users were not found', {
      code: 'USER_NOT_FOUND',
    });
  }

  const trip = await Trip.create({
    title,
    subtitle,
    location,
    budgetPaise,
    currency,
    theme,
    illustration,
    category,
    dateRange,
    createdBy,
  });

  const memberDocs = uniqueUserIds.map((uid) => ({
    tripId: trip._id,
    userId: uid,
    role: uid === createdBy ? 'organizer' : 'member',
  }));
  await TripMember.insertMany(memberDocs);

  const members = await TripMember.find({ tripId: trip._id, status: 'active' }).populate(
    'userId',
    'name email upiId avatarColor'
  );

  const inviteToken = signInviteToken(trip);

  res.status(201).json({
    success: true,
    data: {
      trip,
      members,
      currentUserRole: 'organizer',
      inviteToken,
      inviteUrl: `${env.CLIENT_ORIGIN}/invite/${inviteToken}`,
    },
  });
});

export const listTrips = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const memberships = await TripMember.find({
    userId: req.user._id,
    status: 'active',
  })
    .select('tripId role')
    .lean();

  const roleMap = new Map(memberships.map((m) => [String(m.tripId), m.role]));
  const filter = {
    _id: { $in: memberships.map((m) => m.tripId) },
  };
  if (status) filter.status = status;

  let query = Trip.find(filter).sort({ createdAt: -1 });
  let totalCount = null;
  if (page !== undefined || limit !== undefined) {
    const safeLimit = Number(limit) || 50;
    const safePage = Number(page) || 1;
    totalCount = await Trip.countDocuments(filter);
    query = query.skip((safePage - 1) * safeLimit).limit(safeLimit);
  }

  const trips = await query.lean();
  const tripIds = trips.map((t) => t._id);

  const [members, expenses] = await Promise.all([
    TripMember.find({ tripId: { $in: tripIds }, status: 'active' })
      .populate('userId', 'name email upiId avatarColor')
      .lean(),
    Expense.find({ tripId: { $in: tripIds } }).lean(),
  ]);

  const enriched = trips.map((trip) => {
    const tid = String(trip._id);
    const tripMembers = members.filter((m) => String(m.tripId) === tid);
    const tripExpenses = expenses.filter((e) => String(e.tripId) === tid);
    const totalSpentPaise = tripExpenses.reduce((acc, e) => acc + e.amountPaise, 0);
    return {
      ...trip,
      currentUserRole: roleMap.get(tid) || 'member',
      inviteToken: trip.inviteEnabled ? signInviteToken(trip) : null,
      members: tripMembers,
      expenseCount: tripExpenses.length,
      totalSpentPaise,
    };
  });

  res.status(200).json({
    success: true,
    data: enriched,
    ...(totalCount !== null
      ? {
          pagination: {
            total: totalCount,
            page: Number(page) || 1,
            limit: Number(limit) || 50,
            hasMore: ((Number(page) || 1) * (Number(limit) || 50)) < totalCount,
          },
        }
      : {}),
  });
});

async function buildTripFinancialSnapshot(tripId) {
  const [allMembers, expenses, settlements] = await Promise.all([
    TripMember.find({ tripId })
      .populate('userId', 'name email upiId avatarColor')
      .lean(),
    Expense.find({ tripId })
      .populate('paidBy', 'name email upiId avatarColor')
      .populate('splits.userId', 'name email upiId avatarColor')
      .sort({ expenseDate: -1, createdAt: -1 })
      .lean(),
    Settlement.find({ tripId })
      .populate('fromUserId', 'name email upiId avatarColor')
      .populate('toUserId', 'name email upiId avatarColor')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const members = allMembers.filter((m) => m.status === 'active');
  const completedSettlements = settlements.filter((s) => s.status === 'completed');
  const { memberIds, memberMetaMap } = buildLedgerMembers(
    allMembers,
    expenses,
    completedSettlements
  );

  const rawBalances = calculateMemberBalances(memberIds, expenses, completedSettlements);
  const balances = rawBalances.map((b) => ({
    ...b,
    ...memberMetaMap.get(b.userId),
  }));

  const settlementPlan = solveMinimumSettlements(balances, String(tripId));
  const totalSpentPaise = expenses.reduce((acc, e) => acc + e.amountPaise, 0);
  const totalZeroSumCheckPaise = balances.reduce((acc, b) => acc + b.netPaise, 0);

  return {
    members,
    expenses,
    settlements,
    totalSpentPaise,
    balances,
    balanceSummary: {
      totalSpentPaise,
      totalZeroSumCheckPaise,
      memberCount: balances.length,
      creditorCount: balances.filter((b) => b.netPaise > 0).length,
      debtorCount: balances.filter((b) => b.netPaise < 0).length,
      settledCount: balances.filter((b) => b.netPaise === 0).length,
    },
    settlementPlan,
  };
}

export const getTripById = asyncHandler(async (req, res) => {
  const { tripId } = req.params;
  const trip = req.trip.toObject();
  const snapshot = await buildTripFinancialSnapshot(tripId);
  const inviteToken = trip.inviteEnabled ? signInviteToken(trip) : null;

  res.status(200).json({
    success: true,
    data: {
      trip,
      currentUserRole: req.tripMembership.role,
      inviteToken,
      inviteUrl: inviteToken ? `${env.CLIENT_ORIGIN}/invite/${inviteToken}` : null,
      ...snapshot,
    },
  });
});

export const getTripSettlementPlan = asyncHandler(async (req, res) => {
  const { tripId } = req.params;
  const snapshot = await buildTripFinancialSnapshot(tripId);

  res.status(200).json({
    success: true,
    data: {
      tripId,
      balances: snapshot.balances,
      balanceSummary: snapshot.balanceSummary,
      settlementPlan: snapshot.settlementPlan,
    },
  });
});

export const updateTrip = asyncHandler(async (req, res) => {
  const { tripId } = req.params;
  const trip = await Trip.findByIdAndUpdate(
    tripId,
    { $set: req.body },
    { new: true, runValidators: true }
  );

  if (!trip) {
    throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
  }

  res.status(200).json({
    success: true,
    data: trip,
  });
});

export const deleteTrip = asyncHandler(async (req, res) => {
  const { tripId } = req.params;
  const trip = await Trip.findByIdAndDelete(tripId);
  if (!trip) {
    throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
  }

  await Promise.all([
    TripMember.deleteMany({ tripId }),
    Expense.deleteMany({ tripId }),
    Settlement.deleteMany({ tripId }),
    Notification.deleteMany({ tripId }),
  ]);

  await evictTripRoom(tripId);

  res.status(200).json({
    success: true,
    data: { deletedTripId: tripId },
  });
});

export const addTripMember = asyncHandler(async (req, res) => {
  const { tripId } = req.params;
  const { userId, email, role = 'member' } = req.body;

  const targetUser = userId
    ? await User.findById(userId).select('_id')
    : await User.findOne({ email }).select('_id');

  if (!targetUser) {
    throw new ApiError(404, 'User not found with that email or ID', {
      code: 'USER_NOT_FOUND',
    });
  }

  const existing = await TripMember.findOne({
    tripId,
    userId: targetUser._id,
  });

  if (existing && existing.status === 'active') {
    throw new ApiError(409, 'User is already a member of this trip', {
      code: 'DUPLICATE_KEY',
    });
  }

  let member;
  if (existing && existing.status === 'left') {
    existing.status = 'active';
    existing.role = role;
    existing.joinedAt = new Date();
    member = await existing.save();
  } else {
    member = await TripMember.create({
      tripId,
      userId: targetUser._id,
      role,
    });
  }

  const populated = await member.populate('userId', 'name email upiId avatarColor');

  const tripDoc = await Trip.findById(tripId).select('title').lean();
  const joinedName = populated.userId?.name || 'A new traveler';
  await notifyActiveTripMembers({
    tripId,
    actorId: req.user._id,
    category: 'member_joined',
    title: `Member joined ${tripDoc?.title || 'trip'}`,
    message: `${joinedName} was added to ${tripDoc?.title || 'the trip'}.`,
    metadata: { tripId: String(tripId), memberUserId: String(targetUser._id) },
  }).catch(() => {});

  emitToTrip(tripId, 'trip:member_updated', {
    tripId: String(tripId),
    actorId: String(req.user._id),
  });

  res.status(201).json({
    success: true,
    data: populated,
  });
});

export const removeTripMember = asyncHandler(async (req, res) => {
  const { tripId, memberUserId } = req.params;
  const requesterMembership = req.tripMembership;

  const isSelfRemoval = String(req.user._id) === String(memberUserId);
  if (!isSelfRemoval && requesterMembership.role !== 'organizer') {
    throw new ApiError(403, 'Only the trip owner can remove other members', {
      code: 'FORBIDDEN_INSUFFICIENT_ROLE',
    });
  }

  const targetMembership = await TripMember.findOne({
    tripId,
    userId: memberUserId,
    status: 'active',
  });

  if (!targetMembership) {
    throw new ApiError(404, 'Member not found in this trip', {
      code: 'MEMBER_NOT_FOUND',
    });
  }

  if (targetMembership.role === 'organizer') {
    throw new ApiError(
      400,
      'Trip owner cannot be removed. Delete the trip instead.',
      { code: 'CANNOT_REMOVE_ORGANIZER' }
    );
  }

  targetMembership.status = 'left';
  await targetMembership.save();

  await evictUserFromTripRoom(tripId, memberUserId);
  emitToTrip(tripId, 'trip:member_updated', {
    tripId: String(tripId),
    action: 'removed',
    userId: String(memberUserId),
  });

  res.status(200).json({
    success: true,
    data: {
      removedUserId: memberUserId,
      tripId,
    },
  });
});

export const manageTripInvite = asyncHandler(async (req, res) => {
  const trip = req.trip;
  const { regenerate = false, inviteEnabled, expiresInDays } = req.body;

  if (regenerate) {
    trip.inviteCode = crypto.randomBytes(6).toString('hex').toUpperCase();
    trip.inviteEnabled = true;
  }

  if (inviteEnabled !== undefined) {
    trip.inviteEnabled = inviteEnabled;
  }

  if (regenerate || expiresInDays !== undefined) {
    const days = expiresInDays ?? 7;
    trip.inviteExpiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  await trip.save();
  const inviteToken = trip.inviteEnabled ? signInviteToken(trip) : null;

  res.status(200).json({
    success: true,
    data: {
      inviteEnabled: trip.inviteEnabled,
      inviteExpiresAt: trip.inviteExpiresAt,
      inviteToken,
      inviteUrl: inviteToken ? `${env.CLIENT_ORIGIN}/invite/${inviteToken}` : null,
    },
  });
});
