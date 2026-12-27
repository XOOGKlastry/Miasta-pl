const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const code=fs.readFileSync("wspolne.js","utf8");
const mod=code.slice(code.indexOf("let pbBlad="),code.indexOf("/* gry z własnym zegarem"));
function fixture({reduced=false,waapi=true}={}){
  let now=0,id=0;const ticks=new Map(),events=new Map(),head=[];
  const anim=(frames,options)=>({frames,options,paused:false,cancelled:false,pause(){this.paused=true},cancel(){this.cancelled=true}});
  const el=()=>({children:[],style:{},classList:{add(){},remove(){},toggle(){}},appendChild(n){this.children.push(n)},setAttribute(){},...(waapi?{animate:anim}:{})});
  const doc={hidden:false,head:{appendChild(n){head.push(n)}},getElementById(s){return head.find(n=>n.id===s)},createElement:el,addEventListener(n,f){events.set(n,f)},removeEventListener(n){events.delete(n)}};
  const ctx=vm.createContext({document:doc,window:{matchMedia:()=>({matches:reduced})},Date:{now:()=>now},setInterval:f=>(ticks.set(++id,f),id),clearInterval:n=>ticks.delete(n),console});
  vm.runInContext(mod,ctx);
  const box=el(),fill=el();let ended=0;
  const start=(opts={})=>ctx.pasek(box,fill,10,()=>ended++,()=>false,opts);
  return {ctx,box,fill,start,get ended(){return ended},get tickCount(){return ticks.size},advance(ms){now+=ms;[...ticks.values()].forEach(f=>f())},hide(){doc.hidden=true;events.get("visibilitychange")?.()},show(){doc.hidden=false;events.get("visibilitychange")?.()}};
}
test("Kulka przesuwa się dokładnie do końca wypełnienia i obraca o 3 pełne obroty",()=>{
 const f=fixture(),z=f.start(),k=f.box._kulkaCzasu;
 assert.equal(k.img.src,"kulka.svg");
 assert.equal(k.ruch.frames[0].left,"100%");
 assert.equal(k.ruch.frames[1].left,"0%");
 assert.equal(k.obrot.frames[1].transform,"rotate(-1080deg)");
 assert.equal(k.ruch.options.duration,f.fill._ruch.options.duration);
 f.advance(4000);z.dodaj(2000);
 assert.equal(k.ruch.frames[0].left,"80%");
 assert.equal(k.ruch.options.duration,8000);
 z.stop();assert.equal(k.ruch.paused,true);assert.equal(k.obrot,null);assert.equal(k.img.style.transform,"none");assert.equal(f.tickCount,0);
 f.start();assert.equal(f.box.children.length,1);assert.equal(k.ruch.frames[0].left,"100%");
 f.advance(10000);assert.equal(f.ended,1);
});
test("Pauza poza grą zatrzymuje wszystkie animacje, a Podbój/walka liczą czas w tle",()=>{
 const f=fixture(),z=f.start();f.advance(3000);f.hide();const k=f.box._kulkaCzasu;
 assert.ok(k.ruch.paused&&k.obrot.paused&&f.fill._ruch.paused);
 f.advance(8000);assert.equal(z.zostalo(),7000);f.show();
 assert.equal(k.ruch.options.duration,7000);assert.equal(k.ruch.frames[0].left,"70%");
 z.stop();const b=f.start({wTle:true});f.hide();f.advance(10000);
 assert.equal(b.zostalo(),0);assert.equal(f.ended,1);
});
test("Bez obracania w trybie ograniczonego ruchu i fallback bez WAAPI",()=>{
 const f=fixture({reduced:true});f.start();assert.equal(f.box._kulkaCzasu.obrot,null);assert.notEqual(f.box._kulkaCzasu.ruch,null);
 const g=fixture({waapi:false});g.start();g.advance(5000);assert.equal(g.fill.style.width,"50%");assert.equal(g.box._kulkaCzasu.tor.style.left,"50%");
 g.advance(5000);assert.equal(g.ended,1);
});

test("Własny strój w zegarze nie przesuwa środka i zmienia się przy kolejnej rundzie",()=>{
 const f=fixture();let src="data:image/svg+xml,test";f.ctx.window.PB={zegarSrc:()=>src};let z=f.start(),k=f.box._kulkaCzasu;assert.equal(k.img.src,src);assert.equal(k.ruch.frames[0].left,"100%");z.stop();
 src="kulka.svg";f.start();assert.equal(k.img.src,src);assert.equal(k.ruch.frames[1].left,"0%");assert.equal(k.img.width,28);
});

test("Zerowa szerokość kotwicy nie dodaje szerokości do przewijanej strony",()=>{assert.match(code,/\.zp-kulka-tor\{position:absolute;left:100%;top:0;width:0;/);});
