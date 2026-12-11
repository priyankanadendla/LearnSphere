const test = require('node:test'); const assert = require('node:assert/strict');
const { normalizeSearchText, searchRecords, filterByStatus } = require('../lib/search');
const records = [{ title:'Java Programming', instructor:'Ananya', status:'Active' }, { title:'React Basics', instructor:'Rahul', status:'Draft' }];
test('search is case-insensitive, trimmed and supports empty queries', () => { assert.equal(normalizeSearchText('  JAVA '), 'java'); assert.equal(searchRecords(records, ' java ', ['title']).length, 1); assert.equal(searchRecords(records, '', ['title']).length, 2); });
test('status filter preserves records when no status is selected', () => { assert.equal(filterByStatus(records, 'Active').length, 1); assert.equal(filterByStatus(records).length, 2); });
