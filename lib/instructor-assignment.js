'use strict';
function validateInstructorAssignment(instructorId, courseIds, maxCourses = 5) {
  if (typeof instructorId !== 'string' || !instructorId.trim() || !Array.isArray(courseIds) || !Number.isInteger(maxCourses) || maxCourses < 0) throw new TypeError('Invalid instructor assignment input');
  const unique = [...new Set(courseIds.filter(id => typeof id === 'string' && id.trim()))];
  const invalidCount = unique.length !== courseIds.length;
  return { valid: !invalidCount && unique.length <= maxCourses, instructorId, assignedCourses: unique, rejectedCount: courseIds.length - unique.length, limit: maxCourses, remainingSlots: Math.max(0, maxCourses - unique.length) };
}
module.exports = { validateInstructorAssignment };
