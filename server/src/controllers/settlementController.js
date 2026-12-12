import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { User } from '../models/User.js';
import { emitToTrip } from '../socket/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { calculateMemberBalances } from '../utils/money.js';
import { solveMinimumSettlements } from '../utils/settlementSolver.js';

export const listSettlements = asyncHandler(async (req, res) => {
  const memberships = await TripMember.find({
    userId: req.user._id,
    status: 'active',
  })
    .select('tripId')
    .lean();

  const tripIds = memberships.map((m) => m.tripId);
  if (tripIds.length === 0) {
    return res.status(200).json({
      success: true,
      data: { pending: [], completed: [] },
    });
  }

  const [trips, allMembers, allExpenses, allSettlements] = await Promise.all([
    Trip.find({ _id: { $in: tripIds } }).lean(),
    TripMember.find({ tripId: { $in: tripIds }, status: 'active' })
      .populate('userId', 'name email upiId upiVerified avatarColor')
      .lean(),
    Expense.find({ tripId: { $in: tripIds } }).lean(),
    Settlement.find({ tripId: { $in: tripIds } })
      .populate('fromUserId', 'name email upiId upiVerified avatarColor')
      .populate('toUserId', 'name email upiId upiVerified avatarColor')
      .populate('confirmedBy', 'name email')
      .sort({ completedAt: -1, createdAt: -1 })
      .lean(),
  ]);

  const pending = [];

  for (const trip of trips) {
    const tid = String(trip._id);
    const tripMembers = allMembers.filter((m) => String(m.tripId) === tid);
    const tripExpenses = allExpenses.filter((e) => String(e.tripId) === tid);
    const tripCompleted = allSettlements.filter(
      (s) => String(s.tripId) === tid && s.status === 'completed'
    );

    const memberMeta = new Map();
    const memberIds = [];
    for (const m of tripMembers) {
      const u = m.userId;
      if (!u) continue;
      const uid = String(u._id);
      memberIds.push(uid);
      memberMeta.set(uid, {
        name: u.name,
        email: u.email,
        upiId: u.upiId,
        upiVerified: Boolean(u.upiVerified),
        avatarColor: u.avatarColor || '#FCEAD7',
      });
    }

    const balances = calculateMemberBalances(memberIds, tripExpenses, tripCompleted).map((b) => ({
      ...b,
      ...memberMeta.get(b.userId),
    }));

    const plan = solveMinimumSettlements(balances, tid);
    for (const t of plan.transfers) {
      pending.push({
        ...t,
        tripTitle: trip.title,
        tripTheme: trip.theme,
        settlementVersion: trip.settlementVersion ?? 0,
        isGuaranteedMinimum: plan.isGuaranteedMinimum,
      });
    }
  }

  const tripTitleMap = new Map(trips.map((t) => [String(t._id), t.title]));
  const completed = allSettlements
    .filter((s) => s.status === 'completed')
    .map((s) => ({
      ...s,
      tripTitle: tripTitleMap.get(String(s.tripId)) || 'Trip',
    }));

  res.status(200).json({
    success: true,
    data: { pending, completed },
  });
});

export const confirmSettlement = asyncHandler(async (req, res) => {
  const {
    tripId,
    fromUserId,
    toUserId,
    amountPaise,
    upiRef = '',
    note = '',
    expectedSettlementVersion,
  } = req.body;

  if (fromUserId === toUserId) {
    throw new ApiError(400, 'Payer and recipient cannot be the same member', {
      code: 'INVALID_SETTLEMENT_PARTIES',
    });
  }

  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
  }

  const members = await TripMember.find({ tripId, status: 'active' }).lean();
  const memberRoleMap = new Map(members.map((m) => [String(m.userId), m.role]));

  const requesterId = String(req.user._id);
  const requesterRole = memberRoleMap.get(requesterId);
  if (!requesterRole) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  if (
    requesterRole !== 'organizer' &&
    requesterId !== fromUserId &&
    requesterId !== toUserId
  ) {
    throw new ApiError(
      403,
      'Only the payer, recipient, or trip owner can confirm this settlement.',
      { code: 'FORBIDDEN_SETTLEMENT_CONFIRM' }
    );
  }

  if (!memberRoleMap.has(fromUserId) || !memberRoleMap.has(toUserId)) {
    throw new ApiError(400, 'Both settlement parties must be active trip members', {
      code: 'NON_TRIP_MEMBER',
    });
  }

  // Atomic version-based conflict guard against simultaneous duplicate confirmations
  const versionFilter =
    expectedSettlementVersion !== undefined
      ? { _id: tripId, settlementVersion: expectedSettlementVersion }
      : { _id: tripId };

  const lockedTrip = await Trip.findOneAndUpdate(
    versionFilter,
    { $inc: { settlementVersion: 1 } },
    { new: true }
  );

  if (!lockedTrip) {
    throw new ApiError(
      409,
      'Settlement state was updated by another member. Refresh and verify before confirming.',
      { code: 'CONCURRENT_SETTLEMENT' }
    );
  }

  const [expenses, completedSettlements, recipient] = await Promise.all([
    Expense.find({ tripId }).lean(),
    Settlement.find({ tripId, status: 'completed' }).lean(),
    User.findById(toUserId).select('name upiId upiVerified').lean(),
  ]);

  if (!recipient) {
    throw new ApiError(404, 'Recipient user not found', { code: 'USER_NOT_FOUND' });
  }

  const balances = calculateMemberBalances(
    Array.from(memberRoleMap.keys()),
    expenses,
    completedSettlements
  );

  const fromBal = balances.find((b) => b.userId === fromUserId)?.netPaise ?? 0;
  const toBal = balances.find((b) => b.userId === toUserId)?.netPaise ?? 0;

  if (fromBal >= 0 || -fromBal < amountPaise || toBal <= 0 || toBal < amountPaise) {
    throw new ApiError(
      409,
      'Balances have changed or this payment exceeds the outstanding amount.',
      { code: 'SETTLEMENT_AMOUNT_EXCEEDS_BALANCE' }
    );
  }

  const finalRef =
    upiRef.trim() || `MANUAL-${Math.floor(10000000 + Math.random() * 89999999)}`;

  const settlement = await Settlement.create({
    tripId,
    fromUserId,
    toUserId,
    amountPaise,
    status: 'completed',
    upiId: recipient.upiId,
    upiRef: finalRef,
    note: note.trim(),
    confirmedBy: req.user._id,
    completedAt: new Date(),
    auditTrail: [
      {
        action: 'confirmed',
        actorId: req.user._id,
        actorName: req.user.name,
        note: note.trim() || `Confirmed manual UPI settlement (${finalRef})`,
        timestamp: new Date(),
      },
    ],
  });

  const populated = await settlement.populate([
    { path: 'fromUserId', select: 'name email upiId upiVerified avatarColor' },
    { path: 'toUserId', select: 'name email upiId upiVerified avatarColor' },
    { path: 'confirmedBy', select: 'name email' },
  ]);

  emitToTrip(tripId, 'settlement:confirmed', {
    tripId: String(tripId),
    settlement: populated,
    settlementVersion: lockedTrip.settlementVersion,
    actorId: String(req.user._id),
    actorName: req.user.name,
  });

  res.status(201).json({
    success: true,
    data: {
      settlement: populated,
      settlementVersion: lockedTrip.settlementVersion,
    },
  });
});
