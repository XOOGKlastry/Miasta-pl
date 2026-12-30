/* Sceny Podboju: wyłącznie prezentacja już rozstrzygniętego zdarzenia.
   Pionki korzystają z tych samych skórek i bezpiecznego katalogu garderoby co gra. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.PodbojSceny=api;})(typeof window==='undefined'?globalThis:window,function(root){
 'use strict';
 const P=()=>root.PodbojPionki||(typeof require==='function'?require('./podboj-pionki.js'):null);
 const W=()=>root.Wardrobe||(typeof require==='function'?require('./wardrobe.js'):null);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const valid=s=>s==='neutral'?'neutral':P().valid(s);
 const outfit=s=>W()?.clean(s)||{};
 const own=()=>W()?.selection()||{};
 // Ten sam publiczny klucz i rozpoznawanie konta/gościa co w Online, tylko odczyt nowego RPC.
 async function feed(after=0){const online=root.Online,c=root.ONLINE_CONFIG;if(!online?.enabled()||!online.dolaczony())return [];const session=await online.session(),device=online.urzadzenie();const r=await root.fetch(c.url+'/rest/v1/rpc/conq_wydarzenia',{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json',...(session?.access_token?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify({p_device:device.id,p_token:device.sekret,p_after:after})});if(!r.ok)throw Error('Nie udało się odczytać wydarzeń Podboju');return r.json();}
 const publicOutfit=p=>W()?.publicRead(p?.stats)||{};
 function actor(s,cl,x,y,size=96){
  const id=valid(s?.skin),c=P().kolor(s?.color),shop=root.PodbojSklep,t=s?.cosmetics,a=outfit(shop?.baseOutfit(s?.outfit,t)||s?.outfit);cl=/^pcs-[a-z-]+$/.test(cl)?cl:'pcs-pawn';
  return '<g transform="translate('+x+' '+y+') scale('+size/100+')"><g class="'+cl+'" style="color:'+c+'">'+P().use(id,'width="100" height="110"')+(shop?.ballArt(t,'uniform')||'')+(cl==='pcs-fly'?'<g class="pcs-dizzy" stroke="#432b20" stroke-width="2.5" stroke-linecap="round"><ellipse cx="37" cy="40" rx="10" ry="13" fill="#fff9e6"/><ellipse cx="63" cy="40" rx="10" ry="13" fill="#fff9e6"/><path d="m32 35 10 10m0-10-10 10m26-10 10 10m0-10-10 10" fill="none"/></g>':'')+'<g transform="translate(-1 -5) scale(1.24)">'+(W()?.svg(a)||'')+'</g>'+(shop?.ballArt(t,'other')||'')+'</g></g>';
 }
 function flag(s){
  const id=valid(s?.skin);
  // Motyw tej samej skórki, nie przypisanie narodowości graczowi.
  return '<g class="pcs-flag"><path d="M218 181l0 -118" stroke="#48301e" stroke-width="5" stroke-linecap="round"/><circle cx="218" cy="61" r="5" fill="#eac25b" stroke="#48301e" stroke-width="2"/><rect x="221" y="67" width="79" height="48" rx="3" fill="'+P().kolor(s?.color)+'" stroke="#48301e" stroke-width="3"/><use href="podboj-flagi.svg?v=1#flag-'+id+'" x="222" y="68" width="77" height="46"/><path d="M225 71h70" stroke="#fff9e6" opacity=".44" stroke-width="2" stroke-linecap="round"/>'+(root.PodbojSklep?.flagArt(s?.cosmetics)||'')+'</g>';
 }
 const stars='<g class="pcs-impact"><path d="M190 90l-9-24 20 9 10-19 6 22 24-2-14 17 20 13-25 3-3 23-14-17-20 13 3-23-21-9z" fill="#ffdc72" stroke="#8c5426" stroke-width="3"/><path d="M169 66l-10-12m82 11 13-10m-9 68 14 5" stroke="#8b5831" stroke-width="4" stroke-linecap="round"/><g fill="#ffda54" stroke="#80512d" stroke-width="2"><path d="m260 33 4 10 11 1-8 7 3 11-10-6-10 6 3-11-8-7 11-1z"/><path d="m218 17 3 8 9 1-7 5 2 9-7-5-8 5 2-9-6-5 9-1z"/><path d="m291 74 3 7 8 2-6 5 2 8-7-4-7 4 2-8-6-5 8-2z"/></g></g>';
 let sceneNo=0;
 const bat='<g transform="translate(145 118)"><g class="pcs-bat"><path d="M-5 22 -12 12 23-53Q28-62 38-57Q48-51 42-41L4 25Z" fill="#b87945" stroke="#48301f" stroke-width="3" stroke-linejoin="round"/><path d="M-3 12l8 6m14-48 18-21" stroke="#eac08a" stroke-width="3" stroke-linecap="round"/><ellipse cx="-3" cy="17" rx="7" ry="6" fill="#fdf1da" stroke="#48301f" stroke-width="2"/></g></g>';
 const castle='<g class="pcs-castle"><path d="M100 175V105h18V88h18v17h14V88h17v18h26V85h18v21h18V85h17v20h18v70z" fill="#a5a08a" stroke="#4f4532" stroke-width="3"/><path d="M264 105l23 13v57h-23z" fill="#827b69" stroke="#4f4532" stroke-width="3"/><path d="M113 126h34m10 0h42m11 0h40m-137 20h50m75 0h16m-140 15h46" stroke="#d6ccb0" stroke-width="3"/><path d="M169 175v-32q0-24 20-24t20 24v32z" fill="#654b39" stroke="#4f4532" stroke-width="3"/><path d="M189 125v47m-11-32v31m22-31v31" stroke="#a98158" stroke-width="2"/><path d="M100 108h164v8H100z" fill="#d4c6a9" stroke="#4f4532" stroke-width="2"/></g>';
 const flames='<g class="pcs-flames"><g fill="#f35c25" stroke="#a34a24" stroke-width="2.1"><path d="M177 178q-17-15-6-31 2 9 10 11-3-19 15-37-4 18 10 27 9-11 13-20 12 23 0 42-14 15-42 8z"/><path d="M234 176q-14-18 2-33 0 10 8 12-1-18 14-30 2 18 13 25 6-7 6-12 16 28-8 41z"/></g><g fill="#ffd26a"><path d="M190 174q-8-12 6-25 0 12 8 15 7-5 7-12 8 19-9 23z"/><path d="M248 176q-7-10 6-24 0 10 9 14 6-5 7-8 4 14-8 18z"/></g></g><g class="pcs-smoke" fill="#77736c" opacity=".65"><circle cx="202" cy="108" r="10"/><circle cx="217" cy="92" r="14"/><circle cx="241" cy="73" r="18"/><circle cx="264" cy="47" r="21"/></g>';
 // Odsiecz: spalone ruiny ustępują drewnianemu szkieletowi, wracają dwa domy.
 // Budowniczy zachowuje wybrany strój; czysty pionek na czas napraw dostaje kask.
 const ruins='<g class="pcs-rebuild-ruins" stroke="#614d3a" stroke-width="2.4" stroke-linejoin="round"><path d="M157 175v-43l14 7 11-17 10 16 11-4 4 41zM243 174v-35l15 5 13-21 11 15 13-4 8 40z" fill="#9e8d78"/><path d="m161 132 12-10 11 5m61 12 16-17 10 5" stroke="#8a6148" stroke-width="7" stroke-linecap="round"/><path d="M150 177l13-8 9 5 9-10 12 13 16-4 10 8zm83 0 16-10 11 6 14-9 11 13 20-5 8 9z" fill="#c6a889"/><path d="M183 169v-13h12v13m76-1v-13h12v13" fill="#665347"/><g fill="#bba188"><path d="m214 169 10-7 12 10-6 7-14-1zM303 169l10 4 5 9h-18z"/></g></g>';
 const beams='<g class="pcs-rebuild-beams" fill="none" stroke="#9b6b3f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M157 175v-36l31-25 30 25v36M157 139h61M157 139l61 36m0-36-61 36M188 114v61"/><path d="M239 175v-35l31-24 31 24v35m-62-35h62m-62 0 62 35m0-35-62 35M270 116v59"/></g>';
 const rebuiltHome=(x,y,w,h,roof,wall,cl)=>'<g class="'+cl+'" transform="translate('+x+' '+y+')"><path d="M0 '+h+'V0h'+w+'v'+h+'z" fill="'+wall+'" stroke="#644832" stroke-width="2.5"/><path d="M-5 0L'+(w/2)+' -26 '+(w+5)+' 0z" fill="'+roof+'" stroke="#654834" stroke-width="3"/><path d="M'+(w/2-6)+' '+h+'V'+(h-17)+'h12v17" fill="#8f653e"/><rect x="7" y="7" width="12" height="12" rx="1" fill="#d2ebeb" stroke="#6b5947" stroke-width="2"/><rect x="'+(w-19)+'" y="7" width="12" height="12" rx="1" fill="#d2ebeb" stroke="#6b5947" stroke-width="2"/><path d="M13 8v10m-5-5h10M'+(w-13)+' 8v10m-5-5h10" stroke="#6b5947" stroke-width="1"/></g>';
 const hammer='<g transform="translate(126 137)"><g class="pcs-rebuild-hammer"><path d="M0 5 21-40" stroke="#663f27" stroke-width="10" stroke-linecap="round"/><path d="M0 5 21-40" stroke="#bd8651" stroke-width="5" stroke-linecap="round"/><path d="m10-43 9-18 25 13-8 17z" fill="#9eacac" stroke="#40504e" stroke-width="3" stroke-linejoin="round"/><path d="m16-47 19 10" stroke="#e4ece8" stroke-width="2"/><ellipse cx="0" cy="5" rx="7" ry="6" fill="#fff5df" stroke="#5d4834" stroke-width="2"/></g></g>';
 const dust='<g class="pcs-rebuild-dust" fill="#e7d2a8" stroke="#bca078" stroke-width="1.5"><circle cx="168" cy="159" r="9"/><circle cx="190" cy="166" r="11"/><circle cx="213" cy="154" r="6"/><circle cx="263" cy="166" r="9"/></g><g class="pcs-rebuild-spark" fill="#fff4b1" stroke="#a88a45" stroke-width="1.8"><path d="M241 105l4 9 9 4-9 4-4 9-4-9-9-4 9-4zM307 88l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/></g>';
 function rebuilding(a){const ready=outfit(a?.outfit);if(!ready.hat&&!ready.hair)ready.hat='helmet';return ruins+beams+rebuiltHome(158,140,60,35,'#9b4e39','#f2d5a5','pcs-rebuilt-one')+rebuiltHome(240,140,60,35,'#46776a','#f7e3bc','pcs-rebuilt-two')+actor({...a,outfit:ready},'pcs-rebuild-worker',40,78,100)+hammer+dust;}
 const land='<path d="M22 179 78 145l65 7 45-12 103 11 48 28-21 27-263 0z" fill="#687852" stroke="#514d36" stroke-width="2.5"/><path d="M22 179 79 159l64 7 45-13 103 9 48 17-21 17H55z" fill="#b0bd7d" stroke="#514d36" stroke-width="2.5"/><path d="m35 180 38-12m218 5 32 10M89 187l27-6m149 10 30-7" stroke="#879b5d" stroke-width="3" stroke-linecap="round"/>';
 function scene(v){
  const kind=['flag','bonk','loss','fortress','siege','capital','relief'].includes(v?.kind)?v.kind:'flag';
  const a=v?.attacker||{},d=v?.defender||{};
  const title={flag:'Powiat zdobyty!',bonk:'Przejęcie powiatu!',loss:'Twój powiat przejęty',fortress:'Twierdza gotowa!',siege:'Terytorium odcięte!',relief:'Odsiecz! Odbudowa!',capital:'Obrona stolicy przełamana'}[kind];
  const note=v?.label||'';const progress=kind==='capital'&&Number.isInteger(+v.hits)&&+v.hits>0?'<span class="pcs-progress">'+Math.min(3,+v.hits)+'/3 zwycięstw</span>':'';
  const uid='pcs-art-'+(++sceneNo);
  const defs='<defs><linearGradient id="'+uid+'-grass" x2=".8" y2="1"><stop stop-color="#cad49a"/><stop offset="1" stop-color="#96a766"/></linearGradient><linearGradient id="'+uid+'-stone" x2=".9" y2="1"><stop stop-color="#d3c9b0"/><stop offset="1" stop-color="#908873"/></linearGradient><linearGradient id="'+uid+'-fire" x2="0" y2="1"><stop stop-color="#ffb43d"/><stop offset="1" stop-color="#e34826"/></linearGradient></defs>';
  let art=land;
  if(kind==='flag')art+=actor(a,'pcs-arrive',86,71,100)+flag(a);
  else if(kind==='fortress')art+=actor(a,'pcs-tower-ball',140,36,98)+(root.PodbojSklep?.castleArt(castle,a.cosmetics)||castle)+flag(a);
  else if(kind==='siege')art+='<g class="pcs-houses"><path d="M175 170v-25l21-18 20 18v25zM234 170v-29l20-17 19 17v29z" fill="#c6a178" stroke="#5d4834" stroke-width="3"/><path d="m171 146 25-23 23 23m12-5 23-21 23 21" fill="none" stroke="#86503e" stroke-width="6" stroke-linecap="round"/><path d="M191 170v-14h11v14m46 0v-15h11v15" fill="#725640"/></g>'+actor(a,'pcs-ignite',50,73,93)+'<path class="pcs-torch" d="M130 136l30-47" stroke="#694429" stroke-width="7" stroke-linecap="round"/><path class="pcs-torch" d="M154 94q-12-9 5-27 0 12 8 16 9 10-4 15z" fill="#ffad40" stroke="#bc5928" stroke-width="2"/>'+flames;
  else if(kind==='relief')art+=rebuilding(a);
  else if(kind==='capital')art+=(root.PodbojSklep?.castleArt(castle,d.cosmetics)||castle)+actor(a,'pcs-arrive',30,79,92)+actor(d,'pcs-guard',180,32,89)+stars;
  else art+='<g opacity=".92"><path d="M149 151v-24l20-15 20 15v24zM290 151v-27l17-14 17 14v27z" fill="#dcc29a" stroke="#6c5340" stroke-width="2"/><path d="m144 129 25-22 25 22m91-5 22-18 22 18" stroke="#a85e42" stroke-width="5" stroke-linejoin="round" fill="none"/><path d="M166 151v-12h7v12m131 0v-12h7v12" fill="#6a4e39"/></g>'+actor(a,'pcs-attacker',38,70,100)+bat+actor(d,'pcs-fly',184,71,100)+stars;
  art=art.replaceAll('fill="#b0bd7d"','fill="url(#'+uid+'-grass)"').replaceAll('fill="#a5a08a"','fill="url(#'+uid+'-stone)"').replaceAll('fill="#f35c25"','fill="url(#'+uid+'-fire)"');
  return '<div class="pcs-scene pcs-'+kind+'"><div class="pcs-label"><b>'+title+'</b>'+(note?'<span>'+esc(note)+'</span>':'')+progress+'</div><svg viewBox="0 0 360 218" class="pcs-stage" role="img" aria-label="'+esc(title)+'">'+defs+art+'</svg><div class="pcs-nicks">'+(a.nick?'<span>'+esc(a.nick)+'</span>':'')+(d.nick&&['bonk','loss','siege','capital'].includes(kind)?'<span>'+esc(d.nick)+'</span>':'')+'</div></div>';
 }
 function fromResult(v,w){
  if(!v||!w||w.powtorka||!v.me)return [];
  const a={skin:v.skin,outfit:v.ownOutfit,cosmetics:v.ownCosmetics,nick:v.ownNick,color:'#27ae60'},d={skin:v.enemy,outfit:v.enemyOutfit,cosmetics:v.enemyCosmetics,nick:v.enemyNick,color:v.barwa};
  const item=k=>({kind:k,attacker:a,defender:d});
  switch(w.wynik){
   case 'zdobyty':return [item('flag'),...(+w.score===8?[item('fortress')]:[])];
   case 'przejety':return [item('bonk'),...(+w.score===8?[item('fortress')]:[])];
   case 'umocniony':return +w.score===8?[item('fortress')]:[];
   case 'stracony':return [{kind:'loss',attacker:d,defender:a}];
   case 'stolica_uszkodzona':case 'stolica_obrona':case 'stolica_obroniona':case 'stolica_oslabiona':return [{...item('capital'),hits:w.stolica_postep?.wygrane}];
   default:return [];
  }
 }
 // Identyfikator zdarzenia jest nadany przez serwer. Historia widoczności per gracz;
 // przechowujemy tylko identyfikatory podpisanych zdarzeń, nie ich prywatną treść.
 const validId=x=>Number.isSafeInteger(Number(x))&&Number(x)>0;
 function seen(me){try{return JSON.parse(root.localStorage.getItem('pcs-seen:'+me)||'[]').filter(validId).map(Number);}catch(e){return [];}}
 function markShown(me,ids){if(!me)return;const next=[...new Set([...seen(me),...ids.filter(validId).map(Number)])].sort((a,b)=>a-b).slice(-600);try{root.localStorage.setItem('pcs-seen:'+me,JSON.stringify(next));}catch(e){}}
 function unseen(me,rows){const old=new Set(seen(me));return (Array.isArray(rows)?rows:[]).filter(e=>e&&validId(e.id)&&!old.has(+e.id)&&/^\d{4}$/.test(e.k)&&[e.attacker,e.defender].includes(me));}
 function playSequence(target,items){
  if(!target||!items.length)return;let i=0,timer=null;
  const draw=()=>{clearTimeout(timer);if(!target.isConnected)return;target.innerHTML=scene(items[i])+(i<items.length-1?'<button class="pcs-next" type="button">Dalej · '+(i+1)+'/'+items.length+' ›</button>':'');const b=target.querySelector('.pcs-next');if(b){const next=()=>{if(i<items.length-1){i++;draw();}};b.onclick=next;timer=setTimeout(next,3400);}};
  draw();
 }
 async function fromEvent(e,me,lookup){
  const actorFor=async(id,pionek,nick)=>{if(!id)return null;let a={};try{a=await lookup(id)||{};}catch(_){}return {skin:pionek||a.skin||'neutral',outfit:a.outfit||{},cosmetics:a.cosmetics||{},nick:nick||a.nick||'',color:a.color||'#81898e'};};
  const [a,d]=await Promise.all([actorFor(e.attacker,e.attacker_pionek,e.attacker_nick),actorFor(e.defender,e.defender_pionek,e.defender_nick)]);
  const kind={claim:'flag',takeover:e.defender===me?'loss':'bonk',fortress:'fortress',siege:'siege',siege_capture:e.defender===me?'loss':'bonk',capital_hit:'capital',relief:'relief'}[e.kind];
  if(kind==='relief')return {kind,attacker:d,defender:a,defending:e.defender===me};
  return kind?{kind,attacker:a,defender:d,hits:e.capital_hits,defending:e.defender===me}:null;
 }
 return {scene,actor,fromResult,own,publicOutfit,outfit,markShown,unseen,seen,playSequence,fromEvent,feed};
});
