import mongoose from 'mongoose';

const recoveryStepSchema = new mongoose.Schema(
  {
    step: { type: String, required: true },
    status: { type: String, enum: ['pending', 'in_progress', 'completed'], default: 'pending' },
    note: { type: String, default: '' },
    actor: { type: String, default: 'RecoveryCoordinationAgent' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    senderName: { type: String, required: true },
    senderRole: { type: String, enum: ['owner', 'finder', 'agent', 'admin'], required: true },
    text: { type: String, required: true, trim: true, maxlength: 1500 },
    isAgentGuide: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const recoverySchema = new mongoose.Schema(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      unique: true,
      index: true,
    },
    lostUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    foundUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['initiated', 'handoff_scheduled', 'in_transit', 'handed_over', 'completed', 'disputed'],
      default: 'initiated',
      index: true,
    },
    handoffMethod: {
      type: String,
      enum: ['in_person_public', 'security_desk', 'courier'],
      default: 'security_desk',
    },
    meetingPoint: {
      type: String,
      trim: true,
      default: '',
    },
    scheduledAt: {
      type: Date,
      default: null,
    },
    securityCode: {
      type: String,
      required: true,
    },
    coordinationSteps: [recoveryStepSchema],
    messages: [messageSchema],
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const Recovery = mongoose.model('Recovery', recoverySchema);
