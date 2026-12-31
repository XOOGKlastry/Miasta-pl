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
function badge(look,n,mode='',label=''){
 const z=formationSize(n),bottom=(n>4?2:1)*row;return '<rect x="'+(-z.width/2)+'" y="-10" width="'+z.width+'" height="'+(bottom+23)+'" rx="8" fill="#fff5df" fill-opacity=".92" stroke="'+(mode==='ks-march-bob'?'#95632c':'#6b583c')+'" stroke-width="1.25"/>'+formation(look,n,mode)+'<text class="ks-label" y="'+(bottom+10)+'" text-anchor="middle" fill="#4a3825" font-size="9" font-weight="800">'+esc(label||n+' oddz.')+'</text>';
}
function trainingBadge(look){return '<g class="ks-map-training" aria-hidden="true"><rect x="-20" y="-13" width="40" height="31" rx="6" fill="#fae2a6" stroke="#906f36" stroke-width="1.3"/>'+soldier(look,-15,-3,15,0,'ks-training')+'<text x="9" y="1" class="ks-label" font-size="9" font-weight="800" text-anchor="middle" fill="#765323">+1</text><text x="9" y="13" class="ks-label" font-size="7" text-anchor="middle" fill="#765323">szk.</text></g>';}
function recruitIcon(look,mode='ks-training'){return '<svg viewBox="-4 -11 44 43" class="ks-recruit-icon" aria-hidden="true">'+soldier(look,4,0,26,0,mode)+'</svg>';}
function scene(look,n,kind){
 n=unitCount(n);const size=43,dx=61,dy=56;let art='';
 for(let i=0;i<n;i++){const r=Math.floor(i/4),N=Math.min(4,n-r*4);art+=soldier(look,180-(N-1)*dx/2-size/2+i%4*dx,kind==='march'?50+r*dy:58+r*dy,size,i,kind==='march'?'ks-march-bob':kind==='recruit-ready'||kind==='arrival'?'ks-arrive':'ks-training');}
 return '<svg viewBox="0 0 360 180" role="img" aria-label="'+esc(n+' oddziałów')+'"><path d="M9 154L65 117 295 117 351 154 326 172 34 172Z" fill="#a2b17b" stroke="#606d48" stroke-width="3"/><g class="'+(kind==='march'?'ks-scene-march':'ks-scene-garrison')+'">'+art+'</g>'+(kind==='recruit-ready'||kind==='arrival'?'<g class="ks-spark" fill="#ffda54" stroke="#8b6232" stroke-width="1.6"><path d="M99 35l4 14 14 4-14 4-4 14-4-14-14-4 14-4zM261 27l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"/></g>':'')+'</svg>';
}
return {unitCount,progress,route,position,formationSize,soldier,formation,garrison,recruits,marches,badge,trainingBadge,recruitIcon,scene};
});
