/* Konturówka: mapa bez podpisów i zielona tablica. Podstawowy: nazwy są na tablicy, trafione skreśla kreda.
   Z pamięci: tablica jest pusta, dobra odpowiedź sama się na niej wypisuje. */
(()=>{
const {$,shuffle}=ZP,W=500;
const IK={doplywy:'<path d="M20 2c-4 8 6 12 0 26M20 12C14 9 10 9 5 5M19 20c6-2 9-5 15-5"/>',rzeki:'<path d="M4 8c6-5 9 5 15 0s9 5 16 0M4 16c6-5 9 5 15 0s9 5 16 0M4 24c6-5 9 5 15 0s9 5 16 0"/>',jeziora:'<path d="M9 9c6-6 11-1 17-3 8-1 10 8 5 12-6 5-9 1-15 5-8 2-13-8-7-14z"/>',gory:'<path d="M2 26 14 6l8 13 5-7 11 14zM10 13l4 3 3-4"/>',krainy:'<path d="M3 24c6-7 10-7 16-1 5-6 10-6 17 1M10 12v7M6 13l4-8 4 8zM28 11v7M24 12l4-8 4 8z"/>',parki:'<path d="M20 26v-7M9 19 20 3l11 16zM4 26h32"/>',miasta:'<path d="M5 26V12h9v14M14 26V5h11v21M25 26V15h10v11M18 10h3M18 15h3M18 20h3M3 26h34"/>',woj:'<path d="M6 7l11-4 14 4 5 9-7 10-15 1L5 20zM17 3l2 11-13 6M19 14l17 2"/>'};
const PYT={doplywy:"Jak nazywa się ten dopływ?",rzeki:"Jaka to rzeka?",jeziora:"Jakie to jezioro?",gory:"Jakie to góry?",krainy:"Jaka to kraina?",parki:"Jaki to park narodowy?",miasta:"Jakie to miasto?",woj:"Jakie to województwo?"};
const usta=(()=>{try{return Object.assign({z:"d-wisla",t:"p",i:"w",k:"rzeka"},JSON.parse(localStorage.getItem("konturowka-ust")||"{}"));}catch(e){return {z:"d-wisla",t:"p",i:"w",k:"rzeka"};}})();
{const q=new URLSearchParams(location.search).get("zestaw");if(q)usta.z=q;}
let D=null,WOJ=null,P=null,gra=null,POLE=null,VB=null,ANI=0;
const STAN_MAPY={cel:"te",trafiony:"zg",pominiety:"bl",inny:"in"};
const gotowe=window.ZPStart&&ZPStart.czekaj?ZPStart.czekaj():()=>{};
Promise.all([fetch("konturowka.json?v=1").then(r=>{if(!r.ok)throw Error("Brak zestawów");return r.json();}),ZP.loadWoj()]).then(([d,w])=>{
  if(!d?.zestawy?.length||!w?.length)throw Error("Brak danych mapy");
  D=d;WOJ=w;P=ZP.projection(w.map(x=>x.f),W,8);
  if(!D.zestawy.some(z=>z.id===usta.z))usta.z="d-wisla";
  $("startBtn").disabled=false;$("datastate").textContent="Mapa: "+D.zrodla+".";ekran();
}).catch(()=>{
  $("startBtn").disabled=true;$("datastate").replaceChildren("Nie udało się wczytać mapy. ");
  const b=document.createElement("button");b.type="button";b.className="kt-ponow";b.textContent="Spróbuj ponownie";b.onclick=()=>location.reload();$("datastate").append(b);
}).finally(gotowe);
const zest=()=>D.zestawy.find(z=>z.id===usta.z);
const klucz=()=>"konturowka-best-"+usta.z+"-"+usta.t+"-"+usta.i;
function ekran(){
  $("kt-zestawy").innerHTML=D.zestawy.map(z=>'<button type="button" data-z="'+z.id+'" aria-pressed="'+(z.id===usta.z)+'"><svg viewBox="0 0 40 30" aria-hidden="true">'+IK[z.r]+'</svg>'+z.n+'</button>').join("");
  const z=zest(),w=z.o.filter(o=>o.w).length,wsz=z.o.length;
  document.querySelectorAll("[data-u]").forEach(b=>{const [k,v]=b.dataset.u.split(":");b.setAttribute("aria-pressed",usta[k]===v);});
  $("kt-ile").classList.toggle("hidden",w===wsz);if(w===wsz)usta.i="w";
  $("kt-ile").querySelectorAll("small").forEach((s,i)=>s.textContent=(i?wsz:w)+" na tablicy");
  $("kt-kolejnosc").classList.toggle("hidden",z.r!=="doplywy");
  $("best").textContent=localStorage.getItem(klucz())||0;
  try{localStorage.setItem("konturowka-ust",JSON.stringify(usta));}catch(e){}
}
$("setup").addEventListener("click",e=>{const b=e.target.closest("[data-z],[data-u]");if(!b||!D)return;
  if(b.dataset.z)usta.z=b.dataset.z;else{const [k,v]=b.dataset.u.split(":");usta[k]=v;}ekran();});

const X=p=>P.x(p[0]),Y=p=>P.y(p[1]);
const linia=l=>"M"+l.map(p=>X(p).toFixed(1)+" "+Y(p).toFixed(1)).join("L");
const obszar=o=>o.woj?P.path(WOJ.find(w=>w.name===o.n).f.geometry):o.p.map(r=>linia(r)+"Z").join("");
function zasieg(o){let b=[1e9,1e9,-1e9,-1e9];const d=(x,y)=>{b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)];};
  if(o.woj)WOJ.find(w=>w.name===o.n).rings.forEach(r=>r.forEach(p=>d(X(p),Y(p))));
  else(o.x?[[o.x]]:o.p||[o.l]).forEach(r=>r.forEach(p=>d(X(p),Y(p))));return b;}
