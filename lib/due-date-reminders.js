'use strict';

function getDueDateReminder(dueAt, now = new Date(), thresholdsHours = [24, 3]) {
  const due = new Date(dueAt);
  const current = new Date(now);
  if (!Number.isFinite(due.getTime()) || !Number.isFinite(current.getTime())) throw new TypeError('Valid dates are required');
  if (!Array.isArray(thresholdsHours) || thresholdsHours.some(value => !Number.isFinite(value) || value < 0)) throw new TypeError('Thresholds must be non-negative hours');
  const hoursRemaining = (due.getTime() - current.getTime()) / 3600000;
  if (hoursRemaining <= 0) return { status: 'OVERDUE', hoursRemaining };
  const threshold = [...thresholdsHours].sort((a, b) => a - b).find(value => hoursRemaining <= value);
  return { status: threshold === undefined ? 'SCHEDULED' : 'DUE_SOON', hoursRemaining, matchedThresholdHours: threshold ?? null };
}

module.exports = { getDueDateReminder };
