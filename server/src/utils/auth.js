import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const SALT_ROUNDS = 10;

export async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export async function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      tokenVersion: user.tokenVersion ?? 0,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function getAuthCookieOptions(nodeEnv = process.env.NODE_ENV || env.NODE_ENV) {
  const isProd = nodeEnv === 'production';
  return {
    httpOnly: true,
    // Cross-site Vercel (<app>.vercel.app) -> Render (<api>.onrender.com) requires SameSite=None + Secure
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
  };
}

export function setAuthCookie(res, token) {
  res.cookie(env.COOKIE_NAME, token, {
    ...getAuthCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(env.COOKIE_NAME, getAuthCookieOptions());
}

/**
 * Generates an HMAC-SHA256 signed invitation token bound to tripId + inviteCode.
 * Rotating trip.inviteCode immediately invalidates all previously issued tokens.
 */
export function signInviteToken(trip) {
  const payload = `${String(trip._id)}.${trip.inviteCode}`;
  const sig = crypto
    .createHmac('sha256', env.INVITE_SECRET)
    .update(payload)
    .digest('base64url');
  return Buffer.from(`${payload}.${sig}`, 'utf8').toString('base64url');
}

export function parseAndVerifyInviteToken(token) {
  try {
    const decoded = Buffer.from(String(token || ''), 'base64url').toString('utf8');
    const parts = decoded.split('.');
    if (parts.length !== 3) return null;

    const [tripId, inviteCode, providedSig] = parts;
    if (!/^[0-9a-fA-F]{24}$/.test(tripId) || !inviteCode) return null;

    const expectedSig = crypto
      .createHmac('sha256', env.INVITE_SECRET)
      .update(`${tripId}.${inviteCode}`)
      .digest('base64url');

    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    return { tripId, inviteCode };
  } catch {
    return null;
  }
}

export function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

export function createPasswordResetToken(ttlMinutes = 15) {
  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}
