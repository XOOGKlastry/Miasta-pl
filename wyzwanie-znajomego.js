/* Link między Atlasem i grą oraz prywatne wyzwania bez wyniku rankingowego. */
(function(){
  'use strict';
  const A=window.AtlasWyzwanie,$=id=>document.getElementById(id),params=new URLSearchParams(location.search);
  const ns='http://www.w3.org/2000/svg';let rows=null,queries=null,game=null,powiaty=[];
  let otherScore=null;
  const showError=msg=>{$('wz-status').textContent=msg;$('wz-new').hidden=false;};
  async function init(){
    if(params.getAll('gmina').length>1||params.getAll('zestaw').length>1||params.getAll('wynik').length>1||(params.has('gmina')&&params.has('zestaw'))){showError('Nieprawidłowy link do wyzwania.');return;}
    const fromLink=params.has('zestaw'),id=params.has('gmina')?params.get('gmina'):null;
    if(id!==null&&!A.valid(id)){showError('Nieprawidłowy kod TERYT gminy.');return;}
    rows=fromLink?A.decode(params.get('zestaw')):null;
    if(fromLink&&!rows){showError('Link do zestawu jest uszkodzony.');return;}
    try{
      const data=await Promise.all(['powiaty-lekkie.json?v=1','gminy.topojson?v=17'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error('Brak granic');return r.json();})));const decoded=A.units(...data,window.topojson);powiaty=decoded.powiaty;const gm=decoded.gminy;
      if(!fromLink)rows=A.build(gm,id,id?A.seed('atlas-gmina-v1:'+id):Math.random);
      queries=A.materialize(rows,gm);
      if(!queries){showError('Nie ma wszystkich jednostek z linku w aktualnych granicach PRG. Nie zmieniamy Ci pytań na inne.');return;}
      otherScore=fromLink?A.scoreParam(params.get('wynik')):null;
      $('wz-status').textContent=otherScore!==null?'Znajomy udostępnił swój wynik. Zobaczysz go po ukończeniu.':'Zestaw gotowy · 5 pytań';
      if(id){$('wz-title').textContent='Z Atlasu do gry';$('wz-intro').textContent='Rozpoznaj na mapie gminę z otwartego widoku i cztery gminy z najbliższej okolicy.';}
      else if(fromLink){$('wz-title').textContent='Wyzwanie od znajomego';$('wz-intro').textContent='Masz dokładnie te same gminy i odpowiedzi, w tej samej kolejności.';}
      $('wz-start-button').disabled=false;$('wz-share-start').disabled=false;
    }catch(_){showError('Nie udało się wczytać granic. Sprawdź połączenie i spróbuj ponownie.');}
  }
  function draw(svg,units,id,tolerance){
    const P=A.projection(units.map(u=>u.f),500,10);svg.setAttribute('viewBox','0 0 500 '+P.H.toFixed(1));svg.replaceChildren();
    for(const u of [...units.filter(u=>u.k!==id),...units.filter(u=>u.k===id)]){const p=document.createElementNS(ns,'path');p.setAttribute('d',P.path(u.f.geometry,tolerance));if(u.k===id)p.classList.add('cel');svg.append(p);}
  }
  function progress(){
    $('wz-progress-label').textContent='Pytanie '+(game.index+1)+' z '+A.N;
    const bar=$('wz-progress-segments');bar.replaceChildren();for(let i=0;i<A.N;i++){const x=document.createElement('i'),r=game.results[i];x.className=r?(r.ok?'ok':'no'):i===game.index?'akt':'';bar.append(x);}
  }
  function render(){
    if(game.done){finish();return;}const q=game.current;progress();draw($('wz-map'),q.context,q.id,.3);draw($('wz-locator'),powiaty,q.id.slice(0,4),2);
    const box=$('wz-options');box.replaceChildren();$('wz-feedback').textContent='';$('wz-next').hidden=true;
    for(const u of q.options){const b=document.createElement('button');b.type='button';b.dataset.k=u.k;b.textContent=A.name(u);b.onclick=()=>answer(u.k);box.append(b);}
    $('wz-question-title').focus({preventScroll:true});
  }
  function answer(k){
    const r=game.answer(k);if(!r)return;for(const b of $('wz-options').children){b.disabled=true;if(b.dataset.k===r.q.id){b.classList.add('right');b.textContent='✓ '+b.textContent;}else if(b.dataset.k===k){b.classList.add('wrong');b.textContent='× '+b.textContent;}}
    $('wz-feedback').textContent=(r.ok?'Brawo! ':'Poprawna odpowiedź: ')+A.name(r.q.unit);progress();$('wz-next').textContent=game.index===A.N-1?'Zobacz wynik':'Dalej';$('wz-next').hidden=false;$('wz-next').focus({preventScroll:true});
  }
  function finish(){
    $('wz-play').hidden=true;$('wz-finish').hidden=false;$('wz-score').textContent=game.score+' / '+A.N;
    const other=otherScore,comparison=other===null?'Rzuć wyzwanie znajomemu.':(other===game.score?'Remis!':game.score>other?'Masz więcej trafień.':'Znajomy zadeklarował więcej trafień.');
    $('wz-compare').textContent=comparison+(other===null?'':' Twój wynik: '+game.score+'/5; wynik znajomego z linku: '+other+'/5 (deklarowany, bez weryfikacji serwera).');
    $('wz-results').replaceChildren();for(const r of game.results){const li=document.createElement('li');li.className=r.ok?'ok':'no';li.textContent=(r.ok?'✓ ':'× ')+A.name(r.q.unit);$('wz-results').append(li);}
    $('wz-finish').focus();
  }
  async function share(score){const l=A.link(rows,score);if(!l)return;const url=new URL(l,location.href).href,box=$('wz-copy'),input=$('wz-copy-url');input.value=url;box.hidden=false;input.focus();input.select();$('wz-copy-status').textContent='Możesz ręcznie skopiować zaznaczony link.';
    try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);$('wz-copy-status').textContent='Link skopiowany. Wklej go w rozmowie ze znajomym.';}}catch(_){};}
  $('wz-start-button').onclick=()=>{if(!queries)return;game=A.session(queries);$('wz-start').hidden=true;$('wz-copy').hidden=true;$('wz-play').hidden=false;render();};
  $('wz-next').onclick=()=>{if(game?.next())render();};$('wz-share-start').onclick=()=>share(null);$('wz-share-result').onclick=()=>{if(game?.done)share(game.score);};$('wz-copy-close').onclick=()=>{$('wz-copy').hidden=true;($('wz-start').hidden?$('wz-share-result'):$('wz-share-start')).focus();};
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});init();
})();
