'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ZERO_HASH, canonicalize, digest, verifyEvents, createAuditLedger
} = require('../lib/audit-ledger');

function event(overrides = {}) {
  return {
    workspaceId: 'workspace-a',
    actorId: 'instructor-1',
    action: 'COURSE_CREATED',
    entityType: 'course',
    entityId: 'course-1',
    timestamp: '2026-12-01T10:00:00.000Z',
    metadata: { source: 'admin-panel' },
    ...overrides
  };
}

test('canonical serialization ignores object insertion order', () => {
  assert.equal(canonicalize({ b: 2, a: 1 }), canonicalize({ a: 1, b: 2 }));
  assert.equal(digest({ b: 2, a: 1 }), digest({ a: 1, b: 2 }));
});

test('first event starts from the zero hash and has a verifiable digest', () => {
  const ledger = createAuditLedger();
  const created = ledger.append(event());
  assert.equal(created.sequence, 1);
  assert.equal(created.previousHash, ZERO_HASH);
  assert.equal(ledger.verify().valid, true);
  assert.equal(ledger.verify().eventCount, 1);
});

test('append creates a linked immutable history without exposing internal references', () => {
  const ledger = createAuditLedger();
  const first = ledger.append(event());
  const second = ledger.append(event({ action: 'COURSE_UPDATED', entityId: 'course-1' }));
  assert.equal(second.sequence, 2);
  assert.equal(second.previousHash, first.hash);
  second.metadata.source = 'tampered';
  const snapshot = ledger.snapshot();
  assert.equal(snapshot[1].metadata.source, 'admin-panel');
  assert.equal(ledger.verify().valid, true);
});

test('appendMany validates the full batch before changing the ledger', () => {
  const ledger = createAuditLedger();
  assert.throws(() => ledger.appendMany([
    event(),
    event({ action: 'bad action' })
  ]), /uppercase event code/);
  assert.equal(ledger.snapshot().length, 0);
  assert.equal(ledger.appendMany([event(), event({ action: 'COURSE_UPDATED' })]).length, 2);
  assert.equal(ledger.verify().eventCount, 2);
});

test('event identity and required fields are validated', () => {
  const ledger = createAuditLedger();
  assert.throws(() => ledger.append(event({ actorId: '' })), /actorId/);
  assert.throws(() => ledger.append(event({ workspaceId: '' })), /workspaceId/);
  assert.throws(() => ledger.append(event({ entityId: '' })), /entityId/);
  assert.throws(() => ledger.append(event({ timestamp: 'yesterday' })), /timestamp/);
  assert.throws(() => ledger.append(event({ metadata: [] })), /metadata/);
});

test('query filters isolate workspace, actor, action, and time ranges', () => {
  const ledger = createAuditLedger();
  ledger.appendMany([
    event({ timestamp: '2026-12-01T10:00:00Z' }),
    event({ workspaceId: 'workspace-b', actorId: 'learner-1', action: 'LESSON_VIEWED', timestamp: '2026-12-02T10:00:00Z' }),
    event({ actorId: 'instructor-2', action: 'COURSE_UPDATED', timestamp: '2026-12-03T10:00:00Z' })
  ]);
  const result = ledger.query({
    workspaceId: 'workspace-a', actorId: 'instructor-2',
    from: '2026-12-03T00:00:00Z', to: '2026-12-03T23:59:59Z'
  });
  assert.equal(result.total, 1);
  assert.equal(result.events[0].action, 'COURSE_UPDATED');
});

test('query supports bounded pagination and descending order', () => {
  const ledger = createAuditLedger();
  ledger.appendMany(Array.from({ length: 5 }, (_, index) =>
    event({ entityId: 'course-' + index })
  ));
  const first = ledger.query({ limit: 2 });
  assert.equal(first.total, 5);
  assert.equal(first.hasMore, true);
  assert.equal(first.nextAfterSequence, 2);
  const later = ledger.query({ afterSequence: 2, limit: 2, order: 'desc' });
  assert.deepEqual(later.events.map(item => item.sequence), [5, 4]);
});

test('query rejects invalid dates, limits, and ordering', () => {
  const ledger = createAuditLedger();
  assert.throws(() => ledger.query({ from: 'bad-date' }), /valid date/);
  assert.throws(() => ledger.query({ limit: 0 }), /limit/);
  assert.throws(() => ledger.query({ limit: 501 }), /limit/);
  assert.throws(() => ledger.query({ order: 'random' }), /order/);
});

test('summary aggregates by action, actor, and entity type', () => {
  const ledger = createAuditLedger();
  ledger.appendMany([
    event(),
    event({ action: 'COURSE_UPDATED', actorId: 'instructor-2' }),
    event({ action: 'LESSON_PUBLISHED', entityType: 'lesson' })
  ]);
  const result = ledger.summary({ workspaceId: 'workspace-a' });
  assert.equal(result.eventCount, 3);
  assert.equal(result.byAction.COURSE_CREATED, 1);
  assert.equal(result.byActor['instructor-2'], 1);
  assert.equal(result.byEntityType.lesson, 1);
});

test('history verification detects tampered data and broken links', () => {
  const ledger = createAuditLedger();
  ledger.appendMany([event(), event({ action: 'COURSE_UPDATED' })]);
  const tampered = ledger.snapshot();
  tampered[0].metadata.source = 'changed';
  assert.deepEqual(verifyEvents(tampered), {
    valid: false, index: 0, reason: 'EVENT_HASH_MISMATCH'
  });
  const broken = ledger.snapshot();
  broken[1].previousHash = ZERO_HASH;
  assert.deepEqual(verifyEvents(broken), {
    valid: false, index: 1, reason: 'PREVIOUS_HASH_MISMATCH'
  });
});

test('initial history must be valid and maximum size is enforced', () => {
  const ledger = createAuditLedger({ maxEvents: 1 });
  ledger.append(event());
  assert.throws(() => ledger.append(event({ action: 'COURSE_UPDATED' })), /maxEvents/);
  assert.throws(() => createAuditLedger({ events: [{ sequence: 1 }] }), /invalid history/);
});

test('clock supplies timestamps when callers omit them', () => {
  const ledger = createAuditLedger({ clock: () => new Date('2026-12-12T00:00:00Z') });
  const created = ledger.append(event({ timestamp: undefined }));
  assert.equal(created.timestamp, '2026-12-12T00:00:00.000Z');
});
