'use strict';
function summarizeActivityByDate(events=[]) {
 if(!Array.isArray(events)) throw new TypeError('events must be an array');
 const counts={};const invalid=[];
 events.forEach((event,index)=>{
  const date=event&&event.date;
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date+'T00:00:00Z'))){invalid.push(index);return;}
  counts[date]=(counts[date]||0)+1;
 });
 return {counts,days:Object.keys(counts).length,totalEvents:Object.values(counts).reduce((a,b)=>a+b,0),invalidEventIndexes:invalid};
}
module.exports={summarizeActivityByDate};