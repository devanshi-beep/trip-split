import http from 'http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { initSocketServer } from '../socket/index.js';
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from './setup.js';

describe('Settlement History Workflow, Reminders, Notification Center & PDF/CSV Reports', () => {
  let app;
  let httpServer;
  let io;
  let baseUrl;

  beforeAll(async () => {
    await setupTestDatabase();
    app = createApp();
    httpServer = http.createServer(app);
    io = initSocketServer(httpServer);
    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (io) io.close();
    if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  async function registerAndAgent({ name, email, upiId }) {
    const agent = request.agent(httpServer);
    const res = await agent.post('/api/auth/register').send({
      name,
      email,
      upiId,
      password: 'password123',
    });
    expect(res.status).toBe(201);
    const authCookie = (res.headers['set-cookie']?.[0] || '').split(';')[0];
    return { agent, user: res.body.data.user, cookie: authCookie };
  }

  it('runs complete settlement workflow (initiate -> pending -> submit -> dispute -> resubmit -> verify -> cancel) & history filters', async () => {
    const aarav = await registerAndAgent({
      name: 'Aarav',
      email: 'aarav@wf.test',
      upiId: 'aarav@okicici',
    });
    const diya = await registerAndAgent({
      name: 'Diya',
      email: 'diya@wf.test',
      upiId: 'diya@ybl',
    });
    const outsider = await registerAndAgent({
      name: 'Outsider',
      email: 'outsider@wf.test',
      upiId: 'outsider@sbi',
    });

    const tripRes = await aarav.agent.post('/api/trips').send({
      title: 'Coorg Coffee Run',
      budgetPaise: 500000,
    });
    const tripId = tripRes.body.data.trip._id;

    await aarav.agent.post(`/api/trips/${tripId}/members`).send({ email: 'diya@wf.test' });

    // Diya pays ₹1,200 split equally -> Aarav owes Diya ₹600 (60000 paise)
    const expRes = await diya.agent.post('/api/expenses').send({
      tripId,
      title: 'Homestay Villa',
      category: 'Stay',
      amountPaise: 120000,
      paidBy: diya.user._id,
      splitMode: 'equal',
    });
    expect(expRes.status).toBe(201);

    // 1. Payer initiates UPI handoff -> pending (balances MUST remain unchanged)
    const initRes = await aarav.agent.post('/api/settlements/initiate').send({
      tripId,
      fromUserId: aarav.user._id,
      toUserId: diya.user._id,
      amountPaise: 60000,
      note: 'Opening GPay',
    });
    expect(initRes.status).toBe(201);
    const settlementId = initRes.body.data.settlement._id;
    expect(initRes.body.data.settlement.status).toBe('pending');

    // Duplicate open request must be blocked
    const dupInit = await aarav.agent.post('/api/settlements/initiate').send({
      tripId,
      fromUserId: aarav.user._id,
      toUserId: diya.user._id,
      amountPaise: 60000,
    });
    expect(dupInit.status).toBe(409);
    expect(dupInit.body.error.code).toBe('DUPLICATE_SETTLEMENT_REQUEST');

    // Pending settlement must NOT settle balances yet
    const planWhilePending = await aarav.agent.get(`/api/trips/${tripId}/settlement-plan`);
    expect(planWhilePending.body.data.settlementPlan.transfers).toHaveLength(1);
    expect(planWhilePending.body.data.settlementPlan.transfers[0].amountPaise).toBe(60000);

    // Outsider cannot submit or verify
    const outsiderSubmit = await outsider.agent
      .patch(`/api/settlements/${settlementId}/submit`)
      .send({ upiRef: 'FAKE123' });
    expect(outsiderSubmit.status).toBe(403);

    // 2. Payer submits UPI reference -> awaiting_verification
    const submitRes = await aarav.agent
      .patch(`/api/settlements/${settlementId}/submit`)
      .send({ upiRef: 'UTR-445566', note: 'Transferred via GPay' });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.settlement.status).toBe('awaiting_verification');

    // Payer cannot verify their own payment
    const selfVerify = await aarav.agent
      .patch(`/api/settlements/${settlementId}/verify`)
      .send({ decision: 'approve' });
    expect(selfVerify.status).toBe(403);

    // 3. Recipient disputes first -> disputed (balances remain 60000)
    const disputeRes = await diya.agent
      .patch(`/api/settlements/${settlementId}/verify`)
      .send({ decision: 'dispute', disputeReason: 'Wrong UTR ref shared' });
    expect(disputeRes.status).toBe(200);
    expect(disputeRes.body.data.settlement.status).toBe('disputed');

    const planAfterDispute = await aarav.agent.get(`/api/trips/${tripId}/settlement-plan`);
    expect(planAfterDispute.body.data.settlementPlan.transfers).toHaveLength(1);

    // 4. Payer resubmits corrected UTR -> recipient verifies -> completed & balances settle to 0
    const resubmitRes = await aarav.agent
      .patch(`/api/settlements/${settlementId}/submit`)
      .send({ upiRef: 'UTR-998877', note: 'Corrected bank ref' });
    expect(resubmitRes.status).toBe(200);

    const approveRes = await diya.agent
      .patch(`/api/settlements/${settlementId}/verify`)
      .send({ decision: 'approve', note: 'Received in HDFC' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.settlement.status).toBe('completed');
    expect(approveRes.body.data.settlement.auditTrail.map((a) => a.action)).toEqual([
      'initiated',
      'proof_submitted',
      'disputed',
      'proof_submitted',
      'confirmed',
    ]);

    const settledPlan = await aarav.agent.get(`/api/trips/${tripId}/settlement-plan`);
    expect(settledPlan.body.data.settlementPlan.transfers).toHaveLength(0);

    // 5. Add second expense and test cancel workflow + history filters
    await diya.agent.post('/api/expenses').send({
      tripId,
      title: 'Jeep Safari',
      category: 'Activities',
      amountPaise: 40000,
      paidBy: diya.user._id,
      splitMode: 'equal',
    });

    const initSecond = await aarav.agent.post('/api/settlements/initiate').send({
      tripId,
      fromUserId: aarav.user._id,
      toUserId: diya.user._id,
      amountPaise: 20000,
    });
    expect(initSecond.status).toBe(201);
    const secondId = initSecond.body.data.settlement._id;

    const cancelRes = await aarav.agent
      .patch(`/api/settlements/${secondId}/cancel`)
      .send({ note: 'Paying cash instead' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.settlement.status).toBe('cancelled');

    const cancelledOnly = await diya.agent.get(`/api/settlements?tripId=${tripId}&status=cancelled`);
    expect(cancelledOnly.status).toBe(200);
    expect(cancelledOnly.body.data.history).toHaveLength(1);
    expect(cancelledOnly.body.data.history[0].status).toBe('cancelled');

    const outsiderList = await outsider.agent.get(`/api/settlements?tripId=${tripId}`);
    expect(outsiderList.status).toBe(403);
  });

  it('delivers private Socket.IO payment reminders with 6h cooldown & automated notifications', async () => {
    const aarav = await registerAndAgent({
      name: 'Aarav',
      email: 'aarav@rem.test',
      upiId: 'aarav@okicici',
    });
    const diya = await registerAndAgent({
      name: 'Diya',
      email: 'diya@rem.test',
      upiId: 'diya@ybl',
    });
    const outsider = await registerAndAgent({
      name: 'Outsider',
      email: 'outsider@rem.test',
      upiId: 'outsider@sbi',
    });

    const tripRes = await aarav.agent.post('/api/trips').send({
      title: 'Spiti Drive',
      budgetPaise: 100000,
    });
    const tripId = tripRes.body.data.trip._id;
    await aarav.agent.post(`/api/trips/${tripId}/members`).send({ email: 'diya@rem.test' });

    // Diya logs ₹900 expense (90% of ₹1000 budget -> budget_warning + expense_added for Aarav!)
    await diya.agent.post('/api/expenses').send({
      tripId,
      title: 'Fuel Tank',
      category: 'Transport',
      amountPaise: 90000,
      paidBy: diya.user._id,
      splitMode: 'equal',
    });

    // Connect Aarav & Outsider via Socket.IO
    const aaravSocket = ioClient(baseUrl, {
      extraHeaders: { Cookie: aarav.cookie },
      transports: ['websocket'],
    });
    const outsiderSocket = ioClient(baseUrl, {
      extraHeaders: { Cookie: outsider.cookie },
      transports: ['websocket'],
    });

    await Promise.all([
      new Promise((r) => aaravSocket.on('connect', r)),
      new Promise((r) => outsiderSocket.on('connect', r)),
    ]);

    const aaravSocketEvents = [];
    const outsiderSocketEvents = [];
    aaravSocket.on('notification:new', (evt) => aaravSocketEvents.push(evt));
    outsiderSocket.on('notification:new', (evt) => outsiderSocketEvents.push(evt));

    // Diya sends polite payment reminder to Aarav (₹450)
    const remindRes = await diya.agent.post('/api/settlements/remind').send({
      tripId,
      fromUserId: aarav.user._id,
      toUserId: diya.user._id,
      amountPaise: 45000,
    });
    expect(remindRes.status).toBe(201);
    expect(remindRes.body.data.deliveryChannel).toBe('in_app');
    expect(remindRes.body.data.lastRemindedAt).toBeTruthy();

    await new Promise((r) => setTimeout(r, 150));
    expect(aaravSocketEvents.some((e) => e.category === 'payment_reminder')).toBe(true);
    expect(outsiderSocketEvents).toHaveLength(0);

    // Cooldown prevents repeat reminder within 6 hours
    const repeatRemind = await diya.agent.post('/api/settlements/remind').send({
      tripId,
      fromUserId: aarav.user._id,
      toUserId: diya.user._id,
      amountPaise: 45000,
    });
    expect(repeatRemind.status).toBe(429);
    expect(repeatRemind.body.error.code).toBe('REMINDER_COOLDOWN');
    expect(repeatRemind.body.error.details.retryAfterSeconds).toBeGreaterThan(0);

    // Aarav sees unread notifications (member_joined? No, Aarav added Diya; expense_added, budget_warning, payment_reminder)
    const notifRes = await aarav.agent.get('/api/notifications');
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(3);
    const firstId = notifRes.body.data.notifications[0]._id;

    // Privacy: outsider cannot mark Aarav's notification read
    const intruderRead = await outsider.agent.patch(`/api/notifications/${firstId}/read`);
    expect(intruderRead.status).toBe(404);

    // Aarav marks single & all read
    const markOne = await aarav.agent.patch(`/api/notifications/${firstId}/read`);
    expect(markOne.status).toBe(200);
    expect(markOne.body.data.notification.read).toBe(true);

    const markAll = await aarav.agent.patch('/api/notifications/read-all');
    expect(markAll.status).toBe(200);
    expect(markAll.body.data.unreadCount).toBe(0);

    aaravSocket.disconnect();
    outsiderSocket.disconnect();
  });

  it('exports formula-safe CSV and multi-page PDF reports for empty, normal, and large trips with strict ACLs', async () => {
    const owner = await registerAndAgent({
      name: 'Owner User',
      email: 'owner@exp.test',
      upiId: 'owner@okicici',
    });
    const outsider = await registerAndAgent({
      name: 'Outsider',
      email: 'out@exp.test',
      upiId: 'out@okaxis',
    });

    // 1. Empty trip export
    const emptyTripRes = await owner.agent.post('/api/trips').send({
      title: 'Empty Ladakh Plan',
      budgetPaise: 200000,
    });
    const emptyTripId = emptyTripRes.body.data.trip._id;

    const emptyPdf = await owner.agent.get(`/api/trips/${emptyTripId}/report.pdf`);
    expect(emptyPdf.status).toBe(200);
    expect(emptyPdf.headers['content-type']).toContain('application/pdf');
    expect(emptyPdf.body.toString('latin1').startsWith('%PDF-1.4')).toBe(true);
    expect(emptyPdf.body.toString('latin1')).toContain('%%EOF');

    const emptyCsv = await owner.agent.get(`/api/trips/${emptyTripId}/report.csv`);
    expect(emptyCsv.status).toBe(200);
    expect(emptyCsv.headers['content-type']).toContain('text/csv');
    expect(emptyCsv.text).toContain('No expenses logged yet');

    // Outsider blocked from exporting
    const forbiddenPdf = await outsider.agent.get(`/api/trips/${emptyTripId}/report.pdf`);
    expect(forbiddenPdf.status).toBe(403);
    const forbiddenCsv = await outsider.agent.get(`/api/trips/${emptyTripId}/report.csv`);
    expect(forbiddenCsv.status).toBe(403);

    // 2. Large trip + formula-injection defense
    const bigTripRes = await owner.agent.post('/api/trips').send({
      title: 'Grand Formula Tour',
      budgetPaise: 5000000,
    });
    const bigTripId = bigTripRes.body.data.trip._id;

    // Formula-prone expense title
    await owner.agent.post('/api/expenses').send({
      tripId: bigTripId,
      title: '=SUM(A1:A5) Lunch',
      category: 'Food',
      amountPaise: 10050,
      paidBy: owner.user._id,
      splitMode: 'equal',
    });

    // 50 additional expenses to trigger multi-page PDF pagination
    await Promise.all(
      Array.from({ length: 50 }, (_, idx) =>
        owner.agent.post('/api/expenses').send({
          tripId: bigTripId,
          title: `Waypoint Stop #${idx + 1}`,
          category: idx % 2 === 0 ? 'Transport' : 'Activities',
          amountPaise: 2500,
          paidBy: owner.user._id,
          splitMode: 'equal',
        })
      )
    );

    const csvRes = await owner.agent.get(`/api/trips/${bigTripId}/report.csv`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('"\'=SUM(A1:A5) Lunch"');
    expect(csvRes.text).toContain('100.50');
    expect(csvRes.text).toContain('SETTLEMENT HISTORY');

    const pdfRes = await owner.agent.get(`/api/trips/${bigTripId}/report.pdf`);
    expect(pdfRes.status).toBe(200);
    const pdfRaw = pdfRes.body.toString('latin1');
    expect(pdfRaw.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfRaw).toContain('/Type /Pages');
    expect(pdfRaw).toMatch(/\/Count [2-9]/);
    expect(pdfRaw).toContain('%%EOF');
  });
});
