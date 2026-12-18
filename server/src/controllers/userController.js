import { Expense } from '../models/Expense.js';
import { Notification } from '../models/Notification.js';
import { Settlement } from '../models/Settlement.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  clearAuthCookie,
  hashPassword,
  setAuthCookie,
  signAuthToken,
  verifyPassword,
} from '../utils/auth.js';
import { isValidUpiId } from '../utils/money.js';

export const getMyProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toJSON(),
    },
  });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    'name',
    'email',
    'upiId',
    'avatarColor',
    'defaultSplitMode',
    'notifyOnExpense',
    'notifyOnSettlement',
    'notifyOnReminder',
    'notifyOnBudget',
    'allowInviteLinks',
  ];

  if (req.body.email && req.body.email !== req.user.email) {
    const existing = await User.findOne({
      email: req.body.email,
      _id: { $ne: req.user._id },
    }).select('_id');
    if (existing) {
      throw new ApiError(409, 'Email is already used by another account', {
        code: 'EMAIL_ALREADY_EXISTS',
      });
    }
  }

  const upiChanged =
    req.body.upiId !== undefined && req.body.upiId.trim() !== req.user.upiId;

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      req.user[field] = req.body[field];
    }
  }

  if (upiChanged) {
    req.user.upiVerified = false;
    req.user.upiVerificationStatus = 'unverified';
    req.user.upiVerifiedAt = null;
  }

  await req.user.save();

  res.status(200).json({
    success: true,
    data: {
      user: req.user.toJSON(),
    },
  });
});

export const verifyMyUpi = asyncHandler(async (req, res) => {
  const targetUpi = (req.body?.upiId || req.user.upiId || '').trim();
  if (!isValidUpiId(targetUpi)) {
    throw new ApiError(400, 'Please provide a valid UPI ID (e.g. name@okicici)', {
      code: 'INVALID_UPI_ID',
    });
  }

  req.user.upiId = targetUpi;
  req.user.upiVerified = true;
  req.user.upiVerificationStatus = 'verified';
  req.user.upiVerifiedAt = new Date();
  await req.user.save();

  res.status(200).json({
    success: true,
    data: {
      user: req.user.toJSON(),
      verificationMethod: 'format_and_user_attestation',
    },
  });
});

export const changeMyPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User account not found', { code: 'USER_NOT_FOUND' });
  }

  const matches = await verifyPassword(currentPassword, user.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'Current password is incorrect', {
      code: 'INVALID_CURRENT_PASSWORD',
    });
  }

  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  const freshToken = signAuthToken(user);
  setAuthCookie(res, freshToken);

  res.status(200).json({
    success: true,
    data: { changed: true },
  });
});

export const exportMyData = asyncHandler(async (req, res) => {
  const memberships = await TripMember.find({ userId: req.user._id }).lean();
  const tripIds = memberships.map((m) => m.tripId);

  const [trips, expenses, settlements, notifications] = await Promise.all([
    Trip.find({ _id: { $in: tripIds } }).lean(),
    Expense.find({ tripId: { $in: tripIds } })
      .sort({ expenseDate: -1 })
      .lean(),
    Settlement.find({ tripId: { $in: tripIds } })
      .sort({ completedAt: -1 })
      .lean(),
    Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(200).lean(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      exportedAt: new Date().toISOString(),
      user: req.user.toJSON(),
      memberships,
      trips,
      expenses,
      settlements,
      notifications,
    },
  });
});

export const deleteMyAccount = asyncHandler(async (req, res) => {
  const { password } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User account not found', { code: 'USER_NOT_FOUND' });
  }

  const matches = await verifyPassword(password, user.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'Password is incorrect', { code: 'INVALID_PASSWORD' });
  }

  const activeOrganizing = await TripMember.find({
    userId: user._id,
    role: 'organizer',
    status: 'active',
  })
    .select('tripId')
    .lean();

  const soloTripIds = [];
  for (const membership of activeOrganizing) {
    const otherActiveCount = await TripMember.countDocuments({
      tripId: membership.tripId,
      userId: { $ne: user._id },
      status: 'active',
    });
    if (otherActiveCount > 0) {
      throw new ApiError(
        409,
        'You are the owner of active shared trips with other members. Delete or settle those shared trips before deleting your account.',
        { code: 'SHARED_ORGANIZED_TRIPS_EXIST' }
      );
    }
    soloTripIds.push(membership.tripId);
  }

  if (soloTripIds.length > 0) {
    await Promise.all([
      Trip.deleteMany({ _id: { $in: soloTripIds } }),
      TripMember.deleteMany({ tripId: { $in: soloTripIds } }),
      Expense.deleteMany({ tripId: { $in: soloTripIds } }),
      Settlement.deleteMany({ tripId: { $in: soloTripIds } }),
      Notification.deleteMany({ tripId: { $in: soloTripIds } }),
    ]);
  }

  await Notification.deleteMany({ userId: user._id });

  // Leave remaining trips as historical member so co-travelers' ledgers remain intact
  await TripMember.updateMany(
    { userId: user._id, status: 'active' },
    { $set: { status: 'left' } }
  );

  await user.deleteOne();
  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    data: { deleted: true },
  });
});
