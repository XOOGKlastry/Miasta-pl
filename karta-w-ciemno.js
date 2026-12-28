(()=>{'use strict';
 const $=id=>document.getElementById(id),Z=window.CiemnoZasady,escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let data,game,net={},hintMode=false;
 const status=s=>$('status').textContent=s,randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
 function options(){return {rodzaj:'trening',region:$('region').value,equal:document.querySelector('[name=deck]:checked').value==='equal',records:$('record-bonus').checked,level:$('level').value,mode:$('mode').value};}
 function ownDeck(o,seed){return Z.deck(data.g,Karty.zdobyte().mam,o.region,o.equal,Z.seeded(seed),g=>Karty.ulepszenie(g).bonus);}
 const manifest=deck=>deck.map(c=>({k:c.k,bonus:c.bonus,borrowed:c.borrowed}));
 function validateDeck(input,o,seed){if(o.equal)return ownDeck(o,seed);if(!Array.isArray(input)||input.length<Z.TALIA||input.length>data.g.length)throw Error('Nieprawidłowa talia rywala');const seen=new Set();return input.map(c=>{const g=data.PO_K[c.k];if(!g||g.ovr==null||!Karty.komplet(g)||seen.has(c.k)||!Number.isInteger(c.bonus)||c.bonus<0||c.bonus>5)throw Error('Nieprawidłowa karta rywala');seen.add(c.k);return {...g,bonus:c.borrowed?0:c.bonus,borrowed:!!c.borrowed};});}
 function start(o,seed,decks){const rng=Z.seeded(seed);o.records=o.records&&!o.equal;const wspolne=new Set();decks=[decks[0],decks[0]];game={o,seed,decks,round:0,metrics:(m=>{while(m.length&&m.length<Z.RUNDY)m.push(m[m.length%Math.max(1,m.length)]);return m.slice(0,Z.RUNDY);})(Z.shuffle(Z.WSPOLNE.filter(k=>decks[0].filter(c=>c.oc[k]!=null).length>=Z.TALIA),rng)),used:[wspolne,wspolne],totals:[0,0],turn:0,picks:[null,null],hinted:[new Set(),new Set()],over:false};if(o.mode==='wyzwanie'){game.rola=o.cudze?'odbiorca':'nadawca';game.moje=[];game.cudze=o.cudze||null;game.rundy=[];}$('setup').hidden=true;$('wyzwanie-info').hidden=true;$('match').hidden=false;status('');beginRound();}
 function beginRound(){game.picks=[null,null];game.hinted=[new Set(),new Set()];game.turn=0;net={};hintMode=false;const k=game.metrics[game.round];const lista=Z.rozdaj(game.decks[0],game.used[0],k,Z.seeded(game.seed+game.round*101),game.o.records);lista.forEach(c=>game.used[0].add(c.k));game.candidates=[lista,lista];$('round').textContent='Runda '+(game.round+1)+' / '+Z.RUNDY;$('score').textContent=wynikTekst();$('metric').textContent=Karty.nazwaGry(k);$('kierunek').textContent=Karty.kierunek(k);$('kierunek').hidden=false;$('reveal').hidden=true;$('next').hidden=true;$('handoff').hidden=true;$('play-area').hidden=false;if(game.o.mode==='local')handoff(0);else render();}
 function handoff(player){$('play-area').hidden=true;$('choices').replaceChildren();$('handoff').hidden=false;$('handoff-text').textContent='Gracz '+(player+1)+' — wybierz kartę, nie pokazując jej rywalowi.';$('ready').onclick=()=>{game.turn=player;$('handoff').hidden=true;$('play-area').hidden=false;render();};}
 function render(){const t=game.turn,k=game.metrics[game.round];$('turn').textContent=game.o.mode==='ai'?'Wybierz najlepszą kartę':'Gracz '+(t+1)+' wybiera';$('hint').disabled=(+localStorage.getItem('jokery')||0)<1;$('hint-info').textContent=hintMode?'Stuknij kartę, której wskaźnik chcesz odsłonić.':'Stuknij kartę, żeby zobaczyć jej wskaźniki i ją wybrać.';$('hint').innerHTML='<span class="ik">½</span> 50/50 · odsłoń kartę <b>× '+Math.max(0,+localStorage.getItem('jokery')||0)+'</b>';
  // kafelki: od razu widać całą rękę; pełną kartę z wskaźnikami pokazuje dopiero stuknięcie
  const TYP={'gmina miejska':'miasto','gmina wiejska':'wieś','gmina miejsko-wiejska':'miasto i gmina'};
  // karty leżą na stole: widać nazwę, OVR i typ; stuknięcie odwraca kartę i pokazuje jej wskaźniki
  const obrot=[-3,2,-1.5,3,-2.5,1.5,-1,2.5,-2,1];
  $('choices').innerHTML=game.candidates[t].map((c,n)=>{const odsl=game.hinted[t].has(c.k);
    return '<button type="button" class="stol-karta r-'+c.rz+(c.borrowed?' borrowed':'')+(odsl?' revealed':'')+'" style="--obr:'+obrot[n%obrot.length]+'deg" data-podglad="'+c.k+'">'
     +(Karty.herbSrc&&Karty.herbSrc(c)?'<img class="sk-herb" alt="" loading="lazy" onerror="this.remove()" src="'+Karty.herbSrc(c)+'">':'')
     +'<span class="sk-gora"><span class="sk-ovr">'+Z.ovr(c)+'</span><span class="sk-typ">'+(+c.k.slice(2,4)>=61?'MNP':c.typ==='gmina wiejska'?'WIEŚ':c.typ==='gmina miejska'?'MIASTO':'M-W')+'</span></span>'
     +'<b class="sk-nazwa" style="font-size:'+(Math.max(...c.n.split(/[ -]/).map(x=>x.length))>11?11:Math.max(...c.n.split(/[ -]/).map(x=>x.length))>8?13:15)+'px">'+escape(c.n).replace(/-/g,'-<wbr>')+'</b>'
     +'<small class="sk-woj">'+(+c.k.slice(2,4)>=61?'':escape(String(c.powiat||'').replace(/^powiat /,'pow. '))+'<br>')+'woj. '+escape(c.woj)+(c.bonus?' · +'+c.bonus:'')+(c.borrowed?' · pożyczona':'')+'</small>'
     +(odsl?'<span class="sk-wart">'+Z.value(c,k,game.o.records)+'</span>':'')+'</button>';}).join('');
  $('choices').querySelectorAll('[data-podglad]').forEach(b=>b.onclick=()=>{b.classList.add('odkrywa');setTimeout(()=>{b.classList.remove('odkrywa');podgladKarty(b.dataset.podglad);},260);});
 }
 function podgladKarty(id){
  const t=game.turn,k=game.metrics[game.round],c=game.candidates[t].find(x=>x.k===id);if(!c)return;
  const odsl=game.hinted[t].has(c.k);
  const d=document.createElement('div');d.className='kwc-podglad';
  d.innerHTML='<div class="kwc-karta">'+Karty.karta(c,{tryb:'pelna',ukryj:k,rowna:true,bezSzczegolow:true})+'</div>'
   +(odsl?'<p class="kwc-odsl">'+escape(Karty.nazwaGry(k))+': '+Z.value(c,k,game.o.records)+' pkt · '+Karty.wartosc(c,k)+'</p>':'')
   +'<div class="kwc-przyciski"><button type="button" class="kwc-wroc">‹ Wróć</button>'
   +(hintMode&&!odsl?'<button type="button" class="kwc-odslon">Odsłoń za 1 podpowiedź</button>':'<button type="button" class="kwc-wybierz">Wybieram tę kartę</button>')+'</div>';
  document.body.appendChild(d);
  const el=d.querySelector('.kk');el.querySelector('.kk-ovr').textContent=Z.ovr(c);
  el.querySelectorAll('.kk-st span').forEach(row=>{const stat=Karty.STATY.find(x=>x.k===row.dataset.k);if(stat&&stat.k!==k)row.querySelector('b').textContent=Z.value(c,stat.k,game.o.records)??'—';});
  Karty.podepnijMapy(d);
  const zamknij=()=>d.remove();
  d.onclick=e=>{if(e.target===d||e.target.closest('.kwc-wroc'))zamknij();};
  const w=d.querySelector('.kwc-wybierz');if(w)w.onclick=()=>{zamknij();choose(c.k);};
  const o=d.querySelector('.kwc-odslon');if(o)o.onclick=()=>{zamknij();choose(c.k);};
 }
 function choose(id){const t=game.turn;if(game.over||game.picks[t])return;const c=game.candidates[t].find(x=>x.k===id);if(!c)return;if(hintMode){if(game.hinted[t].has(id)){status('Ta karta jest już odsłonięta.');return;}const n=+localStorage.getItem('jokery')||0;if(n<1)return;localStorage.setItem('jokery',String(n-1));localStorage.setItem('seria-globalna','0');game.hinted[t].add(id);hintMode=false;render();return;}
  game.picks[t]=c;$('choices').querySelectorAll('button').forEach(b=>b.disabled=true);
  if(game.o.mode==='local'&&t===0){handoff(1);return;}
  if(game.o.mode==='wyzwanie'){if(game.rola==='nadawca'){game.moje.push(c.k);pokazWyborNadawcy(c);return;}const cudza=game.candidates[1].find(x=>x.k===game.cudze.p[game.round]);if(!cudza){fail(Error('Wyzwanie nie pasuje do tej wersji kart'));return;}game.picks[1]=cudza;}
  if(game.o.mode==='ai'){pokazOcene(c);return;}showResult();
 }
 // gra sama: bez wirtualnego rywala, tylko ocena wyboru i zwykłe punkty (10 pkt = żeton)
 const PKT_MIEJSCE=[10,6,4];
 function wynikTekst(){return game.o.mode==='ai'?game.totals[0]+' pkt':game.totals.join(' : ');}
 function pokazOcene(c){
  const k=game.metrics[game.round],z=[...game.candidates[0]].sort((a,b)=>Z.compare(b,a,k,game.o.records));
  const miejsce=z.findIndex(x=>x.k===c.k)+1,naj=z[0];
  const pkt=PKT_MIEJSCE[miejsce-1]||(miejsce<=z.length/2?2:0);
  game.totals[0]+=pkt;game.trafione=(game.trafione||0)+(miejsce===1?1:0);
  $('play-area').hidden=true;$('choices').replaceChildren();$('reveal').hidden=false;$('score').textContent=wynikTekst();$('turn').textContent='Karty odkryte';
  const ocena=miejsce===1?'Najlepszy wybór!':miejsce<=3?'Blisko! To '+miejsce+'. karta na stole':'Źle wybrałeś';
  $('reveal').innerHTML='<h2>'+ocena+'</h2><div class="round-result"><div>Twoja karta<strong>'+escape(c.n)+'</strong><b>'+miejsce+'. z '+z.length+'</b><small>'+Karty.wartosc(c,k)+'</small><p>+'+pkt+' pkt</p></div>'
   +(miejsce>1?'<div>Najlepsza była<strong>'+escape(naj.n)+'</strong><b>'+Z.value(naj,k,game.o.records)+' pkt</b><small>'+Karty.wartosc(naj,k)+'</small><p>OVR '+Z.ovr(naj)+'</p></div>':'')+'</div>'+rankingHTML(0);
  $('next').hidden=false;$('next').disabled=false;$('next').textContent=game.round===Z.RUNDY-1?'Wynik →':'Następna runda →';
 }
 function monetyZaPunkty(pkt){
  let a=(+localStorage.getItem('monety-pkt')||0)+pkt;const n=Math.floor(a/10);a-=n*10;
  try{localStorage.setItem('monety-pkt',String(a));if(n){localStorage.setItem('karty-zetony',String((+localStorage.getItem('karty-zetony')||0)+n));window.ZPWaluty?.lot("token",n,document.querySelector(".zp-kol"));}}catch(e){}
  return n;
 }
 function rankingHTML(t){const k=game.metrics[game.round],z=[...game.candidates[t]].sort((a,b)=>Z.compare(b,a,k,game.o.records));return '<h3>'+ (game.o.mode==='ai'?'Wszystkie karty od najlepszej':'Ranking wyborów gracza '+(t+1))+'</h3><table><thead><tr><th>Gmina</th><th>Ocena</th><th>Wartość</th></tr></thead><tbody>'+z.map(c=>'<tr class="'+(game.picks[t].k===c.k?'selected':'')+'"><td>'+escape(c.n)+(game.picks[t].k===c.k?' ✓':'')+'</td><td>'+Z.value(c,k,game.o.records)+'</td><td>'+Karty.wartosc(c,k)+'</td></tr>').join('')+'</tbody></table>';}
 function showResult(){if(net.resolved)return;net.resolved=true;const k=game.metrics[game.round],r=Z.resolve(...game.picks,...game.candidates,k,game.o.records);game.picks.forEach((c,i)=>{game.totals[i]+=r.points[i];});zapiszRunde();$('handoff').hidden=true;$('play-area').hidden=true;$('choices').replaceChildren();$('reveal').hidden=false;$('score').textContent=wynikTekst();$('turn').textContent='Karty odkryte';
  $('reveal').innerHTML='<h2>'+(r.same?'Ta sama karta: remis':r.winner==null?'Remis rundy':game.o.mode==='ai'||game.o.mode==='wyzwanie'?(r.winner===0?'Wygrywasz rundę!':'Rundę wygrywa '+(game.o.mode==='ai'?'komputer':escape(game.cudze.n))):'Rundę wygrywa gracz '+(r.winner+1))+'</h2><div class="round-result">'+game.picks.map((c,i)=>'<div>'+(game.o.mode==='wyzwanie'?(i?escape(game.cudze.n):'Ty'):'Gracz '+(i+1))+'<strong>'+escape(c.n)+'</strong><b>'+r.values[i]+' pkt</b><small>OVR '+Z.ovr(c)+' · '+Karty.wartosc(c,k)+'</small><p>'+(r.points[i]?'+1 do meczu':'bez punktu')+(r.best[i]?' · najlepsza karta w talii!':'')+'</p></div>').join('')+'</div>'+rankingHTML(0)+(game.o.mode==='local'?'<details><summary>Zobacz wybory gracza 2</summary>'+rankingHTML(1)+'</details>':'');
  $('next').hidden=false;$('next').disabled=false;$('next').textContent=game.round===Z.RUNDY-1?'Wynik meczu →':'Następna runda →';
 }
 function next(){advance();}
 function advance(){if(game.round===Z.RUNDY-1){finish();return;}game.round++;beginRound();}
 function finish(){game.over=true;$('kierunek').hidden=true;if(game.o.mode==='wyzwanie'){koniecWyzwania();return;}if(game.o.mode==='ai'&&PG){const p=game.totals[0];monetyZaPunkty(p);$('next').hidden=true;PG.koniec({proc:Math.round(100*p/(10*Z.RUNDY)),wynik:p,opis:p+' pkt z '+(10*Z.RUNDY)+' · najlepsza karta '+(game.trafione||0)+' z '+Z.RUNDY+' razy'});return;}if(game.o.mode==='ai'){const p=game.totals[0],n=monetyZaPunkty(p);$('round').textContent='Koniec gry';$('metric').textContent=p+' pkt z '+(10*Z.RUNDY)+' możliwych';$('turn').textContent='Najlepsza karta wybrana '+(game.trafione||0)+' z '+Z.RUNDY+' razy.';$('next').hidden=true;$('reveal').insertAdjacentHTML('beforeend','<div class="nagroda-info"><b>'+(game.trafione>=4?'Świetne oko!':game.trafione>=2?'Nieźle!':'Następnym razem lepiej!')+'</b><span>'+(n?(window.ZPWaluty?.svg("token")||"")+' +'+n+' '+(n===1?'żeton':n<5?'żetony':'żetonów'):(window.ZPWaluty?.svg("token")||"")+' punkty odłożone na żeton: '+(+localStorage.getItem('monety-pkt')||0)+' / 10')+'</span></div><a class="klocek" href="karta-w-ciemno.html">Zagraj jeszcze raz</a><a class="klocek jasny" href="gry.html">Wróć do wyboru gry</a>');return;}const [a,b]=game.totals;$('round').textContent='Koniec meczu';$('kierunek').hidden=true;$('metric').textContent=a===b?'Remis!':game.o.mode==='ai'?(a>b?'Wygrywasz mecz!':'Komputer wygrywa mecz'):'Wygrywa gracz '+(a>b?1:2);$('turn').textContent='Wynik końcowy '+a+' : '+b+'. ';$('next').hidden=true;nagrody(a,b);$('reveal').insertAdjacentHTML('beforeend','<a class="klocek" href="karta-w-ciemno.html">Zagraj jeszcze raz</a><a class="klocek jasny" href="gry.html">Wróć do wyboru gry</a>');}
 // gra rankingowa: żetony na karty (5 za wygraną, 2 za remis, 1 za przegraną), punkty rankingu pojedynków i szansa na paczkę
 /* ---- wyzwanie dla znajomego: najpierw grasz Ty, znajomy ma 24 godziny na odpowiedź ---- */
 const DOBA=24*3600*1000;
 // UTF-8 ⇄ base64url bez globalnych escape/unescape (tu „escape” to funkcja HTML)
 const b64=o=>{let t='';new TextEncoder().encode(JSON.stringify(o)).forEach(x=>t+=String.fromCharCode(x));return btoa(t).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
 const z64=s=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
 function mojNick(){try{const r=JSON.parse(localStorage.getItem('ranking-profile')||'{}'),p=JSON.parse(localStorage.getItem('profil-v1')||'{}');return (r.nick||p.nick||localStorage.getItem('nick')||'Znajomy').slice(0,24);}catch(e){return 'Znajomy';}}
 // wyzwanie wysłane prosto z rankingu: karta-w-ciemno.html?rywal=<public_id>&rn=<pseudonim>
 const Q=new URLSearchParams(location.search),RYWAL=/^[0-9a-f-]{36}$/.test(Q.get('rywal')||'')?{id:Q.get('rywal'),n:(Q.get('rn')||'Rywal').slice(0,24)}:null;
 const online=()=>window.Online&&Online.enabled();
 function pokazWyborNadawcy(c){
  $('play-area').hidden=true;$('choices').replaceChildren();$('reveal').hidden=false;$('turn').textContent='Wybór zapisany';
  $('reveal').innerHTML='<h2>Wybrałeś: '+escape(c.n)+'</h2><p class="nagroda-info">Wynik tej rundy zobaczysz, gdy znajomy odpowie na wyzwanie.</p>';
  $('next').hidden=false;$('next').disabled=false;$('next').textContent=game.round===Z.RUNDY-1?'Zakończ i wyślij wyzwanie →':'Następna runda →';
 }
 async function udostepnij(url,tekst){
  try{if(navigator.share){await navigator.share({title:'Karta w ciemno',text:tekst,url});return;}}catch(e){}
  try{await navigator.clipboard.writeText(url);status('Link skopiowany. Wyślij go znajomemu.');}catch(e){prompt('Skopiuj link:',url);}
 }
 function koniecWyzwania(){
  $('next').hidden=true;$('round').textContent='Koniec meczu';
  if(game.rola==='nadawca'){
   const dane={v:1,e:data.edycja,s:game.seed,o:{region:game.o.region,equal:!!game.o.equal},d:manifest(game.decks[0]),p:game.moje,n:mojNick(),t:Date.now()};
   const kod=b64(dane),url=location.origin+location.pathname+'?w='+kod;
   $('metric').textContent='Wyzwanie gotowe!';$('kierunek').hidden=true;$('turn').textContent='';
   if(RYWAL){
    $('reveal').innerHTML='<h2>Wyzwanie dla '+escape(RYWAL.n)+'</h2><p class="nagroda-info">'+escape(RYWAL.n)+' zagra te same rundy z tymi samymi kartami i ma <b>24 godziny</b> na odpowiedź. Wynik przyjdzie do Ciebie w wiadomościach w rankingu.</p><button class="klocek" id="wyslij">Wyślij wyzwanie do '+escape(RYWAL.n)+'</button><button class="klocek" id="wyslij-link" style="background:var(--krem)">Wyślij linkiem</button><a class="klocek" href="karta-w-ciemno.html" style="background:var(--krem)">Nowa gra</a>';
    $('wyslij-link').onclick=()=>udostepnij(url,mojNick()+' wyzywa Cię na pojedynek w Karcie w ciemno! Masz 24 godziny.');
    $('wyslij').onclick=async()=>{
     const b=$('wyslij');b.disabled=true;
     try{
      if(!online())throw Error('Brak połączenia z rankingiem. Wyślij wyzwanie linkiem.');
      if(!Online.dolaczony())throw Error('Najpierw zapisz swój pseudonim w rankingu, potem wyślij wyzwanie.');
      await Online.wyslij(RYWAL.id,mojNick()+' wyzywa Cię na pojedynek w Karcie w ciemno! Masz 24 godziny.','challenge',{w:kod,t:dane.t});
      b.textContent='Wyzwanie wysłane ✓';status('Wyzwanie wysłane. Odpowiedź zobaczysz w wiadomościach w rankingu.');
      $('reveal').insertAdjacentHTML('beforeend','<a class="klocek" href="ranking.html?wiadomosci" style="background:var(--krem)">Przejdź do wiadomości</a>');
     }catch(e){b.disabled=false;status(e.message);}
    };
    return;
   }
   $('reveal').innerHTML='<h2>Wyślij wyzwanie znajomemu</h2><p class="nagroda-info">Znajomy zagra te same rundy z tymi samymi kartami. Ma <b>24 godziny</b> na odpowiedź. Gdy skończy, odeśle Ci link z wynikiem. Możesz też wyzwać gracza prosto z rankingu.</p><button class="klocek" id="wyslij">Wyślij link</button><a class="klocek" href="ranking.html" style="background:var(--krem)">Wybierz gracza z rankingu</a><a class="klocek" href="karta-w-ciemno.html" style="background:var(--krem)">Nowa gra</a>';
   $('wyslij').onclick=()=>udostepnij(url,mojNick()+' wyzywa Cię na pojedynek w Karcie w ciemno! Masz 24 godziny.');
   return;
  }
  const [a,b]=game.totals,n=escape(game.cudze.n);
  $('metric').textContent=a===b?'Remis!':a>b?'Wygrywasz z '+n+'!':n+' wygrywa';$('turn').textContent='Wynik końcowy '+a+' : '+b+'.';
  const wynik={v:1,n:game.cudze.n,o:mojNick(),a:b,b:a,r:game.rundy,t:Date.now()};
  const kodW=b64(wynik),url=location.origin+location.pathname+'?wynik='+kodW;
  const opis=mojNick()+' '+a+' : '+b+' '+game.cudze.n+(a>b?' · wygrywa '+mojNick():a<b?' · wygrywa '+game.cudze.n:' · remis');
  if(game.cudze.od&&online()&&Online.dolaczony()){
   // wyzwanie z rankingu: wynik wraca do nadawcy wiadomością, bez kopiowania linków
   $('reveal').insertAdjacentHTML('beforeend','<p class="nagroda-info" id="wynik-info">Wysyłam wynik do '+n+'…</p><a class="klocek" href="ranking.html?wiadomosci">Wiadomości</a><a class="klocek" href="karta-w-ciemno.html?rywal='+encodeURIComponent(game.cudze.od)+'&rn='+encodeURIComponent(game.cudze.n)+'" style="background:var(--krem)">Rewanż: wyzwij '+n+'</a>');
   Online.wyslij(game.cudze.od,opis,'result',{wynik:kodW}).then(()=>{$('wynik-info').textContent='Wynik wysłany do '+game.cudze.n+'.';}).catch(e=>{$('wynik-info').textContent='Nie udało się wysłać wyniku ('+e.message+'). Odeślij go linkiem.';$('reveal').insertAdjacentHTML('beforeend','<button class="klocek" id="odeslij">Odeślij wynik linkiem</button>');$('odeslij').onclick=()=>udostepnij(url,'Odpowiedziałem na Twoje wyzwanie w Karcie w ciemno: '+b+' : '+a+'.');});
   return;
  }
  $('reveal').insertAdjacentHTML('beforeend','<p class="nagroda-info">Odeślij wynik, żeby '+n+' zobaczył, jak poszło.</p><button class="klocek" id="odeslij">Odeślij wynik</button><a class="klocek" href="karta-w-ciemno.html" style="background:var(--krem)">Zagraj własne wyzwanie</a>');
  $('odeslij').onclick=()=>udostepnij(url,'Odpowiedziałem na Twoje wyzwanie w Karcie w ciemno: '+b+' : '+a+'.');
 }
 // zapis przebiegu rund u odbiorcy (do linku z wynikiem)
 function zapiszRunde(){if(game&&game.o.mode==='wyzwanie'&&game.rola==='odbiorca'&&game.picks[0]&&game.picks[1]){const k=game.metrics[game.round];game.rundy[game.round]={m:Karty.nazwaGry(k),a:game.picks[1].n,av:Z.value(game.picks[1],k),b:game.picks[0].n,bv:Z.value(game.picks[0],k)};}}
 // Wynik z linku/wiadomości może pochodzić od dowolnego gracza.
 function cleanSharedResult(w){
  const validScore=n=>Number.isSafeInteger(n)&&n>=0&&n<=5;
  const validRating=n=>n===null||(Number.isSafeInteger(n)&&n>=0&&n<=99);
  const text=(s,max)=>typeof s==='string'&&s.length<=max;
  if(!w||typeof w!=='object'||!text(w.o,80)||!validScore(w.a)||!validScore(w.b)||!Array.isArray(w.r)||w.r.length>5)throw Error('Nieprawidłowy wynik');
  if(w.r.some(r=>!r||!text(r.m,100)||!text(r.a,100)||!text(r.b,100)||!validRating(r.av)||!validRating(r.bv)))throw Error('Nieprawidłowa runda');
  return w;
 }
 function wejscieZLinku(){
  const q=new URLSearchParams(location.search),box=$('wyzwanie-info');
  if(q.get('wynik')){
   try{const w=cleanSharedResult(z64(q.get('wynik')));
    box.innerHTML='<h2>'+escape(w.o)+' odpowiedział na Twoje wyzwanie</h2><p class="wynik-duzy">Ty '+escape(w.a)+' : '+escape(w.b)+' '+escape(w.o)+'</p><p>'+(w.a>w.b?'Wygrywasz!':w.a<w.b?escape(w.o)+' wygrywa.':'Remis!')+'</p><table><thead><tr><th>Wskaźnik</th><th>Ty</th><th>'+escape(w.o)+'</th></tr></thead><tbody>'+(w.r||[]).map(r=>'<tr><td>'+escape(r.m)+'</td><td class="'+(r.av>r.bv?'lepsza':'')+'">'+escape(r.a)+' · '+escape(r.av)+'</td><td class="'+(r.bv>r.av?'lepsza':'')+'">'+escape(r.b)+' · '+escape(r.bv)+'</td></tr>').join('')+'</tbody></table>';
    box.hidden=false;}catch(e){status('Nie udało się odczytać wyniku.');}
   return;
  }
  if(!q.get('w'))return;
  let w;try{w=z64(q.get('w'));}catch(e){status('Nieprawidłowy link wyzwania.');return;}
  const zostalo=w.t+DOBA-Date.now();
  if(zostalo<=0){box.innerHTML='<h2>Wyzwanie wygasło</h2><p>'+escape(w.n)+' czekał 24 godziny. Wyślij mu własne wyzwanie!</p>';box.hidden=false;return;}
  const h=Math.floor(zostalo/3600000),m=Math.floor(zostalo%3600000/60000);
  box.innerHTML='<h2>'+escape(w.n)+' wyzywa Cię na pojedynek!</h2><p>Zagrasz te same 5 rund z tymi samymi kartami. Po każdej rundzie zobaczysz, co wybrał '+escape(w.n)+'.</p><p class="licznik-czasu">Zostało '+h+' h '+m+' min</p>'+(w.e!==data.edycja?'<p class="ostrzezenie">Uwaga: dane kart zmieniły się od wysłania wyzwania, oceny mogą się trochę różnić.</p>':'')+'<button class="klocek" id="przyjmij">Przyjmij wyzwanie</button>';
  box.hidden=false;$('setup').hidden=true;
  $('przyjmij').onclick=()=>{try{const od=/^[0-9a-f-]{36}$/.test(q.get('od')||'')?q.get('od'):null;const o={mode:'wyzwanie',rodzaj:'trening',region:w.o.region,equal:!!w.o.equal,records:false,level:'normal',cudze:{n:w.n,p:w.p,od}};start(o,w.s,[validateDeck(w.d,o,w.s)]);}catch(e){fail(e);}};
 }
 function nagrody(a,b){
  if(game.o.rodzaj!=='ranking'){$('reveal').insertAdjacentHTML('beforeend','<p class="nagroda-info">Trening: bez nagród i bez punktów rankingu.</p>');return;}
  const w=a>b?'wygrana':a<b?'przegrana':'remis',N=Z.NAGRODY[w];
  let r={pkt:0,w:0,r:0,p:0};try{r=Object.assign(r,JSON.parse(localStorage.getItem('ciemno-ranking')||'{}'));}catch(e){}
  r.pkt=Math.max(0,r.pkt+N.pkt);r[w==='wygrana'?'w':w==='remis'?'r':'p']++;
  const paczka=Math.random()<N.paczka,monety=N.monety+(paczka?25:0);
  try{localStorage.setItem('ciemno-ranking',JSON.stringify(r));localStorage.setItem('karty-zetony',String((+localStorage.getItem('karty-zetony')||0)+monety));window.ZPWaluty?.lot("token",monety,document.querySelector(".zp-kol"));}catch(e){}
  $('reveal').insertAdjacentHTML('beforeend','<div class="nagroda-info"><b>Gra rankingowa: '+w+'</b><span>'+(window.ZPWaluty?.svg("token")||"")+' +'+N.monety+' żetonów na karty</span><span>🏆 '+(N.pkt>0?'+':'')+N.pkt+' pkt rankingu (razem '+r.pkt+')</span>'
   +(paczka?'<span class="paczka-drop">🎁 Wylosowana paczka! Otwórz ją w albumie kart.</span>':'')+'<small>Bilans: '+r.w+' wygranych · '+r.r+' remisów · '+r.p+' przegranych</small></div>');
 }
 $('hint').onclick=()=>{hintMode=!hintMode;render();};$('next').onclick=next;
 $('mode').onchange=()=>{const m=$('mode').value;$('level-label').hidden=true;};
 $('start-form').onsubmit=e=>{e.preventDefault();try{const o=options(),seed=randomSeed(),a=ownDeck(o,seed),b=o.equal?a.map(c=>({...c})):o.mode==='local'?ownDeck(o,seed):Z.shuffle(data.g.filter(c=>c.ovr!=null&&Karty.komplet(c)),Z.seeded(seed+1)).slice(0,Math.max(12,a.length)).map(c=>({...c,bonus:0,borrowed:false}));start(o,seed,[a,b]);}catch(e){fail(e);}};
 function fail(e){status(e.message||String(e));}
 // poziom planszy (karta-w-ciemno.html?poziom=N): gra sama, karty tylko z tej krainy
 const PG=window.PoziomGra&&PoziomGra.aktywny?PoziomGra:null;
 Karty.styl();Karty.zaladuj().then(d=>{data=d;Karty.migracja();$('region').innerHTML=[...new Set(d.g.map(g=>g.woj))].sort((a,b)=>a.localeCompare(b,'pl')).map(w=>'<option>'+escape(w)+'</option>').join('');try{const mam=Karty.zdobyte().mam,ile={};d.g.forEach(g=>{if(mam.has(g.k))ile[g.woj]=(ile[g.woj]||0)+1;});const naj=Object.keys(ile).sort((x,y)=>ile[y]-ile[x])[0];if(naj)$('region').value=naj;}catch(e){}$('setup').hidden=false;if(RYWAL){$('mode').value='wyzwanie';const box=$('wyzwanie-info');box.innerHTML='<h2>Wyzwanie dla '+escape(RYWAL.n)+'</h2><p>Najpierw grasz Ty: 5 rund, wybierasz karty. Potem '+escape(RYWAL.n)+' dostanie wyzwanie w wiadomościach i ma 24 godziny na odpowiedź.</p>';box.hidden=false;}$('mode').onchange&&$('mode').onchange();wejscieZLinku();$('start').disabled=false;status('');if(PG){$('setup').hidden=true;$('wyzwanie-info').hidden=true;const h=document.querySelector('header h1');if(h)h.innerHTML=escape(PG.P.nazwa)+'<small>poziom planszy</small>';PG.pasek('5 rund, najlepsza karta na stole: 10 pkt',document.querySelector('main'));try{const o={mode:'ai',rodzaj:'trening',region:PG.P.woj,equal:true,records:false,level:'normal'},seed=randomSeed(),a=ownDeck(o,seed);start(o,seed,[a,a]);}catch(e){fail(e);}}}).catch(fail);
})();
