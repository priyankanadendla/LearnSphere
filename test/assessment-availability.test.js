'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {checkAssessmentAvailability}=require('../lib/assessment-availability');
const now=new Date('2026-12-11T10:00:00Z');
test('allows assessment inside its availability window',()=>assert.equal(checkAssessmentAvailability({startsAt:'2026-12-11T09:00:00Z',endsAt:'2026-12-11T11:00:00Z'},now).available,true));
test('blocks before and after the window',()=>{assert.equal(checkAssessmentAvailability({startsAt:'2026-12-11T11:00:00Z',endsAt:'2026-12-11T12:00:00Z'},now).available,false);assert.equal(checkAssessmentAvailability({startsAt:'2026-12-11T08:00:00Z',endsAt:'2026-12-11T09:00:00Z'},now).available,false);});
test('rejects invalid windows',()=>assert.equal(checkAssessmentAvailability({startsAt:'bad',endsAt:'bad'},now).available,false));