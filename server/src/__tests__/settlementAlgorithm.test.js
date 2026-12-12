import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { calculateEqualSplits, calculateMemberBalances } from '../utils/money.js';
import { EXACT_SOLVER_LIMIT, solveMinimumSettlements } from '../utils/settlementSolver.js';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './setup.js';

const app = createApp();

/**
 * Helper to verify that applying generated transfers zeroes out every member's balance.
 */
function assertTransfersSettleBalances(balances, transfers) {
  const remaining = new Map(balances.map((b) => [String(b.userId), b.netPaise]));
  for (const t of transfers) {
    expect(Number.isInteger(t.amountPaise)).toBe(true);
    expect(t.amountPaise).toBeGreaterThan(0);
    remaining.set(t.fromUserId, remaining.get(t.fromUserId) + t.amountPaise);
    remaining.set(t.toUserId, remaining.get(t.toUserId) - t.amountPaise);
  }
  for (const [, bal] of remaining.entries()) {
    expect(bal).toBe(0);
  }
}

describe('Phase 5: Balance Calculation & Exact Minimum-Settlement Algorithm', () => {
  it('1. handles 2-person trips with unequal contributions and zero balances', () => {
    const members = ['u1', 'u2'];
    const expenses = [
      {
        paidBy: 'u1',
        amountPaise: 250050,
        splits: [
          { userId: 'u1', amountPaise: 125025 },
          { userId: 'u2', amountPaise: 125025 },
        ],
      },
    ];

    const balances = calculateMemberBalances(members, expenses);
    expect(balances[0]).toMatchObject({ paidPaise: 250050, sharePaise: 125025, netPaise: 125025 });
    expect(balances[1]).toMatchObject({ paidPaise: 0, sharePaise: 125025, netPaise: -125025 });
    expect(balances.reduce((s, b) => s + b.netPaise, 0)).toBe(0);

    const plan = solveMinimumSettlements(balances, 't-2');
    expect(plan.transactionCount).toBe(1);
    expect(plan.isGuaranteedMinimum).toBe(true);
    assertTransfersSettleBalances(balances, plan.transfers);
  });

  it('2. handles 3-person trips with paise precision, multiple expenses, and custom splits', () => {
    const members = ['u1', 'u2', 'u3'];
    const expenses = [
      {
        paidBy: 'u1',
        amountPaise: 1000, // ₹10.00 split equally -> 334, 333, 333
        splits: calculateEqualSplits(1000, members),
      },
      {
        paidBy: 'u2',
        amountPaise: 5000,
        splits: [
          { userId: 'u1', amountPaise: 1000 },
          { userId: 'u2', amountPaise: 1500 },
          { userId: 'u3', amountPaise: 2500 },
        ],
      },
    ];

    const balances = calculateMemberBalances(members, expenses);
    expect(balances.reduce((s, b) => s + b.netPaise, 0)).toBe(0);
    // u1: paid 1000, share 334+1000=1334 => -334
    // u2: paid 5000, share 333+1500=1833 => +3167
    // u3: paid 0,    share 333+2500=2833 => -2833
    expect(balances.map((b) => b.netPaise)).toEqual([-334, 3167, -2833]);

    const plan = solveMinimumSettlements(balances, 't-3');
    expect(plan.transactionCount).toBe(2);
    expect(plan.isGuaranteedMinimum).toBe(true);
    assertTransfersSettleBalances(balances, plan.transfers);
  });

  it('3. handles 6-person trips with two independent groups of 3 in exactly 4 payments (beating greedy 5)', () => {
    // Group A (a1, a2, a3): [+100000, -50000, -50000] -> needs 2 payments
    // Group B (b1, b2, b3): [+90000, -60000, -30000]  -> needs 2 payments
    // Naive largest-debtor/largest-creditor greedy takes 5 payments (-60000 -> +100000)!
    // Exact Bitmask DP finds the true mathematical minimum: 4 payments!
    const members = ['a1', 'a2', 'a3', 'b1', 'b2', 'b3'];
    const expenses = [
      {
        paidBy: 'a1',
        amountPaise: 150000,
        splits: calculateEqualSplits(150000, ['a1', 'a2', 'a3']),
      },
      {
        paidBy: 'b1',
        amountPaise: 180000,
        splits: [
          { userId: 'b1', amountPaise: 90000 },
          { userId: 'b2', amountPaise: 60000 },
          { userId: 'b3', amountPaise: 30000 },
        ],
      },
    ];

    const balances = calculateMemberBalances(members, expenses);
    expect(balances.reduce((s, b) => s + b.netPaise, 0)).toBe(0);

    const plan = solveMinimumSettlements(balances, 't-6-indep');
    expect(plan.isGuaranteedMinimum).toBe(true);
    expect(plan.algorithm).toBe('exact_bitmask_dp');
    expect(plan.transactionCount).toBe(4);
    assertTransfersSettleBalances(balances, plan.transfers);
  });

  it('4. handles 9-person trip with 3 independent sub-groups + zero balances cleanly', () => {
    // 3 independent sub-groups of 3 + 1 zero-balance member (10 total)
    const balances = [
      { userId: 'g1a', netPaise: 10000 },
      { userId: 'g1b', netPaise: -4000 },
      { userId: 'g1c', netPaise: -6000 },
      { userId: 'g2a', netPaise: 15000 },
      { userId: 'g2b', netPaise: -7000 },
      { userId: 'g2c', netPaise: -8000 },
      { userId: 'g3a', netPaise: 21000 },
      { userId: 'g3b', netPaise: -10000 },
      { userId: 'g3c', netPaise: -11000 },
      { userId: 'z0', netPaise: 0 },
    ];

    const plan = solveMinimumSettlements(balances, 't-9');
    expect(plan.isGuaranteedMinimum).toBe(true);
    // 9 non-zero members partitioned into 3 zero-sum groups => 9 - 3 = 6 payments
    expect(plan.transactionCount).toBe(6);
    expect(plan.transfers.some((t) => t.fromUserId === 'z0' || t.toUserId === 'z0')).toBe(false);
    assertTransfersSettleBalances(balances, plan.transfers);
  });

  it('5. handles exact limit (16 non-zero) optimally and larger groups (>16) honestly', () => {
    // Exactly 16 non-pair non-zero members (4 independent groups of 4: [+300, -100, -100, -100] scaled distinctly)
    const balances16 = [
      { userId: 'm1', netPaise: 30001 },
      { userId: 'm2', netPaise: -10000 },
      { userId: 'm3', netPaise: -10000 },
      { userId: 'm4', netPaise: -10001 },
      { userId: 'm5', netPaise: 40002 },
      { userId: 'm6', netPaise: -13000 },
      { userId: 'm7', netPaise: -13000 },
      { userId: 'm8', netPaise: -14002 },
      { userId: 'm9', netPaise: 50003 },
      { userId: 'm10', netPaise: -15000 },
      { userId: 'm11', netPaise: -17000 },
      { userId: 'm12', netPaise: -18003 },
      { userId: 'm13', netPaise: 60004 },
      { userId: 'm14', netPaise: -19000 },
      { userId: 'm15', netPaise: -20000 },
      { userId: 'm16', netPaise: -21004 },
    ];
    const plan16 = solveMinimumSettlements(balances16, 't-16');
    expect(plan16.isGuaranteedMinimum).toBe(true);
    expect(plan16.transactionCount).toBe(12); // 16 - 4 = 12
    assertTransfersSettleBalances(balances16, plan16.transfers);

    // Larger group exceeding EXACT_SOLVER_LIMIT (18 non-pair non-zero members)
    const balances18 = Array.from({ length: 17 }, (_, i) => ({
      userId: `big-${i}`,
      netPaise: -(1000 + i * 17),
    }));
    const debtSum = balances18.reduce((s, b) => s - b.netPaise, 0);
    balances18.push({ userId: 'big-creditor', netPaise: debtSum });

    expect(balances18.length).toBeGreaterThan(EXACT_SOLVER_LIMIT);
    const plan18 = solveMinimumSettlements(balances18, 't-18');
    expect(plan18.isGuaranteedMinimum).toBe(false);
    expect(plan18.algorithm).toBe('pair_reduced_greedy_fallback');
    assertTransfersSettleBalances(balances18, plan18.transfers);
  });

  it('6. rejects non-zero-sum balances and handles all-zero balances', () => {
    expect(() =>
      solveMinimumSettlements([
        { userId: 'a', netPaise: 100 },
        { userId: 'b', netPaise: -99 },
      ])
    ).toThrow(/Zero-sum invariant violated/i);

    const allZero = solveMinimumSettlements([
      { userId: 'a', netPaise: 0 },
      { userId: 'b', netPaise: 0 },
    ]);
    expect(allZero.transactionCount).toBe(0);
    expect(allZero.isGuaranteedMinimum).toBe(true);
  });
});

