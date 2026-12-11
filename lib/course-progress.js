'use strict';
function calculateCourseProgress(modules) {
  if (!Array.isArray(modules)) throw new TypeError('modules must be an array');
  if (modules.some(m => !m || typeof m.completed !== 'boolean')) throw new TypeError('Each module must have a completed boolean');
  const completed = modules.filter(m => m.completed).length;
  return { totalModules: modules.length, completedModules: completed, remainingModules: modules.length - completed, percentage: modules.length ? Math.round(completed / modules.length * 100) : 0, isComplete: modules.length > 0 && completed === modules.length };
}
module.exports = { calculateCourseProgress };
