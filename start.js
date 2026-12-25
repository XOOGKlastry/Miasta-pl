/* Ładowany w <head> przed rysowaniem strony.
   0) Motyw „ciemny” z profilu oraz klasa „zp-start”: środek ekranu jest ukryty, dopóki skrypty nie wpiszą treści (nagłówek i menu widać od razu).
      Ekran, który czeka na dane, woła const gotowe=ZPStart.czekaj() i potem gotowe(); najdłużej czekamy 1,5 s.
   1) --app-h: wysokość widocznego ekranu (pasek adresu i klawiatura w telefonie). Powiększanie palcami nie zmienia układu.
   2) ZPStart.naglowek(): wpisuje liczby do gotowego nagłówka (monety, podpowiedzi), zanim przeglądarka go narysuje. */
/* Wspólny wygląd ekonomii gry. Zero logiki naliczania nagród:
   Podbój = moneta, album = żeton, 50/50 = podpowiedź. */
window.ZPWaluty=(function(){
  const nazwy={coin:"Monety Podboju",token:"Żetony na karty",hint:"Podpowiedzi 50/50"};
  const typy=Object.keys(nazwy);
  function svg(typ,opis=false){
    if(!typy.includes(typ))return "";
    return '<svg class="pa-waluta pa-waluta-'+typ+(typ==="hint"?' ik5050':'')+'" viewBox="0 0 32 32" '+(opis?'role="img" aria-label="'+nazwy[typ]+'"':'aria-hidden="true"')+' focusable="false"><use href="waluty.svg?v=1#'+typ+'"/></svg>';
  }
  function widoczny(el){
    if(!el||!el.getBoundingClientRect||el.closest?.("[hidden],.hidden"))return false;
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.top<window.innerHeight&&r.left<window.innerWidth;
  }
  // Animacja tylko po zdarzeniu, któremu kod rozliczający już przyznał nagrodę.
  // Brak odczytu/zapisu salda, nie uruchamia się na liczniku po pierwszym wczytaniu.
  const aktywne=new Set();
  function lot(typ,n,target,source){
    const liczba=Number(n);
    if(!typy.includes(typ)||!Number.isFinite(liczba)||liczba<=0||!document.body||document.hidden)return false;
    if(typeof target==="string")target=document.querySelector(target);
    if(typeof source==="string")source=document.querySelector(source);
    if(!widoczny(target))return false;
    const b=target.getBoundingClientRect(),a=widoczny(source)?source.getBoundingClientRect():null;
    const clamp=(n,min,max)=>Math.max(min,Math.min(Math.max(min,max),n));
    const bx=clamp(b.left+b.width/2,36,window.innerWidth-36),by=clamp(b.top+b.height/2,28,window.innerHeight-28);
    let ax=clamp(a?a.left+a.width/2:bx,54,window.innerWidth-54),ay=clamp(a?a.top+a.height/2:by+68,30,window.innerHeight-30);
    if(Math.hypot(ax-bx,ay-by)<20)ay=clamp(by+58,30,window.innerHeight-30);
    const el=document.createElement("span");el.className="pa-waluta-lot pa-waluta-lot-"+typ;
    el.setAttribute("role","status");el.setAttribute("aria-label","+"+liczba+" · "+nazwy[typ]);
    el.innerHTML=svg(typ)+'<b>+'+liczba.toLocaleString("pl-PL")+'</b>';
    el.style.left=ax+"px";el.style.top=ay+"px";
    while(aktywne.size>=2){const pierwszy=aktywne.values().next().value;pierwszy.remove();aktywne.delete(pierwszy);}
    document.body.appendChild(el);aktywne.add(el);
    const koniec=()=>{el.remove();aktywne.delete(el);};
    const bezRuchu=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if(bezRuchu||!el.animate){el.style.left=bx+"px";el.style.top=clamp(by+40,30,window.innerHeight-30)+"px";setTimeout(koniec,1100);return true;}
    const r=target; // po dojściu do prawdziwego licznika tylko mały błysk, bez zmiany jego układu
    const anim=el.animate([
      {transform:"translate(-50%,-50%) scale(.82)",opacity:0,offset:0},
      {transform:"translate(-50%,-58%) scale(1)",opacity:1,offset:.20},
      {transform:"translate(calc(-50% + "+((bx-ax)*.6)+"px),calc(-50% + "+((by-ay)*.6-20)+"px)) rotate(-8deg) scale(.93)",opacity:1,offset:.65},
      {transform:"translate(calc(-50% + "+(bx-ax)+"px),calc(-50% + "+(by-ay)+"px)) rotate(0) scale(.35)",opacity:.07,offset:1}
    ],{duration:860,easing:"cubic-bezier(.2,.8,.3,1)"});
    anim.onfinish=()=>{koniec();if(r.isConnected&&r.animate)r.animate([{filter:"none"},{filter:"brightness(1.13)"},{filter:"none"}],{duration:440});};
    anim.oncancel=koniec;setTimeout(koniec,1100);
    return true;
  }
  function naglowek(root=document){
    root.querySelectorAll("body header .zp-mon .ik").forEach(el=>{if(!el.querySelector(".pa-waluta"))el.innerHTML=svg("coin");});
    root.querySelectorAll("body header .zp-jk .ik5050").forEach(el=>{if(!el.classList.contains("pa-waluta"))el.outerHTML=svg("hint");});
  }
  return {svg,lot,naglowek,widoczny};
})();

