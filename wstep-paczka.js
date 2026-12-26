/* Pokaz paczki we wstępie: rzeczywiste karty z bieżącej edycji danych,
   bez losowania, nagród, personalnych premii ani zapisu kolekcji. */
window.WstepPaczka=(function(){
  "use strict";
  const IDS=["2477011","2469011"]; // Tychy i Katowice: obie rzadkości dopuszczalne w zwykłej paczce.
  const HERBY={"2477011":"herby/tychy.webp","2469011":"herby/katowice.webp"};
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const OPTS={rowna:true,pokaz:true,bezSzczegolow:true};
  const cards=(D)=>IDS.map(k=>D?.PO_K?.[k]).filter(g=>g&&g.ovr!=null&&g.oc&&Number.isFinite(g.ludnosc));
  const pointer='<span class="zt-pointer" aria-hidden="true"><svg viewBox="0 0 36 42"><path d="M5 2l26 22-13-1 6 13-7 4-6-14-7 10Z" fill="#fffdf3" stroke="#382918" stroke-width="2.5" stroke-linejoin="round"/></svg></span>';
  function render(){
    return '<section class="zt-real-pack" data-pack-preview aria-label="Pokaz otwierania paczki z kartami gmin">'
      +'<h3>Otwórz paczkę kart</h3><div class="zt-pack-stage" data-pack-stage aria-hidden="true">'
      +'<div class="zt-pack"><div class="zt-pack-print"><small>POLSKI ATLAS</small><img src="kulka.svg" alt=""><b>KARTY GMIN</b></div><i class="zt-seal"></i>'+pointer+'</div><div class="zt-pack-light"></div></div>'
      +'<p data-pack-loading class="zt-pack-loading" role="status">Przygotowuję prawdziwe dane kart…</p>'
      +'<div data-pack-result hidden></div>'
      +'<div data-pack-detail class="zt-pack-detail" hidden></div>'
      +'</section>';
  }
  function cardsHTML(K,D){
    const c=cards(D);
    if(c.length!==IDS.length)throw Error("Brak bieżących danych przykładowych kart");
    return '<div class="zt-pack-ok"><img src="kulka.svg" alt=""><div><b>Dwie prawdziwe karty!</b><small>Dotknij dowolnej, aby obejrzeć awers i rewers.</small></div><span>✓</span></div>'
      +'<div class="zt-pack-summary">'+c.map((g,i)=>'<div class="zt-pack-choice" data-pack-open="'+g.k+'" role="button" tabindex="0" aria-label="Obejrzyj kartę: '+esc(g.n)+'" style="--pak-i:'+i+'">'+K.karta(g,OPTS)+'<span class="zt-pack-open-label">Obejrzyj kartę ›</span></div>').join("")+'</div>'
      +'<p class="zt-pack-note">Przykładowa zawartość zwykłej paczki (czasem trafiają się rzadsze karty). Dane i oceny bazowe: '+esc(D.edycja)+'. Pokaz niczego nie dopisuje do albumu.</p>';
  }
  function detailHTML(K,g){
    return '<div class="zt-pack-detail-top"><button type="button" data-pack-back>← Karty z paczki</button><b>'+esc(g.n)+'</b></div>'
      +'<div class="zt-pack-faces" role="group" aria-label="Strona karty"><button type="button" data-pack-face="przod" aria-pressed="true">Awers</button><button type="button" data-pack-face="tyl" aria-pressed="false">Rewers</button></div>'
      +'<div class="zt-pack-inspect">'+K.flipHTML(g,{...OPTS,tryb:"pelna"},true)+'</div>'
      +'<p class="zt-pack-note">Dotknij karty lub wybierz stronę. Dane pochodzą z rzeczywistego zestawu kart, bez premii gracza.</p>';
  }
  const byRoot=new WeakMap();
  let dataPromise=null;
  function waitForKarty(){
    if(window.Karty)return Promise.resolve(window.Karty);
    if(document.readyState!=="loading")return Promise.reject(Error("Moduł kart niedostępny"));
    return new Promise((ok,fail)=>document.addEventListener("DOMContentLoaded",()=>window.Karty?ok(window.Karty):fail(Error("Moduł kart niedostępny")),{once:true}));
  }
  function loadData(){
    if(dataPromise)return dataPromise;
    dataPromise=waitForKarty().then(async K=>{
      K.styl();
      const D=await K.zaladuj();
      // Inna część ekranu mogła właśnie rozpocząć odczyt danych. Model jest
      // obliczeniem ze źródeł GUS; ponowne przeliczenie nie zapisuje postępu.
      if(!cards(D).length&&D?.g&&typeof K.przelicz==="function")K.przelicz();
      if(cards(D).length!==IDS.length)throw Error("Brak bieżących danych kart");
      const geometry=Promise.resolve().then(()=>K.geometrie()).then(()=>true,()=>false);
      return {K,D,geometry};
    }).catch(e=>{dataPromise=null;throw e;});
    return dataPromise;
  }
  function show(el,visible){el.hidden=!visible;el.inert=!visible;}
  function maps(state,element){
    if(!element)return;
    // Rzeczywiste, lokalne obrazy herbów tych dwóch gmin; mapa z mechanizmu
    // używanego przez album. Bez geometrii pozostają same dane, nie zastępujemy
    // prawdziwego podkładu wygenerowaną grafiką.
    for(const card of element.querySelectorAll(".kk")){
      const path=HERBY[card.dataset.k||state.selected];
      if(path){const img=card.querySelector(".kk-herb");if(img&&img.getAttribute("src")!==path)img.setAttribute("src",path);}
    }
    state.geometry.then(ok=>{
      if(!ok||!state.root.isConnected||!element.isConnected)return;
      state.K.podepnijMapy(element);
    });
  }
  function open(state,k){
    if(!state.K||!IDS.includes(k)||!state.D.PO_K[k])return false;
    state.selected=k;
    state.detail.innerHTML=detailHTML(state.K,state.D.PO_K[k]);
    show(state.result,false);show(state.detail,true);
    maps(state,state.detail);
    state.detail.querySelector("[data-pack-back]")?.focus({preventScroll:true});
    return true;
  }
  function updateFace(state,back){
    const flip=state.detail.querySelector(".kk-flip");
    if(!flip)return false;
    state.K.ustawStroneKarty(flip,back);
    for(const tab of state.detail.querySelectorAll("[data-pack-face]"))tab.setAttribute("aria-pressed",String((tab.dataset.packFace==="tyl")===back));
    maps(state,flip.querySelector(back?".kk-strona.tyl":".kk-strona.przod"));
    return back;
  }
  function back(state){
    const k=state.selected;
    state.selected=null;show(state.detail,false);state.detail.innerHTML="";show(state.result,true);
    maps(state,state.result);
    state.result.querySelector('[data-pack-open="'+k+'"]')?.focus({preventScroll:true});
  }
  function events(state){
    const action=e=>{
      const t=e.target.closest?.("[data-pack-open],[data-pack-back],[data-pack-face],.zt-pack-inspect .kk-flip,[data-pack-retry]");
      if(!t||!state.root.contains(t))return;
      if(e.type==="keydown"){
        // Natywny przycisk wykona kliknięcie sam; tylko role=button
        // własnoręcznie obsługują Enter/Space.
        if(t.tagName==="BUTTON"||!(e.key==="Enter"||e.key===" "))return;
        e.preventDefault();
      }
      e.stopPropagation();
      if(t.hasAttribute("data-pack-open"))open(state,t.dataset.packOpen);
      else if(t.hasAttribute("data-pack-back"))back(state);
      else if(t.hasAttribute("data-pack-face"))updateFace(state,t.dataset.packFace==="tyl");
      else if(t.hasAttribute("data-pack-retry"))load(state,false);
      else if(t.classList.contains("kk-flip"))updateFace(state,t.dataset.strona!=="tyl");
    };
    state.root.addEventListener("click",action);
    state.root.addEventListener("keydown",action);
  }
  function load(state,animate=true){
    if(state.loading||!state.root.isConnected)return;
    state.loading=true;
    state.status.textContent="Wczytuję dane kart gmin…";
    show(state.status,true);show(state.result,false);show(state.detail,false);
    const reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const reveal=animate&&!reduce?new Promise(ok=>setTimeout(ok,2450)):Promise.resolve();
    Promise.all([loadData().then(value=>({value}),error=>({error})),reveal]).then(([r])=>{
      if(!state.root.isConnected)return; // opóźniona odpowiedź nie zmienia kolejnej scenki
      state.loading=false;show(state.stage,false);
      if(r.error){
        state.status.textContent="Nie udało się wczytać bieżących danych GUS. ";
        const retry=document.createElement("button");retry.type="button";retry.dataset.packRetry="";retry.textContent="Spróbuj ponownie";
        state.status.appendChild(retry);return;
      }
      Object.assign(state,r.value);
      show(state.status,false);
      state.result.innerHTML=cardsHTML(state.K,state.D);show(state.result,true);
      maps(state,state.result);
    });
  }
  function mount(deck){
    const root=deck?.querySelector("[data-pack-preview]");
    if(!root||byRoot.has(root))return;
    const state={root,stage:root.querySelector("[data-pack-stage]"),status:root.querySelector("[data-pack-loading]"),result:root.querySelector("[data-pack-result]"),detail:root.querySelector("[data-pack-detail]"),loading:false};
    if(!state.stage||!state.status||!state.result||!state.detail)return;
    byRoot.set(root,state);events(state);load(state);
  }
  return {render,mount,cards,cardsHTML,detailHTML};
})();
