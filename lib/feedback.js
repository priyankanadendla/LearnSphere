'use strict';
function summarizeCourseFeedback(entries) {
  if (!Array.isArray(entries)) throw new TypeError('entries must be an array');
  if (entries.some(e=>!e || !Number.isInteger(e.rating) || e.rating<1 || e.rating>5)) throw new RangeError('Each feedback rating must be an integer from 1 to 5');
  const counts={1:0,2:0,3:0,4:0,5:0};
  for(const entry of entries) counts[entry.rating]++;
  const total=entries.length, sum=entries.reduce((n,e)=>n+e.rating,0);
  return { total, averageRating:total?Math.round(sum/total*100)/100:0, counts };
}
module.exports={summarizeCourseFeedback};
