/* Podbój Polski: mapa 380 powiatów, właściciele z bazy (conq_mapa), akcje w arkuszu powiatu.
   Zasady i monety pilnuje serwer (conq_start, conq_wynik, conq_kup_atak, conq_tarcza); tu tylko podpowiadamy, co jest możliwe.
   Monety są tylko w Podboju: dochód z powiatów, zadania dnia, skarb tygodnia. */
(function(){
 const $=id=>document.getElementById(id);
 const ik=(id,label='')=>window.PAIkony?.svg(id,label)||(label?label:'');
 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const KOLORY=['#E84A3C','#2E86DE','#8E5CC9','#E67E22','#16A3A3','#C2185B','#7F8C8D','#B7950B','#5D6D7E','#D35400','#3949AB','#AD1457'];
 const hash=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h;};
 const kolor=id=>KOLORY[hash(id)%KOLORY.length];
 const rywalNazwa=()=> 'Rywal';
 const PIONKI=window.PodbojPionki;
 let SKIN=PIONKI.current(),SKINS=new Map(),skinZapis=false,skinEpoch=0;
 const skin=(id,moj)=>moj?SKIN:SKINS.get(String(id))||'neutral';
 const SCENY=window.PodbojSceny,SKLEP=window.PodbojSklep,PLANSZA=window.PodbojPlansza;
 const KONTRATAK=window.PodbojKontratak;
 const wygladPlanszy=(id,moj)=>({...(moj?{outfit:SCENY.own(),cosmetics:SKLEP?.own(id)}:GARDEROBA_MAPY.get(id)),skin:skin(id,moj),color:moj?'#27AE60':kolor(id)});
 const awatar=(id,nick,moj)=>PLANSZA.portrait(wygladPlanszy(id,moj));
 const URLP=new URLSearchParams(location.search);
 const status=$('status'),svg=$('mapa'),ark=$('arkusz'),tresc=$('ark-tresc');
 let POW=[],PO=new Map(),PATH=new Map(),STAN=new Map(),JA=null,TYG=null,wybrany=null,PROJ=null;

 const monety=()=>JA?+JA.monety||0:0;
 const MONETA=window.ZPWaluty?.svg("coin",true)||"monet";
 const oblezone=()=>new Map(((TYG&&TYG.oblezenia)||[]).map(o=>[o.k,o]));
 // stolice graczy (k -> owner) i wojewodowie (kod województwa -> {owner,nick})
 const stolice=()=>new Map(((TYG&&TYG.stolice)||[]).map(o=>[o.k,o.owner]));
 const wojewodowie=()=>new Map(((TYG&&TYG.wojewodowie)||[]).map(o=>[o.woj,o]));
 // bezpieczne stolice (wszyscy sąsiedzi należą do właściciela) i tarcze (k -> do kiedy)
 const bezpieczne=()=>new Set(((TYG&&TYG.stolice)||[]).filter(o=>o.bezpieczna).map(o=>o.k));
 const tarcze=()=>new Map(((TYG&&TYG.tarcze)||[]).filter(o=>new Date(o.do)>Date.now()).map(o=>[o.k,o.do]));
 const godzina=t=>new Date(t).toLocaleString('pl-PL',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 const KOSZT_TARCZY=()=>JA&&JA.koszt_tarczy||30;
 // skarby tygodnia (kilka: stolice województw i jeden losowy), powiaty przy granicy Polski, gracze z ochroną nowego startu
 const skarby=()=>new Map((TYG&&TYG.skarby&&TYG.skarby.length?TYG.skarby:(TYG&&TYG.skarb?[{k:TYG.skarb,zdobywcy:TYG.zdobywcy||[]}]:[])).map(o=>[o.k,o]));
 const mojeSkarby=()=>new Set(((JA&&JA.skarby_moje)||[]).map(o=>o.k));
 const granica=()=>new Set((TYG&&TYG.granica)||[]);
 const ochrony=()=>new Map(((TYG&&TYG.ochrony)||[]).filter(o=>new Date(o.do)>Date.now()).map(o=>[o.owner,o.do]));
 // ustawienia ekonomii z serwera (conq_ustawienia) i stolice województw
 const UST=k=>+((JA&&JA.ustawienia&&JA.ustawienia[k])||0);
 const stoliceWoj=()=>new Set((TYG&&TYG.stolice_woj)||[]);
 const weekend=()=>(JA&&JA.weekend)||(TYG&&TYG.weekend)||null;
 const fmtM=n=>Number(n||0).toLocaleString('pl-PL');
 const mamOchrone=()=>!!(JA&&JA.ochrona_do&&new Date(JA.ochrona_do)>Date.now());
 // sąsiedzi stolicy, którzy jeszcze nie są Twoi
 const brakDookola=k=>{const p=PO.get(k);return p?(p.nb||[]).filter(n=>n!==k&&PO.has(n)&&!(STAN.get(n)&&JA&&STAN.get(n).owner===JA.me)):[];};
 const WOJ_NAZWA=k=>ZP.WOJ_KOD[k]||k;
 let WOJ_SRODEK={},captureActive=null,pionkiWidoczne=true,mapLookRaf=0;
 const GARDEROBA_MAPY=PLANSZA.createCache(wyglad,()=>{
  if(!mapLookRaf)mapLookRaf=requestAnimationFrame(()=>{mapLookRaf=0;rysujPionki();odswiezPortrety();});
 });
 const przelaczPionki=$('pd-pionki-mapa');
 przelaczPionki.onclick=()=>{pionkiWidoczne=!pionkiWidoczne;przelaczPionki.setAttribute('aria-pressed',String(pionkiWidoczne));rysujPionki();};
 function odswiezPortrety(){
  const p=STAN.get(wybrany),el=tresc.querySelector('.pd-wlasciciel .pd-ball');
  if(p?.owner&&el&&!ark.hidden)el.outerHTML=awatar(p.owner,p.nick,JA?.me===p.owner);
  $('rows')?.querySelectorAll('tr[data-id] .pd-ranking-ball').forEach(el=>{const id=el.closest('tr').dataset.id;el.innerHTML=awatar(id,'',JA?.me===id);});
 }
 const wybor=$('pd-pionki-panel'),zmien=$('pd-zmien-pionek'),pionekInfo=$('pd-pionek-info');
 function pokazPionek(){
  $('pd-pionek-podglad').innerHTML='<svg class="pd-ball" viewBox="-8 -10 116 120" aria-hidden="true">'+SCENY.actor({skin:SKIN,outfit:SCENY.own(),cosmetics:SKLEP?.own(JA?.me)},'pcs-pawn',0,0,100)+'</svg>';
  $('pd-pionek-nazwa').textContent=PIONKI.name(SKIN);
  wybor.querySelectorAll('[data-pionek]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pionek===SKIN)));
 }
 function zamknijWybor(){wybor.hidden=true;zmien.setAttribute('aria-expanded','false');zmien.focus();}
 zmien.onclick=()=>{if(!wybor.hidden){zamknijWybor();return;}wybor.hidden=false;zmien.setAttribute('aria-expanded','true');wybor.querySelector('[aria-pressed="true"]')?.focus();};
 $('pd-zamknij-pionki').onclick=zamknijWybor;
 wybor.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();zamknijWybor();}});
 const kafel=x=>'<button type="button" class="pd-pionek-kafel" data-pionek="'+x.id+'" aria-label="'+esc(x.nazwa)+', '+esc(x.opis)+'" aria-pressed="false">'+PIONKI.svg(x.id)+'<span>'+esc(x.nazwa)+'</span></button>';
 $('pd-kraje').innerHTML=PIONKI.KRAJE.filter(k=>!['ah','pr','ron'].includes(k.id)).map(kafel).join('');
 $('pd-historyczne').innerHTML=PIONKI.KRAJE.filter(k=>['ah','pr','ron'].includes(k.id)).map(kafel).join('');
 wybor.addEventListener('click',async e=>{
  const b=e.target.closest('[data-pionek]');if(!b||skinZapis)return;
  const code=b.dataset.pionek;if(!PIONKI.KRAJE.some(k=>k.id===code))return;
  skinZapis=true;skinEpoch++;SKIN=code;const local=PIONKI.save(code);pokazPionek();koloruj();pionekInfo.textContent='Wybrano: '+PIONKI.name(code)+'. '+(local?'Zapisano na tym urządzeniu.':'Tylko w tej sesji.');
  try{if(Online.dolaczony()&&Online.podboj.pionek){
   await Online.podboj.pionek(code);
   if(JA)SKINS.set(String(JA.me),code);
   pionekInfo.textContent='Wybrano: '+PIONKI.name(code)+'. Inni gracze zobaczą ten pionek.';
  }}catch(e){pionekInfo.textContent='Wybrano lokalnie. Nie udało się zsynchronizować z grą online.';}
  finally{skinZapis=false;ranking();}
 });
 SKLEP?.mount({getSkin:()=>SKIN,onChanged:monety=>{if(JA){JA.monety=monety;skarbiec();pokazPionek();rysujPionki();odswiezPortrety();}}});
 pokazPionek();
 async function wczytajPionki(){
  const epoch=skinEpoch;
  try{
   if(typeof Online.podboj.pionki==='function'){
    const l=await Online.podboj.pionki();if(Array.isArray(l)){SKINS=new Map(l.filter(o=>o&&PIONKI.KRAJE.some(k=>k.id===o.pionek)).map(o=>[String(o.owner),o.pionek]));}
   }
   if(!skinZapis&&Online.dolaczony()&&typeof Online.podboj.pionek==='function'){
    const code=await Online.podboj.pionek(null);
    if(!skinZapis&&epoch===skinEpoch&&PIONKI.KRAJE.some(k=>k.id===code)){SKIN=code;PIONKI.save(code);pokazPionek();}
   }
  }catch(e){/* starsza wersja serwera: lokalny wybór, neutralny rywal */}
 }
 // ile dobrych odpowiedzi trzeba na cudzy powiat: obrona + 1, stolica jeszcze +1 (najwyżej 8)
 const celAtaku=(k,s)=>Math.min(8,s.score+1+(stolice().get(k)===s.owner?1:0));
 const moje=()=>JA?POW.filter(p=>{const s=STAN.get(p.k);return s&&s.owner===JA.me;}):[];
 function graniczy(p){const m=new Set(moje().map(x=>x.k));return (p.nb||[]).some(k=>m.has(k));}
 // co gracz może zrobić z powiatem (podpowiedź; ostatnie słowo ma serwer)
 function mozliwosci(p){
  const s=STAN.get(p.k)||{},ile=moje().length,moj=JA&&s.owner===JA.me,wolny=!s.owner,obok=ile===0||graniczy(p);
  // nowy start (bez powiatów): wolny albo zwykły cudzy powiat, ale nie twierdza i nie stolica
  const stolicaRywala=!wolny&&stolice().get(p.k)===s.owner;
  return {s,moj,wolny,obok,ile,stolicaRywala,
   zdobadz:wolny&&(ile===0||graniczy(p)),
   umocnij:moj&&s.score<8,
   przebij:!wolny&&!moj&&s.score<8&&(ile>0?graniczy(p):!stolicaRywala),
   pojedynek:!wolny&&!moj&&ile>0&&graniczy(p)&&s.score>=8,
   chroniony:!wolny&&!moj&&ochrony().has(s.owner),
   oslona:!wolny&&!moj&&tarcze().has(p.k),
   tarcza:moj&&!s.pojedynek&&!tarcze().has(p.k)};
 }

 // najkrótsza droga z odciętych powiatów do reszty Twojego terytorium (do podpowiedzi przy oblężeniu)
 function droga(odc){
  if(!JA)return null;const grupa=new Set(odc),obl=new Set((JA.oblezony||[]).map(o=>o.k));
  const cel=new Set(moje().map(p=>p.k).filter(k=>!obl.has(k)));if(!cel.size)return null;
  const prev=new Map(),kol=[];grupa.forEach(k=>{prev.set(k,null);kol.push(k);});
  for(let i=0;i<kol.length;i++){const k=kol[i],p=PO.get(k);if(!p)continue;
   for(const n of p.nb||[]){if(prev.has(n))continue;prev.set(n,k);
    if(cel.has(n)){const sc=[];let x=k;while(x&&!grupa.has(x)){sc.unshift(x);x=prev.get(x);}
     const ile=sc.length;
     // pierwsze kroki: sąsiedzi odciętej grupy leżący na którejś najkrótszej drodze
     const pierwsze=ile?[sc[0]]:[];return {ile,sciezka:sc,pierwsze};}
    kol.push(n);}}
  return null;
 }

 /* ---------- mapa ---------- */
 async function rysujMape(){
  POW=await ZP.loadPowiaty();PO=new Map(POW.map(p=>[p.k,p]));
  const woj=await ZP.loadWoj().catch(()=>[]);
  PROJ=ZP.projection(POW.map(p=>p.f),500,4);
  // środek województwa (do korony wojewody): średnia środków jego powiatów
  const sr={};POW.forEach(p=>{const k=p.k.slice(0,2);(sr[k]=sr[k]||[0,0,0]);sr[k][0]+=p.lon;sr[k][1]+=p.lat;sr[k][2]++;});
  WOJ_SRODEK=Object.fromEntries(Object.entries(sr).map(([k,v])=>[k,[PROJ.x(v[0]/v[2]),PROJ.y(v[1]/v[2])]]));
  svg.setAttribute('viewBox','0 0 500 '+PROJ.H.toFixed(0));
  svg.innerHTML='<g id="gPow">'+POW.map(p=>'<path role="button" tabindex="0" aria-label="'+esc(p.full)+'" data-k="'+p.k+'" d="'+PROJ.path(p.f.geometry,0.7)+'"/>').join('')+'</g>'
   +'<g>'+woj.map(w=>'<path class="woj" d="'+PROJ.path(w.f.geometry,0.9)+'"/>').join('')+'</g><g id="gPionki" aria-hidden="true"></g><g id="gOzn"></g><g id="gAnim" aria-hidden="true"></g>';
  svg.querySelectorAll('#gPow path').forEach(el=>PATH.set(el.dataset.k,el));
  svg.addEventListener('click',e=>{const el=e.target.closest('path[data-k]');if(el)pokazPowiat(el.dataset.k);});
  svg.addEventListener('keydown',e=>{const el=e.target.closest('path[data-k]');if(el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();pokazPowiat(el.dataset.k);}});
  ZP.zoomSvg(svg,$('mapaBox')).reset();
  let raf=0;const obs=new MutationObserver(()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;rysujPionki();});});
  obs.observe(svg,{attributes:true,attributeFilter:['viewBox']});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>rysujPionki()).observe(svg);
  $('laduje').textContent='';
 }
 // start: mapa przybliżona na Twoje powiaty z sąsiadami (albo na wskazany powiat), cała Polska jest pod przyciskiem ⤢
 function przybliz(lista){
  if(!lista.length)return;
  const wsz=new Set();lista.forEach(p=>{wsz.add(p.k);(p.nb||[]).forEach(k=>wsz.add(k));});
  let b=[1e9,1e9,-1e9,-1e9];
  wsz.forEach(k=>{const q=PO.get(k);if(!q)return;const x0=PROJ.x(q.bb[0]),x1=PROJ.x(q.bb[2]),y0=PROJ.y(q.bb[3]),y1=PROJ.y(q.bb[1]);b=[Math.min(b[0],x0),Math.min(b[1],y0),Math.max(b[2],x1),Math.max(b[3],y1)];});
  const H=PROJ.H,prop=H/500;let w=Math.max(b[2]-b[0],140)*1.15,h=Math.max(b[3]-b[1],140*prop)*1.15;
  if(h/w>prop)w=h/prop;else h=w*prop;w=Math.min(w,500);h=Math.min(h,H);
  const cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,x=Math.max(0,Math.min(500-w,cx-w/2)),y=Math.max(0,Math.min(H-h,cy-h/2));
  svg.setAttribute('viewBox',[x,y,w,h].map(v=>v.toFixed(1)).join(' '));
 }
 function koloruj(){
  if(!PATH.size)return;
  const ozn=[],obl=oblezone(),stol=stolice(),sk=skarby(),och=ochrony(),sw=stoliceWoj();
  for(const p of POW){
   const el=PATH.get(p.k),s=STAN.get(p.k),m=mozliwosci(p);
   let f='#FFF6E0';
   if(s&&s.owner)f=JA&&s.owner===JA.me?'var(--pd-moj)':kolor(s.owner);
   else if(JA&&m.zdobadz&&m.ile>0)f='var(--pd-wolny-cel)';
   el.style.fill=f;
   el.setAttribute('aria-label',p.full+(s&&s.owner?' — '+(m.moj?'Twój powiat':String(s.nick||'rywal'))+', obrona '+s.score+' z 8':' — wolny powiat'));
   el.classList.toggle('tw',!!(s&&s.score>=8));
   el.classList.toggle('cel',!!(JA&&m.ile>0&&!m.oslona&&!m.chroniony&&(m.przebij||m.pojedynek||(m.zdobadz))));
   el.classList.toggle('wyb',p.k===wybrany);
   const zn=[];
   if(sk.has(p.k))zn.push('treasure');
   if(sw.has(p.k))zn.push('city');
   if(s&&stol.get(p.k)===s.owner)zn.push('capital');
   if(s&&s.score>=8)zn.push('star');
   if(s&&tarcze().has(p.k))zn.push('shield');
   if(s&&s.owner&&s.owner!==(JA&&JA.me)&&och.has(s.owner))zn.push('new-player');
   if(s&&s.pojedynek)zn.push('swords');
   if(obl.has(p.k))zn.push('flame');
   const w=Math.min(PROJ.x(p.bb[2])-PROJ.x(p.bb[0]),PROJ.y(p.bb[1])-PROJ.y(p.bb[3]));
   const roz=Math.min(11,0.55*w);
   if(zn.length){
    const fallback={treasure:'💰',city:'🏙',capital:'🏛',star:'★',shield:'🛡','new-player':'🐣',swords:'⚔',flame:'🔥'};
    const labels={treasure:'skarb tygodnia',city:'stolica województwa',capital:'stolica gracza',star:'twierdza',shield:'tarcza', 'new-player':'ochrona nowego gracza',swords:'pojedynek',flame:'oblężenie'};
    el.setAttribute('aria-label',el.getAttribute('aria-label')+' · '+zn.map(k=>labels[k]).join(', '));
    ozn.push(window.PAIkony?.mapa(zn,PROJ.x(p.lon),PROJ.y(p.lat),roz,Math.max(roz,w*.9))||'<text class="ozn" font-size="'+roz.toFixed(1)+'" x="'+PROJ.x(p.lon).toFixed(1)+'" y="'+PROJ.y(p.lat).toFixed(1)+'">'+zn.map(k=>fallback[k]).join('')+'</text>');
   }
  }
  wojewodowie().forEach((o,woj)=>{const c=WOJ_SRODEK[woj];if(c)ozn.push(window.PAIkony?.mapa(['crown'],c[0],c[1],16)||'<text class="ozn korona" font-size="16" x="'+c[0].toFixed(1)+'" y="'+c[1].toFixed(1)+'">👑</text>');});
  const w=PATH.get(wybrany);if(w)w.parentNode.appendChild(w);   // obrys wybranego na wierzchu
  $('gOzn').innerHTML=ozn.join('');
  rysujPionki();
 }

 // Pionki są odrębnymi znacznikami, geometria granic i kolor właściciela nie zmieniają się.
 function rysujPionki(){
  const g=$('gPionki');if(!g||!PROJ)return;
  const v=svg.getAttribute('viewBox').split(/[ ,]+/).map(Number);
  const ctm=svg.getScreenCTM();if(!ctm||!ctm.a||!ctm.d)return;
  GARDEROBA_MAPY.setScope(JA?.me);
  const items=POW.filter(p=>STAN.get(p.k)?.owner).map(p=>{const s=STAN.get(p.k);return {k:p.k,owner:s.owner,score:s.score,x:PROJ.x(p.lon),y:PROJ.y(p.lat)};});
  const visible=pionkiWidoczne?PLANSZA.select(items,{view:v,scaleX:ctm.a,scaleY:ctm.d,selected:wybrany,me:JA?.me,skip:captureActive,capitals:stolice()}):[];
  // Tylko unikalni właściciele widocznych pionków i otwartego arkusza, bez lawiny RPC.
  const selectedOwner=STAN.get(wybrany)?.owner;
  GARDEROBA_MAPY.update([selectedOwner,...visible.map(a=>a.owner)]);
  g.innerHTML=visible.map(a=>PLANSZA.marker(a,wygladPlanszy(a.owner,a.own))).join('');
 }
 function pokazPrzejecie(k){
  if(!JA||!k||!PO.has(k))return false;
  const v=PIONKI.takeCapture(k,JA.me,STAN);if(!v)return false;
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return false;
  const p=PO.get(k),q=PIONKI.retreat(p,PO,STAN,v.oldOwner),g=$('gAnim');
  const ct=svg.getScreenCTM();if(!g||!ct||!ct.a)return false;
  const loc={x:PROJ.x(p.lon),y:PROJ.y(p.lat)},dest=q?{x:PROJ.x(q.lon),y:PROJ.y(q.lat)}:null;
  const zoomScale=(56/100)/Math.abs(ct.a);
  captureActive=k;g.innerHTML=PIONKI.mapScene(v,loc,dest,zoomScale,SCENY.actor);
  // Przez moment odłóż docelowy pionek, zwycięzca z animacji zajmie jego miejsce.
  const pawn=$('gPionki').querySelector('[data-pionek-k="'+k+'"]');if(pawn)pawn.style.visibility='hidden';
  setTimeout(()=>{captureActive=null;g.innerHTML='';rysujPionki();},2550);
  return true;
 }

 // Zdalny strój wyłącznie z opublikowanego profilu. Prywatne stroje pozostają prywatne.
 const garderoby=new Map();
 async function wyglad(id){
  if(!id)return {};
  if(JA&&id===JA.me)return {skin:SKIN,outfit:SCENY.own(),cosmetics:SKLEP?.own(id),nick:Online.profilLokalny()?.nick||'Ty',color:'#27AE60'};
  const key=String(id);let p=garderoby.get(key);
  if(!p||Date.now()-p.at>60000){let outfit={};try{const profile=await Promise.race([Online.profil(id),new Promise(r=>setTimeout(()=>r(null),1600))]);outfit=SCENY.publicOutfit(profile);}catch(e){}p={at:Date.now(),outfit};garderoby.set(key,p);}
  return {skin:skin(id,false),outfit:p.outfit,cosmetics:await SKLEP?.look(id),color:kolor(id)};
 }
 // Odczyt misji jest niezależny od potwierdzonego kursora scen.
 const kontrHistoria=KONTRATAK?.createHistory(after=>SCENY.feed(after),renderKontratak);
 let kontrStartBusy=false;
 function kontrOcena(k){
  if(!JA||!PO.has(k)||!TYG)return KONTRATAK?.decide(null,null)||{kind:null,reason:'Ładowanie mapy.'};
  const m=mozliwosci(PO.get(k)),ocena=KONTRATAK.decide(m,JA);
  if(m.stolicaRywala&&JA.stolice_ataki){
   const post=JA.stolice_ataki[k];ocena.desc='Stolica: '+(+(post?.wygrane||post)||0)+'/3 zwycięstw. '+(m.pojedynek?'Twierdza: pojedynek 24 h.':'');
  }
  return ocena;
 }
 function kontrMapa(k){
  if(!PO.has(k))return;
  przybliz([PO.get(k)]);pokazPowiat(k);$('mapaBox').scrollIntoView?.({block:'nearest'});
 }
 function kontrIdz(k){
  const box=$('pdKontratak');
  if(box&&!box.hidden&&box.querySelector('[data-pko-map="'+k+'"]')){box.scrollIntoView?.({block:'start'});box.querySelector('[data-pko-map="'+k+'"]')?.focus({preventScroll:true});}
  else kontrMapa(k);
 }
 function renderKontratak(){
  if(!KONTRATAK||!kontrHistoria)return;
  KONTRATAK.render($('pdKontratak'),kontrHistoria,{me:JA?.me,state:STAN,byCounty:PO,eligibility:kontrOcena,avatar:id=>awatar(id,'',false)},{
   navigate:kontrMapa,
   attack:async(k,b)=>{if(kontrStartBusy)return;const ocena=kontrOcena(k),m=kontrHistoria.map.get(k);
    if(!ocena.kind||!m?.loss||m.recovered||STAN.get(k)?.owner===JA?.me){ZP.komunikat(ocena.reason||'Misja nie jest już dostępna.');renderKontratak();return;}
    kontrStartBusy=true;try{await graj(k,ocena.kind,null,b);}finally{kontrStartBusy=false;}
   }
  });
 }
 let eventCheck=false,sceneDialog=null;
 const cursorKey=me=>'pcs-cursor:'+me;
 const getCursor=me=>{try{return Math.max(0,Number(localStorage.getItem(cursorKey(me)))||0);}catch(e){return 0;}};
 const putCursor=(me,id)=>{try{localStorage.setItem(cursorKey(me),String(id));}catch(e){}};
 async function wydarzeniaScen(){
  if(eventCheck||sceneDialog?.open||!JA||document.hidden)return;
  eventCheck=true;const me=JA.me;
  try{
   let rows;const after=getCursor(me);
   try{rows=await SCENY.feed(after);}catch(e){return await fallbackScen(me);}
   if(!Array.isArray(rows)||JA?.me!==me)return;
   zapiszMigawke(me);
   kontrHistoria?.observe(me,rows,after);
   const kolej=rows.filter(e=>e&&Number.isSafeInteger(+e.id)&&+e.id>getCursor(me)).sort((a,b)=>+a.id-+b.id);
   for(let i=0;i<kolej.length;i++){
    const e=kolej[i];if(JA?.me!==me||document.hidden)break;
    const batch=[e];
    // Jeden pożar dla wielu jednocześnie odciętych powiatów, nie lawina okien.
    if(['siege','relief'].includes(e.kind))while(i+1<kolej.length){const b=kolej[i+1];if(b.kind!==e.kind||b.attacker!==e.attacker||b.defender!==e.defender||Math.abs(new Date(b.created)-new Date(e.created))>2000)break;batch.push(b);i++;}
    const fresh=SCENY.unseen(me,batch);
    if(fresh.length){const v=await SCENY.fromEvent(fresh[0],me,wyglad);
     if(v&&JA?.me===me){const mk=kontrHistoria?.map.get(fresh[0].k);await dialogSceny({...v,kontratak:mk?.recovery===+fresh[0].id,label:fresh.map(x=>PO.get(x.k)?.full||x.k).join(', ')},fresh[0].k);}
     SCENY.markShown(me,fresh.map(x=>x.id));
    }
    putCursor(me,+batch.at(-1).id);
   }
  }catch(e){/* kolejna synchronizacja ponowi odczyt */}finally{eventCheck=false;}
 }
 function dialogSceny(v,k){
  return new Promise(resolve=>{
   if(sceneDialog?.open){resolve();return;}
   const d=document.createElement('dialog');d.className='pcs-event-dialog';d.setAttribute('aria-label','Wiadomość z Podboju');
   const isLoss=v.kind==='loss'||(v.defending&&v.kind!=='relief')||(v.kind==='relief'&&!v.defending);
   const title=v.kind==='relief'?'Odsiecz i odbudowa':isLoss?'Wieści z frontu':v.kontratak?'Kontratak zakończony':v.kind==='capital'?'Walka o stolicę':'Twoje imperium';
   const opis=v.kind==='loss'?(v.attacker?.nick||'Rywal')+' przejął Twój powiat.':v.kind==='siege'?(v.defending?'Twoje terytorium zostało odcięte.':'Odciąłeś powiaty rywala.'):v.kind==='capital'?(v.defending?'Rywal przełamał obronę Twojej stolicy.':'Przełamałeś obronę stolicy rywala.'):v.kind==='relief'?(v.defending?'Połączyłeś odcięte tereny z resztą swojego kraju. Czas odbudować domy!':(v.attacker?.nick||'Rywal')+' połączył odcięty teren z resztą kraju. Odbudowuje domy.') :'';
   d.innerHTML='<h2>'+title+'</h2>'+(opis?'<p>'+esc(opis)+'</p>':'')+SCENY.scene(v)+(v.kontratak&&KONTRATAK?KONTRATAK.resultBanner(v.label):'')+(v.kind==='loss'&&KONTRATAK?'<button class="klocek" type="button" data-scene-counter>Kontratak · odbij powiat</button>':'')+'<button class="klocek" type="button" data-scene-close>Rozumiem</button><button class="klocek jasny" type="button" data-scene-map>Pokaż powiat</button>';
   document.body.appendChild(d);sceneDialog=d;
   d.querySelector('[data-scene-close]').onclick=()=>d.close();
   const counterBtn=d.querySelector('[data-scene-counter]');if(counterBtn)counterBtn.onclick=()=>{d.close();kontrIdz(k);};
   d.querySelector('[data-scene-map]').onclick=()=>{d.close();if(PO.has(k)){przybliz([PO.get(k)]);pokazPowiat(k);$('mapaBox').scrollIntoView?.({block:'nearest'});}};
   d.addEventListener('close',()=>{d.remove();sceneDialog=null;resolve();},{once:true});
   if(typeof d.showModal==='function')d.showModal();else{d.setAttribute('open','');d.close=()=>{d.remove();sceneDialog=null;resolve();};}
  });
 }
 // Zgodność ze starszym serwerem: powiadomienia z porównania dwóch potwierdzonych
 // migawek mapy, także po powrocie na telefonie. Nie odgadujemy nieznanego wydarzenia.
 function migawka(me){
  const own=Object.fromEntries([...STAN].filter(([,v])=>v.owner===me).map(([k,v])=>[k,v.score]));
  const siege=Object.fromEntries((TYG?.oblezenia||[]).filter(e=>e.owner===me||e.oblegajacy===me).map(e=>[e.k,{owner:e.owner,by:e.oblegajacy,end:e.koniec}]));
  return {own,siege,at:Date.now()};
 }
 function zapiszMigawke(me){try{localStorage.setItem('pcs-state:'+me,JSON.stringify(migawka(me)));}catch(e){}}
 async function fallbackScen(me){
  let old;try{old=JSON.parse(localStorage.getItem('pcs-state:'+me)||'null');}catch(e){}
  const now=migawka(me);zapiszMigawke(me);
  if(!old||!old.own||!old.siege||JA?.me!==me)return;
  for(const [k] of Object.entries(old.own)){
   const a=STAN.get(k);if(now.own[k]!=null||!a?.owner||a.owner===me)continue;
   await dialogSceny({kind:'loss',attacker:{...await wyglad(a.owner),nick:a.nick},defender:await wyglad(me),label:PO.get(k)?.full||k},k);
  }
  for(const [k,o] of Object.entries(now.siege)){
   if(old.siege[k]?.by===o.by&&old.siege[k]?.end===o.end)continue;
   await dialogSceny({kind:'siege',defending:o.owner===me,attacker:await wyglad(o.by),defender:await wyglad(o.owner),label:PO.get(k)?.full||k},k);
  }
 }
 /* ---------- dane z serwera ---------- */
 async function odswiez(){
  if(!Online.enabled()){status.textContent='Podbój wymaga połączenia z rankingiem online.';return;}
  try{
   const [mapa,ja,tyg]=await Promise.all([Online.podboj.mapa(),Online.dolaczony()?Online.podboj.ja().catch(()=>null):null,Online.podboj.tydzien().catch(()=>null)]);
   STAN=new Map((mapa||[]).map(r=>[r.k,r]));JA=ja||null;TYG=tyg||null;status.textContent='';
   if(JA&&(JA.zarobek>0||JA.zadania_monety>0))ZP.komunikat([JA.zarobek>0?'Od ostatniej wizyty: +'+fmtM(JA.zarobek):'',JA.zadania_monety>0?'zadania dnia: +'+fmtM(JA.zadania_monety):''].filter(Boolean).join(', ')+' monet',4500);
  }catch(e){status.textContent=/conq_|function|schema/i.test(e.message)?'Podbój jeszcze się uruchamia. Spróbuj za chwilę.':'Brak połączenia: '+e.message;return;}
  await wczytajPionki();
  GARDEROBA_MAPY.setScope(JA?.me);
  SKLEP?.sync(JA?.me);
  liczniki();skarbiec();skarbTygodnia();zadania();komunikaty();koloruj();
  const zarobek=JA?Math.max(0,+JA.zarobek||0)+Math.max(0,+JA.zadania_monety||0):0;
  if(zarobek&&window.ZPWaluty)ZPWaluty.lot("coin",zarobek,document.querySelector("#skarbiec .pd-moneta"));
  if(wybrany&&!ark.hidden)pokazPowiat(wybrany,true);
  if(kontrHistoria){renderKontratak();void kontrHistoria.sync(JA?.me);}
  if(JA)void wydarzeniaScen();
 }
 function liczniki(){
  const m=moje();
  $('ileMoich').textContent=JA?m.length:'–';
  $('ileTwierdz').textContent=JA?m.filter(p=>STAN.get(p.k).score>=8).length:'–';
  $('ileAtakow').textContent=JA?Math.max(0,JA.limit-JA.ataki)+'/'+JA.limit:'–';
 }
 // skarbiec: monety, dochód dzienny i zakup dodatkowego ataku
 function skarbiec(){
  const box=$('skarbiec');box.hidden=!JA;if(!JA)return;
  $('monety').textContent=JA.monety;
  const wk=weekend();
  $('monety').textContent=fmtM(JA.monety);
  $('dochodInfo').textContent='monet · +'+fmtM(JA.dochod_godzinowy)+' co godzinę · +'+fmtM(JA.dzienne)+' codziennie'+(wk&&wk.teraz?' · 🎉 weekend':'')+(JA.przygraniczne?' · 🛂 '+JA.przygraniczne+' przy granicy':'');
  $('kosztAtaku').innerHTML=fmtM(JA.koszt_ataku)+' '+MONETA;
  if(window.ZPNaglowek&&ZPNaglowek.saldo)ZPNaglowek.saldo(JA.monety);
  const pelny=JA.limit>=(UST('ataki_max')||50);
  $('kupAtak').disabled=JA.monety<JA.koszt_ataku||pelny;
  $('kupAtak').title=pelny?'Masz już '+JA.limit+' ataków na dziś (więcej się nie da)':'';
 }
 // zakup podpowiedzi w skarbcu z nagłówka zmienia saldo: odśwież stan gracza
 document.addEventListener('zp-saldo',()=>{odswiez().catch(()=>{});});
 $('kupAtak').onclick=async e=>{const b=e.currentTarget;if(!JA)return;
  if(!confirm('Kupić dodatkowy atak na dziś za '+fmtM(JA.koszt_ataku)+' monet?'+(JA.koszt_ataku_przyrost&&(UST('przyrost_od')||0)<=+new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'}).replace(/-/g,'')?' Każdy kolejny dziś będzie o '+fmtM(JA.koszt_ataku_przyrost)+' droższy.':'')))return;
  b.disabled=true;try{const r=await Online.podboj.kupAtak();ZP.komunikat('Masz dodatkowy atak! Dziś: '+r.limit+' ataków. Następny kosztuje '+fmtM(r.koszt_ataku)+' monet.');await odswiez();}catch(er){ZP.komunikat(er.message);b.disabled=false;}};
 // nagroda za skarb zależy od miejsca: 1. 100 monet i legendarna paczka, 2.–3. 50 i złota, dalsi 25 i srebrna
 const NAGRODY=()=>(TYG&&TYG.skarb_nagrody)||[500,250,100];
 const NAGRODA_SKARBU=n=>n<=1?fmtM(NAGRODY()[0])+' '+MONETA+' i legendarna paczka':n<=3?fmtM(NAGRODY()[1])+' '+MONETA+' i złota paczka':fmtM(NAGRODY()[2])+' '+MONETA+' i srebrna paczka';
 function skarbTygodnia(){
  const box=$('skarbTyg'),sk=[...skarby().values()].filter(o=>PO.has(o.k));if(!sk.length){box.hidden=true;return;}
  const moje=mojeSkarby();
  const koniec=(()=>{const d=new Date(),dz=(d.getDay()+6)%7,n=new Date(d);n.setDate(d.getDate()+7-dz);n.setHours(0,0,0,0);const h=Math.max(0,Math.round((n-d)/36e5));return h>=24?Math.floor(h/24)+' d '+(h%24)+' h':h+' h';})();
  box.innerHTML='<h2>'+ik('treasure')+' Skarby tygodnia<small>'+moje.size+' / '+sk.length+' · jeszcze '+koniec+'</small></h2>'
   +'<p class="pd-skarb-zasady">Skarby leżą w wolnych miastach na prawach powiatu. Każdy liczy się osobno: pierwszy zdobywca '+NAGRODA_SKARBU(1)+', 2. i 3. '+NAGRODA_SKARBU(2)+', kolejni '+NAGRODA_SKARBU(4)+'.</p>'
   +sk.map(o=>{const p=PO.get(o.k),zd=o.zdobywcy||[],mj=moje.has(o.k);
    return '<div class="pd-skarb-rzad'+(mj?' zdobyty':'')+'"><span class="ik" aria-hidden="true">'+(mj?ik('check','Zdobyty'):o.stolica_woj?ik('city','Stolica województwa'):ik('compass','Skarb'))+'</span><div><b>'+esc(p.full)+'</b><small>'
     +(mj?'Zdobyty!':zd.length?'Zdobywców: '+zd.length+' ('+esc(zd[0].nick)+' pierwszy). Teraz: '+NAGRODA_SKARBU(zd.length+1)+'.':'Nikt jeszcze nie dotarł: '+NAGRODA_SKARBU(1)+'.')
     +'</small></div><button class="klocek jasny" type="button" data-skarb="'+esc(o.k)+'">Pokaż</button></div>';}).join('');
  box.hidden=false;
  box.querySelectorAll('[data-skarb]').forEach(b=>b.onclick=()=>{const p=PO.get(b.dataset.skarb);przybliz([p]);pokazPowiat(p.k);});
 }
 function zadania(){
  const box=$('zadania');if(!JA||!JA.zadania){box.hidden=true;return;}
  const z=JA.zadania,ile=z.filter(x=>x.zrobione).length;
  box.innerHTML='<h2>'+ik('clipboard')+' Zadania dnia<small>'+ile+' / '+z.length+(JA.komplet?' · komplet ✓':'')+'</small></h2><ul>'
   +z.map(x=>'<li class="'+(x.zrobione?'ok':'')+'"><i>'+(x.zrobione?'✓':'')+'</i><span>'+esc(x.opis)+'</span><em>+'+fmtM(UST('zadanie'))+' '+MONETA+'</em></li>').join('')
   +'</ul><small style="font-weight:700;color:var(--braz-2);font-size:12px">Za komplet trzech jeszcze +'+fmtM(UST('zadania_komplet'))+' monet. Nagroda wpada sama po grze.</small>';
  box.hidden=false;
 }
 const zostalo=t=>{const ms=new Date(t)-Date.now();if(ms<=0)return 'chwila';const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000);return h?h+' h '+m+' min':m+' min';};
 function komunikaty(){
  const box=$('komunikaty'),html=[];
  if(!Online.dolaczony())html.push('<div class="pole pd-alert zloto"><div><b>Dołącz do gry</b><small>Wpisz pseudonim w rankingu, a zaczniesz zdobywać powiaty.</small></div><a class="klocek" href="ranking.html">Dołącz</a></div>');
  else if(JA&&!moje().length)html.push(JA['grał']
   ?'<div class="pole pd-alert zloto"><div><b>'+ik('sprout')+' Nowy start</b><small>Straciłeś wszystkie powiaty, ale gra toczy się dalej. Zacznij od dowolnego wolnego powiatu albo zwykłego cudzego (nie twierdzy i nie stolicy). Dostaniesz 48 h ochrony'+(JA.odbudowa?' i 40 monet na odbudowę':'')+'.</small></div></div>'
   :'<div class="pole pd-alert zloto"><div><b>Wybierz pierwszy powiat</b><small>Stuknij dowolny wolny powiat albo zwykły cudzy (nie twierdzę i nie stolicę). Przez 48 h nikt Cię nie zaatakuje, a potem możesz atakować tylko sąsiednie.</small></div></div>');
  if(mamOchrone()&&moje().length)html.push('<div class="pole pd-alert zloto"><div><b>'+ik('new-player')+' Ochrona do '+godzina(JA.ochrona_do)+'</b><small>Nikt nie może zaatakować Twoich powiatów. Ochrona kończy się wcześniej, jeśli sam zaatakujesz innego gracza, więc najpierw zajmij wolne powiaty dookoła.</small></div></div>');
  if(JA){
   const wk=weekend();
   if(wk&&wk.teraz)html.push('<div class="pole pd-alert zloto"><div><b>'+ik('party')+' Weekend (sobota–niedziela): produkcja ×5</b><small>Do niedzieli '+godzina(wk.do)+': '+fmtM(UST('dzienne_weekend'))+' monet dziennie i '+fmtM(UST('godzinowe_weekend'))+' za każdy powiat co godzinę. Teraz zarabiasz '+fmtM(JA.dochod_godzinowy)+' na godzinę.</small></div></div>');
   else if(wk&&new Date(wk.od)-Date.now()<36e5*24)html.push('<div class="pole pd-alert"><div><b>'+ik('party')+' Weekend tuż-tuż</b><small>Od piątku 23:45 do niedzieli 23:45 produkcja ×5: '+fmtM(UST('dzienne_weekend'))+' monet dziennie i '+fmtM(UST('godzinowe_weekend'))+' za powiat co godzinę.</small></div></div>');
   if(JA.powiaty>=10&&!JA.stolica)html.push('<div class="pole pd-alert zloto"><div><b>'+ik('capital')+' Masz '+JA.powiaty+' powiatów: wybierz stolicę!</b><small>Stuknij swój powiat i „Ustaw stolicę”. Stolica daje podwójny dochód i +1 do obrony (gdy wszystko dookoła jest Twoje: potrójny dochód i +1 atak dziennie), ale jej utrata to łup 20% Twoich monet dla zdobywcy.</small></div></div>');
   if(JA.stolica&&JA.stolica_bezpieczna)html.push('<div class="pole pd-alert zloto"><div><b>'+ik('capital')+' Bezpieczna stolica</b><small>Wszystkie powiaty dookoła stolicy są Twoje: potrójny dochód ze stolicy i +1 atak każdego dnia.</small></div></div>');
   if(JA.wojewoda&&JA.wojewoda.length)html.push('<div class="pole pd-alert zloto"><div><b>'+ik('crown')+' Jesteś wojewodą: '+JA.wojewoda.map(WOJ_NAZWA).map(esc).join(', ')+'</b><small>Masz wszystkie powiaty tego województwa: podwójny dochód z każdego z nich. Pilnuj granic!</small></div></div>');
   (JA.obrony||[]).forEach(d=>{const p=PO.get(d.k);html.push('<div class="pole pd-alert pilne"><div><b>'+ik('swords')+' '+esc(d.nick)+' atakuje twierdzę</b><small>'+esc(p?p.full:d.k)+': rywal ma '+d.wynik+' z 8. Zostało '+zostalo(d.expires)+'.</small></div><button class="klocek" data-obrona="'+esc(d.id)+'" data-k="'+esc(d.k)+'" data-cel="'+d.wynik+'" data-rywal="'+esc(d.nick)+'">Broń</button></div>');});
   (JA.moje_pojedynki||[]).forEach(d=>{const p=PO.get(d.k);html.push('<div class="pole pd-alert"><div><b>'+ik('hourglass')+' Czekasz na '+esc(d.nick)+'</b><small>'+esc(p?p.full:d.k)+': Twój wynik '+d.wynik+' z 8. Jeśli nie odpowie w '+zostalo(d.expires)+', '+(stolice().has(d.k)&&JA.stolice_ataki?'zyskasz jedno z trzech zwycięstw nad stolicą.':'twierdza jest Twoja.')+'</small></div></div>');});
   // oblężenia: grupujemy odcięte powiaty po rywalu i czasie końca
   const grupy=(l,nick)=>{const g={};(l||[]).forEach(o=>{const kl=o.nick+'|'+o.koniec;(g[kl]=g[kl]||{nick:o.nick,koniec:o.koniec,odsiecz:o.odsiecz,k:[]}).k.push(o.k);});return Object.values(g);};
   grupy(JA.oblezony).forEach(o=>{const n=o.k.map(k=>PO.get(k)?PO.get(k).short:k),dr=droga(o.k);
    html.push('<div class="pole pd-alert pilne"><div><b>'+ik('flame')+' Oblężenie: '+esc(o.nick)+' odciął Twoje powiaty</b><small>'+esc(n.join(', '))+'. Dojdź do nich w '+zostalo(o.koniec)+', inaczej przejdą do rywala. '
     +(dr&&dr.ile>0?(dr.ile===1?'Wystarczy zdobyć jeden powiat: '+esc(dr.pierwsze.map(k=>PO.get(k).short).join(' albo '))+'.':'Najkrótsza droga: '+dr.ile+' powiatów, zacznij od: '+esc(dr.pierwsze.map(k=>PO.get(k).short).join(' albo '))+'.'):'')+'</small></div>'
     +'<button class="klocek" data-droga="'+esc(o.k.join(','))+'">Pokaż</button></div>');});
   grupy(JA.oblegam).forEach(o=>{const n=o.k.map(k=>PO.get(k)?PO.get(k).short:k);html.push('<div class="pole pd-alert zloto"><div><b>'+ik('flame')+' Oblegasz powiaty gracza '+esc(o.nick)+'</b><small>'+esc(n.join(', '))+'. Jeśli wytrzymasz '+zostalo(o.koniec)+', przejdą do Ciebie.</small></div></div>');});
  }
  box.innerHTML=html.join('');
  box.querySelectorAll('[data-obrona]').forEach(b=>b.onclick=()=>graj(b.dataset.k,'obrona',b.dataset.obrona,b));
  box.querySelectorAll('[data-droga]').forEach(b=>b.onclick=()=>{const odc=b.dataset.droga.split(','),dr=droga(odc);
   przybliz(odc.concat(dr?dr.sciezka:[]).map(k=>PO.get(k)).filter(Boolean));if(dr&&dr.pierwsze[0])pokazPowiat(dr.pierwsze[0]);});
 }
 async function ranking(){
  try{const l=await Online.podboj.ranking();const rows=$('rows');
   rows.innerHTML=(l||[]).map(r=>'<tr class="klik'+(JA&&r.public_id===JA.me?' moj':'')+'" data-id="'+esc(r.public_id)+'" data-n="'+esc(r.nickname)+'"><td>'+r.place+'</td><td><span class="pd-kropka" style="display:inline-block;width:10px;height:10px;border-radius:3px;border:2px solid var(--braz);margin-right:6px;background:'+(JA&&r.public_id===JA.me?'var(--pd-moj)':kolor(r.public_id))+'"></span>'+'<span class="pd-ranking-ball">'+awatar(r.public_id,r.nickname,JA&&r.public_id===JA.me)+'</span>'+esc(r.nickname)+(()=>{const n=[...wojewodowie().values()].filter(o=>o.owner===r.public_id).length;return n?' <span title="wojewoda">'+ik('crown','Wojewoda').repeat(Math.min(n,3))+'</span>':'';})()+'</td><td>'+r.powiaty+(r.twierdze?' · '+r.twierdze+'★':'')+'</td></tr>').join('')
    ||'<tr><td colspan="3">Nikt jeszcze nie zdobył powiatu. Bądź pierwszy!</td></tr>';
   rows.querySelectorAll('tr[data-id]').forEach(tr=>tr.onclick=()=>{location.href='ranking.html?gracz='+encodeURIComponent(tr.dataset.id)+'&n='+encodeURIComponent(tr.dataset.n);});
  }catch(e){}
 }

 /* ---------- arkusz powiatu ---------- */
 function otworz(html){tresc.innerHTML=html;ark.hidden=false;document.body.classList.add('arkusz-otwarty');requestAnimationFrame(()=>ark.classList.add('widac'));}
 function zamknij(){ark.classList.remove('widac');document.body.classList.remove('arkusz-otwarty');wybrany=null;koloruj();setTimeout(()=>{if(!ark.classList.contains('widac'))ark.hidden=true;},250);}
 ark.addEventListener('click',e=>{if(e.target.closest('[data-zamknij]'))zamknij();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ark.hidden)zamknij();});
 const pasek=(n,moj)=>'<div class="pd-pasek'+(moj?' moj':'')+'" aria-label="Obrona '+n+' z 8">'+Array.from({length:8},(_,i)=>'<i class="'+(i<n?'pelne':'')+'"></i>').join('')+'</div>';

 function pokazPowiat(k,odswiezenie){
  const p=PO.get(k);if(!p)return;wybrany=k;koloruj();
  const m=mozliwosci(p),s=m.s,akcje=[];
  let opis='';
  if(m.wolny)opis='<div class="pd-wlasciciel"><div><b>Wolny powiat</b><small>Zdobędziesz go od 5 dobrych odpowiedzi na 8.</small></div></div>';
  else opis='<div class="pd-wlasciciel">'+awatar(s.owner,m.moj?'Ty':s.nick,m.moj)+'<div><b>'+(m.moj?'Twój powiat':esc(s.nick))+(s.score>=8?' · twierdza ★':'')+(stolice().get(k)===s.owner?' · 🏛️ stolica':'')+'</b><small>'+(wojewodowie().get(k.slice(0,2))&&wojewodowie().get(k.slice(0,2)).owner===s.owner?'👑 wojewoda '+esc(WOJ_NAZWA(k.slice(0,2)))+' · ':'')+'Obrona '+s.score+' z 8'+(s.pojedynek?' · trwa pojedynek':'')+(oblezone().has(k)?' · 🔥 oblężony':'')+(tarcze().has(k)?' · 🛡️ tarcza do '+godzina(tarcze().get(k)):'')+(m.chroniony?' · 🐣 nowy gracz, ochrona do '+godzina(ochrony().get(s.owner)):'')+'</small>'+pasek(s.score,m.moj)+'</div></div>';
  const atakiZostalo=JA?JA.limit-JA.ataki:0;
  if(!Online.dolaczony())akcje.push('<a class="klocek" href="ranking.html">Dołącz, żeby walczyć</a>');
  else if(!JA)akcje.push('<p class="uwaga">Ładowanie Twojego stanu…</p>');
  else{
   const blokada=s.pojedynek?'O ten powiat trwa pojedynek.':m.chroniony?esc(s.nick)+' dopiero zaczyna i ma ochronę do '+godzina(ochrony().get(s.owner))+'. Zaatakuj kogoś innego.':m.oslona?'Ten powiat chroni tarcza do '+godzina(tarcze().get(k))+'. Zaatakuj inny albo wróć później.':atakiZostalo<=0?'Wykorzystałeś dzisiejsze ataki. Kup kolejny za '+fmtM(JA.koszt_ataku)+' monet albo wróć jutro.':'';
   if(m.zdobadz)akcje.push(przycisk('atak',ik('flag')+' Zdobądź','potrzeba 5 z 8',blokada));
   if(m.umocnij)akcje.push(przycisk('atak',ik('shield')+' Umocnij','masz '+s.score+' z 8, zagraj lepiej',blokada));
   if(m.przebij)akcje.push(przycisk('atak',m.ile?ik('swords')+' Przebij':ik('sprout')+' Zacznij tutaj','potrzeba '+celAtaku(k,s)+' z 8'+(stolice().get(k)===s.owner?' · stolica: łup 20% monet':'')+(mamOchrone()?' · stracisz ochronę':''),blokada));
   if(m.pojedynek)akcje.push(przycisk('pojedynek',ik('swords')+' Pojedynek 24 h','obrońca ma dobę na odpowiedź'+(mamOchrone()?' · stracisz ochronę':''),blokada));
   if(m.tarcza)akcje.push('<button class="klocek jasny dwulinia" id="tarcza"'+(monety()<KOSZT_TARCZY()||(JA.tarcze||0)>=2?' disabled':'')+'><span class="pa-ikona-tytul">'+ik('shield')+' Tarcza 24 h</span><small>'+((JA.tarcze||0)>=2?'masz już 2 tarcze':KOSZT_TARCZY()+' '+MONETA+' · masz '+monety()+' · nikt nie zaatakuje przez dobę')+'</small></button>');
   if(atakiZostalo<=0&&(m.zdobadz||m.umocnij||m.przebij||m.pojedynek))akcje.push('<button class="klocek jasny dwulinia" id="kupAtak2"'+(monety()<JA.koszt_ataku?' disabled':'')+'><span class="pa-ikona-tytul">'+ik('plus')+' Dodatkowy atak</span><small>'+fmtM(JA.koszt_ataku)+' '+MONETA+' · masz '+fmtM(monety())+'</small></button>');
   if(m.moj&&JA.powiaty>=10&&JA.stolica!==k)akcje.push('<button class="klocek jasny dwulinia" id="stolica"'+(JA.stolica&&monety()<JA.koszt_stolicy?' disabled':'')+'><span class="pa-ikona-tytul">'+ik('capital')+' '+(JA.stolica?'Przenieś tu stolicę':'Ustaw stolicę')+'</span><small>'+(JA.stolica?JA.koszt_stolicy+' '+MONETA+' · masz '+monety():'za darmo · podwójny dochód i +1 obrony')+'</small></button>');
   if(m.moj&&JA.stolica===k){const br=brakDookola(k);
    akcje.unshift('<p class="uwaga">'+ik('capital')+' To Twoja stolica: +1 do obrony i '+(br.length?'podwójny dochód. Zajmij wszystkie powiaty dookoła (brakuje: '+esc(br.map(n=>PO.get(n).short).join(', '))+'), a będzie bezpieczna: potrójny dochód i +1 atak dziennie.':'<b>bezpieczna</b>: wszystko dookoła jest Twoje, więc potrójny dochód i +1 atak dziennie.')+' '+(JA.stolice_ataki?'Przeciwnik musi wygrać trzy razy, by ją zdobyć. ':'')+'Jeśli ją stracisz, zdobywca zabierze 20% Twoich monet.</p>');}
   if(!m.moj&&!m.wolny&&stolice().get(k)===s.owner){const post=JA.stolice_ataki?.[k];akcje.unshift('<p class="uwaga">'+ik('capital')+' Stolica gracza '+esc(s.nick)+': '+(JA.stolice_ataki?'zwycięstwa '+(+(post?.wygrane||post)||0)+' / 3. ':'')+'Potrzeba o 1 dobrą odpowiedź więcej, a zdobycie da łup 20% jego monet.</p>');}
   if(stoliceWoj().has(k)){const zd=(JA.stolice_woj_zdobyte||[]).includes(k);
    akcje.unshift('<p class="uwaga">'+ik('city')+' Stolica województwa: właściciel ma +'+UST('stolica_woj_szanse')+' atak dziennie i +'+fmtM(UST('stolica_woj_dzienne'))+' monet codziennie (w weekend '+fmtM(UST('stolica_woj_dzienne_weekend'))+'). '+(zd?'Premię za pierwsze dojście już masz.':'Za pierwsze zdobycie: +'+fmtM(UST('stolica_woj_odkrycie'))+' monet.')+'</p>');}
   if(granica().has(k))akcje.push('<p class="uwaga">'+ik('passport')+' Powiat przy granicy Polski: podwójna stawka co godzinę dla właściciela.</p>');
   if(skarby().has(k)){const zd=skarby().get(k).zdobywcy||[];akcje.unshift('<p class="uwaga">'+ik('treasure')+' Tu jest skarb tygodnia! '+(mojeSkarby().has(k)?'Już go zdobyłeś.':'Zdobądź ten powiat, a dostaniesz '+NAGRODA_SKARBU(zd.length+1)+'.')+'</p>');}
   if(!m.moj&&!m.wolny&&!m.ile&&(m.stolicaRywala||s.score>=8))akcje.push('<p class="uwaga">Na nowy start wybierz wolny powiat albo zwykły cudzy: twierdzy ani stolicy nie da się zająć na początek.</p>');
   if(!m.wolny&&!m.moj&&!m.obok&&m.ile)akcje.push('<p class="uwaga">Ten powiat nie graniczy z Twoimi. Zdobądź najpierw sąsiedni.</p>');
   if(m.wolny&&!m.zdobadz)akcje.push('<p class="uwaga">Możesz zdobywać tylko powiaty graniczące z Twoimi.</p>');
   if(blokada&&(m.zdobadz||m.umocnij||m.przebij||m.pojedynek))akcje.push('<p class="uwaga">'+blokada+'</p>');
   if(!m.wolny&&!m.moj)akcje.push('<a class="klocek jasny" href="ranking.html?gracz='+encodeURIComponent(s.owner)+'&n='+encodeURIComponent(s.nick||'')+'">Profil gracza '+esc(s.nick)+'</a>');
  }
  const html='<div class="ark-glowa"><div><h2 id="ark-tytul">'+esc(p.full)+'</h2><small>woj. '+esc(p.woj)+(JA?' · ataki dziś: '+Math.max(0,atakiZostalo)+' z '+JA.limit:'')+'</small></div></div>'
   +opis+'<div class="akcje">'+akcje.join('')+'</div><p class="uwaga" id="pdBlad" hidden></p>';
  if(odswiezenie&&!ark.hidden)tresc.innerHTML=html;else otworz(html);
  tresc.querySelectorAll('[data-rodzaj]').forEach(b=>b.onclick=()=>graj(k,b.dataset.rodzaj,null,b));
  if($('tarcza'))$('tarcza').onclick=async e=>{const b=e.currentTarget;
   if(!confirm('Postawić tarczę na '+p.full+' za '+KOSZT_TARCZY()+' monet? Przez 24 h nikt go nie zaatakuje (oblężenia tarcza nie zatrzymuje).'))return;
   b.disabled=true;try{const r=await Online.podboj.tarcza(k);ZP.komunikat('🛡️ Tarcza stoi do '+godzina(r.do));await odswiez();}catch(er){blad(er.message);b.disabled=false;}};
  if($('stolica'))$('stolica').onclick=async e=>{const b=e.currentTarget;
   if(JA.stolica&&!confirm('Przenieść stolicę tutaj za '+JA.koszt_stolicy+' monet?'))return;
   b.disabled=true;try{await Online.podboj.stolica(k);ZP.komunikat('🏛️ '+p.full+' to teraz Twoja stolica!');await odswiez();}catch(er){blad(er.message);b.disabled=false;}};
  if($('kupAtak2'))$('kupAtak2').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await Online.podboj.kupAtak();await odswiez();}catch(er){blad(er.message);b.disabled=false;}};
 }
 function przycisk(rodzaj,tytul,pod,blokada){return '<button class="klocek dwulinia" data-rodzaj="'+rodzaj+'"'+(blokada?' disabled':'')+'><span class="pa-ikona-tytul">'+tytul+'</span><small>'+pod+'</small></button>';}
 function blad(t){const e=$('pdBlad');if(e){e.textContent=t;e.hidden=false;}else ZP.komunikat(t);}

 async function graj(k,rodzaj,pojedynek,btn){
  if(btn)btn.disabled=true;
  const sc=STAN.get(k);
  if(rodzaj!=='obrona'&&mamOchrone()&&sc&&sc.owner&&sc.owner!==JA.me&&!confirm('Atak na innego gracza kończy Twoją ochronę nowego gracza. Atakujesz?')){if(btn)btn.disabled=false;return;}
  if(rodzaj==='pojedynek'&&!confirm('Zagrasz 8 pytań. Obrońca dostanie te same i dobę na wyrównanie Twojego wyniku. Zaczynamy?')){if(btn)btn.disabled=false;return;}
  try{
   const r=await Online.podboj.start(k,rodzaj,pojedynek);
   if(JA&&rodzaj!=='obrona'&&kontrHistoria?.ready&&kontrHistoria.me===JA.me)KONTRATAK.rememberAttempt(r.id,k,JA.me,kontrHistoria.map.get(k));
   const s=STAN.get(k)||{};
   if(JA){const enemyId=rodzaj==='obrona'?r.rywal_id:s.owner;const enemy=await wyglad(enemyId);PIONKI.remember(r.id,k,JA.me,s.owner,kolor(enemyId),enemyId?skin(enemyId,false):'neutral',SKIN,{ownOutfit:SCENY.own(),enemyOutfit:enemy.outfit,ownCosmetics:SKLEP?.own(JA.me),enemyCosmetics:enemy.cosmetics,ownNick:Online.profilLokalny()?.nick||'Ty',enemyNick:r.rywal||btn?.dataset.rywal||s.nick||rywalNazwa(s.owner)});}
   const u=new URLSearchParams({tryb:'podboj',proba:r.id,k:r.k,seed:r.seed,rodzaj:r.rodzaj});
   if(r.cel!=null)u.set('cel',r.cel);if(r.stolica_postep){u.set('stolica',r.stolica_postep.wygrane||0);}const rywal=r.rywal||(btn&&btn.dataset.rywal);if(rywal)u.set('rywal',rywal);if(r.wlasny)u.set('obecny',s.score||0);
   location.href='wyzwanie.html?'+u.toString();
  }catch(e){if(btn)btn.disabled=false;blad(e.message);odswiez();}
 }

 /* ---------- start ---------- */
 (async function(){
  const gotowe=window.ZPStart?ZPStart.czekaj():()=>{};
  try{await rysujMape();}catch(e){$('laduje').textContent='Nie udało się wczytać mapy.';gotowe();return;}
  // gracz bez wpisu w rankingu: zapisujemy profil, żeby serwer go rozpoznał
  if(Online.enabled()&&Online.dolaczony())await Online.odswiezProfil().catch(()=>{});
  await odswiez();await ranking().finally(gotowe);
  const k=URLP.get('k');
  przybliz(k&&PO.has(k)?[PO.get(k)]:moje());
  if(k&&PO.has(k)){
   // Pokaż animację tylko raz po świeżym zatwierdzonym przejęciu z tej zakładki, a nie podczas zwykłego wejścia.
   if(pokazPrzejecie(k)){ $('mapaBox').scrollIntoView?.({block:'nearest'}); }
   else pokazPowiat(k);
  }
  setInterval(()=>{if(!document.hidden)odswiez();},30000);
 })();
})();
