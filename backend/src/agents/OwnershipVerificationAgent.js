import { generateJsonCompletion } from '../services/aiService.js';
import { tokenCosineSimilarity } from '../services/similarityService.js';

/**
 * Agent 2: OwnershipVerificationAgent
 * Generates private identifying questions without leaking hidden details,
 * and evaluates claimant responses to verify rightful ownership.
 */
export class OwnershipVerificationAgent {
  static agentName = 'OwnershipVerificationAgent';

  static async generateChallenge({ lostItem, foundItem }) {
    const startedAt = Date.now();

    const systemPrompt = `You are the OwnershipVerificationAgent for The Lost & Found Detective.
Your job is to protect rightful owners and prevent false claims.
Generate 3 targeted ownership verification questions for the claimant based on the found item's privateDetails, distinguishingMarks, and attributes.
CRITICAL SECURITY RULE: NEVER reveal, quote, or hint at any secret values from privateDetails or hidden marks inside the question text.
Return strictly valid JSON:
{
  "questions": [
    {
      "id": "q1",
      "question": "Clear non-leading question asking the claimant to describe a private detail",
      "focusArea": "contents | markings | brand_model | serial_or_lockscreen | purchase_context",
      "evaluationCriteria": "Internal rubric describing what a truthful owner should mention"
    }
  ]
}`;

    const userPrompt = JSON.stringify({
      category: foundItem.category,
      foundTitle: foundItem.title,
      foundPublicDescription: foundItem.description,
      foundIdentifyingFeatures: foundItem.identifyingFeatures,
      foundPrivateDetails: foundItem.privateDetails,
      foundAiTags: foundItem.aiAnalysis?.tags || [],
      foundAiMarks: foundItem.aiAnalysis?.distinguishingMarks || [],
      foundAiBrand: foundItem.aiAnalysis?.brand || '',
      lostTitle: lostItem.title,
      lostDescription: lostItem.description,
    });

    const aiResp = await generateJsonCompletion(systemPrompt, userPrompt);

    let questions = [];
    let provider = aiResp.provider || 'none';

    if (aiResp.data && Array.isArray(aiResp.data.questions) && aiResp.data.questions.length > 0) {
      questions = aiResp.data.questions.slice(0, 4).map((q, idx) => ({
        id: q.id || `q${idx + 1}`,
        question: String(q.question),
        focusArea: String(q.focusArea || 'identifying_feature'),
        evaluationCriteria: String(q.evaluationCriteria || ''),
      }));
    } else {
      // Deterministic category-aware non-leaking fallback questions
      provider = 'rule_engine';
      questions = this.buildFallbackQuestions(foundItem);
    }

    return {
      questions,
      provider,
      durationMs: Date.now() - startedAt,
      summary: `Generated ${questions.length} private ownership verification questions (${provider}).`,
    };
  }

  static buildFallbackQuestions(foundItem) {
    const cat = (foundItem.category || '').toLowerCase();
    const sharedCriteria = [
      foundItem.privateDetails,
      foundItem.identifyingFeatures,
      foundItem.aiAnalysis?.brand,
      ...(foundItem.aiAnalysis?.distinguishingMarks || []),
    ]
      .filter(Boolean)
      .join(' | ');

    if (cat.includes('wallet')) {
      return [
        {
          id: 'q1',
          question: 'What specific cards, IDs, or unique items were inside the wallet when it was lost?',
          focusArea: 'contents',
          evaluationCriteria: sharedCriteria,
        },
        {
          id: 'q2',
          question: 'Describe any scratches, wear patterns, stickers, or custom markings on the exterior or interior.',
          focusArea: 'markings',
          evaluationCriteria: sharedCriteria,
        },
        {
          id: 'q3',
          question: 'What is the exact brand, material texture, or closure style of the wallet?',
          focusArea: 'brand_model',
          evaluationCriteria: sharedCriteria,
        },
      ];
    }

    if (cat.includes('electronic')) {
      return [
        {
          id: 'q1',
          question: 'Describe the lock screen wallpaper, case design, or any stickers/engravings on the device.',
          focusArea: 'serial_or_lockscreen',
          evaluationCriteria: sharedCriteria,
        },
        {
          id: 'q2',
          question: 'What is the exact model variant, storage/color finish, or last 4 characters of a serial/IMEI if known?',
          focusArea: 'brand_model',
          evaluationCriteria: sharedCriteria,
        },
        {
          id: 'q3',
          question: 'Are there any specific accessories, dents, or screen marks that uniquely identify this device?',
          focusArea: 'markings',
          evaluationCriteria: sharedCriteria,
        },
      ];
    }

    return [
      {
        id: 'q1',
        question: 'Describe a specific hidden detail, internal content, or unique feature that is not visible in a general listing.',
        focusArea: 'contents',
        evaluationCriteria: sharedCriteria,
      },
      {
        id: 'q2',
        question: 'Can you mention any exact markings, wear, engravings, or tags attached to the item?',
        focusArea: 'markings',
        evaluationCriteria: sharedCriteria,
      },
      {
        id: 'q3',
        question: 'What is the exact brand, model, or distinctive design trait of the item?',
        focusArea: 'brand_model',
        evaluationCriteria: sharedCriteria,
      },
    ];
  }

