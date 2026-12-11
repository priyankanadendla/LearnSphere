'use strict';
function matchesAudience(learner,criteria={}) { if(criteria.courseId && !((learner.courseIds||[]).includes(criteria.courseId))) return false; if(criteria.cohortId && learner.cohortId!==criteria.cohortId) return false; if(criteria.status && learner.status!==criteria.status) return false; return true; }
function selectAudience(learners=[],criteria={}) { return learners.filter(x=>matchesAudience(x,criteria)); }
module.exports={matchesAudience,selectAudience};
