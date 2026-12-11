'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {planStudySessions}=require('../lib/study-session-planner');
test('schedules topics within available time',()=>{const r=planStudySessions(['Java','DBMS','OS'],55,25); assert.equal(r.scheduled,2); assert.deepEqual(r.unscheduled,['OS']); assert.equal(r.remainingMinutes,5);});
test('validates time and topic inputs',()=>{assert.throws(()=>planStudySessions(['Java'],-1)); assert.throws(()=>planStudySessions([' '],30));});
