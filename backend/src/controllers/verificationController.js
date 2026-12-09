import { Match } from '../models/Match.js';
import { Item } from '../models/Item.js';
import { Verification } from '../models/Verification.js';
import { Recovery } from '../models/Recovery.js';
import { AgentOrchestrator } from '../agents/AgentOrchestrator.js';
import { getAiConfigStatus } from '../config/env.js';

export async function initiateVerification(req, res, next) {
  try {
    const match = await Match.findById(req.params.matchId);
    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    const isClaimantOrAdmin =
      String(match.lostUser) === String(req.user._id) || req.user.role === 'admin';
    if (!isClaimantOrAdmin) {
      return res.status(403).json({
        message: 'Only the lost-item owner (claimant) can initiate ownership verification.',
      });
    }

    let existing = await Verification.findOne({ match: match._id });
    if (existing) {
      return res.json({ verification: existing, aiStatus: getAiConfigStatus() });
    }

    const [lostItem, foundItem] = await Promise.all([
      Item.findById(match.lostItem),
      Item.findById(match.foundItem),
    ]);

    if (!lostItem || !foundItem) {
      return res.status(404).json({ message: 'Linked lost or found item no longer exists.' });
    }

    const challenge = await AgentOrchestrator.runVerificationChallengePipeline({
      match,
      lostItem,
      foundItem,
    });

    existing = await Verification.create({
      match: match._id,
      claimant: match.lostUser,
      finder: match.foundUser,
      questions: challenge.questions,
      status: 'pending',
    });

    match.status = 'Verification Pending';
    await match.save();

    await Item.updateMany(
      { _id: { $in: [lostItem._id, foundItem._id] } },
      { $set: { status: 'verification_pending' } }
    );

    const safeVerification = await Verification.findById(existing._id);
    return res.status(201).json({
      verification: safeVerification,
      agentLog: challenge.agentLog,
      aiStatus: getAiConfigStatus(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getVerificationByMatch(req, res, next) {
  try {
    const match = await Match.findById(req.params.matchId);
    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    const isParticipant =
      String(match.lostUser) === String(req.user._id) ||
      String(match.foundUser) === String(req.user._id) ||
      req.user.role === 'admin';

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to access this verification.' });
    }

    const verification = await Verification.findOne({ match: match._id });
    return res.json({ verification, aiStatus: getAiConfigStatus() });
  } catch (err) {
    return next(err);
  }
}

export async function submitVerificationAnswers(req, res, next) {
  try {
    const { answers } = req.body;
    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ message: 'Answers array is required.' });
    }

    const verification = await Verification.findById(req.params.id).select('+questions.evaluationCriteria');
    if (!verification) {
      return res.status(404).json({ message: 'Verification challenge not found.' });
    }

    if (
      String(verification.claimant) !== String(req.user._id) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Only the claimant may submit verification answers.' });
    }

    if (verification.status === 'verified') {
      return res.status(400).json({ message: 'Ownership has already been verified.' });
    }

    const match = await Match.findById(verification.match);
    const [lostItem, foundItem] = await Promise.all([
      Item.findById(match.lostItem),
      Item.findById(match.foundItem),
    ]);

    verification.answers = answers.map((a) => ({
      questionId: String(a.questionId),
      answer: String(a.answer || '').trim(),
    }));
    verification.attempts += 1;

    const result = await AgentOrchestrator.runVerificationEvaluationPipeline({
      match,
      verification,
      lostItem,
      foundItem,
      answers: verification.answers,
    });

    if (result.evalRes.verdict === 'verified') {
      verification.status = 'verified';
      match.status = 'Match Confirmed';
    } else if (result.evalRes.verdict === 'needs_review') {
      verification.status = 'submitted';
      match.status = 'Verification Pending';
    } else {
      verification.status = 'rejected';
      match.status = 'Verification Pending';
    }

    await Promise.all([verification.save(), match.save()]);

    const safeVerification = await Verification.findById(verification._id);
    return res.json({
      verification: safeVerification,
      matchStatus: match.status,
      recovery: result.recovery,
      agentLog: result.agentLog,
    });
  } catch (err) {
    return next(err);
  }
}

export async function adminOrFinderOverrideVerify(req, res, next) {
  try {
    const { decision } = req.body; // 'verified' | 'rejected'
    if (!['verified', 'rejected'].includes(decision)) {
      return res.status(400).json({ message: 'Decision must be "verified" or "rejected".' });
    }

    const verification = await Verification.findById(req.params.id);
    if (!verification) {
      return res.status(404).json({ message: 'Verification record not found.' });
    }

    const isFinderOrAdmin =
      String(verification.finder) === String(req.user._id) || req.user.role === 'admin';
    if (!isFinderOrAdmin) {
      return res.status(403).json({ message: 'Only the finder or an admin can review this claim.' });
    }

    const match = await Match.findById(verification.match);
    const [lostItem, foundItem] = await Promise.all([
      Item.findById(match.lostItem),
      Item.findById(match.foundItem),
    ]);

    verification.status = decision;
    verification.aiEvaluation.verdict = decision === 'verified' ? 'verified' : 'failed';
    verification.aiEvaluation.reasoning =
      decision === 'verified'
        ? `Confirmed by ${req.user.role === 'admin' ? 'Administrator' : 'Finder'} review.`
        : `Rejected during ${req.user.role === 'admin' ? 'Administrator' : 'Finder'} review.`;
    await verification.save();

    let recovery = null;
    if (decision === 'verified') {
      match.status = 'Match Confirmed';
      await match.save();
      const { RecoveryCoordinationAgent } = await import('../agents/RecoveryCoordinationAgent.js');
      const recRes = await RecoveryCoordinationAgent.initiateRecovery({ match, lostItem, foundItem });
      recovery = recRes.recovery;
    } else {
      match.status = 'Rejected';
      await match.save();
    }

    const { NotificationAgent } = await import('../agents/NotificationAgent.js');
    await NotificationAgent.notifyVerificationResult({ match, verification, lostItem, foundItem });

    return res.json({ verification, matchStatus: match.status, recovery: recovery || (await Recovery.findOne({ match: match._id })) });
  } catch (err) {
    return next(err);
  }
}