describe('Phase 5 API Integration: GET /api/trips/:tripId/settlement-plan', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  it('computes contributions, fair shares, zero-sum balances, and optimal 4-payment plan via MongoDB', async () => {
    const users = [];
    const agents = [];
    for (let i = 0; i < 6; i += 1) {
      const agent = request.agent(app);
      const res = await agent.post('/api/auth/register').send({
        name: `Traveler ${i + 1}`,
        email: `t${i + 1}@ts.in`,
        upiId: `t${i + 1}@okicici`,
        password: 'password123',
      });
      agents.push(agent);
      users.push(res.body.data.user);
    }

    const tripRes = await agents[0].post('/api/trips').send({
      title: 'Six Friends Double-Group Trip',
      memberIds: users.slice(1).map((u) => u._id),
    });
    const tripId = tripRes.body.data.trip._id;

    // Group 1 (u0, u1, u2): u0 pays 150000 equally -> [+100000, -50000, -50000]
    await agents[0].post(`/api/trips/${tripId}/expenses`).send({
      title: 'Group 1 Chalet',
      category: 'Stay',
      amountPaise: 150000,
      paidBy: users[0]._id,
      splitMode: 'equal',
      participantIds: [users[0]._id, users[1]._id, users[2]._id],
    });

    // Group 2 (u3, u4, u5): u3 pays 180000 custom -> [+90000, -60000, -30000]
    await agents[3].post(`/api/trips/${tripId}/expenses`).send({
      title: 'Group 2 Rafting',
      category: 'Activities',
      amountPaise: 180000,
      paidBy: users[3]._id,
      splitMode: 'custom',
      splits: [
        { userId: users[3]._id, amountPaise: 90000 },
        { userId: users[4]._id, amountPaise: 60000 },
        { userId: users[5]._id, amountPaise: 30000 },
      ],
    });

    const planRes = await agents[0].get(`/api/trips/${tripId}/settlement-plan`);
    expect(planRes.status).toBe(200);
    const { balances, balanceSummary, settlementPlan } = planRes.body.data;

    expect(balanceSummary.totalSpentPaise).toBe(330000);
    expect(balanceSummary.totalZeroSumCheckPaise).toBe(0);
    expect(balances.find((b) => b.userId === users[0]._id)).toMatchObject({
      paidPaise: 150000,
      sharePaise: 50000,
      netPaise: 100000,
    });
    expect(settlementPlan.isGuaranteedMinimum).toBe(true);
    expect(settlementPlan.algorithm).toBe('exact_bitmask_dp');
    expect(settlementPlan.transactionCount).toBe(4);
  });
});
