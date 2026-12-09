import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    foundItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    lostUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    foundUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    confidenceScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    scoreBreakdown: {
      visualScore: { type: Number, default: 0 },
      semanticScore: { type: Number, default: 0 },
      categoryScore: { type: Number, default: 0 },
      featureColorScore: { type: Number, default: 0 },
      locationScore: { type: Number, default: 0 },
      timeScore: { type: Number, default: 0 },
    },
    matchRationale: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: [
        'Potential Match',
        'High Confidence Match',
        'Verification Pending',
        'Match Confirmed',
        'Item Recovered',
        'Rejected',
      ],
      default: 'Potential Match',
      index: true,
    },
    agentWorkflowId: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

matchSchema.index({ lostItem: 1, foundItem: 1 }, { unique: true });

export const Match = mongoose.model('Match', matchSchema);
