import fs from 'fs/promises';
import { env, getAiConfigStatus } from '../config/env.js';

function safeParseJson(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callGeminiGenerate({ parts, systemInstruction, expectJson = true }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiVisionModel}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.2,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    },
  };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return expectJson ? safeParseJson(text) : text;
}

async function callOpenAIChat({ messages, expectJson = true }) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: env.openaiModel,
      temperature: 0.2,
      ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return expectJson ? safeParseJson(text) : text;
}

/**
 * Analyze an uploaded item image using Vision AI (Gemini Vision or OpenAI Vision).
 */
export async function analyzeItemImage(filePath, mimeType = 'image/jpeg', context = {}) {
  const status = getAiConfigStatus();
  if (!status.configured) {
    return {
      analyzed: false,
      provider: 'none',
      detectedCategory: context.category || '',
      colors: [],
      brand: '',
      shape: '',
      condition: '',
      visibleText: '',
      distinguishingMarks: [],
      tags: [],
      visualSummary: '',
      confidenceNote: 'Skipped live AI vision because no AI API key is configured.',
      errorMessage: status.message,
    };
  }

  try {
    const fileBuffer = await fs.readFile(filePath);
    const base64Data = fileBuffer.toString('base64');

    const prompt = `You are a forensic Lost & Found Vision AI Detective. Inspect this uploaded item image carefully.
User-provided context (for reference only, trust what you see visually):
- Title: ${context.title || 'Unknown'}
- Category: ${context.category || 'Unknown'}
- Report Type: ${context.type || 'unknown'}

Return strictly valid JSON with these exact keys:
{
  "detectedCategory": "one of: Electronics, Wallets & Cards, Keys, Bags & Luggage, Jewelry & Watches, Documents & IDs, Clothing & Accessories, Eyewear, Pets, Other",
  "colors": ["primary color", "secondary color"],
  "brand": "brand or manufacturer if visible, otherwise empty string",
  "shape": "short description of form factor/shape",
  "condition": "new, good, worn, scratched, damaged, etc.",
  "visibleText": "any non-sensitive visible text, logos, or markings",
  "distinguishingMarks": ["unique scratch, sticker, pattern, keychain, engraving, etc."],
  "tags": ["5 to 10 concise descriptive search tags"],
  "visualSummary": "2-sentence objective visual description of the object for matching",
  "confidenceNote": "brief note on image clarity and confidence"
}`;

    let parsed = null;
    let usedProvider = status.provider;

    if (env.geminiApiKey) {
      try {
        parsed = await callGeminiGenerate({
          parts: [
            { text: prompt },
            { inlineData: { mimeType: mimeType || 'image/jpeg', data: base64Data } },
          ],
          expectJson: true,
        });
        usedProvider = 'gemini';
      } catch (geminiErr) {
        if (!env.openaiApiKey) throw geminiErr;
        console.warn('Gemini vision failed, falling back to OpenAI:', geminiErr.message);
      }
    }

    if (!parsed && env.openaiApiKey) {
      parsed = await callOpenAIChat({
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType || 'image/jpeg'};base64,${base64Data}` },
              },
            ],
          },
        ],
        expectJson: true,
      });
      usedProvider = 'openai';
    }

    if (!parsed) {
      throw new Error('Vision model returned an unparseable response.');
    }

    return {
      analyzed: true,
      provider: usedProvider,
      detectedCategory: parsed.detectedCategory || context.category || 'Other',
      colors: Array.isArray(parsed.colors) ? parsed.colors.map(String) : [],
      brand: String(parsed.brand || ''),
      shape: String(parsed.shape || ''),
      condition: String(parsed.condition || ''),
      visibleText: String(parsed.visibleText || ''),
      distinguishingMarks: Array.isArray(parsed.distinguishingMarks)
        ? parsed.distinguishingMarks.map(String)
        : [],
      tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : [],
      visualSummary: String(parsed.visualSummary || ''),
      confidenceNote: String(parsed.confidenceNote || ''),
      errorMessage: '',
    };
  } catch (err) {
    return {
      analyzed: false,
      provider: status.provider,
      detectedCategory: context.category || '',
      colors: [],
      brand: '',
      shape: '',
      condition: '',
      visibleText: '',
      distinguishingMarks: [],
      tags: [],
      visualSummary: '',
      confidenceNote: 'Vision AI call failed.',
      errorMessage: err.message,
    };
  }
}

/**
 * Generate a dense vector embedding for semantic item matching.
 */
export async function generateEmbedding(text) {
  const status = getAiConfigStatus();
  if (!status.configured || !text?.trim()) {
    return { vector: [], provider: 'none' };
  }

  if (env.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiEmbeddingModel}:embedContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: `models/${env.geminiEmbeddingModel}`,
          content: { parts: [{ text: text.slice(0, 6000) }] },
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini embedding error (${res.status}): ${errText.slice(0, 200)}`);
      }
      const data = await res.json();
      return { vector: data?.embedding?.values || [], provider: 'gemini' };
    } catch (err) {
      console.warn('Gemini embedding warning:', err.message);
    }
  }

  if (env.openaiApiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: env.openaiEmbeddingModel,
          input: text.slice(0, 6000),
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`OpenAI embedding error (${res.status}): ${errText.slice(0, 200)}`);
      }
      const data = await res.json();
      return { vector: data?.data?.[0]?.embedding || [], provider: 'openai' };
    } catch (err) {
      console.warn('OpenAI embedding warning:', err.message);
    }
  }

  return { vector: [], provider: 'none' };
}

/**
 * Run structured JSON reasoning via the configured LLM provider.
 */
export async function generateJsonCompletion(systemInstruction, userPrompt) {
  const status = getAiConfigStatus();
  if (!status.configured) {
    return { data: null, provider: 'none', error: status.message };
  }

  if (env.geminiApiKey) {
    try {
      const data = await callGeminiGenerate({
        systemInstruction,
        parts: [{ text: userPrompt }],
        expectJson: true,
      });
      if (data) return { data, provider: 'gemini', error: null };
    } catch (err) {
      if (!env.openaiApiKey) {
        return { data: null, provider: 'gemini', error: err.message };
      }
      console.warn('Gemini completion failed, falling back to OpenAI:', err.message);
    }
  }

  if (env.openaiApiKey) {
    try {
      const data = await callOpenAIChat({
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
        expectJson: true,
      });
      return { data, provider: 'openai', error: data ? null : 'Empty JSON from OpenAI' };
    } catch (err) {
      return { data: null, provider: 'openai', error: err.message };
    }
  }

  return { data: null, provider: 'none', error: 'No provider available' };
}
