/* Wstęp i ekran startowy gry.
   Wstep.pokaz({po, koniec, od}) – kilka krótkich ekranów dla nowego gracza (woła go PK.plansza z pierwsze-kroki.js):
     1. maskotka mówi, o co chodzi, 2. próbne pytanie, 3. więcej gier, 4. Podbój Polski, 5. gdzie co jest w menu, 6. co się tu zbiera.
     Ponownie: Profil → „Jak grać” (index.html?wstep=1). po(): co zrobić po ostatnim ekranie albo „Pomiń”.
   Wstep.start() – ekran startowy dla gracza, który już grał: raz na wejście do aplikacji (PK.plansza pilnuje, kiedy).
     Graj dalej, Podbój Polski z zasadami w czterech krokach, przegląd gier i mapa menu. */
window.Wstep=(function(){
 const CSS=`
#wstep{position:fixed;inset:0;z-index:8000;background:#7DB36B;color:#3A2A14;font-family:Rubik,RubikZ,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;overflow:auto;padding:calc(env(safe-area-inset-top,0px) + 12px) 16px calc(env(safe-area-inset-bottom,0px) + 18px)}
#wstep button,#wstep a{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#wstep .ws-pom{align-self:flex-end;flex:none;min-height:44px;padding:0 14px;border:0;background:none;font-weight:800;font-size:15px}
#wstep .ws-srodek{flex:1 0 auto;width:min(440px,100%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}
#wstep .ws-kula{height:136px;flex:none}#wstep .ws-kula .pb-kula{width:126px;height:136px}
#wstep .ws-karta{width:100%;min-height:432px;display:flex;flex-direction:column;background:#FFF6E0;border:4px solid #3A2A14;border-radius:22px;box-shadow:0 6px 0 #3A2A14;padding:20px 18px;text-align:center}
#wstep h1{font-family:Bungee,BungeeZ,Rubik,sans-serif;font-weight:400;font-size:25px;line-height:1.12;margin:0 0 10px;outline:none;text-wrap:balance}
#wstep p{margin:0;font-size:16px;line-height:1.45;font-weight:500}#wstep .ws-dol{margin-top:auto;padding-top:16px}
#wstep .ws-dalej{width:100%;min-height:56px;border:4px solid #3A2A14;border-radius:16px;background:#F5B82E;box-shadow:0 5px 0 #3A2A14;font-family:Bungee,BungeeZ,Rubik,sans-serif;font-size:18px;display:grid;place-items:center;text-decoration:none;box-sizing:border-box}
#wstep .ws-dalej:active{transform:translateY(4px);box-shadow:0 1px 0 #3A2A14}#wstep .ws-dalej[disabled]{visibility:hidden}
#wstep .ws-odp{display:grid;gap:10px;margin-top:14px}
#wstep .ws-odp button{min-height:52px;border:3px solid #3A2A14;border-radius:14px;background:#fff;font-weight:800;font-size:17px;box-shadow:0 3px 0 #3A2A14}
#wstep .ws-odp button.dobrze{background:#BFE8B8}#wstep .ws-odp button.zle{background:#FFC9C2}#wstep .ws-odp button[disabled]{cursor:default}
#wstep .ws-wynik{min-height:46px;margin-top:12px;font-weight:700}
#wstep ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:10px;text-align:left}
#wstep li{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:#F3E6C4;font-size:14.5px;line-height:1.35}#wstep li>span{font-size:28px;flex:none;width:34px;text-align:center}#wstep li b{display:block;font-size:16px;font-weight:900}
#wstep .ws-kropki{display:flex;gap:8px;flex:none}#wstep .ws-kropki i{width:10px;height:10px;border-radius:6px;background:rgba(58,42,20,.28);transition:width .25s}#wstep .ws-kropki i.akt{width:26px;background:#3A2A14}
#wstep :focus-visible{outline:3px solid #306078;outline-offset:3px}#wstep h1:focus{outline:none}
#wstep .ws-karta{animation:wsW .3s cubic-bezier(.3,1.2,.4,1)}@keyframes wsW{from{transform:translateY(10px);opacity:.4}}
/* kafelki gier */
#wstep .ws-gry{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;text-align:left}
#wstep .ws-gra{min-width:0;box-sizing:border-box;display:flex;align-items:center;gap:9px;padding:9px 10px;border:3px solid #3A2A14;border-radius:14px;background:#fff;box-shadow:0 3px 0 #3A2A14;text-decoration:none;min-height:58px;animation:wsK .4s calc(var(--i)*45ms) cubic-bezier(.3,1.4,.5,1) both}
#wstep .ws-gra:active{transform:translateY(3px);box-shadow:none}
#wstep .ws-gra>span{font-size:25px;flex:none;width:30px;text-align:center}#wstep .ws-gra b,#wstep .ws-gra small{overflow-wrap:anywhere}#wstep .ws-gra b{display:block;font-size:13.5px;font-weight:900;line-height:1.15}#wstep .ws-gra small{display:block;font-size:11.5px;line-height:1.25;font-weight:600;color:#6B5A3C;margin-top:1px}
@keyframes wsK{from{opacity:0;transform:translateY(10px) scale(.9)}}
#wstep .ws-gdzie{margin-top:10px;font-size:13.5px;font-weight:700;line-height:1.35}
/* Podbój: mapa z heksów, na której zielone pola rozchodzą się od jednego powiatu */
#wstep .ws-pd{display:block;width:100%;max-width:300px;height:auto;margin:2px auto 8px}
#wstep .ws-pd .h{fill:#EFE3C2;stroke:#3A2A14;stroke-width:1.6}
#wstep .ws-pd .r{fill:#E84A3C}#wstep .ws-pd .n{fill:#2E86DE}
#wstep .ws-pd .z{animation:wsZ 6s calc(var(--d)*.45s) infinite both}
@keyframes wsZ{0%,6%{fill:#EFE3C2}12%,88%{fill:#6FBF5A}100%{fill:#EFE3C2}}
#wstep .ws-pd .kr{font:900 13px Rubik,RubikZ,sans-serif;fill:#3A2A14}
#wstep ol.ws-kroki{list-style:none;counter-reset:k;margin:4px 0 0;padding:0;display:grid;gap:8px;text-align:left}
#wstep ol.ws-kroki li{counter-increment:k;display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:12px;background:#F3E6C4;font-size:14px;line-height:1.35}
#wstep ol.ws-kroki li::before{content:counter(k);flex:none;width:26px;height:26px;border-radius:50%;background:#3A2A14;color:#FFF6E0;font:900 14px/26px Rubik,RubikZ,sans-serif;text-align:center}
#wstep ol.ws-kroki li b{font-weight:900}
/* mapa menu */
#wstep .ws-menu{display:grid;gap:7px;margin-top:8px;text-align:left}
#wstep .ws-menu div{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:12px;background:#F3E6C4;font-size:13.5px;line-height:1.3}
#wstep .ws-menu i{flex:none;width:34px;height:34px;border-radius:10px;background:#FFF6E0;border:2.5px solid #3A2A14;display:grid;place-items:center;font-style:normal;font-size:18px;box-sizing:border-box}
#wstep .ws-menu i img{width:26px;height:26px}#wstep .ws-menu b{display:block;font-weight:900;font-size:14.5px}
/* ekran startowy */
#wstep.ws-start{padding-top:calc(env(safe-area-inset-top,0px) + 6px)}
#wstep .st{width:min(460px,100%);min-width:0;box-sizing:border-box;display:flex;flex-direction:column;gap:14px;padding-bottom:6px}
#wstep .st-gora{display:flex;align-items:center;gap:10px}
#wstep .st-gora img{width:40px;height:40px;border-radius:11px;border:3px solid #3A2A14}
#wstep .st-gora h1{margin:0;font-size:22px;flex:1;color:#FFF6E0;text-shadow:0 3px 0 #3A2A14,1.5px 0 0 #3A2A14,-1.5px 0 0 #3A2A14,0 -1.5px 0 #3A2A14}
#wstep .st-gora .ws-pom{align-self:center}
#wstep .st-witaj{display:flex;align-items:center;gap:6px}
#wstep .st-witaj .ws-kula{height:104px}#wstep .st-witaj .ws-kula .pb-kula{width:96px;height:104px}
#wstep .st-dymek{position:relative;flex:1;background:#FFF6E0;border:3px solid #3A2A14;border-radius:16px;padding:10px 12px;font-weight:800;font-size:15px;line-height:1.35}
#wstep .st-dymek::before{content:"";position:absolute;left:-11px;top:50%;margin-top:-8px;border:8px solid transparent;border-right-color:#3A2A14;border-left:0}
#wstep .st-graj{min-height:62px;font-size:21px}
#wstep .st-pole{min-width:0;background:#FFF6E0;border:4px solid #3A2A14;border-radius:20px;box-shadow:0 5px 0 #3A2A14;padding:14px 14px 16px}
#wstep .st-pole h2{font-family:Bungee,BungeeZ,Rubik,sans-serif;font-weight:400;font-size:19px;line-height:1.15;margin:0 0 4px}
#wstep .st-pole>p{font-size:14px;font-weight:600;color:#6B5A3C;margin-bottom:6px}
#wstep .st-pd{background:linear-gradient(160deg,#E4F4D8,#C9E9B6)}
#wstep .st-pd .ws-dalej{min-height:50px;font-size:16px;margin-top:12px}
#wstep .st-wiecej{display:flex;align-items:center;justify-content:center;gap:6px;min-height:46px;margin-top:10px;border:3px solid #3A2A14;border-radius:14px;background:#fff;font-weight:900;font-size:14.5px;text-decoration:none}
#wstep .st-jak{border:0;background:none;font-weight:800;font-size:15px;text-decoration:underline;min-height:44px}
@media (min-width:900px){
 #wstep .st{width:min(960px,100%);display:grid;grid-template-columns:1fr 1fr;gap:16px 20px;align-items:start}
 #wstep .st-gora,#wstep .st-witaj,#wstep .st-graj,#wstep .st-jak{grid-column:1/-1}
 #wstep .st-graj{justify-self:center;width:420px}
 #wstep .ws-gry{grid-template-columns:1fr 1fr 1fr}
 #wstep .st-gry{grid-column:2;grid-row:4/span 2}
}
@media (max-width:359px){#wstep .ws-gry{grid-template-columns:1fr}#wstep .st-gora h1{font-size:17px}#wstep .st-gora img{width:34px;height:34px}#wstep .ws-pom{padding:0 6px}}
@media (max-height:640px){#wstep .ws-kula{height:92px}#wstep .ws-kula .pb-kula{width:86px;height:92px}#wstep .ws-srodek{gap:10px}#wstep .ws-karta{padding:14px 16px;min-height:416px}#wstep h1{font-size:21px}}
@media (prefers-reduced-motion:reduce){#wstep *{animation:none!important;transition:none!important}}`;
 const DOBRA="Gdynia",MIASTA=["Kraków","Gdynia","Łódź"];
 // gry na ekranach wstępu: [ikona, nazwa, jednym zdaniem, adres]
 const GRY=[["🗺️","Gdzie to jest?","wskaż miasto na mapie","gdzie.html"],["🛰️","Z lotu ptaka","poznaj miasto z góry","zdjecie.html"],["🛡️","Jaki to herb?","herby gmin i miast","herb.html"],
  ["🚗","Tablice","skąd jest ta rejestracja","tablice.html"],["✂️","Kształt powiatu","poznaj go po konturze","ksztalt.html?rodzaj=p"],["⏱️","Miasta na czas","wypisz jak najwięcej","miasta.html"],
  ["⚡","Szybki strzał","prawda czy fałsz, 60 s","strzal.html"],["🔗","Łańcuch gmin","od ostatniej litery","lancuch.html"],["🌊","Nad jaką rzeką?","miasta i ich rzeki","rzeki.html"],
  ["⚖️","Więcej czy mniej?","która gmina ma więcej","wiecej.html"],["🃏","Karta w ciemno","pojedynek Twoimi kartami","karta-w-ciemno.html"],["🧠","Memory","znajdź pary","memory.html"]];
 const gry=(n,link)=>'<div class="ws-gry">'+GRY.slice(0,n).map((g,i)=>(link?'<a class="ws-gra" href="'+g[3]+'"':'<div class="ws-gra"')+' style="--i:'+i+'"><span aria-hidden="true">'+g[0]+'</span><div><b>'+g[1]+'</b><small>'+g[2]+'</small></div>'+(link?'</a>':'</div>')).join("")+'</div>';
 // mała mapa Podboju: heksy jak powiaty; zielone (Twoje) rozchodzą się po sąsiadach, czerwone i niebieskie należą do innych graczy
 function mapaPodboju(){
  const R=17,w=R*Math.sqrt(3),pola=[],ZIEL={"3,2":0,"4,2":1,"3,3":1,"2,2":2,"4,3":2,"3,1":2,"5,2":3,"2,3":3},CZER=["6,1","6,2","7,1","7,2","6,3"],NIEB=["0,3","1,3","0,4","1,4"];
  for(let r=0;r<6;r++)for(let c=0;c<8;c++){
   if((r===0&&(c<2||c>5))||(r===5&&(c<1||c>5))||(c===7&&r>3))continue;
   const x=22+c*w+(r%2?w/2:0),y=22+r*R*1.5,k=c+","+r;
   const pkt=[0,1,2,3,4,5].map(i=>{const a=Math.PI/180*(60*i-30);return (x+R*Math.cos(a)).toFixed(1)+","+(y+R*Math.sin(a)).toFixed(1);}).join(" ");
   const kl=k in ZIEL?"h z":CZER.includes(k)?"h r":NIEB.includes(k)?"h n":"h";
   pola.push('<polygon class="'+kl+'" points="'+pkt+'"'+(k in ZIEL?' style="--d:'+ZIEL[k]+'"':'')+'/>');
  }
  return '<svg class="ws-pd" viewBox="0 0 290 190" role="img" aria-label="Mapa Podboju: Twoje zielone powiaty rosną od jednego pola">'+pola.join("")
   +'<text class="kr" x="'+(22+3*w+w/2-5).toFixed(1)+'" y="'+(22+2*R*1.5+5)+'">★</text></svg>';
 }
 const PODBOJ='<ol class="ws-kroki"><li><div><b>Stuknij powiat</b> na mapie. Dostaniesz 8 pytań o ten powiat i okolice, 20 sekund na każde.</div></li>'
  +'<li><div><b>5 dobrych odpowiedzi</b> i wolny powiat jest Twój. Kolejne muszą graniczyć z Twoimi.</div></li>'
  +'<li><div><b>Twój wynik to obrona.</b> Sąsiad przejmie powiat, jeśli zdobędzie więcej. 8 z 8 to twierdza.</div></li>'
  +'<li><div><b>Powiaty dają monety</b> co godzinę. Kupisz za nie ataki i tarcze. Całe województwo to korona wojewody 👑</div></li></ol>';
 const MENU='<div class="ws-menu"><div><i>🪜</i><span><b>Plansza</b>poziomy z gwiazdkami, krok po kroku przez Polskę</span></div><div><i>📅</i><span><b>Codzienne</b>wyzwanie dnia i gry na dziś</span></div>'
  +'<div><i>🏆</i><span><b>Znajomi</b>ranking i pojedynki</span></div><div><i>🎮</i><span><b>Gry</b>wszystkie gry, Podbój Polski i własna gra</span></div>'
  +'<div><i>🙂</i><span><b>Profil</b>wyniki, karty gmin i ustawienia</span></div><div><i><img src="mapapolski.svg?v=1" alt=""></i><span><b>mapapolski.com</b>każda gmina na mapie, z danymi i opowieściami</span></div></div>';
 let box=null,nr=0,opcje={},reszta=[];
 const q=s=>box.querySelector(s);
 const kula=mina=>{const e=q(".ws-kula");if(e)e.innerHTML=window.PB?PB.svg(mina):"";};
 const EKRANY=[
  ()=>{kula("radosc");return '<div style="margin:auto 0"><h1 tabindex="-1">Cześć! Jak dobrze znasz Polskę?</h1><p>PolskoZnawca to gra o miastach, gminach, herbach i rzekach. Odpowiadasz na krótkie pytania i z&nbsp;każdą rundą wiesz więcej.</p></div>';},
  ()=>{kula("zwykla");return '<h1 tabindex="-1">Spróbuj od razu</h1><p>Które miasto leży nad morzem?</p><div class="ws-odp">'+MIASTA.map(m=>'<button type="button" data-m="'+m+'">'+m+'</button>').join("")+'</div><p class="ws-wynik" role="status"></p>';},
  ()=>{kula("radosc");return '<h1 tabindex="-1">Ponad 25 gier</h1><p>Mapy, herby, tablice, kształty i gry na czas. Oto kilka z nich:</p>'+gry(8)+'<p class="ws-gdzie">Wszystkie są w zakładce <b>Gry</b> 🎮 w dolnym menu.</p>';},
  ()=>{kula("mrugniecie");return '<h1 tabindex="-1">Podbój Polski</h1><p>Gra z innymi graczami o 380 powiatów.</p>'+mapaPodboju()+PODBOJ;},
  ()=>{kula("zwykla");return '<h1 tabindex="-1">Gdzie co jest</h1>'+MENU;},
  ()=>{kula("mrugniecie");return '<h1 tabindex="-1">Co tu na Ciebie czeka</h1><ul><li><span aria-hidden="true">⭐</span><div><b>Gwiazdki</b>otwierają kolejne poziomy na planszy</div></li><li><span aria-hidden="true">🃏</span><div><b>Karty gmin</b>zbierasz je, gdy dobrze odpowiadasz</div></li><li><span aria-hidden="true">📅</span><div><b>Wyzwanie dnia</b>codziennie osiem nowych pytań</div></li></ul>';}];
 function ekran(i){
  nr=i;const ost=i===EKRANY.length-1;
  q(".ws-karta").outerHTML='<div class="ws-karta"></div>';
  q(".ws-karta").innerHTML=EKRANY[i]()+'<div class="ws-dol"><button type="button" class="ws-dalej"'+(i===1?" disabled":"")+'>'+(ost?(opcje.koniec||"Gramy!"):"Dalej")+'</button></div>';
  box.querySelectorAll(".ws-kropki i").forEach((k,n)=>k.classList.toggle("akt",n===i));
  box.scrollTop=0;q("h1").focus({preventScroll:true});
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
 function otworz(etykieta,klasa){
  if(window.PB)PB.styl();
  if(!document.getElementById("wstep-styl")){const s=document.createElement("style");s.id="wstep-styl";s.textContent=CSS;document.head.appendChild(s);}
  box=document.createElement("section");box.id="wstep";if(klasa)box.className=klasa;box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label",etykieta);
  reszta=[...document.body.children].filter(e=>!e.inert&&e.tagName!=="SCRIPT");reszta.forEach(e=>{e.inert=true;});
  document.body.appendChild(box);document.addEventListener("keydown",klawisz);
 }
 function pokaz(o){
  if(box)return;opcje=o||{};
  otworz("Jak grać");
  box.innerHTML='<button type="button" class="ws-pom">Pomiń</button><div class="ws-srodek"><div class="ws-kula"></div><div class="ws-karta"></div><div class="ws-kropki" aria-hidden="true">'+EKRANY.map(()=>"<i></i>").join("")+'</div></div>';
  box.addEventListener("click",e=>{
   const m=e.target.closest("[data-m]");
   if(m)odpowiedz(m);else if(e.target.closest(".ws-pom"))zamknij();
   else if(e.target.closest(".ws-dalej"))nr===EKRANY.length-1?zamknij():ekran(nr+1);
  });
  ekran(opcje.od||0);
 }
 // ekran startowy: co dziś zagrać, jak działa Podbój i gdzie szukać reszty
 function start(o){
  if(box)return;opcje=o||{};
  otworz("PolskoZnawca: ekran startowy","ws-start");
  box.innerHTML='<div class="st"><div class="st-gora"><img src="icon.svg?v=15" alt=""><h1 tabindex="-1">PolskoZnawca</h1><button type="button" class="ws-pom">Pomiń</button></div>'
   +'<div class="st-witaj"><div class="ws-kula"></div><p class="st-dymek">Cześć! W co dziś gramy? Plansza czeka, a w Podboju trwa walka o powiaty.</p></div>'
   +'<button type="button" class="ws-dalej st-graj" data-graj>Graj dalej</button>'
   +'<section class="st-pole st-pd"><h2>Podbój Polski</h2><p>Zdobywaj powiaty i broń ich przed innymi graczami.</p>'+mapaPodboju()+PODBOJ+'<a class="ws-dalej" href="podboj.html">Graj w Podbój</a></section>'
   +'<section class="st-pole st-gry"><h2>Więcej gier</h2><p>Stuknij i graj od razu.</p>'+gry(12,true)+'<a class="st-wiecej" href="gry.html">Wszystkie gry: zakładka Gry 🎮 ›</a></section>'
   +'<section class="st-pole"><h2>Gdzie co jest</h2>'+MENU+'</section>'
   +'<button type="button" class="st-jak" data-jak>Jak grać, od początku</button></div>';
  kula("radosc");
  box.addEventListener("click",e=>{
   if(e.target.closest(".ws-pom,[data-graj]"))zamknij();
   else if(e.target.closest("[data-jak]")){zamknij();pokaz({koniec:"Wracam do gry"});}
  });
  q("[data-graj]").focus({preventScroll:true});
 }
 return {pokaz,start};
})();
