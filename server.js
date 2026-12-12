'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { JsonStore } = require('./lib/json-store');
const { validateCourse, validateStudent, validateAssessment } = require('./lib/validation');
const { COLLECTION_FIELDS, prepareCsvImport, applyCsvImport } = require('./lib/csv-import');
const { toCsv } = require('./lib/csv-export');
const { createPrincipal, evaluatePolicy } = require('./lib/access-control');
const { profileDataQuality } = require('./lib/data-quality');
const { exportLearnerData } = require('./lib/learner-data-privacy');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_FILE = path.join(ROOT, 'data.json');
const PORT = Number(process.env.PORT) || 4100;
const BODY_LIMIT = 1024 * 1024;
const SEED = Object.freeze({
  courses: [
    { id: 'c1', title: 'Java Programming Fundamentals', category: 'Programming', instructor: 'Ananya Rao', level: 'Beginner', status: 'Active' },
    { id: 'c2', title: 'Web Development with React', category: 'Development', instructor: 'Rahul Kumar', level: 'Intermediate', status: 'Active' }
  ],
  students: [
    { id: 's1', name: 'Aarav Sharma', email: 'aarav@example.com', course: 'Java Programming Fundamentals', status: 'Active' },
    { id: 's2', name: 'Diya Reddy', email: 'diya@example.com', course: 'Web Development with React', status: 'Active' }
  ],
  assessments: [
    { id: 'a1', title: 'Java Basics Quiz', course: 'Java Programming Fundamentals', dueDate: '2026-12-20', totalMarks: 50 }
  ]
});
const COLLECTIONS = Object.freeze({
  courses: { validate: validateCourse },
  students: { validate: validateStudent },
  assessments: { validate: validateAssessment }
});
const STATIC_FILES = Object.freeze({
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8']
});

function send(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    ...headers
  });
  res.end(body);
}

function sendError(res, status, code, message, details, headers = {}) {
  const payload = { error: message, code };
  if (details !== undefined) payload.details = details;
  return send(res, status, payload, headers);
}

function readBody(req, limit = BODY_LIMIT) {
  const declaredLength = Number(req.headers['content-length']);
  if (Number.isFinite(declaredLength) && declaredLength > limit) {
    req.resume();
    return Promise.reject(Object.assign(new Error('Request body exceeds the allowed size'), {
      statusCode: 413,
      code: 'BODY_TOO_LARGE'
    }));
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];
    req.on('data', chunk => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > limit) {
        tooLarge = true;
        reject(Object.assign(new Error('Request body exceeds the allowed size'), {
          statusCode: 413,
          code: 'BODY_TOO_LARGE'
        }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) return;
      if (size === 0) return resolve({});
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        return reject(Object.assign(new Error('Content-Type must be application/json'), {
          statusCode: 415,
          code: 'UNSUPPORTED_MEDIA_TYPE'
        }));
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Request body must contain valid JSON'), {
          statusCode: 400,
          code: 'INVALID_JSON'
        }));
      }
    });
    req.on('error', reject);
  });
}

function validateRecord(collection, record) {
  const errors = COLLECTIONS[collection].validate(record);
  if (errors.length) {
    const error = new Error('Record validation failed');
    error.statusCode = 422;
    error.code = 'VALIDATION_FAILED';
    error.details = errors;
    throw error;
  }
}

