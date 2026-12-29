const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const read=f=>fs.readFileSync(f,"utf8");
const start=read("start.js");
function harness(reduced=false) {
 const calls=[],timers=[],nodes=[];
 const target={isConnected:true,closest:()=>null,getBoundingClientRect:()=>({left:292,top:18,right:332,bottom:56,width:40,height:38}),animate:(frames,opt)=>{calls.push({kind:"glow",frames,opt});return {}}};
 const source={closest:()=>null,getBoundingClientRect:()=>({left:20,top:400,right:340,bottom:450,width:320,height:50})};
 const document={hidden:false,body:{appendChild(el){nodes.push(el)}},querySelector:s=>s===".target"?target:s===".source"?source:null,
   createElement(){return {style:{},setAttribute(k,v){this[k]=v},remove(){this.removed=true},animate(frames,opt){const a={};calls.push({kind:"flight",frames,opt,a});return a}}}};
 const window={innerWidth:360,innerHeight:740,matchMedia:()=>({matches:reduced})};
 vm.runInNewContext(start.split("window.ZPStart=")[0],{window,document,setTimeout:(f,ms)=>timers.push([f,ms])});
 return {api:window.ZPWaluty,document,target,source,calls,timers,nodes};
}
test("trzy waluty mają inne sylwetki, wspólne źródło i bezpieczną nazwę dostępną dla czytnika",()=>{
 const h=harness(),ids=Array.from(read("waluty.svg").matchAll(/<symbol id="([^"]+)"/g),m=>m[1]);
 assert.deepEqual(ids,["coin","token","hint"]);
 for(const k of ids) {
  const svg=h.api.svg(k,true);
  assert.match(svg,new RegExp("waluty.svg\\?v=1#"+k));
  assert.match(svg,/role="img" aria-label="[^"]+"/);
  assert.doesNotMatch(svg,/clipPath|<text/);
 }
 assert.equal(h.api.svg("nieznane"),"");
 assert.match(h.api.svg("hint"),/ik5050/);
 assert.match(h.api.svg("token"),/aria-hidden="true"/);
});
test("nagroda nie leci, gdy nie istnieje cel, karta jest ukryta albo liczba nie jest dodatnia",()=>{
 const h=harness();
 assert.equal(h.api.lot("token",0,h.target,h.source),false);
 assert.equal(h.api.lot("token",-3,h.target,h.source),false);
 assert.equal(h.api.lot("token",1,null,h.source),false);
 assert.equal(h.nodes.length,0);
 h.document.hidden=true;
 assert.equal(h.api.lot("token",1,h.target,h.source),false);
});
test("rzeczywisty lot +2 żetony do albumu: jeden element, 860 ms i sprzątanie",()=>{
 const h=harness();
 assert.equal(h.api.lot("token",2,".target",".source"),true);
 assert.equal(h.nodes.length,1);
 assert.match(h.nodes[0].innerHTML,/#token/);
 assert.match(h.nodes[0].innerHTML,/\+2</);
 assert.equal(h.calls[0].kind,"flight");
 assert.equal(h.calls[0].opt.duration,860);
 h.calls[0].a.onfinish();
 assert.equal(h.nodes[0].removed,true);
 assert.equal(h.calls[1].kind,"glow");
});
test("reduced motion zachowuje informację +5 oraz nie używa animacji",()=>{
 const h=harness(true);
 assert.equal(h.api.lot("coin",5,h.target,h.source),true);
 assert.match(h.nodes[0].innerHTML,/#coin/);
 assert.equal(h.nodes[0]["aria-label"],"+5 · Monety Podboju");
 assert.equal(h.calls.length,0);
 h.timers[0][0]();assert.equal(h.nodes[0].removed,true);
});
test("header przestaje rysować systemową monetę oraz nie mnoży id c5050",()=>{
 const h=harness(),coin={querySelector:s=>coin.innerHTML?.includes("pa-waluta")?{}:null},hint={classList:{contains:()=>false}};
 h.api.naglowek({querySelectorAll:s=>s.includes(".zp-mon")?[coin]:[hint]});
 assert.match(coin.innerHTML,/#coin/);assert.match(hint.outerHTML,/#hint/);
});
test("animacja żetonów i podpowiedzi jest wyłącznie po zapisanej nagrodzie",()=>{
 const code=read("wspolne.js"),a=code.indexOf("function zeton(n)"),b=code.indexOf("/* ---- podpowiedzi 50/50",a);
 const j=code.indexOf("function dodajJoker("),k=code.indexOf("function seriaOdp",j);
 const db=new Map([["karty-zetony","7"],["jokery","3"]]),events=[];
 let blocked=false;
 const ZPWaluty={lot(typ,n){events.push({typ,n,stored:db.get(typ==="token"?"karty-zetony":"jokery")})}};
 const ctx={window:{ZPWaluty},ZPWaluty,document:{querySelector(){return null},getElementById(){return null}},localStorage:{getItem:key=>db.get(key),setItem(key,value){if(blocked)throw Error("blocked");db.set(key,value)}},lotNagrody(){},komunikat(){},odswiezJoker(){},ZP_JK_ODS:null,jokery:()=>+db.get("jokery")};
 vm.createContext(ctx);vm.runInContext(code.slice(a,b)+code.slice(j,k),ctx);
 ctx.zeton(2);ctx.dodajJoker(1);
 assert.deepEqual(events,[{typ:"token",n:2,stored:"9"},{typ:"hint",n:1,stored:"4"}]);
 blocked=true;ctx.zeton(3);ctx.dodajJoker(1);
 assert.equal(events.length,2);assert.equal(db.get("karty-zetony"),"9");assert.equal(db.get("jokery"),"4");
});
test("Podbój nie animuje już rozliczonego wyniku po ponownym otwarciu, a stara cena/nagroda nie uległa zmianie",()=>{
 assert.match(read("podboj-gra.js"),/if\(zap&&zap\.wynik\)\{pokazKoniec\(zap\.wynik,zap\.res\|\|\[\]\);return;\}/);
 assert.match(read("podboj-gra.js"),/if\(swiezy&&!w\.powtorka&&w\.wynik!=='juz'&&window\.ZPWaluty\)/);
 assert.match(read("podboj.js"),/ZPNaglowek\.saldo\(JA\.monety\)/);
 assert.match(read("naglowek.js"),/if\(!isNaN\(poprz\)&&ile>poprz/);
 assert.match(read("karty.js"),/const DUPLIKAT=2/);
});
test("typografia: Rubik i Bungee, bez przypadkowych rodzin w interfejsie tablic",()=>{
 assert.match(read("naglowek.css"),/--pa-font-ui:Rubik,RubikZ,system-ui,sans-serif/);
 assert.match(read("naglowek.css"),/--pa-font-title:Bungee,BungeeZ/);
 assert.doesNotMatch(read("tablice.html"),/Oxanium|JetBrains Mono|JetBrains\+Mono/);
 assert.match(read("konturowka.css"),/Kalam/);
 assert.match(read("karty.js"),/Barlow Condensed/);
});
