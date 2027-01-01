/* Królestwa: local-only visual feedback, driven strictly by committed engine events. */
(function(root){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function snapshot(state){return {events:new Set(state.events),owners:Object.fromEntries(Object.entries(state.counties).map(([id,c])=>[id,c.owner])),factions:Object.fromEntries(Object.entries(state.counties).map(([id,c])=>[id,c.owner==='bot'&&state.demo?c.demoFaction||'bot':c.owner])),buildings:Object.fromEntries(Object.entries(state.counties).filter(([,c])=>c.owner==='player').map(([id,c])=>[id,{...c.buildings}]))};}
function changes(state,before,result){
 const out=[];if(result?.ok&&['attack','transfer'].includes(result.job?.type))out.push({kind:'march',id:result.job.countyId,owner:'player',caption:(result.job.type==='transfer'?'Przemarsz rozpoczęty':'Wyprawa wyruszyła')+' · '+result.job.strength+' oddziałów',strength:result.job.strength});if(result?.ok&&result.job?.type==='recruit')out.push({kind:'recruit-start',id:result.job.countyId,owner:'player',caption:'Rozpoczęto szkolenie oddziału',strength:result.job.strength});for(const ev of state.events.filter(e=>!before.events.has(e)).reverse()){
  const id=ev.countyId,c=state.counties[id];if(!c)continue;
  if(ev.type==='capture')out.push({kind:before.owners[id]==='bot'?'bonk':'flag',id,owner:'player',defender:before.factions?.[id],caption:'Powiat zdobyty!'}, {kind:'siege',id,owner:'player',caption:'Zabudowa zniszczona · rozpocznij odbudowę'});
  else if(ev.type==='loss'&&before.owners[id]==='player'&&c.owner==='bot')out.push({kind:'loss',id,owner:state.demo?c.demoFaction||'bot':'bot',defender:'player',caption:'Rywal przejął powiat'});
  else if(ev.type==='siege')out.push({kind:'capital',id,owner:'player',hits:state.sieges[id]?.completed,caption:ev.message});
  else if(ev.type==='fortress')out.push({kind:'fortress',id,owner:'player',caption:'Twierdza gotowa!'});
  else if(ev.type==='rebuild')out.push({kind:'relief',id,owner:'player',caption:'Ratusz odbudowany'});
  else if((ev.type==='recruit'||ev.type==='transfer')&&c.owner==='player'){const match=/Oddział \+(\d+)/.exec(ev.message||'');if(match&&Number(match[1])>=1&&Number(match[1])<=8)out.push({kind:ev.type==='recruit'?'recruit-ready':'arrival',id,owner:'player',caption:ev.message,strength:Number(match[1])});}
  else if(ev.type==='build'){
   const key=Object.keys(c.buildings).find(k=>ev.message?.startsWith(root.PodbojGospodarkaEngine?.BUILDINGS?.[k]?.name+' – poziom '))||Object.keys(c.buildings).find(k=>c.buildings[k]>(before.buildings[id]?.[k]||0));
   if(key)out.push({kind:'build',id,key,level:c.buildings[key],caption:ev.message});
  }
 }
 return out;
}
function setup({getState,appearance,name,onIdle}){
 const panel=document.createElement('aside');panel.className='kingdom-feedback';panel.hidden=true;panel.setAttribute('aria-label','Zdarzenia Królestw');document.body.appendChild(panel);
 let queue=[],current=null,timer=null;
 function next(){clearTimeout(timer);current=queue.shift()||null;if(!current){panel.hidden=true;panel.innerHTML='';onIdle?.();return;}const e=current;
 const title=esc(name(e.id)),data={kind:e.kind,attacker:appearance(e.owner),defender:appearance(e.defender||(e.owner==='player'?'bot':'player')),label:title,hits:e.hits};
 const armyScene=['march','recruit-start','recruit-ready','arrival'].includes(e.kind);
 const art=armyScene?'<div class="kf-march-stage">'+root.KingdomArmy.scene(appearance(e.owner),e.strength,e.kind)+'</div>':e.kind==='build'?'<div class="kf-build-stage"><div class="kf-build-hills"></div><div class="kf-pad"></div><div class="kf-blueprint"></div><svg class="kf-builder" viewBox="0 0 110 120" aria-hidden="true">'+root.PodbojSceny.actor(appearance('player'),'pcs-pawn',5,5,96)+'</svg><div class="kf-building">'+root.KingdomCityArt.image(e.key,e.level)+'</div><div class="kf-dust"><i></i><i></i><i></i><i></i></div><b class="kf-level">Poziom '+esc(e.level)+'</b></div>':root.PodbojSceny.scene(data);
 panel.className='kingdom-feedback '+(e.kind==='build'?'kf-compact':'kf-large');panel.hidden=false;panel.innerHTML='<div class="kf-bar"><span>'+title+'</span><button type="button" class="kf-next" aria-label="'+(queue.length?'Następna animacja':'Zamknij animację')+'">'+(queue.length?'Dalej ›':'×')+'</button></div>'+art+'<div role="status" class="kf-caption">'+esc(e.caption)+'</div>';
 panel.querySelector('button').onclick=next;timer=setTimeout(next,e.kind==='build'?2900:3700);
 if(['flag','bonk','loss','siege','fortress','relief','capital'].includes(e.kind)&&/^\d{4}$/.test(e.id)){const el=document.querySelector('#gPow [data-id="'+e.id+'"]');if(el){el.classList.remove('kf-county-event');void el.getBoundingClientRect();el.classList.add('kf-county-event');setTimeout(()=>el.classList.remove('kf-county-event'),2500);}}
 if(e.kind==='recruit-ready'||e.kind==='arrival')for(const el of document.querySelectorAll('.ks-garrison[data-county="'+e.id+'"] .ks-body,.ks-strip[data-county="'+e.id+'"] .ks-body')){el.classList.add('ks-arrive');setTimeout(()=>el.classList.remove('ks-arrive'),1800);}
 if(e.kind==='build')for(const el of document.querySelectorAll('.map-building[data-county="'+e.id+'"][data-key="'+e.key+'"]')){el.classList.add('kf-constructed');setTimeout(()=>el.classList.remove('kf-constructed'),1800);}
 }
 function consume(before,result){const items=changes(getState(),before,result);if(!items.length){if(!current)onIdle?.();return;}queue.push(...items);if(!current)next();}
 function showDemo(battles){for(const b of battles)queue.push({kind:'bonk',id:b.id,owner:b.attacker,defender:b.defender,caption:'Bitwa botów · '+b.strength+' oddz. · straty '+b.losses},{kind:'siege',id:b.id,owner:b.attacker,defender:b.defender,caption:'Zniszczona zabudowa · rozpoczyna się odbudowa'});if(!current)next();}
 return {consume,showDemo,busy:()=>!!current,clear(){clearTimeout(timer);queue=[];current=null;panel.hidden=true;panel.innerHTML='';}};
}
const api={snapshot,changes,setup};if(typeof module==='object'&&module.exports)module.exports=api;else root.KingdomFeedback=api;
})(typeof window!=='undefined'?window:globalThis);
