import { Expense } from '../models/Expense.js';
import { Notification } from '../models/Notification.js';
import { Settlement } from '../models/Settlement.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { User } from '../models/User.js';
import { emitToTrip } from '../socket/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { calculateMemberBalances } from '../utils/money.js';
import { dispatchNotifications } from '../utils/notifications.js';
import { solveMinimumSettlements } from '../utils/settlementSolver.js';
import { buildLedgerMembers } from '../utils/tripLedger.js';

export const REMINDER_COOLDOWN_MS = 6 * 60 * 60 * 1000;

const SETTLEMENT_POPULATE = [
  { path: 'fromUserId', select: 'name email upiId upiVerified avatarColor' },
  { path: 'toUserId', select: 'name email upiId upiVerified avatarColor' },
  { path: 'confirmedBy', select: 'name email' },
  { path: 'initiatedBy', select: 'name email' },
  { path: 'submittedBy', select: 'name email' },
  { path: 'verifiedBy', select: 'name email' },
  { path: 'cancelledBy', select: 'name email' },
];

function formatRupeesLabel(paise) {
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

async function loadValidatedSettlementLedger({ tripId, fromUserId, toUserId, amountPaise }) {
  const [trip, allMembers, expenses, completedSettlements, recipient] = await Promise.all([
    Trip.findById(tripId),
    TripMember.find({ tripId }).lean(),
    Expense.find({ tripId }).lean(),
    Settlement.find({ tripId, status: 'completed' }).lean(),
    User.findById(toUserId).select('name upiId upiVerified notifyOnSettlement').lean(),
  ]);

  if (!trip) {
    throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
  }
  if (!recipient) {
    throw new ApiError(404, 'Recipient user not found', { code: 'USER_NOT_FOUND' });
  }

  const knownMemberIds = new Set(allMembers.map((m) => String(m.userId)));
  if (!knownMemberIds.has(String(fromUserId)) || !knownMemberIds.has(String(toUserId))) {
    throw new ApiError(400, 'Both settlement parties must belong to this trip', {
      code: 'NON_TRIP_MEMBER',
    });
  }

  const { memberIds } = buildLedgerMembers(allMembers, expenses, completedSettlements);
  const balances = calculateMemberBalances(memberIds, expenses, completedSettlements);

  const fromBal = balances.find((b) => b.userId === String(fromUserId))?.netPaise ?? 0;
  const toBal = balances.find((b) => b.userId === String(toUserId))?.netPaise ?? 0;

  if (fromBal >= 0 || -fromBal < amountPaise || toBal <= 0 || toBal < amountPaise) {
    throw new ApiError(
      409,
      'Balances have changed or this payment exceeds the outstanding amount.',
      { code: 'SETTLEMENT_AMOUNT_EXCEEDS_BALANCE' }
    );
  }

  return { trip, allMembers, recipient, fromBal, toBal };
}

export const listSettlements = asyncHandler(async (req, res) => {
  const { tripId: queryTripId, status, memberId, fromDate, toDate } = req.query || {};

  const memberships = await TripMember.find({
    userId: req.user._id,
    status: 'active',
  })
    .select('tripId')
    .lean();

  const authorizedTripIds = memberships.map((m) => m.tripId);
  let scopedTripIds = authorizedTripIds;
  if (queryTripId) {
    const allowed = authorizedTripIds.some((id) => String(id) === String(queryTripId));
    if (!allowed) {
      throw new ApiError(403, 'You are not a member of this trip.', {
        code: 'FORBIDDEN_NOT_MEMBER',
      });
    }
    scopedTripIds = [queryTripId];
  } else if (authorizedTripIds.length === 0) {
    return res.status(200).json({
      success: true,
      data: { pending: [], completed: [], history: [], reminderStatus: {} },
    });
  }

  const [trips, allMembers, allExpenses, allTripCompleted, filteredSettlements, recentReminders] =
    await Promise.all([
      Trip.find({ _id: { $in: scopedTripIds } }).lean(),
      TripMember.find({ tripId: { $in: scopedTripIds } })
        .populate('userId', 'name email upiId upiVerified avatarColor')
        .lean(),
      Expense.find({ tripId: { $in: scopedTripIds } })
        .populate('paidBy', 'name email upiId upiVerified avatarColor')
        .populate('splits.userId', 'name email upiId upiVerified avatarColor')
        .lean(),
      Settlement.find({ tripId: { $in: scopedTripIds }, status: 'completed' }).lean(),
      (() => {
        const filter = { tripId: { $in: scopedTripIds } };
        if (status && status !== 'all') {
          filter.status = status;
        }
        if (memberId) {
          filter.$or = [{ fromUserId: memberId }, { toUserId: memberId }];
        }
        if (fromDate || toDate) {
          filter.createdAt = {};
          if (fromDate) filter.createdAt.$gte = new Date(`${fromDate}T00:00:00.000Z`);
          if (toDate) filter.createdAt.$lte = new Date(`${toDate}T23:59:59.999Z`);
        }
        return Settlement.find(filter)
          .populate(SETTLEMENT_POPULATE)
          .sort({ updatedAt: -1, createdAt: -1 })
          .lean();
      })(),
      Notification.find({
        tripId: { $in: scopedTripIds },
        category: 'payment_reminder',
        createdAt: { $gte: new Date(Date.now() - REMINDER_COOLDOWN_MS) },
      })
        .select('tripId userId actorId createdAt metadata')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

  const pending = [];

  for (const trip of trips) {
    const tid = String(trip._id);
    const tripMembers = allMembers.filter((m) => String(m.tripId) === tid);
    const tripExpenses = allExpenses.filter((e) => String(e.tripId) === tid);
    const tripCompleted = allTripCompleted.filter((s) => String(s.tripId) === tid);

    const { memberIds, memberMetaMap } = buildLedgerMembers(
      tripMembers,
      tripExpenses,
      tripCompleted
    );

    const balances = calculateMemberBalances(memberIds, tripExpenses, tripCompleted).map((b) => ({
      ...b,
      ...memberMetaMap.get(b.userId),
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
  const history = filteredSettlements.map((s) => ({
    ...s,
    tripTitle: tripTitleMap.get(String(s.tripId)) || 'Trip',
  }));

  const completed = history.filter((s) => s.status === 'completed');

  const reminderStatus = {};
  for (const r of recentReminders) {
    const toUid = r.metadata?.toUserId || (r.actorId ? String(r.actorId) : '');
    const key = `${String(r.tripId)}:${String(r.userId)}:${toUid}`;
    if (!reminderStatus[key]) {
      const ts = new Date(r.createdAt).getTime();
      reminderStatus[key] = {
        lastRemindedAt: r.createdAt,
        cooldownEndsAt: new Date(ts + REMINDER_COOLDOWN_MS).toISOString(),
      };
    }
  }

  res.status(200).json({
    success: true,
    data: { pending, completed, history, reminderStatus },
  });
});

export const initiateSettlement = asyncHandler(async (req, res) => {
  const { tripId, fromUserId, toUserId, amountPaise, note = '', expectedSettlementVersion } =
    req.body;

  if (fromUserId === toUserId) {
    throw new ApiError(400, 'Payer and recipient cannot be the same member', {
      code: 'INVALID_SETTLEMENT_PARTIES',
    });
  }

  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
  }

  const requesterMembership = await TripMember.findOne({
    tripId,
    userId: req.user._id,
    status: 'active',
  }).lean();

  if (!requesterMembership) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  const requesterId = String(req.user._id);
  if (requesterId !== String(fromUserId) && requesterMembership.role !== 'organizer') {
    throw new ApiError(
      403,
      'Only the payer or trip owner can start a pending UPI settlement.',
      { code: 'FORBIDDEN_SETTLEMENT_INITIATE' }
    );
  }

  if (
    expectedSettlementVersion !== undefined &&
    expectedSettlementVersion !== (trip.settlementVersion ?? 0)
  ) {
    throw new ApiError(
      409,
      'Settlement state was updated by another member. Refresh and try again.',
      { code: 'CONCURRENT_SETTLEMENT' }
    );
  }

  const { recipient } = await loadValidatedSettlementLedger({
    tripId,
    fromUserId,
    toUserId,
    amountPaise,
  });

  const existingOpen = await Settlement.findOne({
    tripId,
    fromUserId,
    toUserId,
    status: { $in: ['pending', 'awaiting_verification'] },
  }).lean();

  if (existingOpen) {
    throw new ApiError(
      409,
      'A pending settlement request between these members is already open. Submit proof or cancel the existing request first.',
      { code: 'DUPLICATE_SETTLEMENT_REQUEST' }
    );
  }

  const settlement = await Settlement.create({
    tripId,
    fromUserId,
    toUserId,
    amountPaise,
    status: 'pending',
    paymentMethod: 'upi',
    upiId: recipient.upiId,
    upiRef: '',
    note: note.trim(),
    initiatedBy: req.user._id,
    completedAt: null,
    auditTrail: [
      {
        action: 'initiated',
        actorId: req.user._id,
        actorName: req.user.name,
        note: note.trim() || 'Started UPI payment handoff (awaiting transfer & reference)',
        timestamp: new Date(),
      },
    ],
  });

  const populated = await settlement.populate(SETTLEMENT_POPULATE);

  emitToTrip(tripId, 'settlement:updated', {
    tripId: String(tripId),
    settlement: populated,
    action: 'initiated',
    actorId: requesterId,
    actorName: req.user.name,
  });

  await dispatchNotifications({
    recipientIds: [toUserId],
    tripId,
    actorId: req.user._id,
    category: 'settlement_requested',
    title: `Settlement started on ${trip.title}`,
    message: `${req.user.name} opened a UPI handoff of ${formatRupeesLabel(amountPaise)} to you (pending reference).`,
    metadata: { tripId: String(tripId), settlementId: String(settlement._id), amountPaise },
  }).catch(() => {});

  res.status(201).json({
    success: true,
    data: { settlement: populated },
  });
});

export const submitSettlementProof = asyncHandler(async (req, res) => {
  const { settlementId } = req.params;
  const { upiRef, note = '' } = req.body;

  const settlement = await Settlement.findById(settlementId);
  if (!settlement) {
    throw new ApiError(404, 'Settlement record not found', { code: 'SETTLEMENT_NOT_FOUND' });
  }

  const trip = await Trip.findById(settlement.tripId).select('title').lean();
  const membership = await TripMember.findOne({
    tripId: settlement.tripId,
    userId: req.user._id,
    status: 'active',
  }).lean();

  if (!membership) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  const requesterId = String(req.user._id);
  if (requesterId !== String(settlement.fromUserId) && membership.role !== 'organizer') {
    throw new ApiError(403, 'Only the payer or trip owner can submit payment reference details.', {
      code: 'FORBIDDEN_SETTLEMENT_SUBMIT',
    });
  }

  if (!['pending', 'disputed'].includes(settlement.status)) {
    throw new ApiError(
      409,
      `Cannot submit proof for a settlement in "${settlement.status}" state.`,
      { code: 'INVALID_SETTLEMENT_STATE' }
    );
  }

  settlement.status = 'awaiting_verification';
  settlement.upiRef = upiRef.trim();
  if (note.trim()) settlement.note = note.trim();
  settlement.disputeReason = '';
  settlement.submittedBy = req.user._id;
  settlement.submittedAt = new Date();
  settlement.auditTrail.push({
    action: 'proof_submitted',
    actorId: req.user._id,
    actorName: req.user.name,
    note: `Submitted UPI Ref ${settlement.upiRef}${note.trim() ? ` — ${note.trim()}` : ''}`,
    timestamp: new Date(),
  });

  await settlement.save();
  const populated = await settlement.populate(SETTLEMENT_POPULATE);

  emitToTrip(settlement.tripId, 'settlement:updated', {
    tripId: String(settlement.tripId),
    settlement: populated,
    action: 'proof_submitted',
    actorId: requesterId,
    actorName: req.user.name,
  });

  await dispatchNotifications({
    recipientIds: [String(settlement.toUserId)],
    tripId: settlement.tripId,
    actorId: req.user._id,
    category: 'settlement_requested',
    title: `Verify UPI payment on ${trip?.title || 'trip'}`,
    message: `${req.user.name} submitted UPI Ref ${settlement.upiRef} for ${formatRupeesLabel(settlement.amountPaise)}. Please confirm receipt.`,
    metadata: {
      tripId: String(settlement.tripId),
      settlementId: String(settlement._id),
      amountPaise: settlement.amountPaise,
    },
  }).catch(() => {});

  res.status(200).json({
    success: true,
    data: { settlement: populated },
  });
});

export const verifySettlement = asyncHandler(async (req, res) => {
  const { settlementId } = req.params;
  const { decision, disputeReason = '', note = '', expectedSettlementVersion } = req.body;

  const settlement = await Settlement.findById(settlementId);
  if (!settlement) {
    throw new ApiError(404, 'Settlement record not found', { code: 'SETTLEMENT_NOT_FOUND' });
  }

  const allMembers = await TripMember.find({ tripId: settlement.tripId }).lean();
  const activeMap = new Map(
    allMembers.filter((m) => m.status === 'active').map((m) => [String(m.userId), m.role])
  );
  const requesterId = String(req.user._id);
  const requesterRole = activeMap.get(requesterId);

  if (!requesterRole) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  const recipientIsActive = activeMap.has(String(settlement.toUserId));
  const isRecipient = requesterId === String(settlement.toUserId);
  const canVerifyAsOrganizerFallback = !recipientIsActive && requesterRole === 'organizer';

  if (!isRecipient && !canVerifyAsOrganizerFallback) {
    throw new ApiError(
      403,
      'Only the payment recipient can verify or dispute this transfer.',
      { code: 'FORBIDDEN_SETTLEMENT_VERIFY' }
    );
  }

  if (!['pending', 'awaiting_verification'].includes(settlement.status)) {
    throw new ApiError(
      409,
      `Settlement is already "${settlement.status}" and cannot be verified again.`,
      { code: 'INVALID_SETTLEMENT_STATE' }
    );
  }

  const tripDoc = await Trip.findById(settlement.tripId).select('title settlementVersion');
  if (!tripDoc) {
    throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
  }

  if (decision === 'dispute') {
    settlement.status = 'disputed';
    settlement.disputeReason = disputeReason.trim();
    settlement.disputedAt = new Date();
    settlement.verifiedBy = req.user._id;
    settlement.auditTrail.push({
      action: 'disputed',
      actorId: req.user._id,
      actorName: req.user.name,
      note: `Disputed by recipient: ${disputeReason.trim()}`,
      timestamp: new Date(),
    });
    await settlement.save();
    const populated = await settlement.populate(SETTLEMENT_POPULATE);

    emitToTrip(settlement.tripId, 'settlement:updated', {
      tripId: String(settlement.tripId),
      settlement: populated,
      action: 'disputed',
      actorId: requesterId,
      actorName: req.user.name,
    });

    await dispatchNotifications({
      recipientIds: [String(settlement.fromUserId)],
      tripId: settlement.tripId,
      actorId: req.user._id,
      category: 'settlement_disputed',
      title: `Payment disputed on ${tripDoc.title}`,
      message: `${req.user.name} disputed your ${formatRupeesLabel(settlement.amountPaise)} settlement: "${disputeReason.trim()}".`,
      metadata: {
        tripId: String(settlement.tripId),
        settlementId: String(settlement._id),
      },
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      data: { settlement: populated, settlementVersion: tripDoc.settlementVersion ?? 0 },
    });
  }

  // Approve -> atomically validate balance, increment settlementVersion, and confirm
  if (
    expectedSettlementVersion !== undefined &&
    expectedSettlementVersion !== (tripDoc.settlementVersion ?? 0)
  ) {
    throw new ApiError(
      409,
      'Settlement state was updated by another member. Refresh before approving.',
      { code: 'CONCURRENT_SETTLEMENT' }
    );
  }

  const observedVersion =
    expectedSettlementVersion !== undefined
      ? expectedSettlementVersion
      : tripDoc.settlementVersion ?? 0;

  await loadValidatedSettlementLedger({
    tripId: settlement.tripId,
    fromUserId: settlement.fromUserId,
    toUserId: settlement.toUserId,
    amountPaise: settlement.amountPaise,
  });

  const lockedTrip = await Trip.findOneAndUpdate(
    { _id: settlement.tripId, settlementVersion: observedVersion },
    { $inc: { settlementVersion: 1 } },
    { new: true }
  );

  if (!lockedTrip) {
    throw new ApiError(
      409,
      'Settlement state was updated by another member. Refresh before approving.',
      { code: 'CONCURRENT_SETTLEMENT' }
    );
  }

  try {
    settlement.status = 'completed';
    settlement.verifiedBy = req.user._id;
    settlement.confirmedBy = req.user._id;
    settlement.completedAt = new Date();
    if (note.trim()) settlement.note = note.trim();
    settlement.auditTrail.push({
      action: 'confirmed',
      actorId: req.user._id,
      actorName: req.user.name,
      note:
        note.trim() ||
        `Verified receipt (${settlement.upiRef || 'UPI handoff'})`,
      timestamp: new Date(),
    });
    await settlement.save();
  } catch (err) {
    await Trip.updateOne({ _id: settlement.tripId }, { $inc: { settlementVersion: -1 } }).catch(
      () => {}
    );
    throw err;
  }

  const populated = await settlement.populate(SETTLEMENT_POPULATE);

  emitToTrip(settlement.tripId, 'settlement:confirmed', {
    tripId: String(settlement.tripId),
    settlement: populated,
    settlementVersion: lockedTrip.settlementVersion,
    actorId: requesterId,
    actorName: req.user.name,
  });
  emitToTrip(settlement.tripId, 'settlement:updated', {
    tripId: String(settlement.tripId),
    settlement: populated,
    action: 'confirmed',
    actorId: requesterId,
    actorName: req.user.name,
  });

  await dispatchNotifications({
    recipientIds: [String(settlement.fromUserId)],
    tripId: settlement.tripId,
    actorId: req.user._id,
    category: 'settlement_confirmed',
    title: `Settlement confirmed on ${tripDoc.title}`,
    message: `${req.user.name} confirmed receipt of ${formatRupeesLabel(settlement.amountPaise)}.`,
    metadata: {
      tripId: String(settlement.tripId),
      settlementId: String(settlement._id),
      amountPaise: settlement.amountPaise,
    },
  }).catch(() => {});

  res.status(200).json({
    success: true,
    data: {
      settlement: populated,
      settlementVersion: lockedTrip.settlementVersion,
    },
  });
});

export const cancelSettlement = asyncHandler(async (req, res) => {
  const { settlementId } = req.params;
  const { note = '' } = req.body || {};

  const settlement = await Settlement.findById(settlementId);
  if (!settlement) {
    throw new ApiError(404, 'Settlement record not found', { code: 'SETTLEMENT_NOT_FOUND' });
  }

  const membership = await TripMember.findOne({
    tripId: settlement.tripId,
    userId: req.user._id,
    status: 'active',
  }).lean();

  if (!membership) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  const requesterId = String(req.user._id);
  const canCancel =
    requesterId === String(settlement.fromUserId) ||
    requesterId === String(settlement.initiatedBy) ||
    membership.role === 'organizer';

  if (!canCancel) {
    throw new ApiError(403, 'Only the payer or trip owner can cancel this settlement.', {
      code: 'FORBIDDEN_SETTLEMENT_CANCEL',
    });
  }

  if (!['pending', 'awaiting_verification', 'disputed'].includes(settlement.status)) {
    throw new ApiError(
      409,
      `Cannot cancel a settlement in "${settlement.status}" state.`,
      { code: 'INVALID_SETTLEMENT_STATE' }
    );
  }

  settlement.status = 'cancelled';
  settlement.cancelledBy = req.user._id;
  settlement.cancelledAt = new Date();
  settlement.auditTrail.push({
    action: 'cancelled',
    actorId: req.user._id,
    actorName: req.user.name,
    note: note.trim() || 'Settlement request cancelled before completion',
    timestamp: new Date(),
  });

  await settlement.save();
  const populated = await settlement.populate(SETTLEMENT_POPULATE);

  emitToTrip(settlement.tripId, 'settlement:updated', {
    tripId: String(settlement.tripId),
    settlement: populated,
    action: 'cancelled',
    actorId: requesterId,
    actorName: req.user.name,
  });

  res.status(200).json({
    success: true,
    data: { settlement: populated },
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

  const requesterMembership = await TripMember.findOne({
    tripId,
    userId: req.user._id,
    status: 'active',
  }).lean();

  if (!requesterMembership) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  const requesterId = String(req.user._id);
  if (
    requesterMembership.role !== 'organizer' &&
    requesterId !== String(fromUserId) &&
    requesterId !== String(toUserId)
  ) {
    throw new ApiError(
      403,
      'Only the payer, recipient, or trip owner can confirm this settlement.',
      { code: 'FORBIDDEN_SETTLEMENT_CONFIRM' }
    );
  }

  if (
    expectedSettlementVersion !== undefined &&
    expectedSettlementVersion !== (trip.settlementVersion ?? 0)
  ) {
    throw new ApiError(
      409,
      'Settlement state was updated by another member. Refresh and verify before confirming.',
      { code: 'CONCURRENT_SETTLEMENT' }
    );
  }

  const { recipient } = await loadValidatedSettlementLedger({
    tripId,
    fromUserId,
    toUserId,
    amountPaise,
  });

  const observedVersion =
    expectedSettlementVersion !== undefined
      ? expectedSettlementVersion
      : trip.settlementVersion ?? 0;

  // Atomic compare-and-swap version bump prevents simultaneous duplicate confirmations
  const lockedTrip = await Trip.findOneAndUpdate(
    { _id: tripId, settlementVersion: observedVersion },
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

  const finalRef =
    upiRef.trim() || `MANUAL-${Math.floor(10000000 + Math.random() * 89999999)}`;

  let settlement;
  try {
    settlement = await Settlement.create({
      tripId,
      fromUserId,
      toUserId,
      amountPaise,
      status: 'completed',
      paymentMethod: 'manual',
      upiId: recipient.upiId,
      upiRef: finalRef,
      note: note.trim(),
      confirmedBy: req.user._id,
      verifiedBy: req.user._id,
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
  } catch (err) {
    await Trip.updateOne({ _id: tripId }, { $inc: { settlementVersion: -1 } }).catch(() => {});
    throw err;
  }

  const populated = await settlement.populate(SETTLEMENT_POPULATE);

  emitToTrip(tripId, 'settlement:confirmed', {
    tripId: String(tripId),
    settlement: populated,
    settlementVersion: lockedTrip.settlementVersion,
    actorId: requesterId,
    actorName: req.user.name,
  });

  const counterpartyId = requesterId === String(fromUserId) ? toUserId : fromUserId;
  await dispatchNotifications({
    recipientIds: [String(counterpartyId)],
    tripId,
    actorId: req.user._id,
    category: 'settlement_confirmed',
    title: `Settlement recorded on ${trip.title}`,
    message: `${req.user.name} confirmed a ${formatRupeesLabel(amountPaise)} UPI settlement (Ref: ${finalRef}).`,
    metadata: { tripId: String(tripId), settlementId: String(settlement._id), amountPaise },
  }).catch(() => {});

  res.status(201).json({
    success: true,
    data: {
      settlement: populated,
      settlementVersion: lockedTrip.settlementVersion,
    },
  });
});

export const sendPaymentReminder = asyncHandler(async (req, res) => {
  const { tripId, fromUserId, toUserId, amountPaise, message = '' } = req.body;

  if (fromUserId === toUserId) {
    throw new ApiError(400, 'Debtor and recipient cannot be the same user', {
      code: 'INVALID_REMINDER_PARTIES',
    });
  }

  const { trip, allMembers, recipient } = await loadValidatedSettlementLedger({
    tripId,
    fromUserId,
    toUserId,
    amountPaise,
  });

  const activeMembers = allMembers.filter((m) => m.status === 'active');
  const activeRoleMap = new Map(activeMembers.map((m) => [String(m.userId), m.role]));
  const requesterId = String(req.user._id);
  const requesterRole = activeRoleMap.get(requesterId);

  if (!requesterRole) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  if (requesterId !== String(toUserId) && requesterRole !== 'organizer') {
    throw new ApiError(
      403,
      'Only the person owed money or the trip owner can send a payment reminder.',
      { code: 'FORBIDDEN_REMINDER' }
    );
  }

  if (!activeRoleMap.has(String(fromUserId))) {
    throw new ApiError(400, 'This traveler is no longer an active member of the trip.', {
      code: 'RECIPIENT_INACTIVE',
    });
  }

  const dedupeKey = `remind:${String(tripId)}:${String(fromUserId)}:${String(toUserId)}`;
  const cooldownCutoff = new Date(Date.now() - REMINDER_COOLDOWN_MS);
  const recentReminder = await Notification.findOne({
    userId: fromUserId,
    tripId,
    category: 'payment_reminder',
    dedupeKey,
    createdAt: { $gte: cooldownCutoff },
  })
    .sort({ createdAt: -1 })
    .lean();

  if (recentReminder) {
    const cooldownEndsAtMs =
      new Date(recentReminder.createdAt).getTime() + REMINDER_COOLDOWN_MS;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((cooldownEndsAtMs - Date.now()) / 1000)
    );
    throw new ApiError(
      429,
      'A reminder was already sent recently for this balance. Please wait before sending another.',
      {
        code: 'REMINDER_COOLDOWN',
        details: {
          lastRemindedAt: recentReminder.createdAt,
          cooldownEndsAt: new Date(cooldownEndsAtMs).toISOString(),
          retryAfterSeconds,
        },
      }
    );
  }

  const politeBody = message.trim()
    ? message.trim()
    : `Friendly reminder from ${req.user.name}: ${formatRupeesLabel(amountPaise)} is pending to ${recipient.name} (${recipient.upiId}) for ${trip.title}.`;

  const created = await dispatchNotifications({
    recipientIds: [String(fromUserId)],
    tripId,
    actorId: req.user._id,
    category: 'payment_reminder',
    title: `Payment reminder · ${trip.title}`,
    message: politeBody,
    metadata: {
      tripId: String(tripId),
      fromUserId: String(fromUserId),
      toUserId: String(toUserId),
      amountPaise,
      recipientUpiId: recipient.upiId,
    },
    dedupeKey,
  });

  const now = new Date();
  res.status(201).json({
    success: true,
    data: {
      reminded: true,
      deliveredInApp: created.length > 0,
      deliveryChannel: 'in_app',
      lastRemindedAt: now.toISOString(),
      cooldownEndsAt: new Date(now.getTime() + REMINDER_COOLDOWN_MS).toISOString(),
    },
  });
});
