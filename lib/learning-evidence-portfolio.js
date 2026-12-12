'use strict';

/**
 * Learner evidence portfolio primitives for competency-based learning.
 * Binary files and authorization remain with the host application; this module
 * validates metadata and tracks review decisions without storing file content.
 */

const EVIDENCE_STATES = Object.freeze(['SUBMITTED', 'VERIFIED', 'REJECTED', 'REVISION_REQUIRED']);
const EVIDENCE_TYPES = Object.freeze(['PROJECT', 'ASSESSMENT', 'PRESENTATION', 'CERTIFICATE', 'WORK_SAMPLE', 'REFLECTION']);

function object(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(name + ' must be an object');
}
function list(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
}
function string(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(name + ' must be a non-empty string');
  return value.trim();
}
function timestamp(value, name) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(name + ' must be a valid date');
  return date.toISOString();
}
function unique(values, name) {
  if (new Set(values).size !== values.length) throw new RangeError(name + ' must be unique');
}
function round(value, precision = 2) {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function normalizeCriteria(criteria) {
  list(criteria, 'criteria');
  const normalized = criteria.map((item, index) => {
    object(item, 'criteria[' + index + ']');
    return {
      id: string(item.id, 'criteria.id'),
      label: string(item.label, 'criteria.label'),
      required: item.required !== false,
      weight: item.weight === undefined ? 1 : Number(item.weight)
    };
  });
  if (normalized.some(item => !Number.isFinite(item.weight) || item.weight <= 0)) {
    throw new RangeError('criterion weights must be positive finite numbers');
  }
  unique(normalized.map(item => item.id), 'criterion identifiers');
  return normalized;
}

function normalizeEvidence(input, criteria, submittedBy, submittedAt) {
  object(input, 'evidence');
  const type = string(input.type, 'evidence.type').toUpperCase();
  if (!EVIDENCE_TYPES.includes(type)) throw new RangeError('unsupported evidence type');
  const criterionIds = new Set(criteria.map(item => item.id));
  list(input.criteriaIds, 'evidence.criteriaIds');
  const criteriaIds = input.criteriaIds.map(id => string(id, 'criteria id'));
  unique(criteriaIds, 'evidence criteria identifiers');
  for (const id of criteriaIds) {
    if (!criterionIds.has(id)) throw new RangeError('evidence references an unknown criterion');
  }
  const sizeBytes = Number(input.sizeBytes);
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0) throw new RangeError('sizeBytes must be a non-negative safe integer');
  const mimeType = string(input.mimeType, 'evidence.mimeType').toLowerCase();
  if (!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(mimeType)) throw new RangeError('mimeType must be a valid media type');
  const checksum = input.checksum == null ? null : string(input.checksum, 'evidence.checksum').toLowerCase();
  if (checksum && !/^[a-f0-9]{32,128}$/.test(checksum)) throw new RangeError('checksum must be a hexadecimal digest');
  return {
    id: string(input.id, 'evidence.id'),
    title: string(input.title, 'evidence.title'),
    description: input.description == null ? '' : String(input.description).trim(),
    type,
    criteriaIds,
    submittedBy: string(submittedBy, 'submittedBy'),
    submittedAt: timestamp(submittedAt, 'submittedAt'),
    fileName: string(input.fileName, 'evidence.fileName'),
    mimeType,
    sizeBytes,
    checksum,
    sourceUrl: input.sourceUrl == null ? null : string(input.sourceUrl, 'sourceUrl'),
    state: 'SUBMITTED',
    review: null,
    history: [{
      actorId: string(submittedBy, 'submittedBy'),
      action: 'EVIDENCE_SUBMITTED',
      at: timestamp(submittedAt, 'submittedAt')
    }]
  };
}

function createPortfolio(input, actorId, at) {
  object(input, 'portfolio');
  const criteria = normalizeCriteria(input.criteria);
  list(input.evidence, 'evidence');
  const entries = input.evidence.map(item => normalizeEvidence(item, criteria, actorId, at));
  unique(entries.map(item => item.id), 'evidence identifiers');
  const fingerprints = entries.map(item => item.checksum).filter(Boolean);
  unique(fingerprints, 'evidence checksums');
  return {
    learnerId: string(input.learnerId, 'learnerId'),
    programId: string(input.programId, 'programId'),
    criteria,
    evidence: entries,
    createdAt: timestamp(at, 'createdAt'),
    updatedAt: timestamp(at, 'updatedAt')
  };
}

function clone(value) {
  return structuredClone(value);
}

