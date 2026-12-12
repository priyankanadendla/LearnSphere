'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server');

async function startServer(t, options = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'learnsphere-api-'));
  const server = createServer({
    dataFile: path.join(directory, 'data.json'),
    initialData: { courses: [], students: [], assessments: [] },
    ...options
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const baseUrl = 'http://127.0.0.1:' + address.port;
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  });
  return { baseUrl, server };
}

async function request(baseUrl, route, options = {}) {
  return fetch(baseUrl + route, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
}

test('health and static routes return the expected content types', async t => {
  const { baseUrl } = await startServer(t);
  const health = await request(baseUrl, '/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok', app: 'LearnSphere' });
  const page = await request(baseUrl, '/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
});

test('course endpoints create, list, update, and delete validated records', async t => {
  const { baseUrl } = await startServer(t);
  const createdResponse = await request(baseUrl, '/api/courses', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Data Engineering', category: 'Technology',
      instructor: 'A Rao', level: 'Intermediate', status: 'Active'
    })
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.ok(created.id);
  const listResponse = await request(baseUrl, '/api/courses');
  assert.equal((await listResponse.json()).length, 1);
  const updatedResponse = await request(baseUrl, '/api/courses/' + created.id, {
    method: 'PUT',
    body: JSON.stringify({ title: 'Advanced Data Engineering' })
  });
  assert.equal(updatedResponse.status, 200);
  assert.equal((await updatedResponse.json()).title, 'Advanced Data Engineering');
  const deletedResponse = await request(baseUrl, '/api/courses/' + created.id, { method: 'DELETE' });
  assert.equal(deletedResponse.status, 200);
  assert.deepEqual(await (await request(baseUrl, '/api/courses')).json(), []);
});

test('invalid learner and assessment payloads return field validation errors', async t => {
  const { baseUrl } = await startServer(t);
  const learner = await request(baseUrl, '/api/students', {
    method: 'POST',
    body: JSON.stringify({ name: 'Learner', email: 'bad-email', course: '', status: 'Active' })
  });
  assert.equal(learner.status, 422);
  const learnerError = await learner.json();
  assert.equal(learnerError.code, 'VALIDATION_FAILED');
  assert.ok(learnerError.details.length >= 2);

  const assessment = await request(baseUrl, '/api/assessments', {
    method: 'POST',
    body: JSON.stringify({ title: 'Quiz', course: 'Course', totalMarks: 0, dueDate: '2026-02-30' })
  });
  assert.equal(assessment.status, 422);
  assert.ok((await assessment.json()).details.includes('dueDate must be a valid YYYY-MM-DD date'));
});

test('failed updates do not overwrite the existing record', async t => {
  const { baseUrl } = await startServer(t);
  const created = await request(baseUrl, '/api/courses', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Java', category: 'Programming', instructor: 'A Rao',
      level: 'Beginner', status: 'Active'
    })
  });
  const record = await created.json();
  const failed = await request(baseUrl, '/api/courses/' + record.id, {
    method: 'PUT', body: JSON.stringify({ level: 'Expert' })
  });
  assert.equal(failed.status, 422);
  const current = await (await request(baseUrl, '/api/courses')).json();
  assert.equal(current[0].level, 'Beginner');
});

test('unknown collections, missing records, and unsupported methods are explicit', async t => {
  const { baseUrl } = await startServer(t);
  assert.equal((await request(baseUrl, '/api/unknown')).status, 404);
  assert.equal((await request(baseUrl, '/api/courses/missing', { method: 'DELETE' })).status, 404);
  assert.equal((await request(baseUrl, '/api/courses', { method: 'PATCH' })).status, 405);
  assert.equal((await request(baseUrl, '/api/courses/one/two')).status, 404);
});

test('JSON endpoints reject non-JSON bodies and malformed JSON', async t => {
  const { baseUrl } = await startServer(t);
  const unsupported = await fetch(baseUrl + '/api/courses', {
    method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'hello'
  });
  assert.equal(unsupported.status, 415);
  const malformed = await fetch(baseUrl + '/api/courses', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad'
  });
  assert.equal(malformed.status, 400);
});

