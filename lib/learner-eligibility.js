'use strict';
function checkLearnerEligibility(learner, course) {
 const reasons=[];
 if(!learner||typeof learner!=='object') reasons.push('learner details are required');
 if(!course||typeof course!=='object') reasons.push('course details are required');
 if(reasons.length) return {eligible:false,reasons};
 const level=Number(learner.level);
 const minimum=Number(course.minimumLevel||0);
 if(!Number.isFinite(level)||level<0) reasons.push('learner level is invalid');
 else if(level<minimum) reasons.push('minimum course level not met');
 if(Array.isArray(course.prerequisites)) {
  const completed=new Set(Array.isArray(learner.completedCourses)?learner.completedCourses:[]);
  for(const id of course.prerequisites) if(!completed.has(id)) reasons.push('missing prerequisite: '+id);
 }
 return {eligible:reasons.length===0,reasons};
}
module.exports={checkLearnerEligibility};