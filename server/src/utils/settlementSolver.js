/**
 * Exact Minimum-Transaction Settlement Solver
 *
 * Problem: Given N non-zero member net balances summing to 0, find a set of
 * transfers (debtor -> creditor) that settles all balances with the minimum
 * possible number of transactions.
 *
 * Mathematical property:
 * Partitioning K non-zero balances into the maximum number C of disjoint
 * non-empty zero-sum subsets yields the true minimum transaction count: K - C.
 *
 * Algorithm:
 * 1. Validate integer paise & exact zero-sum invariant (sum === 0).
 * 2. Remove all 0-balance members (0 transactions needed).
 * 3. Cancel exact opposite pairs (+X and -X) in O(K) using a hash map.
 *    A 2-member zero-sum subset is always minimal and optimal (1 transaction).
 * 4. For remaining K_rem <= EXACT_SOLVER_LIMIT (16):
 *    Run Bitmask Dynamic Programming to find the maximum partition into
 *    disjoint zero-sum subsets, then settle each minimal subset in (s - 1) edges.
 *    Guaranteed mathematically minimum (isGuaranteedMinimum: true).
 * 5. For K_rem > EXACT_SOLVER_LIMIT:
 *    Because general debt simplification is NP-hard, run pair-reduced
 *    largest-debtor/largest-creditor matching and explicitly report
 *    isGuaranteedMinimum: false (never falsely claiming optimality).
 */

export const EXACT_SOLVER_LIMIT = 16;

function buildTransfer(fromItem, toItem, amountPaise, tripId, step) {
  const fromId = String(fromItem.userId || fromItem.id);
  const toId = String(toItem.userId || toItem.id);
  return {
    id: `${tripId}-stl-${fromId}-${toId}-${step}`,
    tripId,
    fromUserId: fromId,
    toUserId: toId,
    fromUser: fromItem,
    toUser: toItem,
    amountPaise,
    upiId: toItem.upiId || '',
  };
}

function settleMinimalZeroSumComponent(items, tripId, startStep) {
  const debtors = [];
  const creditors = [];

  for (const item of items) {
    if (item.netPaise < 0) {
      debtors.push({ item, remaining: -item.netPaise });
    } else if (item.netPaise > 0) {
      creditors.push({ item, remaining: item.netPaise });
    }
  }

  // Sort deterministically by amount desc, then id asc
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
      transfers.push(buildTransfer(d.item, c.item, amt, tripId, step));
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
    if (c === m) {
      componentMasks.push(m);
    } else {
      stack.push(m ^ c);
      stack.push(c);
    }
  }

  const transfers = [];
  let step = startStep;
  for (const compMask of componentMasks) {
    const compItems = [];
    for (let i = 0; i < k; i += 1) {
      if ((compMask & (1 << i)) !== 0) {
        compItems.push(items[i]);
      }
    }
    const compTransfers = settleMinimalZeroSumComponent(compItems, tripId, step);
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
      transfers.push(buildTransfer(d.item, c.item, amt, tripId, step));
      step += 1;
    }

    d.remaining -= amt;
    c.remaining -= amt;
    if (d.remaining === 0) debtors.shift();
    if (c.remaining === 0) creditors.shift();
  }

  return transfers;
}

export function solveMinimumSettlements(memberBalances, tripId = 'trip') {
  if (!Array.isArray(memberBalances)) {
    throw new Error('memberBalances must be an array');
  }

  let totalSum = 0;
  const nonZero = [];

  for (const m of memberBalances) {
    if (!Number.isInteger(m.netPaise)) {
      throw new Error('All netPaise balances must be integers');
    }
    totalSum += m.netPaise;
    if (m.netPaise !== 0) {
      nonZero.push(m);
    }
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

  // Step 1: Exact Opposite-Pair Cancellation (+X and -X)
  const bucketByValue = new Map();
  const matchedIndices = new Set();
  const pairTransfers = [];
  let step = 1;

  for (let i = 0; i < nonZero.length; i += 1) {
    const item = nonZero[i];
    const opposite = -item.netPaise;
    const oppQueue = bucketByValue.get(opposite);

    if (oppQueue && oppQueue.length > 0) {
      const j = oppQueue.shift();
      matchedIndices.add(i);
      matchedIndices.add(j);

      const partner = nonZero[j];
      const debtor = item.netPaise < 0 ? item : partner;
      const creditor = item.netPaise > 0 ? item : partner;

      pairTransfers.push(
        buildTransfer(debtor, creditor, Math.abs(item.netPaise), tripId, step)
      );
      step += 1;
    } else {
      if (!bucketByValue.has(item.netPaise)) {
        bucketByValue.set(item.netPaise, []);
      }
      bucketByValue.get(item.netPaise).push(i);
    }
  }

  const remaining = nonZero.filter((_, idx) => !matchedIndices.has(idx));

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
    const allTransfers = [...pairTransfers, ...dpTransfers];
    return {
      transfers: allTransfers,
      transactionCount: allTransfers.length,
      isGuaranteedMinimum: true,
      algorithm: 'exact_bitmask_dp',
      supportedExactLimit: EXACT_SOLVER_LIMIT,
    };
  }

  const fallbackTransfers = solveGreedyFallback(remaining, tripId, step);
  const allTransfers = [...pairTransfers, ...fallbackTransfers];
  return {
    transfers: allTransfers,
    transactionCount: allTransfers.length,
    isGuaranteedMinimum: false,
    algorithm: 'pair_reduced_greedy_fallback',
    supportedExactLimit: EXACT_SOLVER_LIMIT,
  };
}
