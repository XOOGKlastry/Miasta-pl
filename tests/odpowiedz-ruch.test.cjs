const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const R=require("../odpowiedz-ruch.js");
const read=f=>fs.readFileSync(f,"utf8");
function elem(d=""){
  const attr={d},classes=new Set();
  return {attr,classes,setAttribute:(k,v)=>{attr[k]=v;if(k==="class"){classes.clear();v.split(" ").forEach(x=>classes.add(x));}},getAttribute:k=>attr[k],classList:{add:k=>classes.add(k)},cloneNode:()=>elem(attr.d),remove(){this.removed=true;}};
}
test("Kontur odpowiedzi zachowuje wszystkie pierścienie i nie rusza pierwotnego konturu",()=>{
  const base=elem("M3 3L5 5Z M6 6L7 7Z"),kids=[],svg={querySelector:s=>s===".obrys"?base:null,querySelectorAll:()=>kids.filter(x=>!x.removed),appendChild:x=>kids.push(x)};
  assert.equal(R.kontur(svg,true),true);
  assert.equal(kids[0].attr.d,base.attr.d);assert.equal(base.attr.pathLength,undefined);
  assert.equal(kids[0].attr.pathLength,"1");assert.ok(kids[0].classes.has("zp-kontur-ok"));
  R.kontur(svg,false);assert.equal(kids[0].removed,true);assert.ok(kids[1].classes.has("zp-kontur-poznaj"));
  R.wyczyscKontur(svg);assert.equal(kids[1].removed,true);
  assert.equal(R.kontur(null,true),false);
});
test("Płynne rysowanie odległości obsługuje SVG Leafleta, a bez SVG zostaje statyczna linia",()=>{
  const l=elem();assert.equal(R.linia({getElement:()=>l}),true);assert.equal(l.attr.pathLength,"1");assert.ok(l.classes.has("zp-rysowana"));assert.equal(R.linia({}),false);
  assert.equal(R.odleglosc(0),"0 m");assert.equal(R.odleglosc(.069),"< 100 m");assert.equal(R.odleglosc(.6),"600 m");assert.equal(R.odleglosc(5.126),"5,1 km");assert.equal(R.odleglosc(152.44),"152 km");assert.equal(R.odleglosc(NaN),"–");
});
test("Ograniczone animacje: przeskok do kadru bez fly, normalnie lot",()=>{
  const calls=[],map={stop:()=>calls.push("stop"),fitBounds:(b,o)=>calls.push(["fit",b,o.animate]),flyToBounds:(b,o)=>calls.push(["fly",b,o.duration])};
  const source=read("odpowiedz-ruch.js");for(const reduced of [true,false]){
    const window={};vm.runInNewContext(source,{window,matchMedia:()=>({matches:reduced})});
    window.ZPOdpowiedzRuch.kadr(map,"bbox",{duration:.6});}
  assert.deepEqual(calls,["stop",["fit","bbox",false],"stop",["fly","bbox",.6]]);
});
test("Dwa ekrany podłączają animację dopiero po odpowiedzi, a SW buforuje dokładne wersje",()=>{
  const g=read("gdzie.html"),k=read("ksztalt.html"),sw=read("sw.js"),css=read("odpowiedz-ruch.css");
  for(const path of ["odpowiedz-ruch.js?v=1","odpowiedz-ruch.css?v=1"]){assert.ok(g.includes(path)&&k.includes(path)&&sw.includes(path));}
  assert.match(g,/game\.answered=true;[\s\S]*ZPOdpowiedzRuch\.linia\(l\)/);
  assert.match(g,/radius:5000,/);assert.match(g,/ZPOdpowiedzRuch\.odleglosc\(d\)/);assert.match(g,/g\.auto\?"Punkt po czasie":"Twój punkt"/);
  assert.match(k,/function answer\(o,btn\)\{[\s\S]*game\.answered=true;[\s\S]*ZPOdpowiedzRuch\.kontur\(\$\("shape"\),ok\)/);
  assert.match(k,/function next\(\)\{[\s\S]*wyczyscKontur/);
  assert.match(css,/@media\(prefers-reduced-motion:no-preference\)/);assert.match(css,/stroke-dashoffset:1/);
});
function ui(){
  const nodes=new Map();
  const el=()=>{const set=new Set();return {textContent:"",innerHTML:"",children:[],classList:{add:(...x)=>x.forEach(k=>set.add(k)),remove:(...x)=>x.forEach(k=>set.delete(k)),toggle:(x,v)=>v?set.add(x):set.delete(x),contains:k=>set.has(k)},querySelector:()=>el()};};
  const $=n=>{if(!nodes.has(n))nodes.set(n,el());return nodes.get(n);};
  return {$,nodes};
}
test("Rzeczywista funkcja answer w Kształcie rozlicza tylko raz i odsłania prawidłowy kontur",()=>{
  const {$}=ui(),p={k:"2477011",full:"Tychy",woj:"śląskie",typ:"gmina miejska",powiat:"Tychy"},o={k:"2461011"},game={qs:[{p,opts:[p,o]}],i:0,pts:0,hits:0,res:[],rodzaj:"gmina",wpis:false,answered:false};
  const calls=[],ZP={zapisz:(...v)=>calls.push(v),dopiszEncykl:()=>{}};
  const src=read("ksztalt.html").split("function answer(o,btn){")[1].split("function endGame(){")[0];
  const ctx=vm.createContext({game,$,ZP,PG:null,drawInset:v=>calls.push(["inset",v.k]),ZPOdpowiedzRuch:{kontur:(svg,yes)=>calls.push(["kontur",svg===$("shape"),yes])},next:()=>{}});
  vm.runInContext("function answer(o,btn){"+src,ctx);ctx.answer(p,null);ctx.answer(p,null);
  assert.equal(game.pts,2);assert.equal(game.hits,1);assert.equal(game.res.length,1);assert.equal($("pytanie").textContent,"Tychy");
  assert.deepEqual(calls,[["gmina",p.k,true],["kontur",p.k,true,true],["inset",p.k],["kontur",true,true]]);
});
test("Rzeczywisty handler Gdzie rysuje od wskazania do celu i nie dubluje punktów",()=>{
  const {$}=ui(),c={name:"Tychy",woj:"śląskie",lat:50.123,lon:18.99},g={lat:50.5,lon:19.1};
  const game={qs:[c],i:0,guess:g,answered:false,pts:0,kms:[],res:[],multi:false,gr:[0,0],grKm:[[],[]]},draw=[],persist=[];
  const layer=(kind,p,opts)=>({kind,p,opts,addTo(){draw.push(this);return this;},bindTooltip(){return this;},getElement(){return elem();}});
  const L={circle:(p,o)=>layer("circle",p,o),polyline:(p,o)=>layer("line",p,o),circleMarker:(p,o)=>layer("point",p,o),latLngBounds:p=>({pad:()=>p})};
  const map={getSize:()=>({y:300}),stop(){},flyToBounds(){}};
  const ZP={km:(a,b)=>{assert.equal(a,c);assert.equal(b,g);return 43.2;},ocenaGdzie:()=>({razem:775,naglowek:"Błąd 43 km",trafione:false}),zapisz:(...v)=>persist.push(v),dopiszEncykl(){}};
  const etykiety={pokaz(){}},ov={clearLayers(){}},ctx=vm.createContext({$,game,ZP,L,map,ov,etykiety,PIN:{},fmt:String,ZPOdpowiedzRuch:R,next(){}});
  const src=read("gdzie.html").split('$("okBtn").onclick=()=>{')[1].split("\nfunction endGame(){")[0];
  vm.runInContext('$("okBtn").onclick=()=>{'+src,ctx);
  $("okBtn").onclick();$("okBtn").onclick();
  assert.equal(game.pts,775);assert.equal(game.res.length,1);assert.equal($("odlLiczba").textContent,"43 km");
  assert.equal(draw.filter(x=>x.kind==="line").length,1);const l=draw.find(x=>x.kind==="line");
  assert.equal(JSON.stringify(l.p),JSON.stringify([[g.lat,g.lon],[c.lat,c.lon]]));
  assert.equal(draw.find(x=>x.kind==="circle").opts.radius,5000);
  assert.deepEqual(persist,[["miasto",c.name,false]]);
});
