'use strict';

const { validateCourse, validateStudent, validateAssessment } = require('./validation');

const COLLECTION_FIELDS = Object.freeze({
  courses: ['title', 'category', 'instructor', 'level', 'status'],
  students: ['name', 'email', 'course', 'status'],
  assessments: ['title', 'course', 'dueDate', 'totalMarks']
});
const VALIDATORS = Object.freeze({
  courses: validateCourse,
  students: validateStudent,
  assessments: validateAssessment
});

function parseCsv(source, options = {}) {
  if (typeof source !== 'string') throw new TypeError('CSV source must be a string');
  const delimiter = options.delimiter || ',';
  if (typeof delimiter !== 'string' || delimiter.length !== 1 || delimiter === '"') {
    throw new TypeError('delimiter must be a single non-quote character');
  }
  const maxRows = Number.isInteger(options.maxRows) && options.maxRows > 0
    ? options.maxRows : 50000;
  const text = source.charCodeAt(0) === 0xFEFF ? source.slice(1) : source;
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let rowStartLine = 1;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
        if (char === '\n') line += 1;
        else if (char === '\r' && text[index + 1] !== '\n') line += 1;
      }
      continue;
    }
    if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      row.push(field);
      field = '';
      rows.push({ values: row, line: rowStartLine });
      row = [];
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      line += 1;
      rowStartLine = line;
      if (rows.length > maxRows + 1) throw new RangeError('CSV exceeds the configured row limit');
    } else {
      field += char;
    }
  }
  if (quoted) throw new SyntaxError('CSV contains an unterminated quoted field');
  if (field.length || row.length || text.length === 0 || !/[\r\n]$/.test(text)) {
    row.push(field);
    rows.push({ values: row, line: rowStartLine });
  }
  if (rows.length > maxRows + 1) throw new RangeError('CSV exceeds the configured row limit');
  if (!rows.length) return { headers: [], records: [] };

  const headers = rows.shift().values.map(value => value.trim());
  if (headers.some(header => !header)) throw new SyntaxError('CSV headers cannot be empty');
  const normalizedHeaders = headers.map(header => header.toLowerCase());
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) {
    throw new SyntaxError('CSV headers must be unique');
  }
  const records = rows.filter(item => item.values.some(value => value.trim() !== '')).map(item => {
    const values = {};
    headers.forEach((header, index) => {
      values[header] = item.values[index] === undefined ? '' : item.values[index];
    });
    return { line: item.line, values };
  });
  return { headers, records };
}

function naturalKey(collection, record) {
  if (collection === 'students') return String(record.email || '').trim().toLowerCase();
  if (collection === 'courses') {
    return [record.title, record.category].map(value => String(value || '').trim().toLowerCase()).join('|');
  }
  return [record.title, record.course].map(value => String(value || '').trim().toLowerCase()).join('|');
}

function prepareCsvImport(options = {}) {
  const { collection, csv, existingData = {}, mapping = {} } = options;
  if (!Object.hasOwn(COLLECTION_FIELDS, collection)) {
    throw new RangeError('Unsupported import collection');
  }
  const duplicateStrategy = options.duplicateStrategy || 'skip';
  if (!['skip', 'replace', 'reject'].includes(duplicateStrategy)) {
    throw new RangeError('duplicateStrategy must be skip, replace, or reject');
  }
  const parsed = parseCsv(csv, options);
  const fields = COLLECTION_FIELDS[collection];
  const missingHeaders = fields.filter(field => {
    const sourceHeader = mapping[field] || field;
    return !parsed.headers.includes(sourceHeader);
  });
  if (missingHeaders.length) {
    return {
      collection, totalRows: parsed.records.length, validRows: 0,
      invalidRows: parsed.records.length, createdCount: 0,
      updatedCount: 0, skippedCount: 0, missingHeaders,
      errors: [{ line: 1, code: 'MISSING_HEADERS', fields: missingHeaders }],
      operations: []
    };
  }

  const current = Array.isArray(existingData[collection]) ? existingData[collection] : [];
  const existingByKey = new Map(current.map((record, index) => [naturalKey(collection, record), index]));
  const seen = new Set();
  const errors = [];
  const operations = [];
  let skippedCount = 0;

  for (const item of parsed.records) {
    const record = {};
    for (const field of fields) {
      const header = mapping[field] || field;
      const raw = item.values[header];
      record[field] = field === 'totalMarks' && raw !== '' ? Number(raw) : String(raw ?? '').trim();
    }
    const rowErrors = VALIDATORS[collection](record);
    if (collection === 'students' && record.course &&
        !((existingData.courses || []).some(course => course.title === record.course))) {
      rowErrors.push('course does not match an existing course title');
    }
    if (collection === 'assessments' && record.course &&
        !((existingData.courses || []).some(course => course.title === record.course))) {
      rowErrors.push('course does not match an existing course title');
    }
    if (rowErrors.length) {
      errors.push({ line: item.line, code: 'ROW_VALIDATION_FAILED', fields: rowErrors });
      continue;
    }

    const key = naturalKey(collection, record);
    if (seen.has(key)) {
      errors.push({ line: item.line, code: 'DUPLICATE_IN_FILE', fields: ['duplicate natural key in CSV'] });
      continue;
    }
    seen.add(key);
    const existingIndex = existingByKey.get(key);
    if (existingIndex !== undefined) {
      if (duplicateStrategy === 'reject') {
        errors.push({ line: item.line, code: 'EXISTING_RECORD', fields: ['record already exists'] });
      } else if (duplicateStrategy === 'skip') {
        skippedCount += 1;
      } else {
        operations.push({
          type: 'update',
          index: existingIndex,
          record: { ...current[existingIndex], ...record, id: current[existingIndex].id },
          line: item.line
        });
      }
    } else {
      operations.push({ type: 'create', record, line: item.line });
    }
  }

  const createdCount = operations.filter(operation => operation.type === 'create').length;
  const updatedCount = operations.filter(operation => operation.type === 'update').length;
  return {
    collection,
    totalRows: parsed.records.length,
    validRows: parsed.records.length - errors.length,
    invalidRows: errors.length,
    createdCount,
    updatedCount,
    skippedCount,
    missingHeaders: [],
    errors,
    operations
  };
}

function applyCsvImport(data, plan, options = {}) {
  if (!data || typeof data !== 'object' || !Array.isArray(data[plan.collection])) {
    throw new TypeError('target data must contain the import collection');
  }
  if (plan.invalidRows > 0 && options.allowPartial !== true) {
    const error = new Error('Import contains invalid rows; no records were changed');
    error.code = 'IMPORT_VALIDATION_FAILED';
    error.report = plan;
    throw error;
  }
  const next = {
    ...data,
    [plan.collection]: [...data[plan.collection]]
  };
  for (const operation of plan.operations) {
    if (operation.type === 'create') next[plan.collection].push({ ...operation.record });
    else if (operation.type === 'update') {
      next[plan.collection][operation.index] = { ...operation.record };
    }
  }
  return {
    data: next,
    report: {
      collection: plan.collection,
      totalRows: plan.totalRows,
      validRows: plan.validRows,
      invalidRows: plan.invalidRows,
      createdCount: plan.createdCount,
      updatedCount: plan.updatedCount,
      skippedCount: plan.skippedCount,
      applied: true
    }
  };
}

module.exports = {
  COLLECTION_FIELDS,
  parseCsv,
  naturalKey,
  prepareCsvImport,
  applyCsvImport
};
