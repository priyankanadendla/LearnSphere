'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {compareContentVersions}=require('../lib/content-version');
test('compares semantic content versions',()=>{assert.equal(compareContentVersions('1.2.9','1.3.0'),1); assert.equal(compareContentVersions('2.0.0','1.9.9'),-1); assert.equal(compareContentVersions('1.0.0','1.0.0'),0);});
test('rejects malformed versions',()=>{assert.throws(()=>compareContentVersions('1.0','1.0.1'));});
