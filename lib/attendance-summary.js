'use strict';
function summarizeAttendance(records = []) {
  if (!Array.isArray(records)) throw new TypeError('records must be an array');
  const valid = records.filter(r => r && (r.status === 'present' || r.status === 'absent' || r.status === 'late'));
  const present = valid.filter(r => r.status === 'present').length;
  const late = valid.filter(r => r.status === 'late').length;
  const absent = valid.filter(r => r.status === 'absent').length;
  const total = valid.length;
  return { total, present, late, absent, attendanceRate: total ? Number(((present + late) / total * 100).toFixed(2)) : 0 };
}
module.exports = { summarizeAttendance };