import { Recovery } from '../models/Recovery.js';
import { Match } from '../models/Match.js';
import { AgentOrchestrator } from '../agents/AgentOrchestrator.js';
import { sanitizeItem } from '../utils/sanitize.js';

export async function listMyRecoveries(req, res, next) {
  try {
    const query =
      req.user.role === 'admin' && req.query.scope === 'all'
        ? {}
        : { $or: [{ lostUser: req.user._id }, { foundUser: req.user._id }] };

    const recoveries = await Recovery.find(query)
      .populate({
        path: 'match',
        populate: [{ path: 'lostItem' }, { path: 'foundItem' }],
      })
      .populate('lostUser', 'name')
      .populate('foundUser', 'name')
      .sort({ updatedAt: -1 });

    const sanitized = recoveries.map((r) => {
      const obj = r.toObject();
      if (obj.match?.lostItem) obj.match.lostItem = sanitizeItem(obj.match.lostItem, req.user);
      if (obj.match?.foundItem) obj.match.foundItem = sanitizeItem(obj.match.foundItem, req.user);
      return obj;
    });

    return res.json({ recoveries: sanitized });
  } catch (err) {
    return next(err);
  }
}

export async function getRecoveryByMatch(req, res, next) {
  try {
    const recovery = await Recovery.findOne({ match: req.params.matchId })
      .populate({
        path: 'match',
        populate: [{ path: 'lostItem' }, { path: 'foundItem' }],
      })
      .populate('lostUser', 'name')
      .populate('foundUser', 'name');

    if (!recovery) {
      return res.status(404).json({ message: 'Recovery coordination workflow not started yet.' });
    }

    const isParticipant =
      String(recovery.lostUser._id) === String(req.user._id) ||
      String(recovery.foundUser._id) === String(req.user._id) ||
      req.user.role === 'admin';

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to access this recovery.' });
    }

    const obj = recovery.toObject();
    if (obj.match?.lostItem) obj.match.lostItem = sanitizeItem(obj.match.lostItem, req.user);
    if (obj.match?.foundItem) obj.match.foundItem = sanitizeItem(obj.match.foundItem, req.user);

    return res.json({ recovery: obj });
  } catch (err) {
    return next(err);
  }
}

export async function scheduleHandoff(req, res, next) {
  try {
    const { handoffMethod, meetingPoint, scheduledAt } = req.body;
    const recovery = await Recovery.findOne({ match: req.params.matchId });
    if (!recovery) {
      return res.status(404).json({ message: 'Recovery workflow not found.' });
    }

    const isParticipant =
      String(recovery.lostUser) === String(req.user._id) ||
      String(recovery.foundUser) === String(req.user._id) ||
      req.user.role === 'admin';

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized.' });
    }

    if (handoffMethod) recovery.handoffMethod = handoffMethod;
    if (meetingPoint) recovery.meetingPoint = String(meetingPoint).trim();
    if (scheduledAt) recovery.scheduledAt = new Date(scheduledAt);

    const resPipeline = await AgentOrchestrator.runRecoveryUpdatePipeline({
      recovery,
      nextStatus: 'handoff_scheduled',
      note: `Handoff scheduled via ${recovery.handoffMethod.replace('_', ' ')} at "${recovery.meetingPoint}".`,
    });

    return res.json({ recovery: resPipeline.recovery, agentLog: resPipeline.agentLog });
  } catch (err) {
    return next(err);
  }
}

export async function postRecoveryMessage(req, res, next) {
  try {
    const { text } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ message: 'Message text cannot be empty.' });
    }

    const recovery = await Recovery.findOne({ match: req.params.matchId });
    if (!recovery) {
      return res.status(404).json({ message: 'Recovery workflow not found.' });
    }

    let senderRole = null;
    if (req.user.role === 'admin') senderRole = 'admin';
    else if (String(recovery.lostUser) === String(req.user._id)) senderRole = 'owner';
    else if (String(recovery.foundUser) === String(req.user._id)) senderRole = 'finder';

    if (!senderRole) {
      return res.status(403).json({ message: 'Not authorized to send messages in this recovery.' });
    }

    recovery.messages.push({
      sender: req.user._id,
      senderName: req.user.name,
      senderRole,
      text: String(text).trim(),
      isAgentGuide: false,
    });

    await recovery.save();
    return res.json({ recovery });
  } catch (err) {
    return next(err);
  }
}

export async function updateRecoveryStatus(req, res, next) {
  try {
    const { status, securityCode, note } = req.body;
    const allowed = ['initiated', 'handoff_scheduled', 'in_transit', 'handed_over', 'completed', 'disputed'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Invalid recovery status.' });
    }

    const recovery = await Recovery.findOne({ match: req.params.matchId });
    if (!recovery) {
      return res.status(404).json({ message: 'Recovery workflow not found.' });
    }

    const isParticipant =
      String(recovery.lostUser) === String(req.user._id) ||
      String(recovery.foundUser) === String(req.user._id) ||
      req.user.role === 'admin';

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized.' });
    }

    // Require confirmed match before completion
    const match = await Match.findById(recovery.match);
    if (!match || !['Match Confirmed', 'Item Recovered'].includes(match.status)) {
      return res.status(400).json({ message: 'Match must be confirmed before updating recovery.' });
    }

    const resPipeline = await AgentOrchestrator.runRecoveryUpdatePipeline({
      recovery,
      nextStatus: status,
      securityCodeInput: securityCode,
      note,
    });

    return res.json({ recovery: resPipeline.recovery, agentLog: resPipeline.agentLog });
  } catch (err) {
    return next(err);
  }
}
