'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {buildCourseFacets}=require('../lib/catalog-facets');
test('counts and sorts catalog categories and levels',()=>{const r=buildCourseFacets([{category:'Tech',level:'Beginner'},{category:'Business',level:'Beginner'},{category:'Tech',level:'Advanced'}]); assert.deepEqual(r.categories,[{value:'Business',count:1},{value:'Tech',count:2}]); assert.deepEqual(r.levels,[{value:'Advanced',count:1},{value:'Beginner',count:2}]);});
test('supports an empty catalog',()=>{assert.equal(buildCourseFacets([]).total,0);});
