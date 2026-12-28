/* Paszport odkrywcy — widok rzeczywistych zaliczeń planszy, bez nagród/sztucznych pieczęci. */
(function(root){
  const DOC=root.document;
  function model(saga,stan,sezon){
    sezon=sezon===2?2:1;
    return saga.SWIATY.map((r,swiat)=>{
      const p=saga.postepKrainy(swiat,stan,sezon);
      const d=stan?.pieczecie?.[swiat],data=p.komplet&&typeof d==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString()===d?d:null;
      return {swiat,woj:r.woj,nazwa:r.nazwa,sezon,...p,data};
    });
  }
  function dataCzytelna(d){return new Intl.DateTimeFormat("pl-PL",{day:"numeric",month:"long",year:"numeric",timeZone:"Europe/Warsaw"}).format(new Date(d));}
  function nowaPotwierdzona(saga,znacznik){
    if(!znacznik||![1,2].includes(znacznik.sezon)||!Number.isInteger(znacznik.swiat))return null;
    const p=model(saga,saga.stan(znacznik.sezon),znacznik.sezon)[znacznik.swiat];
    return p?.komplet&&p.data&&p.data===znacznik.data?p:null;
  }
  let herbyP=null;
  function poprawnyHerb(v){return v&&v.licencja==="Public domain"&&typeof v.png==="string"&&/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(v.png)&&v.png.length<100000&&typeof v.zrodlo==="string"&&v.zrodlo.startsWith("https://commons.wikimedia.org/wiki/File:");}
  function herby(){
    if(!herbyP)herbyP=fetch("paszport-herby.json?v=1").then(r=>{if(!r.ok)throw Error("herby");return r.json();}).then(j=>{
      if(!j.herby)throw Error("herby");return j.herby;
    }).catch(e=>{herbyP=null;throw e;});
    return herbyP;
  }
  function el(tag,cl,txt){const x=DOC.createElement(tag);if(cl)x.className=cl;if(txt!==undefined)x.textContent=txt;return x;}
  function ikona(id){const x=el("span","paszport-ikona");x.innerHTML=root.PlanszaZywa?.ikona(id)||"";x.setAttribute("aria-hidden","true");return x;}
  function pokazHerb(p,v,klasa){
    if(!poprawnyHerb(v))return el("span",klasa+" paszport-brak-herbu","Herb niedostępny");
    const a=el("a",klasa);a.href=v.zrodlo;a.target="_blank";a.rel="noopener noreferrer";a.title="Herb województwa · Wikimedia Commons (domena publiczna)";
    const img=el("img");img.alt="Herb: "+p.nazwa;img.width=56;img.height=64;img.src="data:image/png;base64,"+v.png;img.loading="lazy";img.decoding="async";
    img.addEventListener("error",()=>a.replaceWith(el("span",klasa+" paszport-brak-herbu","Herb niedostępny")),{once:true});a.append(img);return a;
  }
  function karta(p,herb){
    const art=el("article","paszport-strona"+(p.komplet?" zdobyta":""));
    const sz=el("div","paszport-znak");sz.append(pokazHerb(p,herb,"paszport-herb"));
    const status=el("span","paszport-status",p.komplet?"Zdobyta":"Do zdobycia");sz.append(status);
    art.append(sz,el("h2","paszport-nazwa",p.nazwa));
    const dat=p.komplet?(p.data?dataCzytelna(p.data):"Data nieznana"):p.zaliczone+" / 6 poziomów";
    const d=el("p","paszport-data",dat);if(p.data){d.textContent="";const t=el("time","",dat);t.dateTime=p.data;d.append(t);}art.append(d);
    const pasek=el("div","paszport-gwiazdki");pasek.setAttribute("aria-label",p.gwiazdy+" z 18 gwiazdek");pasek.append(ikona("star"),el("b","",p.gwiazdy+"/18"));
    const prog=el("progress","paszport-pasek");prog.max=6;prog.value=p.zaliczone;prog.setAttribute("aria-label","Zaliczone poziomy w województwie: "+p.zaliczone+" z 6");
    art.append(prog,pasek);return art;
  }
  /** Renderujemy wyłącznie odczyt stanu, również dla dawnych ukończonych poziomów. */
  function render(miejsce,sezon,daneHerbow={}){
    const s=root.Saga, p=model(s,s.stan(sezon),sezon),ile=p.filter(k=>k.komplet).length;
    const nag=el("div","paszport-wynik");nag.append(ikona("passport"));const tekst=el("div");
    tekst.append(el("b","",ile+" / "+p.length+" pieczęci"),el("small","",sezon===2?"Szlak Mistrzów":"Odkrywca · pierwsza plansza"));nag.append(tekst);
    const grid=el("div","paszport-grid");p.forEach(k=>grid.append(karta(k,daneHerbow[k.woj])));
    miejsce.replaceChildren(nag,grid);return p;
  }
  function uruchom(){
    const miejsce=DOC.getElementById("paszport-regiony");if(!miejsce||!root.Saga)return;
    const q=new URLSearchParams(root.location.search);let sezon=q.get("sezon")==="2"?2:root.Saga.sezon(),D={};
    const taby=[...DOC.querySelectorAll("[data-paszport-sezon]")],status=DOC.getElementById("paszport-zrodlo-stan"),ponow=DOC.getElementById("paszport-ponow");
    if(q.get("z")==="profil")DOC.getElementById("paszport-wroc").href="profil.html";
    function odswiez(){taby.forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.paszportSezon)===sezon)));render(miejsce,sezon,D);}
    async function pobierz(){
      status.textContent="Wczytuję herby województw…";ponow.hidden=true;
      try{D=await herby();status.textContent="Herby: Wikimedia Commons, domena publiczna. Stuknij herb, aby zobaczyć jego źródło.";}
      catch(e){D={};status.textContent="Nie udało się wczytać herbów. Twój postęp jest nadal widoczny.";ponow.hidden=false;}
      odswiez();
    }
    taby.forEach(b=>b.addEventListener("click",()=>{sezon=Number(b.dataset.paszportSezon);odswiez();}));ponow.addEventListener("click",pobierz);
    odswiez();pobierz();root.addEventListener("pageshow",odswiez);
    root.addEventListener("storage",e=>{if(e.key===null||e.key==="saga-v1"||e.key==="saga-s2")odswiez();});
  }
  // Prawdziwe nowe pieczęcie z zapisu poziomu, nie z wejścia do gry.
  function noweNaPlanszy(){
    if(!DOC?.body||!root.Saga)return false;
    let znacznik=null;try{znacznik=JSON.parse(root.sessionStorage.getItem("paszport-nowa")||"null");root.sessionStorage.removeItem("paszport-nowa");}catch(e){return false;}
    const p=nowaPotwierdzona(root.Saga,znacznik);if(!p)return false;
    const toast=el("aside","paszport-toast");toast.setAttribute("role","status");
    const bal=el("span","paszport-toast-pb");bal.innerHTML=root.PB?.svg("radosc")||"";bal.setAttribute("aria-hidden","true");
    const znak=el("span","paszport-toast-znak");znak.append(ikona("passport"));
    const tekst=el("div","paszport-toast-tekst");tekst.append(el("small","","NOWA PIECZĘĆ"),el("b","",p.nazwa));
    const a=el("a","","Zobacz paszport");a.href="paszport.html?sezon="+p.sezon;tekst.append(a);
    const zamknij=el("button","paszport-toast-zamknij");zamknij.innerHTML='<svg class="pa-gra-ikona" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="stat-icons.svg?v=1#close"/></svg>';zamknij.type="button";zamknij.setAttribute("aria-label","Zamknij powiadomienie");
    toast.append(bal,znak,tekst,zamknij);DOC.body.append(toast);
    const stop=()=>toast.remove();let timer=root.setTimeout(stop,13500);zamknij.onclick=()=>{root.clearTimeout(timer);stop();};
    toast.addEventListener("focusin",()=>root.clearTimeout(timer));
    toast.addEventListener("focusout",()=>{root.clearTimeout(timer);timer=root.setTimeout(stop,13500);});
    herby().then(d=>{if(toast.isConnected&&poprawnyHerb(d[p.woj]))znak.replaceChildren(pokazHerb(p,d[p.woj],"paszport-herb"));}).catch(()=>{});
    return true;
  }
  root.AtlasPaszport={model,dataCzytelna,nowaPotwierdzona,poprawnyHerb,render,noweNaPlanszy};
  if(DOC?.getElementById("paszport-regiony"))uruchom();
})(typeof window!=="undefined"?window:globalThis);
