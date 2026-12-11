'use strict';
function buildLeaderboard(learners) {
  if (!Array.isArray(learners)) throw new TypeError('learners must be an array');
  const normalized=learners.map((learner,index)=>{
    if (!learner || typeof learner.name!=='string' || !learner.name.trim() || !Number.isFinite(learner.points) || learner.points<0) throw new TypeError('Each learner needs a name and non-negative points');
    return { name:learner.name.trim(), points:learner.points, originalIndex:index };
  });
  normalized.sort((a,b)=>b.points-a.points || a.originalIndex-b.originalIndex);
  return normalized.map((learner,index)=>({rank:index+1,name:learner.name,points:learner.points}));
}
module.exports={buildLeaderboard};
