/* Mikroruch gry (style: ruch.css), tylko dla myszy:
   1. przycisk lekko idzie za kursorem i sprężynuje z powrotem (jak w mapapolski.com),
   2. PolandBall patrzy na kursor, a po najechaniu podskakuje,
   3. karty w albumie przechylają się w stronę kursora.
   Jedna pętla, która staje, gdy nic się nie rusza. „Ogranicz animacje” wyłącza całość. */
(function(){
  if(!window.matchMedia||matchMedia("(prefers-reduced-motion: reduce)").matches||!matchMedia("(hover:hover)").matches)return;
  const PRZ=".klocek,.big,.ghost,.glowny,.zp-domapy,.zp-wroc,.zp-mapa,.zp-ng,.zp-kol,.kolekcja,.pk-dol a,.pk-dol button,.pg-wynik a,.btn-primary,.btn-secondary,.feedback .next";
  const ogr=(v,a,b)=>Math.max(a,Math.min(b,v));
  const ruchome=new Map();let raf=0,czas=0,akt=null;
  function petla(t){
    const dt=Math.min(.032,(t-czas)/1000||.016);czas=t;
    ruchome.forEach((m,el)=>{
      m.vx+=((m.cx-m.x)*260-m.vx*24)*dt;m.vy+=((m.cy-m.y)*260-m.vy*24)*dt;m.x+=m.vx*dt;m.y+=m.vy*dt;
      const stoi=Math.abs(m.x-m.cx)+Math.abs(m.y-m.cy)<.05&&Math.abs(m.vx)+Math.abs(m.vy)<1;
      if(!el.isConnected||(stoi&&!m.cx&&!m.cy)){el.style.translate="";ruchome.delete(el);return;}
      el.style.translate=m.x.toFixed(2)+"px "+m.y.toFixed(2)+"px";if(stoi)m.stoi=true;else m.stoi=false;
    });
    raf=[...ruchome.values()].some(m=>!m.stoi)?requestAnimationFrame(petla):0;
  }
  const rusz=()=>{if(!raf){czas=performance.now();raf=requestAnimationFrame(petla);}};
  function pusc(){if(!akt)return;const m=ruchome.get(akt.el);if(m){m.cx=m.cy=0;m.stoi=false;rusz();}akt=null;}
  document.addEventListener("pointerover",e=>{
    if(e.pointerType!=="mouse"||!e.target.closest)return;
    const kula=e.target.closest(".pb-kula");
    if(kula&&kula.animate&&!kula._hop){kula._hop=true;
      kula.animate([{translate:"0 0"},{translate:"0 0",scale:"1.1 .88",offset:.2},{translate:"0 -16px",scale:".95 1.06",offset:.5},{translate:"0 0",scale:"1.06 .94",offset:.8},{translate:"0 0",scale:"1"}],{duration:560,easing:"ease-out"}).onfinish=()=>{kula._hop=false;};}
    const b=e.target.closest(PRZ);
    if(akt&&b===akt.el)return;pusc();
    if(!b||b.disabled)return;
    const r=b.getBoundingClientRect();if(!r.width)return;
    const m=ruchome.get(b)||{x:0,y:0,vx:0,vy:0,cx:0,cy:0};ruchome.set(b,m);
    akt={el:b,x:r.left+r.width/2-m.x,y:r.top+r.height/2-m.y,w:r.width/2,h:r.height/2,max:r.width>200?3:5};
  },{passive:true});
  // oczy maskotki: źrenice przesuwają się w stronę kursora, najwyżej o 1,6 jednostki rysunku, więc zostają w białkach
  let kx=0,ky=0,oczyRaf=0;
  function oczy(){
    oczyRaf=0;
    document.querySelectorAll(".pb-kula").forEach(k=>{
      const r=k.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight)return;
      const dx=kx-(r.left+r.width/2),dy=ky-(r.top+r.height*.45),d=Math.hypot(dx,dy)||1,s=Math.min(1,d/160)*1.6;
      k.style.setProperty("--ox",(dx/d*s).toFixed(2)+"px");k.style.setProperty("--oy",(dy/d*s).toFixed(2)+"px");
    });
  }
  let karta=null;
  document.addEventListener("pointermove",e=>{
    if(e.pointerType!=="mouse")return;
    if(akt){const m=ruchome.get(akt.el);if(m){m.cx=ogr((e.clientX-akt.x)/akt.w,-1,1)*akt.max;m.cy=ogr((e.clientY-akt.y)/akt.h,-1,1)*Math.min(4,akt.max);m.stoi=false;rusz();}}
    kx=e.clientX;ky=e.clientY;if(!oczyRaf)oczyRaf=requestAnimationFrame(oczy);
    const k=e.target.closest&&e.target.closest(".siatka .kk:not(.kk-pelna)");
    if(karta&&karta!==k){karta.style.transform="";karta=null;}
    if(k){karta=k;const r=k.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;k.style.transform="perspective(600px) rotateY("+(x*14).toFixed(1)+"deg) rotateX("+(-y*14).toFixed(1)+"deg)";}
  },{passive:true});
  document.documentElement.addEventListener("pointerleave",()=>{pusc();if(karta){karta.style.transform="";karta=null;}});
  addEventListener("scroll",pusc,{capture:true,passive:true});
})();
