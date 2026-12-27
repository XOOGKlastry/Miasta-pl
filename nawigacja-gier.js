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
   else if(mode==="saga"){def="index";allowed=new Set(["index"]);}
   else if(mode==="kostka"){def="gry";allowed=new Set(["gry","index"]);}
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
 // Enter nie zgaduje odpowiedzi. Każdy identyfikator oznacza istniejący,
 // jawnie odsłonięty przycisk po rozstrzygnięciu pytania (okBtn: wybrany punkt).
 const NEXT=[".feedback:not(.hidden) > #nextBtn","#feedback:not(.hidden) #nextBtn","#kt-pyt #kt-dalej",
  "#pow-next","#wz-next","#pd-feedback #pd-next","body.ekran-tablice #btnNext.show",
  "body.ekran-karta-w-ciemno #next","body.ekran-gdzie #okBtn"];
 function visible(el){
  return !!el&&!el.closest("[hidden],.hidden,[inert],[aria-hidden=true]")&&el.getClientRects().length>0&&
   getComputedStyle(el).visibility!=="hidden";
 }
 function enter(e,d){
  if(e.key!=="Enter"||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return false;
  const target=e.target;
  if(target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]'))return false;
  if([...d.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]')].some(visible))return false;
  const next=NEXT.map(sel=>d.querySelector(sel)).find(el=>visible(el)&&!el.disabled&&el.getAttribute("aria-disabled")!=="true"&&!/wyślij/i.test(el.textContent));
  if(!next)return false;
  // Pozostaw natywne zachowanie aktywnych linków i innych kontrolek, np. encyklopedii.
  const native=target?.closest?.('button:not(:disabled),a[href],summary,[role=button]');
  if(native&&native!==next&&visible(native))return false;
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat)next.click();
  return true;
 }
 function init(){
  const d=glob.document;let previous=null;try{previous=JSON.parse(glob.sessionStorage.getItem(STORE)||"null");}catch(e){}
  const route=resolve(glob.location.href,d.referrer,previous);if(!route)return;
  try{glob.sessionStorage.setItem(STORE,JSON.stringify({key:route.key,origin:route.origin,restore:route.restore}));}catch(e){}
  d.addEventListener("keydown",e=>enter(e,d),true);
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
 if(typeof module!=="undefined")module.exports={resolve,ownPage,ALL,enter};else if(glob.document)init();
})(typeof window!=="undefined"?window:globalThis);
