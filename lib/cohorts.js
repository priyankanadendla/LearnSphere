'use strict';
function groupLearnersByCohort(learners) {
  if(!Array.isArray(learners)) throw new TypeError('learners must be an array');
  const groups={};
  for(const learner of learners){
    if(!learner||typeof learner.id!=='string'||!learner.id.trim()||typeof learner.cohort!=='string'||!learner.cohort.trim()) throw new TypeError('Each learner needs an id and cohort');
    const key=learner.cohort.trim();
    if(!groups[key]) groups[key]=[];
    groups[key].push(learner.id);
  }
  return groups;
}
module.exports={groupLearnersByCohort};
