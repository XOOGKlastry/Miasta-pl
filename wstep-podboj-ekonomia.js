/* Polski Atlas: The Game – odrębne sceny objaśniające Podbój we wprowadzeniu.
   Tylko ilustracja zasad z migracji 20261016, 20261017 i 20261023, a nie stan
   konta. Granice przekazuje wstep.js (DEMO_MAP.list, źródło PRG). */
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.WstepPodbojEconomy=api;
})(typeof window!=="undefined"?window:undefined,function(){
  "use strict";
  // Domyślne wartości z rzeczywistych reguł gry; serwer może je później zmienić.
  const R={free:10,limit:50,attack:500,attackStep:100,shield:300,shieldHours:24,shieldMax:2,shieldCooldown:3,rate:5,weekendRate:13,capitalAfter:10,capitalMove:500,capitalMultiplier:2,safeMultiplier:3,safeAttack:1,wojDaily:100,wojDailyWeekend:500,wojAttack:1,wojFirst:300};
  const OWNED=["1609","1604","1608","1606","1601","1605"];
  // Pełna lista rzeczywistych sąsiadów 1609 (PRG), sprawdzana testem na bieżących danych.
  const NEIGHBORS=["1601","1604","1605","1606","1607","1608","1610","1611","1661"];
  const CAPITAL_OWNED=["1609",...NEIGHBORS];
  const keys=["tarcza","atak","dochod","stolica-woj","stolica"];
  const meta={
    tarcza:{key:"tarcza",nav:"Tarcza",game:"Chroń powiat",desc:"Tarcza kosztuje domyślnie 300 monet i chroni przez 24 h przed atakiem oraz pojedynkiem. Nie zatrzymuje oblężenia.",ms:5600},
    atak:{key:"atak",nav:"Dodatkowy atak",game:"Skończyły się ataki",desc:"10 podstawowych ataków dziennie nie kosztuje monet. Gdy zabraknie prób, dokupujesz kolejne (od 500; każda następna tego dnia o 100 droższa).",ms:5600},
    dochod:{key:"dochod",nav:"Dochód",game:"Powiaty zarabiają",desc:"Przykład kolejnych pełnych godzin ze wzrostem terytorium: 420 → 430 (+10 za 2 powiaty) → 450 (+20 za 4) → 480 (+30 za 6) → 510 (+30 za 6). Pokazujemy tylko dochód godzinowy, bez innych wpływów i wydatków; domyślnie 5 za zwykły powiat w dzień powszedni (13 w weekend).",ms:6600},
    "stolica-woj":{key:"stolica-woj",nav:"Stolica województwa",game:"Zdobądź stolicę województwa",desc:"Opole, jako stolica województwa, daje domyślnie +1 atak dziennie oraz +100 monet codziennie (+500 w weekend). Pierwsze zdobycie: jednorazowe 300 monet.",ms:5600},
    stolica:{key:"stolica",nav:"Stolica",game:"Przenieś stolicę",desc:"Pierwszą stolicę wybierasz za darmo po zdobyciu 10 powiatów. Przeniesienie kosztuje domyślnie 500. Bezpieczna stolica, otoczona własnymi powiatami, daje potrójny dochód i +1 atak dziennie.",ms:5800}
  };
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const n=v=>Number.isFinite(+v)?+v:0;
  const county=(list,k)=>list?.items?.find(x=>x.k===k);
  const coin=()=>'<svg class="wpe-coin" viewBox="0 0 32 32" aria-hidden="true"><use href="waluty.svg?v=1#coin"/></svg>';
  const bal=v=>'<span class="wpe-balance">'+coin()+'<b>'+v+'</b></span>';
  const ball=(country,size=49)=>'<use href="podboj-pionki.svg?v=1#ball-'+esc(country)+'" x="'+(-size/2)+'" y="'+(-size/2)+'" width="'+size+'" height="'+size+'"/>';
  const shield=()=>'<svg class="wpe-shield-icon" width="36" height="44" viewBox="0 0 40 48" aria-hidden="true"><path d="M20 3 35 9v14c0 11-7 17-15 22C12 40 5 34 5 23V9Z" fill="#5babc9" stroke="#30434e" stroke-width="3"/><path d="m12 23 6 6 11-13" fill="none" stroke="#fff9e8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const capitalIcon=()=>'<svg class="wpe-capital-icon" width="40" height="40" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 5 15h38ZM8 39h32v5H8Z" fill="#f3c54f" stroke="#684c23" stroke-width="2.5"/><path d="M12 17v22m8-22v22m8-22v22m8-22v22" stroke="#f8e5a1" stroke-width="4"/><path d="M10 17v22m28-22v22" stroke="#684c23" stroke-width="1.5"/></svg>';
  const gAt=(list,k,content)=>{const c=county(list,k)?.c;if(!c||!c.every(Number.isFinite))return "";return '<g transform="translate('+c.map(n).join(' ')+')">'+content+'</g>';};
  const moving=(list,from,to,content,cls)=>{const a=county(list,from)?.c,b=county(list,to)?.c;if(!a||!b||!a.every(Number.isFinite)||!b.every(Number.isFinite))return "";return gAt(list,from,'<g class="'+cls+'" style="--dx:'+(b[0]-a[0])+'px;--dy:'+(b[1]-a[1])+'px">'+content+'</g>');};
  function map(list,groups,overlay=""){
    if(!list||!Array.isArray(list.items)||!Number.isFinite(list.W)||!Number.isFinite(list.H))return '<div class="wpe-no-map">Mapa regionalna niedostępna.</div>';
    return '<div class="wpe-map"><svg viewBox="0 0 '+list.W+' '+list.H+'" aria-hidden="true">'+list.items.map(g=>{
      const cls=groups[g.k]||"neutral";
      return '<path class="wpe-region wpe-'+cls+'" data-county="'+esc(g.k)+'" d="'+esc(g.d)+'"/>';
    }).join("")+overlay+'</svg><div class="wpe-map-caption">Granice PRG · © GUGiK · scenariusz, nie stan gry</div></div>';
  }
  const groups=(owned,rivals=[])=>Object.fromEntries([...owned.map(k=>[k,"owned"]),...rivals.map(k=>[k,"rival"])]);
  function frame(k,inner,caption){
    return '<div class="wpe wpe-'+k+'"><div class="wpe-kicker"><span>PRZYKŁAD ZASAD</span><small>Bez zapisu · wartości domyślne</small></div>'+inner+'<div class="wpe-caption">'+caption+'</div></div>';
  }
  function shieldScene(list){
    const sh=gAt(list,"1609",'<g class="wpe-shield-pop"><svg x="-24" y="-35" width="48" height="58" viewBox="0 0 40 48"><path d="M20 3 35 9v14c0 11-7 17-15 22C12 40 5 34 5 23V9Z" fill="#5babc9" stroke="#30434e" stroke-width="3"/><path d="m12 23 6 6 11-13" fill="none" stroke="#fff9e8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></g>');
    const rival=moving(list,"1611","1609",ball("cz"),"wpe-shield-rival");
    return frame("tarcza",
      '<div class="wpe-wallet"><span>Twój skarbiec</span><span class="wpe-tarcza-debit">'+bal(720)+'<span>− '+R.shield+' →</span>'+bal(720-R.shield)+'</span></div>'+
      map(list,groups(OWNED.slice(0,2),["1611"]),gAt(list,"1609",ball("pl"))+rival+sh)+
      '<div class="wpe-feature wpe-shield-callout">'+shield()+'<div><b>Tarcza aktywna · '+R.shieldHours+' h</b><small>Powiat opolski. Próba rywala zablokowana.</small></div></div>',
      'Maksymalnie '+R.shieldMax+' tarcze naraz, na tym samym powiecie raz na '+R.shieldCooldown+' dni. Oblężenia tarcza nie zatrzymuje.');
  }
  function attackScene(){
    const available=720-R.shield,missing=R.attack-available;
    return frame("atak",
      '<div class="wpe-ataki"><div><b>'+R.free+' / '+R.free+'</b><small>podstawowe próby wykorzystane</small></div><div class="wpe-tries">'+Array.from({length:R.free},(_,i)=>'<i>✓</i>').join("")+'</div></div>'+
      '<div class="wpe-cost"><div><span>Twój skarbiec</span>'+bal(available)+'</div><div><span>Pierwszy dodatkowy atak</span>'+bal(R.attack)+'</div></div>'+
      '<div class="wpe-wallet-meter"><span style="--fill:'+Math.round(available/R.attack*100)+'%"></span></div>'+
      '<div class="wpe-feature wpe-block">🔒 <div><b>Brakuje '+missing+' monet</b><small>Dodatkowa próba niedostępna</small></div></div>'+
      '<div class="wpe-prices"><span>1. <b>'+R.attack+'</b></span><span>2. <b>'+(R.attack+R.attackStep)+'</b></span><span>3. <b>'+(R.attack+2*R.attackStep)+'</b></span></div>',
      'Podstawowe '+R.free+' ataków dziennie są darmowe. Kolejne płatne, cena wraca do '+R.attack+' o północy. Limit razem: '+R.limit+' dziennie.');
  }
  function incomeScene(list){
    const cls=Object.fromEntries(OWNED.map((k,i)=>[k,i<2?"owned":i<4?"gain2":"gain3"]));
    const overlay=OWNED.map((k,i)=>gAt(list,k,'<g class="wpe-yield wpe-yield-'+(i<2?"1":i<4?"2":"3")+'"><use href="waluty.svg?v=1#coin" x="-14" y="-15" width="28" height="28"/></g>')).join("");
    const rows=[2,4,6].map((c,i)=>'<div class="wpe-rate wpe-rate-'+(i+1)+'"><b>'+c+(c===6?' powiatów':' powiaty')+'</b><strong>'+coin()+'+'+(c*R.rate)+'/h</strong></div>').join("");
    let total=720-R.shield;
    const steps=[{total,delta:0},...[2,4,6,6].map(c=>{const delta=c*R.rate;total+=delta;return {total,delta};})];
    const wallet='<div class="wpe-hour-wallet"><div>'+coin()+'<b>Skarbiec – kolejne pełne godziny</b></div><div class="wpe-hour-steps">'+steps.map((x,i)=>'<div class="wpe-hour wpe-hour-'+i+'"><b>'+x.total+'</b><small>'+(i?'+'+x.delta:'start')+'</small></div>').join("")+'</div></div>';
    return frame("dochod",
      map(list,cls,overlay)+'<div class="wpe-rates">'+rows+'</div>'+wallet+'<div class="wpe-feature wpe-funded">✓ <div><b>510 monet: wystarczy na pierwszy dodatkowy atak</b><small>Domyślny koszt '+R.attack+' monet</small></div></div>',
      'Przykładowe kolejne rozliczenia godzinowe, bez innych wpływów i zakupów. Dzień powszedni: '+R.rate+' monet za zwykły powiat ('+R.weekendRate+' w weekend). Premie mogą zwiększyć stawkę.');
  }
  function wojCapitalScene(list){
    const cl=groups(OWNED.slice(0,2));cl["1661"]="woj-gain";
    const overlay=gAt(list,"1661",'<g class="wpe-woj-mark"><use href="podboj-pionki.svg?v=1#ball-pl" x="-26" y="-25" width="52" height="52"/><svg x="12" y="-35" width="26" height="29" viewBox="0 0 32 32"><use href="waluty.svg?v=1#coin" x="0" y="0" width="32" height="32"/></svg></g>');
    return frame("stolica-woj",
      map(list,cl,overlay)+'<div class="wpe-feature wpe-woj-title">'+capitalIcon()+'<div><b>Opole · stolica województwa</b><small>Bonus za posiadanie miasta, nie za przeniesienie własnej stolicy</small></div></div>'+
      '<div class="wpe-woj-bonuses"><div><b>+'+R.wojAttack+'</b><small>atak dziennie</small></div><div><b>'+coin()+'+'+R.wojDaily+'</b><small>monet dziennie</small></div><div><b>'+coin()+'+'+R.wojFirst+'</b><small>pierwsze zdobycie</small></div></div>',
      'W weekend premia dzienna wynosi '+R.wojDailyWeekend+' monet. Bonus przysługuje, dopóki trzymasz stolicę województwa; premia za pierwsze zdobycie jest jednorazowa.');
  }
  function capitalScene(list){
    const OLD="1604",NEXT="1609";
    const cls=groups(CAPITAL_OWNED);cls[OLD]="old-capital";cls[NEXT]="new-capital";
    const marker=moving(list,OLD,NEXT,'<g transform="translate(-22 -28)"><svg width="44" height="44" viewBox="0 0 48 48"><path d="M24 4 5 15h38ZM8 39h32v5H8Z" fill="#f3c54f" stroke="#684c23" stroke-width="2.5"/><path d="M12 17v22m8-22v22m8-22v22m8-22v22" stroke="#f8e5a1" stroke-width="4"/><path d="M10 17v22m28-22v22" stroke="#684c23" stroke-width="1.5"/></svg></g>',"wpe-cap-travel");
    return frame("stolica",
      '<div class="wpe-wallet"><span>Później: '+CAPITAL_OWNED.length+' własnych powiatów</span>'+bal(900)+'<span>− '+R.capitalMove+' →</span>'+bal(900-R.capitalMove)+'</div>'+
      map(list,cls,marker)+
      '<div class="wpe-capitals"><div>'+capitalIcon()+'<small>Kluczborski</small><b>×'+R.capitalMultiplier+'</b></div><span aria-hidden="true">→</span><div class="wpe-capital-safe">'+capitalIcon()+'<small>Opolski</small><b>×'+R.safeMultiplier+'</b><small>✓ Wszyscy sąsiedzi Twoi</small></div></div>'+
      '<div class="wpe-feature wpe-cap-bonus"><div><b>+ '+R.safeAttack+' atak dziennie</b><small>Bezpieczna stolica · +1 do obrony stolicy</small></div></div>',
      'Po '+R.capitalAfter+' powiatach pierwszą stolicę wybierasz za darmo; przeniesienie kosztuje '+R.capitalMove+' monet. Podwójna stawka, a gdy wszyscy sąsiedzi Twoi: potrójna i +1 atak dziennie.');
  }
  function render(key,list){
    switch(key){
      case "tarcza":return shieldScene(list);
      case "atak":return attackScene();
      case "dochod":return incomeScene(list);
      case "stolica-woj":return wojCapitalScene(list);
      case "stolica":return capitalScene(list);
      default:return "";
    }
  }
  return {keys,meta,render,rules:R,owned:OWNED,capitalOwned:CAPITAL_OWNED,neighbors:NEIGHBORS};
});
