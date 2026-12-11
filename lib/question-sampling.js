'use strict';
function sampleQuestions(questions=[],count,seed=1) { if(!Number.isInteger(count)||count<0) throw new RangeError('count must be a non-negative integer'); let state=(Number(seed)>>>0)||1; const items=[...questions]; const random=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;}; for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]];} return items.slice(0,Math.min(count,items.length)); }
module.exports={sampleQuestions};
