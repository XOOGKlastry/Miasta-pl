/* Królestwa: local-only visual feedback, driven strictly by committed engine events. */
(function(root){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function snapshot(state){return {events:new Set(state.events),owners:Object.fromEntries(Object.entries(state.counties).map(([id,c])=>[id,c.owner])),buildings:Object.fromEntries(Object.entries(state.counties).filter(([,c])=>c.owner==='player').map(([id,c])=>[id,{...c.buildings}]))};}
function changes(state,before,result){
 const out=[];if(result?.ok&&result.job?.type==='attack')out.push({kind:'march',id:result.job.countyId,owner:'player',caption:'Wyprawa wyruszyła · '+result.job.strength+' oddziałów',strength:result.job.strength});for(const ev of state.events.filter(e=>!before.events.has(e)).reverse()){
  const id=ev.countyId,c=state.counties[id];if(!c)continue;
  if(ev.type==='capture')out.push({kind:before.owners[id]==='bot'?'bonk':'flag',id,owner:'player',caption:'Powiat zdobyty!'}, {kind:'siege',id,owner:'player',caption:'Zabudowa zniszczona · rozpocznij odbudowę'});
  else if(ev.type==='loss'&&before.owners[id]==='player'&&c.owner==='bot')out.push({kind:'loss',id,owner:'bot',caption:'Rywal przejął powiat'});
  else if(ev.type==='siege')out.push({kind:'capital',id,owner:'player',hits:state.sieges[id]?.completed,caption:ev.message});
  else if(ev.type==='fortress')out.push({kind:'fortress',id,owner:'player',caption:ev.message});
  else if(ev.type==='rebuild')out.push({kind:'relief',id,owner:'player',caption:'Ratusz odbudowany'});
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
 const title=esc(name(e.id)),data={kind:e.kind,attacker:appearance(e.owner),defender:appearance(e.owner==='player'?'bot':'player'),label:title,hits:e.hits};
 const march=()=>'<div class="kf-march-stage"><svg viewBox="0 0 360 180" role="img" aria-label="Wyprawa armii w grze"><path d="M6 156L90 112 222 114 353 153 319 177 43 177Z" fill="#9eae76" stroke="#606d48" stroke-width="3"/><g class="kf-march-pawns">'+[0,1,2].slice(0,Math.min(3,e.strength)).map((_,i)=>root.PodbojSceny.actor(appearance(e.owner),'pcs-pawn',20+i*89,36+(i%2)*18,75)).join('')+'</g></svg></div>';
 const art=e.kind==='march'?march():e.kind==='build'?'<div class="kf-build-stage"><div class="kf-pad"></div><div class="kf-blueprint"></div><div class="kf-building">'+root.EconIcons.icon(e.key)+'</div><div class="kf-dust"><i></i><i></i><i></i><i></i></div><b class="kf-level">Poziom '+esc(e.level)+'</b></div>':root.PodbojSceny.scene(data);
 panel.className='kingdom-feedback '+(e.kind==='build'?'kf-compact':'kf-large');panel.hidden=false;panel.innerHTML='<div class="kf-bar"><span>'+title+'</span><button type="button" class="kf-next" aria-label="'+(queue.length?'Następna animacja':'Zamknij animację')+'">'+(queue.length?'Dalej ›':'×')+'</button></div>'+art+'<div role="status" class="kf-caption">'+esc(e.caption)+'</div>';
 panel.querySelector('button').onclick=next;timer=setTimeout(next,e.kind==='build'?2100:3000);
 if(e.kind==='build')for(const el of document.querySelectorAll('.map-building[data-county="'+e.id+'"][data-key="'+e.key+'"]')){el.classList.add('kf-constructed');setTimeout(()=>el.classList.remove('kf-constructed'),1800);}
 }
 function consume(before,result){const items=changes(getState(),before,result);if(!items.length){if(!current)onIdle?.();return;}queue.push(...items);if(!current)next();}
 return {consume,busy:()=>!!current,clear(){clearTimeout(timer);queue=[];current=null;panel.hidden=true;panel.innerHTML='';}};
}
const api={snapshot,changes,setup};if(typeof module==='object'&&module.exports)module.exports=api;else root.KingdomFeedback=api;
})(typeof window!=='undefined'?window:globalThis);
