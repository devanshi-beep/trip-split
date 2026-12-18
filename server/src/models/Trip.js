import crypto from 'crypto';
import mongoose from 'mongoose';

const tripSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Trip title is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    subtitle: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Group Travel Adventure',
    },
    location: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    budgetPaise: {
      type: Number,
      default: 0,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v >= 0 && v <= 100000000000,
        message: 'budgetPaise must be a valid non-negative integer (in paise)',
      },
    },
    currency: {
      type: String,
      enum: ['INR', 'USD', 'EUR', 'GBP', 'THB', 'AED', 'SGD', 'JPY'],
      default: 'INR',
    },
    theme: {
      type: String,
      enum: ['mint', 'sage', 'slate', 'blush', 'apricot'],
      default: 'mint',
    },
    illustration: {
      type: String,
      enum: ['mountains', 'forests', 'coastal', 'heritage'],
      default: 'mountains',
    },
    category: {
      type: String,
      enum: ['Mountains', 'Forests', 'Coastal', 'Heritage'],
      default: 'Mountains',
    },
    dateRange: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Upcoming Trip',
    },
    status: {
      type: String,
      enum: ['active', 'settling', 'settled'],
      default: 'active',
    },
    inviteCode: {
      type: String,
      unique: true,
      index: true,
      default: () => crypto.randomBytes(6).toString('hex').toUpperCase(),
    },
    inviteEnabled: {
      type: Boolean,
      default: true,
    },
    inviteExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
    settlementVersion: {
      type: Number,
      default: 0,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v >= 0,
        message: 'settlementVersion must be a non-negative integer',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Trip = mongoose.model('Trip', tripSchema);
