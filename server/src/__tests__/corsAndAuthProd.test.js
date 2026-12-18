import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { cleanupLegacyUserIndexes, normalizeDatabaseUri, validateDatabaseUri } from '../config/db.js';
import { resolveCorsConfig } from '../config/env.js';
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from './setup.js';

const VERCEL_ORIGIN = 'https://trip-split-three-gamma.vercel.app';
const DEV_ORIGIN = 'http://localhost:5173';
const PREVIEW_ORIGIN = 'http://localhost:4173';

describe('Production CORS, Preflight, Cross-Site Cookies & DB URI Validation', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    process.env.NODE_ENV = originalNodeEnv;
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('resolves CLIENT_URL and CLIENT_ORIGIN and strips localhost in production', () => {
    const prodFromClientUrl = resolveCorsConfig({
      nodeEnv: 'production',
      clientOriginEnv: DEV_ORIGIN,
      clientUrlEnv: `${VERCEL_ORIGIN}/`,
    });
    expect(prodFromClientUrl.allowedOrigins).toEqual([VERCEL_ORIGIN]);
    expect(prodFromClientUrl.primaryClientOrigin).toBe(VERCEL_ORIGIN);
    expect(prodFromClientUrl.allowedOrigins).not.toContain(DEV_ORIGIN);

    const devConfig = resolveCorsConfig({
      nodeEnv: 'development',
      clientOriginEnv: '',
      clientUrlEnv: '',
    });
    expect(devConfig.allowedOrigins).toContain(DEV_ORIGIN);
    expect(devConfig.allowedOrigins).toContain(PREVIEW_ORIGIN);
  });

  it('handles OPTIONS preflight and registration from Vercel origin in production mode', async () => {
    process.env.NODE_ENV = 'production';
    const prodApp = createApp({
      nodeEnv: 'production',
      clientOriginEnv: '',
      clientUrlEnv: VERCEL_ORIGIN,
    });

    // OPTIONS preflight must succeed with exact Vercel origin & credentials
    const preflight = await request(prodApp)
      .options('/api/auth/register')
      .set('Origin', VERCEL_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type');

    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe(VERCEL_ORIGIN);
    expect(preflight.headers['access-control-allow-credentials']).toBe('true');
    expect(preflight.headers['access-control-allow-origin']).not.toBe('*');
    expect(preflight.headers['access-control-allow-origin']).not.toBe(DEV_ORIGIN);

    // Registration from Vercel sets HttpOnly + Secure + SameSite=None cookie for cross-site auth
    const regRes = await request(prodApp)
      .post('/api/auth/register')
      .set('Origin', VERCEL_ORIGIN)
      .send({
        name: 'Dev',
        email: 'dev@tripsplit.in',
        upiId: 'dev@sbi',
        password: 'password123',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.headers['access-control-allow-origin']).toBe(VERCEL_ORIGIN);
    expect(regRes.headers['access-control-allow-credentials']).toBe('true');

    const cookie = (regRes.headers['set-cookie']?.[0] || '').toLowerCase();
    expect(cookie).toContain('ts_auth_token=');
    expect(cookie).toContain('httponly');
    expect(cookie).toContain('secure');
    expect(cookie).toContain('samesite=none');
  });

  it('rejects localhost origin in production and allows localhost in development', async () => {
    const prodApp = createApp({
      nodeEnv: 'production',
      clientOriginEnv: DEV_ORIGIN,
      clientUrlEnv: VERCEL_ORIGIN,
    });

    const blockedLocal = await request(prodApp)
      .post('/api/auth/login')
      .set('Origin', DEV_ORIGIN)
      .send({ email: 'a@b.com', password: 'password123' });

    expect(blockedLocal.status).toBe(403);
    expect(blockedLocal.headers['access-control-allow-origin']).toBeUndefined();

    const devApp = createApp({
      nodeEnv: 'development',
      clientOriginEnv: DEV_ORIGIN,
      clientUrlEnv: '',
    });

    const allowedLocal = await request(devApp)
      .options('/api/auth/register')
      .set('Origin', DEV_ORIGIN)
      .set('Access-Control-Request-Method', 'POST');

    expect(allowedLocal.status).toBe(204);
    expect(allowedLocal.headers['access-control-allow-origin']).toBe(DEV_ORIGIN);
    expect(allowedLocal.headers['access-control-allow-credentials']).toBe('true');

    const allowedPreview = await request(devApp)
      .options('/api/auth/forgot-password')
      .set('Origin', PREVIEW_ORIGIN)
      .set('Access-Control-Request-Method', 'POST');

    expect(allowedPreview.status).toBe(204);
    expect(allowedPreview.headers['access-control-allow-origin']).toBe(PREVIEW_ORIGIN);
    expect(allowedPreview.headers['access-control-allow-credentials']).toBe('true');
  });

  it('prevents production fallback to missing or localhost MongoDB URI', () => {
    expect(() => validateDatabaseUri('', 'production')).toThrow(/MONGODB_URI/i);
    expect(() =>
      validateDatabaseUri('mongodb://127.0.0.1:27017/tripsplit', 'production')
    ).toThrow(/cannot fall back to localhost/i);
    expect(() =>
      validateDatabaseUri('mongodb+srv://user:pass@cluster0.example.mongodb.net/tripsplit', 'production')
    ).not.toThrow();
  });

  it('normalizes unescaped MongoDB credential characters without double-encoding valid URIs', async () => {
    const { ConnectionString } = await import('mongodb-connection-string-url');

    const rawWithSpecialChars =
      ' "mongodb+srv://devanshi:My@Pass#123:45/6?7[8]%9@cluster0.abcde.mongodb.net/tripsplit?retryWrites=true&w=majority" ';
    const normalized = normalizeDatabaseUri(rawWithSpecialChars);
    expect(normalized).toBe(
      'mongodb+srv://devanshi:My%40Pass%23123%3A45%2F6%3F7%5B8%5D%259@cluster0.abcde.mongodb.net/tripsplit?retryWrites=true&w=majority'
    );
    expect(() => new ConnectionString(normalized)).not.toThrow();

    const alreadyEncoded =
      'mongodb+srv://devanshi:Pass%40123%23@cluster0.abcde.mongodb.net/tripsplit?retryWrites=true';
    expect(normalizeDatabaseUri(alreadyEncoded)).toBe(alreadyEncoded);

    expect(() =>
      validateDatabaseUri(
        'mongodb+srv://devanshi:<db_password>@cluster0.abcde.mongodb.net/tripsplit',
        'production'
      )
    ).toThrow(/placeholder text/i);
  });

  it('drops stale legacy username unique index so multiple users can register', async () => {
    const prodApp = createApp({
      nodeEnv: 'production',
      clientOriginEnv: '',
      clientUrlEnv: VERCEL_ORIGIN,
    });

    const first = await request(prodApp)
      .post('/api/auth/register')
      .set('Origin', VERCEL_ORIGIN)
      .send({
        name: 'First User',
        email: 'first@tripsplit.in',
        upiId: 'first@sbi',
        password: 'password123',
      });
    expect(first.status).toBe(201);

    // Simulate a legacy username_1 unique index in MongoDB Atlas from an older schema
    const usersColl = mongoose.connection.db.collection('users');
    await usersColl.createIndex({ username: 1 }, { unique: true, name: 'username_1' });

    const blockedBeforeCleanup = await request(prodApp)
      .post('/api/auth/register')
      .set('Origin', VERCEL_ORIGIN)
      .send({
        name: 'Second User',
        email: 'second@tripsplit.in',
        upiId: 'second@sbi',
        password: 'password123',
      });
    expect(blockedBeforeCleanup.status).toBe(409);
    expect(blockedBeforeCleanup.body?.error?.message).toMatch(/Duplicate value for username/i);

    await cleanupLegacyUserIndexes(mongoose.connection);

    const allowedAfterCleanup = await request(prodApp)
      .post('/api/auth/register')
      .set('Origin', VERCEL_ORIGIN)
      .send({
        name: 'Second User',
        email: 'second@tripsplit.in',
        upiId: 'second@sbi',
        password: 'password123',
      });
    expect(allowedAfterCleanup.status).toBe(201);
  });
});
