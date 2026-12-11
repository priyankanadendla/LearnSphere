'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {summarizeFeedbackSentiment}=require('../lib/feedback-metrics');
test('calculates feedback sentiment rates',()=>{const r=summarizeFeedbackSentiment([{sentiment:'POSITIVE'},{sentiment:'POSITIVE'},{sentiment:'NEGATIVE'},{sentiment:'NEUTRAL'}]); assert.equal(r.positiveRate,50); assert.equal(r.negativeRate,25);});
test('handles empty feedback and invalid labels',()=>{assert.equal(summarizeFeedbackSentiment([]).total,0); assert.throws(()=>summarizeFeedbackSentiment([{sentiment:'MIXED'}]));});
