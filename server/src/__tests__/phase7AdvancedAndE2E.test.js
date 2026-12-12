import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { convertToInrPaise } from '../utils/currencies.js';
import { parseReceiptText } from '../utils/receiptParser.js';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './setup.js';

const app = createApp();

describe('Phase 7: Multi-Currency, Receipt OCR Parser, Analytics, Summary & Full E2E Lifecycle', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  it('converts foreign currencies explicitly into integer INR paise', () => {
    const usd = convertToInrPaise({
      originalCurrency: 'USD',
      originalAmountMajor: 20,
      exchangeRateToInr: 84.5,
    });
    expect(usd).toEqual({
      originalCurrency: 'USD',
      originalAmountMinor: 2000,
      exchangeRateToInr: 84.5,
      amountPaise: 169000,
    });

    const jpy = convertToInrPaise({
      originalCurrency: 'JPY',
      originalAmountMajor: 1000,
      exchangeRateToInr: 0.56,
    });
    expect(jpy.originalAmountMinor).toBe(1000);
    expect(jpy.amountPaise).toBe(56000);
  });

  it('parses OCR receipt text for merchant, total, currency, date, and category', () => {
    const sampleOcr = `
      PINEWOOD MOUNTAIN CAFE
      Old Manali Road
      Date: 2026-08-12
      Filter Coffee x2    240.00
      Trout Platter      950.00
      GST 5%              59.50
      GRAND TOTAL        ₹1,249.50
    `;

    const parsed = parseReceiptText(sampleOcr);
    expect(parsed.extractedTitle).toBe('PINEWOOD MOUNTAIN CAFE');
    expect(parsed.extractedAmountMajor).toBe(1249.5);
    expect(parsed.extractedAmountPaise).toBe(124950);
    expect(parsed.detectedCurrency).toBe('INR');
    expect(parsed.extractedDate).toBe('2026-08-12');
    expect(parsed.detectedCategory).toBe('Food');
  });

  it('validates receipt upload MIME types and missing files on POST /api/expenses/parse-receipt', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Tester',
      email: 'tester@ts.in',
      upiId: 'tester@okicici',
      password: 'password123',
    });

    const noFile = await agent.post('/api/expenses/parse-receipt');
    expect(noFile.status).toBe(400);

    const badType = await agent
      .post('/api/expenses/parse-receipt')
      .attach('receipt', Buffer.from('plain text'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(badType.status).toBe(400);
  });

  it('runs complete E2E lifecycle: Register -> UPI Verify -> Trip -> Invite Join -> Multi-Currency & Custom Expenses -> Analytics -> Summary -> Full Settlement', async () => {
    // 1. Register 3 travelers
    const agentA = request.agent(app);
    const regA = await agentA.post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@ts.in',
      upiId: 'aarav@okicici',
      password: 'password123',
    });
    const userA = regA.body.data.user;

    const agentB = request.agent(app);
    const regB = await agentB.post('/api/auth/register').send({
      name: 'Diya Nair',
      email: 'diya@ts.in',
      upiId: 'diya@oksbi',
      password: 'password123',
    });
    const userB = regB.body.data.user;

    const agentC = request.agent(app);
    const regC = await agentC.post('/api/auth/register').send({
      name: 'Kabir Mehta',
      email: 'kabir@ts.in',
      upiId: 'kabir@okaxis',
      password: 'password123',
    });
    const userC = regC.body.data.user;

    // 2. Verify UPI IDs
    const verifyA = await agentA.post('/api/users/me/upi/verify').send({});
    expect(verifyA.status).toBe(200);
    expect(verifyA.body.data.user.upiVerified).toBe(true);

    // 3. Create trip and generate secure invite
    const tripRes = await agentA.post('/api/trips').send({
      title: 'Andaman Coral Trail',
      location: 'Havelock Island',
      category: 'Coastal',
      theme: 'slate',
      dateRange: 'Nov 10 – Nov 15',
    });
    expect(tripRes.status).toBe(201);
    const tripId = tripRes.body.data.trip._id;
    const inviteToken = tripRes.body.data.inviteToken;

    // 4. Diya joins via invite link; Aarav adds Kabir by email
    const joinB = await agentB.post(`/api/invites/${inviteToken}/join`);
    expect(joinB.status).toBe(201);

    const addC = await agentA
      .post(`/api/trips/${tripId}/members`)
      .send({ email: 'kabir@ts.in' });
    expect(addC.status).toBe(201);

    // 5. Aarav logs a multi-currency Stay expense: USD 20.00 @ ₹84.50 = 169000 paise (equal across 3 -> 56334, 56333, 56333)
    const fx = convertToInrPaise({
      originalCurrency: 'USD',
      originalAmountMajor: 20,
      exchangeRateToInr: 84.5,
    });
    const exp1 = await agentA.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Ferry Booking (USD)',
      category: 'Transport',
      amountPaise: fx.amountPaise,
      originalCurrency: fx.originalCurrency,
      originalAmountMinor: fx.originalAmountMinor,
      exchangeRateToInr: fx.exchangeRateToInr,
      paidBy: userA._id,
      splitMode: 'equal',
      expenseDate: '2026-11-10',
    });
    expect(exp1.status).toBe(201);
    expect(exp1.body.data.originalCurrency).toBe('USD');

    // 6. Diya logs a custom-split Food expense: ₹900 (90000 paise)
    const exp2 = await agentB.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Seafood Dinner',
      category: 'Food',
      amountPaise: 90000,
      paidBy: userB._id,
      splitMode: 'custom',
      splits: [
        { userId: userA._id, amountPaise: 30000 },
        { userId: userB._id, amountPaise: 30000 },
        { userId: userC._id, amountPaise: 30000 },
      ],
      expenseDate: '2026-11-11',
    });
    expect(exp2.status).toBe(201);

    // 7. Analytics & Shareable Summary
    const analyticsRes = await agentA.get(`/api/analytics?tripId=${tripId}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.summary.totalSpentPaise).toBe(259000);
    expect(analyticsRes.body.data.categoryBreakdown).toHaveLength(2);
    expect(
      analyticsRes.body.data.insights.some((i) => i.id === 'multi-currency')
    ).toBe(true);

    const summaryRes = await agentA.get(`/api/trips/${tripId}/summary`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.shareText).toContain('Andaman Coral Trail');
    expect(summaryRes.body.data.shareText).toContain('Minimum UPI Settlement Plan');

    // 8. Execute every optimal settlement in settlementPlan until completely settled
    const planRes = await agentA.get(`/api/trips/${tripId}/settlement-plan`);
    expect(planRes.status).toBe(200);
    expect(planRes.body.data.balanceSummary.totalZeroSumCheckPaise).toBe(0);

    const transfers = planRes.body.data.settlementPlan.transfers;
    expect(transfers.length).toBeGreaterThan(0);

    for (const t of transfers) {
      const conf = await agentA.post('/api/settlements/confirm').send({
        tripId,
        fromUserId: t.fromUserId,
        toUserId: t.toUserId,
        amountPaise: t.amountPaise,
        upiRef: `UTR-E2E-${t.amountPaise}`,
      });
      expect(conf.status).toBe(201);
    }

    // 9. Verify all balances are now ₹0 and 0 transfers remain
    const finalPlan = await agentA.get(`/api/trips/${tripId}/settlement-plan`);
    expect(finalPlan.body.data.settlementPlan.transactionCount).toBe(0);
    expect(
      finalPlan.body.data.balances.every((b) => b.netPaise === 0)
    ).toBe(true);
  });
});