function reviewEvidence(portfolioInput, evidenceId, decision, reviewerId, at, comment) {
  object(portfolioInput, 'portfolio');
  if (!EVIDENCE_STATES.includes(decision) || decision === 'SUBMITTED') {
    throw new RangeError('review decision must be VERIFIED, REJECTED, or REVISION_REQUIRED');
  }
  const portfolio = clone(portfolioInput);
  const evidence = portfolio.evidence.find(item => item.id === evidenceId);
  if (!evidence) throw new RangeError('evidence was not found');
  if (evidence.state !== 'SUBMITTED' && evidence.state !== 'REVISION_REQUIRED') {
    throw new RangeError('only submitted or revision-required evidence can be reviewed');
  }
  const reviewedAt = timestamp(at, 'review timestamp');
  if (new Date(reviewedAt) < new Date(portfolio.updatedAt)) {
    throw new RangeError('review timestamp cannot precede the portfolio update');
  }
  const reviewer = string(reviewerId, 'reviewerId');
  const note = comment == null ? '' : String(comment).trim();
  if ((decision === 'REJECTED' || decision === 'REVISION_REQUIRED') && !note) {
    throw new TypeError('a review comment is required for negative decisions');
  }
  evidence.state = decision;
  evidence.review = { reviewerId: reviewer, decision, at: reviewedAt, comment: note };
  evidence.history.push({ actorId: reviewer, action: 'EVIDENCE_' + decision, at: reviewedAt, comment: note });
  portfolio.updatedAt = reviewedAt;
  return portfolio;
}

function addEvidence(portfolioInput, input, actorId, at) {
  object(portfolioInput, 'portfolio');
  const portfolio = clone(portfolioInput);
  const entry = normalizeEvidence(input, portfolio.criteria, actorId, at);
  if (portfolio.evidence.some(item => item.id === entry.id)) throw new RangeError('evidence identifier already exists');
  if (entry.checksum && portfolio.evidence.some(item => item.checksum === entry.checksum)) {
    throw new RangeError('evidence checksum already exists in this portfolio');
  }
  if (new Date(entry.submittedAt) < new Date(portfolio.updatedAt)) {
    throw new RangeError('submission timestamp cannot precede the portfolio update');
  }
  portfolio.evidence.push(entry);
  portfolio.updatedAt = entry.submittedAt;
  return portfolio;
}

function calculateCoverage(portfolioInput) {
  object(portfolioInput, 'portfolio');
  const verifiedIds = new Set(portfolioInput.evidence
    .filter(item => item.state === 'VERIFIED')
    .flatMap(item => item.criteriaIds));
  const required = portfolioInput.criteria.filter(item => item.required);
  const covered = required.filter(item => verifiedIds.has(item.id));
  const totalWeight = required.reduce((sum, item) => sum + item.weight, 0);
  const coveredWeight = covered.reduce((sum, item) => sum + item.weight, 0);
  return {
    requiredCriteria: required.length,
    coveredCriteria: covered.length,
    uncoveredCriteria: required.filter(item => !verifiedIds.has(item.id)).map(item => item.id),
    coveragePercentage: totalWeight ? round(coveredWeight / totalWeight * 100) : null
  };
}

function summarizePortfolio(portfolioInput) {
  object(portfolioInput, 'portfolio');
  const counts = Object.fromEntries(EVIDENCE_STATES.map(state => [state, 0]));
  for (const entry of portfolioInput.evidence) {
    if (!Object.prototype.hasOwnProperty.call(counts, entry.state)) throw new RangeError('evidence has an invalid state');
    counts[entry.state] += 1;
  }
  const coverage = calculateCoverage(portfolioInput);
  return {
    learnerId: portfolioInput.learnerId,
    programId: portfolioInput.programId,
    evidenceCount: portfolioInput.evidence.length,
    stateCounts: counts,
    coverage,
    pendingReviewCount: counts.SUBMITTED + counts.REVISION_REQUIRED
  };
}

function findDuplicateEvidence(portfolios) {
  list(portfolios, 'portfolios');
  const seen = new Map();
  const duplicates = [];
  for (const portfolio of portfolios) {
    object(portfolio, 'portfolio');
    for (const entry of portfolio.evidence) {
      if (!entry.checksum) continue;
      if (seen.has(entry.checksum)) {
        duplicates.push({
          checksum: entry.checksum,
          first: { learnerId: seen.get(entry.checksum).learnerId, evidenceId: seen.get(entry.checksum).id },
          duplicate: { learnerId: portfolio.learnerId, evidenceId: entry.id }
        });
      } else {
        seen.set(entry.checksum, { learnerId: portfolio.learnerId, id: entry.id });
      }
    }
  }
  return duplicates;
}

module.exports = {
  EVIDENCE_STATES,
  EVIDENCE_TYPES,
  normalizeCriteria,
  createPortfolio,
  addEvidence,
  reviewEvidence,
  calculateCoverage,
  summarizePortfolio,
  findDuplicateEvidence
};
