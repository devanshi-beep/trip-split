import { describe, expect, it } from 'vitest';
import {
  calculateEqualSplit,
  formatPaise,
  rupeesToPaise,
  validateCustomSplits,
} from '../utils/currency';
import {
  calculateMemberBalances,
  calculateMinimumSettlements,
  isValidUpiId,
  solveMinimumSettlementsPlan,
} from '../utils/settlements';

describe('Monetary & Paise Utilities', () => {
  it('converts rupee strings/numbers to exact integer paise', () => {
    expect(rupeesToPaise('1250.50')).toBe(125050);
    expect(rupeesToPaise(100)).toBe(10000);
    expect(rupeesToPaise('₹2,400')).toBe(240000);
  });

  it('formats paise in Indian numbering cleanly', () => {
    expect(formatPaise(1440000)).toBe('₹14,400');
    expect(formatPaise(125050)).toBe('₹1,250.50');
    expect(formatPaise(-50000)).toBe('-₹500');
  });

  it('distributes equal split remainders so splits sum exactly to totalPaise', () => {
    const splits = calculateEqualSplit(1000, ['u1', 'u2', 'u3']);
    expect(splits).toEqual([
      { memberId: 'u1', amountPaise: 334 },
      { memberId: 'u2', amountPaise: 333 },
      { memberId: 'u3', amountPaise: 333 },
    ]);
    expect(splits.reduce((acc, s) => acc + s.amountPaise, 0)).toBe(1000);
  });

  it('validates custom splits strictly against totalPaise', () => {
    const invalid = validateCustomSplits(10000, [
      { memberId: 'u1', amountPaise: 4000 },
      { memberId: 'u2', amountPaise: 5000 },
    ]);
    expect(invalid.valid).toBe(false);
    expect(invalid.diffPaise).toBe(1000);

    const valid = validateCustomSplits(10000, [
      { memberId: 'u1', amountPaise: 4500 },
      { memberId: 'u2', amountPaise: 5500 },
    ]);
    expect(valid.valid).toBe(true);
  });
});

describe('Zero-Sum Balances & Exact Minimum Settlements', () => {
  const members = [
    { id: 'a', name: 'Aarav', upiId: 'aarav@okicici' },
    { id: 'b', name: 'Diya', upiId: 'diya@oksbi' },
    { id: 'c', name: 'Kabir', upiId: 'kabir@okaxis' },
  ];

  it('calculates paidPaise, sharePaise, zero-sum netPaise, and minimum transfers', () => {
    const expenses = [
      {
        id: 'e1',
        paidBy: 'a',
        amountPaise: 90000,
        splits: [
          { memberId: 'a', amountPaise: 30000 },
          { memberId: 'b', amountPaise: 30000 },
          { memberId: 'c', amountPaise: 30000 },
        ],
      },
      {
        id: 'e2',
        paidBy: 'b',
        amountPaise: 30000,
        splits: [
          { memberId: 'a', amountPaise: 10000 },
          { memberId: 'b', amountPaise: 10000 },
          { memberId: 'c', amountPaise: 10000 },
        ],
      },
    ];

    const balances = calculateMemberBalances(members, expenses, []);
    expect(balances.reduce((s, m) => s + m.netPaise, 0)).toBe(0);
    expect(balances[0]).toMatchObject({ paidPaise: 90000, sharePaise: 40000, netPaise: 50000 });

    const transfers = calculateMinimumSettlements(balances, 't1');
    expect(transfers).toHaveLength(2);
    expect(transfers.reduce((s, t) => s + t.amountPaise, 0)).toBe(50000);
    expect(transfers[0].toMember.upiId).toBe('aarav@okicici');
  });

  it('settles two independent groups of 3 in exactly 4 payments (true minimum)', () => {
    const sixMembers = [
      { id: 'a1', name: 'A1', upiId: 'a1@okicici' },
      { id: 'a2', name: 'A2', upiId: 'a2@okicici' },
      { id: 'a3', name: 'A3', upiId: 'a3@okicici' },
      { id: 'b1', name: 'B1', upiId: 'b1@okicici' },
      { id: 'b2', name: 'B2', upiId: 'b2@okicici' },
      { id: 'b3', name: 'B3', upiId: 'b3@okicici' },
    ];
    const balances = sixMembers.map((m, idx) => ({
      ...m,
      netPaise: [100000, -50000, -50000, 90000, -60000, -30000][idx],
    }));

    const plan = solveMinimumSettlementsPlan(balances, 't-6');
    expect(plan.isGuaranteedMinimum).toBe(true);
    expect(plan.algorithm).toBe('exact_bitmask_dp');
    expect(plan.transactionCount).toBe(4);
  });

  it('validates UPI IDs accurately', () => {
    expect(isValidUpiId('aarav.sharma@okicici')).toBe(true);
    expect(isValidUpiId('invalid-upi')).toBe(false);
    expect(isValidUpiId('a@b')).toBe(false);
  });
});
