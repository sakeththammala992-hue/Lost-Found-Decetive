import crypto from 'crypto';
import { AgentLog } from '../models/AgentLog.js';
import { Item } from '../models/Item.js';
import { MatchingAgent } from './MatchingAgent.js';
import { OwnershipVerificationAgent } from './OwnershipVerificationAgent.js';
import { NotificationAgent } from './NotificationAgent.js';
import { RecoveryCoordinationAgent } from './RecoveryCoordinationAgent.js';

/**
 * Multi-Agent Collaboration Orchestrator
 * Coordinates MatchingAgent, OwnershipVerificationAgent, NotificationAgent,
 * and RecoveryCoordinationAgent with shared workflow context and full audit logs.
 */
export class AgentOrchestrator {
  static createWorkflowId() {
    return `wf_${crypto.randomBytes(5).toString('hex')}`;
  }

  static async runMatchingPipeline({ itemId, triggerType = 'item_reported' }) {
    const workflowId = this.createWorkflowId();
    const steps = [];
    const agentsInvolved = ['MatchingAgent'];

    const matchResult = await MatchingAgent.runForItem(itemId, workflowId);
    steps.push({
      agentName: MatchingAgent.agentName,
      action: 'scan_and_score_candidates',
      status: 'completed',
      summary: matchResult.summary,
      durationMs: matchResult.durationMs,
    });

    const sourceItem = await Item.findById(itemId);
    let notifiedCount = 0;

    if (matchResult.matches.length > 0 && sourceItem) {
      agentsInvolved.push('NotificationAgent');
      const topMatches = matchResult.matches.slice(0, 3);
      let totalNotifMs = 0;

      for (const match of topMatches) {
        const lostItem =
          String(match.lostItem) === String(sourceItem._id)
            ? sourceItem
            : await Item.findById(match.lostItem);
        const foundItem =
          String(match.foundItem) === String(sourceItem._id)
            ? sourceItem
            : await Item.findById(match.foundItem);

        if (lostItem && foundItem) {
          const notifRes = await NotificationAgent.notifyMatchDiscovered({
            match,
            lostItem,
            foundItem,
          });
          notifiedCount += notifRes.count;
          totalNotifMs += notifRes.durationMs;
        }
      }

      steps.push({
        agentName: NotificationAgent.agentName,
        action: 'dispatch_match_alerts',
        status: 'completed',
        summary: `Dispatched ${notifiedCount} alert(s) across top ${topMatches.length} match(es).`,
        durationMs: totalNotifMs,
      });
    }

    const log = await AgentLog.create({
      workflowId,
      triggerType,
      relatedItem: itemId,
      relatedMatch: matchResult.matches[0]?._id || null,
      agentsInvolved,
      steps,
    });

    return {
      workflowId,
      matches: matchResult.matches,
      candidatesScanned: matchResult.candidatesScanned,
      notifiedCount,
      agentLog: log,
    };
  }

  static async runVerificationChallengePipeline({ match, lostItem, foundItem }) {
    const workflowId = this.createWorkflowId();
    const challengeRes = await OwnershipVerificationAgent.generateChallenge({
      lostItem,
      foundItem,
    });

    const log = await AgentLog.create({
      workflowId,
      triggerType: 'verification_initiated',
      relatedMatch: match._id,
      relatedItem: lostItem._id,
      agentsInvolved: ['OwnershipVerificationAgent'],
      steps: [
        {
          agentName: OwnershipVerificationAgent.agentName,
          action: 'generate_private_questions',
          status: 'completed',
          summary: challengeRes.summary,
          durationMs: challengeRes.durationMs,
        },
      ],
    });

    return { ...challengeRes, workflowId, agentLog: log };
  }

  static async runVerificationEvaluationPipeline({
    match,
    verification,
    lostItem,
    foundItem,
    answers,
  }) {
    const workflowId = this.createWorkflowId();
    const steps = [];
    const agentsInvolved = ['OwnershipVerificationAgent', 'NotificationAgent'];

    const evalRes = await OwnershipVerificationAgent.evaluateResponses({
      verification,
      lostItem,
      foundItem,
      answers,
    });

    steps.push({
      agentName: OwnershipVerificationAgent.agentName,
      action: 'evaluate_claimant_answers',
      status: 'completed',
      summary: evalRes.summary,
      durationMs: evalRes.durationMs,
    });

    let recovery = null;
    if (evalRes.verdict === 'verified') {
      agentsInvolved.push('RecoveryCoordinationAgent');
      const recRes = await RecoveryCoordinationAgent.initiateRecovery({
        match,
        lostItem,
        foundItem,
      });
      recovery = recRes.recovery;
      steps.push({
        agentName: RecoveryCoordinationAgent.agentName,
        action: 'initiate_recovery_handoff',
        status: 'completed',
        summary: recRes.summary,
        durationMs: recRes.durationMs,
      });
    }

    verification.aiEvaluation = {
      score: evalRes.score,
      verdict: evalRes.verdict,
      reasoning: evalRes.reasoning,
      matchedDetailsCount: evalRes.matchedDetailsCount,
      evaluatedAt: new Date(),
      provider: evalRes.provider,
    };

    const notifRes = await NotificationAgent.notifyVerificationResult({
      match,
      verification,
      lostItem,
      foundItem,
    });

    steps.push({
      agentName: NotificationAgent.agentName,
      action: 'dispatch_verification_updates',
      status: 'completed',
      summary: notifRes.summary,
      durationMs: notifRes.durationMs,
    });

    const log = await AgentLog.create({
      workflowId,
      triggerType: 'verification_submitted',
      relatedMatch: match._id,
      relatedItem: lostItem._id,
      agentsInvolved,
      steps,
    });

    return { evalRes, recovery, workflowId, agentLog: log };
  }

  static async runRecoveryUpdatePipeline({ recovery, nextStatus, securityCodeInput, note }) {
    const workflowId = this.createWorkflowId();
    const recRes = await RecoveryCoordinationAgent.updateRecoveryStatus({
      recovery,
      nextStatus,
      securityCodeInput,
      note,
    });

    const notifRes = await NotificationAgent.notifyRecoveryUpdate({
      recovery: recRes.recovery,
      title: `Recovery Status: ${nextStatus.replace(/_/g, ' ').toUpperCase()}`,
      message: note || `Your item recovery workflow progressed to ${nextStatus.replace(/_/g, ' ')}.`,
      nextSteps:
        nextStatus === 'completed'
          ? 'Thank you for using The Lost & Found Detective!'
          : 'Open Recovery Tracking for live coordination updates.',
    });

    const log = await AgentLog.create({
      workflowId,
      triggerType: 'recovery_updated',
      relatedMatch: recovery.match,
      agentsInvolved: ['RecoveryCoordinationAgent', 'NotificationAgent'],
      steps: [
        {
          agentName: RecoveryCoordinationAgent.agentName,
          action: 'update_recovery_step',
          status: 'completed',
          summary: recRes.summary,
          durationMs: recRes.durationMs,
        },
        {
          agentName: NotificationAgent.agentName,
          action: 'notify_recovery_parties',
          status: 'completed',
          summary: notifRes.summary,
          durationMs: notifRes.durationMs,
        },
      ],
    });

    return { recovery: recRes.recovery, workflowId, agentLog: log };
  }
}
