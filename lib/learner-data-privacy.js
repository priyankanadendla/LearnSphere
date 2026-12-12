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
  const matches = findLearnerRecords(source, identity, { relationFields, identityCollection: options.identityCollection });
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

function createRetentionPlan(data, policies, options = {}) {
  const source = cloneData(data);
  if (!policies || typeof policies !== 'object' || Array.isArray(policies)) {
    throw new TypeError('policies must be an object keyed by collection');
  }
  const asOf = options.asOf === undefined ? new Date() : new Date(options.asOf);
  if (Number.isNaN(asOf.getTime())) throw new TypeError('asOf must be a valid date');
  const legalHoldIds = new Set(options.legalHoldIds || []);
  const legalHoldField = options.legalHoldField || 'legalHold';
  const entries = [];
  const warnings = [];
  let heldCount = 0;
  let invalidDateCount = 0;

  for (const [collection, policy] of Object.entries(policies)) {
    if (!Array.isArray(source[collection])) {
      warnings.push({ collection, code: 'COLLECTION_MISSING' });
      continue;
    }
    if (!policy || typeof policy !== 'object') {
      throw new TypeError('retention policy must be an object');
    }
    const dateField = requireIdentity(policy.dateField);
    const retentionDays = policy.retentionDays;
    if (!Number.isInteger(retentionDays) || retentionDays < 0) {
      throw new RangeError('retentionDays must be a non-negative integer');
    }
    const action = policy.action || 'delete';
    if (!['delete', 'redact'].includes(action)) {
      throw new RangeError('retention action must be delete or redact');
    }
    const fields = policy.fields || [];
    if (action === 'redact' &&
        (!Array.isArray(fields) || fields.length === 0 ||
          fields.some(field => typeof field !== 'string' || !field.trim()))) {
      throw new TypeError('redact action requires non-empty field names');
    }
    const cutoff = asOf.getTime() - retentionDays * 86400000;
    source[collection].forEach((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) return;
      if (record[legalHoldField] === true ||
          (record.id != null && legalHoldIds.has(String(record.id)))) {
        heldCount += 1;
        return;
      }
      const timestamp = Date.parse(record[dateField]);
      if (!Number.isFinite(timestamp)) {
        invalidDateCount += 1;
        return;
      }
      if (timestamp <= cutoff) {
        entries.push({
          collection,
          index,
          recordId: record.id == null ? null : String(record.id),
          action,
          fields: [...fields],
          replacement: policy.replacement || '[REDACTED]'
        });
      }
    });
  }

  for (const entry of entries) Object.freeze(entry.fields);
  entries.forEach(Object.freeze);
  return Object.freeze({
    sourceDigest: digest(source),
    asOf: asOf.toISOString(),
    candidateCount: entries.length,
    heldCount,
    invalidDateCount,
    entries: Object.freeze(entries),
    warnings: Object.freeze(warnings.map(Object.freeze))
  });
}

function applyRetentionPlan(data, plan) {
  const source = cloneData(data);
  if (!plan || typeof plan !== 'object' || !plan.sourceDigest || !Array.isArray(plan.entries)) {
    throw new TypeError('a valid retention plan is required');
  }
  if (digest(source) !== plan.sourceDigest) {
    const error = new Error('Data changed after the retention plan was created');
    error.code = 'STALE_RETENTION_PLAN';
    throw error;
  }
  const grouped = new Map();
  for (const entry of plan.entries) {
    if (!Array.isArray(source[entry.collection]) ||
        !Number.isInteger(entry.index) || entry.index < 0 ||
        entry.index >= source[entry.collection].length) {
      throw new RangeError('Retention plan contains an invalid collection or index');
    }
    if (!grouped.has(entry.collection)) grouped.set(entry.collection, []);
    grouped.get(entry.collection).push(entry);
  }
  const result = { ...source };
  const report = {};
  for (const [collection, entries] of grouped) {
    const byIndex = new Map(entries.map(entry => [entry.index, entry]));
    result[collection] = source[collection].flatMap((record, index) => {
      const entry = byIndex.get(index);
      if (!entry) return [record];
      if (entry.action === 'delete') return [];
      if (entry.action === 'redact') {
        const updated = { ...record };
        for (const field of entry.fields) {
          if (Object.hasOwn(updated, field)) updated[field] = entry.replacement;
        }
        return [updated];
      }
      throw new RangeError('Retention plan contains an unsupported action');
    });
    report[collection] = {
      deleted: entries.filter(entry => entry.action === 'delete').length,
      redacted: entries.filter(entry => entry.action === 'redact').length
    };
  }
  return {
    data: result,
    report: {
      candidateCount: plan.candidateCount,
      heldCount: plan.heldCount,
      invalidDateCount: plan.invalidDateCount,
      collections: report
    }
  };
}

module.exports = {
  DEFAULT_RELATION_FIELDS,
  DEFAULT_REDACT_FIELDS,
  findLearnerRecords,
  exportLearnerData,
  planLearnerErasure,
  applyLearnerErasure,
  pseudonymizeLearnerData,
  createRetentionPlan,
  applyRetentionPlan
};
