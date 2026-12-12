'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  findLearnerRecords,
  exportLearnerData,
  planLearnerErasure,
  applyLearnerErasure,
  pseudonymizeLearnerData
} = require('../lib/learner-data-privacy');

function fixture() {
  return {
    courses: [{ id: 'c1', title: 'Java' }],
    students: [
      { id: 'learner-1', name: 'Aarav', email: 'aarav@example.com', phone: '123', status: 'Active' },
      { id: 'learner-2', name: 'Diya', email: 'diya@example.com', status: 'Active' }
    ],
    attendance: [
      { id: 'att-1', learnerId: 'learner-1', date: '2026-12-01', status: 'Present' },
      { id: 'att-2', learnerId: 'learner-2', date: '2026-12-01', status: 'Absent' }
    ],
    submissions: [
      { id: 'sub-1', studentId: 'learner-1', score: 8, feedback: 'Good work' },
      { id: 'sub-2', studentId: 'learner-2', score: 6 }
    ]
  };
}

test('finds direct learner and related records across collections', () => {
  const data = fixture();
  const matches = findLearnerRecords(data, 'learner-1');
  assert.deepEqual(matches, {
    students: [0],
    attendance: [0],
    submissions: [0]
  });
});

test('does not match absent identity fields to literal undefined or null strings', () => {
  const data = { students: [{ name: 'No identity' }], attendance: [{ learnerId: null }] };
  assert.deepEqual(findLearnerRecords(data, 'undefined'), {});
  assert.deepEqual(findLearnerRecords(data, 'null'), {});
});

test('exports only the requested learner records without mutating source data', () => {
  const data = fixture();
  const before = structuredClone(data);
  const exported = exportLearnerData(data, 'learner-1', {
    exportedAt: '2026-12-12T00:00:00Z'
  });
  assert.equal(exported.recordCount, 3);
  assert.equal(exported.exportedAt, '2026-12-12T00:00:00Z');
  assert.equal(exported.collections.students[0].email, 'aarav@example.com');
  assert.equal(exported.collections.attendance[0].id, 'att-1');
  assert.deepEqual(data, before);
});

test('creates a frozen erasure plan with per-collection counts', () => {
  const plan = planLearnerErasure(fixture(), 'learner-1');
  assert.equal(plan.totalRecords, 3);
  assert.deepEqual(plan.recordCounts, { students: 1, attendance: 1, submissions: 1 });
  assert.equal(Object.isFrozen(plan), true);
  assert.equal(Object.isFrozen(plan.matches.students), true);
});

test('applies erasure to a copy and removes only matching learner records', () => {
  const data = fixture();
  const plan = planLearnerErasure(data, 'learner-1');
  const result = applyLearnerErasure(data, plan);
  assert.equal(result.report.totalRemoved, 3);
  assert.equal(result.data.students.length, 1);
  assert.equal(result.data.students[0].id, 'learner-2');
  assert.equal(result.data.attendance[0].learnerId, 'learner-2');
  assert.equal(result.data.submissions[0].studentId, 'learner-2');
  assert.equal(data.students.length, 2);
});

test('rejects an erasure plan when source data changed after preview', () => {
  const data = fixture();
  const plan = planLearnerErasure(data, 'learner-1');
  const changed = { ...data, students: [...data.students, { id: 'learner-3' }] };
  assert.throws(() => applyLearnerErasure(changed, plan), error =>
    error.code === 'STALE_ERASURE_PLAN'
  );
});

test('pseudonymizes learner IDs and references consistently', () => {
  const data = fixture();
  const result = pseudonymizeLearnerData(data, 'learner-1', {
    salt: 'learnsphere-test-secret-2026'
  });
  const pseudonym = result.pseudonym;
  assert.match(pseudonym, /^anon_[a-f0-9]{20}$/);
  assert.equal(result.changedRecordCount, 3);
  assert.equal(result.data.students[0].id, pseudonym);
  assert.equal(result.data.attendance[0].learnerId, pseudonym);
  assert.equal(result.data.submissions[0].studentId, pseudonym);
  assert.equal(result.data.students[0].name, '[REDACTED]');
  assert.equal(result.data.students[0].email, '[REDACTED]');
  assert.equal(result.data.students[0].phone, '[REDACTED]');
  assert.equal(data.students[0].name, 'Aarav');
});

