import mongoose from 'mongoose';

const aiMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 4000,
    },
    meta: {
      provider: { type: String, default: '' },
      model: { type: String, default: '' },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const aiConversationSchema = new mongoose.Schema(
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
    messages: {
      type: [aiMessageSchema],
      default: [],
    },
    lastSummary: {
      summaryText: { type: String, default: '' },
      highlights: { type: [String], default: [] },
      generatedAt: { type: Date, default: null },
      provider: { type: String, default: '' },
      model: { type: String, default: '' },
      totalSpentPaise: { type: Number, default: 0 },
      expenseCount: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
  }
);

aiConversationSchema.index({ tripId: 1, userId: 1 }, { unique: true });

export const AiConversation = mongoose.model('AiConversation', aiConversationSchema);
