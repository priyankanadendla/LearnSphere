'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {deduplicateLearningEvents}=require('../lib/event-deduplication');
test('keeps first event for each identifier',()=>{const a={eventId:'1',type:'VIEW'},b={eventId:'1',type:'VIEW'},c={eventId:'2',type:'COMPLETE'}; const r=deduplicateLearningEvents([a,b,c]); assert.deepEqual(r.unique,[a,c]); assert.deepEqual(r.duplicates,[b]); assert.equal(r.removedCount,1);});
test('supports alternate keys and rejects missing identifiers',()=>{assert.equal(deduplicateLearningEvents([{id:1}], 'id').unique.length,1); assert.throws(()=>deduplicateLearningEvents([{}]));});
