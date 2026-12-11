'use strict';
function getGradeBand(score, scale=[{min:90,grade:'A'},{min:80,grade:'B'},{min:70,grade:'C'},{min:60,grade:'D'},{min:0,grade:'F'}]) {
 if(!Number.isFinite(score)||score<0||score>100) throw new RangeError('score must be between 0 and 100');
 if(!Array.isArray(scale)||!scale.length) throw new TypeError('scale must be a non-empty array');
 const sorted=[...scale].sort((a,b)=>b.min-a.min);
 const match=sorted.find(x=>Number.isFinite(x.min)&&score>=x.min);
 return match?match.grade:null;
}
module.exports={getGradeBand};