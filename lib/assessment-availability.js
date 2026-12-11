'use strict';
function checkAssessmentAvailability(assessment, now=new Date()) {
 if(!assessment||typeof assessment!=='object') return {available:false,reason:'assessment is required'};
 if(!(now instanceof Date)||!Number.isFinite(now.getTime())) throw new TypeError('now must be a valid Date');
 const start=new Date(assessment.startsAt),end=new Date(assessment.endsAt);
 if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start) return {available:false,reason:'assessment window is invalid'};
 if(now<start) return {available:false,reason:'assessment has not started'};
 if(now>end) return {available:false,reason:'assessment has ended'};
 if(assessment.status==='disabled') return {available:false,reason:'assessment is disabled'};
 return {available:true,reason:null};
}
module.exports={checkAssessmentAvailability};