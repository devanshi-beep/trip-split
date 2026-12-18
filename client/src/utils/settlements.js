/**
 * Balance, Exact Minimum-Settlement Algorithms & Safe P2P UPI Helpers (in integer paise).
 * Every expense and completed settlement preserves the zero-sum invariant:
 *   sum(all member net balances) === 0
 */

export const EXACT_SOLVER_LIMIT = 16;

export function isValidUpiId(upiId) {
  if (!upiId || typeof upiId !== 'string') return false;
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(upiId.trim());
}

/**
 * Builds a P2P-safe UPI app handoff URI WITHOUT relying on prefilled `am`,
 * because NPCI / major UPI PSP apps frequently strip or block prefilled amounts
 * on non-merchant person-to-person web intent links.
 */
export function buildUpiUri({ payeeUpiId, payeeName, note }) {
  const params = new URLSearchParams({
    pa: payeeUpiId || '',
    pn: payeeName || 'Trip Split Member',
    cu: 'INR',
    tn: note || 'Trip Split Settlement',
  });
  return `upi://pay?${params.toString()}`;
}

export function buildSettlementCopyText({ payeeName, payeeUpiId, amountRupees, tripTitle }) {
  return `Pay ₹${amountRupees} to ${payeeName} (${payeeUpiId})${tripTitle ? ` for ${tripTitle}` : ''}`;
}

export function calculateMemberBalances(members, expenses, completedSettlements = []) {
  const statsMap = new Map();
  const orderedMembers = [...members];

  const ensureMemberEntry = (memberId) => {
    const id = String(memberId || '');
    if (!id || statsMap.has(id)) return;
    const fallback = {
      id,
      _id: id,
      name: 'Former Member',
      initials: 'FM',
      upiId: '',
      upiVerified: false,
      color: '#CBD5E1',
      role: 'member',
      status: 'left',
      paidPaise: 0,
      sharePaise: 0,
      settledOutPaise: 0,
      settledInPaise: 0,
      netPaise: 0,
    };
    orderedMembers.push(fallback);
    statsMap.set(id, fallback);
  };

  members.forEach((m) =>
    statsMap.set(String(m.id), {
      ...m,
      id: String(m.id),
      paidPaise: 0,
      sharePaise: 0,
      settledOutPaise: 0,
      settledInPaise: 0,
      netPaise: 0,
    })
  );

  for (const exp of expenses) {
    ensureMemberEntry(exp.paidBy);
    if (statsMap.has(String(exp.paidBy))) {
      statsMap.get(String(exp.paidBy)).paidPaise += exp.amountPaise;
    }

    for (const split of exp.splits || []) {
      ensureMemberEntry(split.memberId);
      if (statsMap.has(String(split.memberId))) {
        statsMap.get(String(split.memberId)).sharePaise += split.amountPaise;
      }
    }
  }

  for (const stl of completedSettlements) {
    if (stl.status !== 'completed') continue;
    ensureMemberEntry(stl.fromMemberId);
    ensureMemberEntry(stl.toMemberId);
    if (statsMap.has(String(stl.fromMemberId))) {
      statsMap.get(String(stl.fromMemberId)).settledOutPaise += stl.amountPaise;
    }
    if (statsMap.has(String(stl.toMemberId))) {
      statsMap.get(String(stl.toMemberId)).settledInPaise += stl.amountPaise;
    }
  }

  let zeroSum = 0;
  const result = orderedMembers.map((member) => {
    const entry = statsMap.get(String(member.id));
    entry.netPaise =
      entry.paidPaise -
      entry.sharePaise +
      entry.settledOutPaise -
      entry.settledInPaise;
    zeroSum += entry.netPaise;
    return entry;
  });

  if (zeroSum !== 0) {
    throw new Error(`Zero-sum balance invariant violated: sum is ${zeroSum} paise`);
  }

  return result;
}

function buildTransferObj(fromMember, toMember, amountPaise, tripId, step) {
  const amountRupees = (amountPaise / 100).toFixed(2);
  return {
    id: `${tripId}-stl-${fromMember.id}-${toMember.id}-${step}`,
    tripId,
    fromMember,
    toMember,
    amountPaise,
    amountRupees,
    upiId: toMember.upiId,
    upiVerified: Boolean(toMember.upiVerified),
    upiUri: buildUpiUri({
      payeeUpiId: toMember.upiId,
      payeeName: toMember.name,
      note: 'Trip Split settlement',
    }),
  };
}

function settleComponent(items, tripId, startStep) {
  const debtors = [];
  const creditors = [];
  for (const item of items) {
    if (item.netPaise < 0) debtors.push({ item, remaining: -item.netPaise });
    else if (item.netPaise > 0) creditors.push({ item, remaining: item.netPaise });
  }
  debtors.sort((a, b) => b.remaining - a.remaining);
  creditors.sort((a, b) => b.remaining - a.remaining);

  const transfers = [];
  let step = startStep;
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const d = debtors[dIdx];
    const c = creditors[cIdx];
    const amt = Math.min(d.remaining, c.remaining);
    if (amt > 0) {
      transfers.push(buildTransferObj(d.item, c.item, amt, tripId, step));
      step += 1;
    }
    d.remaining -= amt;
    c.remaining -= amt;
    if (d.remaining === 0) dIdx += 1;
    if (c.remaining === 0) cIdx += 1;
  }
  return transfers;
}

