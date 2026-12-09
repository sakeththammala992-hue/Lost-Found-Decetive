import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['potential_match', 'verification_update', 'recovery_update', 'system_alert'],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    nextSteps: {
      type: String,
      default: '',
    },
    relatedMatch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
    },
    relatedItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    emailSent: {
      type: Boolean,
      default: false,
    },
    emailStatus: {
      type: String,
      enum: ['not_configured', 'disabled_by_user', 'sent', 'failed'],
      default: 'not_configured',
    },
    createdByAgent: {
      type: String,
      default: 'NotificationAgent',
    },
  },
  { timestamps: true }
);

export const Notification = mongoose.model('Notification', notificationSchema);
