import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { calculateMemberBalances } from '../utils/money.js';
import { solveMinimumSettlements } from '../utils/settlementSolver.js';

function formatInrFromPaise(paise) {
  const whole = Math.floor(Math.abs(paise) / 100);
  const rem = Math.abs(paise) % 100;
  const sign = paise < 0 ? '-' : '';
  return rem === 0
    ? `${sign}₹${whole.toLocaleString('en-IN')}`
    : `${sign}₹${whole.toLocaleString('en-IN')}.${String(rem).padStart(2, '0')}`;
}

function generateSpendingInsights({
  totalSpentPaise,
  expenses,
  categoryBreakdown,
  memberContributions,
  pendingTransferCount,
}) {
  const insights = [];

  if (expenses.length === 0) {
    return [
      {
        id: 'empty',
        title: 'No expenses logged yet',
        detail: 'Add your first trip expense or scan a receipt to generate spending insights.',
      },
    ];
  }

  if (categoryBreakdown.length > 0) {
    const top = categoryBreakdown[0];
    insights.push({
      id: 'top-category',
      title: `${top.category} leads your budget (${top.percent}%)`,
      detail: `Your group spent ${formatInrFromPaise(top.amountPaise)} across ${top.count} ${top.category.toLowerCase()} ${top.count === 1 ? 'bill' : 'bills'}.`,
    });
  }

  if (memberContributions.length > 0) {
    const sorted = [...memberContributions].sort((a, b) => b.paidPaise - a.paidPaise);
    const topPayer = sorted[0];
    if (topPayer.paidPaise > 0) {
      const sharePct = totalSpentPaise > 0 ? Math.round((topPayer.paidPaise / totalSpentPaise) * 100) : 0;
      insights.push({
        id: 'top-contributor',
        title: `${topPayer.name} fronted ${sharePct}% of expenses`,
        detail: `Contributed ${formatInrFromPaise(topPayer.paidPaise)} compared to a fair share of ${formatInrFromPaise(topPayer.sharePaise)}.`,
      });
    }
  }

  const foreignCount = expenses.filter(
    (e) => e.originalCurrency && e.originalCurrency !== 'INR'
  ).length;
  if (foreignCount > 0) {
    insights.push({
      id: 'multi-currency',
      title: `${foreignCount} multi-currency ${foreignCount === 1 ? 'bill' : 'bills'} converted`,
      detail: 'Foreign currency bills were converted at explicit exchange rates into exact INR paise.',
    });
  }

  const customCount = expenses.filter((e) => e.splitMode === 'custom').length;
  insights.push({
    id: 'split-balance',
    title: `${pendingTransferCount} optimal UPI ${pendingTransferCount === 1 ? 'transfer' : 'transfers'} remaining`,
    detail: `${customCount} of ${expenses.length} expenses used custom splits; all balances sum strictly to ₹0.`,
  });

  return insights;
}

