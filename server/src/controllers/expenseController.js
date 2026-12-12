import { Expense } from '../models/Expense.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { emitToTrip } from '../socket/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { calculateEqualSplits } from '../utils/money.js';
import { extractReceiptWithOcr } from '../utils/receiptParser.js';

async function getActiveMemberMap(tripId) {
  const members = await TripMember.find({ tripId, status: 'active' })
    .select('userId role')
    .lean();
  return new Map(members.map((m) => [String(m.userId), m.role]));
}

function assertRequesterInTrip(memberMap, user) {
  if (user && !memberMap.has(String(user._id))) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }
}

function assertCanModifyExpense(memberMap, expense, user) {
  if (!user) return;
  const uid = String(user._id);
  const role = memberMap.get(uid);
  if (!role) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  const isOrganizer = role === 'organizer';
  const isPayer = String(expense.paidBy) === uid;
  const isCreator = expense.createdBy && String(expense.createdBy) === uid;

  if (!isOrganizer && !isPayer && !isCreator) {
    throw new ApiError(
      403,
      'Only the trip owner, expense creator, or payer can modify or delete this expense.',
      { code: 'FORBIDDEN_EXPENSE_EDIT' }
    );
  }
}

function assertMembersInTrip(memberMap, userIds, contextLabel) {
  for (const uid of userIds) {
    if (!memberMap.has(String(uid))) {
      throw new ApiError(
        400,
        `${contextLabel} (${uid}) is not an active member of this trip`,
        { code: 'NON_TRIP_MEMBER' }
      );
    }
  }
}

function buildSortSpec(sortBy) {
  switch (sortBy) {
    case 'date_asc':
      return { expenseDate: 1, createdAt: 1 };
    case 'amount_desc':
      return { amountPaise: -1, expenseDate: -1 };
    case 'amount_asc':
      return { amountPaise: 1, expenseDate: -1 };
    case 'date_desc':
    default:
      return { expenseDate: -1, createdAt: -1 };
  }
}

function formatPaiseLabel(paise) {
  const whole = Math.floor(Math.abs(paise) / 100);
  const rem = Math.abs(paise) % 100;
  return rem === 0 ? `₹${whole.toLocaleString('en-IN')}` : `₹${whole.toLocaleString('en-IN')}.${String(rem).padStart(2, '0')}`;
}

export const createExpense = asyncHandler(async (req, res) => {
  const tripId = req.params.tripId || req.body.tripId;
  if (!tripId) {
    throw new ApiError(400, 'tripId is required', { code: 'TRIP_ID_REQUIRED' });
  }

  const trip = await Trip.findById(tripId).select('_id');
  if (!trip) {
    throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
  }

  const memberMap = await getActiveMemberMap(tripId);
  if (memberMap.size === 0) {
    throw new ApiError(400, 'Trip has no active members', { code: 'NO_TRIP_MEMBERS' });
  }
  assertRequesterInTrip(memberMap, req.user);

  const {
    title,
    category = 'Food',
    amountPaise,
    originalCurrency = 'INR',
    originalAmountMinor,
    exchangeRateToInr = 1,
    paidBy,
    splitMode = 'equal',
    participantIds,
    splits,
    expenseDate,
    notes = '',
  } = req.body;

  assertMembersInTrip(memberMap, [paidBy], 'Payer');

  let finalSplits = [];
  if (splitMode === 'equal') {
    const targetIds =
      Array.isArray(participantIds) && participantIds.length > 0
        ? Array.from(new Set(participantIds))
        : Array.from(memberMap.keys());
    assertMembersInTrip(memberMap, targetIds, 'Split participant');
    finalSplits = calculateEqualSplits(amountPaise, targetIds);
  } else {
    assertMembersInTrip(
      memberMap,
      splits.map((s) => s.userId),
      'Split participant'
    );
    finalSplits = splits;
  }

  const actorId = req.user?._id || paidBy;
  const actorName = req.user?.name || 'Trip member';

  const expense = await Expense.create({
    tripId,
    title,
    category,
    amountPaise,
    originalCurrency,
    originalAmountMinor: originalAmountMinor ?? amountPaise,
    exchangeRateToInr,
    paidBy,
    createdBy: actorId,
    splitMode,
    splits: finalSplits,
    expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
    notes,
    auditTrail: [
      {
        action: 'created',
        actorId,
        actorName,
        summary: `Logged ${formatPaiseLabel(amountPaise)} (${splitMode} split)`,
        timestamp: new Date(),
      },
    ],
  });

  const populated = await expense.populate([
    { path: 'paidBy', select: 'name email upiId avatarColor' },
    { path: 'splits.userId', select: 'name email upiId avatarColor' },
  ]);

  emitToTrip(tripId, 'expense:created', {
    tripId: String(tripId),
    expense: populated,
    actorId: req.user ? String(req.user._id) : null,
    actorName: req.user?.name || 'A member',
  });

  res.status(201).json({
    success: true,
    data: populated,
  });
});

