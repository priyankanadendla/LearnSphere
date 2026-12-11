'use strict';
function getAvailableLearningItems(items, completedIds=[]) {
  if (!Array.isArray(items) || !Array.isArray(completedIds)) throw new TypeError('items and completedIds must be arrays');
  const completed=new Set(completedIds);
  return items.filter(item=>{
    if (!item || typeof item.id!=='string' || !Array.isArray(item.prerequisites)) throw new TypeError('Each item needs an id and prerequisites array');
    return !completed.has(item.id) && item.prerequisites.every(id=>completed.has(id));
  }).map(item=>item.id);
}
module.exports={getAvailableLearningItems};
