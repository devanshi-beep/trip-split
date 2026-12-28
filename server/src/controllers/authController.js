import { env, normalizeOrigin } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  clearAuthCookie,
  createPasswordResetToken,
  hashPassword,
  hashResetToken,
  setAuthCookie,
  signAuthToken,
  verifyPassword,
} from '../utils/auth.js';
import {
  isPasswordResetEmailConfigured,
  sendPasswordResetEmail,
} from '../utils/mailer.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, upiId, password, avatarColor } = req.body;

  const existing = await User.findOne({ email }).select('_id');
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists', {
      code: 'EMAIL_ALREADY_EXISTS',
    });
  }

  const passwordHash = await hashPassword(password);
  const user = await User.create({
    name,
    email,
    upiId,
    passwordHash,
    ...(avatarColor ? { avatarColor } : {}),
  });

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    data: {
      user: user.toJSON(),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password', {
      code: 'INVALID_CREDENTIALS',
    });
  }

  const matches = await verifyPassword(password, user.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'Invalid email or password', {
      code: 'INVALID_CREDENTIALS',
    });
  }

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    data: {
      user: user.toJSON(),
    },
  });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    data: { loggedOut: true },
  });
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toJSON(),
    },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  if (!isPasswordResetEmailConfigured()) {
    throw new ApiError(
      503,
      'Password reset email delivery is currently unavailable on this server. Please contact support or try again later.',
      { code: 'EMAIL_DELIVERY_NOT_CONFIGURED' }
    );
  }

  const { email } = req.body;
  const user = await User.findOne({ email });

  if (user) {
    const { rawToken, tokenHash, expiresAt } = createPasswordResetToken(30);
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = expiresAt;
    await user.save();

    const requestOrigin = normalizeOrigin(req.headers.origin || '');
    const isProd = (process.env.NODE_ENV || env.NODE_ENV) === 'production';
    const configuredOrigin = normalizeOrigin(
      process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || env.CLIENT_ORIGIN
    );
    let clientOrigin = env.ALLOWED_ORIGINS.includes(requestOrigin)
      ? requestOrigin
      : configuredOrigin || env.CLIENT_ORIGIN;

    if (isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(clientOrigin)) {
      clientOrigin = env.CLIENT_ORIGIN;
    }

    const resetUrl = `${clientOrigin}/reset-password/${encodeURIComponent(rawToken)}`;
    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
      expiresMinutes: 30,
    });
  }

  // Generic response prevents account enumeration and never leaks raw reset tokens in HTTP JSON
  res.status(200).json({
    success: true,
    data: {
      sent: true,
      message:
        'If an account exists with this email address, a password reset link will be sent.',
    },
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const tokenHash = hashResetToken(token);

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or has expired. Please request a new reset.', {
      code: 'INVALID_RESET_TOKEN',
    });
  }

  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    data: {
      reset: true,
    },
  });
});
