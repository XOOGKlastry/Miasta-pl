/* Gablota na profilu. Korzysta z modułu kart załadowanego już przez profil. */
(function(){
 'use strict';
 const M=window.GablotaModel,W=window.Wardrobe,S=window.Saga,$=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
 const make=(tag,cls,t)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(t!==undefined)a.textContent=t;return a;};
 const ico=k=>{const x=document.createElementNS(NS,'svg'),u=document.createElementNS(NS,'use');x.setAttribute('viewBox','0 0 24 24');x.setAttribute('aria-hidden','true');u.setAttribute('href','stat-icons.svg?v=1#'+k);x.append(u);return x;};
 let K=null,by=new Map(),owned=new Set(),favorites=[],who='',albumReady=false,albumFailed=false,earned=[],prefs={trophies:[],wardrobe:W.empty()},activeSlot='hat',geoPromise=null,regions=[],boundaries=[],weak=[],weakReady=false,weakError=false,weakLoaded=false,powiaty=[],selected='',season=1;
 function storageKey(){const p=window.Konto?.profil?.();return typeof p?.id==='string'&&p.id?p.id:'';}
 function saved(){try{return localStorage.getItem(M.KEY);}catch(_){return null;}}
 // Zapis tylko jednego klucza preferencji (ten sam co dawne ulubione karty).
 function persist(cards,next){
   if(!who||storageKey()!==who){$('gab-status').textContent='Profil zmienił się. Odśwież stronę przed zapisaniem.';return false;}
   try{localStorage.setItem(M.KEY,JSON.stringify({owner:who,cards,trophies:next.trophies,wardrobe:next.wardrobe}));return true;}catch(_){$('gab-status').textContent='Nie udało się zapisać ustawienia na tym urządzeniu.';return false;}
 }
 function setFavorites(ids){const next=M.clean(ids,owned,by);if(!persist(next,prefs))return false;favorites=next;return true;}
 function setDisplay(next){const checked=M.preferences(JSON.stringify({owner:who,...next}),who,earned);if(!persist(favorites,checked))return false;prefs=checked;return true;}
 function setWardrobe(slot,id){
   if(albumReady)return setDisplay({...prefs,wardrobe:{...prefs.wardrobe,[slot]:id}});
   if(!who||storageKey()!==who){$('gab-status').textContent='Profil zmienił się. Odśwież stronę przed zapisaniem.';return false;}
   const next=M.starterWardrobe(saved(),who,slot,id);if(!next)return false;
   try{localStorage.setItem(M.KEY,JSON.stringify(next));prefs.wardrobe=next.wardrobe;return true;}catch(_){$('gab-status').textContent='Nie udało się zapisać ustawienia na tym urządzeniu.';return false;}
 }
 function initStarter(){who=storageKey();prefs.wardrobe=W.fromSaved(saved(),who);renderWardrobe();$('gab-outfit-edit').disabled=!who;}
 function readLocal(k,fallback){try{return JSON.parse(localStorage.getItem(k)||'null')??fallback;}catch(_){return fallback;}}
 function ball(el,outfit){
   el.replaceChildren();if(!window.PB?.svg){const img=make('img');img.src='kulka.svg';img.alt='';el.append(img);return;}
   PB.styl?.();el.innerHTML=PB.gracz?PB.gracz('delight',outfit):PB.svg('delight');
   // Przy starym pliku PB w przeglądarce zachowaj działający podgląd.
   if(!PB.gracz)el.querySelector('.pb-cialo')?.insertAdjacentHTML('beforeend',W.svg(outfit));
 }
 function renderWardrobe(){
   const options=W.available(earned),chosen=W.clean(prefs.wardrobe),selected=W.SLOTS.map(slot=>options.find(x=>x.id===chosen[slot])).filter(Boolean);
   $('gab-outfit-name').textContent=selected.length===1?selected[0].name:selected.length?'Twój zestaw · '+selected.length+'/3':'Klasyk';
   $('gab-outfit-info').textContent=options.filter(x=>x.unlocked).length+' / '+options.length+' dostępnych ozdób'+(!albumReady?(albumFailed?' · album niedostępny':' · sprawdzanie osiągnięć'):'');
   $('gab-outfit-summary').textContent=selected.length>1?selected.map(c=>c.name).join(' · '):'';
   ball($('gab-stage'),chosen);
   const tabs=$('gab-slot-tabs');tabs.replaceChildren();
   for(const slot of W.SLOTS){
     const t=make('button','gab-slot-tab',W.SLOT_NAMES[slot]);t.type='button';t.dataset.slot=slot;t.setAttribute('aria-pressed',String(slot===activeSlot));t.onclick=()=>{activeSlot=slot;renderWardrobe();tabs.querySelector('[data-slot="'+slot+'"]')?.focus();};tabs.append(t);
   }
   $('gab-slot-title').textContent=W.SLOT_NAMES[activeSlot];
   $('gab-slot-count').textContent=options.filter(c=>c.slot===activeSlot&&c.unlocked).length+' / '+options.filter(c=>c.slot===activeSlot).length;
   const grid=$('gab-outfit-list');grid.setAttribute('aria-label',W.SLOT_NAMES[activeSlot]);grid.replaceChildren();
   const clearNames={hat:'Bez nakrycia',glasses:'Bez okularów',medal:'Bez dodatków'};
   for(const c of [{id:'',slot:activeSlot,name:clearNames[activeSlot],unlocked:true},...options.filter(x=>x.slot===activeSlot)]){
     const b=make('button','gab-outfit'),preview=make('span','gab-outfit-ball'),is=chosen[c.slot]===c.id;
     b.type='button';b.dataset.outfit=c.id;b.disabled=!c.unlocked;b.setAttribute('aria-pressed',String(is));
     b.setAttribute('aria-label',c.name+' · '+(c.unlocked?(is?'wybrana':'dostępna'):c.condition));
     preview.setAttribute('aria-hidden','true');const next={...chosen,[c.slot]:c.id};ball(preview,next);
     b.append(preview,make('b','',c.name),make('small','',c.unlocked?(is?'Wybrana':'Dostępna'):is&&!albumReady?'Założona · do sprawdzenia':'🔒 '+c.condition));
     if(c.unlocked)b.onclick=()=>{if(setWardrobe(c.slot,c.id)){renderWardrobe();[...grid.children].find(x=>x.dataset.outfit===c.id)?.focus();$('gab-status').textContent='Zapisano wygląd maskotki na planszy i w grach.';window.dispatchEvent(new Event('wardrobechange'));}};
     grid.append(b);
   }
 }
 function renderShowcase(){
   renderWardrobe();
   const shelf=$('gab-trophies');shelf.replaceChildren();for(const id of prefs.trophies){const t=earned.find(x=>x.id===id);if(!t)continue;const tile=make('article','gab-trophy '+t.tone);const emblem=make('span','gab-medal');emblem.append(ico(t.icon));tile.append(emblem,make('b','',t.name),make('small','',t.detail));shelf.append(tile);}
   $('gab-trophy-empty').hidden=!!prefs.trophies.length;$('gab-trophy-empty').textContent=earned.length?'Wybierz trofea, które chcesz wystawić.':'Tu pojawią się Twoje pierwsze osiągnięcia.';
   const list=$('gab-trophy-list');list.replaceChildren();for(const t of earned){const is=prefs.trophies.includes(t.id),btn=make('button','gab-trophy-option'),label=make('span','');btn.type='button';btn.dataset.trophy=t.id;btn.setAttribute('aria-pressed',String(is));btn.disabled=!is&&prefs.trophies.length>=M.MAX_TROPHIES;label.append(make('b','',t.name),make('small','',t.detail));btn.append(ico(t.icon),label,make('span','gab-trophy-choice',is?'Usuń':'+'));btn.onclick=()=>{const next=is?prefs.trophies.filter(x=>x!==t.id):prefs.trophies.concat(t.id);if(setDisplay({...prefs,trophies:next})){renderShowcase();[...list.children].find(x=>x.dataset.trophy===t.id)?.focus();$('gab-status').textContent=is?'Zdjęto trofeum z półki.':'Dodano trofeum do gabloty.';}};list.append(btn);}
   $('gab-trophy-edit').disabled=!earned.length;
 }
 function togglePanel(button,panel){const open=panel.hidden;panel.hidden=!open;button.setAttribute('aria-expanded',String(open));if(open)panel.querySelector('button:not(:disabled)')?.focus({preventScroll:true});}
 function initShowcase(){
   let badges=null;try{badges=K.odznaki?.();}catch(_){}
   const p=window.Konto?.poziom?.()||{};
   earned=M.trophies({owned,known:by,regions:S?M.buildRegions(S,1):[],xp:p.xp,streak:readLocal('dzis-seria',{}).n,chain:readLocal('lancuch-rekord',0),badges,validWoj:S?.SWIATY?.map(w=>w.woj)});
   albumReady=true;albumFailed=false;prefs=M.preferences(saved(),who,earned);renderShowcase();$('gab-outfit-edit').disabled=false;
 }
 function drawCardMap(svg,f){if(!f?.geometry||!svg.isConnected)return;const p=ZP.projection([f],90,5),path=document.createElementNS(NS,'path');svg.setAttribute('viewBox','0 0 90 '+p.H.toFixed(1));svg.setAttribute('role','img');svg.setAttribute('aria-label','Kontur gminy');path.setAttribute('d',p.path(f.geometry,.1));path.setAttribute('fill','currentColor');path.setAttribute('fill-rule','evenodd');svg.replaceChildren(path);}
 function previewCard(g,anchor){
   if(!owned.has(g.k)||typeof K?.flipHTML!=='function'||typeof window.HTMLDialogElement==='undefined')return false;
   const d=make('dialog','gab-preview');if(typeof d.showModal!=='function')return false;
   d.setAttribute('aria-label','Karta gminy: '+g.n);K.styl?.();
   const bar=make('div','gab-preview-bar'),close=make('button','gab-act','Zamknij ×'),flip=make('button','gab-act primary','Pokaż rewers');close.type=flip.type='button';flip.setAttribute('aria-pressed','false');bar.append(close,flip);
   const frame=make('div','gab-preview-card');frame.innerHTML=K.flipHTML(g,{tryb:'pelna',otwarta:true,bezSzczegolow:true});
   // W natywnym dialogu nie zagnieżdżamy modalnych nakładek Karty (byłyby za top-layer).
   // OVR jest czytelną wartością, a ciekawostka prowadzi do pełnego profilu gminy.
   frame.querySelectorAll('button[data-ovr]').forEach(x=>{const el=make('span','kk-ovr',x.textContent);el.setAttribute('aria-label','OVR '+x.textContent);x.replaceWith(el);});
   frame.querySelectorAll('button.kk-wst,button.kk-pb,button.kk-fakt').forEach(x=>{const link=make('a','gab-fakt-preview');link.href='encyklopedia.html#g'+g.k;link.innerHTML=x.innerHTML;link.setAttribute('aria-label','Odkryj ciekawostkę: '+g.n);x.replaceWith(link);});
   const link=make('a','gab-act','Pełny profil gminy ›');link.href='encyklopedia.html#g'+g.k;d.append(bar,frame,link);document.body.append(d);
   flip.onclick=()=>{const back=K.odwrocKarte(frame.querySelector('.kk-flip'));flip.setAttribute('aria-pressed',String(back));flip.textContent=back?'Pokaż awers':'Pokaż rewers';};
   close.onclick=()=>d.close();d.addEventListener('close',()=>{d.remove();if(anchor.isConnected)anchor.focus({preventScroll:true});},{once:true});
   try{d.showModal();close.focus({preventScroll:true});}catch(_){d.remove();return false;}
   K.geometrie().then(()=>{if(d.isConnected)K.podepnijMapy(d);}).catch(()=>{});return true;
 }
 function renderCards(){
   const grid=$('gab-cards');grid.replaceChildren();$('gab-count').textContent=favorites.length+' / '+M.MAX;
   $('gab-empty').hidden=!!favorites.length;$('gab-empty').textContent=owned.size?'Wybierz do pięciu swoich kart. Pojawią się w Twojej gablocie.':'Nie masz jeszcze kart do wybrania. Zdobywaj je w grach gminnych lub otwieraj paczki w albumie.';
   for(const id of favorites){const g=by.get(id),card=make('article','gab-card r-'+g.rz),a=make('a'),viz=make('span','gab-card-visual'),img=make('img'),svg=document.createElementNS(NS,'svg'),b=make('b','',String(K.ocenaOVR(g)??'–'));
     a.href='encyklopedia.html#g'+id;a.setAttribute('aria-label','Otwórz kartę: '+g.n);a.onclick=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&previewCard(g,a))e.preventDefault();};img.alt='';img.src=K.herbSrc(g)||'kulka.svg';img.onerror=()=>{img.onerror=null;img.src='kulka.svg';};img.loading='lazy';b.append(make('small','','OVR'));viz.append(img,svg,b);a.append(viz,make('strong','',g.n),make('small','',K.RZ[g.rz]+' · '+g.woj),make('small','',K.wartosc(g,'ludnosc')));
     const remove=make('button','gab-remove','×');remove.type='button';remove.title='Usuń z gabloty';remove.setAttribute('aria-label','Usuń z gabloty: '+g.n);remove.onclick=()=>{if(setFavorites(favorites.filter(x=>x!==id))){renderCards();$('gab-status').textContent='Usunięto z gabloty (karta nadal jest w albumie).';$('gab-szukaj').focus();}};const tools=make('div','gab-card-tools'),order=favorites.indexOf(id);
     for(const [delta,text,label] of [[-1,'↑','Przesuń wcześniej'],[1,'↓','Przesuń później']]){const move=make('button','gab-move',text);move.type='button';move.setAttribute('aria-label',label+': '+g.n);move.disabled=order+delta<0||order+delta>=favorites.length;move.onclick=()=>{const next=[...favorites];[next[order],next[order+delta]]=[next[order+delta],next[order]];if(setFavorites(next)){renderCards();grid.children[order+delta]?.querySelector('a')?.focus();$('gab-status').textContent='Zmieniono kolejność kart.';}};tools.append(move);}tools.append(remove);card.append(a,tools);grid.append(card);
     if(!geoPromise)geoPromise=K.geometrie().catch(()=>{geoPromise=null;return null;});geoPromise.then(geo=>{if(geo){drawCardMap(svg,geo[id]);const src=K.herbSrc(g);if(img.isConnected&&src&&img.getAttribute('src')!==src){img.onerror=()=>{img.onerror=null;img.src='kulka.svg';};img.src=src;}}});
   }
   $('gab-picker').hidden=!owned.size||favorites.length>=M.MAX||favorites.length===owned.size;renderPicker();
 }
 function renderPicker(){
   const q=ZP.norm($('gab-szukaj').value),opt=$('gab-select');opt.replaceChildren();
   const available=[...owned].filter(k=>!favorites.includes(k)&&by.has(k)).map(k=>by.get(k)).filter(g=>!q||ZP.norm(g.n+' '+g.typ+' '+g.woj+' '+g.powiat+' '+g.k).includes(q)).sort((a,b)=>a.n.localeCompare(b.n,'pl')||a.k.localeCompare(b.k));
   const start=make('option','',available.length?'Wybierz kartę z albumu':'Brak pasujących kart');start.value='';opt.append(start);
   for(const g of available.slice(0,100)){const o=make('option','',[g.n,g.typ,g.woj,g.powiat].filter(Boolean).join(' · '));o.value=g.k;opt.append(o);}
   $('gab-add').disabled=true;$('gab-picker-note').textContent=available.length>100?'Znaleziono '+available.length+' kart – zawęź wyszukiwanie, aby zobaczyć kolejne.':available.length+' kart do wyboru';
 }
 function cards(k,ids){
   K=k;by=new Map(k.dane().g.map(g=>[g.k,g]));owned=new Set([...ids].filter(x=>by.has(x)));who=storageKey();favorites=M.favorite(saved(),who,owned,by);initShowcase();renderCards();updateWeak();badges();
 }
 function cardsUnavailable(){ albumFailed=true; $('gab-count').textContent='–';$('gab-empty').textContent='Nie udało się wczytać albumu. Odśwież profil, aby spróbować ponownie.';$('gab-empty').hidden=false;$('gab-picker').hidden=true;$('gab-trophy-empty').textContent='Trofea i dodatkowe ozdoby pojawią się po wczytaniu albumu. Ozdoby startowe są dostępne.';if(!albumReady)initStarter();$('gab-trophy-edit').disabled=true;weakError=true;updateWeak();badges(); }
 function badges(){
   const b=$('gab-badges');b.replaceChildren();const all=S?.SWIATY?.length||16,done=regions.filter(x=>x.status==='complete').length,stars=regions.reduce((a,r)=>a+r.stars,0);
   const vals=[['map',S?done+'/'+all:'–','Ukończone krainy'],['star',S?stars+'/'+(S.ILE*3):'–','Gwiazdki planszy'],['cards',K?String(owned.size):'–','Zdobyte karty']];for(const [id,value,label] of vals){const cell=make('span','gab-badge');cell.append(ico(id),make('b','',value),make('small','',label));b.append(cell);}
 }
 function updateWeak(){
   let raw={};try{raw=JSON.parse(localStorage.getItem('nauka-v1')||'{}');}catch(_){weakError=true;}
   weak=M.weak(raw,[...by.values()],powiaty);weakReady=!!K&&weakLoaded&&!weakError;renderMap();renderWeak();
 }
 function renderRegions(){
   if(!S){$('gab-reg-status').textContent='Nie udało się wczytać postępu planszy.';return;}
   regions=M.buildRegions(S,season);const select=$('gab-region');select.replaceChildren();const initial=make('option','','Cała Polska');initial.value='';select.append(initial);for(const r of regions){const o=make('option','',r.name+' · '+r.completed+'/'+r.max);o.value=r.woj;select.append(o);}
   if(!regions.some(r=>r.woj===selected))selected='';select.value=selected;renderMap();renderWeak();badges();
 }
 function selectRegion(woj){selected=selected===woj?'':woj;$('gab-region').value=selected;renderMap(false);renderWeak();}
 function renderMap(recreate=true){
   const svg=$('gab-map');if(!boundaries.length||!regions.length){renderDetail();return;}
   const byWoj=new Map(regions.map(r=>[r.woj,r]));const weakWoj=new Set(weak.map(r=>r.woj));
   if(recreate){svg.replaceChildren();const p=ZP.projection(boundaries.map(w=>w.f),500,10);svg.setAttribute('viewBox','0 0 500 '+p.H.toFixed(1));for(const w of boundaries){const r=byWoj.get(w.name);if(!r)continue;const path=document.createElementNS(NS,'path');path.setAttribute('d',p.path(w.f.geometry,.35));path.dataset.woj=r.woj;path.setAttribute('role','button');path.setAttribute('tabindex','0');path.setAttribute('aria-label',r.name+', '+r.completed+' z '+r.max+' poziomów');const title=document.createElementNS(NS,'title');title.textContent=r.name;path.append(title);path.onclick=()=>selectRegion(r.woj);path.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();selectRegion(r.woj);}};svg.append(path);}}
   for(const path of svg.querySelectorAll('path[data-woj]')){const r=byWoj.get(path.dataset.woj);path.dataset.state=r.status;path.dataset.weak=String(weakWoj.has(r.woj));path.setAttribute('aria-pressed',String(selected===r.woj));}
   $('gab-reg-status').textContent='Wybierz na mapie województwo, aby zobaczyć jego postęp.';renderDetail();
 }
 function renderDetail(){
   const r=regions.find(x=>x.woj===selected),box=$('gab-region-detail');box.replaceChildren();if(!regions.length)return;
   const done=r?r.completed:regions.reduce((a,x)=>a+x.completed,0),max=r?r.max:regions.reduce((a,x)=>a+x.max,0),stars=r?r.stars:regions.reduce((a,x)=>a+x.stars,0),p=make('progress');p.value=done;p.max=max;p.setAttribute('aria-label','Ukończone poziomy');box.append(make('b','',r?r.name:'Cała Polska'),p,make('span','',done+'/'+max+' poziomów · '+stars+'/'+(max*3)+' gwiazdek'));
 }
 function weakName(r){const u=r.unit;return r.kind==='gmina'?[u.n||u.label,u.typ,u.powiat].filter(Boolean).join(' · '):u.full||u.n;}
 function renderWeak(){
   const out=$('gab-weak');out.replaceChildren();const entries=weak.filter(x=>!selected||x.woj===selected);
   $('gab-weak-info').textContent=entries.length?(entries.length+' miejsc do powtórki'+(!weakReady?' · wynik niepełny':'')):weakReady?'Nie ma takich zapisanych pomyłek dla tego obszaru.':weakError?'Nie udało się wczytać wszystkich danych nauki.':'Sprawdzam rzeczywiste zapisane pomyłki…';
   for(const r of entries.slice(0,3)){const a=make('a'),span=make('span');a.href='powtorka.html?rodzaj='+r.kind+'&kod='+r.id;span.append(make('b','',weakName(r)),make('small','',r.no+' pomyłek · '+r.ok+' trafień'));a.append(span,make('em','','5 pytań ›'));out.append(a);}
 }
 if(window.IntersectionObserver){const stage=$('gab-stage');try{new IntersectionObserver(es=>{for(const e of es)e.target.dataset.paused=String(!e.isIntersecting);}).observe(stage);}catch(_){}}
 initStarter();$('gab-trophy-edit').disabled=true;$('gab-outfit-edit').onclick=()=>togglePanel($('gab-outfit-edit'),$('gab-outfits'));$('gab-trophy-edit').onclick=()=>togglePanel($('gab-trophy-edit'),$('gab-trophy-options'));
 $('gab-szukaj').addEventListener('input',renderPicker);$('gab-select').addEventListener('change',()=>{$('gab-add').disabled=!$('gab-select').value;});$('gab-add').onclick=()=>{const id=$('gab-select').value;if(!owned.has(id)||favorites.includes(id)||favorites.length>=M.MAX)return;if(setFavorites([...favorites,id])){$('gab-szukaj').value='';renderCards();$('gab-status').textContent='Dodano do gabloty.';if(!$('gab-picker').hidden)$('gab-szukaj').focus();else $('gab-cards').querySelector('a')?.focus();}};
 $('gab-season').onchange=()=>{season=+$('gab-season').value===2&&S.ukonczona(1)?2:1;$('gab-season').value=String(season);renderRegions();};$('gab-region').onchange=()=>{selected=$('gab-region').value;renderMap(false);renderWeak();};
 if(S){if(S.ukonczona(1)){const x=make('option','','Szlak Mistrzów');x.value='2';$('gab-season').append(x);}renderRegions();}
 Promise.all([ZP.loadWoj().then(w=>{boundaries=w;renderMap();}).catch(()=>{$('gab-reg-status').textContent='Mapa chwilowo niedostępna. Wybierz województwo z listy.';}),ZP.loadPowiaty().then(p=>{powiaty=p;weakLoaded=true;updateWeak();}).catch(()=>{weakError=true;updateWeak();})]);
 window.Gablota={cards,cardsUnavailable};
})();
