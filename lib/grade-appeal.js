'use strict';
const TRANSITIONS = { SUBMITTED: ['UNDER_REVIEW','WITHDRAWN'], UNDER_REVIEW: ['APPROVED','REJECTED'], APPROVED: [], REJECTED: [], WITHDRAWN: [] };
function transitionGradeAppeal(currentStatus, nextStatus) {
  if (!Object.prototype.hasOwnProperty.call(TRANSITIONS, currentStatus) || !Object.prototype.hasOwnProperty.call(TRANSITIONS, nextStatus)) throw new TypeError('Unknown grade appeal status');
  if (!TRANSITIONS[currentStatus].includes(nextStatus)) throw new Error('Invalid grade appeal status transition');
  return { previousStatus: currentStatus, status: nextStatus, terminal: TRANSITIONS[nextStatus].length === 0 };
}
module.exports = { transitionGradeAppeal, GRADE_APPEAL_TRANSITIONS: TRANSITIONS };
