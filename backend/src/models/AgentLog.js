import mongoose from 'mongoose';

const agentStepSchema = new mongoose.Schema(
  {
    agentName: {
      type: String,
      enum: [
        'MatchingAgent',
        'OwnershipVerificationAgent',
        'NotificationAgent',
        'RecoveryCoordinationAgent',
      ],
      required: true,
    },
    action: { type: String, required: true },
    status: { type: String, enum: ['started', 'completed', 'skipped', 'failed'], default: 'completed' },
    summary: { type: String, required: true },
    durationMs: { type: Number, default: 0 },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const agentLogSchema = new mongoose.Schema(
  {
    workflowId: { type: String, required: true, index: true },
    triggerType: {
      type: String,
      enum: ['item_reported', 'manual_scan', 'verification_initiated', 'verification_submitted', 'recovery_updated'],
      required: true,
    },
    relatedItem: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', default: null },
    relatedMatch: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    agentsInvolved: [{ type: String }],
    steps: [agentStepSchema],
  },
  { timestamps: true }
);

export const AgentLog = mongoose.model('AgentLog', agentLogSchema);
