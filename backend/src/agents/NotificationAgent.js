import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { sendEmailNotification } from '../services/emailService.js';

/**
 * Agent 3: NotificationAgent
 * Dispatches structured in-app notifications (and optional emails) to both
 * lost-item owners and finders, tracking delivery state.
 */
export class NotificationAgent {
  static agentName = 'NotificationAgent';

  static async notifyUser({ userId, type, title, message, nextSteps = '', matchId = null, itemId = null }) {
    const user = await User.findById(userId);
    if (!user || !user.notificationsEnabled) {
      return null;
    }

    let emailSent = false;
    let emailStatus = user.emailNotificationsEnabled ? 'not_configured' : 'disabled_by_user';

    if (user.emailNotificationsEnabled) {
      const emailRes = await sendEmailNotification({
        to: user.email,
        subject: `[Lost & Found Detective] ${title}`,
        text: `${message}\n\nNext steps: ${nextSteps}`,
        html: `<div style="font-family:Arial,sans-serif;background:#0a0f1e;color:#e2e8f0;padding:24px;border-radius:12px;">
          <h2 style="color:#22d3ee;margin-top:0;">${title}</h2>
          <p>${message}</p>
          ${nextSteps ? `<p style="color:#a78bfa;"><strong>Next Steps:</strong> ${nextSteps}</p>` : ''}
          <hr style="border-color:#1e293b;" />
          <small style="color:#64748b;">Sent automatically by The Lost & Found Detective NotificationAgent</small>
        </div>`,
      });
      emailSent = emailRes.sent;
      emailStatus = emailRes.status;
    }

    return Notification.create({
      user: user._id,
      type,
      title,
      message,
      nextSteps,
      relatedMatch: matchId,
      relatedItem: itemId,
      emailSent,
      emailStatus,
      createdByAgent: this.agentName,
    });
  }

  static async notifyMatchDiscovered({ match, lostItem, foundItem }) {
    const startedAt = Date.now();
    const notifications = [];

    const lostNotif = await this.notifyUser({
      userId: match.lostUser,
      type: 'potential_match',
      title: `${match.status}: ${foundItem.title} (${match.confidenceScore}% confidence)`,
      message: `Our AI MatchingAgent found a potential match for your lost "${lostItem.title}". Rationale: ${match.matchRationale}`,
      nextSteps: 'Review the match details and start AI Ownership Verification to claim your item.',
      matchId: match._id,
      itemId: lostItem._id,
    });
    if (lostNotif) notifications.push(lostNotif);

    const foundNotif = await this.notifyUser({
      userId: match.foundUser,
      type: 'potential_match',
      title: `Potential Owner Located (${match.confidenceScore}% match)`,
      message: `A lost item report ("${lostItem.title}") closely matches the "${foundItem.title}" you reported.`,
      nextSteps: 'Private storage details remain protected until the claimant passes Ownership Verification.',
      matchId: match._id,
      itemId: foundItem._id,
    });
    if (foundNotif) notifications.push(foundNotif);

    return {
      count: notifications.length,
      durationMs: Date.now() - startedAt,
      summary: `Dispatched ${notifications.length} match alert notification(s) to owner and finder.`,
    };
  }

  static async notifyVerificationResult({ match, verification, lostItem, foundItem }) {
    const startedAt = Date.now();
    const verdict = verification.aiEvaluation?.verdict;
    const score = verification.aiEvaluation?.score;
    const notifications = [];

    if (verdict === 'verified') {
      const ownerNotif = await this.notifyUser({
        userId: match.lostUser,
        type: 'verification_update',
        title: `Ownership Verified for "${lostItem.title}"`,
        message: `OwnershipVerificationAgent confirmed your claim (${score}% verification score).`,
        nextSteps: 'Proceed to Recovery Tracking to coordinate safe handoff with your security pickup code.',
        matchId: match._id,
        itemId: lostItem._id,
      });
      const finderNotif = await this.notifyUser({
        userId: match.foundUser,
        type: 'verification_update',
        title: `Verified Owner Confirmed for "${foundItem.title}"`,
        message: `The claimant passed AI ownership verification (${score}% score). RecoveryCoordinationAgent has initiated handoff.`,
        nextSteps: 'Open Recovery Tracking to schedule a safe meeting point or security desk drop-off.',
        matchId: match._id,
        itemId: foundItem._id,
      });
      if (ownerNotif) notifications.push(ownerNotif);
      if (finderNotif) notifications.push(finderNotif);
    } else {
      const ownerNotif = await this.notifyUser({
        userId: match.lostUser,
        type: 'verification_update',
        title:
          verdict === 'needs_review'
            ? `Verification Under Review for "${lostItem.title}"`
            : `Additional Verification Needed for "${lostItem.title}"`,
        message: verification.aiEvaluation?.reasoning || 'Verification review update.',
        nextSteps:
          verdict === 'needs_review'
            ? 'An administrator or finder will review your responses shortly.'
            : 'Review your identifying details and retry if you have more specific information.',
        matchId: match._id,
        itemId: lostItem._id,
      });
      if (ownerNotif) notifications.push(ownerNotif);
    }

    return {
      count: notifications.length,
      durationMs: Date.now() - startedAt,
      summary: `Sent ${notifications.length} verification update notification(s) (verdict=${verdict}).`,
    };
  }

  static async notifyRecoveryUpdate({ recovery, title, message, nextSteps }) {
    const startedAt = Date.now();
    const n1 = await this.notifyUser({
      userId: recovery.lostUser,
      type: 'recovery_update',
      title,
      message,
      nextSteps,
      matchId: recovery.match,
    });
    const n2 = await this.notifyUser({
      userId: recovery.foundUser,
      type: 'recovery_update',
      title,
      message,
      nextSteps,
      matchId: recovery.match,
    });
    const count = [n1, n2].filter(Boolean).length;
    return {
      count,
      durationMs: Date.now() - startedAt,
      summary: `Sent ${count} recovery coordination notification(s).`,
    };
  }
}
