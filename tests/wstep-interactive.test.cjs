const {test}=require("node:test");
const assert=require("node:assert/strict");const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const src=read("wstep.js"),DATA=JSON.parse(src.match(/^ const DEMO_MAP=(.*);$/m)[1]);
const pionki=require("../podboj-pionki.js");
function harness(){
 const handlers={},nodes=new Map(),storageWrites=[],timers=new Map();
 let t=1000,visible=true,reduce=false,serial=0,mounts=0;
 const DateFake=class extends Date{static now(){return t;}};
 function N(sel){if(!nodes.has(sel)){const st=new Set();nodes.set(sel,{innerHTML:"",outerHTML:"",textContent:"",attrs:{},dataset:{},tagName:"DIV",classList:{add(x){st.add(x)},remove(x){st.delete(x)},contains(x){return st.has(x)},toggle(x,on){if(on===undefined)on=!st.has(x);on?st.add(x):st.delete(x);return on}},setAttribute(k,v){this.attrs[k]=v},hasAttribute(k){return k in this.attrs},focus(){},scrollTop:0});}return nodes.get(sel);}
 const deck={...N("deck"),dataset:{trailer:"map,area,plate",trailerKey:"map",trailerLink:"0"},querySelector:N,querySelectorAll:()=>[],getBoundingClientRect:()=>visible?{top:160,bottom:640}:{top:900,bottom:1400}};
 const root={...N("root"),querySelector:N,querySelectorAll:s=>s==="[data-trailer]"?[deck]:[],addEventListener(k,f){handlers[k]=f},remove(){}};
 const ctx={window:{PodbojPionki:pionki,WstepPaczka:{render:()=>'<section data-pack-preview><button type="button">Zobacz kartę</button></section>',mount:()=>{mounts++;}},innerHeight:800,matchMedia:()=>({matches:reduce}),setInterval:f=>{timers.set(++serial,f);return serial},clearInterval:k=>timers.delete(k)},Date:DateFake,document:{hidden:false,getElementById:()=>null,createElement:t=>t==="section"?root:{},head:{appendChild(){}},body:{children:[],appendChild(){}},addEventListener(){},removeEventListener(){},querySelector:()=>null},localStorage:{getItem(){return null},setItem(...x){storageWrites.push(x)}},sessionStorage:{setItem(...x){storageWrites.push(x)}}};
 vm.createContext(ctx);
 if(fs.existsSync(path.join(__dirname,"..","wstep-podboj-ekonomia.js")))vm.runInContext(read("wstep-podboj-ekonomia.js"),ctx);
 vm.runInContext(src,ctx);
 const click=(sel,el={})=>handlers.click({target:{closest:s=>s===sel?el:null}});
 const action=el=>click("[data-zt-replay],[data-zt-pause],[data-zt-next]",{...el,closest:()=>deck});
 const advance=(ms=5600)=>{t+=ms;[...timers.values()].forEach(f=>f());};
 return {api:ctx.window.Wstep,N,deck,root,click,action,advance,timers,storageWrites,visibility:v=>visible=v,reduce:v=>reduce=v,mounts:()=>mounts};
}
test("Dalej od razu, zwiastuny nie wymagają udziału gracza",()=>{
 const h=harness();h.api.pokaz({od:0});assert.equal(h.N(".ws-dalej").disabled,false);
 assert.match(h.N(".ws-karta").innerHTML,/data-trailer="challenge,wrong"/);
 h.click(".ws-dalej");assert.match(h.N(".ws-karta").innerHTML,/data-trailer="map,area,plate,type,list,board,compare,true"/);
 assert.doesNotMatch(h.N(".ws-karta").innerHTML,/data-zt-mode|zt-tabs/);
 assert.match(h.N(".ws-karta").innerHTML,/Scenka 1 z 8/);
 for(const k of ["map","area","plate","type","list","board","compare","true","challenge","wrong","shape","warm","route","capture","siege","bonk"]){
   const dom=h.api.trailerPanel(k,true);assert.match(dom,/ANIMOWANY POKAZ/);
   assert.match(dom,/class="zt-visual" inert aria-hidden="true"/);
   assert.doesNotMatch(dom,/<button|<input|<form|data-dl-|data-pd-action/);
 }
 assert.deepEqual(h.storageWrites,[]);
});
test("Autoodtwarzanie zmienia scenkę, zatrzymuje się poza ekranem i respektuje pauzę",()=>{
 const h=harness();h.api.pokaz({od:1});assert.equal(h.timers.size,1);
 h.advance();assert.equal(h.deck.dataset.trailerKey,"area");
 h.visibility(false);h.advance(1);h.advance();assert.equal(h.deck.dataset.trailerKey,"area");assert.ok(h.deck.classList.contains("zt-paused"));
 h.visibility(true);h.advance(1);assert.equal(h.deck.dataset.trailerKey,"area");h.advance();assert.equal(h.deck.dataset.trailerKey,"plate");
 const pause={...h.N("pause"),dataset:{},hasAttribute:k=>k==="data-zt-pause"};h.action(pause);assert.equal(h.deck.dataset.paused,"1");h.advance();assert.equal(h.deck.dataset.trailerKey,"plate");
 h.action(pause);h.advance();assert.equal(h.deck.dataset.trailerKey,"map");
 h.reduce(true);h.advance();assert.equal(h.deck.dataset.trailerKey,"map");assert.equal(h.N("[data-zt-pause]").hidden,true);
 assert.equal(h.N("[data-zt-next]").hidden,false);
 h.action({dataset:{},hasAttribute:k=>k==="data-zt-next"});assert.equal(h.deck.dataset.trailerKey,"area");
 h.action({dataset:{},hasAttribute:k=>k==="data-zt-replay"});assert.equal(h.deck.dataset.trailerKey,"map");
 h.click(".ws-pom");assert.equal(h.timers.size,0);assert.deepEqual(h.storageWrites,[]);
});
test("Autentyczne demonstracje: mapa, tablica, zdjęcie lotnicze i lista",()=>{
 const h=harness(),p=k=>h.api.trailerPanel(k);
 assert.ok(h.api.demoDist(...DATA.city)<.2);assert.ok(h.api.demoDist(250,250)>100);
 assert.ok(p("map").includes(DATA.counties));assert.match(p("map"),/Gdynia · mniej niż 1 km/);
 assert.ok(p("area").includes(DATA.area.items[0].d));assert.match(p("area"),/Powiat mikołowski/);
 assert.match(p("plate"),/zt-correct[^>]*><small>B<\/small><b>Suwałki/);
 assert.match(p("type"),/data:image\/webp;base64/);assert.match(p("type"),/zt-typed">Warszawa/);
 assert.equal((p("list").match(/class="zt-area zt-list-fill"/g)||[]).length,12);
 assert.match(p("list"),/12 \/ 12 powiatów/);
 assert.equal((p("board").match(/class="zt-chalk"/g)||[]).length,3);assert.match(p("board"),/Warszawa/);
 assert.ok(p("shape").includes(DATA.shape.d));assert.match(p("warm"),/Gorąco/);assert.match(p("route"),/Opole → powiat opolski → powiat strzelecki/);
});
test("Osadzone dane zgodne dokładnie z projekcją i aktualnymi danymi właściwych gier",()=>{
 const {build}=require("../narzedzia/generuj-wstep-dane.cjs");
 const actual=build(path.join(__dirname,".."));
 assert.equal(JSON.stringify(DATA),JSON.stringify(actual));assert.equal(DATA.warm.length,2479);
 assert.equal(DATA.list.items.length,12);assert.ok(DATA.counties.length>10000);assert.ok(DATA.shape.d.length>1000);
 const K=JSON.parse(read("konturowka.json")).zestawy.find(z=>z.id==="wojewodzkie").o;
 assert.deepEqual(DATA.board.map(x=>x.n),K.map(x=>x.n));
});
test("Podbój: rzeczywisty wolny powiat, odcięte Opole, odbicie z oryginalnym efektem gry",()=>{
 const h=harness();h.api.pokaz({od:3});
 const html=h.N(".ws-karta").innerHTML;assert.match(html,/data-trailer="capture,bonk,siege,tarcza,atak,dochod,stolica-woj,stolica"/);
 assert.match(html,/6 \/ 8/);assert.match(html,/5 poprawnych z 8/);assert.match(html,/nie aktualny stan gry/);
 assert.match(html,/href="podboj.html"/);assert.match(html,/granice 380 powiatów/i);
 assert.doesNotMatch(src,/Online\.podboj|conq_start|conq_wynik|Przetestuj zwycięstwo|data-pd-action/);
 const capture=h.api.trailerPanel("capture"),siege=h.api.trailerPanel("siege"),bonk=h.api.trailerPanel("bonk");
 const target=DATA.list.items.find(g=>g.k==="1609"),city=DATA.list.items.find(g=>g.k==="1661");
 assert.ok(capture.includes('class="zt-county zt-capture" d="'+target.d));
 assert.ok(siege.includes('class="zt-county zt-siege-target" d="'+city.d));assert.match(siege,/zt-flame/);assert.match(siege,/48 h/);
 assert.match(bonk,/pd-map-battle/);assert.match(bonk,/pd-bat-move/);assert.match(bonk,/pd-impact/);assert.match(bonk,/ball-pl/);assert.match(bonk,/ball-cz/);
 const topo=require("../topojson-client.min.js");
 for(const n of ["powiaty.topojson","powiaty-lekkie.json"]){
   const t=JSON.parse(read(n)),g=t.objects.powiaty.geometries,nb=topo.neighbors(g),index=k=>g.findIndex(x=>x.properties.k===k);
   assert.deepEqual(Array.from(h.api.pdNeighbors).sort(),nb[index("1609")].map(i=>g[i].properties.k).sort());
   assert.deepEqual(nb[index("1661")].map(i=>g[i].properties.k),["1609"]);
   assert.ok(nb[index("1609")].includes(index("1611")));
 }
 assert.deepEqual(h.storageWrites,[]);
});
test("Cały Podbój odtwarza się sam w zamierzonej kolejności, a powtórka wraca do pytań",()=>{
 const h=harness(),order=["capture","bonk","siege","tarcza","atak","dochod","stolica-woj","stolica"];
 h.deck.dataset.trailer=order.join(",");h.deck.dataset.trailerKey=order[0];
 h.api.pokaz({od:3});assert.doesNotMatch(h.N(".ws-karta").innerHTML,/data-zt-mode|zt-tabs/);
 order.forEach((key,i)=>{
   assert.equal(h.deck.dataset.trailerKey,key);assert.match(h.N(".zt-sequence").innerHTML,new RegExp("Scenka "+(i+1)+" z "+order.length));
   h.advance(10000);
 });
 assert.equal(h.deck.dataset.trailerKey,"capture");h.advance(10000);assert.equal(h.deck.dataset.trailerKey,"bonk");
 h.action({dataset:{},hasAttribute:k=>k==="data-zt-replay"});assert.equal(h.deck.dataset.trailerKey,"capture");
 assert.deepEqual(h.storageWrites,[]);
});
test("Paczka: prawdziwy renderer jest interaktywny, po odsłonięciu nie restartuje się automatycznie",()=>{
 const h=harness();h.deck.dataset.trailer="pack";h.deck.dataset.trailerKey="pack";h.api.pokaz({od:4});const html=h.N(".ws-karta").innerHTML;
 assert.match(html,/zt-visual zt-pack-live">/);assert.match(html,/data-pack-preview/);
 assert.doesNotMatch(html,/data-demo-karty|data-demo-ulepsz|hologram/);
 assert.doesNotMatch(src,/Karty\.(?:otworzPaczke|nagrodaZa|losuj)\(/);
 assert.equal(h.mounts(),1);h.advance(56000);assert.equal(h.mounts(),1);
 h.action({dataset:{},hasAttribute:k=>k==="data-zt-replay"});assert.equal(h.mounts(),2);
 assert.deepEqual(h.storageWrites,[]);
});
test("Krótki pokaz: jedna automatyczna sekwencja, ostatnia paczka pozostaje do obejrzenia",()=>{
 const h=harness();h.deck.dataset.trailer="challenge,wrong,capture,bonk,siege,pack";h.deck.dataset.trailerKey="challenge";h.deck.dataset.trailerKind="short";
 let finished=0;
 h.api.pokaz({po:()=>finished++});assert.match(h.root.innerHTML,/data-trailer="challenge,wrong,capture,bonk,siege,pack"/);
 assert.doesNotMatch(h.root.innerHTML,/Gdzie co jest|ws-wagi|st-pole/);
 for(const [ms,key] of [[3500,"wrong"],[3500,"capture"],[4200,"bonk"],[3800,"siege"],[3800,"pack"]]){
  h.advance(ms);assert.equal(h.deck.dataset.trailerKey,key);
 }
 assert.equal(h.mounts(),1);h.advance(56000);assert.equal(h.deck.dataset.trailerKey,"pack");assert.equal(h.mounts(),1);
 h.click(".ws-pom,[data-graj]");assert.equal(finished,1);assert.equal(h.timers.size,0);assert.deepEqual(h.storageWrites,[]);
});
