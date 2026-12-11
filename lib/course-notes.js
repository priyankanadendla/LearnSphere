'use strict';
function createNote({courseId,learnerId,text},idFactory=()=>require('node:crypto').randomUUID(),now=()=>new Date().toISOString()) { if(!courseId||!learnerId||typeof text!=='string'||!text.trim()) throw new TypeError('courseId, learnerId and non-empty text are required'); return {id:idFactory(),courseId:String(courseId),learnerId:String(learnerId),text:text.trim(),createdAt:now(),updatedAt:now()}; }
function updateNote(note,text,now=()=>new Date().toISOString()) { if(!note||typeof text!=='string'||!text.trim()) throw new TypeError('note and non-empty text are required'); return {...note,text:text.trim(),updatedAt:now()}; }
module.exports={createNote,updateNote};