test('pseudonyms are stable for the same secret and different across secrets', () => {
  const data = fixture();
  const first = pseudonymizeLearnerData(data, 'learner-1', {
    salt: 'first-secret-key-long-enough'
  });
  const repeated = pseudonymizeLearnerData(data, 'learner-1', {
    salt: 'first-secret-key-long-enough'
  });
  const different = pseudonymizeLearnerData(data, 'learner-1', {
    salt: 'another-secret-key-long-enough'
  });
  assert.equal(first.pseudonym, repeated.pseudonym);
  assert.notEqual(first.pseudonym, different.pseudonym);
});

test('supports custom redaction and relationship fields', () => {
  const data = {
    learners: [{ id: 'l1', displayName: 'Aarav', contact: 'private' }],
    records: [{ ownerRef: 'l1', note: 'private' }]
  };
  const result = pseudonymizeLearnerData(data, 'l1', {
    salt: 'custom-secret-key-with-length',
    identityCollection: 'learners',
    relationFields: ['ownerRef'],
    redactFields: ['displayName', 'contact', 'note'],
    replacement: 'REMOVED'
  });
  assert.equal(result.data.learners[0].displayName, 'REMOVED');
  assert.equal(result.data.records[0].ownerRef, result.pseudonym);
  assert.equal(result.data.records[0].note, 'REMOVED');
});

test('requires valid identities and a sufficiently long pseudonym salt', () => {
  assert.throws(() => exportLearnerData(fixture(), ''), /learnerId/);
  assert.throws(() => planLearnerErasure(fixture(), null), /learnerId/);
  assert.throws(() => pseudonymizeLearnerData(fixture(), 'learner-1'), /salt/);
  assert.throws(() => pseudonymizeLearnerData(fixture(), 'learner-1', { salt: 'short' }), /salt/);
});

test('does not alter records that are unrelated to the learner', () => {
  const data = fixture();
  const result = pseudonymizeLearnerData(data, 'learner-1', {
    salt: 'learnsphere-test-secret-2026'
  });
  assert.equal(result.data.students[1].name, 'Diya');
  assert.equal(result.data.attendance[1].learnerId, 'learner-2');
  assert.equal(result.data.submissions[1].studentId, 'learner-2');
});

test('retention planning identifies expired records and preserves legal holds', () => {
  const data = {
    students: [
      { id: 'old', name: 'Old learner', createdAt: '2020-01-01' },
      { id: 'held', name: 'Held learner', createdAt: '2020-01-01' },
      { id: 'recent', name: 'Recent learner', createdAt: '2026-12-01' },
      { id: 'unknown', name: 'Unknown date', createdAt: 'not-a-date' }
    ]
  };
  const { createRetentionPlan } = require('../lib/learner-data-privacy');
  const plan = createRetentionPlan(data, {
    students: { dateField: 'createdAt', retentionDays: 365, action: 'delete' }
  }, {
    asOf: '2026-12-12T00:00:00Z',
    legalHoldIds: ['held']
  });
  assert.equal(plan.candidateCount, 1);
  assert.equal(plan.heldCount, 1);
  assert.equal(plan.invalidDateCount, 1);
  assert.equal(plan.entries[0].recordId, 'old');
});

test('retention apply deletes only planned records and leaves the source unchanged', () => {
  const { createRetentionPlan, applyRetentionPlan } = require('../lib/learner-data-privacy');
  const data = {
    students: [
      { id: 'old', name: 'Old learner', createdAt: '2020-01-01' },
      { id: 'new', name: 'New learner', createdAt: '2026-12-01' }
    ]
  };
  const plan = createRetentionPlan(data, {
    students: { dateField: 'createdAt', retentionDays: 365 }
  }, { asOf: '2026-12-12T00:00:00Z' });
  const result = applyRetentionPlan(data, plan);
  assert.deepEqual(result.data.students.map(item => item.id), ['new']);
  assert.equal(result.report.collections.students.deleted, 1);
  assert.equal(data.students.length, 2);
});

