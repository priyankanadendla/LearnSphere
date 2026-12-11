'use strict';
function estimateLearningPathDuration(lessons=[]) {
 if(!Array.isArray(lessons)) throw new TypeError('lessons must be an array');
 let totalMinutes=0;const invalid=[];
 lessons.forEach((lesson,index)=>{
  const minutes=Number(lesson&&lesson.durationMinutes);
  if(!Number.isFinite(minutes)||minutes<0) invalid.push(index);
  else totalMinutes+=minutes;
 });
 return {lessonCount:lessons.length,totalMinutes,estimatedHours:Number((totalMinutes/60).toFixed(2)),invalidLessonIndexes:invalid};
}
module.exports={estimateLearningPathDuration};