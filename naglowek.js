/* Stała belka gry. HTML zawiera wspólną markę, kolekcję i licznik 50/50;
   skrypt jedynie podpina sklep oraz aktualizuje saldo / odznakę Rankingu. */
(function(){
  if(window.PA_OFFLINE_KINGDOM)return;
  function dodaj(){
    // Starszy cache może jeszcze mieć duplikat rankingu; nowy HTML go nie zawiera.
    document.querySelectorAll("body header .zp-ng.puchar").forEach(a=>a.remove());
    przypnijSklep();
    odznakaDnia();
  }
  // Odznaka zadania dnia na zakładce Codzienne; tylko gdy dzisiejsza runda nie jest ukończona.
  function odznakaDnia(){
    const a=document.querySelector('nav.dol a[data-n="codzienne"]');if(!a)return;
    const d=new Date(),k=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    let wykonane=false;try{wykonane=!!JSON.parse(localStorage.getItem("dzis-"+k)||"null")?.done;}catch(e){}
    const dostepne=!a.classList.contains("pk-zamk")&&(!window.PK||window.PK.odkryte("codzienne"));
    let b=a.querySelector(".zp-dzien");
    if(wykonane||!dostepne){if(b)b.remove();a.setAttribute("aria-label","Codzienne");return;}
    if(!b){b=document.createElement("span");b.className="zp-dzien";b.setAttribute("aria-hidden","true");b.textContent="!";a.appendChild(b);}
    a.setAttribute("aria-label","Codzienne · Wyzwanie dnia czeka");
  }
  // Dzięki temu jeden odnośnik Ranking obejmuje ranking i skrzynkę wiadomości.
  function odznaka(n){
    const p=document.querySelector('nav.dol a[data-n="znajomi"]');if(!p)return;
    n=Math.max(0,Number(n)||0);let b=p.querySelector(".zp-wiad");
    if(!n){if(b)b.remove();p.setAttribute("aria-label","Ranking");p.href="ranking.html";return;}
    if(!b){b=document.createElement("span");b.className="zp-wiad";p.appendChild(b);}
    b.textContent=n>9?"9+":n;p.setAttribute("aria-label","Ranking, nowe wiadomości: "+n);
    p.href="ranking.html";
  }
  // wspólne wywołanie funkcji bazy jako ten gracz (urządzenie albo konto)
  async function rpc(fn,body){
    const prof=JSON.parse(localStorage.getItem("ranking-profile")||"{}"),u=JSON.parse(localStorage.getItem("ranking-urzadzenie")||"null");
    if(!prof.nick||!u||!u.id)return undefined;
    if(!window.ONLINE_CONFIG)await new Promise(ok=>{const s=document.createElement("script");s.src="online-config.js";s.onload=s.onerror=ok;document.head.appendChild(s);});
    const cfg=window.ONLINE_CONFIG||{};if(!cfg.url||!cfg.key)return undefined;
    let tok=null;try{const s=JSON.parse(localStorage.getItem("online-session")||"null");if(s&&s.expires_at>Date.now()+60000)tok=s.access_token;}catch(e){}
    const r=await fetch(cfg.url+"/rest/v1/rpc/"+fn,{method:"POST",headers:{apikey:cfg.key,"Content-Type":"application/json",...(tok?{Authorization:"Bearer "+tok}:{})},body:JSON.stringify({p_device:u.id,p_token:u.sekret,...(body||{})})});
    const d=await r.json().catch(()=>null);if(!r.ok)throw Error(d&&d.message||"Błąd połączenia");return d;
  }
  async function sprawdzWiadomosci(){
    try{
      if(/ranking\.html/.test(location.pathname))return;
      const c=JSON.parse(sessionStorage.getItem("wiad-nieprz")||"null");
      if(c&&Date.now()-c.t<90000){odznaka(c.n);return;}
      const n=await rpc("unread_count");if(n===undefined)return;
      sessionStorage.setItem("wiad-nieprz",JSON.stringify({n:+n||0,t:Date.now()}));odznaka(+n||0);
    }catch(e){}
  }

  /* ---- walki na żywo: obecność (co 20 s) i zaproszenia na każdym ekranie ---- */
  const wWalce=()=>/wyzwanie\.html/.test(location.pathname)&&/tryb=walka/.test(location.search);
  const odrzucone=new Set();let pingT=null,okno=null;
  const escN=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  function stylWalki(){
    if(document.getElementById("zp-walka-styl"))return;
    const s=document.createElement("style");s.id="zp-walka-styl";
    s.textContent=".zp-zapr{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);transform:translateX(-50%);z-index:8000;width:min(92vw,400px);box-sizing:border-box;background:#FFF6E0;border:4px solid #3A2A14;border-radius:20px;box-shadow:0 6px 0 #3A2A14,0 10px 40px rgba(0,0,0,.35);padding:14px;font-family:Rubik,RubikZ,system-ui,sans-serif;color:#3A2A14;animation:zpZapr .35s cubic-bezier(.3,1.3,.4,1)}"
      +"@keyframes zpZapr{from{transform:translate(-50%,120%)}}"
      +".zp-zapr b.t{display:block;font:400 18px/1.15 Bungee,BungeeZ,sans-serif;margin:0 0 4px}"
      +".zp-zapr p{margin:0 0 10px;font-weight:700;font-size:14px}"
      +".zp-zapr .r{display:grid;grid-template-columns:1fr 1fr;gap:8px}"
      +".zp-zapr button{min-height:48px;border-radius:14px;border:3px solid #3A2A14;box-shadow:0 4px 0 #3A2A14;font:800 15px Rubik,RubikZ,sans-serif;color:#3A2A14;background:#fff;cursor:pointer}"
      +".zp-zapr button.tak{background:#F5B82E}"
      +".zp-zapr .czas{height:8px;border-radius:999px;background:#F3E6C4;border:2px solid #3A2A14;overflow:hidden;margin:0 0 10px}"
      +".zp-zapr .czas i{display:block;height:100%;background:#E84A3C;transition:width 1s linear}"
      +"@media (prefers-reduced-motion:reduce){.zp-zapr{animation:none}}";
    document.head.appendChild(s);
  }
  function pokazZaproszenie(z){
    if(okno&&okno.dataset.id===z.id)return;
    if(okno)okno.remove();stylWalki();
    const tryb=(window.PAIkony?.svg(z.mode==="mapa"?"pin":"swords")||"")+(z.mode==="mapa"?" Wyścig na mapie":" Quiz na żywo");
    okno=document.createElement("div");okno.className="zp-zapr";okno.dataset.id=z.id;okno.setAttribute("role","alertdialog");
    okno.innerHTML='<b class="t">'+escN(z.nick)+' wyzywa Cię!</b><p>'+tryb+' · walka na żywo, liczy się do rankingu.</p><div class="czas"><i style="width:'+(100*z.left/60)+'%"></i></div><div class="r"><button type="button" class="nie">Nie teraz</button><button type="button" class="tak">Walczę!</button></div>';
    document.body.appendChild(okno);
    if(navigator.vibrate)try{navigator.vibrate([60,40,60]);}catch(e){}
    const doKiedy=Date.now()+z.left*1000,pasek=okno.querySelector(".czas i"),t=setInterval(()=>{const zost=(doKiedy-Date.now())/1000;pasek.style.width=Math.max(0,100*zost/60)+"%";if(zost<=0){clearInterval(t);if(okno&&okno.dataset.id===z.id){okno.remove();okno=null;}}},1000);
    okno.querySelector(".nie").onclick=async()=>{clearInterval(t);odrzucone.add(z.id);okno.remove();okno=null;try{await rpc("live_respond",{p_id:z.id,p_accept:false});}catch(e){}};
    okno.querySelector(".tak").onclick=async e=>{
      e.target.disabled=true;e.target.textContent="Łączę…";
      try{const st=await rpc("live_respond",{p_id:z.id,p_accept:true});
        if(st==="live"){location.href="wyzwanie.html?tryb=walka&mecz="+encodeURIComponent(z.id);return;}
        okno.querySelector("p").textContent="Zaproszenie wygasło.";setTimeout(()=>{if(okno){okno.remove();okno=null;}},2000);
      }catch(err){okno.querySelector("p").textContent=err.message;e.target.disabled=false;e.target.textContent="Walczę!";}
    };
  }
  function pokazTrwajaca(id){
    if(document.getElementById("zp-trwa")||okno)return;stylWalki();
    const d=document.createElement("div");d.className="zp-zapr";d.id="zp-trwa";
    d.innerHTML='<b class="t">Trwa Twoja walka!</b><p>Rywal na Ciebie czeka.</p><div class="r"><button type="button" class="nie">Zamknij</button><button type="button" class="tak">Wracam</button></div>';
    document.body.appendChild(d);
    d.querySelector(".nie").onclick=()=>d.remove();
    d.querySelector(".tak").onclick=()=>{location.href="wyzwanie.html?tryb=walka&mecz="+encodeURIComponent(id);};
  }
  async function pingWalki(){
    clearTimeout(pingT);
    if(wWalce())return;
    if(!document.hidden){
      try{
        const p=await rpc("live_ping");
        if(p){
          const z=(p.invites||[]).find(x=>!odrzucone.has(x.id));
          if(z)pokazZaproszenie(z);
          else if(p.active)pokazTrwajaca(p.active);
        }
      }catch(e){}
    }
    pingT=setTimeout(pingWalki,20000);
  }

  /* ---- stan konta (monety z Podboju) w nagłówku i sklepik z podpowiedziami 50/50 ---- */
  const fmtM=n=>Number(n||0).toLocaleString("pl-PL");
  let SALDO=null;
  function stylSklepu(){
    if(document.getElementById("zp-sk-styl"))return;
    const s=document.createElement("style");s.id="zp-sk-styl";
    s.textContent=".zp-sk-tlo{position:fixed;inset:0;z-index:7500;background:rgba(30,20,8,.55);display:flex;align-items:flex-end;justify-content:center}"
      +".zp-sk{width:min(100%,460px);box-sizing:border-box;max-height:92vh;overflow-y:auto;background:#FFF6E0;color:#3A2A14;border:4px solid #3A2A14;border-bottom:0;border-radius:22px 22px 0 0;padding:16px 16px calc(env(safe-area-inset-bottom,0px) + 16px);font-family:Rubik,RubikZ,system-ui,sans-serif;animation:zpSk .3s cubic-bezier(.3,1.2,.4,1)}"
      +"@keyframes zpSk{from{transform:translateY(100%)}}"
      +".zp-sk h2{margin:0 0 2px;font:400 20px/1.1 Bungee,BungeeZ,sans-serif}.zp-sk .stan{display:flex;align-items:center;gap:8px;margin:8px 0 4px;font:900 30px/1 Rubik,RubikZ,sans-serif}.zp-sk .stan small{font-size:14px;font-weight:700}"
      +".zp-sk p{margin:6px 0;font-weight:700;font-size:14px;line-height:1.35}.zp-sk .muted{color:#7A5A30;font-size:13px}"
      +".zp-sk .pp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0 6px}"
      +".zp-sk .pp button{min-height:74px;border-radius:14px;border:3px solid #3A2A14;box-shadow:0 4px 0 #3A2A14;background:#fff;color:#3A2A14;font:900 20px/1.1 Rubik,RubikZ,sans-serif;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:4px}"
      +".zp-sk .pp button small{font-size:12px;font-weight:800}.zp-sk .pp button em{font-style:normal;font-size:11px;font-weight:800;color:#2E7D32}"
      +".zp-sk .pp button:disabled{opacity:.45;cursor:default}.zp-sk .pp button:not(:disabled):active{transform:translateY(4px);box-shadow:0 0 0 #3A2A14}"
      +".zp-sk .dol{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.zp-sk .dol>*{min-height:48px;border-radius:14px;border:3px solid #3A2A14;box-shadow:0 4px 0 #3A2A14;font:800 15px Rubik,RubikZ,sans-serif;color:#3A2A14;background:#fff;display:grid;place-items:center;text-decoration:none;cursor:pointer}"
      +".zp-sk .dol a{background:#F5B82E}.zp-sk .ik5050{width:22px;height:22px;vertical-align:-5px}"
      +"@media (prefers-reduced-motion:reduce){.zp-sk{animation:none}}";
    document.head.appendChild(s);
  }
  // chip z monetami: gotowe miejsce w nagłówku; o tym, gdzie się mieści, decyduje naglowek.css
  function chip(){
    const h=document.querySelector("body header");if(!h||SALDO==null)return;
    const c=h.querySelector(".zp-mon");if(!c)return;
    const ile=+SALDO.monety||0,poprz=c.hidden||c.dataset.m===undefined?NaN:+c.dataset.m;
    if(window.ZPStart)ZPStart.monety(ile);
    try{localStorage.setItem("zp-monety",String(ile));}catch(e){}
    c.onclick=sklep;
    if(!isNaN(poprz)&&ile>poprz&&!/podboj\.html$/.test(location.pathname)){
      if(window.ZPWaluty)ZPWaluty.lot("coin",ile-poprz,c);
      else{c.classList.remove("wzrost");void c.offsetWidth;c.classList.add("wzrost");}
    }
    c.dataset.m=ile;
  }
  // Przycisk otwiera skarbiec także przed odczytem salda i dla gościa.
  function przypnijSklep(){
    const h=document.querySelector("body header");if(!h)return;
    h.querySelectorAll(".zp-mon").forEach(c=>c.onclick=sklep);
    const jk=new Set(h.querySelectorAll(".zp-jk"));const j=document.getElementById("jokery");if(j&&j.parentNode)jk.add(j.parentNode);
    jk.forEach(x=>{
      if(x.dataset.sklep)return;x.dataset.sklep="1";
      x.title="Podpowiedzi 50/50 · stuknij, żeby otworzyć skarbiec";x.addEventListener("click",sklep);
      // Przyciski natywne mają już poprawne kliknięcie klawiaturą.
      if(x.tagName!=="BUTTON"){x.style.cursor="pointer";x.setAttribute("role","button");x.tabIndex=0;
        x.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();sklep();}});}
    });
  }
  function ustawSaldo(d){
    if(!d||typeof d!=="object"){return;}
    SALDO=Object.assign(SALDO||{},d);
    try{sessionStorage.setItem("zp-saldo",JSON.stringify({d:SALDO,t:Date.now()}));}catch(e){}
    chip();
  }
  // podbój i sklep mogą podać nowe saldo od razu
  function saldo(m){if(m==null)return SALDO&&SALDO.monety;ustawSaldo({monety:+m||0});}
  async function pobierzSaldo(sila){
    try{
      const c=JSON.parse(sessionStorage.getItem("zp-saldo")||"null");
      if(c&&c.d){SALDO=c.d;chip();if(!sila&&Date.now()-c.t<60000)return;}
      const d=await rpc("conq_saldo");if(d)ustawSaldo(d);
    }catch(e){}
  }
  const jokeryTeraz=()=>+localStorage.getItem("jokery")||0;
  function dodajPodpowiedzi(n){
    if(window.ZP&&ZP.dodajJoker){ZP.dodajJoker(n,"kupione za monety");}
    else{try{localStorage.setItem("jokery",String(jokeryTeraz()+n));}catch(e){}}
    const j=document.getElementById("jokery");if(j)j.textContent=jokeryTeraz();
    document.querySelectorAll(".zp-jk b").forEach(b=>b.textContent=jokeryTeraz());
  }
  const IK5050=window.ZPWaluty?.svg("hint")||'<span class="ik5050">50/50</span>';
  const MONETA=window.ZPWaluty?.svg("coin",true)||"monet";
  function sklep(){
    stylSklepu();if(document.querySelector(".zp-sk-tlo"))return;
    const tlo=document.createElement("div");tlo.className="zp-sk-tlo";
    const okno=document.createElement("div");okno.className="zp-sk";okno.setAttribute("role","dialog");okno.setAttribute("aria-modal","true");okno.setAttribute("aria-label","Skarbiec");
    tlo.appendChild(okno);document.body.appendChild(tlo);
    const zamknij=()=>{tlo.remove();document.removeEventListener("keydown",esc);};
    const esc=e=>{if(e.key==="Escape")zamknij();};document.addEventListener("keydown",esc);
    tlo.addEventListener("click",e=>{if(e.target===tlo)zamknij();});
    const wPodboju=/podboj\.html/.test(location.pathname);
    let blad="";
    function rysuj(){
      const S=SALDO||{},m=+S.monety||0,cena=+S.koszt_podpowiedzi||1000,dzis=+S.podpowiedzi_dzis||0,max=+S.podpowiedzi_max||30;
      const pakiet=(n,rabat)=>{const c=Math.round(cena*n*(1-rabat));const nie=m<c||dzis+n>max;
        return '<button type="button" data-n="'+n+'"'+(nie?' disabled':'')+'>'+IK5050+'<span>×'+n+'</span><small>'+fmtM(c)+' '+MONETA+'</small>'+(rabat?'<em>−'+Math.round(rabat*100)+'%</em>':'')+'</button>';};
      okno.innerHTML='<h2>Skarbiec</h2><div class="stan">'+(window.ZPWaluty?.svg("coin")||"")+' '+fmtM(m)+'<small>monet</small></div>'
        +'<p class="muted">Monety zarabiasz w Podboju Polski: codziennie dla każdego gracza i co godzinę za każdy Twój powiat.</p>'
        +'<p>Podpowiedzi 50/50: masz <b>'+jokeryTeraz()+'</b>. Działają we wszystkich grach.</p>'
        +'<div class="pp">'+pakiet(1,0)+pakiet(5,.1)+pakiet(10,.2)+'</div>'
        +'<p class="muted">Dziś kupione: '+dzis+' z '+max+'.'+(S.koszt_ataku?' Dodatkowy atak w Podboju: '+fmtM(S.koszt_ataku)+' '+MONETA+'.':'')+'</p>'
        +(blad?'<p role="alert" style="color:#B3261E">'+escN(blad)+'</p>':'')
        +'<div class="dol"><button type="button" class="zam">Zamknij</button>'+(wPodboju?'<button type="button" class="zam">Wracam do mapy</button>':'<a href="podboj.html">Do Podboju →</a>')+'</div>';
      okno.querySelectorAll(".zam").forEach(b=>b.onclick=zamknij);
      okno.querySelectorAll(".pp button").forEach(b=>b.onclick=async()=>{
        const n=+b.dataset.n;okno.querySelectorAll(".pp button").forEach(x=>x.disabled=true);
        try{const r=await rpc("conq_kup_podpowiedzi",{p_ile:n});
          if(!r)throw Error("Najpierw zapisz swój pseudonim w rankingu.");
          dodajPodpowiedzi(n);blad="";ustawSaldo({monety:r.monety,podpowiedzi_dzis:r.podpowiedzi_dzis,podpowiedzi_max:r.podpowiedzi_max});
          try{document.dispatchEvent(new CustomEvent("zp-saldo",{detail:SALDO}));}catch(e){}
        }catch(e){blad=e.message;}
        rysuj();
      });
    }
    rysuj();
    pobierzSaldo(true).then(()=>{if(document.body.contains(okno))rysuj();});
  }
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){odznakaDnia();pobierzSaldo();if(window.ZPStart)ZPStart.naglowek();}});
  window.addEventListener("storage",e=>{if(e.key==="jokery"&&window.ZPStart)ZPStart.naglowek();if(!e.key||e.key.startsWith("dzis-")||e.key==="saga-v1")odznakaDnia();});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)pingWalki();});
  window.addEventListener("pageshow",odznakaDnia);
  if(document.querySelector('nav.dol a[data-n="codzienne"]'))setInterval(()=>{if(!document.hidden)odznakaDnia();},60000);
  window.ZPNaglowek={dodaj,odznaka,pingWalki,saldo,sklep,pobierzSaldo};
  const start=()=>{dodaj();pobierzSaldo();setTimeout(sprawdzWiadomosci,1500);setTimeout(pingWalki,800);};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
