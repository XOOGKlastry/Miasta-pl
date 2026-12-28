const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const html=fs.readFileSync("profil.html","utf8");
const source=html.slice(html.indexOf("function profMascot("),html.indexOf("// Podbój:"));
function env(extra={}){
  const ids={},frames=[],messages=[];
  const element=()=>({textContent:"",innerHTML:"",isConnected:true,children:[],attrs:{},
    replaceChildren(...c){this.children=c;},setAttribute(k,v){this.attrs[k]=v;},querySelectorAll(){return [];}});
  const $=id=>ids[id]||(ids[id]=element());
  const PB={styl(){},svg(m){messages.push(m);return "<svg/>";}};
  const c={window:{PB,requestAnimationFrame:cb=>frames.push(cb),matchMedia:()=>({matches:false})},PB,document:{hidden:false,createElement:element},
    performance:{now:()=>0},requestAnimationFrame:cb=>frames.push(cb),$,fmt:n=>Math.round(n).toLocaleString("pl-PL"),esc:s=>String(s).replace(/[&<>]/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[x])),...extra};
  vm.createContext(c);vm.runInContext(source,c);
  return {c,$,frames,messages};
}
test("profil: animowane wartości zachowują poprawny odczyt i kończą się dokładnie na wyniku",()=>{
  const {c,$,frames}=env();const el=$("licznik");
  c.profLicznik(el,1234);
  assert.equal(el.children[0].textContent,c.fmt(1234));
  assert.equal(el.children[1].attrs["aria-hidden"],"true");
  assert.equal(el.children[1].textContent,"0");
  frames.shift()(250);assert.notEqual(el.children[1].textContent,"0");
  frames.shift()(560);assert.equal(el.children[1].textContent,c.fmt(1234));assert.equal(frames.length,0);
  c.window.matchMedia=()=>({matches:true});c.profLicznik(el,10);
  assert.equal(el.children[1].textContent,"10");assert.equal(frames.length,0);
  c.window.matchMedia=()=>({matches:false});c.profLicznik(el,0);
  assert.equal(el.children[1].textContent,"0");assert.equal(frames.length,0);
});
test("profil: maskotka używa istniejącego PB i prawdziwego postępu gracza",()=>{
  const {c,$,messages}=env();
  c.profMascot({xp:0,doNastepnego:8});assert.match($("profPowitanie").textContent,/pierwszą/);assert.equal(messages.at(-1),"curious");
  c.profMascot({xp:33,doNastepnego:3});assert.match($("profRada").textContent,/3 trafienia/);assert.equal(messages.at(-1),"delight");
  c.profMascot({xp:9,doNastepnego:23});assert.equal(messages.at(-1),"proud");
  c.profMascot({xp:9,doNastepnego:23},"radosc");assert.equal(messages.at(-1),"radosc");
});
test("profil: OVR korzysta z aktualnych wag, kierunków, wstrzymań i pokrycia",()=>{
  const {c,$}=env(),model={window:{},document:{addEventListener(){}}};vm.createContext(model);vm.runInContext(fs.readFileSync("karty.js","utf8"),model);
  const STATY=model.window.KartyModel.STATY, g=[];
  for(const grupa of ["miasto","wies"])for(let i=0;i<5;i++){
    const x={grupa};for(const s of STATY)x[s.k]=10;
    if(i>1)x.firmy_na_1000=null;
    g.push(x);
  }
  c.profOvr({STATY,dane:()=>({g,meta:{wstrzymane:["zadluzenie_na_mieszk"],szkoly_status:"Szkoły w aktywnej edycji."}})});
  const w=$("profOvrWagi").innerHTML, status=$("profOvrStatus").innerHTML;
  assert.match(w,/PIT\/os\. ↑ ×2/);assert.match(w,/Bezrobocie ↓ ×2/);assert.match(w,/Szkoły podstawowe ↑ ×1/);
  assert.match(w,/Ludność ↑ ×1/);assert.match(w,/Ludność ↓ ×1/);assert.doesNotMatch(w,/Zadłużenie|Firmy/);
  assert.match(status,/Zadłużenie gminy/);assert.match(status,/Firmy na 1000 os\./);assert.match(status,/Szkoły w aktywnej edycji/);
});
test("profil: zachowane wejścia, progres, album i bezpośrednia nawigacja do statystyk",()=>{
  for(const id of ["awatar","profBall","gab-outfits","nick","poziom","pasek","doNast","profPoziomPasek","kafle","kiZet","kiPasek","profPaczkaPasek","metody","motyw","usun"])assert.ok(html.includes('id="'+id+'"'),id);
  assert.match(html,/href="statystyki\.html"/);assert.match(html,/href="karty\.html"/);assert.match(html,/src="polandball\.js\?v=11"/);
  assert.match(html,/K\.migracja\(\)/);assert.match(html,/K\.zdobyte\(\)\.mam/);assert.match(html,/z%25/);
});