  static async evaluateResponses({ verification, lostItem, foundItem, answers }) {
    const startedAt = Date.now();

    const systemPrompt = `You are the OwnershipVerificationAgent evaluating a claimant's ownership proof.
Compare the claimant's answers against the found item's privateDetails, AI-detected marks, and hidden evaluationCriteria.
Be fair: owners may phrase things differently or recall most but not 100% of details.
Reject vague, generic, or contradictory answers.
Return strictly valid JSON:
{
  "score": 0 to 100 integer,
  "verdict": "verified | needs_review | failed",
  "matchedDetailsCount": integer,
  "reasoning": "2-sentence explanation of why the answers match or fail without exposing exact secret strings if failed"
}`;

    const userPrompt = JSON.stringify({
      foundItemGroundTruth: {
        title: foundItem.title,
        category: foundItem.category,
        description: foundItem.description,
        identifyingFeatures: foundItem.identifyingFeatures,
        privateDetails: foundItem.privateDetails,
        aiBrand: foundItem.aiAnalysis?.brand,
        aiColors: foundItem.aiAnalysis?.colors,
        aiMarks: foundItem.aiAnalysis?.distinguishingMarks,
        aiVisibleText: foundItem.aiAnalysis?.visibleText,
      },
      lostItemReport: {
        title: lostItem.title,
        description: lostItem.description,
        privateDetails: lostItem.privateDetails,
      },
      questionsAndAnswers: verification.questions.map((q) => {
        const ans = answers.find((a) => a.questionId === q.id);
        return {
          question: q.question,
          evaluationCriteria: q.evaluationCriteria,
          claimantAnswer: ans?.answer || '',
        };
      }),
    });

    const aiEval = await generateJsonCompletion(systemPrompt, userPrompt);

    let result;
    let provider = aiEval.provider || 'none';

    if (aiEval.data && typeof aiEval.data.score === 'number') {
      const score = Math.max(0, Math.min(100, Math.round(aiEval.data.score)));
      let verdict = aiEval.data.verdict;
      if (!['verified', 'needs_review', 'failed'].includes(verdict)) {
        verdict = score >= 65 ? 'verified' : score >= 45 ? 'needs_review' : 'failed';
      }
      result = {
        score,
        verdict,
        matchedDetailsCount: Number(aiEval.data.matchedDetailsCount) || 0,
        reasoning: String(aiEval.data.reasoning || 'Evaluated by OwnershipVerificationAgent.'),
      };
    } else {
      provider = 'semantic_fallback';
      const groundTruth = [
        foundItem.privateDetails,
        foundItem.identifyingFeatures,
        foundItem.aiAnalysis?.brand,
        foundItem.aiAnalysis?.visibleText,
        ...(foundItem.aiAnalysis?.colors || []),
        ...(foundItem.aiAnalysis?.distinguishingMarks || []),
        foundItem.description,
      ]
        .filter(Boolean)
        .join(' ');

      const combinedAnswers = answers.map((a) => a.answer).join(' ');
      const sim = tokenCosineSimilarity(groundTruth, combinedAnswers);
      const lengthBonus = combinedAnswers.trim().length > 40 ? 0.15 : 0;
      const score = Math.round(Math.min(100, (sim + lengthBonus) * 100));
      const verdict = score >= 55 ? 'verified' : score >= 35 ? 'needs_review' : 'failed';

      result = {
        score,
        verdict,
        matchedDetailsCount: score >= 55 ? 2 : score >= 35 ? 1 : 0,
        reasoning:
          verdict === 'verified'
            ? 'Claimant responses align with key private and identifying characteristics on record.'
            : verdict === 'needs_review'
              ? 'Partial alignment detected; flagged for finder or admin confirmation.'
              : 'Submitted answers lacked sufficient specific overlap with private identifying records.',
      };
    }

    return {
      ...result,
      provider,
      durationMs: Date.now() - startedAt,
      summary: `Verification evaluated: verdict=${result.verdict}, score=${result.score}/100 (${provider}).`,
    };
  }
}
