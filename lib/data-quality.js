'use strict';

const { validateCourse, validateStudent, validateAssessment } = require('./validation');

const SCHEMAS = Object.freeze({
  courses: {
    fields: ['title', 'category', 'instructor', 'level', 'status'],
    validate: validateCourse,
    key: record => [record.title, record.category].map(value => String(value || '').trim().toLowerCase()).join('|')
  },
  students: {
    fields: ['name', 'email', 'course', 'status'],
    validate: validateStudent,
    key: record => String(record.email || '').trim().toLowerCase()
  },
  assessments: {
    fields: ['title', 'course', 'dueDate', 'totalMarks'],
    validate: validateAssessment,
    key: record => [record.title, record.course].map(value => String(value || '').trim().toLowerCase()).join('|')
  }
});

function isPresent(value) {
  return value !== null && value !== undefined && String(value).trim() !== '';
}

function profileDataQuality(data, options = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('data must be an object containing application collections');
  }
  const maxIssues = options.maxIssues === undefined ? 1000 : options.maxIssues;
  if (!Number.isInteger(maxIssues) || maxIssues < 1 || maxIssues > 10000) {
    throw new RangeError('maxIssues must be an integer between 1 and 10000');
  }

  const issues = [];
  const collectionSummaries = {};
  const recordIssues = new Map();
  let totalRecords = 0;
  let validRecords = 0;
  let duplicateCount = 0;
  let orphanCount = 0;

  function addIssue(collection, index, record, code, message, field) {
    const key = collection + ':' + index;
    recordIssues.set(key, (recordIssues.get(key) || 0) + 1);
    if (issues.length < maxIssues) {
      issues.push({
        collection,
        recordId: record && record.id != null ? String(record.id) : null,
        row: index + 1,
        code,
        message,
        ...(field ? { field } : {})
      });
    }
    if (code.startsWith('DUPLICATE')) duplicateCount += 1;
    if (code.startsWith('ORPHAN')) orphanCount += 1;
  }

  for (const [collection, schema] of Object.entries(SCHEMAS)) {
    const records = data[collection];
    if (!Array.isArray(records)) {
      collectionSummaries[collection] = {
        recordCount: 0,
        validRecordCount: 0,
        invalidRecordCount: 0,
        completeness: Object.fromEntries(schema.fields.map(field => [field, 0])),
        statusDistribution: {}
      };
      if (issues.length < maxIssues) {
        issues.push({
          collection,
          recordId: null,
          row: null,
          code: 'COLLECTION_MISSING',
          message: 'Collection must be an array'
        });
      }
      continue;
    }

    totalRecords += records.length;
    const fieldCounts = Object.fromEntries(schema.fields.map(field => [field, 0]));
    const statusDistribution = {};
    const seenKeys = new Map();
    const seenIds = new Map();
    let collectionValid = 0;

    records.forEach((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        addIssue(collection, index, null, 'INVALID_RECORD', 'Record must be an object');
        return;
      }
      for (const field of schema.fields) {
        if (isPresent(record[field])) fieldCounts[field] += 1;
      }
      const validationErrors = schema.validate(record);
      for (const message of validationErrors) {
        const field = message.split(' ')[0];
        addIssue(collection, index, record, 'FIELD_INVALID', message, field);
      }
      if (record.id != null) {
        const id = String(record.id);
        if (seenIds.has(id)) {
          addIssue(collection, index, record, 'DUPLICATE_ID', 'Record identifier is duplicated', 'id');
        } else {
          seenIds.set(id, index);
        }
      }
      const key = schema.key(record);
      if (key.replace(/\|/g, '') !== '') {
        if (seenKeys.has(key)) {
          addIssue(collection, index, record, 'DUPLICATE_NATURAL_KEY',
            'A record with the same natural key already exists');
        } else {
          seenKeys.set(key, index);
        }
      }
      if (validationErrors.length === 0 && !recordIssues.has(collection + ':' + index)) {
        collectionValid += 1;
      }
    });

    collectionSummaries[collection] = {
      recordCount: records.length,
      validRecordCount: collectionValid,
      invalidRecordCount: records.length - collectionValid,
      completeness: Object.fromEntries(schema.fields.map(field => [
        field,
        records.length ? Math.round(fieldCounts[field] / records.length * 10000) / 100 : null
      ])),
      statusDistribution: records.reduce((counts, record) => {
        const status = record && record.status ? String(record.status) : '(missing)';
        counts[status] = (counts[status] || 0) + 1;
        return counts;
      }, {})
    };
    validRecords += collectionValid;
  }

  const courseTitles = new Set(
    (Array.isArray(data.courses) ? data.courses : [])
      .filter(course => course && isPresent(course.title))
      .map(course => String(course.title).trim().toLowerCase())
  );
  for (const collection of ['students', 'assessments']) {
    const records = Array.isArray(data[collection]) ? data[collection] : [];
    records.forEach((record, index) => {
      if (record && isPresent(record.course) &&
          !courseTitles.has(String(record.course).trim().toLowerCase())) {
        const wasValid = !recordIssues.has(collection + ':' + index);
        addIssue(collection, index, record, 'ORPHAN_COURSE_REFERENCE',
          'Course reference does not match a course in the catalog', 'course');
        const summary = collectionSummaries[collection];
        if (wasValid && summary) {
          summary.validRecordCount -= 1;
          summary.invalidRecordCount += 1;
          validRecords -= 1;
        }
      }
    });
  }

  const invalidRecords = totalRecords - validRecords;
  const recommendations = [];
  const codes = new Set(issues.map(issue => issue.code));
  if (codes.has('FIELD_INVALID')) recommendations.push('Correct missing or invalid required fields before using these records.');
  if (codes.has('DUPLICATE_ID') || codes.has('DUPLICATE_NATURAL_KEY')) recommendations.push('Review duplicate identifiers and natural keys; retain the authoritative record.');
  if (codes.has('ORPHAN_COURSE_REFERENCE')) recommendations.push('Create the referenced course or correct the learner and assessment course values.');
  if (codes.has('COLLECTION_MISSING')) recommendations.push('Restore missing collections before running imports or reports.');
  if (codes.has('INVALID_RECORD')) recommendations.push('Replace non-object collection entries with valid records.');
  return {
    totalRecords,
    validRecords,
    invalidRecords,
    issueCount: issues.length,
    issuesTruncated: issues.length >= maxIssues,
    duplicateCount,
    orphanCount,
    overallScore: totalRecords ? Math.round(validRecords / totalRecords * 10000) / 100 : null,
    collectionSummaries,
    recommendations,
    issues
  };
}