function start(){
  const z=zest(),dop=z.r==="doplywy";let o=z.o.filter(x=>usta.i==="wsz"||x.w);
  let kol=dop?(usta.k==="strony"?o.filter(x=>x.s==="L").concat(o.filter(x=>x.s==="P")):usta.k==="losowo"?shuffle(o.slice()):o.slice()):shuffle(o.slice());
  gra={z,dop,o,kol,i:-1,pts:0,hits:0,res:[],byly:[],wyniki:new Map(),hard:usta.t==="t",miasta:new Map()};
  $("setup").classList.add("hidden");$("summary").classList.add("hidden");
  ["stats","stage","kt-dol"].forEach(id=>$(id).classList.remove("hidden"));document.querySelector("main").classList.add("gra-w-toku");
  $("pts").textContent=0;$("hits").textContent=0;$("best").textContent=localStorage.getItem(klucz())||0;
  $("kt-wpis").classList.toggle("hidden",!gra.hard);
  if(gra.hard&&!POLE){
    POLE=ZP.poleWpisu($("kt-wpis"),()=>[],v=>sprawdz(v,null),{placeholder:"Wpisz nazwę…",bezPodpowiedzi:true,poprawne:()=>gra&&gra.q?nazwy(gra.q,gra.z.r):[]});
    POLE.input.setAttribute("aria-label","Nazwa zaznaczonego obiektu");
    const b=document.createElement("button");b.type="button";b.id="kt-potwierdz";b.textContent="Sprawdź";
    b.onclick=()=>{const v=POLE.input.value.trim();if(v)sprawdz(v,null);else POLE.input.focus({preventScroll:true});};
    $("kt-wpis").append(b);
  }
  VB=null;$("kt-mapa").removeAttribute("viewBox");tablica();nast();
}
// Nazwy oficjalne parków: https://ppn.gov.pl/lista-parkow-narodowych
// Nie zmieniamy kluczy zapisu nauki ani nazw na tablicy.
function nazwy(o,rodzaj){
  const n=[o.n];
  if(rodzaj==="parki"){
    const podst=o.n.replace(/ PN$/,"");
    if(o.n.endsWith(" PN"))n.push(podst,podst+" Park Narodowy","PN "+podst);
    else{
      const odmiana=podst==="Góry Stołowe"?"Gór Stołowych":podst;
      n.push(odmiana,podst+" PN","PN "+odmiana,odmiana+" PN","Park Narodowy "+odmiana);
    }
  }
  if(o.n==="Skrwa Prawa")n.push("Skrwa");
  if(rodzaj==="jeziora")n.push("Jezioro "+o.n);
  if(rodzaj==="rzeki"||rodzaj==="doplywy")n.push("Rzeka "+o.n);
  if(rodzaj==="woj")n.push("Województwo "+o.n,"Woj. "+o.n);
  if(o.n==="Wyżyna Krakowsko-Częstochowska")n.push("Jura Krakowsko-Częstochowska","Jura");
  if(/^Góry /.test(o.n))n.push(o.n.slice(5));
  return [...new Set(n)];
}
function stanObiektu(g,o){
  if(g.wyniki.has(o))return g.wyniki.get(o)?STAN_MAPY.trafiony:STAN_MAPY.pominiety;
  return o===g.q?STAN_MAPY.cel:STAN_MAPY.inny;
}
function tablica(){
  const g=gra,alf=[...g.o].sort((a,b)=>a.n.localeCompare(b.n,"pl"));
  const slowa=l=>'<div class="kt-slowa">'+l.map(o=>'<button type="button" data-n="'+o.n+'">'+o.n+'</button>').join("")+'</div>';
  const linie=l=>'<ul class="kt-linie">'+l.map((o,i)=>'<li data-n="'+o.n+'"><i>'+(i+1)+'.</i><b></b></li>').join("")+'</ul>';
  const tr=g.hard?linie:slowa,kol=g.hard?g.kol:alf;
  $("kt-tablica").innerHTML=g.dop?'<div class="kt-kol"><div><h3>Lewe</h3>'+tr(kol.filter(o=>o.s==="L"))+'</div><div><h3>Prawe</h3>'+tr(kol.filter(o=>o.s==="P"))+'</div></div>':'<h3>'+g.z.n+'</h3>'+tr(kol);
}
const naTablicy=n=>[...$("kt-tablica").querySelectorAll("[data-n]")].find(e=>e.dataset.n===n);
function nast(){
  const g=gra;g.i++;if(g.i>=g.kol.length)return koniec();
  const q=g.q=g.kol[g.i];g.proby=0;g.odp=false;
  $("round").textContent=(g.i+1)+" / "+g.kol.length;
  let pod="";
  if(g.dop){const [a,b]=odcinek(q);pod=(q.s==="L"?"lewy":"prawy")+" dopływ"+(a||b?", odcinek: "+(a?a[0]:"źródło")+" – "+(b?b[0]:"ujście"):"");}
  $("kt-pyt").innerHTML='<span>'+PYT[g.z.r]+(pod?'<small>'+pod+'</small>':'')+'</span><button type="button" id="kt-nie">Nie wiem</button>';
  $("kt-nie").onclick=()=>odpowiedz(false);
  $("kt-tablica").querySelectorAll(".teraz").forEach(e=>e.classList.remove("teraz"));
  if(g.hard){const l=naTablicy(q.n);l.classList.add("teraz");l.scrollIntoView({block:"nearest"});POLE.wyczysc();POLE.wylacz(false);$("kt-potwierdz").disabled=false;POLE.focus();}
  rysuj(false);
}
// główne miasta nad rzeką przed ujściem dopływu i za nim
function odcinek(q){const m=gra.z.miasta;return [[...m].reverse().find(x=>x[3]<q.m)||null,m.find(x=>x[3]>=q.m)||null];}
function kadr(q){
  const r=$("stage").getBoundingClientRect(),asp=Math.max(.5,r.width/Math.max(1,r.height));let b=zasieg(q),pad=q.x||q.woj?60:34;
  let w=b[2]-b[0]+2*pad,h=b[3]-b[1]+2*pad;const min=q.x?W*.62:q.woj?W*.8:gra.z.r==="jeziora"||gra.z.r==="parki"?W*.42:W*.4;
  w=Math.max(w,min,h*asp);h=w/asp;
  const maxH=Math.max(P.H,W/asp),k=Math.min(1,maxH/h);w*=k;h*=k;
  let x=(b[0]+b[2])/2-w/2,y=(b[1]+b[3])/2-h/2;
  x=w>=W?(W-w)/2:Math.min(Math.max(x,0),W-w);y=h>=P.H?(P.H-h)/2:Math.min(Math.max(y,0),P.H-h);return [x,y,w,h];
}
function jedz(do_){const s=$("kt-mapa"),akt=s.getAttribute("viewBox"),z=akt?akt.split(/\s+/).map(Number):null;cancelAnimationFrame(ANI);VB=do_;const u=v=>s.setAttribute("viewBox",v.map(n=>n.toFixed(2)).join(" "));
  if(!z||z.length!==4||!z.every(Number.isFinite)||matchMedia("(prefers-reduced-motion:reduce)").matches||document.hidden)return u(do_);
  const t0=performance.now();(function kl(t){let p=Math.min(1,Math.max(0,(t-t0)/650));p=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;u(z.map((a,i)=>a+(do_[i]-a)*p));if(p<1)ANI=requestAnimationFrame(kl);})(t0);}
