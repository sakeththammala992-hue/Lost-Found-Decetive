const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
  'is', 'was', 'are', 'were', 'it', 'its', 'this', 'that', 'my', 'i', 'lost', 'found', 'item',
  'near', 'around', 'very', 'some', 'has', 'have', 'had',
]);

export function tokenize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export function cosineSimilarity(vecA = [], vecB = []) {
  if (!vecA.length || !vecB.length || vecA.length !== vecB.length) return null;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB))));
}

export function tokenCosineSimilarity(textA = '', textB = '') {
  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  if (!tokensA.length || !tokensB.length) return 0;

  const freqA = new Map();
  const freqB = new Map();
  tokensA.forEach((t) => freqA.set(t, (freqA.get(t) || 0) + 1));
  tokensB.forEach((t) => freqB.set(t, (freqB.get(t) || 0) + 1));

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [term, countA] of freqA.entries()) {
    normA += countA * countA;
    if (freqB.has(term)) {
      dot += countA * freqB.get(term);
    }
  }
  for (const countB of freqB.values()) {
    normB += countB * countB;
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function jaccardSimilarity(arrA = [], arrB = []) {
  const setA = new Set(arrA.map((s) => String(s).toLowerCase().trim()).filter(Boolean));
  const setB = new Set(arrB.map((s) => String(s).toLowerCase().trim()).filter(Boolean));
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const val of setA) {
    if (setB.has(val)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeLocationScore(locA = {}, locB = {}) {
  if (
    typeof locA.lat === 'number' &&
    typeof locA.lng === 'number' &&
    typeof locB.lat === 'number' &&
    typeof locB.lng === 'number'
  ) {
    const km = haversineKm(locA.lat, locA.lng, locB.lat, locB.lng);
    if (km <= 0.5) return 100;
    if (km <= 2) return 88;
    if (km <= 5) return 75;
    if (km <= 15) return 55;
    if (km <= 40) return 35;
    return 15;
  }

  const textA = [locA.address, locA.area, locA.city].filter(Boolean).join(' ');
  const textB = [locB.address, locB.area, locB.city].filter(Boolean).join(' ');
  const sim = tokenCosineSimilarity(textA, textB);
  const cityMatch =
    locA.city &&
    locB.city &&
    locA.city.trim().toLowerCase() === locB.city.trim().toLowerCase();

  return Math.round(Math.min(100, sim * 85 + (cityMatch ? 20 : 0)));
}

export function computeTimeScore(lostDate, foundDate) {
  if (!lostDate || !foundDate) return 50;
  const lostMs = new Date(lostDate).getTime();
  const foundMs = new Date(foundDate).getTime();
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) return 50;

  // Usually found time is after lost time; allow small reporting clock skew (-6 hours)
  const diffHours = (foundMs - lostMs) / (1000 * 60 * 60);
  if (diffHours < -48) return 15;
  if (diffHours < -6) return 40;
  const absHours = Math.abs(diffHours);
  if (absHours <= 6) return 100;
  if (absHours <= 24) return 90;
  if (absHours <= 72) return 78;
  if (absHours <= 168) return 62;
  if (absHours <= 720) return 45;
  return 25;
}

export function buildItemEmbeddingText(item) {
  const ai = item.aiAnalysis || {};
  return [
    item.title,
    item.category,
    item.description,
    item.identifyingFeatures,
    ai.detectedCategory,
    ai.brand,
    ai.shape,
    ai.visualSummary,
    ...(ai.colors || []),
    ...(ai.distinguishingMarks || []),
    ...(ai.tags || []),
    item.location?.address,
    item.location?.area,
    item.location?.city,
  ]
    .filter(Boolean)
    .join(' | ');
}

/**
 * Multi-factor matching calculation comparing Lost vs Found items.
 */
export function computeMatchScore(lostItem, foundItem) {
  // 1. Category alignment (0-100)
  const lostCat = (lostItem.category || '').toLowerCase();
  const foundCat = (foundItem.category || '').toLowerCase();
  const lostAiCat = (lostItem.aiAnalysis?.detectedCategory || '').toLowerCase();
  const foundAiCat = (foundItem.aiAnalysis?.detectedCategory || '').toLowerCase();

  let categoryScore = 0;
  if (lostCat && foundCat && lostCat === foundCat) {
    categoryScore = 100;
  } else if (
    (lostAiCat && foundCat && lostAiCat === foundCat) ||
    (foundAiCat && lostCat && foundAiCat === lostCat)
  ) {
    categoryScore = 80;
  } else if (lostCat === 'other' || foundCat === 'other') {
    categoryScore = 40;
  }

  // 2. Semantic text + embedding similarity (0-100)
  const lostText = `${lostItem.title} ${lostItem.description} ${lostItem.identifyingFeatures || ''}`;
  const foundText = `${foundItem.title} ${foundItem.description} ${foundItem.identifyingFeatures || ''}`;
  const lexicalSim = tokenCosineSimilarity(lostText, foundText);
  const embSim = cosineSimilarity(lostItem.embedding || [], foundItem.embedding || []);
  const semanticScore = Math.round(
    (embSim !== null ? embSim * 0.65 + lexicalSim * 0.35 : lexicalSim) * 100
  );

  // 3. Visual similarity (0-100)
  const lostAi = lostItem.aiAnalysis || {};
  const foundAi = foundItem.aiAnalysis || {};
  let visualScore = 0;
  if (lostAi.analyzed && foundAi.analyzed) {
    const summarySim = tokenCosineSimilarity(lostAi.visualSummary || '', foundAi.visualSummary || '');
    const tagSim = jaccardSimilarity(lostAi.tags || [], foundAi.tags || []);
    const markSim = jaccardSimilarity(
      lostAi.distinguishingMarks || [],
      foundAi.distinguishingMarks || []
    );
    visualScore = Math.round((summarySim * 0.5 + tagSim * 0.35 + markSim * 0.15) * 100);
  } else {
    // Compare available tags/visual summaries against text if one or both lack AI vision analysis
    const lostVisualCorpus = [
      lostAi.visualSummary,
      ...(lostAi.tags || []),
      lostItem.title,
      lostItem.description,
    ]
      .filter(Boolean)
      .join(' ');
    const foundVisualCorpus = [
      foundAi.visualSummary,
      ...(foundAi.tags || []),
      foundItem.title,
      foundItem.description,
    ]
      .filter(Boolean)
      .join(' ');
    visualScore = Math.round(tokenCosineSimilarity(lostVisualCorpus, foundVisualCorpus) * 100);
  }

  // 4. Color, brand & distinguishing features (0-100)
  const lostFeatures = [
    ...(lostAi.colors || []),
    lostAi.brand,
    ...tokenize(lostItem.identifyingFeatures || ''),
  ].filter(Boolean);
  const foundFeatures = [
    ...(foundAi.colors || []),
    foundAi.brand,
    ...tokenize(foundItem.identifyingFeatures || ''),
  ].filter(Boolean);
  const colorOverlap = jaccardSimilarity(lostAi.colors || [], foundAi.colors || []);
  const brandMatch =
    lostAi.brand &&
    foundAi.brand &&
    lostAi.brand.toLowerCase() === foundAi.brand.toLowerCase()
      ? 1
      : 0;
  const featureOverlap = jaccardSimilarity(lostFeatures, foundFeatures);
  const featureColorScore = Math.round(
    Math.min(100, (colorOverlap * 0.4 + featureOverlap * 0.4 + brandMatch * 0.2) * 100)
  );

  // 5. Location & Time
  const locationScore = computeLocationScore(lostItem.location, foundItem.location);
  const timeScore = computeTimeScore(lostItem.dateTime, foundItem.dateTime);

  // Weighted composite score
  const weighted =
    categoryScore * 0.22 +
    semanticScore * 0.28 +
    visualScore * 0.2 +
    featureColorScore * 0.12 +
    locationScore * 0.1 +
    timeScore * 0.08;

  const confidenceScore = Math.round(Math.max(0, Math.min(100, weighted)));

  const reasons = [];
  if (categoryScore >= 80) reasons.push(`Category match (${lostItem.category})`);
  if (semanticScore >= 55) reasons.push(`Strong description similarity (${semanticScore}%)`);
  if (visualScore >= 50) reasons.push(`Visual traits aligned (${visualScore}%)`);
  if (featureColorScore >= 40) reasons.push(`Matching color/brand/feature cues`);
  if (locationScore >= 60) reasons.push(`Close geographic proximity (${locationScore}%)`);
  if (timeScore >= 75) reasons.push(`Consistent timeline (${timeScore}%)`);

  return {
    confidenceScore,
    scoreBreakdown: {
      visualScore,
      semanticScore,
      categoryScore,
      featureColorScore,
      locationScore,
      timeScore,
    },
    matchRationale:
      reasons.length > 0
        ? reasons.join(' • ')
        : 'Partial multi-factor overlap across attributes and metadata.',
  };
}
