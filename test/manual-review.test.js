'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {transitionReview}=require('../lib/manual-review');
test('moves pending review into review',()=>assert.equal(transitionReview({id:'r1',status:'PENDING'},'IN_REVIEW','teacher','t').status,'IN_REVIEW'));
test('allows review decision from in-review state',()=>assert.equal(transitionReview({status:'IN_REVIEW'},'APPROVED','teacher').status,'APPROVED'));
test('rejects invalid transitions',()=>assert.throws(()=>transitionReview({status:'PENDING'},'APPROVED','teacher'),/invalid/));
test('requires an actor',()=>assert.throws(()=>transitionReview({status:'PENDING'},'IN_REVIEW',''),TypeError));
