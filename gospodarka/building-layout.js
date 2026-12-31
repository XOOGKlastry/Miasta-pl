/* Deterministic game building anchors. Real PRG outlines, fictional game
 * positions only. No land-use or real establishment inference. */
(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.EconBuildingLayout=v;})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 function rings(path){const result=[];let ring=null;for(const m of String(path||'').matchAll(/([ML])\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/g)){if(m[1]==='M'||!ring){ring=[];result.push(ring)}ring.push([+m[2],+m[3]])}return result.filter(r=>r.length>=3)}
 function contains(rings,x,y){let inside=false;for(const ring of rings){for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}}return inside}
 function edgeDistance(rings,x,y){let best=Infinity;for(const ring of rings){for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));best=Math.min(best,Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t));}}return best}
 function layout(path,keys,fixed={},width=870,height=725,landPoints){
  const rs=rings(path),slots={},chosen=[];if(!rs.length)return {slots,size:12};
  // When the geographic land mask is provided, all accepted slots must be
  // exact verified dry-land candidates. No polygon-only fallback on water.
  const masked=Array.isArray(landPoints);
  let candidates=[];
  if(masked){
   candidates=landPoints.filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&contains(rs,p[0],p[1])).map(p=>({p,edge:edgeDistance(rs,p[0],p[1])}));
   const seen=new Set();candidates=candidates.filter(c=>{const key=c.p.join(',');if(seen.has(key))return false;seen.add(key);return true;});
  }
  for(const k of keys){const p=fixed[k];if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1]))continue;
   if(masked){if(!candidates.length)continue;const far=candidates.filter(c=>chosen.every(q=>Math.hypot(q[0]-c.p[0],q[1]-c.p[1])>=45)),valid=far.length?far:candidates;let best=null,dist=Infinity;
    for(const c of valid){const d=Math.hypot(c.p[0]-p[0],c.p[1]-p[1]);if(d<dist){best=c;dist=d}}
    if(best){slots[k]=best.p.slice();chosen.push(slots[k]);candidates=candidates.filter(c=>c!==best);}
   }else if(contains(rs,p[0],p[1])){slots[k]=p.slice();chosen.push(p)}
  }
  if(!masked){
   const vertices=rs.flat(),xmin=Math.max(0,Math.min(...vertices.map(v=>v[0]))),xmax=Math.min(width,Math.max(...vertices.map(v=>v[0]))),ymin=Math.max(0,Math.min(...vertices.map(v=>v[1]))),ymax=Math.min(height,Math.max(...vertices.map(v=>v[1]))),step=Math.max(5,Math.min(30,Math.max(xmax-xmin,ymax-ymin)/24));
   for(let y=ymin+step/2;y<ymax;y+=step)for(let x=xmin+step/2;x<xmax;x+=step)if(contains(rs,x,y))candidates.push({p:[x,y],edge:edgeDistance(rs,x,y)});
   if(candidates.length<keys.length){for(let y=ymin+2.5;y<ymax;y+=5)for(let x=xmin+2.5;x<xmax;x+=5)if(contains(rs,x,y))candidates.push({p:[x,y],edge:edgeDistance(rs,x,y)});}
  }
  for(const k of keys){if(slots[k])continue;let best=null,score=-1;for(const c of candidates){const d=chosen.length?Math.min(...chosen.map(p=>Math.hypot(p[0]-c.p[0],p[1]-c.p[1]))):Infinity,v=Math.min(d,c.edge*2.35);if(v>score){best=c;score=v}}if(!best)continue;slots[k]=masked?best.p.slice():best.p.map(v=>Math.round(v*100)/100);chosen.push(slots[k]);candidates=candidates.filter(c=>c!==best);}
  let min=Infinity;for(let i=0;i<chosen.length;i++)for(let j=0;j<i;j++)min=Math.min(min,Math.hypot(chosen[i][0]-chosen[j][0],chosen[i][1]-chosen[j][1]));
  return {slots,size:Math.max(3.5,Math.min(14,100*min/width*.91))};
 }
 return Object.freeze({rings,contains,layout});
});
