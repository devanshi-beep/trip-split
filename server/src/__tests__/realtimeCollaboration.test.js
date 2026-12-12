import http from 'http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { initSocketServer } from '../socket/index.js';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './setup.js';

function waitForEvent(socket, eventName, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);
    socket.once(eventName, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

function connectClientWithCookie(baseUrl, cookieHeader) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      transports: ['websocket'],
      extraHeaders: cookieHeader ? { cookie: cookieHeader } : {},
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', (err) => reject(err));
  });
}

describe('Phase 6: UPI Verification, Manual Settlements, Audit History & Two-Session Real-Time Collaboration', () => {
  let httpServer;
  let baseUrl;
  let app;

  beforeAll(async () => {
    await setupTestDatabase();
    app = createApp();
    httpServer = http.createServer(app);
    initSocketServer(httpServer);
    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise((resolve) => httpServer.close(resolve));
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  it('manages UPI verification workflow and resets verification when UPI ID changes', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@ts.in',
      upiId: 'aarav@okicici',
      password: 'password123',
    });
    expect(reg.body.data.user.upiVerified).toBe(false);

    const verifyRes = await agent.post('/api/users/me/upi/verify').send({
      upiId: 'aarav@okicici',
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.upiVerified).toBe(true);
    expect(verifyRes.body.data.user.upiVerificationStatus).toBe('verified');

    // Changing UPI ID resets verification
    const changeRes = await agent.patch('/api/users/me').send({
      upiId: 'aarav.new@oksbi',
    });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data.user.upiVerified).toBe(false);
    expect(changeRes.body.data.user.upiVerificationStatus).toBe('unverified');
  });

  it('rejects unauthenticated sockets and syncs expenses, conflicts, and settlements across two live sessions', async () => {
    // Unauthenticated socket rejected
    await expect(connectClientWithCookie(baseUrl, '')).rejects.toThrow();

    // Register Session A (Aarav) and Session B (Diya)
    const agentA = request.agent(app);
    const resA = await agentA.post('/api/auth/register').send({
      name: 'Aarav',
      email: 'aarav@ts.in',
      upiId: 'aarav@okicici',
      password: 'password123',
    });
    const cookieA = resA.headers['set-cookie'][0].split(';')[0];
    const userA = resA.body.data.user;

    const agentB = request.agent(app);
    const resB = await agentB.post('/api/auth/register').send({
      name: 'Diya',
      email: 'diya@ts.in',
      upiId: 'diya@oksbi',
      password: 'password123',
    });
    const cookieB = resB.headers['set-cookie'][0].split(';')[0];
    const userB = resB.body.data.user;

    // Aarav verifies UPI and creates trip with Diya
    await agentA.post('/api/users/me/upi/verify').send({});
    const tripRes = await agentA.post('/api/trips').send({
      title: 'Coorg Real-Time Trip',
      memberIds: [userB._id],
    });
    const tripId = tripRes.body.data.trip._id;

    // Connect two simultaneous Socket.IO client sessions
    const socketA = await connectClientWithCookie(baseUrl, cookieA);
    const socketB = await connectClientWithCookie(baseUrl, cookieB);

    try {
      // Join trip room explicitly with ack
      await new Promise((resolve) => socketA.emit('trip:join', tripId, resolve));
      await new Promise((resolve) => socketB.emit('trip:join', tripId, resolve));

      // 1. Session A adds an expense -> Session B receives real-time expense:created
      const createdPromiseB = waitForEvent(socketB, 'expense:created');
      const expRes = await agentA.post(`/api/trips/${tripId}/expenses`).send({
        title: 'Plantation Stay',
        category: 'Stay',
        amountPaise: 400000, // ₹4,000 split equally -> Diya owes Aarav ₹2,000
        paidBy: userA._id,
        splitMode: 'equal',
      });
      expect(expRes.status).toBe(201);
      const expense = expRes.body.data;

      const eventCreated = await createdPromiseB;
      expect(eventCreated.tripId).toBe(tripId);
      expect(eventCreated.expense.title).toBe('Plantation Stay');
      expect(eventCreated.actorName).toBe('Aarav');

      // 2. Session A updates expense (v0 -> v1) -> Session B receives expense:updated
      const updatedPromiseB = waitForEvent(socketB, 'expense:updated');
      const updateRes = await agentA.patch(`/api/expenses/${expense._id}`).send({
        amountPaise: 500000, // Now ₹5,000 -> Diya owes ₹2,500
        version: expense.__v,
      });
      expect(updateRes.status).toBe(200);
      const eventUpdated = await updatedPromiseB;
      expect(eventUpdated.expense.amountPaise).toBe(500000);

      // 3. Unauthorized member Diya gets 403; authorized organizer Aarav with stale v0 gets 409 Conflict
      const unauthEdit = await agentB.patch(`/api/expenses/${expense._id}`).send({
        title: 'Unauthorized Edit',
        version: expense.__v,
      });
      expect(unauthEdit.status).toBe(403);

      const staleRes = await agentA.patch(`/api/expenses/${expense._id}`).send({
        title: 'Stale Overwrite',
        version: expense.__v,
      });
      expect(staleRes.status).toBe(409);
      expect(staleRes.body.error.code).toBe('CONCURRENT_MODIFICATION');

      // 4. Session B checks pending settlements and confirms manual UPI settlement -> Session A receives settlement:confirmed
      const listBefore = await agentB.get('/api/settlements');
      expect(listBefore.status).toBe(200);
      expect(listBefore.body.data.pending).toHaveLength(1);
      expect(listBefore.body.data.pending[0].amountPaise).toBe(250000);
      expect(listBefore.body.data.pending[0].toUser.upiVerified).toBe(true);

      const settlementPromiseA = waitForEvent(socketA, 'settlement:confirmed');
      const confirmRes = await agentB.post('/api/settlements/confirm').send({
        tripId,
        fromUserId: userB._id,
        toUserId: userA._id,
        amountPaise: 250000,
        upiRef: 'UTR-44556677',
        note: 'Paid via GPay after copying UPI ID',
        expectedSettlementVersion: listBefore.body.data.pending[0].settlementVersion,
      });
      expect(confirmRes.status).toBe(201);
      expect(confirmRes.body.data.settlement.auditTrail).toHaveLength(1);
      expect(confirmRes.body.data.settlement.auditTrail[0].actorName).toBe('Diya');

      const eventSettlement = await settlementPromiseA;
      expect(eventSettlement.settlement.upiRef).toBe('UTR-44556677');
      expect(eventSettlement.actorName).toBe('Diya');

      // 5. Duplicate concurrent confirmation with stale expectedSettlementVersion 0 -> 409 Conflict
      const dupConfirm = await agentA.post('/api/settlements/confirm').send({
        tripId,
        fromUserId: userB._id,
        toUserId: userA._id,
        amountPaise: 250000,
        expectedSettlementVersion: 0,
      });
      expect(dupConfirm.status).toBe(409);
      expect(dupConfirm.body.error.code).toBe('CONCURRENT_SETTLEMENT');

      // 6. Verify pending is now empty and completed has audit history
      const listAfter = await agentA.get('/api/settlements');
      expect(listAfter.body.data.pending).toHaveLength(0);
      expect(listAfter.body.data.completed).toHaveLength(1);
      expect(listAfter.body.data.completed[0].upiRef).toBe('UTR-44556677');

      // 7. Session A creates & deletes a quick expense -> Session B receives expense:deleted
      const tempExp = await agentA.post(`/api/trips/${tripId}/expenses`).send({
        title: 'Temp Snack',
        amountPaise: 20000,
        paidBy: userA._id,
        splitMode: 'equal',
      });
      const deletedPromiseB = waitForEvent(socketB, 'expense:deleted');
      await agentA.delete(`/api/expenses/${tempExp.body.data._id}`);
      const eventDeleted = await deletedPromiseB;
      expect(eventDeleted.expenseId).toBe(tempExp.body.data._id);
    } finally {
      socketA.disconnect();
      socketB.disconnect();
    }
  });
});
