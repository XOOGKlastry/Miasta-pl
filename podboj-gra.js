/* Podbój Polski w silniku pytań (wyzwanie.html?tryb=podboj&proba=…&k=…&seed=…&rodzaj=…).
   Próbę zakłada mapa (podboj.html, conq_start); tu gramy 8 pytań i odsyłamy liczbę dobrych odpowiedzi (conq_wynik).
   Przeładowanie strony w trakcie nie daje drugiej szansy: wysyłamy to, co było już odpowiedziane. */
window.Podboj=(function(){
 const P=new URLSearchParams(location.search);
 const S={id:P.get('proba')||'',k:P.get('k')||'',seed:P.get('seed')||'',rodzaj:P.get('rodzaj')||'atak',cel:+P.get('cel')||0,rywal:(P.get('rywal')||'').slice(0,24),obecny:+P.get('obecny')||0,stolica:P.has('stolica')?Math.max(0,Math.min(2,+P.get('stolica')||0)):null};
 const local=P.get('lokalna')==='1';
 const KLUCZ='podboj-proba-'+S.id;
 let powiat=null,pytania=null,kontratakOdbity=false;
 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 const czytaj=()=>{try{return JSON.parse(localStorage.getItem(KLUCZ)||'null');}catch(e){return null;}};
 const pisz=v=>{try{localStorage.setItem(KLUCZ,JSON.stringify(v));}catch(e){}};
 const mapaUrl=()=>local?('gospodarka.html'+(S.id.startsWith('demo-')?'?demo=1':'')):'podboj.html'+(S.k?'?k='+encodeURIComponent(S.k):'');
 const ekran=html=>lobby('<div class="saga-wynik podboj-ekran">'+html+'</div>');
 const nazwa=()=>powiat?powiat.full:'powiat';

 function opisCelu(){
  const stol=S.stolica===null?'':'<br><b>Stolica: '+S.stolica+'/3 zwycięstw.</b> Do przejęcia potrzeba trzech wygranych prób.';
  if(S.rodzaj==='obrona')return 'Obrona twierdzy przed '+esc(S.rywal||'rywalem')+'. Musisz zdobyć co najmniej <b>'+S.cel+'</b> z 8, żeby ją utrzymać.';
  if(S.rodzaj==='pojedynek')return 'Pojedynek o twierdzę gracza '+esc(S.rywal||'rywala')+'. Twój wynik zobaczy obrońca i będzie miał dobę, żeby go wyrównać.'+stol;
  if(S.obecny&&!S.rywal)return 'Umacniasz swój powiat. Masz '+S.obecny+' z 8; lepszy wynik podniesie obronę.';
  if(S.rywal)return 'Powiat należy do '+esc(S.rywal)+' ('+(S.cel-1)+' z 8). Potrzebujesz co najmniej <b>'+S.cel+'</b> dobrych odpowiedzi.'+stol;
  return 'Wolny powiat. Zdobędziesz go, gdy odpowiesz dobrze na co najmniej <b>5</b> z 8 pytań.';
 }

 async function start(){
  $('tytul').textContent=local?'Królestwa · Wiedzą':'Podbój Polski';document.title=$('tytul').textContent+' · Polski Atlas: The Game';
  let ticket=null;
  if(local){
   ticket=KingdomQuizTicket.read(sessionStorage);
   const back=document.querySelector('header .back');if(back){back.href=mapaUrl();back.setAttribute('aria-label','Wróć do Królestw');back.onclick=()=>KingdomQuizTicket.cancel(sessionStorage,S.id);}
   if(!ticket||ticket.id!==S.id||ticket.county!==S.k||ticket.phase!=='ready'){KingdomQuizTicket.cancel(sessionStorage,S.id);ekran('<h2>Próba zakończona</h2><p>Rozpocznij kolejną z mapy Królestw.</p><a class="big" href="'+mapaUrl()+'">Wróć do Królestw</a>');return;}
  }
  if(!S.id||!S.k||!S.seed){ekran('<h2>Brak próby</h2><p>Wybierz powiat na mapie Podboju.</p><a class="big" href="podboj.html">Mapa Podboju</a>');return;}
  const zap=local?null:czytaj();
  if(zap&&zap.wynik){pokazKoniec(zap.wynik,zap.res||[]);return;}
  if(zap){wyslij(zap.res||[],true);return;}   // przerwana w trakcie
  $('odznaka').textContent=local?(ticket.mode==='rebuild'?'Odbudowa':ticket.mode==='defend'?'Obrona wiedzą':'Królestwa · Atak wiedzą'):S.rodzaj==='obrona'?'🛡️ Obrona twierdzy':S.rodzaj==='pojedynek'?'⚔️ Pojedynek 24 h':'🏴 Podbój';
  $('startTytul').textContent='Ładowanie powiatu…';$('startOpis').innerHTML=(local?'Potrzebujesz co najmniej <b>'+ticket.required+'</b> z 8 dobrych odpowiedzi.':opisCelu())+'<br><small>8 pytań, 20 s na każde. '+(local?'Wyjście w trakcie anuluje próbę bez nagrody.':'Nie przerywaj: wyjście w trakcie liczy się jako koniec próby.')+'</small>';
  $('typyLista').innerHTML='';$('start').classList.remove('hidden');
  $('stanDanych').textContent='Wczytywanie map, herbów i zdjęć…';
  try{
   await laduj();
   // Trwające wcześniej pojedynki 24 h i obrony zachowują poprzedni zestaw.
   // Ziarno serwerowe nie ma oznaczenia edycji.
   if(local||S.rodzaj==='atak'){
    const topo=await fetch('gminy.topojson?v=17').then(r=>r.ok?r.json():null).catch(()=>null);
    D.gminy=PodbojPytania.gminyData(topo,topojson);
   }
  }catch(e){$('stanDanych').textContent='Nie udało się wczytać danych. Odśwież stronę.';return;}
  powiat=D.powAll.find(p=>p.k===S.k);
  pytania=PodbojPytania.zestaw(D,S.k,ZP.seeded('podboj-'+S.seed));
  if(!powiat||pytania.length<PodbojPytania.ILE){$('stanDanych').textContent='Za mało danych o tym powiecie.';return;}
  $('startTytul').textContent=powiat.full;
  const ile={};pytania.forEach(q=>ile[q.t]=(ile[q.t]||0)+1);
  $('typyLista').innerHTML=Object.keys(ile).map(t=>'<div><span>'+TYPY[t][0]+'</span>'+TYPY[t][1]+(ile[t]>1?' ×'+ile[t]:'')+'</div>').join('');
  $('stanDanych').textContent='';$('zaczynam').disabled=false;$('zaczynam').textContent='Do boju!';
 }
 // od pierwszego pytania próba jest „w toku”: przeładowanie kończy ją z dotychczasowym wynikiem
 function rozpocznij(){KONFIG={preset:'',gry:[],kolej:'',czas:20,podp:true,premia:false,wielk:'dsm',obszar:[]};if(local){if(!KingdomQuizTicket.begin(sessionStorage,S.id))return null;}else pisz({res:[]});return pytania;}
 function postep(res){if(local){KingdomQuizTicket.progress(sessionStorage,S.id,res);return;}const z=czytaj()||{};if(!z.wynik)pisz({res:res.map(r=>({t:r.t,pts:r.pts}))});}
 const dobre=res=>res.filter(PodbojPytania.dobra).length;

 async function wyslij(res,przerwana){
  ekran('<h2>'+(przerwana?'Próba przerwana':'Liczę wynik…')+'</h2><p>'+(przerwana?'Wysyłam odpowiedzi sprzed wyjścia: ':'')+dobre(res)+' z 8 dobrych odpowiedzi.</p>');
  let w=null;
  for(let i=0;i<3&&!w;i++){try{w=await Online.podboj.wynik(S.id,dobre(res));}catch(e){if(/próby|Najpierw/.test(e.message)){w={wynik:'blad',tekst:e.message};break;}await new Promise(r=>setTimeout(r,1200));}}
  if(!w){ekran('<h2>Brak połączenia</h2><p>Wynik zapisany na telefonie: '+dobre(res)+' z 8. Spróbuj ponownie.</p><button class="big" id="pdPonow">Wyślij jeszcze raz</button><a class="ghost" href="'+mapaUrl()+'">Mapa Podboju</a>');
   $('pdPonow').onclick=()=>wyslij(res,przerwana);return;}
  pisz({res,wynik:w});
  // skarb tygodnia: paczka kart do albumu (monety dopisał już serwer)
  if(w.skarb&&ZP.modulKart)ZP.modulKart().then(K=>K.nagrodaZa('podboj-skarb:'+w.skarb.tydzien+(w.skarb.k?':'+w.skarb.k:''),w.skarb.paczka)).then(g=>{if(g)ZP.komunikat('Paczka za skarb trafiła do albumu kart!',3600);}).catch(()=>{});
  const kontekst=window.PodbojPionki?.pending(S.id,S.k);
  let sceny=window.PodbojSceny?.fromResult(kontekst,w)||[];
  // Jeśli jest już nowa wersja serwera, faktyczni uczestnicy zdarzeń mają pierwszeństwo
  // przed migawką mapy sprzed gry, np. przy rozstrzygnięciu obrony twierdzy.
  if(!w.powtorka&&kontekst&&Array.isArray(w.events)){
   const events=w.events.filter(e=>e.k===S.k&&e.kind!=='siege'&&e.kind!=='siege_capture'&&[e.attacker,e.defender].includes(kontekst.me));
   const resolved=await Promise.all(events.map(e=>PodbojSceny.fromEvent(e,kontekst.me,async id=>{
    if(id===kontekst.me)return {outfit:PodbojSceny.own(),cosmetics:await window.PodbojSklep?.look(id),color:'#27ae60'};
    const p=await Promise.race([Online.profil(id),new Promise(r=>setTimeout(()=>r(null),1600))]).catch(()=>null);
    return {outfit:PodbojSceny.publicOutfit(p),cosmetics:await window.PodbojSklep?.look(id),color:kontekst.barwa};
   })));
   if(resolved.some(Boolean)){sceny=resolved.filter(Boolean);PodbojSceny.markShown(kontekst.me,events.filter((_,i)=>resolved[i]).map(e=>e.id));}
  }
  kontratakOdbity=!!window.PodbojKontratak?.finished(S.id,S.k,kontekst?.me,w);
  if(!w.powtorka&&window.PodbojPionki)PodbojPionki.confirmCapture(S.id,S.k,w.wynik);
  pokazKoniec(w,res,sceny,true);
 }
 function koniec(res){if(local){
   const t=KingdomQuizTicket.finish(sessionStorage,S.id);
   if(t){location.replace(mapaUrl()+(S.id.startsWith('demo-')?'&':'?')+'wynik-wiedza='+encodeURIComponent(S.id));return;}
   ekran('<h2>Próba zakończona</h2><p>Nie zapisano wyniku tej próby.</p><a class="big" href="'+mapaUrl()+'">Wróć do Królestw</a>');return;
  }if(!czytaj()||!(czytaj()||{}).wynik)wyslij(res,false);else pokazKoniec(czytaj().wynik,res);}

 function pokazKoniec(w,res,sceny=[],swiezy=false){
  schowaj();['segmenty','gora','pytanie','stage','start','lobby'].forEach(id=>$(id).classList.add('hidden'));
  const n=dobre(res),pw=esc(nazwa());
  const sp=w.stolica_postep;
  const T={
   stolica_uszkodzona:['Obrona stolicy przełamana',sp?('Zwycięstwa: '+(+sp.wygrane||0)+' / '+(+sp.wymagane||3)+'. Stolica nadal należy do obrońcy.'):('To jeszcze nie koniec walki o stolicę.'),0],
   zdobyty:['🏴 Powiat zdobyty!',pw+' jest Twój ('+n+' z 8). Inni mogą go przebić lepszym wynikiem, chyba że zrobisz z niego twierdzę (8 z 8).',1],
   przejety:['⚔️ Przejęty!','Odbierasz '+pw+' graczowi '+esc(S.rywal)+' ('+n+' z 8). Dostanie o tym wiadomość.',1],
   umocniony:[n>=8?'🏰 Twierdza!':'🛡️ Umocniony',n>=8?pw+' ma teraz 8 z 8: nikt go już nie przebije zwykłym atakiem.':'Obrona powiatu wynosi teraz '+n+' z 8.',1],
   bez_zmian:['Bez zmian','Masz '+n+' z 8, a obrona powiatu jest już taka sama albo wyższa.',0],
   za_malo:['Tym razem nie','Masz '+n+' z 8, a potrzeba było '+(S.cel||5)+'. Spróbuj jutro albo zaatakuj inny powiat.',-1],
   wyzwanie:['⚔️ Wyzwanie wysłane','Twój wynik: '+n+' z 8. '+esc(S.rywal||'Obrońca')+' ma 24 godziny, żeby zdobyć co najmniej tyle samo. '+(S.stolica===null?'Jeśli nie zagra, twierdza jest Twoja.':'Jeśli wygrasz, dopiszesz jedno z trzech zwycięstw nad stolicą.') ,1],
   obronione:['🏰 Twierdza obroniona!','Masz '+n+' z 8, rywal miał '+(w.rywal_wynik!=null?w.rywal_wynik:S.cel)+'. Powiat zostaje Twój.',1],
   stracony:['Twierdza stracona','Masz '+n+' z 8, rywal miał '+(w.rywal_wynik!=null?w.rywal_wynik:S.cel)+'. Powiat przechodzi do niego, ale możesz go odbić.',-1],
   czas:['Próba wygasła','Od rozpoczęcia minęło ponad 20 minut, więc wynik się nie liczy.',-1],
   juz:['Już rozliczone','Ta próba ma już wynik ('+(w.score!=null?w.score:n)+' z 8).',0],
   anulowany:['Pojedynek anulowany','Pojedynek wygasł, zanim skończyłeś grać.',-1],
   po_czasie:['Po czasie','Ten pojedynek już się rozstrzygnął.',-1],
   blad:['Nie zapisano',esc(w.tekst||'Spróbuj jeszcze raz z mapy.'),-1]
  }[w.wynik]||['Koniec','Wynik: '+n+' z 8.',0];
  const box=$('wynik');
  box.innerHTML='<div class="saga-wynik podboj-ekran"><div class="pd-licznik"><b>'+n+'</b><span>/ 8</span></div>'
   +'<h2>'+T[0]+'</h2><div class="saga-odbl'+(T[2]<0?' nie':'')+'">'+T[1]+'</div>'
   +(sceny.length?'<div id="pcs-result-scene"></div>':'')
   +(swiezy&&kontratakOdbity?window.PodbojKontratak.resultBanner(nazwa()):'')
   +(w.skarb?'<div class="saga-odbl pd-skarb-wyn">💰 <b>Skarb tygodnia!</b> '+w.skarb.miejsce+'. miejsce: +'+w.skarb.monety+' monet i '+({legenda:'legendarna',zloto:'złota',srebro:'srebrna',braz:'brązowa'}[w.skarb.paczka]||'nowa')+' paczka kart.</div>':'')
   +(w.nowy_start?'<div class="saga-odbl pd-skarb-wyn">🐣 <b>'+(w.nowy_start.powrot?'Nowy start!':'Dobry początek!')+'</b> Przez 48 h nikt nie zaatakuje Twoich powiatów (chyba że sam zaatakujesz innego gracza). Zajmij wolne powiaty dookoła.'+(w.nowy_start.monety>0?' Na odbudowę: +'+w.nowy_start.monety+' monet.':'')+'</div>':'')
   +(w.stolica_woj?'<div class="saga-odbl pd-skarb-wyn">🏙️ <b>Stolica województwa!</b> Za pierwsze dojście +'+w.stolica_woj.monety+' monet, a dopóki ją trzymasz: +'+w.stolica_woj.szanse+' atak i +'+w.stolica_woj.dzienne+' monet każdego dnia.</div>':'')
   +(sp&&+sp.wygrane===3?'<div class="saga-odbl"><b>3/3 zwycięstw nad stolicą</b></div>':'')
   +(w.lup>0?'<div class="saga-odbl pd-skarb-wyn">🏛️ <b>Zdobyłeś stolicę rywala!</b> Łup: +'+w.lup+' monet.</div>':'')
   +(w.zadania_monety>0?'<div class="saga-odbl">📜 Zadania dnia: +'+w.zadania_monety+' monet</div>':'')
   +(w.monety!=null?'<p class="pd-skarbiec-wyn">'+(window.ZPWaluty?.svg("coin")||"")+' W skarbcu Podboju: <b>'+w.monety+'</b> monet</p>':'')
   +'<div class="btnrow"><a class="big" href="'+mapaUrl()+'">Mapa Podboju</a></div><div class="rows"></div></div>';
  const rows=box.querySelector('.rows');
  res.forEach((r,i)=>{const q=(pytania||[])[i];const d=document.createElement('div');d.className='r';
   d.innerHTML='<span class="nm"><b></b><small></small></span><span class="pt"></span>';
   d.querySelector('b').textContent=!q?TYPY[r.t][1]:q.t==='k'?q.p.full:q.t==='t'?q.p.kod+': '+q.p.nazwa:q.t==='s'||q.t==='w'?(q.a.label||q.a.n)+' i '+(q.b.label||q.b.n):q.t==='p'?q.c.n+': '+q.pw.label:q.t==='r'?q.c.n+': '+q.c.rzeka:q.t==='gm'?q.area.full+': '+q.targets.map(k=>q.features.find(f=>f.k===k).name).join(', '):q.c.n;
   d.querySelector('small').textContent=TYPY[r.t][1];const ok=PodbojPytania.dobra(r),pt=d.querySelector('.pt');pt.textContent=ok?'✓':'✗';pt.className='pt '+(ok?'ok':'no');rows.appendChild(d);});
  box.classList.remove('hidden');box.scrollTop=0;
  // Nagłówek jest widoczny także na niskim telefonie, gdy długa scenka
  // i lista odpowiedzi nie mieszczą się na pierwszym ekranie.
  const back=document.querySelector('header .back');
  if(back){back.href=mapaUrl();back.setAttribute('aria-label','Wróć do mapy Podboju');}
  if(sceny.length)window.PodbojSceny?.playSequence(box.querySelector('#pcs-result-scene'),sceny.map(x=>({...x,label:nazwa()})));
  // Nie powtarzaj po przeładowaniu, tylko odpowiedź serwera z tej próby.
  if(swiezy&&!w.powtorka&&w.wynik!=='juz'&&window.ZPWaluty){
   const przychody=[w.skarb?.monety,w.nowy_start?.monety,w.stolica_woj?.monety,w.lup,w.zadania_monety].reduce((a,v)=>a+Math.max(0,+v||0),0);
   if(przychody)ZPWaluty.lot("coin",przychody,box.querySelector(".pd-skarbiec-wyn"),box.querySelector(".pd-skarb-wyn"));
  }
  if(swiezy&&!w.powtorka&&(T[2]>0||w.skarb))setTimeout(ZP.fanfary,500);
 }
 return {start,rozpocznij,postep,koniec,local,get powiat(){return powiat;}};
})();
