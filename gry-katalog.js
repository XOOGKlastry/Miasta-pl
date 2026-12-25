/* Katalog: szybkie znajdowanie gier, ulubione i ostatnie otwarcia w tej przeglądarce.
   Żadnych zmian w nauce, kontach ani nagrodach. Kafelki są prawdziwymi linkami. */
(function(glob){
 "use strict";
 const GRY={
  "wyzwanie.html?tryb=turniej":["Ułóż własny zestaw pytań","turniej quiz własna gra"],
  "gdzie.html":["Wskaż miasto na mapie","położenie mapa geografia"],
  "zdjecie.html":["Rozpoznaj miasto ze zdjęcia lotniczego","ortofoto satelita zdjęcia"],
  "miasto.html":["Rozpoznaj miasto po widoku","fotografia miasto"],
  "miasta.html":["Wpisuj miasta na czas","wymień lista stoper"],
  "tablice.html":["Rozpoznaj tablice rejestracyjne","rejestracje samochody kody"],
  "kluby.html":["Dopasuj klub i miasto","sport piłka nożna"],
  "herb.html":["Rozpoznaj herb gminy","herby godła karty"],
  "konturowka.html":["Zaznacz lub nazwij obiekty","parki narodowe jeziora góry krainy rzeki województwa mapa"],
  "rzeki.html":["Dopasuj rzekę do miasta","wisła odra hydrografia"],
  "wiecej.html":["Porównuj gminy: ludność, budżety, usługi","ludność demografia większe mniejsze pogoda"],
  "ksztalt.html?rodzaj=p":["Rozpoznaj kontur powiatu","granice kształt powiaty"],
  "ksztalt.html?rodzaj=g":["Rozpoznaj kontur gminy","granice kształt gminy karty"],
  "slepa.html":["Wskaż powiat na mapie","powiaty granice mapa"],
  "slepa.html?tryb=g":["Wskaż gminę na mapie","gminy granice mapa karty"],
  "sasiedzi.html":["Sprawdź, które obszary sąsiadują","granice powiaty województwa"],
  "powiaty.html":["Wymień powiaty województwa","wpisz wszystkie lista mapy"],
  "wyzwanie.html?tryb=mini&gra=o":["Dopasuj osobę do miejscowości","postacie ludzie osobistości"],
  "wyzwanie.html?tryb=mini&gra=y":["Odszukaj zabytki","historia budynki miejsca"],
  "wyzwanie.html?tryb=mini&gra=a":["Rozpoznaj miejsca i wydarzenia","historia zabytki bitwy"],
  "wyzwanie-znajomego.html":["Te same 5 pytań o gminy przez link","znajomy wyzwanie link wspólna zabawa mapy gminy"],
  "podboj.html":["Rywalizuj o powiaty","strategia terytorium twierdze kraj pionek"],
  "karta-w-ciemno.html":["Pojedynek kartami gmin","ovr znajomi karty kolekcja"],
  "cieplo.html":["Odgaduj gminy po odległości","gmina dnia trening zimno gorąco"],
  "strzal.html":["Szybkie pytania i odpowiedzi","quiz czas"],
  "lancuch.html":["Buduj łańcuch gmin","łańcuch miasta nazwy"],
  "trasa.html?trening=1":["Połącz dwa powiaty przez sąsiadów","trasa droga trening mapa"],
  "memory.html":["Odkrywaj pasujące karty","pamięć pary"]
 };
 const KARTY=new Set(["herb.html","ksztalt.html?rodzaj=g","slepa.html?tryb=g","cieplo.html"]);
 const KEY="atlas-gry-katalog-v1",VIEW="atlas-gry-widok-v1",MAX_RECENT=12;
 const norm=v=>String(v||"").toLocaleLowerCase("pl").replace(/ł/g,"l").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 function items(v){return [...new Set((Array.isArray(v)?v:[]).filter(k=>Object.hasOwn(GRY,k)))];}
 function read(s){let o={};try{o=JSON.parse(s||"{}")||{};}catch(e){}return {favorite:items(o.favorite),recent:items(o.recent).slice(0,MAX_RECENT)};}
 function favorite(s,k){if(!Object.hasOwn(GRY,k))return s;return {...s,favorite:s.favorite.includes(k)?s.favorite.filter(x=>x!==k):[...s.favorite,k]};}
 function recent(s,k){if(!Object.hasOwn(GRY,k))return s;return {...s,recent:[k,...s.recent.filter(x=>x!==k)].slice(0,MAX_RECENT)};}
 function matches(row,q,mode,s){
  if(mode==="favorite"&&!s.favorite.includes(row.key)||mode==="recent"&&!s.recent.includes(row.key))return false;
  const hay=norm([row.name,row.category,...(GRY[row.key]||[])].join(" "));
  return norm(q).trim().split(/\s+/).every(t=>hay.includes(t));
 }
 function readView(s){let o={};try{o=JSON.parse(s||"{}")||{};}catch(e){}return {mode:["all","favorite","recent"].includes(o.mode)?o.mode:"all",query:typeof o.query==="string"?o.query.slice(0,200):"",key:typeof o.key==="string"&&Object.hasOwn(GRY,o.key)?o.key:""};}
 function init(){
  const main=document.querySelector("#katalog-gier"),panel=main?.querySelector(".katalog-panel");if(!panel)return;
  const recentGrid=main.querySelector(".katalog-ostatnie");
  const input=main.querySelector("#gry-szukaj"),clear=main.querySelector(".katalog-wyczysc"),status=main.querySelector("#gry-wyniki"),empty=main.querySelector(".katalog-pusto");
  let view=null;try{if(new URLSearchParams(location.search).get("powrot")==="1")view=readView(sessionStorage.getItem(VIEW));}catch(e){}
  let raw=null;try{raw=localStorage.getItem(KEY);}catch(e){}let state=read(raw),mode="all",rows=[],groups=[],group=null;
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}};
  const saveView=key=>{try{sessionStorage.setItem(VIEW,JSON.stringify(readView(JSON.stringify({mode,query:input.value,key}))));}catch(e){}};
  const star='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.3-.9Z"/></svg>';
  function setStar(row){const f=state.favorite.includes(row.key);row.button.setAttribute("aria-pressed",String(f));row.button.setAttribute("aria-label",(f?"Usuń z ulubionych: ":"Dodaj do ulubionych: ")+row.name);row.button.title=f?"Usuń z ulubionych":"Dodaj do ulubionych";}
  function add(a,category){
   const key=a.getAttribute("href");if(!Object.hasOwn(GRY,key))return null;
   const title=a.querySelector("b"),name=title?.textContent.trim();if(!name)return null;
   // Osobny przycisk poza linkiem: kliknięcie gwiazdki nigdy nie uruchamia gry.
   const mark=document.createComment("kafel "+key),cell=document.createElement("div");cell.className="katalog-kafel";a.before(mark,cell);cell.append(a);
   if(a.classList.contains("wlasna")||a.classList.contains("ciemno"))cell.classList.add("szeroki");
   if(!a.querySelector("small")){const d=document.createElement("small");d.className="katalog-opis";d.textContent=GRY[key][0];const t=document.createElement("span");t.className="katalog-tekst";title.before(t);t.append(title,d);}
   if(KARTY.has(key)){const badge=document.createElement("span");badge.className="katalog-karty";badge.textContent="Karty gmin";title.parentNode.append(badge);}
   const button=document.createElement("button");button.className="katalog-gwiazda";button.type="button";button.innerHTML=star;cell.append(button);
   const row={key,name,category,cell,button,mark};rows.push(row);setStar(row);
   button.addEventListener("click",()=>{state=favorite(state,key);save();setStar(row);render();});
   const remember=()=>{state=recent(state,key);save();saveView(key);};
   a.addEventListener("click",remember);a.addEventListener("auxclick",e=>{if(e.button===1)remember();});
   return row;
  }
  for(const el of [...main.children]){
   if(el.classList.contains("naglowek")){group={heading:el,category:el.textContent.trim(),rows:[],blocks:[]};groups.push(group);}
   else if(el.classList.contains("siatka")&&el!==recentGrid){
    const rr=[...el.querySelectorAll("a[href]")].map(a=>add(a,group?.category||"")).filter(Boolean);
    if(group&&rr.length){group.rows.push(...rr);group.blocks.push({el,rows:rr});}
   }else if(el.matches("a.pole")){
    const rr=add(el,group?.category||"Własna gra");
    if(rr&&group)group.rows.push(rr);
   }
  }
  const learning=main.querySelector(".trening-skrot");if(learning)learning.addEventListener("click",()=>saveView(""));
  const knowledge=groups.find(g=>g.category==="Wiedza");
  // Linki do wiedzy są celowo poza licznikiem gier i ulubionymi.
  if(knowledge)knowledge.links=[...main.querySelectorAll('a[href="encyklopedia.html"],a[href^="https://xoogklastry.github.io/plots/"]')];
  function render(){
   const q=input.value,n=rows.filter(r=>matches(r,q,mode,state));const visible=new Set(n);
   rows.forEach(r=>{if(r.cell.parentNode===recentGrid)r.mark.parentNode.insertBefore(r.cell,r.mark.nextSibling);r.cell.hidden=!visible.has(r);});
   recentGrid.hidden=mode!=="recent"||!n.length;
   if(mode==="recent"){for(const k of state.recent){const r=n.find(x=>x.key===k);if(r)recentGrid.append(r.cell);}}
   const all=mode==="all"&&!q.trim();
   groups.forEach(g=>{g.heading.hidden=g.links?!all:mode==="recent"||!g.rows.some(r=>visible.has(r));g.blocks.forEach(b=>b.el.hidden=mode==="recent"||!b.rows.some(r=>visible.has(r)));g.links?.forEach(a=>a.hidden=!all);});
   if(learning)learning.hidden=!all;
   clear.hidden=!q;status.textContent=n.length+" z "+rows.length+" gier";
   empty.hidden=n.length>0;
   if(!n.length){empty.querySelector("b").textContent=mode==="favorite"&&!q?"Nie masz jeszcze ulubionych":mode==="recent"&&!q?"Nie otwierano jeszcze gier":"Nie znaleziono pasującej gry";empty.querySelector("small").textContent=mode==="favorite"&&!q?"Dotknij gwiazdki przy wybranej grze.":mode==="recent"&&!q?"Gry otwarte z tego katalogu pojawią się tutaj.":"Spróbuj innego hasła lub wróć do wszystkich gier.";}
  }
  const change=m=>{mode=m;panel.querySelectorAll("[data-tryb]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tryb===mode)));render();};
  panel.querySelectorAll("[data-tryb]").forEach(b=>b.addEventListener("click",()=>change(b.dataset.tryb)));
  input.addEventListener("input",render);clear.addEventListener("click",()=>{input.value="";input.focus();render();});
  empty.querySelector("button").addEventListener("click",()=>{input.value="";change("all");input.focus();});
  // back/forward cache może przywrócić kartę po otwarciu gry
  glob.addEventListener("pageshow",()=>{try{const v=localStorage.getItem(KEY);if(v!==null)state=read(v);}catch(e){}rows.forEach(setStar);render();});
  panel.hidden=false;if(view){input.value=view.query;change(view.mode);const row=rows.find(r=>r.key===view.key&&!r.cell.hidden);if(row){
    // start.js odsłania główną część dopiero po DOMContentLoaded; wcześniej focus nie działa.
    const root=document.documentElement,focus=()=>requestAnimationFrame(()=>{
     if(row.cell.hidden||!row.cell.isConnected||!["BODY","HTML"].includes(document.activeElement?.tagName))return;
     row.cell.querySelector("a")?.focus({preventScroll:true});row.cell.scrollIntoView({block:"nearest",behavior:"instant"});
    });
    if(root.classList.contains("zp-start")){const observer=new MutationObserver(()=>{if(!root.classList.contains("zp-start")){observer.disconnect();focus();}});observer.observe(root,{attributes:true,attributeFilter:["class"]});}else focus();
   }}else render();
 }
 const API={GRY,norm,read,favorite,recent,matches,MAX_RECENT,readView};
 if(typeof module!=="undefined")module.exports=API;
 else if(glob.document)init();
})(typeof window!=="undefined"?window:globalThis);
