'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseCsv, prepareCsvImport, applyCsvImport
} = require('../lib/csv-import');

const courses = [{ id: 'course-1', title: 'Java, Core', category: 'Programming', instructor: 'A Rao', level: 'Beginner', status: 'Active' }];
const base = { courses, students: [], assessments: [] };

test('parses quoted delimiters, escaped quotes, and embedded newlines', () => {
  const result = parseCsv('name,notes\r\nAarav,"Uses, commas"\r\nDiya,"Said ""hello""\nand left"\r\n');
  assert.deepEqual(result.headers, ['name', 'notes']);
  assert.equal(result.records[0].values.notes, 'Uses, commas');
  assert.equal(result.records[1].values.notes, 'Said "hello"\nand left');
  assert.equal(result.records[1].line, 3);
});

test('supports a byte-order mark and alternate delimiters', () => {
  const result = parseCsv('\uFEFFname;email\nAarav;aarav@example.com', { delimiter: ';' });
  assert.deepEqual(result.headers, ['name', 'email']);
  assert.equal(result.records[0].values.name, 'Aarav');
});

test('rejects malformed quoting, duplicate headers, and empty headers', () => {
  assert.throws(() => parseCsv('name,note\nA,"unfinished'), /unterminated/);
  assert.throws(() => parseCsv('name,Name\nA,B'), /unique/);
  assert.throws(() => parseCsv(',email\nA,B'), /empty/);
});

test('enforces configured row limits', () => {
  assert.throws(() => parseCsv('a\n1\n2\n3', { maxRows: 2 }), /row limit/);
});

test('reports missing import headers without creating operations', () => {
  const plan = prepareCsvImport({
    collection: 'courses',
    csv: 'title,category\nJava,Programming',
    existingData: base
  });
  assert.equal(plan.invalidRows, 1);
  assert.deepEqual(plan.missingHeaders, ['instructor', 'level', 'status']);
  assert.equal(plan.operations.length, 0);
});

test('validates course rows and prepares a dry-run create plan', () => {
  const plan = prepareCsvImport({
    collection: 'courses',
    csv: 'title,category,instructor,level,status\n"Data Engineering",Technology,"A Rao",Intermediate,Active',
    existingData: base
  });
  assert.equal(plan.totalRows, 1);
  assert.equal(plan.validRows, 1);
  assert.equal(plan.createdCount, 1);
  assert.equal(plan.invalidRows, 0);
  assert.equal(plan.operations[0].type, 'create');
});

test('maps source headers into canonical fields', () => {
  const plan = prepareCsvImport({
    collection: 'students',
    csv: 'Learner,Email,Course,State\nAarav,aarav@example.com,"Java, Core",Active',
    mapping: { name: 'Learner', email: 'Email', course: 'Course', status: 'State' },
    existingData: base
  });
  assert.equal(plan.invalidRows, 0);
  assert.equal(plan.operations[0].record.name, 'Aarav');
});

test('rejects unknown course references in student and assessment imports', () => {
  const student = prepareCsvImport({
    collection: 'students',
    csv: 'name,email,course,status\nAarav,aarav@example.com,Unknown,Active',
    existingData: base
  });
  const assessment = prepareCsvImport({
    collection: 'assessments',
    csv: 'title,course,dueDate,totalMarks\nQuiz,Unknown,2026-12-20,50',
    existingData: base
  });
  assert.equal(student.invalidRows, 1);
  assert.equal(assessment.invalidRows, 1);
});

test('duplicate natural keys can be skipped, rejected, or replaced', () => {
  const existing = {
    ...base,
    courses: [...courses]
  };
  const csv = 'title,category,instructor,level,status\n"Java, Core",Programming,"New Instructor",Advanced,Active';
  const skipped = prepareCsvImport({ collection: 'courses', csv, existingData: existing });
  const rejected = prepareCsvImport({ collection: 'courses', csv, existingData: existing, duplicateStrategy: 'reject' });
  const replaced = prepareCsvImport({ collection: 'courses', csv, existingData: existing, duplicateStrategy: 'replace' });
  assert.equal(skipped.skippedCount, 1);
  assert.equal(rejected.invalidRows, 1);
  assert.equal(replaced.updatedCount, 1);
  assert.equal(replaced.operations[0].record.id, 'course-1');
  assert.equal(replaced.operations[0].record.instructor, 'New Instructor');
});

test('duplicates inside one file are reported rather than silently merged', () => {
  const plan = prepareCsvImport({
    collection: 'courses',
    csv: 'title,category,instructor,level,status\nJava,Programming,A Rao,Beginner,Active\nJava,Programming,B Rao,Advanced,Active',
    existingData: base
  });
  assert.equal(plan.createdCount, 1);
  assert.equal(plan.invalidRows, 1);
  assert.equal(plan.errors[0].code, 'DUPLICATE_IN_FILE');
});

test('atomic apply rejects invalid plans and leaves input data untouched', () => {
  const plan = prepareCsvImport({
    collection: 'courses',
    csv: 'title,category,instructor,level,status\nJava,Programming,A Rao,Expert,Active',
    existingData: base
  });
  assert.throws(() => applyCsvImport(base, plan), error => error.code === 'IMPORT_VALIDATION_FAILED');
  assert.equal(base.courses.length, 1);
});

test('partial apply is explicit and reports rejected rows', () => {
  const plan = prepareCsvImport({
    collection: 'courses',
    csv: 'title,category,instructor,level,status\nData Engineering,Technology,A Rao,Intermediate,Active\nBad,Technology,A Rao,Expert,Active',
    existingData: base
  });
  const result = applyCsvImport(base, plan, { allowPartial: true });
  assert.equal(result.data.courses.length, 2);
  assert.equal(result.report.invalidRows, 1);
  assert.equal(result.report.createdCount, 1);
  assert.equal(base.courses.length, 1);
});

test('rejects unsupported collections and duplicate strategies', () => {
  assert.throws(() => prepareCsvImport({ collection: 'users', csv: '' }), /Unsupported/);
  assert.throws(() => prepareCsvImport({
    collection: 'courses', csv: '', duplicateStrategy: 'merge'
  }), /duplicateStrategy/);
});
