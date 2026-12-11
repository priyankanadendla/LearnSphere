'use strict';
function checkEnrollmentCapacity(course, enrolledCount) {
 if(!course||typeof course!=='object') return {available:false,remaining:0,reason:'course is required'};
 const capacity=Number(course.capacity),count=Number(enrolledCount);
 if(!Number.isInteger(capacity)||capacity<0||!Number.isInteger(count)||count<0) throw new RangeError('capacity and enrolled count must be non-negative integers');
 const remaining=Math.max(0,capacity-count);
 return {available:remaining>0,remaining,reason:remaining>0?null:'course is full'};
}
module.exports={checkEnrollmentCapacity};