/* Fictional game formations. All counts come from the local engine, not defense ratings. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.KingdomArmy=api;})(typeof window==='undefined'?globalThis:window,function(root){
'use strict';
const max=8, step=18, row=22;
const unitCount=n=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:0;
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function progress(job,now){
 if(!Number.isFinite(job.startedAt)||!Number.isFinite(job.readyAt)||job.readyAt<=job.startedAt)return null;
 return Math.max(0,Math.min(1,(now-job.startedAt)/(job.readyAt-job.startedAt)));
}
function route(job,shapes){
 const ids=Array.isArray(job.route)&&job.route.length>=2?job.route.map(p=>p.id):[job.fromId,job.countyId];
 const points=ids.map(id=>shapes[id]?.center);return points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))?points:[];
}
function position(points,p){
 if(!points.length)return null;
 if(points.length===1)return points[0].slice();
 // A schematic game route, not a geographical road or real-world journey.
 const t=Math.max(0,Math.min(1,p??0))*(points.length-1),i=Math.min(points.length-2,Math.floor(t)),f=t-i;
 return points[i].map((x,k)=>x+(points[i+1][k]-x)*f);
}
function formationSize(n){n=unitCount(n);return {width:Math.max(36,Math.min(n,4)*step+8),height:(n>4?2:1)*row+23};}
function soldier(look,x,y,size=16,index=0,mode=''){
 const actor=root.PodbojSceny||(typeof require==='function'?require('../podboj-sceny.js'):null);
 return '<g transform="translate('+x+' '+y+')" class="ks-unit" data-unit="'+index+'"><ellipse cx="'+size*.52+'" cy="'+(size*1.03)+'" rx="'+size*.47+'" ry="'+size*.17+'" fill="#473728" opacity=".23"/><g class="ks-body '+mode+'" style="--step-delay:'+(-index*.12)+'s"><path d="M'+(size*.87)+' '+size+'L'+(size*1.02)+' '+(-size*.3)+'" stroke="#67472d" stroke-width="'+(size*.092)+'" stroke-linecap="round"/><path d="M'+(size*1.02)+' '+(-size*.52)+'l'+(size*.16)+' '+(size*.28)+' -'+(size*.20)+' '+(size*.18)+' -'+(size*.12)+' -'+(size*.22)+'z" fill="#d0d5d4" stroke="#4b463d" stroke-width="'+size*.06+'" stroke-linejoin="round"/>'+actor.actor(look,'pcs-pawn',0,0,size)+'</g></g>';
}
function formation(look,n,mode=''){
 n=unitCount(n);let art='';for(let i=0;i<n;i++){const r=Math.floor(i/4),N=Math.min(4,n-r*4),col=i%4;art+=soldier(look,(col-(N-1)/2)*step-8,r*row,16,i,mode);}return art;
}
function garrison(state,id){const c=state.counties[id];return c?.owner==='player'?unitCount(c.army):0;}
function recruits(state,id){return state.queue.filter(j=>j.type==='recruit'&&j.countyId===id&&unitCount(j.strength)>0&&state.counties[id]?.owner==='player'&&state.counties[id].occupation===(j.occupation??0));}
function marches(state,shapes){return state.queue.filter(j=>['attack','transfer','botAttack'].includes(j.type)&&unitCount(j.strength)>0).map(job=>({job,points:route(job,shapes),owner:job.type==='botAttack'?'bot':'player'})).filter(a=>a.points.length>=2);}
// Coordinates are miniature centers relative to the main pawn's feet.
function escortSlots(n,chief=42){
 n=unitCount(n);if(!n)return [];const side=[[-29,-12],[29,-12]],front=Array.from({length:Math.max(0,Math.min(4,n-2))},(_,i)=>[(i-(Math.min(4,n-2)-1)/2)*16,10]),extra=[[-34,5],[34,5]];
 const slots=n===1?[[0,10]]:n===2?side:[...side,...front,...extra.slice(0,Math.max(0,n-6))];
 const factor=chief/42;return slots.map(([x,y])=>[x*factor,y*factor]);
}
function escort(look,n,chief=42,training=false,mode='ks-guard'){
 n=unitCount(n);const ready=n+(training&&n<max?1:0),slots=escortSlots(ready,chief),size=14*chief/42;
 return slots.map(([x,y],i)=>{
  let svg=soldier(look,x-size/2,y-size*.5,size,i,i<n?mode:'ks-training');
  if(i>=n)svg=svg.replace('class="ks-unit" data-unit="'+i+'"','class="ks-training-soldier" data-training="1"')+'<text x="'+(x+size*.20)+'" y="'+(y-size*.74)+'" text-anchor="middle" fill="#ffef9a" stroke="#573c21" stroke-width="2.2" paint-order="stroke" font-size="'+(11*chief/42)+'" font-weight="800">+</text>';
  return svg;
 }).join('');
}
function escortBounds(n,chief=42,training=false){
 const slots=escortSlots(unitCount(n)+(training&&unitCount(n)<max?1:0),chief),size=14*chief/42;
 const rect=[-chief/2-3,-chief-3,chief/2+3,4];
 for(const [x,y] of slots){rect[0]=Math.min(rect[0],x-size*.6);rect[1]=Math.min(rect[1],y-size*1.1);rect[2]=Math.max(rect[2],x+size*.75);rect[3]=Math.max(rect[3],y+size*.8);}
 return rect;
}
function procession(look,n,chief=28){
 const actor=root.PodbojSceny||(typeof require==='function'?require('../podboj-sceny.js'):null);
 return '<g class="ks-commander" aria-hidden="true">'+actor.actor(look,'pcs-pawn',-chief/2,-chief,chief)+'</g>'+escort(look,n,chief,false,'ks-march-bob');
}
function recruitIcon(look,mode='ks-training'){return '<svg viewBox="-4 -11 44 43" class="ks-recruit-icon" aria-hidden="true">'+soldier(look,4,0,26,0,mode)+'</svg>';}
function scene(look,n,kind){
 n=unitCount(n);let art='';
 const actor=root.PodbojSceny||(typeof require==='function'?require('../podboj-sceny.js'):null);
 if(kind==='march'){art='<g transform="translate(180 127) scale(2.5)">'+procession(look,n,42)+'</g>';}
 else {const mode=kind==='recruit-ready'||kind==='arrival'?'ks-arrive':'ks-training';
 art='<g transform="translate(180 120) scale(2.4)"><g class="ks-recruit-chief">'+actor.actor(look,'pcs-pawn',-21,-42,42)+'</g>'+escort(look,n,42,false,mode)+'</g>';}

 return '<svg viewBox="0 0 360 180" role="img" aria-label="'+esc(n+' oddziałów')+'"><path d="M9 154L65 117 295 117 351 154 326 172 34 172Z" fill="#a2b17b" stroke="#606d48" stroke-width="3"/><path d="M9 154l25 18h292l25-18-25 23H34z" fill="#76845a" stroke="#606d48" stroke-width="1.5"/><path d="M30 154 87 134l187 0 55 20" fill="none" stroke="#c3bc8c" stroke-width="8" opacity=".8"/><g class="'+(kind==='march'?'ks-scene-march':'ks-scene-garrison')+'">'+art+'</g>'+(kind==='recruit-ready'||kind==='arrival'?'<g class="ks-spark" fill="#ffda54" stroke="#8b6232" stroke-width="1.6"><path d="M99 35l4 14 14 4-14 4-4 14-4-14-14-4 14-4zM261 27l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"/></g>':'')+'</svg>';
}
return {unitCount,progress,route,position,formationSize,soldier,formation,garrison,recruits,marches,escortSlots,escort,escortBounds,procession,recruitIcon,scene};
});
