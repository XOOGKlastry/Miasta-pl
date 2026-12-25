/* Żywa kolekcja: widok wyłącznie na podstawie Karty.zdobyte() i granic PRG.
   Misje są celami kolekcjonerskimi, nie nowym źródłem kart, żetonów ani premii. */
(function(glob){
 "use strict";
 const collator=new Intl.Collator("pl"),cmp=(a,b)=>collator.compare(a.n,b.n)||a.k.localeCompare(b.k);
 const METRYKI=[
  {k:"lesistosc_proc",n:"Największa lesistość"},
  {k:"firmy_na_1000",n:"Najwięcej firm na 1000 mieszkańców"},
  {k:"mieszkanie_m2_os",n:"Najwięcej miejsca w mieszkaniu na osobę"},
  {k:"przyrost_naturalny",n:"Najwyższy przyrost naturalny"}
 ];
 const code=(g,n)=>g.k.slice(0,n);
 const countyName=g=>+g.k.slice(2,4)>=61?g.n+" (miasto na prawach powiatu)":g.powiat;
 function group(rows,n){const result=new Map();for(const g of rows){const key=code(g,n);if(!result.has(key))result.set(key,[]);result.get(key).push(g);}return result;}
 function progress(rows,owned){let count=0;for(const g of rows)if(owned.has(g.k))count++;return {count,total:rows.length,missing:rows.length-count};}
 function scopeRows(rows,woj,pow){return rows.filter(g=>(!woj||code(g,2)===woj)&&(!pow||code(g,4)===pow));}
 function closestCounty(rows,owned){
  const groups=[...group(rows,4)].map(([k,rs])=>({k,rs,...progress(rs,owned)}));
  // Preferuj prawdziwy postęp i bliskie ukończenie. Samodzielne miasta nadal są dostępne w wyborze powiatu.
  const active=groups.filter(x=>x.missing>0);
  const started=active.filter(x=>x.count>0);
  const pool=started.length?started:active.filter(x=>x.total>1).length?active.filter(x=>x.total>1):active.length?active:groups;
  return pool.sort((a,b)=>a.missing-b.missing||b.count-a.count||collator.compare(countyName(a.rs[0]),countyName(b.rs[0]))||a.k.localeCompare(b.k))[0]?.k||"";
 }
 function topMission(rows,metric,sources={}){
  if(!METRYKI.some(x=>x.k===metric))return {rows:[],year:null,available:0};
  const valid=rows.filter(g=>Number.isFinite(g[metric]));
  // Nie mieszaj różnych znanych roczników. Brak rocznika w bazie jest jawny.
  const yearOf=g=>g.lata?.[metric]??g[metric+"_rok"]??sources[metric]?.rok;
  const years=valid.map(yearOf).filter(Number.isInteger);
  const year=years.length?Math.max(...years):null;
  const comparable=valid.filter(g=>year===null||yearOf(g)===year);
  comparable.sort((a,b)=>b[metric]-a[metric]||cmp(a,b));
  const fifth=comparable[Math.min(4,comparable.length-1)]?.[metric];
  return {rows:comparable.filter(g=>g[metric]>=fifth),year,available:comparable.length};
 }
 function adjacent(t,topo){
  const object=Object.values(t.objects).filter(o=>Array.isArray(o.geometries)).sort((a,b)=>b.geometries.length-a.geometries.length)[0];
  if(!object)return new Map();
  const gs=object.geometries,ns=topo.neighbors(gs);
  return new Map(gs.map((g,i)=>[String(g.properties.k),ns[i].map(j=>String(gs[j].properties.k))]));
 }
 const API={progress,group,scopeRows,countyName,closestCounty,topMission,adjacent,METRYKI};
 if(typeof module!=="undefined")module.exports=API;
 if(!glob.document)return;
 const el=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!=null)a.textContent=txt;return a;};
 const svgNS="http://www.w3.org/2000/svg";
 function init(root,data,geo,openCard){
  const rows=data.g.slice().sort(cmp),by=new Map(rows.map(g=>[g.k,g])),wojs=group(rows,2),counties=group(rows,4);
  let state={mam:new Set(),postep:{}},stateKey=null,woj="",pow="",selected="",tab="",suggestedCounty="",metric=METRYKI[0].k,neighborPromise=null,neighbors=null,neighborError=false,mapScope=null;
  root.innerHTML=`
    <div class="kc-header"><span class="kc-kicker">TWÓJ ATLAS</span><strong>Polska w Twoich kartach</strong><span class="kc-total" aria-live="polite"></span></div>
    <div class="kc-tabs" role="group" aria-label="Widok kolekcji">
      <button type="button" data-kc-tab="mapa" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21zM9 3v15.5M15 5.5V21"/></svg><span><b>Mapa kolekcji</b><small>Odkrywaj Polskę</small></span><i>⌄</i></button>
      <button type="button" data-kc-tab="misje" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4m0 1c5-5 9 4 15-1v11c-6 5-10-4-15 1"/></svg><span><b>Misje</b><small>Uzupełniaj album</small></span><i>⌄</i></button>
    </div>
    <div class="kc-panel" hidden>
      <div class="kc-controls"><label>Województwo<select data-kc-woj aria-label="Województwo"></select></label><label>Powiat<select data-kc-powiat aria-label="Powiat"></select></label><button type="button" class="kc-reset" aria-label="Pokaż całą Polskę">Cała Polska</button></div>
      <div class="kc-map-pane" hidden>
        <div class="kc-map-head"><span class="kc-scope"></span><strong class="kc-scope-count" aria-live="polite"></strong></div>
        <progress class="kc-progress" aria-label="Zebrane karty w obszarze" max="1" value="0"></progress>
        <div class="kc-mapwrap"><svg class="kc-map" role="img" aria-label="Mapa zdobytych i brakujących gmin. Dostępny jest także wybór gminy z listy."></svg></div>
        <div class="kc-legend"><span><i class="kc-yes"></i> Zebrane</span><span><i class="kc-no"></i> Brakujące</span><span><i class="kc-focus"></i> Wybrana</span></div>
        <label class="kc-gmina-label">Wybierz gminę<select data-kc-gmina aria-label="Gmina"></select></label>
        <div class="kc-selected" aria-live="polite"></div>
        <small class="kc-source">Granice: PRG (GUGiK), zestaw granic używany w grze. Kolory pokazują stan Twojej kolekcji, nie wielkość danych.</small>
      </div>
      <div class="kc-missions" hidden>
        <div class="kc-missions-intro"><img src="kulka.svg" alt="" width="42" height="42"><p><b>Wybierz cel i zbieraj brakujące karty!</b><br>Postęp liczy zdobyte karty. Nie ma dodatkowych nagród ani zmian zasad gry.</p></div>
        <div class="kc-mission-list"></div>
        <div class="kc-training"><a href="ksztalt.html?rodzaj=g">Graj w Kształt gminy ↗</a><small>W grze wybierz województwo. Trafiony kontur daje kartę; pytania są losowane według zwykłych zasad.</small></div>
      </div>
    </div>`;
  const q=s=>root.querySelector(s),panel=q(".kc-panel"),mapEl=q(".kc-map"),wojEl=q("[data-kc-woj]"),powEl=q("[data-kc-powiat]"),gminaEl=q("[data-kc-gmina]");
  const fillOptions=(select,pairs,value)=>{select.replaceChildren();for(const [v,n] of pairs){const o=el("option","",n);o.value=v;select.append(o);}select.value=value;};
  const controls=()=>{
   fillOptions(wojEl,[["","Cała Polska"],...[...wojs].sort((a,b)=>collator.compare(a[1][0].woj,b[1][0].woj)).map(([k,rs])=>[k,rs[0].woj])],woj);
   const p=[...counties].filter(([k])=>!woj||k.startsWith(woj)).sort((a,b)=>collator.compare(countyName(a[1][0]),countyName(b[1][0])));
   fillOptions(powEl,[["","Wszystkie powiaty"],...p.map(([k,rs])=>[k,countyName(rs[0])])],pow);
  };
  function chooseRegion(w,p,k,resetSelection){
   if(woj!==w||pow!==p)suggestedCounty="";
   woj=w;pow=p;
   if(resetSelection)selected="";
   if(k)selected=k;
   controls();render();
  }
  wojEl.onchange=()=>chooseRegion(wojEl.value,"","",true);
  powEl.onchange=()=>chooseRegion(powEl.value?powEl.value.slice(0,2):woj,powEl.value,"",true);
  q(".kc-reset").onclick=()=>chooseRegion("","","",true);
  function selectCard(g){chooseRegion(code(g,2),code(g,4),g.k,false);}
  gminaEl.onchange=()=>{const g=by.get(gminaEl.value);if(g)selectCard(g);else{selected="";render();}};
  function preview(g){openCard(g);}
  function renderSelected(){
   const dest=q(".kc-selected"),g=by.get(selected);dest.replaceChildren();
   if(!g){dest.append(el("small","","Stuknij gminę na mapie lub wybierz ją z listy."));return;}
   const side=el("div","kc-selected-text"),own=state.mam.has(g.k);
   side.append(el("b","",g.n),el("small","",g.typ+" · "+g.woj),el("small",own?"kc-owned-text":"",own?"✓ Karta w albumie":"Brak karty · "+(state.postep[g.k]?.size||0)+"/"+Karty.prog(g)+" trafień"));
   const actions=el("div","kc-selected-actions"),b=el("button","kc-button",own?"Obejrzyj kartę":"Jak zdobyć?");b.type="button";b.onclick=()=>preview(g);actions.append(b);
   const m=el("button","kc-link","Misja: sąsiedzi");m.type="button";m.onclick=()=>setTab("misje",true);actions.append(m);
   dest.append(side,actions);
  }
  function renderMap(){
   const items=scopeRows(rows,woj,pow),p=progress(items,state.mam),name=pow?countyName(counties.get(pow)[0]):woj?wojs.get(woj)[0].woj:"Cała Polska";
   q(".kc-scope").textContent=name;q(".kc-scope-count").textContent=p.count+" / "+p.total;
   q(".kc-progress").max=p.total||1;q(".kc-progress").value=p.count;
   const scope=woj+":"+pow;
   if(mapScope!==scope){
    const fs=items.map(g=>geo[g.k]).filter(f=>f?.geometry);
    mapEl.replaceChildren();
    if(fs.length){
     const pr=ZP.projection(fs,640,8);mapEl.setAttribute("viewBox","0 0 640 "+pr.H.toFixed(1));
     const frag=document.createDocumentFragment();
     for(const g of items){const f=geo[g.k];if(!f?.geometry)continue;
      // Te same rzeczywiste wielokąty w każdej skali; redukcja tylko poniżej 0,15 piksela SVG.
      const d=pr.path(f.geometry,.15);if(!d)continue;
      const path=document.createElementNS(svgNS,"path");path.setAttribute("d",d);path.setAttribute("fill-rule","evenodd");path.setAttribute("vector-effect","non-scaling-stroke");path.dataset.k=g.k;
      const title=document.createElementNS(svgNS,"title");title.textContent=g.n;path.append(title);frag.append(path);
     }
     mapEl.append(frag);
    }
    const missing=items.length-fs.length;q(".kc-source").textContent="Granice: PRG (GUGiK), zestaw używany w grze."+(missing?" Brak geometrii: "+missing+" gmin.":"");
    mapScope=scope;
   }
   for(const path of mapEl.querySelectorAll("path[data-k]")){
    const k=path.dataset.k,own=state.mam.has(k);path.classList.toggle("kc-owned",own);path.classList.toggle("kc-current",selected===k);
    const g=by.get(k);path.firstChild.textContent=g.n+" · "+(own?"zebrana":"brakująca");
   }
   // Wybrana granica jest na wierzchu, żeby wspólne krawędzie nie zakrywały obrysu.
   const sel=[...mapEl.children].find(x=>x.dataset.k===selected);if(sel)mapEl.append(sel);
   fillOptions(gminaEl,[["","Wybierz gminę…"],...items.map(g=>[g.k,g.n+" · "+g.typ+(items.length>50?" · "+g.powiat+" · "+g.woj:"")+(state.mam.has(g.k)?" ✓":"")])],selected);
   renderSelected();
  }
  mapEl.addEventListener("click",e=>{const p=e.target.closest?.("path[data-k]"),g=p&&by.get(p.dataset.k);if(g)selectCard(g);});
  function ensureNeighbors(){
   if(neighborPromise)return;
   neighborPromise=fetch("gminy.topojson?v=17").then(r=>{if(!r.ok)throw Error("Brak granic");return r.json();}).then(t=>{neighbors=adjacent(t,glob.topojson);neighborError=false;}).catch(()=>{neighborError=true;neighborPromise=null;}).finally(()=>{if(tab==="misje")renderMissions(false);});
  }
  function missionCard(title,desc,targets,values,extra){
   const card=el("article","kc-mission"),p=progress(targets,state.mam),head=el("div","kc-mission-head"),name=el("div");
   name.append(el("b","",title),el("small","",desc));head.append(name,el("span","kc-mission-count",p.count+"/"+p.total));card.append(head);
   const bar=el("progress","kc-progress");bar.max=p.total||1;bar.value=p.count;bar.setAttribute("aria-label",title+" – postęp");card.append(bar);
   if(extra)card.append(extra);
   if(!p.total){card.append(el("small","kc-muted","Brak gmin spełniających warunki."));return card;}
   if(p.missing===0)card.append(el("p","kc-success","✓ Misja ukończona!"));
   const details=el("details","kc-mission-details"),summary=el("summary","",p.missing?"Brakujące karty ("+p.missing+")":"Zobacz zebrane karty");
   details.append(summary);
   const list=el("ul","kc-missing"),ordered=p.missing?targets.filter(g=>!state.mam.has(g.k)):targets;
   ordered.forEach(g=>{const own=state.mam.has(g.k),li=el("li"),info=el("div");info.append(el("b","",g.n),el("small","",values?values(g):g.typ+" · "+g.powiat));const action=el("button","kc-pill",own?"✓ Zebrana":"Zobacz");action.type="button";action.setAttribute("aria-label",(own?"Zebrana karta: ":"Brakująca karta: ")+g.n+" · "+g.typ);action.onclick=()=>preview(g);li.append(info,action);list.append(li);});
   details.append(list);card.append(details);return card;
  }
  function renderMissions(load=true){
   const dest=q(".kc-mission-list"),wrows=scopeRows(rows,woj,""),open=[...dest.querySelectorAll(".kc-mission-details")].map(d=>d.open);dest.replaceChildren();
   if(!pow&&!suggestedCounty)suggestedCounty=closestCounty(wrows,state.mam);
   const pk=pow||suggestedCounty,cr=counties.get(pk)||[];
   if(cr.length){
    const card=missionCard("Skompletuj powiat",countyName(cr[0]),cr,null);
    if(!pow&&progress(cr,state.mam).missing===0&&wrows.some(g=>!state.mam.has(g.k))){const b=el("button","kc-button","Wybierz kolejny powiat");b.type="button";b.onclick=()=>{suggestedCounty=closestCounty(wrows,state.mam);renderMissions();};card.append(b);}
    dest.append(card);
   }
   const ms=el("select","kc-metric");ms.setAttribute("aria-label","Wskaźnik misji tematycznej");fillOptions(ms,METRYKI.map(m=>[m.k,m.n]),metric);ms.onchange=()=>{metric=ms.value;renderMissions();q(".kc-metric")?.focus({preventScroll:true});};
   const top=topMission(wrows,metric,data.meta?.zrodla),region=woj?wojs.get(woj)[0].woj:"Polska";
   dest.append(missionCard("Pierwsza piątka",region+" · "+(top.year?"GUS "+top.year:"zestaw kart: "+data.edycja+" (rok wskaźnika nieznany)")+" · "+top.available+" gmin z danymi; remisy włączone",top.rows,g=>Karty.wartosc(g,metric),ms));
   if(selected&&by.has(selected)){
    const g=by.get(selected);
    if(neighbors){const ns=(neighbors.get(selected)||[]).map(k=>by.get(k)).filter(Boolean).sort(cmp);dest.append(missionCard("Gminy po sąsiedzku","Wspólna granica PRG z: "+g.n,ns,null));}
    else{
     const box=el("article","kc-mission");box.append(el("b","","Gminy po sąsiedzku"),el("small","kc-muted",neighborError?"Nie udało się wczytać sąsiedztwa.":"Sprawdzam rzeczywiste sąsiedztwo PRG…"));
     if(neighborError){const b=el("button","kc-button","Spróbuj ponownie");b.type="button";b.onclick=()=>{neighborError=false;renderMissions(true);};box.append(b);}
     dest.append(box);if(load&&!neighborError)ensureNeighbors();
    }
   }else{
    const box=el("article","kc-mission");box.append(el("b","","Gminy po sąsiedzku"),el("small","kc-muted","Wybierz gminę na mapie, aby zobaczyć misję jej rzeczywistych sąsiadów."));const b=el("button","kc-button","Wybierz na mapie");b.type="button";b.onclick=()=>setTab("mapa",true);box.append(b);dest.append(box);
   }
   [...dest.querySelectorAll(".kc-mission-details")].forEach((d,i)=>{if(open[i])d.open=true;});
  }
  function render(){
   const p=progress(rows,state.mam);q(".kc-total").textContent=p.count+" / "+p.total+" gmin";
   if(tab==="mapa")renderMap();
   if(tab==="misje")renderMissions();
  }
  function setTab(value,force=false){
   tab=!force&&tab===value?"":value;
   panel.hidden=!tab;q(".kc-map-pane").hidden=tab!=="mapa";q(".kc-missions").hidden=tab!=="misje";
   for(const b of root.querySelectorAll("[data-kc-tab]"))b.setAttribute("aria-expanded",String(b.dataset.kcTab===tab));
   controls();render();
  }
  for(const b of root.querySelectorAll("[data-kc-tab]"))b.onclick=()=>setTab(b.dataset.kcTab);
  function update(s){state=s;const key=JSON.stringify([[...s.mam].sort(),Object.entries(s.postep).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,v.size])]);if(key===stateKey)return;stateKey=key;render();}
  controls();return {update,show:setTab};
 }
 glob.Kolekcja={...API,init};
})(typeof window!=="undefined"?window:globalThis);
