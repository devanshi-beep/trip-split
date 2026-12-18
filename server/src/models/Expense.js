import mongoose from 'mongoose';

const splitItemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v >= 0 && v <= 100000000000,
        message: 'Split amountPaise must be a non-negative safe integer',
      },
    },
  },
  { _id: false }
);

const expenseAuditSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: ['created', 'updated'],
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      default: 'Member',
    },
    summary: {
      type: String,
      trim: true,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      minlength: 1,
      maxlength: 140,
    },
    category: {
      type: String,
      enum: ['Stay', 'Food', 'Transport', 'Activities', 'Shopping'],
      default: 'Food',
    },
    amountPaise: {
      type: Number,
      required: [true, 'amountPaise is required'],
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v > 0 && v <= 100000000000,
        message: 'amountPaise must be a positive safe integer (in paise)',
      },
    },
    originalCurrency: {
      type: String,
      enum: ['INR', 'USD', 'EUR', 'GBP', 'THB', 'AED', 'SGD', 'JPY'],
      default: 'INR',
    },
    originalAmountMinor: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || (Number.isSafeInteger(v) && v > 0),
        message: 'originalAmountMinor must be a positive integer when provided',
      },
    },
    exchangeRateToInr: {
      type: Number,
      default: 1,
      min: 0.0001,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    splitMode: {
      type: String,
      enum: ['equal', 'custom'],
      default: 'equal',
    },
    splits: {
      type: [splitItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one split entry is required',
      },
    },
    expenseDate: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    auditTrail: {
      type: [expenseAuditSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

expenseSchema.index({ tripId: 1, expenseDate: -1, createdAt: -1 });
expenseSchema.index({ paidBy: 1 });

// Enforce exact paise sum invariant and unique participant split IDs before saving
expenseSchema.pre('validate', function enforceExactSplitSum(next) {
  if (!Array.isArray(this.splits) || this.splits.length === 0) {
    return next();
  }
  const seenIds = new Set();
  for (const s of this.splits) {
    const uid = String(s.userId);
    if (seenIds.has(uid)) {
      this.invalidate('splits', `Duplicate split participant (${uid}) is not allowed`);
      return next();
    }
    seenIds.add(uid);
  }
  const splitSum = this.splits.reduce((acc, s) => acc + (s.amountPaise || 0), 0);
  if (splitSum !== this.amountPaise) {
    this.invalidate(
      'splits',
      `Sum of splits (${splitSum} paise) must equal amountPaise (${this.amountPaise} paise)`
    );
  }
  next();
});

export const Expense = mongoose.model('Expense', expenseSchema);
