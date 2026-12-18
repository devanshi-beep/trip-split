import mongoose from 'mongoose';

const tripMemberSchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['organizer', 'member'],
      default: 'member',
    },
    status: {
      type: String,
      enum: ['active', 'left'],
      default: 'active',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate membership of the same user in a trip
tripMemberSchema.index({ tripId: 1, userId: 1 }, { unique: true });
tripMemberSchema.index({ userId: 1, status: 1 });
tripMemberSchema.index({ tripId: 1, status: 1 });

export const TripMember = mongoose.model('TripMember', tripMemberSchema);
