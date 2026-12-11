'use strict';
function summarizeAssessmentScores(attempts) {
  if(!Array.isArray(attempts)) throw new TypeError('attempts must be an array');
  if(attempts.some(a=>!a||!Number.isFinite(a.score)||!Number.isFinite(a.total)||a.total<=0||a.score<0||a.score>a.total)) throw new RangeError('Each attempt needs a valid score and positive total');
  if(!attempts.length) return {attempts:0,averagePercentage:0,highestPercentage:0,lowestPercentage:0,passCount:0,failCount:0};
  const percentages=attempts.map(a=>a.score/a.total*100);
  const average=percentages.reduce((sum,v)=>sum+v,0)/percentages.length;
  const passCount=percentages.filter(v=>v>=40).length;
  return {attempts:attempts.length,averagePercentage:Math.round(average*100)/100,highestPercentage:Math.round(Math.max(...percentages)*100)/100,lowestPercentage:Math.round(Math.min(...percentages)*100)/100,passCount,failCount:attempts.length-passCount};
}
module.exports={summarizeAssessmentScores};