test("profil: maskotka mruga po chwili, wraca do miny i zachowuje reakcje",()=>{
 const {c,$,messages}=env(),timers=new Map();let i=0;
 c.window.setTimeout=(f,ms)=>{timers.set(++i,{f,ms});return i};
 c.window.clearTimeout=k=>timers.delete(k);
 const run=ms=>{const [key,x]=[...timers].find(([,x])=>x.ms===ms);timers.delete(key);x.f()};
 c.profMascot({xp:9,doNastepnego:23});const el=$("profBall");assert.equal(messages.at(-1),"proud");
 run(3100);assert.equal(messages.at(-1),"blink");run(145);assert.equal(messages.at(-1),"proud");
 const start=messages.length;for(const m of ["happy","delight","laugh","curious"])c.profMascot({xp:9,doNastepnego:23},m);assert.equal(new Set(messages.slice(start)).size,4);
 assert.equal(timers.size,1,"poprzednie mrugnięcie nie trwa równolegle");
 c.window.matchMedia=()=>({matches:true});c.profMascot({xp:9,doNastepnego:23},"radosc");assert.equal(timers.size,0,"systemowe ograniczenie ruchu zatrzymuje timer");
});

test("profil: mobilny układ i jedna maskotka otwierająca szafę",()=>{
 const css=html.slice(html.indexOf("<style>"),html.indexOf("</style>"));
 assert.match(css,/\.ekran-profil \.tresc\{display:block;min-height:0;overflow-y:auto;overflow-x:hidden\}/);
 assert.match(css,/\.ekran-profil \.kolumny\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.ekran-profil \.prof-col>\*\{flex:none;min-width:0\}/);assert.doesNotMatch(css,/display:contents/);
 const hero=html.slice(html.indexOf('<section class="pole gracz"'),html.indexOf('<section class="prof-results"'));
 assert.match(hero,/id="awatar"[^>]*aria-controls="gab-outfits"/);
 assert.match(hero,/id="profBall"/);assert.match(hero,/id="profPoziomPasek"/);assert.doesNotMatch(hero,/id="awatary"|data-awatar=/);
});
test("profil: klik maskotki otwiera tę samą garderobę bez zmiany dawnych danych",()=>{
 const start=html.indexOf("const profIkona="),stop=html.indexOf('$("nick").onchange=');
 const {c,$}=env();const akt={awatar:"🐺",nick:"Odkrywca",utworzono:"2026-10-01"},zapisy=[];
 c.Konto={profil:()=>akt,poziom:()=>({xp:9,poziom:2,postep:.04,doNastepnego:23}),ustaw:v=>{Object.assign(akt,v);zapisy.push(v);}};
 c.mojNick=()=>akt.nick;c.wRankingu=()=>false;$("pasek").style={};$("gab-outfits").hidden=true;$("gab-outfit-edit").click=()=>{$("gab-outfits").hidden=false;};
 vm.runInContext(html.slice(start,stop),c);c.gracz();assert.equal($("nick").value,"Odkrywca");$("awatar").onclick();
 assert.equal($("gab-outfits").hidden,false);assert.equal(akt.awatar,"🐺");assert.equal(zapisy.length,0);
});

test("profil: wszystkie dziewięć rzeczywistych statystyk, wektorowa hierarchia 3 + 6 i karty w albumie",async()=>{
 const {c,$}=env(),sourceIkony=html.slice(html.indexOf("const profIkona="),html.indexOf("function profOtworzSzafe("));
 vm.runInContext(sourceIkony,c);
 const dane={"dzis-seria":{n:3},"szostka-stat":{gry:4,wygrane:3},"cieplo-stat":{gry:2,suma:5},"saga-v1":{gw:{a:1,b:2}},"ciemno-ranking":{w:4,r:2,p:1}};
 c.Konto={poziom:()=>({xp:47})};c.czytaj=(k,d)=>dane[k]||d;
 c.localStorage={getItem:k=>({"lancuch-rekord":"11","dzis-best":"17"}[k]||null)};
 c.ZP={modulKart:()=>Promise.resolve({zaladuj:()=>Promise.resolve(),zdobyte:()=>({mam:new Set([1,2,3])})})};
 c.kafle();await new Promise(r=>setImmediate(r));
 const h=$("kafle").innerHTML,grupa=h.slice(h.indexOf("prof-stat-grid"),h.indexOf("prof-stat-list")),wyniki=h.slice(h.indexOf("prof-stat-list"));
 assert.equal((grupa.match(/class="prof-stat"/g)||[]).length,3);assert.equal((wyniki.match(/class="prof-stat"/g)||[]).length,6);
 for(const id of ["target","star","cards","flame","trophy","chain","duel","city","thermometer"])assert.match(h,new RegExp("stat-icons\\.svg\\?v=1#"+id+'"'));
 for(const text of ['>47</b>','>3</b>','>4/2/1</b>','>11</b>','>17</b>','>75%</b>','>2.5</b>'])assert.ok(h.includes(text),text);
 assert.equal($("ileKart").children[0].textContent,"3");
});