function compareDataQualityReports(previous, current) {
  for (const [name, report] of [['previous', previous], ['current', current]]) {
    if (!report || typeof report !== 'object' ||
        !Number.isFinite(report.totalRecords) ||
        !Number.isFinite(report.invalidRecords) ||
        !Number.isFinite(report.issueCount) ||
        !(report.overallScore === null || Number.isFinite(report.overallScore)) ||
        !report.collectionSummaries || typeof report.collectionSummaries !== 'object') {
      throw new TypeError(name + ' must be a valid data quality report');
    }
  }
  const scoreDelta = !Number.isFinite(previous.overallScore) || !Number.isFinite(current.overallScore)
    ? null : Math.round((current.overallScore - previous.overallScore) * 100) / 100;
  const invalidRecordDelta = current.invalidRecords - previous.invalidRecords;
  const issueDelta = current.issueCount - previous.issueCount;
  const collections = {};
  const regressions = [];
  const improvements = [];
  const names = new Set([
    ...Object.keys(previous.collectionSummaries),
    ...Object.keys(current.collectionSummaries)
  ]);

  for (const name of names) {
    const before = previous.collectionSummaries[name] || {
      recordCount: 0, validRecordCount: 0, invalidRecordCount: 0, completeness: {}
    };
    const after = current.collectionSummaries[name] || {
      recordCount: 0, validRecordCount: 0, invalidRecordCount: 0, completeness: {}
    };
    const completeness = {};
    const fields = new Set([
      ...Object.keys(before.completeness || {}),
      ...Object.keys(after.completeness || {})
    ]);
    for (const field of fields) {
      const oldValue = before.completeness?.[field] ?? null;
      const newValue = after.completeness?.[field] ?? null;
      completeness[field] = {
        previous: oldValue,
        current: newValue,
        delta: oldValue === null || newValue === null
          ? null : Math.round((newValue - oldValue) * 100) / 100
      };
      if (completeness[field].delta !== null && completeness[field].delta < 0) {
        regressions.push({ collection: name, metric: 'completeness', field, delta: completeness[field].delta });
      } else if (completeness[field].delta !== null && completeness[field].delta > 0) {
        improvements.push({ collection: name, metric: 'completeness', field, delta: completeness[field].delta });
      }
    }
    const invalidDelta = after.invalidRecordCount - before.invalidRecordCount;
    if (invalidDelta > 0) regressions.push({ collection: name, metric: 'invalidRecordCount', delta: invalidDelta });
    if (invalidDelta < 0) improvements.push({ collection: name, metric: 'invalidRecordCount', delta: invalidDelta });
    collections[name] = {
      recordCountDelta: after.recordCount - before.recordCount,
      validRecordDelta: after.validRecordCount - before.validRecordCount,
      invalidRecordDelta: invalidDelta,
      completeness
    };
  }

  const direction = regressions.length && !improvements.length
    ? 'REGRESSED'
    : improvements.length && !regressions.length
      ? 'IMPROVED'
      : regressions.length && improvements.length ? 'MIXED' : 'UNCHANGED';
  return {
    direction,
    scoreDelta,
    invalidRecordDelta,
    issueDelta,
    collections,
    regressions,
    improvements
  };
}

module.exports = { SCHEMAS, profileDataQuality, compareDataQualityReports };
