import { User } from '../models/User.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { Verification } from '../models/Verification.js';
import { Recovery } from '../models/Recovery.js';
import { AgentLog } from '../models/AgentLog.js';

export async function getAdminStats(_req, res, next) {
  try {
    const [
      totalUsers,
      totalLostItems,
      totalFoundItems,
      totalMatches,
      pendingVerifications,
      recoveredItems,
      flaggedItems,
    ] = await Promise.all([
      User.countDocuments(),
      Item.countDocuments({ type: 'lost' }),
      Item.countDocuments({ type: 'found' }),
      Match.countDocuments({ status: { $ne: 'Rejected' } }),
      Verification.countDocuments({ status: { $in: ['pending', 'submitted'] } }),
      Recovery.countDocuments({ status: 'completed' }),
      Item.countDocuments({ 'suspiciousFlags.0': { $exists: true } }),
    ]);

    return res.json({
      stats: {
        totalUsers,
        totalLostItems,
        totalFoundItems,
        successfulMatches: totalMatches,
        pendingVerifications,
        recoveredItems,
        flaggedReports: flaggedItems,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAnalytics(_req, res, next) {
  try {
    const [
      totalLost,
      totalFound,
      totalRecovered,
      categoryAgg,
      completedRecoveries,
      lostTrendAgg,
      foundTrendAgg,
      recoveredTrendAgg,
    ] = await Promise.all([
      Item.countDocuments({ type: 'lost' }),
      Item.countDocuments({ type: 'found' }),
      Recovery.countDocuments({ status: 'completed' }),
      Item.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Recovery.find({ status: 'completed', completedAt: { $ne: null } }).select('createdAt completedAt'),
      Item.aggregate([
        { $match: { type: 'lost' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Item.aggregate([
        { $match: { type: 'found' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Recovery.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$completedAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const recoveryRate =
      totalLost > 0 ? Math.round((totalRecovered / totalLost) * 100) : 0;

    let avgRecoveryHours = 0;
    if (completedRecoveries.length > 0) {
      const totalHours = completedRecoveries.reduce((acc, rec) => {
        const diff = (new Date(rec.completedAt) - new Date(rec.createdAt)) / (1000 * 60 * 60);
        return acc + Math.max(0, diff);
      }, 0);
      avgRecoveryHours = Math.round((totalHours / completedRecoveries.length) * 10) / 10;
    }

    const monthSet = new Set([
      ...lostTrendAgg.map((m) => m._id),
      ...foundTrendAgg.map((m) => m._id),
      ...recoveredTrendAgg.map((m) => m._id),
    ]);
    const months = Array.from(monthSet).sort();
    const monthlyTrends = months.map((month) => ({
      month,
      lost: lostTrendAgg.find((x) => x._id === month)?.count || 0,
      found: foundTrendAgg.find((x) => x._id === month)?.count || 0,
      recovered: recoveredTrendAgg.find((x) => x._id === month)?.count || 0,
    }));

    return res.json({
      analytics: {
        lostVsFound: [
          { name: 'Lost Items', value: totalLost },
          { name: 'Found Items', value: totalFound },
          { name: 'Recovered', value: totalRecovered },
        ],
        recoveryRate,
        avgRecoveryHours,
        topCategories: categoryAgg.map((c) => ({ category: c._id, count: c.count })),
        monthlyTrends,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 }).limit(200);
    return res.json({ users: users.map((u) => u.toSafeJSON()) });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserAccess(req, res, next) {
  try {
    const { role, isSuspended } = req.body;
    const updates = {};
    if (role && ['user', 'admin'].includes(role)) updates.role = role;
    if (typeof isSuspended === 'boolean') updates.isSuspended = isSuspended;

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.json({ user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function listFlaggedItems(_req, res, next) {
  try {
    const items = await Item.find({ 'suspiciousFlags.0': { $exists: true } })
      .populate('reportedBy', 'name email')
      .sort({ updatedAt: -1 });
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
}

export async function listAgentLogs(_req, res, next) {
  try {
    const logs = await AgentLog.find()
      .populate('relatedItem', 'title type')
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ logs });
  } catch (err) {
    return next(err);
  }
}
