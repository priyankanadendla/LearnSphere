'use strict';
function calculateLearningStreak(activityDates, today=new Date().toISOString().slice(0,10)) {
  if(!Array.isArray(activityDates)||!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new TypeError('activityDates and ISO today date are required');
  const dates=new Set(activityDates.map(value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))) throw new TypeError('Activity dates must be ISO calendar dates');return value;}));
  const cursor=new Date(today+'T00:00:00Z');
  if(!Number.isFinite(cursor.getTime())) throw new TypeError('today must be a valid calendar date');
  let current=0;
  while(dates.has(cursor.toISOString().slice(0,10))){current++;cursor.setUTCDate(cursor.getUTCDate()-1);}
  let longest=0,run=0;
  const sorted=[...dates].sort();
  for(let i=0;i<sorted.length;i++){if(i===0||Date.parse(sorted[i]+'T00:00:00Z')-Date.parse(sorted[i-1]+'T00:00:00Z')===86400000)run++;else run=1;longest=Math.max(longest,run);}
  return {currentStreak:current,longestStreak:longest,activeDays:dates.size};
}
module.exports={calculateLearningStreak};
