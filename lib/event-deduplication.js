'use strict';
function deduplicateLearningEvents(events, key = 'eventId') {
  if (!Array.isArray(events) || typeof key !== 'string' || !key) throw new TypeError('Events and a key field are required');
  const seen = new Set(), unique = [], duplicates = [];
  for (const event of events) {
    if (!event || typeof event !== 'object' || Array.isArray(event) || event[key] == null) throw new TypeError('Every event must contain the deduplication key');
    if (seen.has(event[key])) duplicates.push(event); else { seen.add(event[key]); unique.push(event); }
  }
  return { unique, duplicates, removedCount: duplicates.length };
}
module.exports = { deduplicateLearningEvents };
