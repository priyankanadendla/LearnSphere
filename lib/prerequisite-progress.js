'use strict';
function summarizePrerequisiteProgress(required=[], completed=[]) {
 if(!Array.isArray(required)||!Array.isArray(completed)) throw new TypeError('required and completed must be arrays');
 const done=new Set(completed);
 const satisfied=required.filter(id=>done.has(id));
 const missing=required.filter(id=>!done.has(id));
 const total=required.length;
 return {total,satisfied:satisfied.length,missing,percentage:total?Number((satisfied.length/total*100).toFixed(2)):100,ready:missing.length===0};
}
module.exports={summarizePrerequisiteProgress};