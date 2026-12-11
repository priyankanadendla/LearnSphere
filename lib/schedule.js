'use strict';
function findScheduleConflicts(sessions) {
  if (!Array.isArray(sessions)) throw new TypeError('sessions must be an array');
  const normalized=sessions.map((s,i)=>{
    if (!s || typeof s.id!=='string' || !s.id || !Number.isFinite(Date.parse(s.startsAt)) || !Number.isFinite(Date.parse(s.endsAt)) || Date.parse(s.endsAt)<=Date.parse(s.startsAt)) throw new TypeError('Each session needs an id and valid increasing timestamps');
    return {...s,index:i,start:Date.parse(s.startsAt),end:Date.parse(s.endsAt)};
  });
  const conflicts=[];
  for(let i=0;i<normalized.length;i++) for(let j=i+1;j<normalized.length;j++) {
    const a=normalized[i],b=normalized[j];
    if(a.start<b.end && b.start<a.end) conflicts.push({firstId:a.id,secondId:b.id});
  }
  return conflicts;
}
module.exports={findScheduleConflicts};
