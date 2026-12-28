import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env.js';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import {
  setMailSenderForTesting,
  setSmtpTransporterFactoryForTesting,
} from '../utils/mailer.js';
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
    const prevEnvKeys = {
      RESEND_API_KEY: env.RESEND_API_KEY,
      EMAIL_WEBHOOK_URL: env.EMAIL_WEBHOOK_URL,
      SMTP_HOST: env.SMTP_HOST,
      SMTP_USER: env.SMTP_USER,
      SMTP_PASS: env.SMTP_PASS,
    };
    const prevProcKeys = {
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EMAIL_WEBHOOK_URL: process.env.EMAIL_WEBHOOK_URL,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
    };
    env.RESEND_API_KEY = '';
    env.EMAIL_WEBHOOK_URL = '';
    env.SMTP_HOST = '';
    env.SMTP_USER = '';
    env.SMTP_PASS = '';
    process.env.RESEND_API_KEY = '';
    process.env.EMAIL_WEBHOOK_URL = '';
    process.env.SMTP_HOST = '';
    process.env.SMTP_USER = '';
    process.env.SMTP_PASS = '';
    try {
      const unconfigured = await request(app).post('/api/auth/forgot-password').send({
        email: 'kabir@tripsplit.in',
      });
      expect(unconfigured.status).toBe(503);
      expect(unconfigured.body.error.message).not.toMatch(/RESEND_API_KEY|EMAIL_WEBHOOK_URL|SMTP_/);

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
      Object.assign(env, prevEnvKeys);
      for (const [k, v] of Object.entries(prevProcKeys)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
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
    expect(deliveredResetUrl).toContain('/reset-password/');

    const parsedToken = decodeURIComponent(
      new URL(deliveredResetUrl).pathname.split('/').pop() || ''
    );
    expect(parsedToken).toBeTruthy();

    // Password mismatch rejected cleanly
    const mismatchRes = await request(app).post('/api/auth/reset-password').send({
      token: parsedToken,
      newPassword: 'newStrongPassword456',
      confirmPassword: 'differentPassword',
    });
    expect(mismatchRes.status).toBe(400);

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

  it('delivers branded HTML reset email via SMTP in production, handles SMTP failures safely, and rejects expired tokens', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Meera Iyer',
      email: 'meera@tripsplit.in',
      upiId: 'meera@okhdfcbank',
      password: 'initialPassword123',
    });

    // Invalid email rejected cleanly
    const invalidEmail = await request(app).post('/api/auth/forgot-password').send({
      email: 'not-an-email',
    });
    expect(invalidEmail.status).toBe(400);

    // Configure SMTP credentials and capture outgoing email payload
    const prevEnv = {
      NODE_ENV: process.env.NODE_ENV,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
      CLIENT_URL: process.env.CLIENT_URL,
    };

    process.env.NODE_ENV = 'production';
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_USER = 'tripsplit.sender@gmail.com';
    process.env.SMTP_PASS = 'abcd efgh ijkl mnop';
    process.env.CLIENT_URL = 'https://trip-split-three-gamma.vercel.app';

    let capturedMail = null;
    setSmtpTransporterFactoryForTesting((cfg) => {
      // Spaces stripped automatically from pasted Gmail App Password
      expect(cfg.smtpPass).toBe('abcdefghijklmnop');
      return {
        sendMail: vi.fn(async (mail) => {
          capturedMail = mail;
          return { accepted: [mail.to], rejected: [] };
        }),
      };
    });

    try {
      const smtpRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'meera@tripsplit.in',
      });
      expect(smtpRes.status).toBe(200);
      expect(smtpRes.body.data.message).toMatch(/If an account exists with this email/i);
      expect(capturedMail).toBeTruthy();
      expect(capturedMail.to).toBe('meera@tripsplit.in');
      expect(capturedMail.subject).toBe('Reset Your Trip Split Password');
      expect(capturedMail.html).toContain('RESET PASSWORD');
      expect(capturedMail.html).toContain('https://trip-split-three-gamma.vercel.app/reset-password/');
      expect(capturedMail.html).not.toContain('localhost');
      expect(capturedMail.text).toContain('30 minutes');

      // Simulate expired reset token rejection
      const dbUser = await User.findOne({ email: 'meera@tripsplit.in' }).select(
        '+passwordResetTokenHash +passwordResetExpiresAt'
      );
      expect(dbUser.passwordResetTokenHash).toBeTruthy();
      dbUser.passwordResetExpiresAt = new Date(Date.now() - 60000);
      await dbUser.save();

      const linkMatch = capturedMail.text.match(/https:\/\/[^\s]+\/reset-password\/([^\s]+)/);
      expect(linkMatch).toBeTruthy();
      const rawTokenFromMail = decodeURIComponent(linkMatch[1]);

      const expiredRes = await request(app).post('/api/auth/reset-password').send({
        token: rawTokenFromMail,
        newPassword: 'freshPassword999',
      });
      expect(expiredRes.status).toBe(400);
      expect(expiredRes.body.error.code).toBe('INVALID_RESET_TOKEN');

      // Simulate SMTP authentication failure (returns 502 without leaking password or token)
      setSmtpTransporterFactoryForTesting(() => ({
        sendMail: vi.fn().mockRejectedValue(Object.assign(new Error('Invalid login'), { code: 'EAUTH', responseCode: 535 })),
      }));
      const failRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'meera@tripsplit.in',
      });
      expect(failRes.status).toBe(502);
      expect(failRes.body.error.code).toBe('EMAIL_DELIVERY_FAILED');
      expect(JSON.stringify(failRes.body)).not.toContain('abcdefghijklmnop');
    } finally {
      setSmtpTransporterFactoryForTesting(null);
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  it('delivers branded reset email to any registered email via free Google Apps Script HTTPS webhook and detects HTML/error responses', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Neha Sharma',
      email: 'neha.anyone@yahoo.com',
      upiId: 'neha@oksbi',
      password: 'initialPassword123',
    });

    const prevEnv = {
      NODE_ENV: process.env.NODE_ENV,
      CLIENT_URL: process.env.CLIENT_URL,
      EMAIL_WEBHOOK_URL: process.env.EMAIL_WEBHOOK_URL,
      EMAIL_WEBHOOK_SECRET: process.env.EMAIL_WEBHOOK_SECRET,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
    };

    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = 'https://trip-split-three-gamma.vercel.app';
    process.env.EMAIL_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycb_test_deploy/exec';
    process.env.EMAIL_WEBHOOK_SECRET = 'super_secret_webhook_token_123';
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ status: 'success', ok: true }),
    });

    try {
      const okRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'neha.anyone@yahoo.com',
      });
      expect(okRes.status).toBe(200);
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
      expect(calledUrl).toBe('https://script.google.com/macros/s/AKfycb_test_deploy/exec');
      expect(calledInit.redirect).toBe('follow');
      const sentPayload = JSON.parse(calledInit.body);
      expect(sentPayload.secret).toBe('super_secret_webhook_token_123');
      expect(sentPayload.to).toBe('neha.anyone@yahoo.com');
      expect(sentPayload.subject).toBe('Reset Your Trip Split Password');
      expect(sentPayload.html).toContain('https://trip-split-three-gamma.vercel.app/reset-password/');

      // If Apps Script was deployed privately (returns HTML Google Sign-In page), fail clearly with 502
      fetchSpy.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => '<!doctype html><html><body>Sign in - Google Accounts</body></html>',
      });
      const htmlRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'neha.anyone@yahoo.com',
      });
      expect(htmlRes.status).toBe(502);
      expect(htmlRes.body.error.code).toBe('EMAIL_DELIVERY_FAILED');

      // If Apps Script returns { ok: false }, fail with 502
      fetchSpy.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ status: 'error', ok: false, message: 'Unauthorized webhook secret' }),
      });
      const jsonErrRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'neha.anyone@yahoo.com',
      });
      expect(jsonErrRes.status).toBe(502);
      expect(jsonErrRes.body.error.code).toBe('EMAIL_DELIVERY_FAILED');
    } finally {
      fetchSpy.mockRestore();
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});
