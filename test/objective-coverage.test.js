'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateObjectiveCoverage } = require('../lib/objective-coverage');

test('calculates coverage using unique objective identifiers', () => {
  assert.deepEqual(calculateObjectiveCoverage([{id:'a'},{id:'b'},{id:'c'}], ['a','c']), { total:3, covered:2, uncovered:1, percentage:67, coveredIds:['a','c'] });
});
test('handles empty objectives and rejects duplicate ids', () => {
  assert.equal(calculateObjectiveCoverage([]).percentage, 0);
  assert.throws(() => calculateObjectiveCoverage([{id:'a'},{id:'a'}]));
});
