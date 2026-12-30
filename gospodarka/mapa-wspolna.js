/* Funkcje mapy wydzielone bez zmian ze wspolne.js @ f3363ce; bez logowania, sieci konta i zapisu produkcyjnego. */
(function(){
"use strict";
let WOJ=null;
function inRing(x,y,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;}return c;}
function bboxOf(ring){let a=[1e9,1e9,-1e9,-1e9];ring.forEach(([x,y])=>{if(x<a[0])a[0]=x;if(y<a[1])a[1]=y;if(x>a[2])a[2]=x;if(y>a[3])a[3]=y;});return a;}
async function loadWoj(){
  if(WOJ)return WOJ;
  const gj=await (await fetch("woj-lekkie.json?v=1")).json();
  WOJ=gj.features.map(f=>{const g=f.geometry,rings=g.type==="Polygon"?[g.coordinates[0]]:g.coordinates.map(p=>p[0]);return {name:f.properties.nazwa,rings,bb:rings.map(bboxOf),f};});
  return WOJ;
}
function projection(features,W,pad){
  pad=pad||0;
  let b=[1e9,1e9,-1e9,-1e9];
  const each=(g,fn)=>{const polys=g.type==="Polygon"?[g.coordinates]:g.coordinates;polys.forEach(p=>p.forEach(r=>r.forEach(fn)));};
  features.forEach(f=>each(f.geometry,([x,y])=>{if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y;}));
  const k=Math.cos((b[1]+b[3])/2*Math.PI/180);
  const w=(b[2]-b[0])*k,h=b[3]-b[1],s=(W-2*pad)/w,H=h*s+2*pad;
  const P={W,H,
    x:lon=>pad+(lon-b[0])*k*s, y:lat=>pad+(b[3]-lat)*s,
    lon:x=>(x-pad)/(k*s)+b[0], lat:y=>b[3]-(y-pad)/s,
    // pełne granice, ale bez punktów bliższych niż ~pół piksela (niewidoczne, a spowalniają telefon)
    path(g,tol){tol=tol==null?0.6:tol;const polys=g.type==="Polygon"?[g.coordinates]:g.coordinates;let d="";
      polys.forEach(p=>p.forEach(r=>{let out=[],lx=1e9,ly=1e9;
        for(let i=0;i<r.length;i++){const x=P.x(r[i][0]),y=P.y(r[i][1]);if(i===r.length-1||Math.abs(x-lx)+Math.abs(y-ly)>=tol){out.push(x.toFixed(1)+" "+y.toFixed(1));lx=x;ly=y;}}
        if(out.length>2)d+="M"+out.join("L")+"Z";}));return d;}
  };
  return P;
}

function zoomSvg(svg,przyciski){
  if(svg._zoom)return svg._zoom;
  const vb=()=>svg.getAttribute("viewBox").split(/[ ,]+/).map(Number);
  const ustaw=v=>svg.setAttribute("viewBox",v.map(x=>x.toFixed(2)).join(" "));
  let baza=null;
  const z={reset(){baza=vb();},domyslny(){if(baza)ustaw(baza);}};
  svg._zoom=z;svg.style.touchAction="none";
  const punkt=(cx,cy)=>{const p=svg.createSVGPoint();p.x=cx;p.y=cy;return p.matrixTransform(svg.getScreenCTM().inverse());};
  function skaluj(s,px,py){
    if(!baza)baza=vb();
    const [x,y,w,h]=vb();
    let nw=Math.min(baza[2],Math.max(baza[2]/10,w/s));const k=nw/w,nh=h*k;
    let nx=px-(px-x)*k,ny=py-(py-y)*k;
    ustaw(ogranicz([nx,ny,nw,nh]));
  }
  function ogranicz(v){
    if(!baza)return v;
    const [bx,by,bw,bh]=baza;
    v[0]=Math.max(bx-bw*.1,Math.min(bx+bw*1.1-v[2],v[0]));
    v[1]=Math.max(by-bh*.1,Math.min(by+bh*1.1-v[3],v[1]));
    return v;
  }
  svg.addEventListener("wheel",e=>{e.preventDefault();const p=punkt(e.clientX,e.clientY);skaluj(e.deltaY<0?1.25:0.8,p.x,p.y);},{passive:false});
  const pal=new Map();let start=null,ruch=false;
  svg.addEventListener("pointerdown",e=>{
    pal.set(e.pointerId,{x:e.clientX,y:e.clientY});
    start={vb:vb(),pal:new Map([...pal].map(([k,v])=>[k,{...v}]))};ruch=false;
  });
  svg.addEventListener("pointermove",e=>{
    if(!pal.has(e.pointerId)||!start)return;
    pal.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const pts=[...pal.values()],p0=[...start.pal.values()];
    if(pts.length===1&&p0.length>=1){
      const dx=pts[0].x-p0[0].x,dy=pts[0].y-p0[0].y;
      if(!ruch&&Math.hypot(dx,dy)<8)return;
      ruch=true;
      const m=svg.getScreenCTM(),sx=m.a,sy=m.d;
      const v=start.vb.slice();v[0]-=dx/sx;v[1]-=dy/sy;ustaw(ogranicz(v));
    }else if(pts.length>=2&&p0.length>=2){
      ruch=true;
      const d0=Math.hypot(p0[0].x-p0[1].x,p0[0].y-p0[1].y),d1=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      ustaw(start.vb);
      const mx=(pts[0].x+pts[1].x)/2,my=(pts[0].y+pts[1].y)/2,p=punkt(mx,my);
      skaluj(d1/Math.max(1,d0),p.x,p.y);
    }
  });
  const koniec=e=>{
    pal.delete(e.pointerId);
    if(ruch){svg._przeciagnieto=Date.now();}
    start=pal.size?{vb:vb(),pal:new Map([...pal].map(([k,v])=>[k,{...v}]))}:null;
  };
  svg.addEventListener("pointerup",koniec);svg.addEventListener("pointercancel",koniec);
  // po przeciągnięciu nie traktujemy puszczenia palca jak wyboru
  svg.addEventListener("click",e=>{if(svg._przeciagnieto&&Date.now()-svg._przeciagnieto<350){e.stopPropagation();e.preventDefault();}},true);
  let ostatni=0;
  svg.addEventListener("dblclick",e=>{const p=punkt(e.clientX,e.clientY);skaluj(2,p.x,p.y);});
  if(przyciski){
    const box=document.createElement("div");box.className="zoom-przyciski";
    box.innerHTML='<button aria-label="Przybliż">+</button><button aria-label="Oddal">−</button><button aria-label="Cała mapa">⤢</button>';
    const [plus,minus,cala]=box.querySelectorAll("button");
    const srodek=()=>{const [x,y,w,h]=vb();return [x+w/2,y+h/2];};
    plus.onclick=e=>{e.stopPropagation();const c=srodek();skaluj(1.6,c[0],c[1]);};
    minus.onclick=e=>{e.stopPropagation();const c=srodek();skaluj(1/1.6,c[0],c[1]);};
    cala.onclick=e=>{e.stopPropagation();z.domyslny();};
    przyciski.appendChild(box);
  }
  return z;
}

const WOJ_KOD={"02":"dolnośląskie","04":"kujawsko-pomorskie","06":"lubelskie","08":"lubuskie","10":"łódzkie","12":"małopolskie","14":"mazowieckie","16":"opolskie","18":"podkarpackie","20":"podlaskie","22":"pomorskie","24":"śląskie","26":"świętokrzyskie","28":"warmińsko-mazurskie","30":"wielkopolskie","32":"zachodniopomorskie"};
let POWC=null;
async function loadPowiaty(){
  if(POWC)return POWC;
  const t=await (await fetch("powiaty-lekkie.json?v=1")).json();
  const o=t.objects.powiaty,nbi=topojson.neighbors(o.geometries),fs=topojson.feature(t,o).features;
  POWC=fs.map((f,i)=>{
    const k=f.properties.k,n=f.properties.n,city=+k.slice(2)>=60;
    let b=[1e9,1e9,-1e9,-1e9];
    const polys=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;
    polys.forEach(p=>p[0].forEach(([x,y])=>{if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y;}));
    return {f,k,n,city,woj:WOJ_KOD[k.slice(0,2)],bb:b,lon:(b[0]+b[2])/2,lat:(b[1]+b[3])/2,
      label:city?"m. "+n:n,full:(city?"miasto ":"powiat ")+n,short:n,nbi:nbi[i]};
  });
  POWC.forEach(p=>{p.nb=[...new Set(p.nbi.map(i=>POWC[i].k))].filter(k=>k!==p.k);});
  const ile={};POWC.forEach(p=>{const x=p.label;ile[x]=(ile[x]||0)+1;});
  POWC.forEach(p=>{if(ile[p.label]>1){p.label+=" ("+p.woj+")";p.full+=" ("+p.woj+")";}});
  return POWC;
}

window.EconMap={projection,zoomSvg,loadPowiaty,loadWoj};
})();
