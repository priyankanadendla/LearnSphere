'use strict';
function canArchiveCourse(course) {
 const reasons=[];
 if(!course||typeof course!=='object') return {allowed:false,reasons:['course is required']};
 if(course.status==='archived') reasons.push('course is already archived');
 if(course.status==='active' && course.activeEnrollments>0) reasons.push('active enrollments must be completed or transferred');
 if(course.hasPendingAssessments===true) reasons.push('pending assessments must be resolved');
 return {allowed:reasons.length===0,reasons};
}
module.exports={canArchiveCourse};