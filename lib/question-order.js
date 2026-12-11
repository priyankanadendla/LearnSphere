'use strict';
function orderQuestions(questions=[], questionIds=[]) {
 if(!Array.isArray(questions)||!Array.isArray(questionIds)) throw new TypeError('questions and questionIds must be arrays');
 const byId=new Map(questions.filter(q=>q&&q.id!==undefined).map(q=>[String(q.id),q]));
 const ordered=[];const missing=[];
 for(const id of questionIds){const key=String(id);if(byId.has(key)) ordered.push(byId.get(key));else missing.push(key);}
 return {ordered,missing};
}
module.exports={orderQuestions};