window.ZPStart=(function(){
  const d=document,vv=window.visualViewport,korzen=d.documentElement;
  try{const m=localStorage.getItem("motyw");if(m&&m!=="plansza")korzen.classList.remove("plansza");}catch(e){}
  let ile=1,znak=null;korzen.classList.add("zp-start");
  // Prawdziwy stan oczekiwania na dane, z opóźnieniem żeby nie migał przy szybkim ekranie.
  // Niezależny od punktów i nagród; nie blokuje nagłówka ani menu.
  function pokazCzekanie(){
    if(ile<=0||znak||!d.body)return;
    znak=d.createElement("div");znak.className="pa-start-status";znak.setAttribute("role","status");znak.setAttribute("aria-live","polite");
    znak.innerHTML='<img src="kulka.svg" alt="" width="42" height="42"><span><b>Wczytuję ekran gry…</b><small>Za chwilę zaczynamy!</small></span>';
    d.body.appendChild(znak);
  }
  const odslon=()=>{if(--ile===0){korzen.classList.remove("zp-start");znak?.remove();znak=null;}};
  function czekaj(){let raz=false;ile++;const g=()=>{if(raz)return;raz=true;odslon();};setTimeout(g,1500);return g;}
  // po wszystkich skryptach strony i ich reakcjach na DOMContentLoaded
  d.addEventListener("DOMContentLoaded",()=>{setTimeout(pokazCzekanie,180);setTimeout(odslon,0);});
  function fit(){
    if(vv&&vv.scale>1.01)return;
    const h=Math.round(vv?vv.height:innerHeight)+"px";
    if(h!=="0px"&&d.documentElement.style.getPropertyValue("--app-h")!==h)d.documentElement.style.setProperty("--app-h",h);
  }
  (vv||window).addEventListener("resize",fit);fit();
  const czyt=(m,k)=>{try{return window[m].getItem(k);}catch(e){return null;}};
  const pelna=n=>Number(n||0).toLocaleString("pl-PL");
  // miejsce na monety jest zajęte od pierwszej klatki, nawet gdy nagłówek narysuje się przed wpisaniem liczby
  {const m=czyt("localStorage","zp-monety");if(m!==null&&czyt("localStorage","ranking-profile")){korzen.classList.add("zp-m");korzen.style.setProperty("--zp-mon",JSON.stringify(pelna(+m)));}}
  const krotka=n=>{n=+n||0;if(n<10000)return pelna(n);if(n<1e5)return (Math.floor(n/100)/10).toLocaleString("pl-PL")+"k";if(n<1e6)return Math.floor(n/1000)+"k";return (Math.floor(n/1e5)/10).toLocaleString("pl-PL")+" mln";};
  function monety(n){
    const c=d.querySelector("body header .zp-mon");if(!c||n==null||isNaN(n))return null;
    c.querySelector(".mon-pel").textContent=pelna(n);c.querySelector(".mon-kr").textContent=krotka(n);
    c.title="Twoje monety: "+pelna(n)+". Stuknij, żeby kupić podpowiedzi.";c.setAttribute("aria-label",c.title);
    c.hidden=false;return c;
  }
  function naglowek(){
    window.ZPWaluty.naglowek();
    const j=d.querySelector("body header .zp-jk b");if(j)j.textContent=+czyt("localStorage","jokery")||0;
    // ostatni znany stan konta; świeży przychodzi z serwera i zmienia tylko liczbę
    const m=czyt("localStorage","zp-monety");if(m!==null&&czyt("localStorage","ranking-profile"))monety(+m);
  }
  return {fit,naglowek,monety,pelna,krotka,czekaj};
})();
