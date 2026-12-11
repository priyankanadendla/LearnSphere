'use strict';
function findCircularPrerequisites(graph={}) {
 if(!graph||typeof graph!=='object'||Array.isArray(graph)) throw new TypeError('graph must be an object');
 const visiting=new Set(),visited=new Set(),cycles=[];
 function visit(node,path){
  if(visiting.has(node)){cycles.push([...path.slice(path.indexOf(node)),node]);return;}
  if(visited.has(node)) return;
  visiting.add(node);
  const next=Array.isArray(graph[node])?graph[node]:[];
  for(const child of next) if(typeof child==='string') visit(child,[...path,node]);
  visiting.delete(node);visited.add(node);
 }
 for(const node of Object.keys(graph)) visit(node,[]);
 return cycles;
}
module.exports={findCircularPrerequisites};