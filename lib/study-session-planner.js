'use strict';
function planStudySessions(topics, availableMinutes, sessionMinutes = 25) {
  if (!Array.isArray(topics) || topics.some(t => typeof t !== 'string' || !t.trim())) throw new TypeError('Topics must be non-empty strings');
  if (!Number.isInteger(availableMinutes) || availableMinutes < 0 || !Number.isInteger(sessionMinutes) || sessionMinutes <= 0) throw new TypeError('Time values must be valid positive integers');
  const slots = Math.floor(availableMinutes / sessionMinutes);
  const selected = topics.slice(0, slots);
  return { sessions: selected.map((topic, index) => ({ number: index + 1, topic, durationMinutes: sessionMinutes })), scheduled: selected.length, unscheduled: topics.slice(selected.length), usedMinutes: selected.length * sessionMinutes, remainingMinutes: availableMinutes - selected.length * sessionMinutes };
}
module.exports = { planStudySessions };
