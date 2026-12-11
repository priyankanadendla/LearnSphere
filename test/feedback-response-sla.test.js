'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {evaluateFeedbackResponse}=require('../lib/feedback-response-sla');
test('classifies completed responses against target',()=>{assert.equal(evaluateFeedbackResponse('2026-01-01T00:00Z','2026-01-02T00:00Z').status,'WITHIN_TARGET'); assert.equal(evaluateFeedbackResponse('2026-01-01T00:00Z','2026-01-04T00:00Z').status,'BREACHED');});
test('rejects response timestamps before submission',()=>{assert.throws(()=>evaluateFeedbackResponse('2026-01-02','2026-01-01'),RangeError);});
