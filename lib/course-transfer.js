'use strict';
function validateTransfer({fromCourse,toCourse,enrollmentStatus,completed=false}) { const errors=[]; if(!fromCourse||!toCourse) errors.push('source and destination courses are required'); if(fromCourse&&toCourse&&fromCourse===toCourse) errors.push('destination must differ from source'); if(enrollmentStatus!=='ACTIVE') errors.push('only active enrollments can be transferred'); if(completed) errors.push('completed enrollments cannot be transferred'); return {valid:errors.length===0,errors}; }
module.exports={validateTransfer};
