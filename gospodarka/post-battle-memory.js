/* Classic concentration game, offered by the local engine only after a resolved army battle. */
(function(root){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function setup({engine,getState,now,save,refresh,openDialog,closeDialog,isDialogOpen,countyName}){
 const herbs=root.KingdomHerbs, button=document.createElement('button');button.type='button';button.className='km-resume btn wide';button.hidden=true;button.textContent='Memory po bitwie ›';document.querySelector('.game-hud').after(button);
 let shownId=null,openedId=null,lastMarkup='',timer=null;
 const get=()=>engine.memorySummary(getState());
 const active=m=>m&&['pending','active'].includes(m.status);
 function header(m){return '<h2 id="modal-title">Memory po bitwie</h2><p class="muted note">'+esc(countyName(m.countyId))+' · herby miast na prawach powiatu</p><div class="km-stat">Straty: <b>'+m.baseLoss+'</b> · Do uratowania: <b>'+m.saveCount+'</b></div>';}
 function render(m=get(),force=false){if(!m||m.id!==openedId)return;let markup=header(m);
  if(m.status==='pending'){markup+='<div class="km-memory-hero">'+Object.values(herbs).slice(0,3).map(v=>'<img src="'+esc(v.image)+'" alt="'+esc(v.name)+'">').join('')+'</div><p>Odsłoń wszystkie 6 par w 60 sekund. Uratowane oddziały wrócą do garnizonu, jeśli jest w nim miejsce.</p><button class="btn green wide" data-km="start">Zaczynamy · 60 s</button><button class="btn secondary wide" data-km="skip">Pomiń, zaakceptuj straty</button>';}
  else if(m.status==='active'){
   const locked=m.lockedUntil>getState().now;
   markup+='<div class="km-timer"><span>Odsłonięte pary: '+m.matchedPairs+'/'+m.pairCount+'</span><b id="km-seconds"></b></div><div class="km-progress"><i id="km-bar"></i></div><div class="memory-grid">'+m.cards.map(c=>{const h=c.faceUp&&herbs[c.countyId], label=h?'Herb: '+h.name:'Zakryta karta '+(c.index+1);return '<button type="button" class="memory-card'+(c.faceUp?' revealed':'')+(c.matched?' matched':'')+'" aria-label="'+esc(label)+'" data-km="flip" data-index="'+c.index+'" '+(c.faceUp||locked?'disabled':'')+'>'+(h?'<img src="'+esc(h.image)+'" alt="'+esc(h.name)+'"><small>'+esc(h.name)+'</small>':'<img class="memory-backball" src="kulka.svg" alt=""><b>?</b>')+'</button>';}).join('')+'</div><button class="btn secondary wide" data-km="skip">Zakończ bez premii</button>';
  }else{markup+='<p class="km-result">'+(m.status==='won'?'Brawo! Uratowane oddziały: '+m.saved+'. Ostateczne straty: '+(m.baseLoss-m.saved)+'.':m.status==='expired'?'Czas minął. Straty: '+m.baseLoss+'.':m.status==='lost'?'Garnizon jest już niedostępny.':'Memory pominięte. Straty: '+m.baseLoss+'.')+'</p><button class="btn wide" data-km="done">Wróć do mapy</button>';}
  const body=document.querySelector('#modal-content');if(force||markup!==lastMarkup){lastMarkup=markup;body.innerHTML='<div class="kingdom-memory">'+markup+'</div>';}
  if(m.status==='active'){const secs=document.getElementById('km-seconds'),bar=document.getElementById('km-bar');if(secs)secs.textContent=Math.ceil(m.remainingMs/1000)+' s';if(bar)bar.style.width=100*m.remainingMs/60000+'%';}
 }
 function show(m=get()){if(!active(m))return;shownId=m.id;openedId=m.id;lastMarkup='';openDialog('<div class="kingdom-memory"><h2 id="modal-title">Memory po bitwie</h2></div>');render(m,true);clearInterval(timer);timer=setInterval(()=>{if(!openedId||!isDialogOpen()||!document.querySelector('.kingdom-memory')){dismiss();return;}const x=get();if(x?.id!==openedId){dismiss();return;}render(x);},150);}
 function dismiss(){openedId=null;lastMarkup='';clearInterval(timer);timer=null;}
 function check(auto=false){const m=get();button.hidden=!active(m);if(active(m)){button.textContent='Memory po bitwie · uratuj do '+m.saveCount+' oddziałów ›';if(auto&&!isDialogOpen()&&shownId!==m.id)show(m);}}
 function click(ev){const b=ev.target.closest('[data-km]');if(!b||!openedId)return;const m=get();if(!m||m.id!==openedId)return;const cmd=b.dataset.km;if(cmd==='done'){closeDialog();dismiss();return;}let r;
  if(cmd==='start')r=engine.memoryStart(getState(),m.id,now());else if(cmd==='skip')r=engine.memorySkip(getState(),m.id,now());else if(cmd==='flip')r=engine.memoryFlip(getState(),m.id,Number(b.dataset.index),now());else return;
  save();if(r.challenge?.status==='won')refresh();render(r.challenge||get());check();
 }
 button.onclick=()=>show();document.addEventListener('click',click);Object.values(herbs).forEach(h=>{const i=new Image();i.src=h.image;});
 return {check,dismiss};
}
root.KingdomMemory=Object.freeze({setup});
})(window);
