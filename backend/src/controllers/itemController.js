import path from 'path';
import fs from 'fs/promises';
import { Item } from '../models/Item.js';
import { analyzeItemImage, generateEmbedding } from '../services/aiService.js';
import { buildItemEmbeddingText } from '../services/similarityService.js';
import { AgentOrchestrator } from '../agents/AgentOrchestrator.js';
import { sanitizeItem } from '../utils/sanitize.js';
import { getAiConfigStatus } from '../config/env.js';

export async function createItem(req, res, next) {
  try {
    const {
      type,
      title,
      category,
      description,
      identifyingFeatures = '',
      privateDetails = '',
      secureStorageNote = '',
      dateTime,
      address,
      city = '',
      area = '',
      lat,
      lng,
    } = req.body;

    if (!['lost', 'found'].includes(type)) {
      return res.status(400).json({ message: 'Report type must be "lost" or "found".' });
    }
    if (!title || !category || !description || !dateTime || !address) {
      return res.status(400).json({
        message: 'Title, category, description, date/time, and location address are required.',
      });
    }

    let imageUrl = '';
    let imageMimeType = '';
    let aiAnalysis = {
      analyzed: false,
      provider: 'none',
      detectedCategory: category,
      colors: [],
      brand: '',
      shape: '',
      condition: '',
      visibleText: '',
      distinguishingMarks: [],
      tags: [],
      visualSummary: '',
      confidenceNote: req.file ? '' : 'No image uploaded for visual inspection.',
      errorMessage: '',
    };

    if (req.file) {
      imageMimeType = req.file.mimetype;
      aiAnalysis = await analyzeItemImage(req.file.path, req.file.mimetype, {
        title,
        category,
        type,
      });
      if (process.env.VERCEL) {
        const buf = await fs.readFile(req.file.path);
        imageUrl = `data:${req.file.mimetype};base64,${buf.toString('base64')}`;
      } else {
        imageUrl = `/uploads/${path.basename(req.file.path)}`;
      }
    }

    const parsedLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== '' ? Number(lng) : null;

    const itemPayload = {
      type,
      title: String(title).trim(),
      category: String(category).trim(),
      description: String(description).trim(),
      identifyingFeatures: String(identifyingFeatures).trim(),
      privateDetails: String(privateDetails).trim(),
      secureStorageNote: type === 'found' ? String(secureStorageNote).trim() : '',
      imageUrl,
      imageMimeType,
      aiAnalysis,
      dateTime: new Date(dateTime),
      location: {
        address: String(address).trim(),
        city: String(city).trim(),
        area: String(area).trim(),
        lat: Number.isFinite(parsedLat) ? parsedLat : null,
        lng: Number.isFinite(parsedLng) ? parsedLng : null,
      },
      reportedBy: req.user._id,
    };

    const embeddingText = buildItemEmbeddingText(itemPayload);
    const embRes = await generateEmbedding(embeddingText);
    itemPayload.embedding = embRes.vector;

    const item = await Item.create(itemPayload);

    // Trigger Multi-Agent Pipeline: MatchingAgent -> NotificationAgent
    const orchestration = await AgentOrchestrator.runMatchingPipeline({
      itemId: item._id,
      triggerType: 'item_reported',
    });

    const refreshed = await Item.findById(item._id).populate('reportedBy', 'name email');

    return res.status(201).json({
      item: sanitizeItem(refreshed, req.user),
      aiStatus: getAiConfigStatus(),
      orchestration: {
        workflowId: orchestration.workflowId,
        matchesFound: orchestration.matches.length,
        candidatesScanned: orchestration.candidatesScanned,
        notifiedCount: orchestration.notifiedCount,
        agentSteps: orchestration.agentLog.steps,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listItems(req, res, next) {
  try {
    const { type, category, status, search, city, page = 1, limit = 24 } = req.query;
    const filter = {};

    if (type && ['lost', 'found'].includes(type)) filter.type = type;
    if (category && category !== 'All') filter.category = category;
    if (status && status !== 'All') filter.status = status;
    if (city) filter['location.city'] = new RegExp(String(city).trim(), 'i');
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim(), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { identifyingFeatures: regex },
        { 'location.address': regex },
        { 'location.area': regex },
        { 'aiAnalysis.tags': regex },
        { 'aiAnalysis.brand': regex },
      ];
    }

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const perPage = Math.min(50, Math.max(1, Number(limit)));

    const [items, total] = await Promise.all([
      Item.find(filter)
        .populate('reportedBy', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(perPage),
      Item.countDocuments(filter),
    ]);

    return res.json({
      items: items.map((doc) => sanitizeItem(doc, req.user)),
      pagination: {
        total,
        page: Number(page),
        limit: perPage,
        pages: Math.ceil(total / perPage),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyItems(req, res, next) {
  try {
    const items = await Item.find({ reportedBy: req.user._id }).sort({ createdAt: -1 });
    return res.json({ items: items.map((doc) => sanitizeItem(doc, req.user)) });
  } catch (err) {
    return next(err);
  }
}

export async function getItemById(req, res, next) {
  try {
    const item = await Item.findById(req.params.id).populate('reportedBy', 'name');
    if (!item) {
      return res.status(404).json({ message: 'Item report not found.' });
    }
    return res.json({ item: sanitizeItem(item, req.user) });
  } catch (err) {
    return next(err);
  }
}

export async function updateItem(req, res, next) {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item report not found.' });
    }
    if (String(item.reportedBy) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to edit this item report.' });
    }

    const editable = ['title', 'category', 'description', 'identifyingFeatures', 'privateDetails', 'status'];
    for (const field of editable) {
      if (req.body[field] !== undefined) {
        item[field] = req.body[field];
      }
    }
    await item.save();
    return res.json({ item: sanitizeItem(item, req.user) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteItem(req, res, next) {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item report not found.' });
    }
    if (String(item.reportedBy) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this item report.' });
    }
    await item.deleteOne();
    return res.json({ message: 'Item report deleted.' });
  } catch (err) {
    return next(err);
  }
}

export async function flagItem(req, res, next) {
  try {
    const { reason } = req.body;
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ message: 'Please provide a reason for flagging this report.' });
    }
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item report not found.' });
    }
    item.suspiciousFlags.push({
      flaggedBy: req.user._id,
      reason: String(reason).trim(),
    });
    await item.save();
    return res.json({ message: 'Report flagged for administrator review.' });
  } catch (err) {
    return next(err);
  }
}
