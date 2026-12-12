import mongoose from 'mongoose';
import { UPI_REGEX } from '../utils/money.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    upiId: {
      type: String,
      required: [true, 'UPI ID is required'],
      trim: true,
      validate: {
        validator: (v) => UPI_REGEX.test(v),
        message: 'Invalid UPI ID format (expected handle@bank)',
      },
    },
    upiVerified: {
      type: Boolean,
      default: false,
    },
    upiVerificationStatus: {
      type: String,
      enum: ['unverified', 'verified'],
      default: 'unverified',
    },
    upiVerifiedAt: {
      type: Date,
      default: null,
    },
    avatarColor: {
      type: String,
      default: '#FCEAD7',
    },
    defaultSplitMode: {
      type: String,
      enum: ['equal', 'custom'],
      default: 'equal',
    },
    notifyOnExpense: {
      type: Boolean,
      default: true,
    },
    notifyOnSettlement: {
      type: Boolean,
      default: true,
    },
    allowInviteLinks: {
      type: Boolean,
      default: true,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
