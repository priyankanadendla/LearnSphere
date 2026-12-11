'use strict';
function summarizeResponses(responses = []) { const valid=responses.filter(x=>x && typeof x.rating==='number' && x.rating>=1 && x.rating<=5); if(!valid.length) return {count:0,average:null}; return {count:valid.length,average:Math.round(valid.reduce((s,x)=>s+x.rating,0)/valid.length*100)/100}; }
function needsFollowUp(response, threshold=3) { return !!response && typeof response.rating==='number' && response.rating<=threshold && !response.repliedAt; }
module.exports={summarizeResponses,needsFollowUp};
