/* Ładowany w <head> przed rysowaniem strony.
   0) Motyw „ciemny” z profilu oraz klasa „zp-start”: środek ekranu jest ukryty, dopóki skrypty nie wpiszą treści (nagłówek i menu widać od razu).
      Ekran, który czeka na dane, woła const gotowe=ZPStart.czekaj() i potem gotowe(); najdłużej czekamy 1,5 s.
   1) --app-h: wysokość widocznego ekranu (pasek adresu i klawiatura w telefonie). Powiększanie palcami nie zmienia układu.
   2) ZPStart.naglowek(): wpisuje liczby do gotowego nagłówka (monety, podpowiedzi), zanim przeglądarka go narysuje. */
window.ZPStart=(function(){
  const d=document,vv=window.visualViewport,korzen=d.documentElement;
  try{const m=localStorage.getItem("motyw");if(m&&m!=="plansza")korzen.classList.remove("plansza");}catch(e){}
  let ile=1;korzen.classList.add("zp-start");
  const odslon=()=>{if(--ile===0)korzen.classList.remove("zp-start");};
  function czekaj(){let raz=false;ile++;const g=()=>{if(raz)return;raz=true;odslon();};setTimeout(g,1500);return g;}
  // po wszystkich skryptach strony i ich reakcjach na DOMContentLoaded
  d.addEventListener("DOMContentLoaded",()=>setTimeout(odslon,0));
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
    const j=d.querySelector("body header .zp-jk b");if(j)j.textContent=+czyt("localStorage","jokery")||0;
    // ostatni znany stan konta; świeży przychodzi z serwera i zmienia tylko liczbę
    const m=czyt("localStorage","zp-monety");if(m!==null&&czyt("localStorage","ranking-profile"))monety(+m);
  }
  return {fit,naglowek,monety,pelna,krotka,czekaj};
})();
