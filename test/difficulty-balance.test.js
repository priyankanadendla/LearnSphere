'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {summarizeDifficulty}=require('../lib/difficulty-balance');
test('summarizes question counts and percentages',()=>{assert.deepEqual(summarizeDifficulty([{difficulty:'EASY'},{difficulty:'MEDIUM'},{difficulty:'MEDIUM'},{difficulty:'HARD'}]),{total:4,counts:{EASY:1,MEDIUM:2,HARD:1},percentages:{EASY:25,MEDIUM:50,HARD:25}});});
test('handles empty sets and rejects unknown levels',()=>{assert.equal(summarizeDifficulty([]).total,0); assert.throws(()=>summarizeDifficulty([{difficulty:'EXPERT'}]));});
