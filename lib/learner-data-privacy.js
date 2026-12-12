'use strict';

const crypto = require('node:crypto');

const DEFAULT_RELATION_FIELDS = Object.freeze(['learnerId', 'studentId', 'userId']);
const DEFAULT_REDACT_FIELDS = Object.freeze([
  'name', 'email', 'phone', 'address', 'dateOfBirth', 'emergencyContact'
]);

function cloneData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('data must be an object');
  }
  return JSON.parse(JSON.stringify(data));
}

function requireIdentity(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError('learnerId must be a non-empty string');
  }
  return value.trim();
}

function digest(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function findLearnerRecords(data, learnerId, options = {}) {
  const identity = requireIdentity(learnerId);
  const relationFields = options.relationFields || DEFAULT_RELATION_FIELDS;
  const identityCollection = options.identityCollection || 'students';
  if (!Array.isArray(relationFields) || relationFields.some(field => typeof field !== 'string')) {
    throw new TypeError('relationFields must be an array of field names');
  }
  const matches = {};
  for (const [collection, records] of Object.entries(data)) {
    if (!Array.isArray(records)) continue;
    const indexes = [];
    records.forEach((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) return;
      const directStudent = collection === identityCollection &&
        ((record.id != null && String(record.id) === identity) ||
          (record.userId != null && String(record.userId) === identity));
      const related = relationFields.some(field =>
        record[field] != null && String(record[field]) === identity
      );
      if (directStudent || related) indexes.push(index);
    });
    if (indexes.length) matches[collection] = indexes;
  }
  return matches;
}

function exportLearnerData(data, learnerId, options = {}) {
  const source = cloneData(data);
  const identity = requireIdentity(learnerId);
  const matches = findLearnerRecords(source, identity, options);
  const collections = {};
  for (const [collection, indexes] of Object.entries(matches)) {
    collections[collection] = indexes.map(index => source[collection][index]);
  }
  return {
    learnerId: identity,
    exportedAt: options.exportedAt || new Date().toISOString(),
    recordCount: Object.values(collections).reduce((sum, records) => sum + records.length, 0),
    collections
  };
}

function planLearnerErasure(data, learnerId, options = {}) {
  const source = cloneData(data);
  const identity = requireIdentity(learnerId);
  const matches = findLearnerRecords(source, identity, options);
  const recordCounts = Object.fromEntries(
    Object.entries(matches).map(([collection, indexes]) => [collection, indexes.length])
  );
  for (const indexes of Object.values(matches)) Object.freeze(indexes);
  Object.freeze(matches);
  Object.freeze(recordCounts);
  return Object.freeze({
    learnerId: identity,
    sourceDigest: digest(source),
    matches,
    recordCounts,
    totalRecords: Object.values(recordCounts).reduce((sum, count) => sum + count, 0)
  });
}

function applyLearnerErasure(data, plan) {
  const source = cloneData(data);
  if (!plan || typeof plan !== 'object' || !plan.sourceDigest || !plan.matches) {
    throw new TypeError('a valid erasure plan is required');
  }
  if (digest(source) !== plan.sourceDigest) {
    const error = new Error('Data changed after the erasure plan was created');
    error.code = 'STALE_ERASURE_PLAN';
    throw error;
  }
  const result = { ...source };
  const removed = {};
  for (const [collection, indexes] of Object.entries(plan.matches)) {
    if (!Array.isArray(source[collection])) {
      throw new RangeError('Erasure plan references a missing collection');
    }
    const indexSet = new Set(indexes);
    if (indexes.some(index => !Number.isInteger(index) || index < 0 || index >= source[collection].length)) {
      throw new RangeError('Erasure plan contains an invalid record index');
    }
    result[collection] = source[collection].filter((record, index) => !indexSet.has(index));
    removed[collection] = indexes.length;
  }
  return {
    data: result,
    report: {
      learnerId: plan.learnerId,
      removed,
      totalRemoved: Object.values(removed).reduce((sum, count) => sum + count, 0)
    }
  };
}

function pseudonymFor(learnerId, salt) {
  return 'anon_' + crypto.createHmac('sha256', salt)
    .update(learnerId).digest('hex').slice(0, 20);
}

function pseudonymizeLearnerData(data, learnerId, options = {}) {
  const source = cloneData(data);
  const identity = requireIdentity(learnerId);
  if (typeof options.salt !== 'string' || options.salt.length < 16) {
    throw new TypeError('salt must contain at least 16 characters');
  }
  const relationFields = options.relationFields || DEFAULT_RELATION_FIELDS;
  const redactFields = options.redactFields || DEFAULT_REDACT_FIELDS;
  if (!Array.isArray(relationFields) || !Array.isArray(redactFields)) {
    throw new TypeError('relationFields and redactFields must be arrays');
  }
  const matches = findLearnerRecords(source, identity, { relationFields });
  const pseudonym = pseudonymFor(identity, options.salt);
  const result = { ...source };
  let changedRecordCount = 0;
  for (const [collection, indexes] of Object.entries(matches)) {
    result[collection] = [...source[collection]];
    for (const index of indexes) {
      const record = { ...source[collection][index] };
      for (const field of redactFields) {
        if (Object.hasOwn(record, field)) record[field] = options.replacement || '[REDACTED]';
      }
      if (collection === (options.identityCollection || 'students') && String(record.id) === identity) {
        record.id = pseudonym;
      }
      for (const field of relationFields) {
        if (record[field] !== undefined && String(record[field]) === identity) {
          record[field] = pseudonym;
        }
      }
      record.anonymized = true;
      result[collection][index] = record;
      changedRecordCount += 1;
    }
  }
  return {
    data: result,
    pseudonym,
    changedRecordCount,
    affectedCollections: Object.keys(matches)
  };
}

module.exports = {
  DEFAULT_RELATION_FIELDS,
  DEFAULT_REDACT_FIELDS,
  findLearnerRecords,
  exportLearnerData,
  planLearnerErasure,
  applyLearnerErasure,
  pseudonymizeLearnerData
};
