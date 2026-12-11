'use strict';
const REVIEW_STATUSES=new Set(['PENDING','IN_REVIEW','APPROVED','REJECTED']);
function transitionReview(review,nextStatus,actor,at=new Date().toISOString()) { if(!review||!REVIEW_STATUSES.has(review.status)||!REVIEW_STATUSES.has(nextStatus)) throw new TypeError('valid review and status are required'); const allowed={PENDING:['IN_REVIEW'],IN_REVIEW:['APPROVED','REJECTED'],APPROVED:[],REJECTED:['IN_REVIEW']}; if(!allowed[review.status].includes(nextStatus)) throw new Error('invalid review status transition'); if(!actor) throw new TypeError('actor is required'); return {...review,status:nextStatus,updatedBy:String(actor),updatedAt:at}; }
module.exports={REVIEW_STATUSES,transitionReview};
