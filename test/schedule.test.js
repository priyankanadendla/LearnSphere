'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {findScheduleConflicts}=require('../lib/schedule');
const session=(id,start,end)=>({id,startsAt:start,endsAt:end});
test('finds overlapping sessions',()=>assert.deepEqual(findScheduleConflicts([session('a','2026-12-11T09:00:00Z','2026-12-11T10:00:00Z'),session('b','2026-12-11T09:30:00Z','2026-12-11T10:30:00Z')]),[{firstId:'a',secondId:'b'}]));
test('allows sessions that touch but do not overlap',()=>assert.deepEqual(findScheduleConflicts([session('a','2026-12-11T09:00:00Z','2026-12-11T10:00:00Z'),session('b','2026-12-11T10:00:00Z','2026-12-11T11:00:00Z')]),[]));
test('rejects invalid time ranges',()=>assert.throws(()=>findScheduleConflicts([session('a','2026-12-11T10:00:00Z','2026-12-11T09:00:00Z')]),TypeError));
