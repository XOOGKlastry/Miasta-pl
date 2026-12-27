const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const N=require("../nawigacja-gier.js"),K=require("../gry-katalog.js");
const app="https://xoogklastry.github.io/Miasta-pl/";
const u=p=>new URL(p,app).href;
test("Katalog wraca do zapisanego widoku, a tryby dzienne, plansza i podbój nie zmieniają celu",()=>{
 for(const key of Object.keys(K.GRY)){
  const r=N.resolve(u(key),u("gry.html?powrot=1"));assert.equal(r.href,"gry.html?powrot=1",key);
 }
 assert.equal(N.resolve(u("cieplo.html"),u("codzienne.html")).href,"codzienne.html");
 assert.equal(N.resolve(u("wyzwanie.html?tryb=saga"),u("index.html")).href,"./");
 assert.equal(N.resolve(u("wyzwanie.html?tryb=kostka")).href,"gry.html");
 assert.equal(N.resolve(u("wyzwanie.html?tryb=kostka&kat=mapa"),u("gry.html")).href,"gry.html?powrot=1");
 assert.equal(N.resolve(u("wyzwanie.html?tryb=kostka"),u("index.html")).href,"./");
 assert.equal(N.resolve(u("wyzwanie.html"),u("codzienne.html")).href,"codzienne.html");
 assert.equal(N.resolve(u("wyzwanie.html?tryb=podboj"),u("gry.html")).href,"podboj.html");
 assert.equal(N.resolve(u("wyzwanie.html?tryb=walka")).href,"ranking.html");
 assert.equal(N.resolve(u("trasa.html")).href,"codzienne.html");
 assert.equal(N.resolve(u("podroz.html"),u("gry.html")).href,"gry.html?powrot=1");
 assert.equal(N.resolve(u("podroz.html")).href,"gry.html");
 assert.equal(N.resolve(u("statystyki.html"),u("profil.html")).href,"profil.html");
});
test("Nie zaufaj obcemu referrerowi, testowej kopii ani staremu stanowi innego trybu",()=>{
 assert.equal(N.resolve(u("konturowka.html"),"https://other.invalid/gry.html").href,"gry.html");
 assert.equal(N.resolve(u("konturowka.html"),u("test/gry.html")).href,"gry.html");
 assert.equal(N.resolve(u("test/konturowka.html"),u("gry.html")).href,"gry.html");
 assert.equal(N.resolve(u("test/konturowka.html"),u("test/gry.html")).href,"gry.html?powrot=1");
 const prev=N.resolve(u("trasa.html?trening=1"),u("gry.html"));
 assert.equal(N.resolve(u("trasa.html?trening=432"),u("trasa.html?trening=1"),prev).href,"gry.html?powrot=1");
 assert.equal(N.resolve(u("trasa.html"),u("trasa.html?trening=1"),prev).href,"codzienne.html");
 assert.equal(N.resolve(u("konturowka.html"),u("konturowka.html"),{key:"konturowka",origin:"gry",restore:false}).href,"gry.html");
 assert.equal(N.resolve(u("profil.html"),u("gry.html")),null);
});
test("Migawka katalogu dopuszcza tylko znany filtr i kafelek",()=>{
 assert.deepEqual(K.readView('{"mode":"favorite","query":"parki","key":"konturowka.html"}'),{mode:"favorite",query:"parki",key:"konturowka.html"});
 assert.deepEqual(K.readView('{"mode":"evil","query":13,"key":"https://evil.invalid"}'),{mode:"all",query:"",key:""});
 assert.equal(K.readView(JSON.stringify({query:"x".repeat(220)})).query.length,200);
 for(const p of N.ALL)assert.match(fs.readFileSync(p+".html","utf8"),p==="wyzwanie"?/defer src="nawigacja-gier\.js\?v=4"/:/defer src="nawigacja-gier\.js\?v=4"/,p);
});
test("Rzeczywisty SW offline serwuje prawdziwy dokument z instalacji, zachowując adres trybu",async()=>{
 const events={},cached=new Map(),scope=app;let lastFetch=null,online=false;
 class Req{constructor(url,opt={}){this.url=new URL(typeof url==="string"?url:url.url,scope).href;this.method=opt.method||"GET";this.mode=opt.mode||"same-origin";}}
 const cache={add:async r=>cached.set(r.url,{url:r.url,body:r.url.split("/").pop()}),put:async(r,v)=>cached.set(r.url,v)};
 const context={URL,Request:Req,Response:{error:()=>({error:true})},location:{origin:new URL(scope).origin},self:{registration:{scope},addEventListener:(k,fn)=>events[k]=fn,skipWaiting:()=>{}},
  fetch:async r=>{lastFetch=r.url;if(!online)throw Error("offline");return {ok:true,body:r.url,clone(){return this;}};},
  caches:{open:async()=>cache,match:async r=>cached.get(new URL(typeof r==="string"?r:r.url,scope).href)}};
 vm.runInNewContext(fs.readFileSync("sw.js","utf8"),context);
 let precache;events.install({waitUntil:p=>precache=p});await precache;
 async function nav(p,mode="navigate"){const r=new Req(p,{mode});let result;events.fetch({request:r,respondWith:p=>result=p});return [await result,r.url];}
 for(const key of [...Object.keys(K.GRY).filter(k=>k.includes("?")),"trasa.html?trening=837","gry.html?powrot=1","powtorka.html?kod=2477011"]){
  const [hit,url]=await nav(key);assert.equal(hit.body,key.split("?")[0],key);assert.equal(url,u(key));
 }
 assert.equal((await nav("nieistniejacy.html?x=1"))[0].body,"index.html");
 assert.equal((await nav("ksztalt.html?rodzaj=g","cors"))[0].error,true);
 online=true;const [hit]=await nav("trasa.html?trening=991");assert.equal(lastFetch,u("trasa.html?trening=991"));assert.equal(hit.body,lastFetch);
});
test("Enter przechodzi dokładnie raz po odpowiedzi, ale nie wybiera odpowiedzi za gracza",()=>{
 const old=global.getComputedStyle;global.getComputedStyle=()=>({visibility:"visible"});
 try{
  let clicks=0,prevented=0,stopped=0,eligible=true,dialog=false,native=null,editable=false;
  const next={disabled:false,textContent:"Dalej",getAttribute:()=>null,getClientRects:()=>eligible?[{}]:[],closest:()=>null,click:()=>clicks++};
  const d={querySelector:s=>s.includes("#nextBtn")&&eligible?next:null,querySelectorAll:()=>dialog?[next]:[]};
  const target={closest:s=>s.includes("input,textarea")?(editable?{}:null):native};
  const press=(overrides={})=>N.enter({key:"Enter",target,preventDefault:()=>prevented++,stopImmediatePropagation:()=>stopped++,...overrides},d);
  eligible=false;assert.equal(press(),false);assert.equal(clicks,0);
  eligible=true;assert.equal(press(),true);assert.equal(clicks,1);
  assert.equal(press({repeat:true}),true);assert.equal(clicks,1);
  assert.equal(press({isComposing:true}),false);assert.equal(press({metaKey:true}),false);
  editable=true;assert.equal(press(),false);editable=false;
  dialog=true;assert.equal(press(),false);dialog=false;
  native={...next};assert.equal(press(),false);native=null;
  next.disabled=true;assert.equal(press(),false);next.disabled=false;
  next.textContent="Zakończ i wyślij wyzwanie";assert.equal(press(),false);
  next.textContent="Wynik";native=next;assert.equal(press(),true);assert.equal(clicks,2);
  assert.equal(prevented,3);assert.equal(stopped,3);
 }finally{if(old)global.getComputedStyle=old;else delete global.getComputedStyle;}
});