export const getAnalytics = asyncHandler(async (req, res) => {
  const { tripId } = req.query;

  const memberships = await TripMember.find({
    userId: req.user._id,
    status: 'active',
  })
    .select('tripId')
    .lean();

  let targetTripIds = memberships.map((m) => m.tripId);
  if (tripId) {
    const hasAccess = targetTripIds.some((id) => String(id) === String(tripId));
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN_NOT_MEMBER', message: 'You are not a member of this trip.' },
      });
    }
    targetTripIds = [tripId];
  }

  const [trips, members, expenses, completedSettlements] = await Promise.all([
    Trip.find({ _id: { $in: targetTripIds } }).lean(),
    TripMember.find({ tripId: { $in: targetTripIds }, status: 'active' })
      .populate('userId', 'name email upiId avatarColor')
      .lean(),
    Expense.find({ tripId: { $in: targetTripIds } }).lean(),
    Settlement.find({ tripId: { $in: targetTripIds }, status: 'completed' }).lean(),
  ]);

  const totalSpentPaise = expenses.reduce((acc, e) => acc + e.amountPaise, 0);

  // Category breakdown
  const catMap = new Map();
  for (const exp of expenses) {
    const existing = catMap.get(exp.category) || { category: exp.category, amountPaise: 0, count: 0 };
    existing.amountPaise += exp.amountPaise;
    existing.count += 1;
    catMap.set(exp.category, existing);
  }
  const categoryBreakdown = Array.from(catMap.values())
    .map((item) => ({
      ...item,
      percent: totalSpentPaise > 0 ? Math.round((item.amountPaise / totalSpentPaise) * 100) : 0,
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  // Daily spending trend
  const dayMap = new Map();
  for (const exp of expenses) {
    const dateKey = new Date(exp.expenseDate || exp.createdAt).toISOString().slice(0, 10);
    dayMap.set(dateKey, (dayMap.get(dateKey) || 0) + exp.amountPaise);
  }
  const dailyTrend = Array.from(dayMap.entries())
    .map(([date, amountPaise]) => ({ date, amountPaise }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Member contribution vs fair share across scoped trips
  const memberAgg = new Map();
  let pendingTransferCount = 0;
  const tripSummaries = [];

  for (const trip of trips) {
    const tid = String(trip._id);
    const tMembers = members.filter((m) => String(m.tripId) === tid);
    const tExpenses = expenses.filter((e) => String(e.tripId) === tid);
    const tCompleted = completedSettlements.filter((s) => String(s.tripId) === tid);

    const userMeta = new Map();
    const memberIds = [];
    for (const tm of tMembers) {
      const u = tm.userId;
      if (!u) continue;
      const uid = String(u._id);
      memberIds.push(uid);
      userMeta.set(uid, u);
    }

    const balances = calculateMemberBalances(memberIds, tExpenses, tCompleted);
    for (const b of balances) {
      const u = userMeta.get(b.userId);
      const prev = memberAgg.get(b.userId) || {
        userId: b.userId,
        name: u?.name || 'Member',
        paidPaise: 0,
        sharePaise: 0,
        netPaise: 0,
      };
      prev.paidPaise += b.paidPaise;
      prev.sharePaise += b.sharePaise;
      prev.netPaise += b.netPaise;
      memberAgg.set(b.userId, prev);
    }

    const plan = solveMinimumSettlements(balances, tid);
    pendingTransferCount += plan.transactionCount;

    const tripSpent = tExpenses.reduce((acc, e) => acc + e.amountPaise, 0);
    const budgetPaise = Number.isInteger(trip.budgetPaise) ? trip.budgetPaise : 0;
    const remainingBudgetPaise = budgetPaise > 0 ? budgetPaise - tripSpent : 0;
    const budgetUsedPercent = budgetPaise > 0 ? Math.round((tripSpent / budgetPaise) * 100) : 0;
    const budgetStatus =
      budgetPaise <= 0
        ? 'none'
        : tripSpent > budgetPaise
        ? 'exceeded'
        : budgetUsedPercent >= 80
        ? 'warning'
        : 'healthy';

    tripSummaries.push({
      tripId: tid,
      title: trip.title,
      location: trip.location,
      dateRange: trip.dateRange,
      budgetPaise,
      remainingBudgetPaise,
      budgetUsedPercent,
      budgetStatus,
      totalSpentPaise: tripSpent,
      expenseCount: tExpenses.length,
      memberCount: memberIds.length,
      perPersonAvgPaise: memberIds.length > 0 ? Math.round(tripSpent / memberIds.length) : 0,
      pendingTransferCount: plan.transactionCount,
    });
  }

  const memberContributions = Array.from(memberAgg.values()).sort(
    (a, b) => b.paidPaise - a.paidPaise
  );

  const insights = generateSpendingInsights({
    totalSpentPaise,
    expenses,
    categoryBreakdown,
    memberContributions,
    pendingTransferCount,
  });

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalSpentPaise,
        expenseCount: expenses.length,
        tripCount: trips.length,
        equalCount: expenses.filter((e) => e.splitMode === 'equal').length,
        customCount: expenses.filter((e) => e.splitMode === 'custom').length,
        pendingTransferCount,
      },
      categoryBreakdown,
      tripSummaries,
      memberContributions,
      dailyTrend,
      insights,
    },
  });
});

export const getShareableTripSummary = asyncHandler(async (req, res) => {
  const { tripId } = req.params;
  const trip = req.trip.toObject();

  const [members, expenses, completedSettlements] = await Promise.all([
    TripMember.find({ tripId, status: 'active' })
      .populate('userId', 'name email upiId upiVerified')
      .lean(),
    Expense.find({ tripId }).sort({ expenseDate: -1 }).lean(),
    Settlement.find({ tripId, status: 'completed' }).lean(),
  ]);

  const userMeta = new Map();
  const memberIds = [];
  for (const m of members) {
    const u = m.userId;
    if (!u) continue;
    const uid = String(u._id);
    memberIds.push(uid);
    userMeta.set(uid, u);
  }

  const balances = calculateMemberBalances(memberIds, expenses, completedSettlements).map((b) => ({
    ...b,
    name: userMeta.get(b.userId)?.name || 'Member',
    upiId: userMeta.get(b.userId)?.upiId || '',
  }));

  const settlementPlan = solveMinimumSettlements(balances, String(tripId));
  const totalSpentPaise = expenses.reduce((acc, e) => acc + e.amountPaise, 0);

  const catMap = new Map();
  for (const e of expenses) {
    catMap.set(e.category, (catMap.get(e.category) || 0) + e.amountPaise);
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, amountPaise]) => ({ category, amountPaise }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const lines = [
    `Trip Split Summary — ${trip.title} (${trip.location})`,
    `Dates: ${trip.dateRange} | Travelers: ${balances.length} | Total Spent: ${formatInrFromPaise(totalSpentPaise)}`,
    '',
    'Member Balances:',
    ...balances.map(
      (b) =>
        `- ${b.name}: Paid ${formatInrFromPaise(b.paidPaise)}, Share ${formatInrFromPaise(b.sharePaise)}, Net ${formatInrFromPaise(b.netPaise)}`
    ),
    '',
    'Minimum UPI Settlement Plan:',
    ...(settlementPlan.transfers.length === 0
      ? ['- Everyone is completely settled!']
      : settlementPlan.transfers.map(
          (t) =>
            `- ${t.fromUser.name} pays ${formatInrFromPaise(t.amountPaise)} to ${t.toUser.name} (${t.upiId})`
        )),
  ];

  res.status(200).json({
    success: true,
    data: {
      trip,
      totalSpentPaise,
      expenseCount: expenses.length,
      categoryBreakdown,
      balances,
      settlementPlan,
      shareText: lines.join('\n'),
    },
  });
});
