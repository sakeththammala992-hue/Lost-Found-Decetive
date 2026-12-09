import crypto from 'crypto';
import { Recovery } from '../models/Recovery.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { generateJsonCompletion } from '../services/aiService.js';

/**
 * Agent 4: RecoveryCoordinationAgent
 * Guides confirmed owner & finder through secure handoff, issues pickup codes,
 * protects exact storage details until verified, and tracks recovery completion.
 */
export class RecoveryCoordinationAgent {
  static agentName = 'RecoveryCoordinationAgent';

  static generateSecurityCode() {
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  static async initiateRecovery({ match, lostItem, foundItem }) {
    const startedAt = Date.now();
    const existing = await Recovery.findOne({ match: match._id });
    if (existing) {
      return {
        recovery: existing,
        durationMs: Date.now() - startedAt,
        summary: `Recovery workflow already active (${existing.status}).`,
      };
    }

    const securityCode = this.generateSecurityCode();

    let guidanceMessage = `Ownership confirmed! Use security handoff code "${securityCode}" when meeting. We recommend handing over "${foundItem.title}" at a public campus/transit security desk or well-lit public landmark near ${foundItem.location?.area || foundItem.location?.city || 'the found area'}.`;

    const aiGuide = await generateJsonCompletion(
      'You are RecoveryCoordinationAgent. Write a concise, practical, safety-first 2-sentence handoff guidance message for a verified Lost & Found recovery.',
      JSON.stringify({
        itemTitle: foundItem.title,
        category: foundItem.category,
        generalArea: foundItem.location?.area || foundItem.location?.city || foundItem.location?.address,
        securityCode,
      })
    );

    if (aiGuide.data?.guidance) {
      guidanceMessage = aiGuide.data.guidance;
    }

    const recovery = await Recovery.create({
      match: match._id,
      lostUser: match.lostUser,
      foundUser: match.foundUser,
      status: 'initiated',
      handoffMethod: 'security_desk',
      meetingPoint: foundItem.secureStorageNote
        ? `Authorized Desk: ${foundItem.secureStorageNote}`
        : `Public Security Desk near ${foundItem.location?.area || foundItem.location?.address}`,
      securityCode,
      coordinationSteps: [
        {
          step: 'Ownership Verified',
          status: 'completed',
          note: 'OwnershipVerificationAgent confirmed rightful claimant.',
          actor: 'OwnershipVerificationAgent',
        },
        {
          step: 'Schedule Handoff',
          status: 'in_progress',
          note: 'Finder and owner select handoff method, public meeting point, and time.',
          actor: this.agentName,
        },
        {
          step: 'Security Code Exchange',
          status: 'pending',
          note: 'Owner presents 6-character security code at collection.',
          actor: this.agentName,
        },
        {
          step: 'Item Recovered Confirmation',
          status: 'pending',
          note: 'Both parties confirm successful recovery.',
          actor: this.agentName,
        },
      ],
      messages: [
        {
          senderName: 'RecoveryCoordinationAgent',
          senderRole: 'agent',
          text: guidanceMessage,
          isAgentGuide: true,
        },
      ],
    });

    await Item.updateMany(
      { _id: { $in: [lostItem._id, foundItem._id] } },
      { $set: { status: 'confirmed' } }
    );

    return {
      recovery,
      durationMs: Date.now() - startedAt,
      summary: `Initiated secure recovery workflow with pickup code ${securityCode}.`,
    };
  }

  static async updateRecoveryStatus({ recovery, nextStatus, securityCodeInput, note }) {
    const startedAt = Date.now();

    if (nextStatus === 'completed') {
      if (
        securityCodeInput &&
        securityCodeInput.trim().toUpperCase() !== recovery.securityCode.toUpperCase()
      ) {
        throw new Error('Invalid 6-character security pickup code.');
      }
      recovery.completedAt = new Date();
    }

    recovery.status = nextStatus;

    if (nextStatus === 'handoff_scheduled') {
      recovery.coordinationSteps[1].status = 'completed';
      recovery.coordinationSteps[2].status = 'in_progress';
    } else if (nextStatus === 'handed_over') {
      recovery.coordinationSteps[2].status = 'completed';
      recovery.coordinationSteps[3].status = 'in_progress';
    } else if (nextStatus === 'completed') {
      recovery.coordinationSteps.forEach((s) => {
        s.status = 'completed';
      });
    }

    recovery.messages.push({
      senderName: 'RecoveryCoordinationAgent',
      senderRole: 'agent',
      text:
        note ||
        `Recovery workflow updated to "${nextStatus.replace('_', ' ')}".`,
      isAgentGuide: true,
    });

    await recovery.save();

    if (nextStatus === 'completed') {
      const match = await Match.findById(recovery.match);
      if (match) {
        match.status = 'Item Recovered';
        await match.save();
        await Item.updateMany(
          { _id: { $in: [match.lostItem, match.foundItem] } },
          { $set: { status: 'recovered' } }
        );
      }
    }

    return {
      recovery,
      durationMs: Date.now() - startedAt,
      summary: `Updated recovery status to ${nextStatus}.`,
    };
  }
}
