const test = require('node:test'); const assert = require('node:assert/strict');
const { normalizePagination, paginate } = require('../lib/pagination');
test('pagination defaults invalid values and caps excessive limits', () => { assert.deepEqual(normalizePagination({ page:'0', limit:'999' }), { page:1, limit:100, offset:0 }); });
test('paginate returns stable metadata and the requested slice', () => { assert.deepEqual(paginate([1,2,3,4,5], { page:'2', limit:'2' }), { items:[3,4], page:2, limit:2, total:5, totalPages:3 }); });
