'use strict';
const DEFAULT_FIELDS=['name','email','education','timezone'];
function scoreProfileCompleteness(profile, fields=DEFAULT_FIELDS) {
 if(!profile||typeof profile!=='object'||Array.isArray(profile)) throw new TypeError('profile must be an object');
 if(!Array.isArray(fields)||fields.length===0) throw new TypeError('fields must be a non-empty array');
 const missing=fields.filter(key=>profile[key]===undefined||profile[key]===null||String(profile[key]).trim()==='');
 const completed=fields.length-missing.length;
 return {completed,total:fields.length,percentage:Number((completed/fields.length*100).toFixed(2)),missing};
}
module.exports={scoreProfileCompleteness,DEFAULT_FIELDS};