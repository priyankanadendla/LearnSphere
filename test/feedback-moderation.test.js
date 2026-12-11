'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {moderateFeedback}=require('../lib/feedback-moderation');
test('approves valid feedback',()=>assert.deepEqual(moderateFeedback({comment:'Helpful course'}),{approved:true,reason:null}));
test('rejects reported and empty feedback',()=>{assert.equal(moderateFeedback({comment:'Issue',reported:true}).approved,false);assert.equal(moderateFeedback({comment:' '}).approved,false);});
test('enforces configured comment length',()=>assert.equal(moderateFeedback({comment:'long comment',maxLength:4}).approved,false));