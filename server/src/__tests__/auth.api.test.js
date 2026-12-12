import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './setup.js';

const app = createApp();

describe('Authentication, Bcrypt, JWT Cookies & User Profile APIs', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  it('registers user with bcrypt password hash and httpOnly JWT cookie', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@tripsplit.in',
      upiId: 'aarav.sharma@okicici',
      password: 'strongPassword123',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('aarav@tripsplit.in');
    expect(res.body.data.user.passwordHash).toBeUndefined();

    // Check Set-Cookie is HttpOnly
    const setCookieHeader = res.headers['set-cookie']?.[0] || '';
    expect(setCookieHeader).toContain('ts_auth_token=');
    expect(setCookieHeader.toLowerCase()).toContain('httponly');

    // Verify password was hashed with bcrypt in MongoDB
    const dbUser = await User.findOne({ email: 'aarav@tripsplit.in' }).select('+passwordHash');
    expect(dbUser.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(dbUser.passwordHash).not.toBe('strongPassword123');

    // Protected route succeeds using cookie
    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.upiId).toBe('aarav.sharma@okicici');
  });

  it('rejects duplicate registration, invalid UPI ID, and unauthenticated requests', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const badUpi = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@tripsplit.in',
      upiId: 'not-a-upi',
      password: 'password123',
    });
    expect(badUpi.status).toBe(400);

    await request(app).post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@tripsplit.in',
      upiId: 'aarav@okicici',
      password: 'password123',
    });

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Aarav Clone',
      email: 'aarav@tripsplit.in',
      upiId: 'aarav2@okicici',
      password: 'password123',
    });
    expect(dup.status).toBe(409);
  });

  it('logs in, updates profile & UPI preferences, and logs out cleanly', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Diya Nair',
      email: 'diya@tripsplit.in',
      upiId: 'diya@oksbi',
      password: 'mySecretPassword',
    });

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'diya@tripsplit.in',
      password: 'wrongPassword',
    });
    expect(badLogin.status).toBe(401);

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'diya@tripsplit.in',
      password: 'mySecretPassword',
    });
    expect(loginRes.status).toBe(200);

    // Update profile
    const patchRes = await agent.patch('/api/users/me').send({
      name: 'Diya R. Nair',
      upiId: 'diya.nair@okhdfcbank',
      defaultSplitMode: 'custom',
      notifyOnExpense: false,
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.name).toBe('Diya R. Nair');
    expect(patchRes.body.data.user.upiId).toBe('diya.nair@okhdfcbank');
    expect(patchRes.body.data.user.defaultSplitMode).toBe('custom');
    expect(patchRes.body.data.user.notifyOnExpense).toBe(false);

    // Logout clears cookie
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);
  });

  it('supports forgot-password verification and single-use password reset', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Kabir Verma',
      email: 'kabir@tripsplit.in',
      upiId: 'kabir@okicici',
      password: 'oldPassword123',
    });

    const wrongUpi = await request(app).post('/api/auth/forgot-password').send({
      email: 'kabir@tripsplit.in',
      name: 'Kabir Verma',
      upiId: 'wrong@okicici',
    });
    expect(wrongUpi.status).toBe(400);

    const verifyRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'kabir@tripsplit.in',
      name: 'Kabir Verma',
      upiId: 'kabir@okicici',
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.resetToken).toBeTruthy();

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: verifyRes.body.data.resetToken,
      newPassword: 'newStrongPassword456',
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.reset).toBe(true);

    // Token cannot be reused
    const reuseRes = await request(app).post('/api/auth/reset-password').send({
      token: verifyRes.body.data.resetToken,
      newPassword: 'anotherPassword789',
    });
    expect(reuseRes.status).toBe(400);

    // Old password fails, new password succeeds
    const oldLogin = await request(app).post('/api/auth/login').send({
      email: 'kabir@tripsplit.in',
      password: 'oldPassword123',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'kabir@tripsplit.in',
      password: 'newStrongPassword456',
    });
    expect(newLogin.status).toBe(200);
  });
});
