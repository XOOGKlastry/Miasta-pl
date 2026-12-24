/* Wstęp i ekran startowy gry.
   Wstep.pokaz({po, koniec, od}) – kilka krótkich ekranów dla nowego gracza (woła go PK.plansza z pierwsze-kroki.js):
     1. maskotka mówi, o co chodzi, 2. próbne pytanie, 3. jakie są gry, 4. Codzienne, 5. Podbój Polski, 6. gdzie co jest w menu, 7. co się tu zbiera.
     Ponownie: Profil → „Jak grać” (index.html?wstep=1). po(): co zrobić po ostatnim ekranie albo „Pomiń”.
   Wstep.start() – ekran startowy dla gracza, który już grał: raz na wejście do aplikacji (PK.plansza pilnuje, kiedy).
     Graj dalej, najpierw przegląd gier, potem Codzienne, nowy tryb Podbój Polski (zasady rozwijane) i mapa menu. */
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
#wstep .ws-pd{position:relative;margin:4px auto 8px;max-width:420px;background:#CFE8F5;border:3px solid #3A2A14;border-radius:16px;overflow:hidden}
#wstep .ws-pd svg{display:block;width:100%;height:auto;aspect-ratio:300/230}
#wstep .ws-pd .p{fill:#F6EBD0;stroke:#C2AB7E;stroke-width:.5;vector-effect:non-scaling-stroke;transition:fill .45s}
#wstep .ws-pd .wj{fill:none;stroke:#8C7650;stroke-width:1.1;vector-effect:non-scaling-stroke}
#wstep .ws-pd .kr{fill:none;stroke:#3A2A14;stroke-width:1.8;vector-effect:non-scaling-stroke}
#wstep .ws-pd .o1{fill:#3DBE6E}#wstep .ws-pd .o2{fill:#E8584A}#wstep .ws-pd .o3{fill:#4A86E0}#wstep .ws-pd .o4{fill:#A57BE0}#wstep .ws-pd .o5{fill:#F2A33A}#wstep .ws-pd .o6{fill:#2BB5B0}
#wstep .ws-pd .bl{animation:wsBl .7s ease-out}
@keyframes wsBl{0%{fill:#fff}}
#wstep .ws-pd text{font-family:Rubik,RubikZ,sans-serif;font-weight:900;fill:#3A2A14;paint-order:stroke;stroke:#fff;stroke-width:2.5px;stroke-linejoin:round;text-anchor:middle;dominant-baseline:central}
#wstep .ws-pd .zn{opacity:0;transition:opacity .4s}#wstep .ws-pd .zn.on{opacity:1;animation:wsZn .6s cubic-bezier(.3,1.6,.5,1)}
@keyframes wsZn{from{transform:scale(.2);transform-box:fill-box;transform-origin:center}}
#wstep .ws-pd-pod{margin:0;background:#FFF6E0;border-top:3px solid #3A2A14;padding:7px 10px;font-size:13.5px;font-weight:800;line-height:1.3;text-align:center;min-height:2.6em;display:grid;place-items:center;transition:opacity .25s}
#wstep .ws-pd-leg{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 12px;margin:0 0 8px;font-size:12.5px;font-weight:800}
#wstep .ws-pd-leg i{display:inline-block;width:12px;height:12px;border-radius:4px;border:2px solid #3A2A14;vertical-align:-2px;margin-right:4px}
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
#wstep .st-nowy{display:inline-block;margin-bottom:6px;padding:3px 10px;border:2.5px solid #3A2A14;border-radius:999px;background:#F5B82E;font-weight:900;font-size:12.5px}
#wstep .st-zas summary{min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;font-weight:900;font-size:14.5px;cursor:pointer;list-style:none;border:3px solid #3A2A14;border-radius:14px;background:#fff}
#wstep .st-zas summary::-webkit-details-marker{display:none}#wstep .st-zas summary::after{content:"";width:8px;height:8px;border:solid #3A2A14;border-width:0 3px 3px 0;transform:translateY(-2px) rotate(45deg);transition:transform .2s}#wstep .st-zas[open] summary::after{transform:translateY(2px) rotate(225deg)}#wstep .st-zas[open] ol{margin-top:8px}
#wstep .st-cdz{background:linear-gradient(160deg,#FFF3D6,#FFE2A8)}
#wstep .ws-gry.ws-cdz{grid-template-columns:1fr 1fr!important}
#wstep .st-wiecej{display:flex;align-items:center;justify-content:center;gap:6px;min-height:46px;margin-top:10px;border:3px solid #3A2A14;border-radius:14px;background:#fff;font-weight:900;font-size:14.5px;text-decoration:none}
#wstep .st-jak{border:0;background:none;font-weight:800;font-size:15px;text-decoration:underline;min-height:44px}
@media (min-width:900px){
 #wstep .st{width:min(960px,100%);display:grid;grid-template-columns:1fr 1fr;gap:16px 20px;align-items:start}
 #wstep .st-gora,#wstep .st-witaj,#wstep .st-graj,#wstep .st-jak{grid-column:1/-1}
 #wstep .st-graj{justify-self:center;width:420px}
 #wstep .st-gry{grid-column:1/-1}#wstep .ws-gry{grid-template-columns:repeat(4,1fr)}
 #wstep .st-pd{grid-row:span 2}
}
@media (max-width:359px){#wstep .ws-gry{grid-template-columns:1fr}#wstep .st-gora h1{font-size:17px}#wstep .st-gora img{width:34px;height:34px}#wstep .ws-pom{padding:0 6px}}
@media (max-height:640px){#wstep .ws-kula{height:92px}#wstep .ws-kula .pb-kula{width:86px;height:92px}#wstep .ws-srodek{gap:10px}#wstep .ws-karta{padding:14px 16px;min-height:416px}#wstep h1{font-size:21px}}
@media (prefers-reduced-motion:reduce){#wstep *{animation:none!important;transition:none!important}}`;
 const DOBRA="Gdynia",MIASTA=["Kraków","Gdynia","Łódź"];
 // gry na ekranach wstępu: [ikona, nazwa, jednym zdaniem, adres]
 const GRY=[["🗺️","Gdzie to jest?","wskaż miasto na mapie","gdzie.html"],["🛰️","Z lotu ptaka","poznaj miasto z góry","zdjecie.html"],["🛡️","Jaki to herb?","herby gmin i miast","herb.html"],
  ["🖍️","Konturówka","rzeki i góry na szkolnej tablicy","konturowka.html"],["🚗","Tablice","skąd jest ta rejestracja","tablice.html"],["✂️","Kształt powiatu","poznaj go po konturze","ksztalt.html?rodzaj=p"],["⏱️","Miasta na czas","wypisz jak najwięcej","miasta.html"],
  ["⚡","Szybki strzał","prawda czy fałsz, 60 s","strzal.html"],["🔗","Łańcuch gmin","od ostatniej litery","lancuch.html"],["🌊","Nad jaką rzeką?","miasta i ich rzeki","rzeki.html"],
  ["⚖️","Więcej czy mniej?","która gmina ma więcej","wiecej.html"],["🃏","Karta w ciemno","pojedynek Twoimi kartami","karta-w-ciemno.html"],["🧠","Memory","znajdź pary","memory.html"]];
 const gry=(n,link)=>'<div class="ws-gry">'+GRY.slice(0,n).map((g,i)=>(link?'<a class="ws-gra" href="'+g[3]+'"':'<div class="ws-gra"')+' style="--i:'+i+'"><span aria-hidden="true">'+g[0]+'</span><div><b>'+g[1]+'</b><small>'+g[2]+'</small></div>'+(link?'</a>':'</div>')).join("")+'</div>';
 // mapa Podboju: prawdziwe powiaty (podboj-mini.json), krótka animacja jednej rozgrywki
 const PD_ZIEL=["2477"],PD_ROZ=["2410","2414","2469","2408"],PD_SKARB=["2402","2461"];
 const PD_GRACZE={o2:["2405","2472","2412","2479","2413","2478","2466"],o3:["1661","1609","1607","1605","1608"],o4:["1465","1418","1432","1421","1412","1408","1434","1417"],o5:["2261","2215","2205"],o6:["3064","3021"]};
 let PDJ=null,pdT=[];
 const pdCzysc=()=>{pdT.forEach(clearTimeout);pdT=[];};
 function mapaPodboju(){
  return '<div class="ws-pd" data-pd><svg viewBox="0 0 300 230" role="img" aria-label="Mapa Podboju Polski: powiaty w kolorach graczy"></svg><p class="ws-pd-pod" aria-hidden="true">Wczytywanie mapy Polski…</p></div>'
   +'<p class="ws-pd-leg" aria-hidden="true"><span><i style="background:#3DBE6E"></i>Ty</span><span><i style="background:#E8584A"></i>rywale</span><span>★ twierdza</span><span>👑 wojewoda</span><span>💰 skarb</span></p>';
 }
 async function ozywPodboj(){
  const el=box&&box.querySelector("[data-pd]");if(!el)return;pdCzysc();
  try{PDJ=PDJ||await (await fetch("podboj-mini.json?v=1")).json();}catch(e){el.querySelector("p").textContent="Zdobywaj powiaty i broń ich przed innymi graczami.";return;}
  if(!el.isConnected)return;
  const svg=el.querySelector("svg"),pod=el.querySelector("p"),D=PDJ,by={};D.p.forEach(p=>by[p.k]=p);
  svg.innerHTML=D.p.map(p=>'<path class="p" data-k="'+p.k+'" d="'+p.d+'"/>').join("")+'<path class="wj" d="'+D.woj+'"/><path class="kr" d="'+D.kraj+'"/><g class="tx"></g>';
  const pole=k=>svg.querySelector('[data-k="'+k+'"]'),tx=svg.querySelector(".tx");
  const daj=(k,o,blysk)=>{const e=pole(k);if(!e)return;e.setAttribute("class","p "+o+(blysk?" bl":""));};
  const znak=(k,t,id,dy)=>{const p=by[k];if(!p)return;tx.insertAdjacentHTML("beforeend",'<text class="zn" data-z="'+id+'" x="'+p.c[0]+'" y="'+(p.c[1]+(dy||0))+'">'+t+'</text>');};
  const pokazZ=(id,on)=>{const e=tx.querySelector('[data-z="'+id+'"]');if(e)e.classList.toggle("on",on);};
  const wojC=(()=>{const l=D.p.filter(p=>p.k.startsWith("16"));return l.reduce((a,p)=>[a[0]+p.c[0]/l.length,a[1]+p.c[1]/l.length],[0,0]);})();
  let vb=[0,0,300,230],anim=0;
  const rozm=()=>{const f=vb[2]*.045;tx.querySelectorAll("text").forEach(t=>t.style.fontSize=f+"px");};
  const kadr=(cel,ms)=>{cancelAnimationFrame(anim);const od=vb.slice(),t0=performance.now(),ruch=!matchMedia("(prefers-reduced-motion: reduce)").matches;
   const krok=t=>{const u=ruch?Math.min(1,(t-t0)/ms):1,e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;vb=od.map((v,i)=>v+(cel[i]-v)*e);svg.setAttribute("viewBox",vb.map(v=>v.toFixed(2)).join(" "));rozm();if(u<1)anim=requestAnimationFrame(krok);};anim=requestAnimationFrame(krok);};
  const wokol=(lista,m)=>{let b=[1e9,1e9,-1e9,-1e9];lista.forEach(k=>{const c=by[k].c;b=[Math.min(b[0],c[0]),Math.min(b[1],c[1]),Math.max(b[2],c[0]),Math.max(b[3],c[1])];});
   let w=b[2]-b[0]+2*m,h=b[3]-b[1]+2*m;if(w/h<300/230)w=h*300/230;else h=w*230/300;return [(b[0]+b[2])/2-w/2,(b[1]+b[3])/2-h/2,w,h];};
  const CALA=[0,-(230-D.H)/2,300,230],SL=wokol(["2477","2469","2461","2408","2414"],14),SLO=wokol(D.p.filter(p=>p.k.startsWith("16")).map(p=>p.k).concat(["2477","2461"]),8);
  const NAPISY=[[0,"Każdy kolor to inny gracz. Walka idzie o 380 powiatów."],[2300,"Zaczynasz od jednego powiatu: 8 pytań, 5 dobrych i jest Twój."],[4700,"Każdy kolejny musi graniczyć z Twoimi."],
   [7300,"8 z 8 to twierdza ★. Zwykły atak już jej nie zdobędzie."],[9600,"Rywal zabierze powiat, jeśli odpowie lepiej niż Ty."],[12000,"Całe województwo to korona wojewody 👑 i podwójne monety."],
   [14800,"Skarb tygodnia 💰: monety i paczka kart do Twojego albumu 🃏"],[17600,"Powiaty co godzinę dają monety na ataki i tarcze 🛡️"]];
  const start=()=>{
   pdCzysc();tx.innerHTML="";D.p.forEach(p=>daj(p.k,""));Object.entries(PD_GRACZE).forEach(([o,l])=>l.forEach(k=>daj(k,o)));
   znak("2477","★","tw");znak("2461","💰","sk",-6);znak("2461","🃏","ka",8);tx.insertAdjacentHTML("beforeend",'<text class="zn" data-z="kr" x="'+wojC[0].toFixed(1)+'" y="'+wojC[1].toFixed(1)+'">👑</text>');
   pokazZ("sk",true);vb=CALA.slice();svg.setAttribute("viewBox",vb.join(" "));rozm();
   const T=(ms,fn)=>pdT.push(setTimeout(()=>{if(!el.isConnected){pdCzysc();return;}fn();},ms));
   NAPISY.forEach(([ms,t])=>T(ms,()=>{pod.textContent=t;}));
   T(2300,()=>{kadr(SL,1300);daj("2477","o1",1);});
   PD_ROZ.forEach((k,i)=>T(4900+i*520,()=>daj(k,"o1",1)));
   T(7300,()=>pokazZ("tw",true));
   T(9800,()=>daj("2408","o2",1));
   T(12000,()=>{kadr(SLO,1100);D.p.filter(p=>p.k.startsWith("16")).forEach((p,i)=>T(i*110,()=>daj(p.k,"o3",1)));});
   T(13400,()=>pokazZ("kr",true));
   T(14800,()=>{kadr(SL,1000);PD_SKARB.forEach((k,i)=>T(500+i*700,()=>daj(k,"o1",1)));});
   T(16100,()=>{pokazZ("sk",false);pokazZ("ka",true);});
   T(17600,()=>kadr(CALA,1300));
   T(21500,start);
  };
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){
   Object.entries(PD_GRACZE).forEach(([o,l])=>l.forEach(k=>daj(k,o)));PD_ZIEL.concat(PD_ROZ,PD_SKARB).forEach(k=>daj(k,"o1"));daj("2408","o2");D.p.filter(p=>p.k.startsWith("16")).forEach(p=>daj(p.k,"o3"));
   znak("2477","★","tw");tx.insertAdjacentHTML("beforeend",'<text class="zn on" x="'+wojC[0].toFixed(1)+'" y="'+wojC[1].toFixed(1)+'">👑</text>');pokazZ("tw",true);
   svg.setAttribute("viewBox",CALA.join(" "));vb=CALA;rozm();pod.textContent="Twoje powiaty są zielone, rywali w innych kolorach.";return;}
  start();
 }
 const PODBOJ='<ol class="ws-kroki"><li><div><b>Stuknij powiat</b> na mapie Polski. Dostaniesz 8 pytań o ten powiat i okolice, 20 sekund na każde.</div></li>'
  +'<li><div><b>5 dobrych odpowiedzi</b> i wolny powiat jest Twój. Kolejne muszą graniczyć z Twoimi.</div></li>'
  +'<li><div><b>Twój wynik to obrona.</b> Rywal przejmie powiat, jeśli zdobędzie więcej. 8 z 8 to twierdza ★: zostaje już tylko pojedynek.</div></li>'
  +'<li><div><b>Nagrody:</b> powiaty co godzinę dają monety na ataki i tarcze, całe województwo to korona wojewody 👑, a skarby tygodnia 💰 dają paczki kart do albumu.</div></li></ol>';
 const CODZ=[["🎯","Wyzwanie dnia","8 pytań, jedna próba","wyzwanie.html"],["🏙️","Miasto dnia","kontur w 6 próbach","szostka.html"],["🌡️","Gmina dnia","ciepło-zimno","cieplo.html"],["🧭","Trasa dnia","przez sąsiednie powiaty","trasa.html"]];
 const codz=link=>'<div class="ws-gry ws-cdz">'+CODZ.map((g,i)=>(link?'<a class="ws-gra" href="'+g[3]+'"':'<div class="ws-gra"')+' style="--i:'+i+'"><span aria-hidden="true">'+g[0]+'</span><div><b>'+g[1]+'</b><small>'+g[2]+'</small></div>'+(link?'</a>':'</div>')).join("")+'</div>';
 const CODZ_TXT='<p>Co dzień cztery nowe zagadki, te same dla wszystkich graczy. Za każdą ukończoną dostajesz paczkę z kartą gminy, a kolejne dni z rzędu budują Twoją serię 🔥</p>';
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
  ()=>{kula("radosc");return '<h1 tabindex="-1">Codzienne</h1>'+CODZ_TXT+codz(false)+'<p class="ws-gdzie">Znajdziesz je w zakładce <b>Codzienne</b> 📅 w dolnym menu.</p>';},
  ()=>{kula("mrugniecie");return '<h1 tabindex="-1">Podbój Polski</h1><p>Osobny tryb: gra z innymi graczami o 380 powiatów na mapie Polski.</p>'+mapaPodboju()+PODBOJ;},
  ()=>{kula("zwykla");return '<h1 tabindex="-1">Gdzie co jest</h1>'+MENU;},
  ()=>{kula("mrugniecie");return '<h1 tabindex="-1">Co tu na Ciebie czeka</h1><ul><li><span aria-hidden="true">⭐</span><div><b>Gwiazdki</b>otwierają kolejne poziomy na planszy</div></li><li><span aria-hidden="true">🃏</span><div><b>Karty gmin</b>z gier, paczek z codziennych zagadek i skarbów Podboju; album jest w Profilu</div></li><li><span aria-hidden="true">📅</span><div><b>Wyzwanie dnia</b>codziennie osiem nowych pytań</div></li></ul>';}];
 function ekran(i){
  nr=i;const ost=i===EKRANY.length-1;
  q(".ws-karta").outerHTML='<div class="ws-karta"></div>';
  q(".ws-karta").innerHTML=EKRANY[i]()+'<div class="ws-dol"><button type="button" class="ws-dalej"'+(i===1?" disabled":"")+'>'+(ost?(opcje.koniec||"Gramy!"):"Dalej")+'</button></div>';
  box.querySelectorAll(".ws-kropki i").forEach((k,n)=>k.classList.toggle("akt",n===i));
  box.scrollTop=0;q("h1").focus({preventScroll:true});ozywPodboj();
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
  if(!box)return;const po=opcje.po;pdCzysc();box.remove();box=null;reszta.forEach(e=>{e.inert=false;});reszta=[];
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
 // ekran startowy: jakie są gry, co dziś zagrać, dopiero potem Podbój i mapa menu
 function start(o){
  if(box)return;opcje=o||{};
  otworz("PolskoZnawca: ekran startowy","ws-start");
  box.innerHTML='<div class="st"><div class="st-gora"><img src="icon.svg?v=15" alt=""><h1 tabindex="-1">PolskoZnawca</h1><button type="button" class="ws-pom">Pomiń</button></div>'
   +'<div class="st-witaj"><div class="ws-kula"></div><p class="st-dymek">Cześć! W co dziś gramy? Wybierz grę albo wróć na planszę.</p></div>'
   +'<button type="button" class="ws-dalej st-graj" data-graj>Graj dalej</button>'
   +'<section class="st-pole st-gry"><h2>Jakie są gry</h2><p>Mapy, herby, tablice, rzeki i gry na czas. Stuknij i graj.</p>'+gry(8,true)+'<a class="st-wiecej" href="gry.html">Wszystkie gry 🎮 ›</a></section>'
   +'<section class="st-pole st-cdz"><h2>Codzienne</h2>'+CODZ_TXT+codz(true)+'<a class="st-wiecej" href="codzienne.html">Zakładka Codzienne 📅 ›</a></section>'
   +'<section class="st-pole st-pd"><span class="st-nowy">Nowy tryb</span><h2>Podbój Polski</h2><p>Zdobywaj powiaty na mapie i broń ich przed innymi graczami.</p>'+mapaPodboju()+'<details class="st-zas"><summary>Jak to działa</summary>'+PODBOJ+'</details><a class="ws-dalej" href="podboj.html">Graj w Podbój</a></section>'
   +'<section class="st-pole"><h2>Gdzie co jest</h2>'+MENU+'</section>'
   +'<button type="button" class="st-jak" data-jak>Jak grać, od początku</button></div>';
  kula("radosc");ozywPodboj();
  box.addEventListener("click",e=>{
   if(e.target.closest(".ws-pom,[data-graj]"))zamknij();
   else if(e.target.closest("[data-jak]")){zamknij();pokaz({koniec:"Wracam do gry"});}
  });
  q("[data-graj]").focus({preventScroll:true});
 }
 return {pokaz,start};
})();
