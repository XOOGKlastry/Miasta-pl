/* Powrót do właściwego ekranu, bez history.back() i bez dowolnych adresów.
   Rozpoznajemy tylko własne strony w bieżącym katalogu aplikacji. */
(function(glob){
 "use strict";
 const STORE="atlas-gry-powrot-v1";
 const ALL=new Set(["gdzie","zdjecie","miasto","miasta","tablice","kluby","herb","konturowka","rzeki","wiecej","ksztalt","slepa","sasiedzi","powiaty","wyzwanie","podboj","karta-w-ciemno","strzal","lancuch","trasa","podroz","memory","cieplo","szostka","statystyki","wyzwanie-znajomego"]);
 function ownPage(href,base){
  try{const b=new URL("./",base),u=new URL(href,b);if(u.origin!==b.origin||!u.pathname.startsWith(b.pathname))return null;
   const name=u.pathname.slice(b.pathname.length);return name===""||name==="index.html"?"index":/^[a-z-]+\.html$/.test(name)?name.slice(0,-5):null;
  }catch(e){return null;}
 }
 function resolve(href,ref="",previous=null){
  const u=new URL(href),page=ownPage(href,href),mode=u.searchParams.get("tryb")||"dzien",training=u.searchParams.has("trening");
  if(!ALL.has(page))return null;
  let def="gry",allowed=new Set(["gry","index"]);
  if(page==="wyzwanie"){
   if(mode==="walka"){def="ranking";allowed=new Set(["ranking"]);}
   else if(mode==="podboj"){def="podboj";allowed=new Set(["podboj"]);}
   else if(mode==="saga"||mode==="kostka"){def="index";allowed=new Set(["index"]);}
   else if(mode==="mini"||mode==="turniej"){def="gry";allowed=new Set(["gry"]);}
   else{def="codzienne";allowed=new Set(["codzienne","index"]);}
  }else if(page==="cieplo"){def="codzienne";allowed=new Set(["gry","codzienne","index"]);}
  else if(page==="szostka"){def="codzienne";allowed=new Set(["codzienne","index"]);}
  else if(page==="trasa"){def=training?"gry":"codzienne";allowed=new Set([def]);}
  else if(page==="wyzwanie-znajomego"){allowed=new Set(["gry","profil"]);}
  else if(page==="statystyki"){def="profil";allowed=new Set(["profil","gry","index"]);}
  const key=page+(page==="wyzwanie"?":"+mode:page==="trasa"?":"+(training?"trening":"dzien"):"");
  const source=ref?ownPage(ref,href):null;
  let origin=allowed.has(source)?source:null,restore=origin==="gry";
  // Replay / reload tej samej gry, nigdy z obcej strony albo po innym trybie.
  if(!origin&&source===page&&previous&&previous.key===key&&allowed.has(previous.origin)){origin=previous.origin;restore=previous.restore===true&&origin==="gry";}
  const target=origin||def;
  const labels={gry:"Wróć do listy gier",codzienne:"Wróć do codziennych zagadek",index:"Wróć na planszę",profil:"Wróć do profilu",ranking:"Wróć do rankingu",podboj:"Wróć do Podboju"};
  return {key,origin:target,href:target==="gry"?(restore?"gry.html?powrot=1":"gry.html"):target==="index"?"./":target+".html",label:labels[target],restore};
 }
 function init(){
  const d=glob.document;let previous=null;try{previous=JSON.parse(glob.sessionStorage.getItem(STORE)||"null");}catch(e){}
  const route=resolve(glob.location.href,d.referrer,previous);if(!route)return;
  try{glob.sessionStorage.setItem(STORE,JSON.stringify({key:route.key,origin:route.origin,restore:route.restore}));}catch(e){}
  const header=d.querySelector("header"),a=header?.querySelector('a[aria-label="Wróć do listy gier"],a[aria-label="Wróć"][href="gry.html"],a#wroc');
  function set(){if(a){a.setAttribute("href",route.href);a.setAttribute("aria-label",route.label);a.title=route.label;}}
  set();
  // Trasa zmienia #wroc po załadowaniu danych; zachowaj prawdziwy cel i w tym przypadku.
  if(a&&a.id==="wroc"&&typeof MutationObserver==="function"){const observer=new MutationObserver(()=>{if(a.getAttribute("href")!==route.href)set();});observer.observe(a,{attributes:true,attributeFilter:["href"]});}
  // Podsumowanie bywa dorysowane później. Nie zmieniaj celów innych niż jawny link powrotny.
  if(route.origin==="gry"&&route.href.includes("?powrot=1"))d.addEventListener("click",e=>{
   const link=e.target.closest?.('a[href="gry.html"]');
   if(link&&(link.classList.contains("zp-wroc")||/^Wróć do (?:wyboru gry|listy gier)/.test(link.textContent.trim())))link.setAttribute("href",route.href);
  },true);
 }
 if(typeof module!=="undefined")module.exports={resolve,ownPage,ALL};else if(glob.document)init();
})(typeof window!=="undefined"?window:globalThis);
