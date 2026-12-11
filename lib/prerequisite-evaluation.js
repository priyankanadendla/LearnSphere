'use strict';
function evaluatePrerequisites(required=[],completed=[]) { const done=new Set(completed); const missing=[...new Set(required)].filter(id=>!done.has(id)); return {eligible:missing.length===0,missing,completedCount:required.length-missing.length,totalRequired:required.length}; }
module.exports={evaluatePrerequisites};
