import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { TripMember } from '../models/TripMember.js';
import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './setup.js';

const app = createApp();

async function registerAgent({ name, email, upiId }) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    upiId,
    password: 'password123',
  });
  return { agent, user: res.body.data.user };
}

describe('Trips REST API & MongoDB Relationships', () => {
  let aarav;
  let diya;
  let kabir;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    aarav = await registerAgent({
      name: 'Aarav Sharma',
      email: 'aarav@tripsplit.in',
      upiId: 'aarav@okicici',
    });
    diya = await registerAgent({
      name: 'Diya Nair',
      email: 'diya@tripsplit.in',
      upiId: 'diya@oksbi',
    });
    kabir = await registerAgent({
      name: 'Kabir Mehta',
      email: 'kabir@tripsplit.in',
      upiId: 'kabir@okaxis',
    });
  });

  it('GET /api/health returns connected database status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
  });

  it('POST /api/trips creates a trip and TripMember records', async () => {
    const res = await aarav.agent
      .post('/api/trips')
      .send({
        title: 'Manali Winter Retreat',
        location: 'Himachal Pradesh',
        theme: 'mint',
        category: 'Mountains',
        dateRange: 'Dec 18 – Dec 22',
        memberIds: [diya.user._id],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.trip.title).toBe('Manali Winter Retreat');
    expect(res.body.data.inviteToken).toBeTruthy();
    expect(res.body.data.members).toHaveLength(2);

    const organizer = res.body.data.members.find(
      (m) => String(m.userId._id) === String(aarav.user._id)
    );
    expect(organizer.role).toBe('organizer');
    expect(organizer.userId.passwordHash).toBeUndefined();
  });

  it('POST /api/trips allows omitting destination label and stores optional budgetPaise & currency', async () => {
    const res = await aarav.agent.post('/api/trips').send({
      title: 'Friends Weekend Getaway',
      budgetPaise: 3000000,
      currency: 'USD',
      dateRange: 'Nov 10 – Nov 14',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.trip.title).toBe('Friends Weekend Getaway');
    expect(res.body.data.trip.location).toBe('');
    expect(res.body.data.trip.budgetPaise).toBe(3000000);
    expect(res.body.data.trip.currency).toBe('USD');

    const badBudget = await aarav.agent.post('/api/trips').send({
      title: 'Bad Budget',
      budgetPaise: -500,
    });
    expect(badBudget.status).toBe(400);
  });

  it('POST /api/trips rejects invalid input via Zod validation', async () => {
    const res = await aarav.agent.post('/api/trips').send({
      title: 'A',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/trips & GET /api/trips/:tripId return enriched trip data for members only', async () => {
    const createRes = await aarav.agent
      .post('/api/trips')
      .send({
        title: 'Coorg Coffee Trails',
        memberIds: [diya.user._id],
      });
    const tripId = createRes.body.data.trip._id;

    const listRes = await aarav.agent.get('/api/trips');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].members).toHaveLength(2);

    const kabirList = await kabir.agent.get('/api/trips');
    expect(kabirList.status).toBe(200);
    expect(kabirList.body.data).toHaveLength(0);

    const detailRes = await diya.agent.get(`/api/trips/${tripId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.trip.title).toBe('Coorg Coffee Trails');
    expect(detailRes.body.data.balances.reduce((s, b) => s + b.netPaise, 0)).toBe(0);
  });

  it('POST /api/trips/:tripId/members adds member and prevents duplicate membership (409)', async () => {
    const createRes = await aarav.agent
      .post('/api/trips')
      .send({
        title: 'Gokarna Beach Escape',
      });
    const tripId = createRes.body.data.trip._id;

    const addRes = await aarav.agent
      .post(`/api/trips/${tripId}/members`)
      .send({ userId: kabir.user._id });
    expect(addRes.status).toBe(201);

    const dupRes = await aarav.agent
      .post(`/api/trips/${tripId}/members`)
      .send({ userId: kabir.user._id });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_KEY');
  });

  it('PATCH & DELETE /api/trips/:tripId update and cascade-delete related documents', async () => {
    const createRes = await aarav.agent
      .post('/api/trips')
      .send({
        title: 'Udaipur Weekend',
        memberIds: [diya.user._id],
      });
    const tripId = createRes.body.data.trip._id;

    const patchRes = await aarav.agent
      .patch(`/api/trips/${tripId}`)
      .send({ status: 'settling', location: 'Rajasthan' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('settling');

    await Expense.create({
      tripId,
      title: 'Boat Ride',
      amountPaise: 100000,
      paidBy: aarav.user._id,
      splitMode: 'equal',
      splits: [
        { userId: aarav.user._id, amountPaise: 50000 },
        { userId: diya.user._id, amountPaise: 50000 },
      ],
    });
    await Settlement.create({
      tripId,
      fromUserId: diya.user._id,
      toUserId: aarav.user._id,
      amountPaise: 50000,
      upiId: aarav.user.upiId,
    });

    const delRes = await aarav.agent.delete(`/api/trips/${tripId}`);
    expect(delRes.status).toBe(200);

    expect(await TripMember.countDocuments({ tripId })).toBe(0);
    expect(await Expense.countDocuments({ tripId })).toBe(0);
    expect(await Settlement.countDocuments({ tripId })).toBe(0);

    const getDeleted = await aarav.agent.get(`/api/trips/${tripId}`);
    expect(getDeleted.status).toBe(404);
  });

  it('returns 400 on invalid ObjectId and 404 on unknown routes', async () => {
    const badId = await aarav.agent.get('/api/trips/invalid-id');
    expect(badId.status).toBe(400);

    const unknown = await aarav.agent.get('/api/does-not-exist');
    expect(unknown.status).toBe(404);
  });
});