// Browser check on the real entry point, enabled on machines with Playwright/Chromium.
// PZ_PROFILE_BROWSER=1 PZ_PROFILE_URL=http://127.0.0.1:8765/profil.html node --test tests/profil-ui.test.cjs
test("profil: 320px i niski telefon, jedna maskotka otwiera garderobę (Chromium)",{skip:process.env.PZ_PROFILE_BROWSER!=="1"},async()=>{
 const {chromium}=require("playwright"),browser=await chromium.launch({headless:true,...(process.env.PZ_CHROMIUM?{executablePath:process.env.PZ_CHROMIUM}:{})});
 try{
 for(const [width,height] of [[320,480],[390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:"reduce",serviceWorkers:"block"});
  try{
   const page=await ctx.newPage(),url=process.env.PZ_PROFILE_URL||"http://127.0.0.1:8765/profil.html",origin=new URL(url).origin;
   await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await ctx.addInitScript(()=>{localStorage.setItem("profil-v1",JSON.stringify({nick:"Odkrywca",awatar:"🐺",utworzono:"2026-10-01",id:"lokalny-profil-test"}));localStorage.setItem("nauka-v1",JSON.stringify({"kontur:2477011":{ok:33}}));});
   await page.goto(url);await page.locator("#gab-outfit-edit:enabled").waitFor();await page.locator("#awatar").waitFor({state:"visible"});
   const hero=page.locator(".gracz"),before=await hero.boundingBox(),awatar=await page.locator("#awatar").boundingBox();assert.ok(before.height>=100);assert.ok(awatar.height>=44);
   await page.locator("#awatar").click();await page.locator("#gab-outfits").waitFor({state:"visible"});assert.equal(await page.locator("#awatary").count(),0);assert.equal(await page.locator("#gab-outfits").evaluate(e=>e.matches(":modal")),true);
   await page.locator('[data-outfit="beanie"]').click();assert.equal(await page.locator('#awatar [data-item="beanie"]').count(),1);assert.equal(await page.locator('#gab-dialog-ball [data-item="beanie"]').count(),1);await page.locator("#gab-wardrobe-close").click();assert.equal(await page.locator("#gab-outfits").isVisible(),false);
   assert.ok(await hero.evaluate(e=>e.scrollHeight<=e.clientHeight+1));assert.ok(await page.locator(".tresc").evaluate(e=>e.scrollHeight>e.clientHeight&&e.scrollWidth<=e.clientWidth+1));
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("profil-v1")).awatar),"🐺");
   assert.equal(await page.locator(".prof-stat").count(),9);
   await page.locator("#usun").scrollIntoViewIfNeeded();
   assert.ok(await page.locator("#usun").isVisible());
  }finally{await ctx.close();}
 }
 }finally{await browser.close();}
});

test("Garderoba: wejścia z planszy i własnej wizytówki rankingu, zapis stroju i Esc",{skip:process.env.PZ_PROFILE_BROWSER!=="1"},async()=>{
 const {chromium}=require("playwright"),browser=await chromium.launch({headless:true,...(process.env.PZ_CHROMIUM?{executablePath:process.env.PZ_CHROMIUM}:{})});
 const base=new URL("./",process.env.PZ_PROFILE_URL||"http://127.0.0.1:8765/profil.html");
 try{for(const width of [320,390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:width===320?480:844},serviceWorkers:"block",reducedMotion:"reduce"});
  try{
   await ctx.addInitScript(()=>{if(!localStorage.getItem("profil-v1"))localStorage.setItem("profil-v1",JSON.stringify({id:"local-avatar-test",nick:"Tester",utworzono:"2026-10-01"}));localStorage.setItem("pk-wszystko","1");sessionStorage.setItem("pk-ekran","1");});
   const page=await ctx.newPage();await page.route("**/*",r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
   await page.goto(new URL("index.html",base).href);await page.locator("#pionek").click();await page.waitForURL("**/profil.html?wyglad=1");
   await page.locator("#gab-outfits:modal").waitFor();await page.locator('[data-outfit="beanie"]').click();assert.equal(await page.locator('#gab-dialog-ball [data-item="beanie"]').count(),1);
   await page.keyboard.press("Escape");assert.equal(await page.locator("#gab-outfits").isVisible(),false);
   await page.goBack();await page.locator('#pionek [data-item="beanie"]').waitFor();
   await page.goto(new URL("ranking.html",base).href);await page.locator("#entry-avatar").click();await page.locator("#gab-outfits:modal").waitFor();
   await page.locator("#gab-wardrobe-close").click();assert.equal(await page.locator("#gab-outfits").isVisible(),false);
  }finally{await ctx.close();}
 }}finally{await browser.close();}
});
