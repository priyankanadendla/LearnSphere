'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const portfolioApi = require('../lib/learning-evidence-portfolio');

const criteria = [
  { id: 'analysis', label: 'Analyze information', weight: 2 },
  { id: 'communication', label: 'Communicate findings' },
  { id: 'reflection', label: 'Reflect on learning', required: false }
];

function makePortfolio() {
  return portfolioApi.createPortfolio({
    learnerId: 'learner-1',
    programId: 'program-1',
    criteria,
    evidence: [{
      id: 'evidence-1',
      title: 'Data analysis project',
      type: 'PROJECT',
      criteriaIds: ['analysis', 'communication'],
      fileName: 'analysis.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1200,
      checksum: 'a'.repeat(64)
    }]
  }, 'learner-1', '2026-12-12T10:00:00Z');
}

test('creates a portfolio with validated criteria and submitted evidence', () => {
  const portfolio = makePortfolio();
  assert.equal(portfolio.evidence[0].state, 'SUBMITTED');
  assert.equal(portfolio.evidence[0].history[0].action, 'EVIDENCE_SUBMITTED');
  assert.equal(portfolio.criteria.length, 3);
});

test('rejects duplicate criteria, duplicate evidence ids, and repeated checksums', () => {
  assert.throws(() => portfolioApi.normalizeCriteria([
    { id: 'same', label: 'A' }, { id: 'same', label: 'B' }
  ]), /unique/);
  const duplicateId = makePortfolio().evidence[0];
  assert.throws(() => portfolioApi.createPortfolio({
    learnerId: 'l', programId: 'p', criteria,
    evidence: [duplicateId, duplicateId]
  }, 'l', '2026-12-12'), /identifiers/);
});

test('validates evidence type, criteria references, file metadata, and digest', () => {
  const base = makePortfolio().evidence[0];
  assert.throws(() => portfolioApi.createPortfolio({
    learnerId: 'l', programId: 'p', criteria,
    evidence: [{ ...base, type: 'UNKNOWN' }]
  }, 'l', '2026-12-12'), /unsupported/);
  assert.throws(() => portfolioApi.createPortfolio({
    learnerId: 'l', programId: 'p', criteria,
    evidence: [{ ...base, criteriaIds: ['missing'] }]
  }, 'l', '2026-12-12'), /unknown criterion/);
  assert.throws(() => portfolioApi.createPortfolio({
    learnerId: 'l', programId: 'p', criteria,
    evidence: [{ ...base, sizeBytes: -1 }]
  }, 'l', '2026-12-12'), /sizeBytes/);
  assert.throws(() => portfolioApi.createPortfolio({
    learnerId: 'l', programId: 'p', criteria,
    evidence: [{ ...base, checksum: 'not-a-digest' }]
  }, 'l', '2026-12-12'), /hexadecimal/);
});

test('reviews evidence and requires comments for negative decisions', () => {
  const original = makePortfolio();
  assert.throws(() => portfolioApi.reviewEvidence(original, 'evidence-1',
    'REJECTED', 'reviewer-1', '2026-12-13'), /comment/);
  const reviewed = portfolioApi.reviewEvidence(original, 'evidence-1',
    'VERIFIED', 'reviewer-1', '2026-12-13T10:00:00Z');
  assert.equal(reviewed.evidence[0].state, 'VERIFIED');
  assert.equal(reviewed.evidence[0].review.reviewerId, 'reviewer-1');
  assert.equal(original.evidence[0].state, 'SUBMITTED');
});

test('records revision requests and allows a later re-review', () => {
  let portfolio = portfolioApi.reviewEvidence(makePortfolio(), 'evidence-1',
    'REVISION_REQUIRED', 'reviewer-1', '2026-12-13', 'Please include a conclusion.');
  assert.equal(portfolio.evidence[0].state, 'REVISION_REQUIRED');
  portfolio = portfolioApi.reviewEvidence(portfolio, 'evidence-1',
    'VERIFIED', 'reviewer-1', '2026-12-14');
  assert.equal(portfolio.evidence[0].state, 'VERIFIED');
  assert.equal(portfolio.evidence[0].history.length, 3);
});

test('does not allow a second review of already verified evidence', () => {
  const reviewed = portfolioApi.reviewEvidence(makePortfolio(), 'evidence-1',
    'VERIFIED', 'reviewer-1', '2026-12-13');
  assert.throws(() => portfolioApi.reviewEvidence(reviewed, 'evidence-1',
    'REJECTED', 'reviewer-2', '2026-12-14', 'No'), /only submitted/);
});

test('adds evidence immutably and blocks duplicate checksums', () => {
  const original = makePortfolio();
  const added = portfolioApi.addEvidence(original, {
    id: 'evidence-2',
    title: 'Reflection',
    type: 'REFLECTION',
    criteriaIds: ['reflection'],
    fileName: 'reflection.txt',
    mimeType: 'text/plain',
    sizeBytes: 100
  }, 'learner-1', '2026-12-13');
  assert.equal(original.evidence.length, 1);
  assert.equal(added.evidence.length, 2);
  assert.throws(() => portfolioApi.addEvidence(original, {
    id: 'evidence-2',
    title: 'Duplicate',
    type: 'PROJECT',
    criteriaIds: ['analysis'],
    fileName: 'copy.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 100,
    checksum: 'a'.repeat(64)
  }, 'learner-1', '2026-12-13'), /checksum/);
});

test('calculates weighted coverage from verified evidence only', () => {
  const pending = makePortfolio();
  assert.equal(portfolioApi.calculateCoverage(pending).coveragePercentage, 0);
  const verified = portfolioApi.reviewEvidence(pending, 'evidence-1',
    'VERIFIED', 'reviewer-1', '2026-12-13');
  const coverage = portfolioApi.calculateCoverage(verified);
  assert.equal(coverage.coveredCriteria, 2);
  assert.equal(coverage.coveragePercentage, 100);
});

test('summarizes evidence review states and competency coverage', () => {
  const result = portfolioApi.summarizePortfolio(makePortfolio());
  assert.equal(result.evidenceCount, 1);
  assert.equal(result.stateCounts.SUBMITTED, 1);
  assert.equal(result.pendingReviewCount, 1);
  assert.equal(result.coverage.requiredCriteria, 2);
});

test('finds repeated file digests across learner portfolios without copying files', () => {
  const first = makePortfolio();
  const second = {
    ...makePortfolio(),
    learnerId: 'learner-2',
    evidence: [{ ...makePortfolio().evidence[0], id: 'evidence-2' }]
  };
  const duplicates = portfolioApi.findDuplicateEvidence([first, second]);
  assert.equal(duplicates.length, 1);
  assert.equal(duplicates[0].first.learnerId, 'learner-1');
  assert.equal(duplicates[0].duplicate.learnerId, 'learner-2');
});
