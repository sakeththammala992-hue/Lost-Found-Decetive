import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cosineSimilarity,
  tokenCosineSimilarity,
  computeMatchScore,
} from '../src/services/similarityService.js';
import { sanitizeItem } from '../src/utils/sanitize.js';

test('cosineSimilarity computes accurate normalized similarity', () => {
  assert.equal(cosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  const partial = cosineSimilarity([1, 1], [1, 0]);
  assert.ok(partial > 0.7 && partial < 0.72);
});

test('tokenCosineSimilarity ranks related descriptions higher than unrelated ones', () => {
  const simSame = tokenCosineSimilarity(
    'Black leather Fossil wallet with silver zipper',
    'Found black leather wallet brand Fossil silver zip'
  );
  const simDiff = tokenCosineSimilarity(
    'Black leather Fossil wallet with silver zipper',
    'Red mountain bicycle with scratched pedal'
  );
  assert.ok(simSame > 0.5);
  assert.ok(simDiff < 0.15);
});

test('computeMatchScore produces high confidence for matching lost/found items', () => {
  const lostItem = {
    title: 'Black Leather Fossil Wallet',
    category: 'Wallets & Cards',
    description: 'Slim black leather bifold wallet lost near central subway station',
    identifyingFeatures: 'Silver emblem, slight scratch on corner',
    dateTime: '2026-12-01T10:00:00Z',
    location: { address: 'Central Subway Station', city: 'Metro City', area: 'Downtown' },
    aiAnalysis: {
      analyzed: true,
      detectedCategory: 'Wallets & Cards',
      colors: ['Black', 'Silver'],
      brand: 'Fossil',
      tags: ['wallet', 'leather', 'bifold', 'black'],
      distinguishingMarks: ['corner scratch'],
      visualSummary: 'Black leather bifold wallet with metallic Fossil logo',
    },
    embedding: [0.8, 0.2, 0.5, 0.1],
  };

  const foundItem = {
    title: 'Found Black Fossil Wallet',
    category: 'Wallets & Cards',
    description: 'Black bifold leather wallet found on bench at Central Subway Station',
    identifyingFeatures: 'Fossil metal logo, worn corner',
    dateTime: '2026-12-01T12:30:00Z',
    location: { address: 'Central Subway Station Platform B', city: 'Metro City', area: 'Downtown' },
    aiAnalysis: {
      analyzed: true,
      detectedCategory: 'Wallets & Cards',
      colors: ['Black'],
      brand: 'Fossil',
      tags: ['wallet', 'leather', 'black'],
      distinguishingMarks: ['worn corner'],
      visualSummary: 'Black leather bifold wallet with silver Fossil branding',
    },
    embedding: [0.79, 0.22, 0.49, 0.12],
  };

  const score = computeMatchScore(lostItem, foundItem);
  assert.ok(score.confidenceScore >= 75, `Expected >= 75, got ${score.confidenceScore}`);
  assert.equal(score.scoreBreakdown.categoryScore, 100);
});

test('sanitizeItem strips privateDetails and secureStorageNote for non-owners', () => {
  const item = {
    _id: 'item1',
    title: 'Black Wallet',
    privateDetails: 'Has a MetroCard #9981 and photo of a golden retriever inside',
    secureStorageNote: 'Locker 4B, Security Office',
    reportedBy: { _id: 'finder123', name: 'Alice' },
    embedding: [0.1, 0.2],
  };

  const publicView = sanitizeItem(item, { _id: 'stranger999', role: 'user' });
  assert.equal(publicView.privateDetails, undefined);
  assert.equal(publicView.secureStorageNote, undefined);
  assert.equal(publicView.embedding, undefined);
  assert.equal(publicView.privateDetailsRedacted, true);

  const ownerView = sanitizeItem(item, { _id: 'finder123', role: 'user' });
  assert.equal(ownerView.privateDetails, item.privateDetails);
  assert.equal(ownerView.secureStorageNote, item.secureStorageNote);
});
