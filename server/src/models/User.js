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
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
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
      match: [/^#[0-9a-fA-F]{6}$/, 'avatarColor must be a 6-digit hex color'],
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
    notifyOnReminder: {
      type: Boolean,
      default: true,
    },
    notifyOnBudget: {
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
      index: true,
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
        delete ret.tokenVersion;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
