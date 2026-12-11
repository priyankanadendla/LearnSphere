'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {summarizePrerequisiteImpact}=require('../lib/prerequisite-impact');
test('finds courses blocked by a prerequisite',()=>{const r=summarizePrerequisiteImpact('java',[{id:'spring',prerequisites:['java']},{id:'python',prerequisites:[]}]); assert.deepEqual(r.dependentCourseIds,['spring']); assert.equal(r.isBlockingOtherCourses,true);});
test('returns an empty impact when no course depends on it',()=>{assert.equal(summarizePrerequisiteImpact('x',[]).dependentCount,0);});
