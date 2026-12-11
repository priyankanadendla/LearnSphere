'use strict';
function buildStudyReminderSchedule(startAt, intervalDays, occurrences) {
  const start = new Date(startAt);
  if (!Number.isFinite(start.getTime()) || !Number.isInteger(intervalDays) || intervalDays < 1 || !Number.isInteger(occurrences) || occurrences < 0 || occurrences > 365) throw new TypeError('Invalid reminder schedule');
  return Array.from({length:occurrences},(_,index)=>new Date(start.getTime()+index*intervalDays*86400000).toISOString());
}
module.exports = { buildStudyReminderSchedule };
