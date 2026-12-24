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
  for(const id of ["awatar","awatary","nick","poziom","pasek","doNast","profPoziomPasek","kafle","kiZet","kiPasek","profPaczkaPasek","metody","motyw","usun"])assert.ok(html.includes('id="'+id+'"'),id);
  assert.match(html,/href="statystyki\.html"/);assert.match(html,/href="karty\.html"/);assert.match(html,/src="polandball\.js\?v=7"/);
  assert.match(html,/K\.migracja\(\)/);assert.match(html,/K\.zdobyte\(\)\.mam/);assert.match(html,/z%25/);
});

test("profil: maskotka mruga po chwili, wraca do miny i reaguje na dotknięcia",()=>{
 const {c,$,messages}=env(),timers=new Map();let i=0;
 c.window.setTimeout=(f,ms)=>{timers.set(++i,{f,ms});return i};
 c.window.clearTimeout=k=>timers.delete(k);
 const run=ms=>{const [key,x]=[...timers].find(([,x])=>x.ms===ms);timers.delete(key);x.f()};
 c.profMascot({xp:9,doNastepnego:23});const el=$("profBall");assert.equal(messages.at(-1),"proud");
 run(3100);assert.equal(messages.at(-1),"blink");run(145);assert.equal(messages.at(-1),"proud");
 const start=messages.length;for(let n=0;n<12;n++)el.onclick();assert.equal(new Set(messages.slice(start)).size,12);
 assert.equal(timers.size,1,"poprzednie mrugnięcie nie trwa równolegle");
 c.window.matchMedia=()=>({matches:true});el.onclick();assert.equal(timers.size,0,"systemowe ograniczenie ruchu zatrzymuje timer");
});
