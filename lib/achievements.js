'use strict';
const MILESTONES = [{id:'FIRST_COURSE',courses:1},{id:'FIVE_COURSES',courses:5},{id:'TEN_COURSES',courses:10}];
function getCourseAchievements(completedCourses, existingIds = []) {
  if (!Number.isInteger(completedCourses) || completedCourses < 0 || !Array.isArray(existingIds)) throw new TypeError('Invalid achievement inputs');
  const existing = new Set(existingIds);
  return MILESTONES.filter(item => completedCourses >= item.courses && !existing.has(item.id)).map(item => ({...item, awardedAtCourseCount:completedCourses}));
}
module.exports = { getCourseAchievements, COURSE_MILESTONES:MILESTONES };
