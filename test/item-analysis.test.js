'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  variance, correlation, classifyDifficulty, analyzeAssessment
} = require('../lib/item-analysis');

const items = [
  { id: 'q1', options: ['A', 'B', 'C'], correctOption: 0 },
  { id: 'q2', options: ['A', 'B', 'C'], correctOption: 1 },
  { id: 'q3', options: ['A', 'B', 'C'], correctOption: 2 }
];

const attempts = [
  { learnerId: 'l1', responses: { q1: 0, q2: 1, q3: 2 } },
  { learnerId: 'l2', responses: { q1: 0, q2: 1, q3: 2 } },
  { learnerId: 'l3', responses: { q1: 0, q2: 1, q3: 0 } },
  { learnerId: 'l4', responses: { q1: 0, q2: 0, q3: 1 } },
  { learnerId: 'l5', responses: { q1: 1, q2: 0, q3: 0 } },
  { learnerId: 'l6', responses: { q1: 2, q2: 1, q3: null } }
];

test('variance and correlation handle variable and constant samples', () => {
  assert.equal(variance([1, 2, 3]), 1);
  assert.equal(variance([1]), 0);
  assert.equal(correlation([1, 2, 3], [2, 4, 6]), 1);
  assert.equal(correlation([1, 1], [2, 3]), null);
  assert.equal(correlation([1], [1]), null);
});

test('difficulty classification uses documented thresholds', () => {
  assert.equal(classifyDifficulty(0.9), 'EASY');
  assert.equal(classifyDifficulty(0.5), 'MODERATE');
  assert.equal(classifyDifficulty(0.2), 'DIFFICULT');
});

test('calculates item difficulty, discrimination, and distractor counts', () => {
  const result = analyzeAssessment(items, attempts);
  const q1 = result.itemAnalysis.find(item => item.itemId === 'q1');
  assert.equal(q1.correctCount, 4);
  assert.equal(q1.difficultyIndex, 0.667);
  assert.equal(q1.difficulty, 'MODERATE');
  assert.equal(q1.discriminationIndex, 1);
  assert.deepEqual(q1.distractors.map(option => option.count), [4, 1, 1]);
});

test('reports unanswered attempts separately from incorrect responses', () => {
  const result = analyzeAssessment(items, attempts);
  const q3 = result.itemAnalysis.find(item => item.itemId === 'q3');
  assert.equal(q3.unansweredCount, 1);
  assert.equal(q3.answeredCount, 5);
  assert.equal(q3.correctCount, 2);
});

test('calculates class score statistics and internal consistency', () => {
  const result = analyzeAssessment(items, attempts);
  assert.equal(result.attemptCount, 6);
  assert.equal(result.itemCount, 3);
  assert.equal(result.maximumScore, 3);
  assert.equal(result.averageScore, 1.667);
  assert.equal(result.averagePercentage, 55.556);
  assert.notEqual(result.cronbachAlpha, null);
  assert.equal(result.itemAnalysis.length, 3);
});

test('uses weighted item points when computing assessment totals', () => {
  const result = analyzeAssessment([
    { id: 'short', options: ['yes', 'no'], correctOption: 0, points: 1 },
    { id: 'long', options: ['yes', 'no'], correctOption: 1, points: 4 }
  ], [
    { learnerId: 'l1', responses: { short: 0, long: 1 } },
    { learnerId: 'l2', responses: { short: 1, long: 0 } }
  ]);
  assert.equal(result.maximumScore, 5);
  assert.equal(result.averageScore, 2.5);
  assert.equal(result.averagePercentage, 50);
});

test('returns null statistical measures when no attempts are supplied', () => {
  const result = analyzeAssessment(items, []);
  assert.equal(result.attemptCount, 0);
  assert.equal(result.averageScore, null);
  assert.equal(result.cronbachAlpha, null);
  assert.equal(result.itemAnalysis[0].difficulty, 'NO_DATA');
});

test('rejects duplicate item identifiers and invalid answer indexes', () => {
  assert.throws(() => analyzeAssessment([items[0], items[0]], []), /unique/);
  assert.throws(() => analyzeAssessment(items, [
    { learnerId: 'l1', responses: { q1: 8 } }
  ]), /option range/);
});

test('rejects unknown response items and duplicate attempt identifiers', () => {
  assert.throws(() => analyzeAssessment(items, [
    { learnerId: 'l1', responses: { missing: 0 } }
  ]), /unknown item/);
  assert.throws(() => analyzeAssessment(items, [
    { learnerId: 'l1', responses: {} },
    { learnerId: 'l1', responses: {} }
  ]), /attempt identifiers/);
});

test('rejects invalid items, point values, and precision', () => {
  assert.throws(() => analyzeAssessment([{ id: 'bad', options: ['only'], correctOption: 0 }], []), /at least two/);
  assert.throws(() => analyzeAssessment([{ id: 'bad', options: ['a', 'b'], correctOption: 4 }], []), /correctOption/);
  assert.throws(() => analyzeAssessment(items, [], { precision: 9 }), /precision/);
  assert.throws(() => analyzeAssessment([{ id: 'bad', options: ['a', 'b'], correctOption: 0, points: 0 }], []), /positive finite/);
});

test('item analysis does not mutate caller-owned inputs', () => {
  const source = structuredClone(attempts);
  analyzeAssessment(items, source);
  assert.deepEqual(source, attempts);
});
