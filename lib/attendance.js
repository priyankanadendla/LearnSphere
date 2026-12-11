'use strict';
function summarizeAttendance(records) {
  if (!Array.isArray(records)) throw new TypeError('records must be an array');
  let present = 0, absent = 0, excused = 0;
  for (const record of records) {
    if (!record || !['PRESENT', 'ABSENT', 'EXCUSED'].includes(record.status)) throw new TypeError('Each record needs a valid status');
    if (record.status === 'PRESENT') present++;
    else if (record.status === 'ABSENT') absent++;
    else excused++;
  }
  const counted = present + absent;
  return { total: records.length, present, absent, excused, attendancePercentage: counted ? Math.round(present / counted * 10000) / 100 : 0 };
}
module.exports = { summarizeAttendance };
