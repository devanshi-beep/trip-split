import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../config/env.js';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { setMailSenderForTesting } from '../utils/mailer.js';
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

  it('enforces Option B email-only password reset, invalidates all existing sessions, and supports password change, export, and account deletion', async () => {
    const existingAgent = request.agent(app);
    await existingAgent.post('/api/auth/register').send({
      name: 'Kabir Verma',
      email: 'kabir@tripsplit.in',
      upiId: 'kabir@okicici',
      password: 'oldPassword123',
    });

    // Without email delivery configured in test/prod, forgot-password refuses cleanly without leaking env var names or tokens
    setMailSenderForTesting(null);
    const prevResendKey = env.RESEND_API_KEY;
    const prevWebhookUrl = env.EMAIL_WEBHOOK_URL;
    env.RESEND_API_KEY = '';
    env.EMAIL_WEBHOOK_URL = '';
    try {
      const unconfigured = await request(app).post('/api/auth/forgot-password').send({
        email: 'kabir@tripsplit.in',
      });
      expect(unconfigured.status).toBe(503);
      expect(unconfigured.body.error.message).not.toMatch(/RESEND_API_KEY|EMAIL_WEBHOOK_URL/);

      // In local development mode, logs reset link to server console only while still omitting resetToken from HTTP JSON
      const prevNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      try {
        const devForgotRes = await request(app)
          .post('/api/auth/forgot-password')
          .set('Origin', 'http://localhost:4173')
          .send({ email: 'kabir@tripsplit.in' });
        expect(devForgotRes.status).toBe(200);
        expect(devForgotRes.body.data.sent).toBe(true);
        expect(devForgotRes.body.data.resetToken).toBeUndefined();
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
      }
    } finally {
      env.RESEND_API_KEY = prevResendKey;
      env.EMAIL_WEBHOOK_URL = prevWebhookUrl;
    }

    // With email transport configured, delivers token out-of-band without returning it in HTTP JSON
    let deliveredResetUrl = '';
    setMailSenderForTesting(async ({ resetUrl }) => {
      deliveredResetUrl = resetUrl;
    });

    const unknownEmailRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'nobody@tripsplit.in',
    });
    expect(unknownEmailRes.status).toBe(200);
    expect(unknownEmailRes.body.data.resetToken).toBeUndefined();
    expect(deliveredResetUrl).toBe('');

    const forgotRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'kabir@tripsplit.in',
    });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.data.resetToken).toBeUndefined();
    expect(deliveredResetUrl).toContain('token=');

    const parsedToken = new URL(deliveredResetUrl).searchParams.get('token');
    expect(parsedToken).toBeTruthy();

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: parsedToken,
      newPassword: 'newStrongPassword456',
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.reset).toBe(true);

    // Existing JWT cookie on another device is immediately invalidated
    const staleMe = await existingAgent.get('/api/auth/me');
    expect(staleMe.status).toBe(401);

    // Token cannot be reused
    const reuseRes = await request(app).post('/api/auth/reset-password').send({
      token: parsedToken,
      newPassword: 'anotherPassword789',
    });
    expect(reuseRes.status).toBe(400);

    // Old password fails, new password succeeds
    const oldLogin = await request(app).post('/api/auth/login').send({
      email: 'kabir@tripsplit.in',
      password: 'oldPassword123',
    });
    expect(oldLogin.status).toBe(401);

    const loggedInAgent = request.agent(app);
    const newLogin = await loggedInAgent.post('/api/auth/login').send({
      email: 'kabir@tripsplit.in',
      password: 'newStrongPassword456',
    });
    expect(newLogin.status).toBe(200);

    // Authenticated password change
    const changePw = await loggedInAgent.post('/api/users/me/password').send({
      currentPassword: 'newStrongPassword456',
      newPassword: 'evenNewerPassword789',
    });
    expect(changePw.status).toBe(200);

    // Data export
    const exportRes = await loggedInAgent.get('/api/users/me/export');
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.data.user.email).toBe('kabir@tripsplit.in');

    // Account deletion rejects wrong password and succeeds with right password
    const badDel = await loggedInAgent
      .delete('/api/users/me')
      .send({ password: 'wrong' });
    expect(badDel.status).toBe(401);

    const goodDel = await loggedInAgent
      .delete('/api/users/me')
      .send({ password: 'evenNewerPassword789' });
    expect(goodDel.status).toBe(200);

    const afterDel = await loggedInAgent.get('/api/auth/me');
    expect(afterDel.status).toBe(401);

    setMailSenderForTesting(null);
  });
});