function createServer(options = {}) {
  const dataFile = options.dataFile || DATA_FILE;
  const store = options.store || new JsonStore(dataFile, {
    initialData: options.initialData || SEED,
    validate: data => Object.keys(COLLECTIONS).every(key => Array.isArray(data[key]))
  });
  const bodyLimit = options.bodyLimit || BODY_LIMIT;
  const allowedOrigin = options.allowedOrigin || null;
  const authenticate = options.authenticate;
  const requireAuthentication = options.requireAuthentication === true;
  if (requireAuthentication && typeof authenticate !== 'function') {
    throw new TypeError('authenticate callback is required when requireAuthentication is enabled');
  }

  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    const corsHeaders = {};
    if (allowedOrigin && origin === allowedOrigin) {
      corsHeaders['Access-Control-Allow-Origin'] = allowedOrigin;
      corsHeaders.Vary = 'Origin';
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        ...corsHeaders,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, If-Match',
        'Access-Control-Max-Age': '600'
      });
      return res.end();
    }

    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      return sendError(res, 400, 'INVALID_URL', 'Request URL is invalid', undefined, corsHeaders);
    }

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return send(res, 200, { status: 'ok', app: 'LearnSphere' }, corsHeaders);
    }

    let principal = null;
    if (url.pathname.startsWith('/api/')) {
      if (typeof authenticate === 'function') {
        try {
          const identity = await authenticate(req);
          if (!identity) {
            return sendError(res, 401, 'AUTHENTICATION_REQUIRED', 'Valid authentication is required', undefined, corsHeaders);
          }
          principal = createPrincipal(identity);
        } catch {
          return sendError(res, 401, 'AUTHENTICATION_FAILED', 'Unable to authenticate this request', undefined, corsHeaders);
        }
      } else if (requireAuthentication) {
        return sendError(res, 503, 'AUTHENTICATION_NOT_CONFIGURED', 'Authentication provider is not configured', undefined, corsHeaders);
      }
    }

    const authorize = action => {
      if (!principal) return null;
      const decision = evaluatePolicy({ principal, action });
      if (!decision.allowed) {
        sendError(res, 403, 'LEARN_SPHERE_ACCESS_DENIED',
          'Access denied: ' + decision.reason, decision, corsHeaders);
        return true;
      }
      return false;
    };

    if (url.pathname.startsWith('/api/')) {
      const parts = url.pathname.split('/').filter(Boolean);
      const collection = parts[1];
      let id = parts[2];
      if (id) {
        try {
          id = decodeURIComponent(id);
        } catch {
          return sendError(res, 400, 'INVALID_ID', 'Resource identifier is invalid', undefined, corsHeaders);
        }
      }
      if (parts.length > 3) {
        return sendError(res, 404, 'ROUTE_NOT_FOUND', 'API route was not found', undefined, corsHeaders);
      }
      if (collection === 'data' && parts.length === 2 && req.method === 'GET') {
        const denied = authorize('report:read');
        if (denied) return denied;
        try {
          const data = await store.read();
          return send(res, 200, data, corsHeaders);
        } catch {
          return sendError(res, 500, 'STORE_READ_FAILED', 'Unable to read application data', undefined, corsHeaders);
        }
      }
      if (collection === 'data-quality' && parts.length === 2 && req.method === 'GET') {
        const denied = authorize('report:read');
        if (denied) return denied;
        try {
          const data = await store.read();
          return send(res, 200, profileDataQuality(data), corsHeaders);
        } catch {
          return sendError(res, 500, 'DATA_QUALITY_FAILED', 'Unable to profile application data', undefined, corsHeaders);
        }
      }
      if (collection === 'learner-export' && parts.length === 3 && req.method === 'GET') {
        const denied = authorize('learner:read');
        if (denied) return denied;
        try {
          const data = await store.read();
          const exported = exportLearnerData(data, id);
          if (exported.recordCount === 0) {
            return sendError(res, 404, 'LEARNER_NOT_FOUND', 'No learner records were found for this identifier', undefined, corsHeaders);
          }
          return send(res, 200, exported, corsHeaders);
        } catch {
          return sendError(res, 500, 'LEARNER_EXPORT_FAILED', 'Unable to export learner data', undefined, corsHeaders);
        }
      }
      if (collection === 'export' && parts.length === 3 && req.method === 'GET') {
        const denied = authorize('report:export');
        if (denied) return denied;
        const target = id;
        if (!Object.hasOwn(COLLECTIONS, target)) {
          return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Unknown export collection', undefined, corsHeaders);
        }
        try {
          const data = await store.read();
          const csv = toCsv(data[target], COLLECTION_FIELDS[target]);
          res.writeHead(200, {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Length': Buffer.byteLength(csv),
            'Content-Disposition': 'attachment; filename="learnsphere-' + target + '.csv"',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            ...corsHeaders
          });
          return res.end(csv);
        } catch {
          return sendError(res, 500, 'EXPORT_FAILED', 'Unable to export collection', undefined, corsHeaders);
        }
      }
      if (collection === 'import' && parts.length === 3 && req.method === 'POST') {
        const target = id;
        const importActions = { courses: 'course:create', students: 'learner:create', assessments: 'assessment:create' };
        const denied = authorize(importActions[target]);
        if (denied) return denied;
        if (!Object.hasOwn(COLLECTIONS, target)) {
          return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Unknown import collection', undefined, corsHeaders);
        }
        try {
          const body = await readBody(req, bodyLimit);
          if (!body || typeof body.csv !== 'string') {
            return sendError(res, 400, 'INVALID_IMPORT', 'Request must include a CSV string', undefined, corsHeaders);
          }
          const data = await store.read();
          const plan = prepareCsvImport({
            collection: target,
            csv: body.csv,
            existingData: data,
            mapping: body.mapping || {},
            duplicateStrategy: body.duplicateStrategy || 'skip',
            delimiter: body.delimiter,
            maxRows: body.maxRows
          });
          const dryRun = url.searchParams.get('dryRun') !== 'false';
          if (dryRun) return send(res, 200, { dryRun: true, ...plan }, corsHeaders);
          let report;
          await store.update(current => {
            const freshPlan = prepareCsvImport({
              collection: target,
              csv: body.csv,
              existingData: current,
              mapping: body.mapping || {},
              duplicateStrategy: body.duplicateStrategy || 'skip',
              delimiter: body.delimiter,
              maxRows: body.maxRows
            });
            const applied = applyCsvImport(current, freshPlan, { allowPartial: body.allowPartial === true });
            report = applied.report;
            return applied.data;
          });
          return send(res, 200, { dryRun: false, ...report }, corsHeaders);
        } catch (error) {
          if (error.code === 'IMPORT_VALIDATION_FAILED') {
            return sendError(res, 422, error.code, error.message, error.report, corsHeaders);
          }
          if (error.statusCode) {
            return sendError(res, error.statusCode, error.code || 'IMPORT_FAILED',
              error.message, error.details, corsHeaders);
          }
          if (error instanceof SyntaxError || error instanceof TypeError || error instanceof RangeError) {
            return sendError(res, 400, 'INVALID_IMPORT', error.message, undefined, corsHeaders);
          }
          return sendError(res, 500, 'IMPORT_FAILED', 'Unable to import collection', undefined, corsHeaders);
        }
      }
      if (!Object.hasOwn(COLLECTIONS, collection)) {
        return sendError(res, 404, 'RESOURCE_NOT_FOUND', 'Unknown resource collection', undefined, corsHeaders);
      }
      const actions = {
        courses: { GET: 'course:read', POST: 'course:create', PUT: 'course:update', DELETE: 'course:archive' },
        students: { GET: 'learner:read', POST: 'learner:create', PUT: 'learner:update', DELETE: 'learner:deactivate' },
        assessments: { GET: 'assessment:read', POST: 'assessment:create', PUT: 'assessment:update', DELETE: 'assessment:update' }
      };
      const requiredAction = actions[collection][req.method];
      if (requiredAction) {
        const denied = authorize(requiredAction);
        if (denied) return denied;
      }
      if (req.method === 'GET' && !id) {
        try {
          const data = await store.read();
          return send(res, 200, data[collection], corsHeaders);
        } catch {
          return sendError(res, 500, 'STORE_READ_FAILED', 'Unable to read application data', undefined, corsHeaders);
        }
      }
      if (!['POST', 'PUT', 'DELETE'].includes(req.method)) {
        return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Method not allowed', undefined, {
          ...corsHeaders,
          Allow: id ? 'GET, PUT, DELETE, OPTIONS' : 'GET, POST, OPTIONS'
        });
      }
      if ((req.method === 'POST' && id) || (req.method !== 'POST' && !id)) {
        return sendError(res, 400, 'INVALID_ROUTE', 'Resource identifier does not match the requested operation', undefined, corsHeaders);
      }

      try {
        if (req.method === 'DELETE') {
          let removed = false;
          await store.update(data => {
            const index = data[collection].findIndex(item => item.id === id);
            if (index >= 0) {
              data[collection].splice(index, 1);
              removed = true;
            }
          });
          if (!removed) return sendError(res, 404, 'RECORD_NOT_FOUND', 'Record not found', undefined, corsHeaders);
          return send(res, 200, { ok: true, id }, corsHeaders);
        }

        const body = await readBody(req, bodyLimit);
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return sendError(res, 400, 'INVALID_RECORD', 'Request body must be a JSON object', undefined, corsHeaders);
        }
        let saved;
        await store.update(data => {
          if (req.method === 'POST') {
            const record = { ...body, id: crypto.randomUUID() };
            validateRecord(collection, record);
            data[collection].unshift(record);
            saved = record;
            return;
          }
          const index = data[collection].findIndex(item => item.id === id);
          if (index < 0) {
            const error = new Error('Record not found');
            error.statusCode = 404;
            error.code = 'RECORD_NOT_FOUND';
            throw error;
          }
          const record = { ...data[collection][index], ...body, id };
          validateRecord(collection, record);
          data[collection][index] = record;
          saved = record;
        });
        return send(res, req.method === 'POST' ? 201 : 200, saved, corsHeaders);
      } catch (error) {
        if (error.statusCode) {
          return sendError(res, error.statusCode, error.code || 'REQUEST_FAILED',
            error.message, error.details, corsHeaders);
        }
        if (error.code === 'REVISION_CONFLICT') {
          return sendError(res, 409, error.code, 'Data changed during the operation', undefined, corsHeaders);
        }
        return sendError(res, 500, 'STORE_WRITE_FAILED', 'Unable to save application data', undefined, corsHeaders);
      }
    }

    const asset = STATIC_FILES[url.pathname];
    if (!asset || req.method !== 'GET' && req.method !== 'HEAD') {
      return sendError(res, 404, 'NOT_FOUND', 'Resource was not found', undefined, corsHeaders);
    }
    try {
      const file = await fs.readFile(path.join(PUBLIC_DIR, asset[0]));
      res.writeHead(200, {
        'Content-Type': asset[1],
        'Content-Length': file.length,
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Cache-Control': asset[0] === 'index.html' ? 'no-cache' : 'public, max-age=300',
        ...corsHeaders
      });
      return res.end(req.method === 'HEAD' ? undefined : file);
    } catch {
      return sendError(res, 404, 'ASSET_NOT_FOUND', 'Static asset was not found', undefined, corsHeaders);
    }
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, () => console.log('LearnSphere running at http://localhost:' + PORT));
}

module.exports = { createServer, readBody, validateRecord, SEED, BODY_LIMIT };
