'use strict';
function validateLessonSequence(lessons = []) {
 if(!Array.isArray(lessons)) throw new TypeError('lessons must be an array');
 const errors=[]; const seen=new Set();
 lessons.forEach((lesson,index)=>{
  if(!lesson||typeof lesson.id!=='string'||!lesson.id.trim()){errors.push('lesson at index '+index+' has no id');return;}
  if(seen.has(lesson.id)) errors.push('duplicate lesson id: '+lesson.id);
  seen.add(lesson.id);
  if(!Number.isInteger(lesson.order)||lesson.order<1) errors.push('lesson '+lesson.id+' has invalid order');
 });
 const orders=lessons.filter(x=>x&&Number.isInteger(x.order)).map(x=>x.order);
 if(new Set(orders).size!==orders.length) errors.push('lesson orders must be unique');
 return {valid:errors.length===0,errors};
}
module.exports={validateLessonSequence};