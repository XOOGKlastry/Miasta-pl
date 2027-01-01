/* County actions and the visual logistics planner. All quotations/orders use
   the existing local game engine; route lines are schematic game routes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KingdomLogistics=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const escape=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function destinations(E,s,from){return Object.keys(s.counties).filter(id=>id!==from&&s.counties[id].owner==='player'&&E.ownedRoute(s,from,id));}
function quote(E,s,mode,from,to,resource,amount){return mode==='army'?E.transferQuote(s,from,to,amount):E.supplyQuote(s,from,to,resource,amount);}
function maxAmount(E,s,mode,from,to,resource){
 const c=s.counties[from];if(c?.owner!=='player')return 0;
 let hi=Math.max(0,Math.min(mode==='army'?E.MAX_ARMY:3000,Math.floor(mode==='army'?c.army:c.stock[resource]||0)));
 if(!to)return hi;
 let lo=0;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(quote(E,s,mode,from,to,resource,mid).ok)lo=mid;else hi=mid-1;}return lo;
}
function cargoArt(k,n){
 const img=k==='gold'?'<svg x="-10" y="-25" width="20" height="20" viewBox="0 0 32 32"><use href="waluty.svg?v=1#coin"/></svg>':(['wood','food','metal'].includes(k)?'<image x="-11" y="-28" width="22" height="22" href="gospodarka/sprites/'+k+'.webp?v='+(k==='wood'?4:5)+'"/>':'');
 return '<g class="log-cargo-body"><ellipse cx="0" cy="3" rx="18" ry="3" fill="#624b32" opacity=".23"/><path d="M-17 -12L-14 -1H13L16 -12Z" fill="#b38548" stroke="#58402b" stroke-width="1.7"/><path d="M-18 -14H17V-9H-18Z" fill="#d2a967" stroke="#58402b" stroke-width="1.5"/>'+img+'<path d="M-9 -9V-3M0 -9V-3M9 -9V-3" stroke="#845b35" stroke-width="1.3"/><g fill="#70573f" stroke="#422f20" stroke-width="1.4"><circle cx="-10" cy="0" r="4.6"/><circle cx="10" cy="0" r="4.6"/></g><g stroke="#d7bb88" stroke-width="1.1"><path d="M-13 0h6M-10 -3v6M7 0h6M10 -3v6"/></g></g><text y="15" text-anchor="middle" fill="#372b1b" stroke="#fff9e7" stroke-width="3" paint-order="stroke" font-size="10" font-weight="850">'+escape(n)+'</text>';
}
function setup(o){
 const {E,A,svg,box,menu,panel,hint,routeLayer,cargoLayer,mapPanel,icon,formation,format,minutes,cost,notify,onOpen,onOrder,fitRoute,getState,getShapes}=o;
 let plan=null,menuId='',reachable=[];
 const name=id=>getShapes()[id]?.rawName||id;
 const es=escape,byId=id=>panel.querySelector('#'+id),state=()=>getState();
 const closeMenu=()=>{menu.hidden=true;box.classList.remove('log-menu-open');menuId='';menu.innerHTML='';};
 function clearRoute(){routeLayer.innerHTML='';for(const el of svg.querySelectorAll('#gPow path'))el.classList.remove('log-origin','log-target','log-eligible');}
 function close(){closeMenu();plan=null;reachable=[];panel.hidden=true;panel.innerHTML='';hint.hidden=true;mapPanel.classList.remove('log-planning');clearRoute();}
 function positionMenu(){
  if(!menuId||menu.hidden)return;
  const point=getShapes()[menuId]?.center,ct=svg.getScreenCTM();if(!point||!ct)return;
  const rect=box.getBoundingClientRect();const p=svg.createSVGPoint();p.x=point[0];p.y=point[1];const t=p.matrixTransform(ct);const x=t.x-rect.left,y=t.y-rect.top,w=menu.offsetWidth,h=menu.offsetHeight;
  if(x<0||y<0||x>rect.width||y>rect.height){closeMenu();return;}
  // Keep the popup within the map; leave the countryball visible whenever possible.
  const right=rect.width-x> w+16, left=right?x+12:x-w-12;
  const top=y-h-10>6?y-h-10:y+12;
  menu.style.left=Math.max(6,Math.min(rect.width-w-6,left))+'px';menu.style.top=Math.max(6,Math.min(rect.height-h-6,top))+'px';
 }
 function showMenu(id,event){
  const c=state().counties[id];if(!c)return;
  close();menuId=id;
  // Anchor to the actual county centroid after the HUD has refreshed.
  const own=c.owner==='player', status=own?'Twój powiat':c.owner==='bot'?(o.ownerLabel?.(c)||'Powiat rywala'):'Wolny powiat';
  const squad=(n,move=false)=>'<svg class="ico log-menu-squad" viewBox="-34 -11 68 43" aria-hidden="true">'+formation(n)+(move?'<path d="M-19 27H17l-5-5m5 5-5 5" fill="none" stroke="#286c78" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>':'')+'</svg>';
  const actions=own?[
   ['city',icon('ratusz'),'Pokaż miasto'],['army-view',c.army?squad(Math.min(c.army,3)):icon('army'),'Pokaż armię'],
   ['army',squad(2,true),'Przerzuć wojsko'],['supply','<svg class="ico log-menu-cart" viewBox="-24 -32 48 42" aria-hidden="true">'+cargoArt('wood','')+'</svg>','Przerzuć surowce'],
   ['shield',icon('shield'),c.shieldUntil>state().now?'Tarcza aktywna':'Włącz tarczę','protect'],
   ['fortify',icon('koszary'),'Wzmocnij obronę','protect'],['recruit',squad(1),'Rekrutuj oddział'],
   ['trade',icon(c.potential.coastal?'port':'targ'),'Handluj'],
   [c.burnt?'rebuild':'defend',icon('ratusz'),c.burnt?'Odbuduj quizem':'Obrona wiedzą']
  ]:[
   ['attack',icon('army'),'Zaatakuj armią','attack'],['knowledge',icon('shield'),'Zaatakuj wiedzą','attack'],
   ['city',icon('ratusz'),'Pokaż miasto'],['army-view',icon('army'),state().demo?'Pokaż armię':'Pokaż obronę'],
   ['traits',icon('rare'),'Cechy powiatu']
  ];
  const actionHTML=actions.map(([key,art,label,kind])=>'<button type="button" class="'+(kind||'')+'" data-log-menu="'+key+'" '+(key==='shield'&&c.shieldUntil>state().now?'disabled':'')+'>'+art+'<span>'+label+'</span></button>').join('');
  menu.innerHTML='<header><div><small>'+es(status)+'</small><b>'+es(name(id))+'</b></div><button type="button" class="log-close" data-log-menu="close" aria-label="Zamknij menu">×</button></header>'+(!own?'<div class="log-attack-summary">Wymagane: <b>'+E.needStrength(c)+' oddz.</b> · Quiz <b>'+(E.quizQuote(state(),id).minScore??'—')+'/8</b></div>':'')+'<div class="log-menu-grid">'+actionHTML+'</div>';
  menu.hidden=false;box.classList.add('log-menu-open');positionMenu();if(event?.type==='keydown')menu.querySelector('[data-log-menu="city"]')?.focus();
 }
 function q(){return plan?.to?quote(E,state(),plan.mode,plan.from,plan.to,plan.resource,plan.amount):null;}
 function renderRoute(){
  clearRoute();if(!plan)return;const s=state(),shapes=getShapes();
  for(const el of svg.querySelectorAll('#gPow path')){const id=el.dataset.id;el.classList.toggle('log-origin',id===plan.from);el.classList.toggle('log-target',id===plan.to);el.classList.toggle('log-eligible',reachable.includes(id)&&id!==plan.to);}
  const v=q(),ids=v?.route;if(!ids?.length)return;const pts=ids.map(id=>shapes[id]?.center);if(pts.some(p=>!p))return;
  const d='M'+pts.map(p=>p.join(' ')).join('L');const ct=svg.getScreenCTM(),scale=ct?Math.abs(ct.a):1;
  routeLayer.innerHTML='<defs><marker id="log-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5 0 10Z" fill="#286c78"/></marker></defs><path class="log-route-shadow" d="'+d+'"/><path class="log-route" d="'+d+'" marker-end="url(#log-arrow)"/>'+pts.map((p,i)=>'<g transform="translate('+p.join(' ')+') scale('+1/Math.max(.001,scale)+')"><circle r="'+(i===0||i===pts.length-1?6:3)+'" fill="'+(i===pts.length-1?'#e7b943':'#286c78')+'" stroke="#fff7df" stroke-width="2"/></g>').join('');
 }
 function begin(mode,id){
  closeMenu();if(state().counties[id]?.owner!=='player')return;
  plan={mode,from:id,to:'',resource:'gold',amount:mode==='army'?1:100};reachable=destinations(E,state(),id);
  plan.amount=Math.max(1,Math.min(plan.amount,maxAmount(E,state(),mode,id,'',plan.resource)));
  mapPanel.classList.add('log-planning');panel.hidden=false;hint.hidden=false;hint.textContent=reachable.length?'Wybierz zielony powiat docelowy na mapie.':'Nie masz jeszcze połączonego powiatu docelowego.';
  renderPlanner();renderRoute();
 }
 function choose(id){
  if(!plan)return false;
  if(id===plan.from){notify('To powiat źródłowy. Wybierz inny własny powiat.',true);return true;}
  if(!reachable.includes(id)){notify('Przerzut wymaga połączenia przez własne powiaty.',true);return true;}
  plan.to=id;const max=maxAmount(E,state(),plan.mode,plan.from,id,plan.resource);if(max>0)plan.amount=Math.min(plan.amount,max);
  const route=E.ownedRoute(state(),plan.from,id);if(route)fitRoute(route);
  hint.textContent='Trasa gotowa. Wybierz ilość i potwierdź transport.';renderPlanner();renderRoute();return true;
 }
 function renderPlanner(){
  if(!plan)return;
  const s=state(),c=s.counties[plan.from],army=plan.mode==='army';
  const options=reachable.map(id=>'<option value="'+id+'" '+(id===plan.to?'selected':'')+'>'+es(name(id))+'</option>').join('');
  panel.innerHTML='<header class="log-plan-head"><div>'+icon(army?'army':'magazyn')+'<div><small>LOGISTYKA · '+(army?'ODDZIAŁY':'ZAPASY')+'</small><h3>'+(army?'Przerzut wojska':'Przerzut surowców')+'</h3></div></div><button class="log-close" type="button" data-log-action="cancel" aria-label="Anuluj przerzut">×</button></header><div class="log-endpoints"><div><small>Skąd</small><b>'+es(name(plan.from))+'</b></div><span aria-hidden="true">→</span><div><small>Dokąd</small><b>'+es(plan.to?name(plan.to):'Wskaż na mapie')+'</b></div></div><label class="log-target-select">Powiat docelowy<select id="log-destination" '+(!reachable.length?'disabled':'')+'><option value="">Wybierz na mapie lub z listy</option>'+options+'</select></label>'+(!army?'<div class="log-resources" role="group" aria-label="Wybierz surowiec">'+E.RES.map(k=>'<button type="button" data-log-resource="'+k+'" aria-pressed="'+(k===plan.resource)+'">'+icon(k)+'<span>'+es(o.names[k])+'</span><b>'+format(c.stock[k])+'</b></button>').join('')+'</div>':'')+'<div class="log-quantity"><label for="log-amount">'+(army?'Liczba oddziałów':'Wielkość ładunku')+'</label><div class="log-stepper"><button type="button" data-log-action="less" aria-label="Zmniejsz">−</button><input id="log-amount" type="number" min="1" max="'+(army?8:3000)+'" step="1" value="'+plan.amount+'"><button type="button" data-log-action="more" aria-label="Zwiększ">+</button></div><input id="log-slider" type="range" min="1" step="1" aria-label="'+(army?'Liczba oddziałów':'Ilość surowca')+'"><small id="log-limit"></small></div><div id="log-preview" class="log-preview" aria-live="polite"></div><div id="log-quote" class="log-quote" aria-live="polite"></div><button type="button" class="btn log-send wide" data-log-action="send" disabled>Wyślij '+(army?'wojsko':'surowce')+'</button>';
  refreshPreview();
 }
 function refreshPreview(){
  if(!plan||panel.hidden)return;
  const s=state(),from=s.counties[plan.from],to=s.counties[plan.to],army=plan.mode==='army',max=maxAmount(E,s,plan.mode,plan.from,plan.to,plan.resource),valid=Number.isSafeInteger(plan.amount)&&plan.amount>=1&&plan.amount<=(army?8:3000),v=valid?q():null;
  const slider=byId('log-slider'),input=byId('log-amount');slider.max=String(Math.max(1,max));slider.disabled=max===0;slider.value=String(Math.max(1,Math.min(max||1,valid?plan.amount:1)));
  if(document.activeElement!==input)input.value=valid?String(plan.amount):'';
  byId('log-limit').textContent=plan.to?'Maksymalnie na tej trasie: '+format(max):'Dostępne w powiecie: '+format(max);
  const ready=army?from.army:from.stock[plan.resource],dest=to?(army?to.army:to.stock[plan.resource]):null;
  const art=army?'<svg class="log-formation" viewBox="-45 -13 90 60" aria-label="'+(valid?plan.amount:0)+' oddziałów">'+formation(valid?plan.amount:0)+'</svg>':'<svg class="log-cart-preview" viewBox="-24 -32 48 52" aria-label="Ładunek">'+cargoArt(plan.resource,valid?format(plan.amount):'—')+'</svg>';
  const sent=v?.ok?'<em class="log-minus">−'+format(plan.amount+(!army&&plan.resource==='gold'?v.cost.gold:0))+' po wysłaniu</em>':'',arrival=v?.ok?'<em class="log-plus">+'+format(plan.amount)+' po dotarciu</em>':'';
  byId('log-preview').innerHTML='<div><small>Stan źródła</small><b>'+format(ready)+'</b><span>'+es(name(plan.from))+'</span>'+sent+'</div><div class="log-load">'+art+'<small>'+ (valid?format(plan.amount):'—')+' '+(army?'oddz.':es(o.names[plan.resource]))+'</small></div><div><small>Stan celu</small><b>'+(dest===null?'—':format(dest))+'</b><span>'+(plan.to?es(name(plan.to)):'Brak celu')+'</span>'+arrival+'</div>';
  byId('log-quote').innerHTML=(!plan.to?'<p>Najpierw wybierz docelowy powiat.</p>':!valid?'<p class="status-error">Wpisz poprawną ilość.</p>':v?(v.route?'<div class="log-journey">'+v.route.map(id=>'<span>'+es(name(id))+'</span>').join('<i>›</i>')+'</div>':'')+(v.cost?'<div class="log-cost"><span>Opłata '+cost(v.cost)+'</span><b>'+minutes(v.durationMs)+'</b></div>':'')+(!v.ok?'<p class="status-error">'+es(v.error)+'</p>':'<p class="log-ok">Trasa przez własne powiaty · '+v.hops+' odc. '+(v.roadPct?'· logistyka −'+v.roadPct+'%':'')+'</p>'):'');
  panel.querySelector('[data-log-action="send"]').disabled=!valid||!v?.ok;
 }
 function onRender(){
  if(menuId&&!menu.hidden)positionMenu();
  if(!plan)return;
  if(state().counties[plan.from]?.owner!=='player'){close();notify('Nie masz już powiatu źródłowego.',true);return;}
  reachable=destinations(E,state(),plan.from);if(plan.to&&!reachable.includes(plan.to)){plan.to='';hint.textContent='Trasa jest przerwana. Wybierz inny powiat.';}renderPlanner();renderRoute();
 }
 menu.addEventListener('click',ev=>{const b=ev.target.closest('[data-log-menu]');if(!b||b.disabled)return;const id=menuId,k=b.dataset.logMenu;if(k==='close')closeMenu();else if(k==='army'||k==='supply')begin(k,id);else{closeMenu();onOpen(id,k);}});
 panel.addEventListener('change',ev=>{if(ev.target.id==='log-destination'){if(ev.target.value)choose(ev.target.value);else{plan.to='';renderPlanner();renderRoute();}}});
 panel.addEventListener('input',ev=>{if(!plan)return;if(ev.target.id==='log-slider'||ev.target.id==='log-amount'){plan.amount=ev.target.valueAsNumber;refreshPreview();}});
 panel.addEventListener('click',ev=>{if(!plan)return;const res=ev.target.closest('[data-log-resource]');if(res&&E.RES.includes(res.dataset.logResource)){plan.resource=res.dataset.logResource;let max=maxAmount(E,state(),plan.mode,plan.from,plan.to,plan.resource);plan.amount=Math.max(1,Math.min(Number.isFinite(plan.amount)?plan.amount:100,max||1));renderPlanner();renderRoute();return;}
  const b=ev.target.closest('[data-log-action]');if(!b||b.disabled)return;
  if(b.dataset.logAction==='cancel'){close();return;}
  if(b.dataset.logAction==='less'||b.dataset.logAction==='more'){const max=maxAmount(E,state(),plan.mode,plan.from,plan.to,plan.resource),delta=plan.mode==='army'?1:10;plan.amount=Math.max(1,Math.min(max||1,(Number.isFinite(plan.amount)?plan.amount:1)+(b.dataset.logAction==='more'?delta:-delta)));refreshPreview();return;}
  if(b.dataset.logAction==='send'){const v=q();if(!v?.ok){refreshPreview();return;}const r=onOrder(plan.mode,plan.from,plan.to,plan.resource,plan.amount);if(r?.ok)close();else refreshPreview();}
 });
 document.addEventListener('pointerdown',ev=>{if(!menu.hidden&&!menu.contains(ev.target)&&!svg.contains(ev.target))closeMenu();});
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){if(!menu.hidden){closeMenu();ev.preventDefault();}else if(plan){close();ev.preventDefault();}}});
 function renderCargo(enabled=true){
  const s=state(),shapes=getShapes(),ct=svg.getScreenCTM();if(!s||!ct?.a)return;
  const list=enabled?s.queue.filter(j=>j.type==='supply'&&E.RES.includes(j.resource)):[],wanted=new Set(list.map(j=>String(j.id)));
  for(const n of [...cargoLayer.children])if(!wanted.has(n.dataset.job))n.remove();
  for(const j of list){const p=A.position(A.route(j,shapes),A.progress(j,s.now));if(!p)continue;let g=[...cargoLayer.children].find(n=>n.dataset.job===String(j.id));
   if(!g){g=document.createElementNS('http://www.w3.org/2000/svg','g');g.dataset.job=String(j.id);g.classList.add('log-cargo');g.innerHTML='<title>'+es(format(j.amount)+' '+o.names[j.resource]+' w drodze do '+name(j.countyId))+'</title><g class="log-cargo-art">'+cargoArt(j.resource,format(j.amount))+'</g>';cargoLayer.append(g);}
   g.setAttribute('transform','translate('+p.join(' ')+') scale('+1/Math.abs(ct.a)+')');
  }
 }
 return {showMenu,mapClick:choose,isPlanning:()=>!!plan,close,closeMenu,positionMenu,onRender,renderRoute,renderCargo};
}
return {setup,destinations,maxAmount,quote,cargoArt};
});
