import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { ApiError } from './ApiError.js';
import { calculateMemberBalances } from './money.js';
import { solveMinimumSettlements } from './settlementSolver.js';
import { buildLedgerMembers } from './tripLedger.js';

export function formatPaiseInr(paise = 0) {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const rem = abs % 100;
  return rem === 0
    ? `${sign}₹${whole.toLocaleString('en-IN')}`
    : `${sign}₹${whole.toLocaleString('en-IN')}.${String(rem).padStart(2, '0')}`;
}

/**
 * Sanitizes user-authored text before embedding into LLM prompt data payloads
 * to strip control characters and reduce prompt-injection risk.
 */
export function sanitizeTextForPrompt(raw = '', maxLength = 90) {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[`<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Authorizes user membership on `tripId`, loads trip ledger documents from MongoDB,
 * and computes authoritative financial metrics using existing deterministic engines.
 */
export async function loadAuthorizedTripSnapshot(tripId, currentUserId) {
  const membership = await TripMember.findOne({
    tripId,
    userId: currentUserId,
    status: 'active',
  }).lean();

  if (!membership) {
    throw new ApiError(403, 'You are not a member of this trip.', {
      code: 'FORBIDDEN_NOT_MEMBER',
    });
  }

  const [trip, allMembers, expenses, allSettlements] = await Promise.all([
    Trip.findById(tripId).lean(),
    TripMember.find({ tripId })
      .populate('userId', 'name avatarColor upiVerified')
      .lean(),
    Expense.find({ tripId })
      .populate('paidBy', 'name')
      .populate('splits.userId', 'name')
      .sort({ expenseDate: -1, createdAt: -1 })
      .lean(),
    Settlement.find({ tripId })
      .populate('fromUserId', 'name')
      .populate('toUserId', 'name')
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean(),
  ]);

  if (!trip) {
    throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
  }

  const completedSettlements = allSettlements.filter((s) => s.status === 'completed');
  const activeWorkflowSettlements = allSettlements.filter(
    (s) => s.status === 'pending' || s.status === 'awaiting_verification' || s.status === 'disputed'
  );

  const { memberIds, memberMetaMap } = buildLedgerMembers(
    allMembers,
    expenses,
    completedSettlements
  );

  const rawBalances = calculateMemberBalances(memberIds, expenses, completedSettlements);
  const memberBalances = rawBalances.map((b) => {
    const meta = memberMetaMap.get(b.userId);
    return {
      userId: b.userId,
      name: sanitizeTextForPrompt(meta?.name || 'Member', 50),
      role: meta?.role || 'member',
      status: meta?.status || 'active',
      paidPaise: b.paidPaise,
      paidInr: formatPaiseInr(b.paidPaise),
      sharePaise: b.sharePaise,
      shareInr: formatPaiseInr(b.sharePaise),
      settledOutPaise: b.settledOutPaise,
      settledInPaise: b.settledInPaise,
      netPaise: b.netPaise,
      netInr: formatPaiseInr(b.netPaise),
      upiId: '', // Never forward member UPI IDs to external AI inference providers
    };
  });

  const settlementPlan = solveMinimumSettlements(memberBalances, String(tripId));
  const totalSpentPaise = expenses.reduce((acc, e) => acc + e.amountPaise, 0);
  const budgetPaise = Number.isInteger(trip.budgetPaise) ? trip.budgetPaise : 0;
  const remainingBudgetPaise = budgetPaise > 0 ? budgetPaise - totalSpentPaise : null;
  const budgetUsedPercent =
    budgetPaise > 0 ? Math.round((totalSpentPaise / budgetPaise) * 100) : null;
  const budgetStatus =
    budgetPaise <= 0
      ? 'not_set'
      : totalSpentPaise > budgetPaise
      ? 'exceeded'
      : budgetUsedPercent >= 80
      ? 'warning'
      : 'healthy';

  // Category breakdown
  const catMap = new Map();
  for (const exp of expenses) {
    const entry = catMap.get(exp.category) || {
      category: exp.category,
      amountPaise: 0,
      count: 0,
    };
    entry.amountPaise += exp.amountPaise;
    entry.count += 1;
    catMap.set(exp.category, entry);
  }
  const categoryBreakdown = Array.from(catMap.values())
    .map((c) => ({
      ...c,
      amountInr: formatPaiseInr(c.amountPaise),
      percent: totalSpentPaise > 0 ? Math.round((c.amountPaise / totalSpentPaise) * 100) : 0,
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  // Largest expense
  let largestExpense = null;
  if (expenses.length > 0) {
    const maxExp = expenses.reduce(
      (best, cur) => (cur.amountPaise > best.amountPaise ? cur : best),
      expenses[0]
    );
    largestExpense = {
      id: String(maxExp._id),
      title: sanitizeTextForPrompt(maxExp.title, 80),
      category: maxExp.category,
      amountPaise: maxExp.amountPaise,
      amountInr: formatPaiseInr(maxExp.amountPaise),
      paidByName: sanitizeTextForPrompt(maxExp.paidBy?.name || 'Member', 50),
      date: new Date(maxExp.expenseDate || maxExp.createdAt).toISOString().slice(0, 10),
    };
  }

  // Daily breakdown & period comparison (only when >=2 distinct active days exist)
  const dayMap = new Map();
  for (const exp of expenses) {
    const day = new Date(exp.expenseDate || exp.createdAt).toISOString().slice(0, 10);
    dayMap.set(day, (dayMap.get(day) || 0) + exp.amountPaise);
  }
  const dailyTrend = Array.from(dayMap.entries())
    .map(([date, amountPaise]) => ({ date, amountPaise, amountInr: formatPaiseInr(amountPaise) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  let periodComparison = null;
  if (dailyTrend.length >= 2) {
    const mid = Math.floor(dailyTrend.length / 2);
    const earlier = dailyTrend.slice(0, mid);
    const recent = dailyTrend.slice(mid);
    const earlierTotal = earlier.reduce((s, d) => s + d.amountPaise, 0);
    const recentTotal = recent.reduce((s, d) => s + d.amountPaise, 0);
    const avgDailyPaise = Math.round(totalSpentPaise / dailyTrend.length);
    const estimatedDaysRemaining =
      remainingBudgetPaise !== null && remainingBudgetPaise > 0 && avgDailyPaise > 0
        ? Math.floor(remainingBudgetPaise / avgDailyPaise)
        : remainingBudgetPaise !== null && remainingBudgetPaise <= 0
        ? 0
        : null;

    periodComparison = {
      activeDays: dailyTrend.length,
      earlierPeriodDays: earlier.length,
      earlierTotalPaise: earlierTotal,
      earlierTotalInr: formatPaiseInr(earlierTotal),
      recentPeriodDays: recent.length,
      recentTotalPaise: recentTotal,
      recentTotalInr: formatPaiseInr(recentTotal),
      avgDailyPaise,
      avgDailyInr: formatPaiseInr(avgDailyPaise),
      estimatedDaysRemaining,
    };
  }

  // Unusual spending flags (high outlier bills compared to median)
  const unusualExpenses = [];
  if (expenses.length >= 3) {
    const sortedAmts = [...expenses].map((e) => e.amountPaise).sort((a, b) => a - b);
    const median = sortedAmts[Math.floor(sortedAmts.length / 2)];
    for (const exp of expenses) {
      if (exp.amountPaise >= median * 2.2 && exp.amountPaise >= totalSpentPaise * 0.25) {
        unusualExpenses.push({
          title: sanitizeTextForPrompt(exp.title, 70),
          category: exp.category,
          amountPaise: exp.amountPaise,
          amountInr: formatPaiseInr(exp.amountPaise),
          ratioToMedian: Number((exp.amountPaise / Math.max(median, 1)).toFixed(1)),
        });
      }
    }
  }

  // Viewer-specific grounded balances
  const viewerId = String(currentUserId);
  const viewerBalance = memberBalances.find((b) => b.userId === viewerId) || {
    userId: viewerId,
    name: 'You',
    paidPaise: 0,
    paidInr: '₹0',
    sharePaise: 0,
    shareInr: '₹0',
    netPaise: 0,
    netInr: '₹0',
  };
  const viewerIncomingTransfers = settlementPlan.transfers.filter(
    (t) => String(t.toUserId) === viewerId
  );
  const viewerOutgoingTransfers = settlementPlan.transfers.filter(
    (t) => String(t.fromUserId) === viewerId
  );

  // Compact sanitized recent expenses list (cap at 35 bills to stay well inside free-tier TPM)
  const sanitizedExpenses = expenses.slice(0, 35).map((e) => ({
    id: String(e._id),
    title: sanitizeTextForPrompt(e.title, 80),
    category: e.category,
    amountPaise: e.amountPaise,
    amountInr: formatPaiseInr(e.amountPaise),
    paidByName: sanitizeTextForPrompt(e.paidBy?.name || 'Member', 50),
    splitMode: e.splitMode,
    participants: (e.splits || []).map((s) => ({
      name: sanitizeTextForPrompt(s.userId?.name || 'Member', 40),
      amountInr: formatPaiseInr(s.amountPaise),
    })),
    date: new Date(e.expenseDate || e.createdAt).toISOString().slice(0, 10),
  }));

  const pendingTransfersSummary = settlementPlan.transfers.map((t) => ({
    fromName: sanitizeTextForPrompt(t.fromUser?.name || 'Member', 50),
    toName: sanitizeTextForPrompt(t.toUser?.name || 'Member', 50),
    amountPaise: t.amountPaise,
    amountInr: formatPaiseInr(t.amountPaise),
  }));

  const workflowSettlementsSummary = activeWorkflowSettlements.slice(0, 15).map((s) => ({
    fromName: sanitizeTextForPrompt(s.fromUserId?.name || 'Member', 50),
    toName: sanitizeTextForPrompt(s.toUserId?.name || 'Member', 50),
    amountPaise: s.amountPaise,
    amountInr: formatPaiseInr(s.amountPaise),
    status: s.status,
  }));

  return {
    trip: {
      id: String(trip._id),
      title: sanitizeTextForPrompt(trip.title, 80),
      location: sanitizeTextForPrompt(trip.location || '', 60),
      dateRange: sanitizeTextForPrompt(trip.dateRange || '', 60),
      currency: trip.currency || 'INR',
      status: trip.status,
      budgetPaise,
      budgetInr: budgetPaise > 0 ? formatPaiseInr(budgetPaise) : null,
      remainingBudgetPaise,
      remainingBudgetInr:
        remainingBudgetPaise !== null ? formatPaiseInr(remainingBudgetPaise) : null,
      budgetUsedPercent,
      budgetStatus,
    },
    metrics: {
      totalSpentPaise,
      totalSpentInr: formatPaiseInr(totalSpentPaise),
      expenseCount: expenses.length,
      memberCount: memberBalances.length,
      pendingTransferCount: settlementPlan.transactionCount,
      isGuaranteedMinimum: settlementPlan.isGuaranteedMinimum,
      largestExpense,
      categoryBreakdown,
      periodComparison,
      unusualExpenses: unusualExpenses.slice(0, 3),
    },
    memberBalances,
    settlementTransfers: pendingTransfersSummary,
    workflowSettlements: workflowSettlementsSummary,
    completedSettlementCount: completedSettlements.length,
    expenses: sanitizedExpenses,
    rawExpenses: expenses,
    viewer: {
      userId: viewerId,
      name: viewerBalance.name,
      paidInr: viewerBalance.paidInr,
      paidPaise: viewerBalance.paidPaise,
      shareInr: viewerBalance.shareInr,
      sharePaise: viewerBalance.sharePaise,
      netInr: viewerBalance.netInr,
      netPaise: viewerBalance.netPaise,
      incomingTransfers: viewerIncomingTransfers.map((t) => ({
        fromName: sanitizeTextForPrompt(t.fromUser?.name || 'Member', 50),
        amountInr: formatPaiseInr(t.amountPaise),
      })),
      outgoingTransfers: viewerOutgoingTransfers.map((t) => ({
        toName: sanitizeTextForPrompt(t.toUser?.name || 'Member', 50),
        amountInr: formatPaiseInr(t.amountPaise),
      })),
    },
  };
}

/**
 * Serializes only the minimal, non-sensitive JSON context required by TripMate AI.
 */
export function serializeSnapshotForPrompt(snapshot) {
  return JSON.stringify({
    trip: snapshot.trip,
    currentUserViewer: snapshot.viewer,
    totals: {
      totalSpentInr: snapshot.metrics.totalSpentInr,
      expenseCount: snapshot.metrics.expenseCount,
      memberCount: snapshot.metrics.memberCount,
      largestExpense: snapshot.metrics.largestExpense,
    },
    categoryBreakdown: snapshot.categoryBreakdown,
    memberBalances: snapshot.memberBalances.map((m) => ({
      name: m.name,
      paidInr: m.paidInr,
      fairShareInr: m.shareInr,
      netBalanceInr: m.netInr,
      status: m.status,
    })),
    minimumSettlementPlan: {
      pendingTransferCount: snapshot.metrics.pendingTransferCount,
      isExactMathematicalMinimum: snapshot.metrics.isGuaranteedMinimum,
      transfers: snapshot.settlementTransfers,
    },
    pendingVerificationSettlements: snapshot.workflowSettlements,
    periodComparison: snapshot.metrics.periodComparison,
    unusualExpenses: snapshot.metrics.unusualExpenses,
    recentExpensesTruncatedNotice:
      snapshot.metrics.expenseCount > snapshot.expenses.length
        ? `Showing latest ${snapshot.expenses.length} of ${snapshot.metrics.expenseCount} bills`
        : undefined,
    expenses: snapshot.expenses,
  });
}
