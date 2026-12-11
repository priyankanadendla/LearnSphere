'use strict';
function summarizeRatings(ratings = []) {
 if (!Array.isArray(ratings)) throw new TypeError('ratings must be an array');
 const valid=ratings.filter(n=>Number.isFinite(n)&&n>=1&&n<=5);
 const count=valid.length;
 const average=count?Number((valid.reduce((a,b)=>a+b,0)/count).toFixed(2)):0;
 const distribution={1:0,2:0,3:0,4:0,5:0};
 for(const n of valid) distribution[n]++;
 return {count,average,distribution};
}
module.exports={summarizeRatings};