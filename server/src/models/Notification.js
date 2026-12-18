import mongoose from 'mongoose';

export const NOTIFICATION_CATEGORIES = [
  'expense_added',
  'expense_edited',
  'member_joined',
  'settlement_requested',
  'settlement_confirmed',
  'settlement_disputed',
  'payment_reminder',
  'budget_warning',
];

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      default: null,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    category: {
      type: String,
      enum: NOTIFICATION_CATEGORIES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 360,
    },
    dedupeKey: {
      type: String,
      trim: true,
      maxlength: 160,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, tripId: 1, category: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, dedupeKey: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