test('data endpoint returns all supported collections', async t => {
  const { baseUrl } = await startServer(t);
  const response = await request(baseUrl, '/api/data');
  const data = await response.json();
  assert.deepEqual(Object.keys(data).sort(), ['assessments', 'courses', 'students']);
});

test('configured CORS policy reflects only its allowed origin', async t => {
  const { baseUrl } = await startServer(t, { allowedOrigin: 'https://learn.example' });
  const allowed = await fetch(baseUrl + '/api/health', { headers: { Origin: 'https://learn.example' } });
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://learn.example');
  const denied = await fetch(baseUrl + '/api/health', { headers: { Origin: 'https://other.example' } });
  assert.equal(denied.headers.get('access-control-allow-origin'), null);
});

test('body size limits reject oversized JSON requests', async t => {
  const { baseUrl } = await startServer(t, { bodyLimit: 128 });
  const response = await request(baseUrl, '/api/courses', {
    method: 'POST',
    body: JSON.stringify({ title: 'x'.repeat(300) })
  });
  assert.equal(response.status, 413);
});

test('CSV export returns a downloadable escaped file', async t => {
  const { baseUrl } = await startServer(t);
  await request(baseUrl, '/api/courses', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Java, Core', category: 'Programming', instructor: 'A Rao',
      level: 'Beginner', status: 'Active'
    })
  });
  const response = await request(baseUrl, '/api/export/courses');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/csv/);
  assert.match(response.headers.get('content-disposition'), /learnsphere-courses\.csv/);
  const csv = await response.text();
  assert.match(csv, /"Java, Core"/);
});

test('CSV import preview does not mutate stored records', async t => {
  const { baseUrl } = await startServer(t);
  const response = await request(baseUrl, '/api/import/courses', {
    method: 'POST',
    body: JSON.stringify({
      csv: 'title,category,instructor,level,status\nData Engineering,Technology,A Rao,Intermediate,Active'
    })
  });
  assert.equal(response.status, 200);
  const preview = await response.json();
  assert.equal(preview.dryRun, true);
  assert.equal(preview.createdCount, 1);
  assert.deepEqual(await (await request(baseUrl, '/api/courses')).json(), []);
});

test('CSV import apply writes only validated rows', async t => {
  const { baseUrl } = await startServer(t);
  const response = await request(baseUrl, '/api/import/courses?dryRun=false', {
    method: 'POST',
    body: JSON.stringify({
      csv: 'title,category,instructor,level,status\nData Engineering,Technology,A Rao,Intermediate,Active'
    })
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.dryRun, false);
  assert.equal(result.createdCount, 1);
  const courses = await (await request(baseUrl, '/api/courses')).json();
  assert.equal(courses.length, 1);
  assert.equal(courses[0].title, 'Data Engineering');
});

test('CSV import rejects invalid rows atomically unless partial apply is explicit', async t => {
  const { baseUrl } = await startServer(t);
  const csv = 'title,category,instructor,level,status\nValid,Technology,A Rao,Beginner,Active\nInvalid,Technology,A Rao,Expert,Active';
  const rejected = await request(baseUrl, '/api/import/courses?dryRun=false', {
    method: 'POST', body: JSON.stringify({ csv })
  });
  assert.equal(rejected.status, 422);
  assert.deepEqual(await (await request(baseUrl, '/api/courses')).json(), []);

  const partial = await request(baseUrl, '/api/import/courses?dryRun=false', {
    method: 'POST', body: JSON.stringify({ csv, allowPartial: true })
  });
  assert.equal(partial.status, 200);
  assert.equal((await partial.json()).createdCount, 1);
  assert.equal((await (await request(baseUrl, '/api/courses')).json()).length, 1);
});

test('authentication can be required explicitly and fails closed when absent', async t => {
  assert.throws(() => createServer({ requireAuthentication: true }), /authenticate callback/);
  const { baseUrl } = await startServer(t, { requireAuthentication: true, authenticate: async () => null });
  const response = await request(baseUrl, '/api/courses');
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, 'AUTHENTICATION_REQUIRED');
});

