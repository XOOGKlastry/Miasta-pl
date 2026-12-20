/* Wstęp do gry: trzy krótkie ekrany dla nowego gracza, zanim trafi do pierwszego pytania (woła go PK.plansza z pierwsze-kroki.js).
   1. maskotka mówi, o co chodzi, 2. jedno próbne pytanie z reakcją, 3. co się tu zbiera.
   Ponownie: Profil → „Jak grać” (index.html?wstep=1).
   Wstep.pokaz({po, koniec}) – po(): co zrobić po ostatnim ekranie albo „Pomiń”; koniec: napis na ostatnim przycisku */
window.Wstep=(function(){
 const CSS=`
#wstep{position:fixed;inset:0;z-index:8000;background:#7DB36B;color:#3A2A14;font-family:Rubik,RubikZ,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;overflow:auto;padding:calc(env(safe-area-inset-top,0px) + 12px) 16px calc(env(safe-area-inset-bottom,0px) + 18px)}
#wstep button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#wstep .ws-pom{align-self:flex-end;flex:none;min-height:44px;padding:0 14px;border:0;background:none;font-weight:800;font-size:15px}
#wstep .ws-srodek{flex:1 0 auto;width:min(440px,100%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}
#wstep .ws-kula{height:136px;flex:none}#wstep .ws-kula .pb-kula{width:126px;height:136px}
#wstep .ws-karta{width:100%;min-height:432px;display:flex;flex-direction:column;background:#FFF6E0;border:4px solid #3A2A14;border-radius:22px;box-shadow:0 6px 0 #3A2A14;padding:20px 18px;text-align:center}
#wstep h1{font-family:Bungee,BungeeZ,Rubik,sans-serif;font-weight:400;font-size:25px;line-height:1.12;margin:0 0 10px;outline:none;text-wrap:balance}
#wstep p{margin:0;font-size:16px;line-height:1.45;font-weight:500}#wstep .ws-dol{margin-top:auto;padding-top:16px}
#wstep .ws-dalej{width:100%;min-height:56px;border:4px solid #3A2A14;border-radius:16px;background:#F5B82E;box-shadow:0 5px 0 #3A2A14;font-family:Bungee,BungeeZ,Rubik,sans-serif;font-size:18px}
#wstep .ws-dalej:active{transform:translateY(4px);box-shadow:0 1px 0 #3A2A14}#wstep .ws-dalej[disabled]{visibility:hidden}
#wstep .ws-odp{display:grid;gap:10px;margin-top:14px}
#wstep .ws-odp button{min-height:52px;border:3px solid #3A2A14;border-radius:14px;background:#fff;font-weight:800;font-size:17px;box-shadow:0 3px 0 #3A2A14}
#wstep .ws-odp button.dobrze{background:#BFE8B8}#wstep .ws-odp button.zle{background:#FFC9C2}#wstep .ws-odp button[disabled]{cursor:default}
#wstep .ws-wynik{min-height:46px;margin-top:12px;font-weight:700}
#wstep ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:10px;text-align:left}
#wstep li{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:#F3E6C4;font-size:14.5px;line-height:1.35}#wstep li>span{font-size:28px;flex:none;width:34px;text-align:center}#wstep li b{display:block;font-size:16px;font-weight:900}
#wstep .ws-kropki{display:flex;gap:8px;flex:none}#wstep .ws-kropki i{width:10px;height:10px;border-radius:6px;background:rgba(58,42,20,.28);transition:width .25s}#wstep .ws-kropki i.akt{width:26px;background:#3A2A14}
#wstep :focus-visible{outline:3px solid #043FC0;outline-offset:3px}#wstep h1:focus{outline:none}
#wstep .ws-karta{animation:wsW .3s cubic-bezier(.3,1.2,.4,1)}@keyframes wsW{from{transform:translateY(10px);opacity:.4}}
@media (max-height:640px){#wstep .ws-kula{height:92px}#wstep .ws-kula .pb-kula{width:86px;height:92px}#wstep .ws-srodek{gap:10px}#wstep .ws-karta{padding:14px 16px;min-height:416px}#wstep h1{font-size:21px}}
@media (prefers-reduced-motion:reduce){#wstep *{animation:none!important;transition:none!important}}`;
 const DOBRA="Gdynia",MIASTA=["Kraków","Gdynia","Łódź"];
 let box=null,nr=0,opcje={},reszta=[];
 const q=s=>box.querySelector(s);
 const kula=mina=>{q(".ws-kula").innerHTML=window.PB?PB.svg(mina):"";};
 const EKRANY=[
  ()=>{kula("radosc");return '<div style="margin:auto 0"><h1 tabindex="-1">Cześć! Jak dobrze znasz Polskę?</h1><p>PolskoZnawca to gra o miastach, gminach, herbach i rzekach. Odpowiadasz na krótkie pytania i z&nbsp;każdą rundą wiesz więcej.</p></div>';},
  ()=>{kula("zwykla");return '<h1 tabindex="-1">Spróbuj od razu</h1><p>Które miasto leży nad morzem?</p><div class="ws-odp">'+MIASTA.map(m=>'<button type="button" data-m="'+m+'">'+m+'</button>').join("")+'</div><p class="ws-wynik" role="status"></p>';},
  ()=>{kula("mrugniecie");return '<h1 tabindex="-1">Co tu na Ciebie czeka</h1><ul><li><span aria-hidden="true">⭐</span><div><b>Gwiazdki</b>otwierają kolejne poziomy na planszy</div></li><li><span aria-hidden="true">🃏</span><div><b>Karty gmin</b>zbierasz je, gdy dobrze odpowiadasz</div></li><li><span aria-hidden="true">📅</span><div><b>Wyzwanie dnia</b>codziennie osiem nowych pytań</div></li></ul>';}];
 function ekran(i){
  nr=i;const ost=i===EKRANY.length-1;
  q(".ws-karta").outerHTML='<div class="ws-karta"></div>';
  q(".ws-karta").innerHTML=EKRANY[i]()+'<div class="ws-dol"><button type="button" class="ws-dalej"'+(i===1?" disabled":"")+'>'+(ost?(opcje.koniec||"Gramy!"):"Dalej")+'</button></div>';
  box.querySelectorAll(".ws-kropki i").forEach((k,n)=>k.classList.toggle("akt",n===i));
  q("h1").focus({preventScroll:true});
 }
 function odpowiedz(b){
  const ok=b.dataset.m===DOBRA;
  box.querySelectorAll(".ws-odp button").forEach(x=>{x.disabled=true;if(x.dataset.m===DOBRA)x.classList.add("dobrze");});
  if(!ok)b.classList.add("zle");
  kula(ok?"radosc":"zdziwienie");
  q(".ws-wynik").textContent=ok?"Brawo! Gdynia dostała prawa miejskie dopiero w 1926 roku.":"Nad morzem leży Gdynia. Nic nie szkodzi, tu uczysz się, grając.";
  const d=q(".ws-dalej");d.disabled=false;d.focus({preventScroll:true});
 }
 function zamknij(){
  if(!box)return;const po=opcje.po;box.remove();box=null;reszta.forEach(e=>{e.inert=false;});reszta=[];
  document.removeEventListener("keydown",klawisz);if(po)po();
 }
 function klawisz(e){if(e.key==="Escape")zamknij();}
 function pokaz(o){
  if(box)return;opcje=o||{};
  if(window.PB)PB.styl();
  if(!document.getElementById("wstep-styl")){const s=document.createElement("style");s.id="wstep-styl";s.textContent=CSS;document.head.appendChild(s);}
  box=document.createElement("section");box.id="wstep";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label","Jak grać");
  box.innerHTML='<button type="button" class="ws-pom">Pomiń</button><div class="ws-srodek"><div class="ws-kula"></div><div class="ws-karta"></div><div class="ws-kropki" aria-hidden="true">'+EKRANY.map(()=>"<i></i>").join("")+'</div></div>';
  reszta=[...document.body.children].filter(e=>!e.inert&&e.tagName!=="SCRIPT");reszta.forEach(e=>{e.inert=true;});
  document.body.appendChild(box);
  box.addEventListener("click",e=>{
   const m=e.target.closest("[data-m]");
   if(m)odpowiedz(m);else if(e.target.closest(".ws-pom"))zamknij();
   else if(e.target.closest(".ws-dalej"))nr===EKRANY.length-1?zamknij():ekran(nr+1);
  });
  document.addEventListener("keydown",klawisz);
  ekran(0);
 }
 return {pokaz};
})();
