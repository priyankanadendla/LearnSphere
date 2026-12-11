'use strict';
function recordWaiverEvent(waiver, actor, action, at = new Date().toISOString()) {
  if (!waiver || !waiver.id || !actor || !action) throw new TypeError('waiver, actor and action are required');
  return { waiverId: String(waiver.id), actor: String(actor), action: String(action), at };
}
function sortWaiverHistory(events = []) { return [...events].sort((a,b) => Date.parse(a.at)-Date.parse(b.at)); }
module.exports = { recordWaiverEvent, sortWaiverHistory };
