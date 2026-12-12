'use strict';

const crypto = require('node:crypto');

const ZERO_HASH = '0'.repeat(64);
const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function canonicalize(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map(key => JSON.stringify(key) + ':' + canonicalize(value[key])).join(',') + '}';
}

function digest(value) {
  return crypto.createHash('sha256').update(canonicalize(value)).digest('hex');
}

function requiredString(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(field + ' must be a non-empty string');
  }
  return value.trim();
}

function normalizeEvent(input, sequence, previousHash, clock) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('audit event must be an object');
  }
  const workspaceId = requiredString(input.workspaceId, 'workspaceId');
  const actorId = requiredString(input.actorId, 'actorId');
  const action = requiredString(input.action, 'action');
  if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(action)) {
    throw new TypeError('action must use an uppercase event code');
  }
  const entityType = requiredString(input.entityType, 'entityType');
  const entityId = requiredString(input.entityId, 'entityId');
  const timestamp = input.timestamp === undefined ? clock().toISOString() : input.timestamp;
  if (typeof timestamp !== 'string' || Number.isNaN(Date.parse(timestamp))) {
    throw new TypeError('timestamp must be a valid date string');
  }
  const metadata = input.metadata === undefined ? {} : input.metadata;
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new TypeError('metadata must be an object');
  }
  const base = {
    sequence,
    eventId: input.eventId ? requiredString(input.eventId, 'eventId') : crypto.randomUUID(),
    workspaceId,
    actorId,
    action,
    entityType,
    entityId,
    timestamp: new Date(timestamp).toISOString(),
    metadata: clone(metadata),
    previousHash
  };
  return { ...base, hash: digest(base) };
}

function verifyEvents(events) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  let previousHash = ZERO_HASH;
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (!event || event.sequence !== index + 1) {
      return { valid: false, index, reason: 'SEQUENCE_MISMATCH' };
    }
    if (event.previousHash !== previousHash) {
      return { valid: false, index, reason: 'PREVIOUS_HASH_MISMATCH' };
    }
    const { hash, ...base } = event;
    if (typeof hash !== 'string' || digest(base) !== hash) {
      return { valid: false, index, reason: 'EVENT_HASH_MISMATCH' };
    }
    previousHash = hash;
  }
  return { valid: true, eventCount: events.length, headHash: previousHash };
}

function normalizeLimit(value) {
  if (value === undefined) return DEFAULT_LIMIT;
  if (!Number.isInteger(value) || value < 1 || value > MAX_LIMIT) {
    throw new RangeError('limit must be an integer between 1 and ' + MAX_LIMIT);
  }
  return value;
}

function matches(event, filters) {
  for (const field of ['workspaceId', 'actorId', 'action', 'entityType', 'entityId']) {
    if (filters[field] !== undefined && event[field] !== filters[field]) return false;
  }
  if (filters.from && Date.parse(event.timestamp) < Date.parse(filters.from)) return false;
  if (filters.to && Date.parse(event.timestamp) > Date.parse(filters.to)) return false;
  if (filters.afterSequence !== undefined && event.sequence <= filters.afterSequence) return false;
  if (filters.beforeSequence !== undefined && event.sequence >= filters.beforeSequence) return false;
  return true;
}

function createAuditLedger(options = {}) {
  const clock = typeof options.clock === 'function' ? options.clock : () => new Date();
  const maxEvents = Number.isInteger(options.maxEvents) && options.maxEvents > 0
    ? options.maxEvents : 100000;
  const events = [];
  const seed = options.events || [];
  const seedVerification = verifyEvents(seed);
  if (!seedVerification.valid) {
    throw new Error('Cannot initialize ledger from invalid history: ' + seedVerification.reason);
  }
  if (seed.length > maxEvents) throw new RangeError('Initial history exceeds maxEvents');
  events.push(...seed.map(clone));

  function append(input) {
    if (events.length >= maxEvents) throw new RangeError('Audit ledger reached maxEvents');
    const previousHash = events.length ? events[events.length - 1].hash : ZERO_HASH;
    const event = normalizeEvent(input, events.length + 1, previousHash, clock);
    events.push(event);
    return clone(event);
  }

  function appendMany(inputs) {
    if (!Array.isArray(inputs)) throw new TypeError('inputs must be an array');
    if (events.length + inputs.length > maxEvents) {
      throw new RangeError('Audit ledger reached maxEvents');
    }
    let previousHash = events.length ? events[events.length - 1].hash : ZERO_HASH;
    const pending = inputs.map((input, index) => {
      const event = normalizeEvent(input, events.length + index + 1, previousHash, clock);
      previousHash = event.hash;
      return event;
    });
    events.push(...pending);
    return pending.map(clone);
  }

  function query(filters = {}) {
    if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
      throw new TypeError('filters must be an object');
    }
    for (const field of ['from', 'to']) {
      if (filters[field] !== undefined && Number.isNaN(Date.parse(filters[field]))) {
        throw new TypeError(field + ' must be a valid date');
      }
    }
    const limit = normalizeLimit(filters.limit);
    const order = filters.order || 'asc';
    if (!['asc', 'desc'].includes(order)) throw new RangeError('order must be asc or desc');
    let result = events.filter(event => matches(event, filters));
    if (order === 'desc') result.reverse();
    const total = result.length;
    result = result.slice(0, limit).map(clone);
    return {
      events: result,
      total,
      limit,
      hasMore: total > result.length,
      nextAfterSequence: result.length ? result[result.length - 1].sequence : null
    };
  }

  function snapshot() {
    return events.map(clone);
  }

  function verify() {
    return verifyEvents(events);
  }

  function summary(filters = {}) {
    const selected = events.filter(event => matches(event, filters));
    const byAction = Object.create(null);
    const byActor = Object.create(null);
    const byEntityType = Object.create(null);
    for (const event of selected) {
      byAction[event.action] = (byAction[event.action] || 0) + 1;
      byActor[event.actorId] = (byActor[event.actorId] || 0) + 1;
      byEntityType[event.entityType] = (byEntityType[event.entityType] || 0) + 1;
    }
    return {
      eventCount: selected.length,
      firstEventAt: selected.length ? selected[0].timestamp : null,
      lastEventAt: selected.length ? selected[selected.length - 1].timestamp : null,
      byAction,
      byActor,
      byEntityType
    };
  }

  return Object.freeze({ append, appendMany, query, snapshot, verify, summary });
}

module.exports = {
  ZERO_HASH,
  canonicalize,
  digest,
  verifyEvents,
  createAuditLedger
};
