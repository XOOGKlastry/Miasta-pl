/* Gablota na profilu. Korzysta z modułu kart załadowanego już przez profil. */
(function(){
 'use strict';
 const M=window.GablotaModel,S=window.Saga,$=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
 const make=(tag,cls,t)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(t!==undefined)a.textContent=t;return a;};
 const ico=k=>{const x=document.createElementNS(NS,'svg'),u=document.createElementNS(NS,'use');x.setAttribute('viewBox','0 0 24 24');x.setAttribute('aria-hidden','true');u.setAttribute('href','stat-icons.svg?v=1#'+k);x.append(u);return x;};
 let K=null,by=new Map(),owned=new Set(),favorites=[],who='',geoPromise=null,regions=[],boundaries=[],weak=[],weakReady=false,weakError=false,weakLoaded=false,powiaty=[],selected='',season=1;
 function storageKey(){const p=window.Konto?.profil?.();return typeof p?.id==='string'&&p.id?p.id:'';}
 function saved(){try{return localStorage.getItem(M.KEY);}catch(_){return null;}}
 function setFavorites(ids){
   if(!who){$('gab-status').textContent='Nie można ustalić profilu urządzenia.';return false;}
   const next=M.clean(ids,owned,by);try{localStorage.setItem(M.KEY,JSON.stringify({owner:who,cards:next}));favorites=next;return true;}catch(_){$('gab-status').textContent='Nie udało się zapisać ustawienia na tym urządzeniu.';return false;}
 }
 function drawCardMap(svg,f){if(!f?.geometry||!svg.isConnected)return;const p=ZP.projection([f],90,5),path=document.createElementNS(NS,'path');svg.setAttribute('viewBox','0 0 90 '+p.H.toFixed(1));svg.setAttribute('role','img');svg.setAttribute('aria-label','Kontur gminy');path.setAttribute('d',p.path(f.geometry,.1));path.setAttribute('fill','currentColor');path.setAttribute('fill-rule','evenodd');svg.replaceChildren(path);}
 function renderCards(){
   const grid=$('gab-cards');grid.replaceChildren();$('gab-count').textContent=favorites.length+' / '+M.MAX;
   $('gab-empty').hidden=!!favorites.length;$('gab-empty').textContent=owned.size?'Wybierz do pięciu swoich kart. Pojawią się w Twojej gablocie.':'Nie masz jeszcze kart do wybrania. Zdobywaj je w grach gminnych lub otwieraj paczki w albumie.';
   for(const id of favorites){const g=by.get(id),card=make('article','gab-card r-'+g.rz),a=make('a'),viz=make('span','gab-card-visual'),img=make('img'),svg=document.createElementNS(NS,'svg'),b=make('b','',String(K.ocenaOVR(g)??'–'));
     a.href='encyklopedia.html#g'+id;a.setAttribute('aria-label','Otwórz kartę: '+g.n);img.alt='';img.src=K.herbSrc(g)||'kulka.svg';img.onerror=()=>{img.onerror=null;img.src='kulka.svg';};img.loading='lazy';b.append(make('small','','OVR'));viz.append(img,svg,b);a.append(viz,make('strong','',g.n),make('small','',K.RZ[g.rz]+' · '+g.woj),make('small','',K.wartosc(g,'ludnosc')));
     const remove=make('button','gab-remove','Usuń z gabloty');remove.type='button';remove.setAttribute('aria-label','Usuń z gabloty: '+g.n);remove.onclick=()=>{if(setFavorites(favorites.filter(x=>x!==id))){renderCards();$('gab-status').textContent='Usunięto z gabloty (karta nadal jest w albumie).';$('gab-szukaj').focus();}};card.append(a,remove);grid.append(card);
     if(!geoPromise)geoPromise=K.geometrie().catch(()=>{geoPromise=null;return null;});geoPromise.then(geo=>{if(geo)drawCardMap(svg,geo[id]);});
   }
   $('gab-picker').hidden=!owned.size||favorites.length>=M.MAX;renderPicker();
 }
 function renderPicker(){
   const q=ZP.norm($('gab-szukaj').value),opt=$('gab-select');opt.replaceChildren();
   const available=[...owned].filter(k=>!favorites.includes(k)&&by.has(k)).map(k=>by.get(k)).filter(g=>!q||ZP.norm(g.n+' '+g.typ+' '+g.woj+' '+g.powiat+' '+g.k).includes(q)).sort((a,b)=>a.n.localeCompare(b.n,'pl')||a.k.localeCompare(b.k));
   const start=make('option','',available.length?'Wybierz kartę z albumu':'Brak pasujących kart');start.value='';opt.append(start);
   for(const g of available.slice(0,100)){const o=make('option','',[g.n,g.typ,g.woj,g.powiat].filter(Boolean).join(' · '));o.value=g.k;opt.append(o);}
   $('gab-add').disabled=true;$('gab-picker-note').textContent=available.length>100?'Znaleziono '+available.length+' kart – zawęź wyszukiwanie, aby zobaczyć kolejne.':available.length+' kart do wyboru';
 }
 function cards(k,ids){
   K=k;by=new Map(k.dane().g.map(g=>[g.k,g]));owned=new Set([...ids].filter(x=>by.has(x)));who=storageKey();favorites=M.favorite(saved(),who,owned,by);renderCards();updateWeak();badges();
 }
 function cardsUnavailable(){ $('gab-count').textContent='–';$('gab-empty').textContent='Nie udało się wczytać albumu. Odśwież profil, aby spróbować ponownie.';$('gab-empty').hidden=false;$('gab-picker').hidden=true;weakError=true;updateWeak();badges(); }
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
 $('gab-szukaj').addEventListener('input',renderPicker);$('gab-select').addEventListener('change',()=>{$('gab-add').disabled=!$('gab-select').value;});$('gab-add').onclick=()=>{const id=$('gab-select').value;if(!owned.has(id)||favorites.includes(id)||favorites.length>=M.MAX)return;if(setFavorites([...favorites,id])){$('gab-szukaj').value='';renderCards();$('gab-status').textContent='Dodano do gabloty.';if(favorites.length<M.MAX)$('gab-szukaj').focus();else $('gab-cards').querySelector('a')?.focus();}};
 $('gab-season').onchange=()=>{season=+$('gab-season').value===2&&S.ukonczona(1)?2:1;$('gab-season').value=String(season);renderRegions();};$('gab-region').onchange=()=>{selected=$('gab-region').value;renderMap(false);renderWeak();};
 if(S){if(S.ukonczona(1)){const x=make('option','','Szlak Mistrzów');x.value='2';$('gab-season').append(x);}renderRegions();}
 Promise.all([ZP.loadWoj().then(w=>{boundaries=w;renderMap();}).catch(()=>{$('gab-reg-status').textContent='Mapa chwilowo niedostępna. Wybierz województwo z listy.';}),ZP.loadPowiaty().then(p=>{powiaty=p;weakLoaded=true;updateWeak();}).catch(()=>{weakError=true;updateWeak();})]);
 window.Gablota={cards,cardsUnavailable};
})();
