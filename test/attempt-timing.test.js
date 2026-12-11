'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {getAttemptTiming}=require('../lib/attempt-timing');
test('calculates remaining attempt time',()=>assert.deepEqual(getAttemptTiming({startedAt:'2026-12-11T10:00:00Z',durationMinutes:30,now:Date.parse('2026-12-11T10:10:00Z')}),{deadline:'2026-12-11T10:30:00.000Z',remainingSeconds:1200,expired:false}));
test('marks attempts expired at deadline',()=>assert.equal(getAttemptTiming({startedAt:'2026-12-11T10:00:00Z',durationMinutes:30,now:Date.parse('2026-12-11T10:30:00Z')}).expired,true));
test('rejects invalid duration',()=>assert.throws(()=>getAttemptTiming({startedAt:'2026-12-11',durationMinutes:0}),TypeError));
