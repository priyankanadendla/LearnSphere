'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { JsonStore, StoreError, checksum, decodeDocument } = require('../lib/json-store');

async function fixture(options = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'learnsphere-store-'));
  const filePath = path.join(directory, 'data.json');
  const store = new JsonStore(filePath, { initialData: { courses: [], students: [] }, ...options });
  return { directory, filePath, store, cleanup: () => fs.rm(directory, { recursive: true, force: true }) };
}

test('initializes missing storage with a revisioned envelope', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  assert.deepEqual(await f.store.read(), { courses: [], students: [] });
  const snapshot = await f.store.snapshot();
  assert.equal(snapshot.revision, 0);
  assert.equal(snapshot.legacy, false);
  assert.equal((await f.store.verify()).valid, true);
});

test('serializes concurrent updates without losing changes', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.store.read();
  await Promise.all(Array.from({ length: 30 }, (_, index) =>
    f.store.update(data => {
      data.students.push({ id: 'student-' + index });
    })
  ));
  const snapshot = await f.store.snapshot();
  assert.equal(snapshot.revision, 30);
  assert.equal(snapshot.data.students.length, 30);
  assert.equal(new Set(snapshot.data.students.map(item => item.id)).size, 30);
});

test('supports optimistic revision checks for replace and update', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.store.read();
  const first = await f.store.snapshot();
  await f.store.update(data => { data.courses.push({ id: 'c1' }); });
  await assert.rejects(
    f.store.replace({ courses: [] }, { expectedRevision: first.revision }),
    error => error instanceof StoreError && error.code === 'REVISION_CONFLICT' &&
      error.actualRevision === 1
  );
  await assert.rejects(
    f.store.update(() => ({ courses: [] }), { expectedRevision: 0 }),
    error => error.code === 'REVISION_CONFLICT'
  );
});

test('keeps the previous valid document as a backup after replacement', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.store.read();
  await f.store.update(data => { data.courses.push({ id: 'c1' }); });
  await f.store.update(data => { data.courses.push({ id: 'c2' }); });
  const backup = JSON.parse(await fs.readFile(f.filePath + '.bak', 'utf8'));
  assert.equal(backup.revision, 1);
  assert.deepEqual(backup.data.courses, [{ id: 'c1' }]);
});

test('detects modified content using its checksum', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.store.read();
  const document = JSON.parse(await fs.readFile(f.filePath, 'utf8'));
  document.data.courses.push({ id: 'tampered' });
  await fs.writeFile(f.filePath, JSON.stringify(document));
  await assert.rejects(f.store.verify(), error => error.code === 'CHECKSUM_MISMATCH');
});

test('recovers a corrupt primary document from the last valid backup', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.store.read();
  await f.store.update(data => { data.courses.push({ id: 'c1' }); });
  await f.store.update(data => { data.courses.push({ id: 'c2' }); });
  await fs.writeFile(f.filePath, '{not-json');
  const result = await f.store.recover();
  assert.equal(result.recovered, true);
  assert.deepEqual((await f.store.read()).courses, [{ id: 'c1' }]);
  assert.equal((await f.store.verify()).valid, true);
});

test('reports missing backups without modifying the primary document', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.store.read();
  const result = await f.store.recover();
  assert.deepEqual(result, { recovered: false, reason: 'BACKUP_MISSING' });
  assert.equal((await f.store.verify()).valid, true);
});

test('supports legacy plain JSON and upgrades it on the next write', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await fs.writeFile(f.filePath, JSON.stringify({ courses: [{ id: 'old' }] }));
  assert.deepEqual(await f.store.read(), { courses: [{ id: 'old' }] });
  assert.equal((await f.store.snapshot()).legacy, true);
  await f.store.update(data => { data.students = []; });
  const snapshot = await f.store.snapshot();
  assert.equal(snapshot.legacy, false);
  assert.equal(snapshot.revision, 1);
});

test('validates data before writing and leaves stored state unchanged', async t => {
  const f = await fixture({
    validate: data => Array.isArray(data.courses) && Array.isArray(data.students)
  });
  t.after(f.cleanup);
  await f.store.read();
  await assert.rejects(
    f.store.replace({ courses: [] }),
    error => error.code === 'VALIDATION_FAILED'
  );
  assert.deepEqual(await f.store.read(), { courses: [], students: [] });
});

test('rejects non-object data and invalid mutators', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await assert.rejects(f.store.replace([]), error => error.code === 'INVALID_DATA');
  assert.throws(() => f.store.update({}), /mutator must be a function/);
});

test('enforces a configured maximum serialized document size', async t => {
  const f = await fixture({ maxBytes: 300 });
  t.after(f.cleanup);
  await f.store.read();
  await assert.rejects(
    f.store.replace({ courses: [{ description: 'x'.repeat(1000) }] }),
    error => error.code === 'SIZE_LIMIT'
  );
});

test('checksum and document decoder accept only supported envelopes', () => {
  const data = { courses: [] };
  assert.equal(typeof checksum(data), 'string');
  assert.deepEqual(decodeDocument(data), { data, revision: 0, legacy: true });
  assert.throws(() => decodeDocument([]), error => error.code === 'INVALID_DOCUMENT');
  assert.throws(() => decodeDocument({
    format: 'learnsphere-json-store', version: 1, revision: 0,
    checksum: 'wrong', data
  }), error => error.code === 'CHECKSUM_MISMATCH');
});
