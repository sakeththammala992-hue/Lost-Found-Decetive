import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    question: { type: String, required: true },
    focusArea: { type: String, default: 'identifying_feature' },
    // Hidden evaluation rubric stored server-side and excluded from claimant responses
    evaluationCriteria: { type: String, default: '', select: false },
  },
  { _id: false }
);

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    answer: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const verificationSchema = new mongoose.Schema(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      unique: true,
      index: true,
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    finder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    questions: [questionSchema],
    answers: [answerSchema],
    aiEvaluation: {
      score: { type: Number, default: 0 },
      verdict: {
        type: String,
        enum: ['pending', 'verified', 'failed', 'needs_review'],
        default: 'pending',
      },
      reasoning: { type: String, default: '' },
      matchedDetailsCount: { type: Number, default: 0 },
      evaluatedAt: { type: Date },
      provider: { type: String, default: 'none' },
    },
    status: {
      type: String,
      enum: ['pending', 'submitted', 'verified', 'rejected'],
      default: 'pending',
    },
    attempts: {
      type: Number,
      default: 0,
    },
    generatedByAgent: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Verification = mongoose.model('Verification', verificationSchema);
