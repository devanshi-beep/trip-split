import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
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

describe('Expenses REST API, Paise Invariants, Permissions & Concurrency Safety', () => {
  let aarav;
  let diya;
  let kabir;
  let outsider;
  let tripId;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    aarav = await registerAgent({
      name: 'Aarav',
      email: 'aarav@ts.in',
      upiId: 'aarav@okicici',
    });
    diya = await registerAgent({
      name: 'Diya',
      email: 'diya@ts.in',
      upiId: 'diya@oksbi',
    });
    kabir = await registerAgent({
      name: 'Kabir',
      email: 'kabir@ts.in',
      upiId: 'kabir@okaxis',
    });
    outsider = await registerAgent({
      name: 'Outsider',
      email: 'outsider@ts.in',
      upiId: 'outsider@ybl',
    });

    const tripRes = await aarav.agent
      .post('/api/trips')
      .send({
        title: 'Spiti Roadtrip',
        memberIds: [diya.user._id, kabir.user._id],
      });
    tripId = tripRes.body.data.trip._id;
  });

  it('POST /api/trips/:tripId/expenses creates equal split with deterministic paise remainder', async () => {
    const res = await aarav.agent
      .post(`/api/trips/${tripId}/expenses`)
      .send({
        title: 'Highway Chai & Maggi',
        category: 'Food',
        amountPaise: 1000, // ₹10.00 across 3 members => 334, 333, 333
        paidBy: aarav.user._id,
        splitMode: 'equal',
      });

    expect(res.status).toBe(201);
    const splits = res.body.data.splits;
    expect(splits).toHaveLength(3);
    const sum = splits.reduce((acc, s) => acc + s.amountPaise, 0);
    expect(sum).toBe(1000);
    expect(splits.map((s) => s.amountPaise)).toEqual([334, 333, 333]);
  });

  it('POST /api/expenses enforces custom split sum, integer paise, and membership rules', async () => {
    const floatRes = await aarav.agent.post('/api/expenses').send({
      tripId,
      title: 'Invalid Float',
      amountPaise: 120.5,
      paidBy: aarav.user._id,
      splitMode: 'equal',
    });
    expect(floatRes.status).toBe(400);

    const mismatchRes = await aarav.agent.post('/api/expenses').send({
      tripId,
      title: 'Mismatched Dinner',
      amountPaise: 30000,
      paidBy: diya.user._id,
      splitMode: 'custom',
      splits: [
        { userId: aarav.user._id, amountPaise: 10000 },
        { userId: diya.user._id, amountPaise: 10000 },
      ],
    });
    expect(mismatchRes.status).toBe(400);

    // Outsider cannot post expense to another trip
    const outsiderRes = await outsider.agent.post('/api/expenses').send({
      tripId,
      title: 'Outsider Expense',
      amountPaise: 10000,
      paidBy: outsider.user._id,
      splitMode: 'equal',
    });
    expect(outsiderRes.status).toBe(403);

    const validRes = await diya.agent.post('/api/expenses').send({
      tripId,
      title: 'Riverside Trout Dinner',
      category: 'Food',
      amountPaise: 30000,
      paidBy: diya.user._id,
      splitMode: 'custom',
      splits: [
        { userId: aarav.user._id, amountPaise: 15000 },
        { userId: diya.user._id, amountPaise: 10000 },
        { userId: kabir.user._id, amountPaise: 5000 },
      ],
    });
    expect(validRes.status).toBe(201);
  });

  it('supports filtering & sorting across expense history', async () => {
    await aarav.agent.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Zostel Stay',
      category: 'Stay',
      amountPaise: 600000,
      paidBy: aarav.user._id,
      splitMode: 'equal',
      expenseDate: '2026-08-10',
    });
    await diya.agent.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Mountain Taxi',
      category: 'Transport',
      amountPaise: 300000,
      paidBy: diya.user._id,
      splitMode: 'equal',
      expenseDate: '2026-08-12',
    });
    await kabir.agent.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Cafe Thukpa',
      category: 'Food',
      amountPaise: 90000,
      paidBy: kabir.user._id,
      splitMode: 'custom',
      splits: [
        { userId: aarav.user._id, amountPaise: 30000 },
        { userId: diya.user._id, amountPaise: 30000 },
        { userId: kabir.user._id, amountPaise: 30000 },
      ],
      expenseDate: '2026-08-11',
    });

    const sortAmountAsc = await aarav.agent.get(`/api/expenses?tripId=${tripId}&sortBy=amount_asc`);
    expect(sortAmountAsc.status).toBe(200);
    expect(sortAmountAsc.body.data.map((e) => e.title)).toEqual([
      'Cafe Thukpa',
      'Mountain Taxi',
      'Zostel Stay',
    ]);

    const filterFood = await aarav.agent.get(`/api/expenses?category=Food&splitMode=custom&search=Thukpa`);
    expect(filterFood.status).toBe(200);
    expect(filterFood.body.data).toHaveLength(1);
    expect(filterFood.body.data[0].title).toBe('Cafe Thukpa');

    const filterPayer = await aarav.agent.get(`/api/expenses?paidBy=${diya.user._id}`);
    expect(filterPayer.status).toBe(200);
    expect(filterPayer.body.data).toHaveLength(1);
    expect(filterPayer.body.data[0].title).toBe('Mountain Taxi');
  });

  it('validates edit/delete permissions, custom split sum on update, and optimistic concurrency', async () => {
    // Diya creates and pays for this expense
    const createRes = await diya.agent
      .post(`/api/trips/${tripId}/expenses`)
      .send({
        title: 'Homestay',
        category: 'Stay',
        amountPaise: 90000,
        paidBy: diya.user._id,
        splitMode: 'equal',
      });
    const expId = createRes.body.data._id;
    const v0 = createRes.body.data.__v;
    expect(createRes.body.data.auditTrail).toHaveLength(1);
    expect(createRes.body.data.auditTrail[0].action).toBe('created');

    // Kabir (another regular member who is neither creator, payer, nor organizer) CANNOT edit or delete
    const kabirEdit = await kabir.agent
      .patch(`/api/expenses/${expId}`)
      .send({ title: 'Unauthorized Edit' });
    expect(kabirEdit.status).toBe(403);
    expect(kabirEdit.body.error.code).toBe('FORBIDDEN_EXPENSE_EDIT');

    const kabirDelete = await kabir.agent.delete(`/api/expenses/${expId}`);
    expect(kabirDelete.status).toBe(403);

    // Diya (creator/payer) updates amountPaise -> equal split recalculates
    const updateRes = await diya.agent
      .patch(`/api/expenses/${expId}`)
      .send({
        amountPaise: 120000,
        version: v0,
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.amountPaise).toBe(120000);
    expect(updateRes.body.data.splits.every((s) => s.amountPaise === 40000)).toBe(true);
    expect(updateRes.body.data.auditTrail).toHaveLength(2);
    expect(updateRes.body.data.auditTrail[1].action).toBe('updated');

    // Concurrent edit by Aarav (trip organizer) with stale version v0 returns 409 Conflict
    const staleRes = await aarav.agent
      .patch(`/api/expenses/${expId}`)
      .send({
        title: 'Stale Overwrite',
        version: v0,
      });
    expect(staleRes.status).toBe(409);
    expect(staleRes.body.error.code).toBe('CONCURRENT_MODIFICATION');

    // Switching to custom with mismatched splits fails cleanly
    const badCustomUpdate = await diya.agent
      .patch(`/api/expenses/${expId}`)
      .send({
        splitMode: 'custom',
        splits: [
          { userId: aarav.user._id, amountPaise: 50000 },
          { userId: diya.user._id, amountPaise: 50000 },
        ],
      });
    expect(badCustomUpdate.status).toBe(400);
    expect(badCustomUpdate.body.error.code).toBe('SPLIT_SUM_MISMATCH');

    // Trip balances still sum to zero
    const tripDetail = await aarav.agent.get(`/api/trips/${tripId}`);
    const zeroSum = tripDetail.body.data.balances.reduce((s, b) => s + b.netPaise, 0);
    expect(zeroSum).toBe(0);

    // Trip organizer Aarav CAN delete the expense
    const delRes = await aarav.agent.delete(`/api/expenses/${expId}`);
    expect(delRes.status).toBe(200);

    const afterDel = await aarav.agent.get(`/api/expenses/${expId}`);
    expect(afterDel.status).toBe(404);
  });
});