test('retention policies can redact selected fields without deleting records', () => {
  const { createRetentionPlan, applyRetentionPlan } = require('../lib/learner-data-privacy');
  const data = {
    students: [{ id: 'old', name: 'Old learner', email: 'old@example.com', createdAt: '2020-01-01' }]
  };
  const plan = createRetentionPlan(data, {
    students: {
      dateField: 'createdAt',
      retentionDays: 365,
      action: 'redact',
      fields: ['name', 'email'],
      replacement: 'RETIRED'
    }
  }, { asOf: '2026-12-12T00:00:00Z' });
  const result = applyRetentionPlan(data, plan);
  assert.equal(result.data.students.length, 1);
  assert.equal(result.data.students[0].name, 'RETIRED');
  assert.equal(result.data.students[0].email, 'RETIRED');
  assert.equal(result.data.students[0].id, 'old');
});

test('retention plans reject stale data and invalid policy configuration', () => {
  const { createRetentionPlan, applyRetentionPlan } = require('../lib/learner-data-privacy');
  const data = { records: [{ id: 'r1', expiresAt: '2020-01-01' }] };
  const plan = createRetentionPlan(data, {
    records: { dateField: 'expiresAt', retentionDays: 1 }
  }, { asOf: '2026-12-12T00:00:00Z' });
  assert.throws(() => applyRetentionPlan({
    records: [...data.records, { id: 'r2', expiresAt: '2020-01-01' }]
  }, plan), error => error.code === 'STALE_RETENTION_PLAN');
  assert.throws(() => createRetentionPlan(data, {
    records: { dateField: 'expiresAt', retentionDays: -1 }
  }), /retentionDays/);
  assert.throws(() => createRetentionPlan(data, {
    records: { dateField: 'expiresAt', retentionDays: 1, action: 'redact' }
  }), /requires non-empty field names/);
});

test('retention plans warn about missing collections and ignore malformed records', () => {
  const { createRetentionPlan } = require('../lib/learner-data-privacy');
  const plan = createRetentionPlan({ students: [null] }, {
    students: { dateField: 'createdAt', retentionDays: 30 },
    attendance: { dateField: 'occurredAt', retentionDays: 30 }
  }, { asOf: '2026-12-12T00:00:00Z' });
  assert.equal(plan.candidateCount, 0);
  assert.equal(plan.warnings[0].code, 'COLLECTION_MISSING');
});

test('erasure supports custom identity and foreign-key field names', () => {
  const data = {
    learners: [{ id: 'l1', displayName: 'Aarav' }],
    activity: [{ ownerRef: 'l1', action: 'viewed' }, { ownerRef: 'l2', action: 'viewed' }]
  };
  const plan = planLearnerErasure(data, 'l1', {
    identityCollection: 'learners',
    relationFields: ['ownerRef']
  });
  const result = applyLearnerErasure(data, plan);
  assert.equal(result.report.totalRemoved, 2);
  assert.deepEqual(result.data.learners, []);
  assert.deepEqual(result.data.activity, [{ ownerRef: 'l2', action: 'viewed' }]);
});

test('retention honors record-level holds even when no hold ID list is supplied', () => {
  const { createRetentionPlan } = require('../lib/learner-data-privacy');
  const plan = createRetentionPlan({
    records: [
      { id: 'held', legalHold: true, createdAt: '2020-01-01' },
      { id: 'expired', legalHold: false, createdAt: '2020-01-01' }
    ]
  }, {
    records: { dateField: 'createdAt', retentionDays: 30 }
  }, { asOf: '2026-12-12T00:00:00Z' });
  assert.equal(plan.heldCount, 1);
  assert.equal(plan.candidateCount, 1);
  assert.equal(plan.entries[0].recordId, 'expired');
});
