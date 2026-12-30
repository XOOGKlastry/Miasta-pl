/* Ranking: tabele, profil gracza, wiadomości i wyzwania na pojedynek prosto z rankingu. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const ik=(id,label='')=>window.PAIkony?.svg(id,label)||(label?label:'');
 const medal=n=>['medal-gold','medal-silver','medal-bronze'][n-1];
 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const liczba=n=>Number(n||0).toLocaleString('pl-PL');
 // Statystyki publiczne są danymi użytkownika, nie zaufanym HTML z backendu.
 const cleanStats=(raw,rarities)=>{
  const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v:{};
  const num=(v,max=1000000000)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max?v:0;
  const st=obj(raw),rz=obj(st.rz),woj=obj(st.woj),kd=obj(st.kd);
  return {v:num(st.v,1),rz:Object.fromEntries(rarities.map(r=>[r,num(rz[r],2479)])),
   naj:Array.isArray(st.naj)?st.naj.filter(k=>typeof k==='string'&&/^\d{7}$/.test(k)).slice(0,3):[],
   woj:typeof woj.n==='string'&&woj.n.length<=80?{n:woj.n,ile:num(woj.ile,2479),z:num(woj.z,2479)}:null,
   kd:{w:num(kd.w),r:num(kd.r),p:num(kd.p)},poz:num(st.poz),gw:num(st.gw),lan:num(st.lan),ser:num(st.ser),odz:num(st.odz)};
 };

 const status=$('status'),rows=$('rows');
 let mode='points',sequence=0,watek=null,odswiezanie=null,sheetEpoch=0;

 /* ---------- tabela rankingu ---------- */
 async function load(){
  const id=++sequence;
  $('value').textContent=mode==='points'?'Punkty':mode==='cards'?'Karty':mode==='week'?'Pkt tygodnia':'Ranking walk';
  for(const x of ['points','cards','duels','week'])$(x).setAttribute('aria-pressed',String(x===mode));
  rows.replaceChildren();
  if(!Online.enabled()){status.textContent='Ranking online jest niedostępny. Twój postęp pozostaje na urządzeniu.';return;}
  status.textContent='Wczytywanie…';
  try{
   const T=mode==='week'&&window.Saga?Saga.tydzien():null;
   const data=mode==='week'?await Online.wydarzenie.ranking(T&&T.klucz):await Online.ranking(mode);if(id!==sequence)return;
   if(mode==='week'&&T&&window.PAIkony)window.PAIkony.ustaw(status,'flame','Kraina tygodnia: '+Saga.SWIATY[T.kraina].nazwa+(data.length?'':'. Nikt jeszcze nie grał, zagraj jej poziomy na planszy!'));else status.textContent=mode==='week'&&T?'Kraina tygodnia: '+Saga.SWIATY[T.kraina].nazwa+(data.length?'':'. Nikt jeszcze nie grał, zagraj jej poziomy na planszy!'):data.length?'':mode==='duels'?'Nikt jeszcze nie walczył na żywo. Wyzwij kogoś z rankingu punktów!':'Bądź pierwszym odkrywcą w rankingu.';
   const ja=Online.ja();
   for(const r of data){
    const tr=document.createElement('tr'),ty=r.public_id&&r.public_id===ja;
    [r.place,r.nickname,liczba(r.value)].forEach((val,i)=>{const td=document.createElement('td');td.textContent=val;if(i===0&&medal(r.place)&&window.PAIkony)window.PAIkony.ustaw(td,medal(r.place),'','Miejsce '+r.place);if(i===1){td.innerHTML='<span class="rank-person">'+awatar(r.public_id,r.nickname)+'<span class="rank-name">'+esc(r.nickname)+(ty?' <span class="ty">Ty</span>':'')+'</span></span>';}tr.append(td);});
    if(r.place<=3)tr.classList.add('podium');
    if(ty)tr.classList.add('moj');
    if(r.public_id){tr.dataset.id=r.public_id;tr.classList.add('klik');tr.tabIndex=0;tr.setAttribute('role','button');tr.setAttribute('aria-label','Miejsce '+r.place+' · Profil gracza '+r.nickname);
     const otworz=()=>pokazProfil(r.public_id,r.nickname);tr.onclick=otworz;tr.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();otworz();}};}
    rows.append(tr);
   }
   obserwujAvatary(rows);kropkiOnline();
  }catch(e){if(id===sequence)status.textContent=/fetch|network|sieć/i.test(e.message)?'Brak połączenia z rankingiem. Sprawdź internet i spróbuj ponownie.':e.message;}
 }
 // zielona kropka przy graczach, którzy są teraz w grze (można ich wyzwać na żywo)
 async function kropkiOnline(){
  try{const l=await Online.walka.online(),on=new Set((l||[]).map(x=>x.public_id||x));
   rows.querySelectorAll('tr').forEach(tr=>{const id=tr.dataset.id;const td=tr.children[1];if(!td||!id)return;const b=td.querySelector('.online');if(on.has(id)&&!b)(td.querySelector('.rank-person')||td).insertAdjacentHTML('beforeend','<i class="online" title="W grze teraz"></i>');if(!on.has(id)&&b)b.remove();});
  }catch(e){}
 }
 setInterval(()=>{if(!document.hidden)kropkiOnline();},30000);
 for(const x of ['points','cards','duels','week'])$(x).onclick=()=>{mode=x;load();};

 // Zwijana wizytówka nie zasłania rankingu. Pokazuje prawdziwe statystyki i lokalny wygląd,
 // natomiast publiczność i publikacja awatara są wyborem potwierdzanym zapisem.
 const edycja=$('entry-edit'),formularz=$('publish'),zapis=$('rank-save');
 function odswiezWizytowke(){
  const p=Online.profilLokalny(),dolaczyl=!!p.nick;
  $('entry-avatar').innerHTML=window.PB?.gracz?PB.gracz('zwykla'):'<img src="kulka.svg" alt="">';
  $('entry-state').textContent=dolaczyl?(p.visible!==false?'Twój profil publiczny':'Twój profil prywatny'):'Twoje miejsce w Polsce';
  $('entry-title').textContent=dolaczyl?p.nick:'Zostań odkrywcą w rankingu';
  $('entry-description').textContent=dolaczyl?(Online.avatarAllowed()?'Inni gracze widzą Twój Polandball.':'Ten wygląd to Twój podgląd. Możesz go udostępnić.'):'Własny Polandball, wyniki i pojedynki z innymi graczami.';
  zapis.textContent=dolaczyl?'Zapisz profil i wynik':'Dołącz i zapisz wynik';
  edycja.innerHTML=(formularz.hidden?(dolaczyl?'Edytuj profil':'Dołącz do rankingu'):'Zwiń ustawienia')+' <span aria-hidden="true">'+(formularz.hidden?'›':'⌃')+'</span>';
  edycja.setAttribute('aria-expanded',String(!formularz.hidden));
 }
 function pokazFormularz(open=true,focus=true){
  formularz.hidden=!open;odswiezWizytowke();
  if(open&&focus)$('nick').focus({preventScroll:true});
  if(!open&&focus)edycja.focus({preventScroll:true});
 }
 edycja.onclick=()=>pokazFormularz(formularz.hidden);
 function prywatnosc(){
  $('avatar').disabled=!$('visible').checked;
  zapis.textContent=Online.dolaczony()?'Zapisz profil i wynik':$('visible').checked?'Dołącz i zapisz wynik':'Zapisz wynik prywatnie';
 }
 $('visible').onchange=$('private').onchange=prywatnosc;
 formularz.onsubmit=async e=>{
  e.preventDefault();zapis.disabled=true;$('publish-status').textContent='Zapisywanie…';
  let previous=null,owner='',avatar=false,stored=false;
  try{
   const nick=$('nick').value.trim(),visible=$('visible').checked,dm=$('dm').checked;
   avatar=visible&&$('avatar').checked;
   if(nick.length<3||nick.length>24)throw Error('Pseudonim musi mieć od 3 do 24 znaków.');
   const s=await Online.session();if(!s)Online.urzadzenie();
   owner=Online.avatarOwner(s);
   previous=localStorage.getItem('ranking-profile');
   // Istniejący schemat publikuje wyłącznie allowlistę identyfikatorów; zgoda przypisana do właściciela.
   localStorage.setItem('ranking-profile',JSON.stringify({nick,visible,dm,avatar:avatar&&!!owner,avatarOwner:owner}));stored=true;
   if(s)await Online.publish(nick,visible,dm);else await Online.publishGuest(nick,visible,dm);
   if(await RankingNick.konflikt().catch(()=>false)){
    $('publish-status').textContent='Ten pseudonim jest współdzielony przez starsze profile. Wybierz nowy, aby się wyróżnić.';
    odswiezWizytowke();return;
   }
   const id=publicID(Online.ja());avCache.delete(id);avRevision.set(id,(avRevision.get(id)||0)+1);
   await load();status.textContent=visible?'Profil zapisany w rankingu.':'Wynik zapisany prywatnie.';
   $('publish-status').textContent='';$('skrzynka').hidden=false;pokazFormularz(false);
  }catch(e){
   // Nie udajemy skutecznego zapisu po błędzie sieci. Cofnij lokalną zmianę
   // profilu, ale zachowaj wycofanie zgody na przyszłe publikacje awatara.
   if(stored)try{
    if(previous){
     const prior=JSON.parse(previous);
     if(!avatar&&prior.avatarOwner===owner)prior.avatar=false;
     localStorage.setItem('ranking-profile',JSON.stringify(prior));
    }else localStorage.removeItem('ranking-profile');
   }catch(err){}
   $('publish-status').textContent=e.message||'Nie udało się zapisać. Spróbuj ponownie.';
   if(/pseudonim.*zajęty/i.test(e.message||''))$('nick').focus({preventScroll:true});
  }finally{zapis.disabled=false;}
 };

 /* ---------- arkusz (profil, skrzynka, rozmowa) ---------- */
 const ark=$('arkusz'),tresc=$('ark-tresc');
 function otworzArkusz(html){const epoch=++sheetEpoch;tresc.innerHTML=html;ark.hidden=false;document.body.classList.add('arkusz-otwarty');requestAnimationFrame(()=>ark.classList.add('widac'));obserwujAvatary(tresc);return epoch;}
 function zamknij(){sheetEpoch++;awatarObserwator.get(tresc)?.disconnect();clearInterval(odswiezanie);odswiezanie=null;watek=null;ark.classList.remove('widac');document.body.classList.remove('arkusz-otwarty');setTimeout(()=>{if(!ark.classList.contains('widac'))ark.hidden=true;},250);licznikNieprzeczytanych();}
 ark.addEventListener('click',e=>{if(e.target.closest('[data-zamknij]'))zamknij();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ark.hidden)zamknij();});

 const KOLORY=['#E84A3C','#2E86DE','#27AE60','#8E5CC9','#F08A2C','#16A085','#C0392B','#D35400'];
 const avCache=new Map(),avQueue=new Set(),avActive=new Set(),avRevision=new Map(),awatarObserwator=new Map(),AV_TTL=60000;
 const publicID=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)?id.toLowerCase():'';
 const avatarZProfilu=(id,p)=>id&&p&&publicID(p.public_id)===id?(window.Wardrobe?.publicRead?.(p.stats)||null):null;
 const czytajAwatar=id=>{const hit=avCache.get(id);return hit&&Date.now()-hit.t<AV_TTL?hit.outfit:undefined;};
 function obrazAwatara(outfit){return outfit&&window.PB?.gracz?PB.gracz('zwykla',outfit):'<img src="kulka.svg" alt="">';}
 function zapamietajAwatar(id,outfit){
  if(!id)return;avCache.set(id,{outfit,t:Date.now()});
  // Modyfikujemy wyłącznie miejsca nadal przypisane do tego samego public_id.
  document.querySelectorAll('[data-avatar-id="'+id+'"]').forEach(el=>{el.innerHTML=obrazAwatara(outfit);delete el.dataset.avatarPending;el.title=outfit?'Udostępniony wygląd maskotki':'Klasyczna maskotka · brak udostępnionego wyglądu';});
 }
 function awatar(id,nick,outfit){
  id=publicID(id);let h=0;for(const c of String(id||nick||''))h=(h*31+c.charCodeAt(0))>>>0;
  const known=outfit===undefined?czytajAwatar(id):outfit,wait=!!id&&known===undefined;
  return '<span class="awatar rank-avatar" style="--a:'+KOLORY[h%KOLORY.length]+'" aria-hidden="true"'+(id?' data-avatar-id="'+id+'"':'')+(wait?' data-avatar-pending="1"':'')+' title="'+(known?'Udostępniony wygląd maskotki':'Klasyczna maskotka · brak udostępnionego wyglądu')+'">'+obrazAwatara(known)+'</span>';
 }
 // Obecna baza już zwraca statystyki tylko publicznego profilu. Nie odpytujemy
 // od razu 100 graczy, jedynie wiersze zbliżające się do ekranu, maks. 3 równolegle.
 function kolejkaAwatarow(){
  while(avActive.size<3&&avQueue.size){const id=avQueue.values().next().value;avQueue.delete(id);
   if(!document.querySelector('[data-avatar-id="'+id+'"][data-avatar-pending]'))continue;
   const cached=czytajAwatar(id);if(cached!==undefined){zapamietajAwatar(id,cached);continue;}
   const rev=avRevision.get(id)||0;avActive.add(id);Online.profil(id).then(p=>{if((avRevision.get(id)||0)===rev)zapamietajAwatar(id,avatarZProfilu(id,p));}).catch(()=>{if((avRevision.get(id)||0)===rev)zapamietajAwatar(id,null);}).finally(()=>{avActive.delete(id);if((avRevision.get(id)||0)!==rev&&document.querySelector('[data-avatar-id="'+id+'"][data-avatar-pending]'))avQueue.add(id);kolejkaAwatarow();});
  }
 }
 function pobierzAwatar(el){const id=publicID(el.dataset.avatarId);if(!id)return;if(avActive.has(id))return;avQueue.add(id);kolejkaAwatarow();}
 function obserwujAvatary(root){
  awatarObserwator.get(root)?.disconnect();const els=[...root.querySelectorAll('[data-avatar-pending]')];
  if(!els.length)return;
  if(!window.IntersectionObserver){els.slice(0,6).forEach(pobierzAwatar);return;}
  const observer=new IntersectionObserver(entries=>{for(const r of entries){if(!r.target.isConnected||r.isIntersecting){observer.unobserve(r.target);if(r.target.isConnected)pobierzAwatar(r.target);}}},{rootMargin:'100px 0px'});
  awatarObserwator.set(root,observer);els.forEach(el=>observer.observe(el));
 }
 const RZ_KOL={legenda:'#F0B52C',diament:'#7FC8F8',zloto:'#E1B33E',srebro:'#AEB9C3',zwykla:'#CDB98E'};

 async function pokazProfil(id,nick){
  const epoch=otworzArkusz('<div class="ark-glowa">'+awatar(id,nick,null)+'<div><h2 id="ark-tytul">'+esc(nick)+'</h2><small>wczytywanie profilu…</small></div></div>');
  let p,lp=null;
  try{[p,lp]=await Promise.all([Online.profil(id),Online.walka.profil(id).catch(()=>null)]);}catch(e){if(epoch===sheetEpoch)tresc.querySelector('small').textContent=/function|player_profile/i.test(e.message)?'Profile graczy jeszcze się uruchamiają. Spróbuj za chwilę.':e.message;return;}
  if(epoch!==sheetEpoch)return;
  const key=publicID(id),outfit=avatarZProfilu(key,p);avRevision.set(key,(avRevision.get(key)||0)+1);zapamietajAwatar(key,outfit);
  if(!p){tresc.querySelector('small').textContent='Ten gracz ukrył swój profil.';return;}
  const D=Karty.dane(),RZ=Karty.RZ,KOL=Karty.KOLEJ,st=cleanStats(p.stats,KOL),ja=id===Online.ja();
  const mojeKarty=Karty.zdobyte().mam.size,mojePkt=Online.points();
  const rz=st.rz||{},sumaRz=KOL.reduce((a,r)=>a+(+rz[r]||0),0)||1;
  const pasek=KOL.filter(r=>rz[r]>0).map(r=>'<i style="width:'+(100*rz[r]/sumaRz).toFixed(2)+'%;background:'+RZ_KOL[r]+'"></i>').join('');
  const chipy=KOL.filter(r=>rz[r]>0).map(r=>'<span class="chip"><i style="background:'+RZ_KOL[r]+'"></i>'+rz[r]+' '+esc(RZ[r].toLowerCase())+'</span>').join('');
  const naj=st.naj.map(k=>D&&D.PO_K[k]).filter(Boolean);
  const kd=st.kd||{},gier=(kd.w||0)+(kd.r||0)+(kd.p||0);
  const miejsce=(n,t)=>'<div class="miejsce"><b>'+(medal(n)?ik(medal(n),'Miejsce '+Number(n)):'#'+n)+'</b><span>'+t+'</span></div>';
  const porownaj=(jego,moje)=>ja?'':'<small class="vs '+(moje>jego?'lepiej':moje<jego?'gorzej':'')+'">Ty: '+liczba(moje)+'</small>';
  let h='<div class="ark-glowa">'+awatar(id,p.nickname,outfit)+'<div><h2 id="ark-tytul">'+esc(p.nickname)+(ja?' <span class="ty">Ty</span>':'')+'</h2><small>'+(lp&&lp.online?'<i class="online"></i> w grze teraz':'aktywny '+kiedy(p.updated_at))+'</small></div></div>'
   +'<div class="miejsca">'+miejsce(p.place_points,'punkty')+miejsce(p.place_cards,'kolekcja')+miejsce(p.place_duels,'pojedynki')+'</div>'
   +'<div class="staty">'
   +'<div><b>'+liczba(p.cards)+'</b><span>kart z '+liczba(D?D.g.length:2479)+'</span>'+porownaj(p.cards,mojeKarty)+'</div>'
   +'<div><b>'+liczba(p.points)+'</b><span>punktów</span>'+porownaj(p.points,mojePkt)+'</div>'
   +'<div><b>'+(lp&&lp.games?liczba(lp.rating):'–')+'</b><span>ranking walk</span></div>'
   +'<div><b>'+(lp&&lp.games?lp.wins+' / '+lp.games:'0')+'</b><span>wygrane walki na żywo</span></div>'
   +'</div>';
  if(chipy)h+='<div class="rz-pasek" aria-hidden="true">'+pasek+'</div><div class="chipy">'+chipy+'</div>';
  if(naj.length)h+='<h3>Najlepsze karty</h3><div class="naj-karty">'+naj.map(g=>Karty.karta(g,{tryb:'mini'})).join('')+'</div>';
  const dod=[];
  if(st.woj)dod.push(['Ulubione województwo',esc(st.woj.n)+' · '+st.woj.ile+'/'+st.woj.z+' kart']);
  if(st.poz)dod.push(['Plansza przygód',st.poz+' poziomów · '+st.gw+' ★']);
  if(st.lan)dod.push(['Rekord Łańcucha dnia',st.lan+' pkt']);
  if(st.ser)dod.push(['Seria codziennych',st.ser+' '+(st.ser===1?'dzień':'dni')]);
  if(st.odz)dod.push(['Odznaki rekordzistek',st.odz]);
  if(dod.length)h+='<dl class="dodatki">'+dod.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('')+'</dl>';
  if(!st.v)h+='<p class="uwaga">Gracz nie odświeżył jeszcze profilu w nowej wersji gry, więc część statystyk jest ukryta.</p>';
  if(!ja)h+='<div class="akcje">'
   +(lp&&lp.online?'<div class="walcz"><button type="button" class="klocek" data-walka="quiz">'+ik('swords')+' Quiz na żywo</button><button type="button" class="klocek" data-walka="mapa">'+ik('pin')+' Wyścig na mapie</button></div><p class="uwaga" id="walka-info">'+esc(p.nickname)+' jest teraz w grze. Walka na żywo liczy się do rankingu.</p>'
     :'<p class="uwaga">Walka na żywo, gdy '+esc(p.nickname)+' będzie w grze (zielona kropka). Teraz możesz wysłać wyzwanie na 24 h.</p>')
   +'<a class="klocek'+(lp&&lp.online?' jasny':'')+'" href="karta-w-ciemno.html?rywal='+encodeURIComponent(id)+'&rn='+encodeURIComponent(p.nickname)+'">'+ik('duel')+' Karta w ciemno · 24 h</a>'
   +(p.dm_open?'<button type="button" class="klocek jasny" id="napisz">'+ik('envelope')+' Napisz</button>':'<p class="uwaga">Ten gracz nie przyjmuje wiadomości, ale wyzwanie możesz wysłać.</p>')+'</div>'
   +'<p class="male-linki"><button type="button" id="zablokuj">Zablokuj</button> · <button type="button" id="zglos">Zgłoś</button></p>';
  else h+='<p class="uwaga">Tak widzą Cię inni gracze. Statystyki odświeżają się, gdy wchodzisz do rankingu.</p>';
  tresc.innerHTML=h;
  tresc.querySelectorAll('.naj-karty .kk').forEach(el=>{try{Karty.holo(el);}catch(e){}});
  try{Karty.podepnijMapy(tresc);}catch(e){}
  if($('napisz'))$('napisz').onclick=()=>pokazWatek(id,p.nickname);
  tresc.querySelectorAll('[data-walka]').forEach(b=>b.onclick=async()=>{
   if(!Online.dolaczony()){$('walka-info').textContent='Najpierw zapisz swój pseudonim w rankingu (wizytówka nad rankingiem).';return;}
   tresc.querySelectorAll('[data-walka]').forEach(x=>x.disabled=true);$('walka-info').textContent='Wysyłam zaproszenie…';
   try{const m=await Online.walka.zapros(id,b.dataset.walka,'w1');location.href='wyzwanie.html?tryb=walka&mecz='+encodeURIComponent(m);}
   catch(e){$('walka-info').textContent=e.message;tresc.querySelectorAll('[data-walka]').forEach(x=>x.disabled=false);}
  });
  if($('zablokuj'))$('zablokuj').onclick=()=>blokuj(id,p.nickname,false);
  if($('zglos'))$('zglos').onclick=()=>blokuj(id,p.nickname,true);
 }
 async function blokuj(id,nick,zglos){
  if(!Online.dolaczony()){alert('Najpierw zapisz swój pseudonim w rankingu.');return;}
  if(!confirm(zglos?'Zgłosić '+nick+' i zablokować? Nie będzie mógł do Ciebie pisać.':'Zablokować '+nick+'? Nie będzie mógł do Ciebie pisać ani wysyłać wyzwań.'))return;
  try{await Online.zablokuj(id,zglos);zamknij();status.textContent=nick+(zglos?' zgłoszony i zablokowany.':' zablokowany.');}catch(e){alert(e.message);}
 }
 function kiedy(t){
  if(!t)return 'dawno';const m=Math.round((Date.now()-new Date(t))/60000);
  if(m<2)return 'przed chwilą';if(m<60)return m+' min temu';const h=Math.round(m/60);if(h<24)return h+' h temu';const d=Math.round(h/24);return d===1?'wczoraj':d+' dni temu';
 }

 /* ---------- skrzynka i rozmowy ---------- */
 function niedolaczony(){return '<div class="dolacz-info"><p>Żeby pisać i wysyłać wyzwania, zapisz najpierw swój pseudonim w rankingu (wizytówka nad rankingiem).</p><button type="button" class="klocek" id="do-formularza">Przejdź do formularza</button></div>';}
 function podepnijDolacz(){const b=$('do-formularza');if(b)b.onclick=()=>{zamknij();pokazFormularz(true);$('publish').scrollIntoView({behavior:'smooth',block:'center'});};}
 async function pokazSkrzynke(){
  otworzArkusz('<div class="ark-glowa"><h2 id="ark-tytul">Wiadomości</h2></div><p class="uwaga">Wczytywanie…</p>');
  if(!Online.dolaczony()){tresc.innerHTML='<div class="ark-glowa"><h2 id="ark-tytul">Wiadomości</h2></div>'+niedolaczony();podepnijDolacz();return;}
  let l;try{l=await Online.skrzynka();}catch(e){tresc.querySelector('.uwaga').textContent=e.message;return;}
  const rozm={};
  for(const m of l){const r=rozm[m.other_id]||(rozm[m.other_id]={id:m.other_id,nick:m.other_nick,ost:m,nowe:0,wyzw:0});if(!m.mine&&!m.read_at){r.nowe++;if(m.kind==='challenge')r.wyzw++;}}
  const lista=Object.values(rozm).sort((a,b)=>new Date(b.ost.created_at)-new Date(a.ost.created_at));
  tresc.innerHTML='<div class="ark-glowa"><h2 id="ark-tytul">Wiadomości</h2></div>'
   +(lista.length?'<ul class="rozmowy">'+lista.map(r=>'<li><button type="button" data-id="'+esc(r.id)+'" data-nick="'+esc(r.nick)+'">'+awatar(r.id,r.nick)+'<span class="r-tekst"><b>'+esc(r.nick)+'</b><small>'+(r.ost.mine?'Ty: ':'')+(r.ost.payload&&r.ost.payload.podboj?'🏴 ':r.ost.kind==='challenge'?'⚔️ '+esc(r.ost.body):r.ost.kind==='result'?'🏁 '+esc(r.ost.body):esc(r.ost.body))+'</small></span><span class="r-czas">'+kiedy(r.ost.created_at)+(r.nowe?'<em>'+r.nowe+'</em>':'')+'</span></button></li>').join('')+'</ul>'
    :'<p class="uwaga">Na razie pusto. Stuknij gracza w rankingu, żeby do niego napisać albo wyzwać go na pojedynek.</p>');
  obserwujAvatary(tresc);tresc.querySelectorAll('.rozmowy button').forEach(b=>b.onclick=()=>pokazWatek(b.dataset.id,b.dataset.nick));
 }
 const SZYBKIE=['Cześć! 👋','Dobra gra!','Gratulacje! 🏆','Rewanż? ⚔️','Ile masz legendarnych?','Dzięki!'];
 async function pokazWatek(id,nick){
  watek=id;
  otworzArkusz('<div class="ark-glowa"><button type="button" class="wstecz" aria-label="Wróć do wiadomości">‹</button>'+awatar(id,nick)+'<div><h2 id="ark-tytul">'+esc(nick)+'</h2><small><button type="button" class="link" id="w-profil">profil</button> · <a class="link" href="karta-w-ciemno.html?rywal='+encodeURIComponent(id)+'&rn='+encodeURIComponent(nick)+'">wyzwij</a></small></div></div>'
   +'<div class="watek" id="watek"><p class="uwaga">Wczytywanie…</p></div>'
   +(Online.dolaczony()?'<div class="szybkie">'+SZYBKIE.map(t=>'<button type="button">'+esc(t)+'</button>').join('')+'</div><form class="pisz" id="pisz"><input id="pisz-tekst" maxlength="200" placeholder="Napisz wiadomość…" autocomplete="off" aria-label="Treść wiadomości"><button class="klocek" aria-label="Wyślij">➤</button></form>':niedolaczony()));
  podepnijDolacz();
  tresc.querySelector('.wstecz').onclick=pokazSkrzynke;
  $('w-profil').onclick=()=>pokazProfil(id,nick);
  const wyslij=async t=>{
   t=String(t||'').trim();if(!t)return;
   try{await Online.wyslij(id,t);$('pisz-tekst').value='';await rysujWatek(id);}
   catch(e){pokazBlad(e.message);}
  };
  if($('pisz')){$('pisz').onsubmit=e=>{e.preventDefault();wyslij($('pisz-tekst').value);};
   tresc.querySelectorAll('.szybkie button').forEach(b=>b.onclick=()=>wyslij(b.textContent));}
  await rysujWatek(id);
  clearInterval(odswiezanie);odswiezanie=setInterval(()=>{if(watek===id&&!document.hidden)rysujWatek(id);},15000);
 }
 function pokazBlad(t){const w=$('watek');if(!w)return;const p=document.createElement('p');p.className='blad';p.textContent=t;w.append(p);w.scrollTop=w.scrollHeight;setTimeout(()=>p.remove(),5000);}
 async function rysujWatek(id){
  const w=$('watek');if(!w)return;
  if(!Online.dolaczony()){w.innerHTML='';return;}
  let l;try{l=(await Online.skrzynka()).filter(m=>m.other_id===id).reverse();}catch(e){w.innerHTML='<p class="uwaga">'+esc(e.message)+'</p>';return;}
  if(watek!==id)return;
  w.innerHTML=l.length?l.map(dymek).join(''):'<p class="uwaga">Zacznij rozmowę albo wyślij wyzwanie.</p>';
  w.scrollTop=w.scrollHeight;
  if(l.some(m=>!m.mine&&!m.read_at))Online.przeczytane(id).then(licznikNieprzeczytanych).catch(()=>{});
 }
 function dymek(m){
  const kl='dymek '+(m.mine?'moj':'jego')+(m.kind!=='msg'?' specjalny':'');
  const czas='<time>'+kiedy(m.created_at)+'</time>';
  const d=m.payload||{};
  // Podbój Polski: powiadomienia gry wysyłane w imieniu gracza, który wykonał ruch
  if(d.podboj&&typeof d.podboj==='object'){
   const k=String(d.podboj.k||'').replace(/[^0-9]/g,'').slice(0,4),wyzw=m.kind==='challenge'&&!m.mine;
   return '<div class="'+kl+'"><b>'+ik('flag')+' Podbój Polski</b>'+(m.mine?'<small>Powiadomienie dla gracza '+esc(m.other_nick)+':</small>':'')+'<span>'+esc(m.body)+'</span>'
    +'<a class="klocek'+(wyzw?'':' jasny')+'" href="podboj.html'+(k?'?k='+k:'')+'">'+(wyzw?ik('shield')+' Broń twierdzy':'Mapa Podboju')+'</a>'+czas+'</div>';
  }
  if(m.kind==='challenge'){
   const zostalo=(+d.t||0)+86400000-Date.now(),wazne=zostalo>0&&typeof d.w==='string';
   const ile=wazne?Math.floor(zostalo/3600000)+' h '+Math.floor(zostalo%3600000/60000)+' min':'';
   return '<div class="'+kl+'"><b>'+ik('swords')+' Wyzwanie: Karta w ciemno</b><span>'+esc(m.body)+'</span>'
    +(m.mine?'<small>'+(wazne?'Czeka na odpowiedź, zostało '+ile:'Wyzwanie wygasło')+'</small>'
     :wazne?'<a class="klocek" href="karta-w-ciemno.html?w='+encodeURIComponent(d.w)+'&od='+encodeURIComponent(m.other_id)+'&on='+encodeURIComponent(m.other_nick)+'">Przyjmij wyzwanie</a><small>Zostało '+ile+'</small>':'<small>Wyzwanie wygasło</small>')+czas+'</div>';
  }
  if(m.kind==='result'){
   return '<div class="'+kl+'"><b>'+ik('finish')+' Wynik pojedynku</b><span>'+esc(m.body)+'</span>'+(typeof d.wynik==='string'&&!m.mine?'<a class="klocek jasny" href="karta-w-ciemno.html?wynik='+encodeURIComponent(d.wynik)+'">Zobacz przebieg</a>':'')+czas+'</div>';
  }
  return '<div class="'+kl+'"><span>'+esc(m.body)+'</span>'+czas+'</div>';
 }
 $('skrzynka').onclick=pokazSkrzynke;

 async function licznikNieprzeczytanych(){
  const n=await Online.nieprzeczytane(),b=$('nieprz');
  b.hidden=!n;b.textContent=n>9?'9+':n;
  try{sessionStorage.setItem('wiad-nieprz',JSON.stringify({n,t:Date.now()}));}catch(e){}
  if(window.ZPNaglowek&&ZPNaglowek.odznaka)ZPNaglowek.odznaka(n);
 }

 /* ---------- start ---------- */
 (async()=>{
  $('local-points').textContent=liczba(Online.points());
  try{await Karty.zaladuj();Karty.migracja();Karty.styl();$('local-cards').textContent=liczba(Karty.zdobyte().mam.size);}catch(e){status.textContent=e.message;}
  const s=await Online.session();$('sign-in').hidden=!!s;
  try{const pr=JSON.parse(localStorage.getItem('profil-v1')||'{}');if(pr.nick&&!$('nick').value)$('nick').value=pr.nick;}catch(e){}
  const p=Online.profilLokalny();if(p.nick)$('nick').value=p.nick;
  $('visible').checked=p.visible!==false;$('private').checked=p.visible===false;$('dm').checked=p.dm!==false;
  // Domyślna propozycja wyłącznie przy tworzeniu pierwszego profilu; zapis świadomie
  // potwierdza ją w formularzu. Nigdy nie zmieniamy dotychczasowej zgody ani jej właściciela.
  $('avatar').checked=Online.avatarAllowed()||(!p.nick&&!p.avatarOwner&&!Online.ja());
  odswiezWizytowke();prywatnosc();
  $('skrzynka').hidden=!Online.enabled();
  // gracz już w rankingu: po cichu odśwież wynik i statystyki profilu
  if(Online.enabled()&&Online.dolaczony()){try{await Online.odswiezProfil();}catch(e){}}
  await load();
  if(Online.enabled()&&Online.dolaczony()&&await RankingNick.konflikt().catch(()=>false)){
   pokazFormularz(true,false);
   $('publish-status').textContent='Twój dotychczasowy pseudonim jest współdzielony. Wybierz nowy, unikalny pseudonim. Twój postęp zostanie zachowany.';
  }
  licznikNieprzeczytanych();
  // wejście z linku: ranking.html?gracz=<id>&n=<pseudonim> albo ?wiadomosci
  const q=new URLSearchParams(location.search);
  if(q.has('tydzien')){mode='week';load();}
  if(q.has('avatar')){pokazFormularz(true,false);const a=$('avatar');$('publish').scrollIntoView({block:'center'});if(!$('visible').checked)$('visible').focus({preventScroll:true});else a.focus({preventScroll:true});}
  if(q.has('wiadomosci'))pokazSkrzynke();
  else if(q.get('gracz'))pokazProfil(q.get('gracz'),q.get('n')||'Gracz');
 })();
})();
