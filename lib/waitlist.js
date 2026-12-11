'use strict';
function addToWaitlist(waitlist, learnerId, capacity, enrolledCount) {
  if (!Array.isArray(waitlist) || typeof learnerId!=='string' || !learnerId.trim() || !Number.isInteger(capacity) || capacity<0 || !Number.isInteger(enrolledCount) || enrolledCount<0) throw new TypeError('Valid waitlist, learnerId, capacity, and enrolledCount are required');
  if (enrolledCount<capacity) return { status:'AVAILABLE', waitlist:[...waitlist] };
  if (waitlist.includes(learnerId)) return { status:'ALREADY_WAITLISTED', waitlist:[...waitlist] };
  return { status:'WAITLISTED', waitlist:[...waitlist,learnerId.trim()], position:waitlist.length+1 };
}
function promoteNextLearner(waitlist) {
  if (!Array.isArray(waitlist)) throw new TypeError('waitlist must be an array');
  return waitlist.length ? { learnerId:waitlist[0], remaining:waitlist.slice(1) } : { learnerId:null, remaining:[] };
}
module.exports={addToWaitlist,promoteNextLearner};
