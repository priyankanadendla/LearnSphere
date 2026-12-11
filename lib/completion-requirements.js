'use strict';
function evaluateCourseCompletion({ requiredLessons, completedLessonIds = [], passingAssessment = false, attendancePercentage = 0, minimumAttendance = 0 }) {
  if (!Array.isArray(requiredLessons) || !Array.isArray(completedLessonIds) || typeof passingAssessment !== 'boolean' || ![attendancePercentage, minimumAttendance].every(Number.isFinite) || attendancePercentage < 0 || attendancePercentage > 100 || minimumAttendance < 0 || minimumAttendance > 100) throw new TypeError('Invalid course completion inputs');
  if (requiredLessons.some(id => typeof id !== 'string' || !id.trim())) throw new TypeError('Required lesson ids must be non-empty strings');
  const completed = new Set(completedLessonIds);
  const missingLessons = [...new Set(requiredLessons)].filter(id => !completed.has(id));
  const checks = { lessonsComplete: missingLessons.length === 0, assessmentPassed: passingAssessment, attendanceMet: attendancePercentage >= minimumAttendance };
  return { eligible: Object.values(checks).every(Boolean), checks, missingLessons, attendanceShortfall: Math.max(0, minimumAttendance - attendancePercentage) };
}
module.exports = { evaluateCourseCompletion };
