'use strict';
function summarizePrerequisiteImpact(courseId, courses) {
  if (typeof courseId !== 'string' || !courseId.trim() || !Array.isArray(courses)) throw new TypeError('Course id and course list are required');
  const dependents = courses.filter(course => course && Array.isArray(course.prerequisites) && course.prerequisites.includes(courseId)).map(course => course.id);
  return { courseId, dependentCourseIds:dependents, dependentCount:dependents.length, isBlockingOtherCourses:dependents.length > 0 };
}
module.exports = { summarizePrerequisiteImpact };