export const listExpenses = asyncHandler(async (req, res) => {
  const tripId = req.params.tripId || req.query.tripId;
  const { category, paidBy, splitMode, search, startDate, endDate, sortBy } = req.query;

  const filter = {};
  if (tripId) {
    const memberMap = await getActiveMemberMap(tripId);
    assertRequesterInTrip(memberMap, req.user);
    filter.tripId = tripId;
  } else if (req.user) {
    const memberships = await TripMember.find({
      userId: req.user._id,
      status: 'active',
    })
      .select('tripId')
      .lean();
    filter.tripId = { $in: memberships.map((m) => m.tripId) };
  }

  if (category) filter.category = category;
  if (paidBy) filter.paidBy = paidBy;
  if (splitMode) filter.splitMode = splitMode;

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { notes: { $regex: escaped, $options: 'i' } },
    ];
  }

  if (startDate || endDate) {
    filter.expenseDate = {};
    if (startDate) filter.expenseDate.$gte = new Date(startDate);
    if (endDate) filter.expenseDate.$lte = new Date(endDate);
  }

  const expenses = await Expense.find(filter)
    .populate('paidBy', 'name email upiId avatarColor')
    .populate('splits.userId', 'name email upiId avatarColor')
    .sort(buildSortSpec(sortBy))
    .lean();

  res.status(200).json({
    success: true,
    data: expenses,
  });
});

export const getExpenseById = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  const expense = await Expense.findById(expenseId)
    .populate('paidBy', 'name email upiId avatarColor')
    .populate('splits.userId', 'name email upiId avatarColor');

  if (!expense) {
    throw new ApiError(404, 'Expense not found', { code: 'EXPENSE_NOT_FOUND' });
  }

  const memberMap = await getActiveMemberMap(expense.tripId);
  assertRequesterInTrip(memberMap, req.user);

  res.status(200).json({
    success: true,
    data: expense,
  });
});

