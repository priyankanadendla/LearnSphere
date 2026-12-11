'use strict';
function canPublishResults(assessment, now = new Date()) {
 if(!assessment||typeof assessment!=='object') return {allowed:false,reason:'assessment is required'};
 if(assessment.status==='cancelled') return {allowed:false,reason:'assessment is cancelled'};
 if(assessment.resultsPublished===true) return {allowed:false,reason:'results are already published'};
 const end=new Date(assessment.endsAt);
 if(!Number.isFinite(end.getTime())) return {allowed:false,reason:'valid assessment end date is required'};
 if(!(now instanceof Date)||!Number.isFinite(now.getTime())) throw new TypeError('now must be a valid Date');
 if(now<end) return {allowed:false,reason:'assessment has not ended'};
 return {allowed:true,reason:null};
}
module.exports={canPublishResults};