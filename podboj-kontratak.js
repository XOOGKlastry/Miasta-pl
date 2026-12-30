/* Kontratak: misje odtworzone z prawdziwego, prywatnego dziennika gracza.
   Moduł nie wywołuje ataku, nie dopisuje monet, nie zmienia reguł serwera. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.PodbojKontratak=api;})(typeof window==='undefined'?globalThis:window,function(root){
 'use strict';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const id=x=>Number.isSafeInteger(Number(x))&&Number(x)>0;
 const code=x=>typeof x==='string'&&/^\d{4}$/.test(x);
 const captures=new Set(['takeover','siege_capture','claim']);
 const loses=new Set(['takeover','siege_capture']);
 const clean=(rows,me)=>Array.isArray(rows)?rows.filter(e=>e&&id(e.id)&&code(e.k)&&[e.attacker,e.defender].includes(me)).sort((a,b)=>+a.id-+b.id):[];
 // Jedna misja na powiat. Starsza strona historii lub powtórnie odczytany event nie cofa stanu.
 function reduce(map,rows,me){
  for(const e of clean(rows,me)){
   const prev=map.get(e.k);
   if(prev&&prev.last>=+e.id)continue;
   if(e.defender===me&&e.attacker!==me&&loses.has(e.kind)){
    map.set(e.k,{k:e.k,last:+e.id,loss:+e.id,by:e.attacker,byNick:String(e.attacker_nick||'Rywal').slice(0,80),created:e.created||null,recovered:false});
   }else if(e.attacker===me&&captures.has(e.kind)){
    // Zachowaj też ostatni ID zwykłego zdobycia, by stara strata przychodząca
    // później z odczytu paginacji nie otworzyła ponownie wykonanej misji.
    map.set(e.k,prev?.loss&&!prev.recovered?{...prev,last:+e.id,recovered:true,recoveredAt:e.created||null,recovery:+e.id}:{...(prev||{k:e.k}),last:+e.id});
   }
  }
  return map;
 }
 function active(map,me,state){
  return [...map.values()].filter(m=>m.loss&&!m.recovered&&state.get(m.k)?.owner!==me).sort((a,b)=>b.loss-a.loss);
 }
 function recent(map,me,state,now=Date.now()){
  return [...map.values()].filter(m=>m.recovered&&state.get(m.k)?.owner===me&&Number.isFinite(Date.parse(m.recoveredAt))&&now>=Date.parse(m.recoveredAt)&&now-Date.parse(m.recoveredAt)<48*3600e3).sort((a,b)=>b.last-a.last);
 }
 // Informacja o dostępności ma identyczną podstawę jak zwykły arkusz powiatu.
 // Niczego nie odblokowuje: conq_start ponownie i ostatecznie rozstrzyga warunki.
 function decide(m,ja){
  if(!ja||!m)return {kind:null,reason:'Poczekaj na aktualny stan mapy i konta.'};
  const s=m.s||{},cap=m.stolicaRywala,fort=!m.wolny&&+s.score>=8;
  const desc=(cap?'Stolica rywala: trzeba wygrać trzy bitwy. ':'')+(fort?'Twierdza: pojedynek 24 h.':'');
  if(m.moj)return {kind:null,reason:'Powiat już jest w Twoich rękach.'};
  if(s.pojedynek)return {kind:null,reason:'Trwa już pojedynek o ten powiat.',desc};
  if(m.chroniony)return {kind:null,reason:'Rywal ma jeszcze ochronę nowego gracza.',desc};
  if(m.oslona)return {kind:null,reason:'Powiat jest chroniony tarczą 24 h.',desc};
  if(!m.ile&&(cap||fort))return {kind:null,reason:'Najpierw zdobądź zwykły powiat; twierdza i stolica są niedostępne przy nowym starcie.',desc};
  if(!m.obok&&m.ile)return {kind:null,reason:'Brak wspólnej granicy. Zdobądź najpierw powiat sąsiedni.',desc};
  if(!(Number(ja.limit)-Number(ja.ataki)>0))return {kind:null,reason:'Wykorzystano limit ataków na dziś. Kup dodatkowy atak albo wróć jutro.',desc};
  const kind=m.pojedynek?'pojedynek':m.przebij||m.zdobadz?'atak':null;
  const cel=m.wolny?5:Math.min(8,Number(s.score)+1+(cap?1:0));
  return kind?{kind,reason:'',desc,cel}: {kind:null,reason:'Tego powiatu nie możesz teraz zaatakować.',desc};
 }
 // Dziennik pobieramy niezależnie od kursora powiadomień. Dzięki temu misja
 // wraca po przeładowaniu, na innym urządzeniu i po zaakceptowaniu sceny straty.
 function createHistory(fetchPage,paint){
  let me=null,cursor=0,history=new Map(),busy=false,ready=false,generation=0,failed=false;
  async function sync(who){
   if(!who){if(me){me=null;cursor=0;history=new Map();ready=false;generation++;busy=false;}paint();return;}
   if(who!==me){me=who;cursor=0;history=new Map();ready=false;failed=false;generation++;busy=false;}
   if(busy)return;
   busy=true;const g=generation;
   try{
    // Do pięciu stron naraz; w razie ogromnego dziennika następną porcję
    // odczyta kolejna synchronizacja. Nigdy nie pokazuj niepełnej historii na starcie.
    for(let n=0;n<5;n++){
     const rows=await fetchPage(cursor);
     if(g!==generation)return;
     if(!Array.isArray(rows))throw Error('Nieprawidłowy dziennik');
     const page=clean(rows,me).filter(e=>+e.id>cursor);
     reduce(history,page,me);
     if(page.length)cursor=+page.at(-1).id;
     if(rows.length<100||!page.length){ready=true;break;}
    }
    failed=false;
   }catch(_){if(g===generation)failed=true;}
   finally{if(g===generation){busy=false;paint();}}
  }
  function observe(who,rows,after=0){
   if(!who)return;
   if(who!==me){me=who;cursor=0;history=new Map();ready=false;failed=false;generation++;busy=false;}
   if(ready&&after<=cursor){reduce(history,rows,me);paint();}
  }
  return {sync,observe,get me(){return me;},get ready(){return ready;},get failed(){return failed;},get map(){return history;}};
 }
 // To wyłącznie kosmetyczny znacznik rozpoczętej próby; identyfikator
 // próby i powiatu muszą się zgadzać z serwerowym zdarzeniem przejęcia.
 const attemptKey='pd-kontratak-proba-v1';
 function rememberAttempt(attempt,k,me,mission){
  if(!attempt||!code(k)||!me||!mission||mission.k!==k||!id(mission.loss)||mission.recovered)return;
  try{root.sessionStorage.setItem(attemptKey,JSON.stringify({attempt:String(attempt),k,me,loss:mission.loss}));}catch(_){}
 }
 function pending(attempt,k,me){
  try{const x=JSON.parse(root.sessionStorage.getItem(attemptKey)||'null');return x&&x.attempt===String(attempt)&&x.k===k&&x.me===me&&id(x.loss)?x:null;}catch(_){return null;}
 }
 function finished(attempt,k,me,w){
  const x=pending(attempt,k,me);
  if(!x||!w||w.powtorka||!['zdobyty','przejety'].includes(w.wynik)||!Array.isArray(w.events))return false;
  return w.events.some(e=>e.k===k&&e.attacker===me&&captures.has(e.kind)&&id(e.id)&&+e.id>x.loss);
 }
 function resultBanner(name){
  return '<div class="pko-success" role="status"><span class="pko-burst" aria-hidden="true">✦</span><div><small>MISJA ZAKOŃCZONA</small><strong>Powiat odbity!</strong><span>'+esc(name)+' wraca do Twojego imperium.</span></div></div>';
 }
 function render(box,history,ctx,callbacks){
  if(!box)return;
  if(!ctx?.me||history.me!==ctx.me||!history.ready||history.failed){box.hidden=true;return;}
  const rows=active(history.map,ctx.me,ctx.state).filter(m=>ctx.byCounty.has(m.k)),done=recent(history.map,ctx.me,ctx.state).filter(m=>ctx.byCounty.has(m.k));
  if(!rows.length&&!done.length){box.hidden=true;return;}
  const expanded=box.querySelector('[data-pko-more]')?.open||false;
  const missionHtml=m=>{
   const p=ctx.byCounty.get(m.k),s=ctx.state.get(m.k),info=ctx.eligibility(m.k);
   const name=p?.full||m.k,old=s?.owner===m.by&&s?.nick?s.nick:m.byNick;
   const owner=s?.owner&&s.owner!==m.by?' · obecnie: '+esc(s.nick||'inny gracz'):!s?.owner?' · obecnie wolny':'';
   const rival=ctx.avatar?.(s?.owner||m.by)||'';
   const title=info.kind==='pojedynek'?'Wyzwij na pojedynek':info.kind?'Rozpocznij kontratak':'Odbicie niedostępne';
   return '<article class="pko-mission"><div class="pko-rival" aria-hidden="true">'+rival+'</div><div class="pko-content"><h3>'+esc(name)+'</h3><span class="pko-meta">Przejął: '+esc(old)+owner+'</span><span class="pko-state'+(info.kind?' pko-ready':'')+'">'+(info.kind?'Gotowy do odbicia':'Czeka na szansę')+'</span><p>'+esc(info.reason||((info.kind==='pojedynek'?'Pojedynek · 8 pytań':'Zwykły atak · '+info.cel+' z 8 dobrych odpowiedzi')+'.'))+'</p>'+(info.desc?'<p class="pko-extra">'+esc(info.desc)+'</p>':'')+'<div class="pko-actions"><button type="button" class="klocek jasny" data-pko-map="'+m.k+'">Pokaż na mapie</button>'+(info.kind?'<button type="button" class="klocek" data-pko-attack="'+m.k+'">'+title+'</button>':'')+'</div></div></article>';
  };
  box.innerHTML='<header class="pko-heading"><div class="pko-symbol" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M32 13v10a11 11 0 0 1-20 6" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M26 13l6-6 6 6M8 28l4 4 5-4" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 25V7m1 1h14l-4 5 4 5H10" fill="#f3cf53" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg></div><div><p>WEZWANIE DO DZIAŁANIA</p><h2>Kontratak</h2><small>Odzyskaj utracone powiaty</small></div><b class="pko-count">'+rows.length+'</b></header>'
   +(rows.length?rows.slice(0,3).map(missionHtml).join(''):'')
   +(rows.length>3?'<details data-pko-more'+(expanded?' open':'')+'><summary>Pozostałe misje ('+(rows.length-3)+')</summary>'+rows.slice(3).map(missionHtml).join('')+'</details>':'')
   +(done.length?'<div class="pko-recovered"><b>Odbite w ciągu 48 h: '+done.length+'</b><span>'+done.slice(0,3).map(m=>esc(ctx.byCounty.get(m.k)?.full||m.k)).join(' · ')+'</span></div>':'')
   +'<p class="pko-note">Kontratak korzysta z normalnych ataków. Nie daje darmowych prób ani dodatkowych nagród.</p>';
  box.hidden=false;
  box.querySelectorAll('[data-pko-map]').forEach(b=>b.onclick=()=>callbacks.navigate(b.dataset.pkoMap));
  box.querySelectorAll('[data-pko-attack]').forEach(b=>b.onclick=()=>callbacks.attack(b.dataset.pkoAttack,b));
 }
 return {reduce,active,recent,decide,createHistory,rememberAttempt,pending,finished,resultBanner,render};
});
