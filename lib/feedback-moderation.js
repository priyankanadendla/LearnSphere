'use strict';
function moderateFeedback(feedback) {
 if(!feedback||typeof feedback!=='object') return {approved:false,reason:'feedback is required'};
 if(typeof feedback.comment!=='string'||!feedback.comment.trim()) return {approved:false,reason:'comment is required'};
 if(feedback.reported===true) return {approved:false,reason:'feedback has been reported'};
 if(feedback.status==='removed') return {approved:false,reason:'feedback has been removed'};
 const maxLength=Number.isInteger(feedback.maxLength)?feedback.maxLength:2000;
 if(feedback.comment.length>maxLength) return {approved:false,reason:'comment exceeds maximum length'};
 return {approved:true,reason:null};
}
module.exports={moderateFeedback};