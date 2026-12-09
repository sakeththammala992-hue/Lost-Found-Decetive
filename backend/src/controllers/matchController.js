import { Match } from '../models/Match.js';
import { Item } from '../models/Item.js';
import { AgentLog } from '../models/AgentLog.js';
import { AgentOrchestrator } from '../agents/AgentOrchestrator.js';
import { sanitizeItem } from '../utils/sanitize.js';

export async function listMyMatches(req, res, next) {
  try {
    const query =
      req.user.role === 'admin' && req.query.scope === 'all'
        ? {}
        : { $or: [{ lostUser: req.user._id }, { foundUser: req.user._id }] };

    const matches = await Match.find(query)
      .populate('lostItem')
      .populate('foundItem')
      .populate('lostUser', 'name')
      .populate('foundUser', 'name')
      .sort({ confidenceScore: -1, createdAt: -1 });

    const sanitized = matches.map((m) => {
      const obj = m.toObject();
      obj.lostItem = sanitizeItem(obj.lostItem, req.user);
      obj.foundItem = sanitizeItem(obj.foundItem, req.user);
      return obj;
    });

    return res.json({ matches: sanitized });
  } catch (err) {
    return next(err);
  }
}

export async function getMatchById(req, res, next) {
  try {
    const match = await Match.findById(req.params.id)
      .populate('lostItem')
      .populate('foundItem')
      .populate('lostUser', 'name')
      .populate('foundUser', 'name');

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    const isParticipant =
      String(match.lostUser._id) === String(req.user._id) ||
      String(match.foundUser._id) === String(req.user._id) ||
      req.user.role === 'admin';

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to view this match.' });
    }

    const logs = await AgentLog.find({
      $or: [{ relatedMatch: match._id }, { workflowId: match.agentWorkflowId }],
    }).sort({ createdAt: -1 });

    const obj = match.toObject();
    obj.lostItem = sanitizeItem(obj.lostItem, req.user);
    obj.foundItem = sanitizeItem(obj.foundItem, req.user);

    return res.json({ match: obj, agentLogs: logs });
  } catch (err) {
    return next(err);
  }
}

export async function triggerManualScan(req, res, next) {
  try {
    const item = await Item.findById(req.params.itemId);
    if (!item) {
      return res.status(404).json({ message: 'Item not found.' });
    }
    if (String(item.reportedBy) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to scan this item.' });
    }

    const orchestration = await AgentOrchestrator.runMatchingPipeline({
      itemId: item._id,
      triggerType: 'manual_scan',
    });

    return res.json({
      message: `MatchingAgent scanned ${orchestration.candidatesScanned} candidates and found ${orchestration.matches.length} match(es).`,
      orchestration,
    });
  } catch (err) {
    return next(err);
  }
}

export async function rejectMatch(req, res, next) {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    const isParticipant =
      String(match.lostUser) === String(req.user._id) ||
      String(match.foundUser) === String(req.user._id) ||
      req.user.role === 'admin';

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to update this match.' });
    }

    match.status = 'Rejected';
    await match.save();
    return res.json({ match });
  } catch (err) {
    return next(err);
  }
}
