'use strict';
function validateBulkEnrollment(learnerIds, courseCapacity, alreadyEnrolled = []) {
  if (!Array.isArray(learnerIds) || !Array.isArray(alreadyEnrolled) || !Number.isInteger(courseCapacity) || courseCapacity < 0) throw new TypeError('Invalid enrollment inputs');
  const errors = [];
  const seen = new Set();
  const accepted = [];
  for (const id of learnerIds) {
    if (typeof id !== 'string' || !id.trim()) { errors.push({ id, reason: 'INVALID_LEARNER_ID' }); continue; }
    if (seen.has(id) || alreadyEnrolled.includes(id)) { errors.push({ id, reason: 'DUPLICATE_ENROLLMENT' }); continue; }
    seen.add(id); accepted.push(id);
  }
  const available = Math.max(0, courseCapacity - alreadyEnrolled.length);
  const approved = accepted.slice(0, available);
  for (const id of accepted.slice(available)) errors.push({ id, reason: 'COURSE_CAPACITY_REACHED' });
  return { approved, rejected: errors, remainingCapacity: available - approved.length };
}
module.exports = { validateBulkEnrollment };