function solveExactBitmaskDp(items, tripId, startStep) {
  const k = items.length;
  const totalMasks = 1 << k;
  const subsetSum = new Float64Array(totalMasks);
  const popcount = new Uint8Array(totalMasks);
  const dp = new Uint8Array(totalMasks);
  const choice = new Int32Array(totalMasks);

  for (let mask = 1; mask < totalMasks; mask += 1) {
    const lsb = mask & -mask;
    const bitIdx = Math.clz32(lsb) ^ 31;
    const prev = mask ^ lsb;
    subsetSum[mask] = subsetSum[prev] + items[bitIdx].netPaise;
    popcount[mask] = popcount[prev] + 1;

    if (subsetSum[mask] === 0) {
      dp[mask] = 1;
      choice[mask] = mask;
    }
  }

  for (let mask = 1; mask < totalMasks; mask += 1) {
    if (subsetSum[mask] !== 0 || popcount[mask] < 4) continue;
    const maxPossible = popcount[mask] >> 1;
    const lsb = mask & -mask;
    const rest = mask ^ lsb;

    for (let subRest = (rest - 1) & rest; subRest > 0; subRest = (subRest - 1) & rest) {
      const sub = subRest | lsb;
      if (subsetSum[sub] === 0) {
        const candidate = dp[sub] + dp[mask ^ sub];
        if (candidate > dp[mask]) {
          dp[mask] = candidate;
          choice[mask] = sub;
          if (dp[mask] === maxPossible) break;
        }
      }
    }
  }

  const componentMasks = [];
  const stack = [totalMasks - 1];
  while (stack.length > 0) {
    const m = stack.pop();
    if (m === 0) continue;
    const c = choice[m];
    if (c === m) componentMasks.push(m);
    else {
      stack.push(m ^ c);
      stack.push(c);
    }
  }

  const transfers = [];
  let step = startStep;
  for (const compMask of componentMasks) {
    const compItems = [];
    for (let i = 0; i < k; i += 1) {
      if ((compMask & (1 << i)) !== 0) compItems.push(items[i]);
    }
    const compTransfers = settleComponent(compItems, tripId, step);
    transfers.push(...compTransfers);
    step += compTransfers.length;
  }
  return transfers;
}

function solveGreedyFallback(items, tripId, startStep) {
  const debtors = [];
  const creditors = [];
  for (const item of items) {
    if (item.netPaise < 0) debtors.push({ item, remaining: -item.netPaise });
    else if (item.netPaise > 0) creditors.push({ item, remaining: item.netPaise });
  }

  const transfers = [];
  let step = startStep;
  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort((a, b) => b.remaining - a.remaining);
    creditors.sort((a, b) => b.remaining - a.remaining);

    const d = debtors[0];
    const c = creditors[0];
    const amt = Math.min(d.remaining, c.remaining);
    if (amt > 0) {
      transfers.push(buildTransferObj(d.item, c.item, amt, tripId, step));
      step += 1;
    }
    d.remaining -= amt;
    c.remaining -= amt;
    if (d.remaining === 0) debtors.shift();
    if (c.remaining === 0) creditors.shift();
  }
  return transfers;
}

export function solveMinimumSettlementsPlan(memberBalances, tripId = 'trip') {
  let totalSum = 0;
  const nonZero = [];
  for (const m of memberBalances) {
    if (!Number.isInteger(m.netPaise)) {
      throw new Error('All netPaise balances must be integers');
    }
    totalSum += m.netPaise;
    if (m.netPaise !== 0) nonZero.push(m);
  }
  if (totalSum !== 0) {
    throw new Error(`Zero-sum invariant violated: sum is ${totalSum} paise`);
  }
  if (nonZero.length === 0) {
    return {
      transfers: [],
      transactionCount: 0,
      isGuaranteedMinimum: true,
      algorithm: 'exact_zero_balances',
      supportedExactLimit: EXACT_SOLVER_LIMIT,
    };
  }

  const bucket = new Map();
  const matched = new Set();
  const pairTransfers = [];
  let step = 1;

  for (let i = 0; i < nonZero.length; i += 1) {
    const item = nonZero[i];
    const oppQueue = bucket.get(-item.netPaise);
    if (oppQueue && oppQueue.length > 0) {
      const j = oppQueue.shift();
      matched.add(i);
      matched.add(j);
      const partner = nonZero[j];
      const debtor = item.netPaise < 0 ? item : partner;
      const creditor = item.netPaise > 0 ? item : partner;
      pairTransfers.push(buildTransferObj(debtor, creditor, Math.abs(item.netPaise), tripId, step));
      step += 1;
    } else {
      if (!bucket.has(item.netPaise)) bucket.set(item.netPaise, []);
      bucket.get(item.netPaise).push(i);
    }
  }

  const remaining = nonZero.filter((_, idx) => !matched.has(idx));
  if (remaining.length === 0) {
    return {
      transfers: pairTransfers,
      transactionCount: pairTransfers.length,
      isGuaranteedMinimum: true,
      algorithm: 'exact_pair_cancellation',
      supportedExactLimit: EXACT_SOLVER_LIMIT,
    };
  }

  if (remaining.length <= EXACT_SOLVER_LIMIT) {
    const dpTransfers = solveExactBitmaskDp(remaining, tripId, step);
    const all = [...pairTransfers, ...dpTransfers];
    return {
      transfers: all,
      transactionCount: all.length,
      isGuaranteedMinimum: true,
      algorithm: 'exact_bitmask_dp',
      supportedExactLimit: EXACT_SOLVER_LIMIT,
    };
  }

  const fallback = solveGreedyFallback(remaining, tripId, step);
  const all = [...pairTransfers, ...fallback];
  return {
    transfers: all,
    transactionCount: all.length,
    isGuaranteedMinimum: false,
    algorithm: 'pair_reduced_greedy_fallback',
    supportedExactLimit: EXACT_SOLVER_LIMIT,
  };
}

export function calculateMinimumSettlements(memberBalances, tripId = 'trip') {
  return solveMinimumSettlementsPlan(memberBalances, tripId).transfers;
}
