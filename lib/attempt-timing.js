'use strict';
function getAttemptTiming({ startedAt, durationMinutes, now=Date.now() }) {
  const start=Date.parse(startedAt);
  if (!Number.isFinite(start) || !Number.isFinite(durationMinutes) || durationMinutes<=0 || !Number.isFinite(now)) throw new TypeError('Valid startedAt, positive durationMinutes, and now are required');
  const deadline=start+durationMinutes*60000;
  const remainingMs=Math.max(0,deadline-now);
  return { deadline:new Date(deadline).toISOString(), remainingSeconds:Math.ceil(remainingMs/1000), expired:now>=deadline };
}
module.exports={getAttemptTiming};
