import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { computeMatchScore } from '../services/similarityService.js';
import { generateJsonCompletion } from '../services/aiService.js';

const MATCH_THRESHOLD = 40;
const HIGH_CONFIDENCE_THRESHOLD = 75;

/**
 * Agent 1: MatchingAgent
 * Compares lost and found reports across visual traits, embeddings, descriptions,
 * categories, colors, location, and time, then persists ranked Match records.
 */
export class MatchingAgent {
  static agentName = 'MatchingAgent';

  static async runForItem(sourceItemId, workflowId) {
    const startedAt = Date.now();
    const sourceItem = await Item.findById(sourceItemId).select('+embedding');
    if (!sourceItem) {
      throw new Error('Source item not found for MatchingAgent');
    }

    const oppositeType = sourceItem.type === 'lost' ? 'found' : 'lost';
    const candidates = await Item.find({
      type: oppositeType,
      status: { $in: ['open', 'matched', 'verification_pending'] },
      reportedBy: { $ne: sourceItem.reportedBy },
    })
      .select('+embedding')
      .limit(100);

    const createdOrUpdatedMatches = [];

    for (const candidate of candidates) {
      const lostItem = sourceItem.type === 'lost' ? sourceItem : candidate;
      const foundItem = sourceItem.type === 'found' ? sourceItem : candidate;

      const result = computeMatchScore(lostItem, foundItem);
      if (result.confidenceScore < MATCH_THRESHOLD) {
        continue;
      }

      let refinedRationale = result.matchRationale;
      // Enrich top matches with LLM reasoning when configured
      if (result.confidenceScore >= 65) {
        const aiCheck = await generateJsonCompletion(
          'You are the MatchingAgent for The Lost & Found Detective. Summarize why a lost and found item pair might match in one concise sentence without revealing privateDetails.',
          JSON.stringify({
            score: result.confidenceScore,
            breakdown: result.scoreBreakdown,
            lost: {
              title: lostItem.title,
              category: lostItem.category,
              description: lostItem.description,
              aiSummary: lostItem.aiAnalysis?.visualSummary,
              location: lostItem.location?.address,
            },
            found: {
              title: foundItem.title,
              category: foundItem.category,
              description: foundItem.description,
              aiSummary: foundItem.aiAnalysis?.visualSummary,
              location: foundItem.location?.address,
            },
          })
        );
        if (aiCheck.data?.rationale) {
          refinedRationale = aiCheck.data.rationale;
        }
      }

      const existing = await Match.findOne({
        lostItem: lostItem._id,
        foundItem: foundItem._id,
      });

      const nextStatus =
        result.confidenceScore >= HIGH_CONFIDENCE_THRESHOLD
          ? 'High Confidence Match'
          : 'Potential Match';

      if (existing) {
        // Do not downgrade matches already in verification/confirmed/recovered states
        if (['Potential Match', 'High Confidence Match'].includes(existing.status)) {
          existing.confidenceScore = result.confidenceScore;
          existing.scoreBreakdown = result.scoreBreakdown;
          existing.matchRationale = refinedRationale;
          existing.status = nextStatus;
          existing.agentWorkflowId = workflowId;
          await existing.save();
        }
        createdOrUpdatedMatches.push(existing);
      } else {
        const matchDoc = await Match.create({
          lostItem: lostItem._id,
          foundItem: foundItem._id,
          lostUser: lostItem.reportedBy,
          foundUser: foundItem.reportedBy,
          confidenceScore: result.confidenceScore,
          scoreBreakdown: result.scoreBreakdown,
          matchRationale: refinedRationale,
          status: nextStatus,
          agentWorkflowId: workflowId,
        });
        createdOrUpdatedMatches.push(matchDoc);
      }
    }

    if (createdOrUpdatedMatches.length > 0 && sourceItem.status === 'open') {
      sourceItem.status = 'matched';
      await sourceItem.save();
    }

    createdOrUpdatedMatches.sort((a, b) => b.confidenceScore - a.confidenceScore);

    return {
      matches: createdOrUpdatedMatches,
      candidatesScanned: candidates.length,
      durationMs: Date.now() - startedAt,
      summary: `Scanned ${candidates.length} ${oppositeType} items; identified ${createdOrUpdatedMatches.length} potential/high-confidence match(es).`,
    };
  }
}