function rysuj(po){
  const g=gra,q=g.q,z=g.z,sv=$("kt-mapa"),r=$("stage").getBoundingClientRect(),v=po?VB:kadr(q),k=v[2]/Math.max(1,r.width);
  const woda=z.r==="jeziora"?" woda":"",kto=o=>stanObiektu(g,o);
  sv.setAttribute("aria-label",po?"Mapa: "+q.n+(g.wyniki.get(q)?" – trafione":" – do powtórki"):"Mapa konturowa z zaznaczonym obiektem");
  let h='<path class="pl" d="'+WOJ.map(w=>P.path(w.f.geometry)).join("")+'"/>';
  if(!g.dop&&z.r!=="woj")h='<path class="pl" d="'+WOJ.map(w=>P.path(w.f.geometry)).join("")+'" style="stroke:#d9ccac"/>';
  if(g.dop)h+='<path class="gl" d="'+linia(z.l)+'"/>';
  const rys=o=>{const c=kto(o),nowy=o===q&&!po;
    if(o.x)return '<circle class="p-'+c+(o===q&&po?" wejdz":"")+'" cx="'+X(o.x).toFixed(1)+'" cy="'+Y(o.x).toFixed(1)+'" r="'+((o===q?8:c==="in"?3:4)*k).toFixed(2)+'"/>'+(nowy?'<circle class="fala" cx="'+X(o.x).toFixed(1)+'" cy="'+Y(o.x).toFixed(1)+'" r="'+(20*k).toFixed(2)+'"/>':'');
    if(o.l)return '<path class="'+c+(nowy?" rys":"")+'" pathLength="1"'+(c==="te"?' stroke-width="'+(4.5*k).toFixed(2)+'"':'')+' d="'+linia(o.l)+'"/>';
    return '<path class="f-'+c+woda+(o===q&&po?" kt-ujawniony":"")+'" d="'+obszar(o)+'"/>';};
  // dopływy źródło–ujście: tylko zgadnięte i bieżący, żeby mapa niczego nie podpowiadała
  h+=g.o.filter(o=>o!==q&&(!g.dop||g.byly.includes(o))).map(rys).join("")+rys(q);
  // podpisy: miasta, rzeka główna, zgadnięte nazwy
  const zaj=[],T=[];const fs=n=>n*k;
  if(q.x)zaj.push([X(q.x)-9*k,Y(q.x)-9*k,X(q.x)+9*k,Y(q.x)+9*k]);
  const pod=(x,y,t,n,kl,musi)=>{const w=t.length*n*.56*k,hh=n*1.15*k;
    for(const [dx,dy] of [[8*k,hh*.35],[-w-8*k,hh*.35],[-w/2,-8*k],[-w/2,hh+6*k],[8*k,-5*k],[8*k,hh+2*k]]){const b=[x+dx,y+dy-hh*.8,x+dx+w,y+dy+hh*.25];
      if(b[0]<v[0]+3*k||b[2]>v[0]+v[2]-3*k||b[1]<v[1]+3*k||b[3]>v[1]+v[3]-3*k)continue;
      if(zaj.some(a=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]))continue;
      zaj.push(b);T.push('<text class="'+(kl||"")+(po?" wejdz":"")+'" x="'+(x+dx).toFixed(1)+'" y="'+(y+dy).toFixed(1)+'" font-size="'+fs(n).toFixed(2)+'" stroke-width="'+(3.2*k).toFixed(2)+'">'+t+'</text>');return true;}
    return false;};
  const srodek=o=>{if(o.x)return [X(o.x),Y(o.x)];if(o.l){const p=o.l[Math.floor(o.l.length*.45)];return [X(p),Y(p)];}const b=zasieg(o);return [(b[0]+b[2])/2,(b[1]+b[3])/2];};
  if(po){const [x,y]=srodek(q);pod(x,y,(g.wyniki.get(q)?"✓ ":"↺ ")+q.n,15,"obn "+(g.wyniki.get(q)?"trafiony":"pominiety"));}
  const M=new Map();
  if(g.dop)odcinek(q).forEach(m=>m&&M.set(m[0],m));
  if(po)(q.miasta||[]).forEach(m=>M.set(m[0],m));
  M.forEach(m=>{const x=X([m[1],m[2]]),y=P.y(m[2]);h+='<circle class="m-k'+(po?" wejdz":"")+'" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(4.4*k).toFixed(2)+'"/>';zaj.push([x-5*k,y-5*k,x+5*k,y+5*k]);});
  M.forEach(m=>pod(X([m[1],m[2]]),P.y(m[2]),m[0],13,""));
  if(g.dop){const p=z.l[Math.floor(z.l.length*Math.min(.97,q.m+.04))];if(p)pod(X(p),Y(p),z.rzeka,14,"rzn");}
  g.byly.forEach(o=>{if(o===q)return;const [x,y]=srodek(o);if(x>v[0]&&x<v[0]+v[2]&&y>v[1]&&y<v[1]+v[3])pod(x,y,(g.wyniki.get(o)?"":"↺ ")+o.n,11.5,g.wyniki.get(o)?(o.l||woda?"rzn":""):"pominiety");});
  sv.innerHTML=h+T.join("");if(!po)jedz(v);
}
$("kt-tablica").addEventListener("click",e=>{const b=e.target.closest("button[data-n]");if(b&&gra&&!gra.odp&&!b.disabled)sprawdz(b.dataset.n,b);});
function sprawdz(v,b){
  const g=gra;if(!g||g.odp||!g.q)return;
  if(b?v===g.q.n:ZP.pasuje(v,nazwy(g.q,g.z.r)))return odpowiedz(true);
  g.proby++;
  if(b){b.classList.remove("nie");void b.offsetWidth;b.classList.add("nie");setTimeout(()=>b.classList.remove("nie"),700);}
  if(g.proby>=2&&!g.hard)return odpowiedz(false);
  if(g.hard){POLE.wyczysc();ZP.komunikat&&ZP.komunikat("To nie to, spróbuj jeszcze raz",1500);}
}
const KREDA='<svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" vector-effect="none" d="M1 17C20 13 38 19 58 14S86 17 99 12"/></svg>';
function odpowiedz(ok){
  const g=gra,q=g.q;if(g.odp)return;g.odp=true;
  const pkt=ok?(g.hard?(g.proby?3:5):(g.proby?1:2)):0;g.pts+=pkt;if(ok)g.hits++;
  $("pts").textContent=g.pts;$("hits").textContent=g.hits;g.res.push({q,ok});g.byly.push(q);g.wyniki.set(q,ok);
  ZP.zapisz("konturowka",g.z.id+":"+q.n,ok);
  const e=naTablicy(q.n);
  if(g.hard){e.querySelector("b").textContent=q.n;e.classList.add("swieze");if(!ok)e.classList.add("zle");POLE.wyczysc();POLE.wylacz(true);$("kt-potwierdz").disabled=true;}
  else{e.insertAdjacentHTML("beforeend",KREDA);e.classList.add("swieze","skr");if(!ok)e.classList.add("zle");e.disabled=true;}
  setTimeout(()=>e.classList.remove("swieze"),1000);e.scrollIntoView({block:"nearest"});
  rysuj(true);
  const m=(q.miasta||[]).map(x=>x[0]);
  const op=q.s==="L"||q.s==="P"?(m.length?"Nad nią: "+m.join(", "):""):q.s?"Najwyższy szczyt: "+q.s:m.length?"Nad nią: "+m.join(", "):q.l&&!Array.isArray(q.l)?ZP.fmt(q.l)+" mieszkańców":"";
  $("kt-pyt").innerHTML='<span>'+(ok?"Dobrze: ":"To: ")+q.n+(ok?" (+"+pkt+")":"")+(op?'<small>'+op+'</small>':'')+'</span><button type="button" class="dalej" id="kt-dalej">'+(g.i+1>=g.kol.length?"Wynik":"Dalej")+'</button>';
  $("kt-dalej").onclick=nast;if(!g.hard||!matchMedia("(pointer:coarse)").matches)$("kt-dalej").focus({preventScroll:true});
}
function koniec(){
  const g=gra,n=g.kol.length,k=klucz(),b=+(localStorage.getItem(k)||0),rec=g.pts>b,max=n*(g.hard?5:2);if(rec)localStorage.setItem(k,g.pts);
  ["stage","kt-dol","stats"].forEach(id=>$(id).classList.add("hidden"));document.querySelector("main").classList.remove("gra-w-toku");$("round").textContent="";g.q=null;
  const s=$("summary"),zle=g.res.filter(r=>!r.ok);
  s.innerHTML='<div class="score">'+g.pts+' <span>z '+max+' pkt</span></div><p class="sub">Trafione '+g.hits+' z '+n+'. '+(rec?"Nowy rekord.":"Rekord: "+Math.max(b,g.pts)+" pkt.")+'</p>'
   +'<div class="btnrow"><button class="ghost" id="setBtn">Zmień zestaw</button><button class="big" id="againBtn">Jeszcze raz</button></div>'
   +(g.hits>=n*.8&&!g.hard?'<div class="btnrow"><button class="ghost" id="hardBtn">Teraz z pamięci, na pustej tablicy</button></div>':'')
   +'<div class="kt-tablica kt-wynik" style="max-height:none"><h3>'+(zle.length?"Do powtórki":"Tablica bez błędów!")+'</h3><div class="kt-slowa">'+zle.map(r=>'<button type="button" disabled class="zle">'+r.q.n+'</button>').join("")+'</div></div>';
  s.classList.remove("hidden");$("againBtn").onclick=start;if($("hardBtn"))$("hardBtn").onclick=()=>{usta.t="t";ekran();start();};
  $("setBtn").onclick=()=>{s.classList.add("hidden");$("setup").classList.remove("hidden");ekran();};
}
$("startBtn").onclick=start;
let ST=0;addEventListener("resize",()=>{clearTimeout(ST);ST=setTimeout(()=>{if(gra&&gra.q&&!$("stage").classList.contains("hidden")){cancelAnimationFrame(ANI);VB=kadr(gra.q);$("kt-mapa").setAttribute("viewBox",VB.join(" "));rysuj(gra.odp);}},150);});
window.KONTUROWKA={stan:()=>gra,usta,nazwy,stanObiektu};
ZP.fitViewport();ZP.registerSW();
})();
