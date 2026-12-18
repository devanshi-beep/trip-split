import mongoose from 'mongoose';
import { UPI_REGEX } from '../utils/money.js';

const auditEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        'initiated',
        'proof_submitted',
        'confirmed',
        'disputed',
        'cancelled',
        'note_updated',
      ],
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorName: {
      type: String,
      required: true,
    },
    note: {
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

const settlementSchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    fromUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    toUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v > 0 && v <= 100000000000,
        message: 'Settlement amountPaise must be a positive safe integer',
      },
    },
    status: {
      type: String,
      enum: ['pending', 'awaiting_verification', 'completed', 'disputed', 'cancelled'],
      default: 'completed',
    },
    paymentMethod: {
      type: String,
      enum: ['upi', 'manual'],
      default: 'upi',
    },
    upiId: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: (v) => UPI_REGEX.test(v),
        message: 'Invalid recipient UPI ID',
      },
    },
    upiRef: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    initiatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    disputeReason: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    disputedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    auditTrail: {
      type: [auditEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

settlementSchema.index({ tripId: 1, status: 1, completedAt: -1, createdAt: -1 });

export const Settlement = mongoose.model('Settlement', settlementSchema);
