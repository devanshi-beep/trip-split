import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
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
