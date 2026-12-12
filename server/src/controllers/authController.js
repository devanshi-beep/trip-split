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
  const { email, name, upiId } = req.body;

  const user = await User.findOne({ email });
  const matchesOwnership =
    Boolean(user) &&
    user.name.trim().toLowerCase() === name.trim().toLowerCase() &&
    user.upiId.trim().toLowerCase() === upiId.trim().toLowerCase();

  if (!matchesOwnership) {
    throw new ApiError(
      400,
      'Account details did not match our records. Check your email, full name, and registered UPI ID.',
      { code: 'ACCOUNT_VERIFICATION_FAILED' }
    );
  }

  const { rawToken, tokenHash, expiresAt } = createPasswordResetToken(15);
  user.passwordResetTokenHash = tokenHash;
  user.passwordResetExpiresAt = expiresAt;
  await user.save();

  res.status(200).json({
    success: true,
    data: {
      resetToken: rawToken,
      expiresAt,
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
