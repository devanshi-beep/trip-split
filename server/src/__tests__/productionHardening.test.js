import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { convertToInrPaise } from '../utils/currencies.js';
import { calculateEqualSplits } from '../utils/money.js';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './setup.js';

const app = createApp();

describe('Production Hardening: Security, Financial Edge Cases, Historical Members & Settlement Concurrency', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  it('handles 1-person trip, 1-paise splits, safe-integer limits, duplicate split rejection, and FX checks', async () => {
    expect(calculateEqualSplits(1, ['u1', 'u2', 'u3']).map((s) => s.amountPaise)).toEqual([
      1, 0, 0,
    ]);
    expect(() =>
      convertToInrPaise({ originalCurrency: 'USD', originalAmountMajor: 10, exchangeRateToInr: 0 })
    ).toThrow(/positive number/i);

    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      name: 'Solo Traveler',
      email: 'solo@tripsplit.in',
      upiId: 'solo@okicici',
      password: 'password123',
    });
    const uid = reg.body.data.user._id;

    const tripRes = await agent.post('/api/trips').send({ title: 'Solo Backpack' });
    expect(tripRes.status).toBe(201);
    const tripId = tripRes.body.data.trip._id;

    const soloExp = await agent.post(`/api/trips/${tripId}/expenses`).send({
      title: '1 Paise Test',
      amountPaise: 1,
      paidBy: uid,
      splitMode: 'equal',
    });
    expect(soloExp.status).toBe(201);

    const snap = await agent.get(`/api/trips/${tripId}`);
    expect(snap.status).toBe(200);
    expect(snap.body.data.balanceSummary.totalZeroSumCheckPaise).toBe(0);
    expect(snap.body.data.settlementPlan.transactionCount).toBe(0);

    // Reject duplicate participant in custom split
    const dupSplit = await agent.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Duplicate Split',
      amountPaise: 100,
      paidBy: uid,
      splitMode: 'custom',
      splits: [
        { userId: uid, amountPaise: 50 },
        { userId: uid, amountPaise: 50 },
      ],
    });
    expect(dupSplit.status).toBe(400);

    // Reject unsafe oversized paise values
    const tooBig = await agent.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Overflow Expense',
      amountPaise: Number.MAX_SAFE_INTEGER,
      paidBy: uid,
      splitMode: 'equal',
    });
    expect(tooBig.status).toBe(400);

    // Reject mismatched FX amountPaise
    const badFx = await agent.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Bad FX Expense',
      amountPaise: 5000,
      originalCurrency: 'USD',
      originalAmountMinor: 1000,
      exchangeRateToInr: 84.5,
      paidBy: uid,
      splitMode: 'equal',
    });
    expect(badFx.status).toBe(400);
  });

  it('keeps financial snapshots, settlements, summary, and analytics working after a member with expenses leaves', async () => {
    const owner = request.agent(app);
    const member = request.agent(app);

    const regA = await owner.post('/api/auth/register').send({
      name: 'Owner A',
      email: 'ownera@tripsplit.in',
      upiId: 'ownera@okicici',
      password: 'password123',
    });
    const regB = await member.post('/api/auth/register').send({
      name: 'Member B',
      email: 'memberb@tripsplit.in',
      upiId: 'memberb@oksbi',
      password: 'password123',
    });
    const uidA = regA.body.data.user._id;
    const uidB = regB.body.data.user._id;

    const tripRes = await owner.post('/api/trips').send({
      title: 'Departed Member Ledger',
      memberIds: [uidB],
    });
    const tripId = tripRes.body.data.trip._id;

    await owner.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Shared Villa',
      amountPaise: 200000,
      paidBy: uidA,
      splitMode: 'equal',
    });

    // Member B leaves the trip even though they owe ₹1,000 from Shared Villa
    const leaveRes = await member.delete(`/api/trips/${tripId}/members/${uidB}`);
    expect(leaveRes.status).toBe(200);

    const [tripSnap, stlRes, summaryRes, analyticsRes] = await Promise.all([
      owner.get(`/api/trips/${tripId}`),
      owner.get('/api/settlements'),
      owner.get(`/api/trips/${tripId}/summary`),
      owner.get(`/api/analytics?tripId=${tripId}`),
    ]);

    expect(tripSnap.status).toBe(200);
    expect(tripSnap.body.data.balanceSummary.totalZeroSumCheckPaise).toBe(0);
    expect(tripSnap.body.data.settlementPlan.transfers[0].amountPaise).toBe(100000);
    expect(stlRes.status).toBe(200);
    expect(summaryRes.status).toBe(200);
    expect(analyticsRes.status).toBe(200);
  });

  it('prevents concurrent double-settlement and preserves settlementVersion on invalid confirmation', async () => {
    const owner = request.agent(app);
    const debtor = request.agent(app);

    const regA = await owner.post('/api/auth/register').send({
      name: 'Creditor',
      email: 'creditor@tripsplit.in',
      upiId: 'creditor@okicici',
      password: 'password123',
    });
    const regB = await debtor.post('/api/auth/register').send({
      name: 'Debtor',
      email: 'debtor@tripsplit.in',
      upiId: 'debtor@oksbi',
      password: 'password123',
    });
    const uidA = regA.body.data.user._id;
    const uidB = regB.body.data.user._id;

    const tripRes = await owner.post('/api/trips').send({
      title: 'Concurrency Test',
      memberIds: [uidB],
    });
    const tripId = tripRes.body.data.trip._id;

    await owner.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Flight Tickets',
      amountPaise: 100000,
      paidBy: uidA,
      splitMode: 'equal',
    });

    // Invalid overpayment should fail without corrupting settlementVersion
    const overpay = await debtor.post('/api/settlements/confirm').send({
      tripId,
      fromUserId: uidB,
      toUserId: uidA,
      amountPaise: 999999,
    });
    expect(overpay.status).toBe(409);

    // Simultaneous confirmations even WITHOUT expectedSettlementVersion must allow only ONE
    const [r1, r2] = await Promise.all([
      debtor.post('/api/settlements/confirm').send({
        tripId,
        fromUserId: uidB,
        toUserId: uidA,
        amountPaise: 50000,
      }),
      debtor.post('/api/settlements/confirm').send({
        tripId,
        fromUserId: uidB,
        toUserId: uidA,
        amountPaise: 50000,
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('enforces input validation, magic-byte receipt checks, malformed JSON handling, CSRF origin checks, and invite flag preservation', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Sec Tester',
      email: 'sec@tripsplit.in',
      upiId: 'sec@okicici',
      password: 'password123',
    });

    // Reject MongoDB operator injection on GET /api/trips?status[$ne]=settled
    const opInj = await agent.get('/api/trips?status[$ne]=settled');
    expect(opInj.status).toBe(400);

    // Validate POST /api/users/me/upi/verify with non-string input
    const badUpiType = await agent.post('/api/users/me/upi/verify').send({ upiId: { $gt: '' } });
    expect(badUpiType.status).toBe(400);

    // Reject spoofed image content claiming image/png
    const spoofedPng = await agent
      .post('/api/expenses/parse-receipt')
      .attach('receipt', Buffer.from('not-a-real-png-file-at-all'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(spoofedPng.status).toBe(400);
    expect(spoofedPng.body?.error?.code).toBe('INVALID_FILE_SIGNATURE');

    // Malformed JSON returns 400 (not 500)
    const malformed = await agent
      .post('/api/trips')
      .set('Content-Type', 'application/json')
      .send('{"title": ');
    expect(malformed.status).toBe(400);
    expect(malformed.body?.error?.code).toBe('INVALID_JSON');

    // Cross-site cookie mutation from untrusted Origin is rejected
    const csrfBlocked = await agent
      .post('/api/users/me/upi/verify')
      .set('Origin', 'https://evil-attacker.example')
      .send({});
    expect(csrfBlocked.status).toBe(403);

    // manageTripInvite disabling invites must NOT reset inviteExpiresAt
    const tripRes = await agent.post('/api/trips').send({ title: 'Invite Expiry Check' });
    const tripId = tripRes.body.data.trip._id;
    const origExpires = tripRes.body.data.trip.inviteExpiresAt;
    const disableRes = await agent.post(`/api/trips/${tripId}/invite`).send({
      inviteEnabled: false,
    });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.data.inviteEnabled).toBe(false);
    expect(disableRes.body.data.inviteExpiresAt).toBe(origExpires);
  });
});
