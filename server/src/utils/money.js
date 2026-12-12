/**
 * Monetary invariants:
 * - All monetary values are stored strictly as integer paise (₹1 = 100 paise).
 * - Equal splits distribute remainder paise deterministically so sum === amountPaise.
 * - Custom splits must sum exactly to amountPaise.
 * - Member net balances always sum strictly to 0.
 */

export const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;

export function isValidUpiId(upiId) {
  return typeof upiId === 'string' && UPI_REGEX.test(upiId.trim());
}

export function calculateEqualSplits(amountPaise, memberUserIds) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new Error('amountPaise must be a positive integer');
  }
  if (!Array.isArray(memberUserIds) || memberUserIds.length === 0) {
    throw new Error('At least one memberUserId is required for an equal split');
  }

  const count = memberUserIds.length;
  const base = Math.floor(amountPaise / count);
  const remainder = amountPaise % count;

  return memberUserIds.map((userId, index) => ({
    userId,
    amountPaise: base + (index < remainder ? 1 : 0),
  }));
}

/**
 * Computes each member's:
 * - paidPaise: total contribution paid across expenses
 * - sharePaise: total fair share owed across expense splits
 * - settledOutPaise: completed settlements paid out by this member
 * - settledInPaise: completed settlements received by this member
 * - netPaise: paidPaise - sharePaise + settledOutPaise - settledInPaise
 *
 * Enforces the zero-sum invariant: sum(netPaise) === 0.
 */
export function calculateMemberBalances(memberUserIds, expenses, completedSettlements = []) {
  const statsMap = new Map();
  for (const id of memberUserIds) {
    statsMap.set(String(id), {
      userId: String(id),
      paidPaise: 0,
      sharePaise: 0,
      settledOutPaise: 0,
      settledInPaise: 0,
      netPaise: 0,
    });
  }

  for (const exp of expenses) {
    if (!Number.isInteger(exp.amountPaise) || exp.amountPaise < 0) {
      throw new Error('Expense amountPaise must be a non-negative integer');
    }
    const payerId = String(exp.paidBy?._id || exp.paidBy);
    if (!statsMap.has(payerId)) {
      throw new Error(`Expense payer ${payerId} is not in trip members`);
    }
    statsMap.get(payerId).paidPaise += exp.amountPaise;

    let splitSum = 0;
    for (const s of exp.splits || []) {
      const uid = String(s.userId?._id || s.userId);
      if (!Number.isInteger(s.amountPaise) || s.amountPaise < 0) {
        throw new Error('Split amountPaise must be a non-negative integer');
      }
      if (!statsMap.has(uid)) {
        throw new Error(`Split participant ${uid} is not in trip members`);
      }
      statsMap.get(uid).sharePaise += s.amountPaise;
      splitSum += s.amountPaise;
    }

    if (splitSum !== exp.amountPaise) {
      throw new Error(
        `Expense split sum (${splitSum}) does not equal amountPaise (${exp.amountPaise})`
      );
    }
  }

  for (const stl of completedSettlements) {
    if (stl.status !== 'completed') continue;
    const fromId = String(stl.fromUserId?._id || stl.fromUserId);
    const toId = String(stl.toUserId?._id || stl.toUserId);
    if (statsMap.has(fromId) && statsMap.has(toId)) {
      statsMap.get(fromId).settledOutPaise += stl.amountPaise;
      statsMap.get(toId).settledInPaise += stl.amountPaise;
    }
  }

  let zeroSum = 0;
  const balances = Array.from(statsMap.values()).map((entry) => {
    entry.netPaise =
      entry.paidPaise -
      entry.sharePaise +
      entry.settledOutPaise -
      entry.settledInPaise;
    zeroSum += entry.netPaise;
    return entry;
  });

  if (zeroSum !== 0) {
    throw new Error(`Zero-sum balance invariant violated (sum = ${zeroSum} paise)`);
  }

  return balances;
}
