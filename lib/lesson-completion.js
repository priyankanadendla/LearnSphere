'use strict';
function isLessonComplete(progress) {
  if (!progress || typeof progress !== 'object') return false;
  const required = Number(progress.requiredMinutes);
  const watched = Number(progress.watchedMinutes);
  const hasAssessment = progress.assessmentRequired === true;
  const assessmentPassed = progress.assessmentPassed === true;
  if (!Number.isFinite(required) || required < 0 || !Number.isFinite(watched) || watched < 0) return false;
  return watched >= required && (!hasAssessment || assessmentPassed);
}
module.exports = { isLessonComplete };