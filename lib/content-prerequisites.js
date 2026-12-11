'use strict';
function checkContentAccess(content={},completedItems=[]) { const done=new Set(completedItems); const required=Array.isArray(content.requires)?content.requires:[]; const missing=required.filter(id=>!done.has(id)); return {allowed:missing.length===0,missing}; }
module.exports={checkContentAccess};