test('configured role policies allow reads and deny unauthorized writes', async t => {
  const { baseUrl } = await startServer(t, {
    requireAuthentication: true,
    authenticate: async () => ({
      id: 'learner-1', workspaceId: 'workspace-a', roles: ['learner']
    })
  });
  const read = await request(baseUrl, '/api/courses');
  assert.equal(read.status, 200);
  const write = await request(baseUrl, '/api/courses', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Unauthorized', category: 'Technology', instructor: 'A Rao',
      level: 'Beginner', status: 'Active'
    })
  });
  assert.equal(write.status, 403);
  assert.equal((await write.json()).code, 'LEARN_SPHERE_ACCESS_DENIED');
  assert.deepEqual(await (await request(baseUrl, '/api/courses')).json(), []);
});

test('configured administrator policies permit course and learner operations', async t => {
  const { baseUrl } = await startServer(t, {
    authenticate: async () => ({
      id: 'admin-1', workspaceId: 'workspace-a', roles: ['administrator']
    })
  });
  const response = await request(baseUrl, '/api/courses', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Authorized', category: 'Technology', instructor: 'A Rao',
      level: 'Beginner', status: 'Active'
    })
  });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).title, 'Authorized');
});

test('authentication callback errors do not leak internal details', async t => {
  const { baseUrl } = await startServer(t, {
    authenticate: async () => { throw new Error('private token parsing detail'); }
  });
  const response = await request(baseUrl, '/api/data');
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, 'Unable to authenticate this request');
});

test('data quality endpoint returns record diagnostics for the current store', async t => {
  const { baseUrl } = await startServer(t, {
    initialData: {
      courses: [{ id: 'c1', title: 'Java', category: 'Programming', instructor: 'A Rao', level: 'Beginner', status: 'Active' }],
      students: [{ id: 's1', name: 'Aarav', email: 'bad-email', course: 'Missing Course', status: 'Active' }],
      assessments: []
    }
  });
  const response = await request(baseUrl, '/api/data-quality');
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.equal(report.totalRecords, 2);
  assert.equal(report.invalidRecords, 1);
  assert.equal(report.overallScore, 50);
  assert.ok(report.issues.some(issue => issue.code === 'FIELD_INVALID'));
  assert.ok(report.issues.some(issue => issue.code === 'ORPHAN_COURSE_REFERENCE'));
});

test('learner role cannot access administrative data quality reports', async t => {
  const { baseUrl } = await startServer(t, {
    authenticate: async () => ({
      id: 'learner-1', workspaceId: 'workspace-a', roles: ['learner']
    })
  });
  const response = await request(baseUrl, '/api/data-quality');
  assert.equal(response.status, 403);
});

test('learner data export endpoint returns only the requested learner records', async t => {
  const { baseUrl } = await startServer(t, {
    initialData: {
      courses: [],
      students: [
        { id: 'learner-1', name: 'Aarav', email: 'aarav@example.com', course: 'Java', status: 'Active' },
        { id: 'learner-2', name: 'Diya', email: 'diya@example.com', course: 'Python', status: 'Active' }
      ],
      assessments: [],
      attendance: [
        { id: 'att-1', learnerId: 'learner-1', status: 'Present' },
        { id: 'att-2', learnerId: 'learner-2', status: 'Absent' }
      ]
    }
  });
  const response = await request(baseUrl, '/api/learner-export/learner-1');
  assert.equal(response.status, 200);
  const exported = await response.json();
  assert.equal(exported.learnerId, 'learner-1');
  assert.equal(exported.recordCount, 2);
  assert.equal(exported.collections.students[0].email, 'aarav@example.com');
  assert.equal(exported.collections.attendance[0].id, 'att-1');
  assert.equal((await request(baseUrl, '/api/learner-export/missing')).status, 404);
});

test('learner export endpoint enforces learner read permission when auth is configured', async t => {
  const { baseUrl } = await startServer(t, {
    initialData: {
      courses: [],
      students: [{ id: 'learner-1', name: 'Aarav', email: 'aarav@example.com', course: 'Java', status: 'Active' }],
      assessments: []
    },
    authenticate: async () => ({
      id: 'instructor-1', workspaceId: 'workspace-a', roles: ['instructor']
    })
  });
  const response = await request(baseUrl, '/api/learner-export/learner-1');
  assert.equal(response.status, 200);
});
