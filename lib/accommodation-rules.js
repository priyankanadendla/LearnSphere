'use strict';
function validateAccommodation(input={}) { const errors=[]; if(!input.learnerId) errors.push('learnerId is required'); if(!input.assessmentId) errors.push('assessmentId is required'); if(!Number.isFinite(input.extraMinutes)||input.extraMinutes<0) errors.push('extraMinutes must be a non-negative number'); if(input.extraMinutes>180) errors.push('extraMinutes cannot exceed 180'); return {valid:errors.length===0,errors}; }
module.exports={validateAccommodation};
