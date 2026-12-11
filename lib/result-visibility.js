'use strict';
function canViewResult({published=false,learnerId,ownerId,role='LEARNER',allowInstructor=false}={}) { if(role==='ADMIN') return true; if(role==='INSTRUCTOR') return allowInstructor===true; return published===true && !!learnerId && learnerId===ownerId; }
module.exports={canViewResult};
