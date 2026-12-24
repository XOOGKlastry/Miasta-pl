const {test}=require("node:test");
const assert=require("node:assert/strict");const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const src=read("wstep.js");
function harness(){
 const handlers={},nodes=new Map(),storageWrites=[];
 function N(sel){if(!nodes.has(sel)){const st=new Set();nodes.set(sel,{innerHTML:"",outerHTML:"",textContent:"",attrs:{},dataset:{},tagName:"DIV",classList:{add(x){st.add(x)},contains(x){return st.has(x)},toggle(x,on){if(on===undefined)on=!st.has(x);on?st.add(x):st.delete(x);return on}},setAttribute(k,v){this.attrs[k]=v},focus(){},scrollTop:0});}return nodes.get(sel);}
 const root={...N('root'),querySelector:s=>s==='[data-pd]'?null:N(s),querySelectorAll:s=>[],addEventListener(k,f){handlers[k]=f},remove(){}};
 const ctx={window:{},setTimeout,clearTimeout,matchMedia:()=>({matches:true}),document:{getElementById:()=>null,createElement:t=>t==='section'?root:{},head:{appendChild(){}},body:{children:[],appendChild(){}},addEventListener(){},removeEventListener(){},querySelector:()=>null},localStorage:{getItem(){return null},setItem(...x){storageWrites.push(x)}},sessionStorage:{setItem(...x){storageWrites.push(x)}}};
 vm.createContext(ctx);vm.runInContext(src,ctx);
 const modes=["map","area","plate","type","list","board","compare","true","shape","challenge","warm","route"];
 const modeButtons=modes.map(k=>Object.assign(N("mode:"+k),{dataset:{dlMode:k}}));
 const deck={...N('deck'),dataset:{live:"map",liveLink:"1"},querySelector:N,querySelectorAll:s=>s==="[data-dl-mode]"?modeButtons:[]};
 ctx.window.Wstep.pokaz({od:1});
 const click=(sel,el={})=>handlers.click({target:{closest:s=>s===sel?{...N("click:"+sel),...el,closest:s=>s==="[data-live]"?deck:null}:null}});
 const switchMode=k=>click("[data-dl-mode]",{dataset:{dlMode:k}});
 const submit=v=>{const inp=N("input");inp.value=v;const form={querySelector:s=>s==="input"?inp:null,closest:()=>deck};let prevented=false;handlers.submit({target:{closest:s=>s==="[data-dl-form]"?form:null},preventDefault(){prevented=true}});assert.equal(prevented,true);};
 const feedback=()=>N("[data-dl-feedback]").innerHTML;
 return {api:ctx.window.Wstep,N,deck,switchMode,submit,click,feedback,storageWrites,modes};
}
test("Przewodnik zastępuje zrzuty interaktywnymi pełnymi pytaniami",()=>{
 const h=harness();assert.match(h.N(".ws-karta").innerHTML,/data-live="map"/);
 assert.doesNotMatch(src,/src="podglad\/|data-podglad=/);
 for(const k of h.modes){h.switchMode(k);assert.equal(h.deck.dataset.live,k);const dom=h.N(".ws-live-panel").innerHTML;assert.match(dom,/POKAZ · BEZ PUNKTÓW/);assert.match(dom,/data-dl-feedback/);assert.match(dom,/Zagraj/);}
 assert.deepEqual(h.storageWrites,[]);
});
test("Punkty mapy opierają się na rzeczywistym położeniu Gdyni",()=>{
 const h=harness();assert.ok(h.api.demoDist(130.4,19.7)<1e-6);assert.ok(h.api.demoDist(206.1,127)>100);
 h.click("[data-dl-point]",{dataset:{dlPoint:"206.1,127"}});
 assert.match(h.feedback(),/Zielony punkt pokazuje Gdynię/);assert.match(h.N("[data-dl-mark]").innerHTML,/dl-map-line/);
 h.click("[data-dl-point]",{dataset:{dlPoint:"130.4,19.7"}});assert.match(h.feedback(),/Bardzo blisko/);assert.deepEqual(h.storageWrites,[]);
});
test("Zaznaczanie powiatu i odpowiedzi ABC",()=>{
 const h=harness();h.switchMode("area");assert.match(h.N(".ws-live-panel").innerHTML,/data-dl-area="A"/);
 h.click("[data-dl-area]",{dataset:{dlArea:"B"}});assert.match(h.feedback(),/Zaznacz inne pole/);
 h.click("[data-dl-area]",{dataset:{dlArea:"A"}});assert.match(h.feedback(),/powiat mikołowski/i);
 h.switchMode("plate");h.click("[data-dl-choice]",{dataset:{dlChoice:"Słupsk"}});assert.match(h.feedback(),/Spróbuj innej/);
 h.click("[data-dl-choice]",{dataset:{dlChoice:"Suwałki"}});assert.match(h.feedback(),/BS to Suwałki/);
});
test("Wpisywanie, ortofotomapa offline, lista bez duplikatów",()=>{
 const h=harness();h.switchMode("type");const dom=h.N(".ws-live-panel").innerHTML;assert.match(dom,/data:image\/webp;base64/);assert.match(dom,/© GUGiK/);
 h.submit("Wrocław");assert.match(h.feedback(),/nie ta nazwa/);h.submit("warszawa");assert.match(h.feedback(),/To Warszawa/);
 h.switchMode("list");h.submit("Bialystok");assert.match(h.feedback(),/1\/3/);
 h.submit("Białystok");assert.match(h.feedback(),/już jest/);
 h.submit("Lomza");assert.match(h.feedback(),/2\/3/);
 h.submit("Suwałki");assert.match(h.feedback(),/Wszystkie 3/);
 assert.equal((h.N("[data-dl-list]").outerHTML.match(/class="filled"/g)||[]).length,3);assert.deepEqual(h.storageWrites,[]);
});
test("Konturówka: poprawna odpowiedź skreśla nazwę i pokazuje kolejny punkt",()=>{
 const h=harness();h.switchMode("board");h.click("[data-dl-choice]",{dataset:{dlChoice:"Kraków"}});
 assert.match(h.feedback(),/Spróbuj jeszcze raz/);
 for(const name of ["Warszawa","Kraków","Gdańsk"]){h.click("[data-dl-choice]",{dataset:{dlChoice:name}});assert.match(h.N("[data-dl-board]").innerHTML,new RegExp(name));}
 assert.match(h.feedback(),/Cała mini-tablica skreślona/);assert.match(h.N("[data-dl-board]").innerHTML,/3 \/ 3/);
 assert.deepEqual(h.storageWrites,[]);
});
test("Porównania i dzienne: prawdziwe wartości i sąsiedztwo z bazy",()=>{
 const d=JSON.parse(read("podboj-mini.json")),B=JSON.parse(read("baza.json")),p=k=>d.p.find(x=>x.k===k);
 assert.ok(p("1661").nb.includes("1609"));assert.ok(p("1609").nb.includes("1611"));
 const h=harness();h.switchMode("compare");h.click("[data-dl-choice]",{dataset:{dlChoice:"↑ Więcej"}});
 const pop=B.powiaty.find(x=>x.k==="1261").ludnosc.toLocaleString("pl-PL");
 assert.equal(h.N("[data-dl-value]").textContent,pop);h.switchMode("warm");h.submit("Warszawa");assert.match(h.feedback(),/km/);
 h.submit("Katowice");assert.match(h.feedback(),/Cieplej/);h.submit("Kraków");assert.match(h.feedback(),/Trafione/);
 h.switchMode("route");h.submit("powiat opolski");assert.match(h.feedback(),/Opole → powiat opolski → powiat strzelecki/);
 assert.deepEqual(h.storageWrites,[]);
});
test("Powtórzenie minipokazu resetuje listę bez zapisu nagród",()=>{
 const h=harness();h.switchMode("list");h.submit("Łomża");assert.match(h.feedback(),/1\/3/);
 h.click("[data-dl-replay]");h.submit("Łomża");assert.match(h.feedback(),/1\/3/);
 assert.deepEqual(h.storageWrites,[]);
});
