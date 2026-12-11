'use strict';
function normalizeTags(tags=[]) { return [...new Set(tags.filter(x=>typeof x==='string').map(x=>x.trim().toLowerCase()).filter(Boolean))].sort(); }
function filterByTags(questions=[], required=[], mode='all') { const wanted=normalizeTags(required); if(!wanted.length) return [...questions]; return questions.filter(q=>{const tags=normalizeTags(q.tags); return mode==='any'?wanted.some(t=>tags.includes(t)):wanted.every(t=>tags.includes(t));}); }
module.exports={normalizeTags,filterByTags};