export const updateExpense = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  const expense = await Expense.findById(expenseId);
  if (!expense) {
    throw new ApiError(404, 'Expense not found', { code: 'EXPENSE_NOT_FOUND' });
  }

  const memberMap = await getActiveMemberMap(expense.tripId);
  assertCanModifyExpense(memberMap, expense, req.user);

  // Safe concurrent edit check: reject stale version if caller provided one
  if (req.body.version !== undefined && req.body.version !== expense.__v) {
    throw new ApiError(
      409,
      'This expense was updated by someone else. Refresh before saving.',
      { code: 'CONCURRENT_MODIFICATION' }
    );
  }

  const nextPaidBy = req.body.paidBy ?? String(expense.paidBy);
  assertMembersInTrip(memberMap, [nextPaidBy], 'Payer');

  const nextAmountPaise = req.body.amountPaise ?? expense.amountPaise;
  const nextSplitMode = req.body.splitMode ?? expense.splitMode;

  let nextSplits = expense.splits;
  if (nextSplitMode === 'equal') {
    const existingIds = expense.splits.map((s) => String(s.userId));
    const targetIds =
      Array.isArray(req.body.participantIds) && req.body.participantIds.length > 0
        ? Array.from(new Set(req.body.participantIds))
        : existingIds;
    assertMembersInTrip(memberMap, targetIds, 'Split participant');
    nextSplits = calculateEqualSplits(nextAmountPaise, targetIds);
  } else if (req.body.splits) {
    assertMembersInTrip(
      memberMap,
      req.body.splits.map((s) => s.userId),
      'Split participant'
    );
    nextSplits = req.body.splits;
  }

  const splitSum = nextSplits.reduce((acc, s) => acc + (s.amountPaise || 0), 0);
  if (splitSum !== nextAmountPaise) {
    throw new ApiError(
      400,
      `Splits sum (${splitSum} paise) must equal amountPaise (${nextAmountPaise} paise)`,
      { code: 'SPLIT_SUM_MISMATCH' }
    );
  }

  const changes = [];
  if (req.body.title !== undefined && req.body.title !== expense.title) changes.push('title');
  if (req.body.category !== undefined && req.body.category !== expense.category) changes.push('category');
  if (nextAmountPaise !== expense.amountPaise) {
    changes.push(`amount to ${formatPaiseLabel(nextAmountPaise)}`);
  }
  if (String(nextPaidBy) !== String(expense.paidBy)) changes.push('payer');
  if (nextSplitMode !== expense.splitMode || req.body.splits || req.body.participantIds) {
    changes.push('splits');
  }

  if (req.body.title !== undefined) expense.title = req.body.title;
  if (req.body.category !== undefined) expense.category = req.body.category;
  if (req.body.notes !== undefined) expense.notes = req.body.notes;
  if (req.body.expenseDate !== undefined) expense.expenseDate = new Date(req.body.expenseDate);
  if (req.body.originalCurrency !== undefined) expense.originalCurrency = req.body.originalCurrency;
  if (req.body.originalAmountMinor !== undefined) expense.originalAmountMinor = req.body.originalAmountMinor;
  if (req.body.exchangeRateToInr !== undefined) expense.exchangeRateToInr = req.body.exchangeRateToInr;

  expense.paidBy = nextPaidBy;
  expense.amountPaise = nextAmountPaise;
  expense.splitMode = nextSplitMode;
  expense.splits = nextSplits;
  expense.auditTrail.push({
    action: 'updated',
    actorId: req.user?._id || null,
    actorName: req.user?.name || 'Trip member',
    summary:
      changes.length > 0
        ? `Updated ${changes.join(', ')}`
        : 'Updated expense details',
    timestamp: new Date(),
  });

  const saved = await expense.save();
  const populated = await saved.populate([
    { path: 'paidBy', select: 'name email upiId avatarColor' },
    { path: 'splits.userId', select: 'name email upiId avatarColor' },
  ]);

  emitToTrip(expense.tripId, 'expense:updated', {
    tripId: String(expense.tripId),
    expense: populated,
    actorId: req.user ? String(req.user._id) : null,
    actorName: req.user?.name || 'A member',
  });

  res.status(200).json({
    success: true,
    data: populated,
  });
});

export const deleteExpense = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  const expense = await Expense.findById(expenseId);
  if (!expense) {
    throw new ApiError(404, 'Expense not found', { code: 'EXPENSE_NOT_FOUND' });
  }

  const memberMap = await getActiveMemberMap(expense.tripId);
  assertCanModifyExpense(memberMap, expense, req.user);

  await expense.deleteOne();

  emitToTrip(expense.tripId, 'expense:deleted', {
    tripId: String(expense.tripId),
    expenseId: String(expenseId),
    title: expense.title,
    actorId: req.user ? String(req.user._id) : null,
    actorName: req.user?.name || 'A member',
  });

  res.status(200).json({
    success: true,
    data: { deletedExpenseId: expenseId },
  });
});

export const parseReceiptUpload = asyncHandler(async (req, res) => {
  if (!req.file || !req.file.buffer) {
    throw new ApiError(400, 'Please upload a receipt image file (field: receipt)', {
      code: 'RECEIPT_FILE_REQUIRED',
    });
  }

  const parsed = await extractReceiptWithOcr(req.file.buffer);
  res.status(200).json({
    success: true,
    data: parsed,
  });
});
