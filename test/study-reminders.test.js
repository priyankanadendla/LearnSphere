'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {buildStudyReminderSchedule}=require('../lib/study-reminders');
test('builds predictable recurring reminder dates',()=>{assert.deepEqual(buildStudyReminderSchedule('2026-01-01T00:00:00Z',2,3),['2026-01-01T00:00:00.000Z','2026-01-03T00:00:00.000Z','2026-01-05T00:00:00.000Z']);});
test('allows no occurrences and rejects invalid intervals',()=>{assert.deepEqual(buildStudyReminderSchedule('2026-01-01',1,0),[]); assert.throws(()=>buildStudyReminderSchedule('2026-01-01',0,2));});
