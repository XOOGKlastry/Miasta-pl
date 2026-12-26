const {test}=require("node:test");
const assert=require("node:assert/strict");const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const src=read("wstep.js");
const DATA=JSON.parse(src.match(/^ const DEMO_MAP=(.*);$/m)[1]);
function harness(od=1){
 const handlers={},nodes=new Map(),storageWrites=[];
 function N(sel){if(!nodes.has(sel)){const st=new Set();nodes.set(sel,{innerHTML:"",outerHTML:"",textContent:"",attrs:{},dataset:{},tagName:"DIV",classList:{add(x){st.add(x)},contains(x){return st.has(x)},toggle(x,on){if(on===undefined)on=!st.has(x);on?st.add(x):st.delete(x);return on}},setAttribute(k,v){this.attrs[k]=v},focus(){},scrollTop:0});}return nodes.get(sel);}
 const root={...N('root'),querySelector:s=>s==='[data-pd]'?null:N(s),querySelectorAll:s=>[],addEventListener(k,f){handlers[k]=f},remove(){}};
 const ctx={window:{},setTimeout,clearTimeout,matchMedia:()=>({matches:true}),document:{getElementById:()=>null,createElement:t=>t==='section'?root:{},head:{appendChild(){}},body:{children:[],appendChild(){}},addEventListener(){},removeEventListener(){},querySelector:()=>null},localStorage:{getItem(){return null},setItem(...x){storageWrites.push(x)}},sessionStorage:{setItem(...x){storageWrites.push(x)}}};
 vm.createContext(ctx);vm.runInContext(src,ctx);
 const modes=["map","area","plate","type","list","board","compare","true","shape","challenge","warm","route"];
 const modeButtons=modes.map(k=>Object.assign(N("mode:"+k),{dataset:{dlMode:k}}));
 const deck={...N('deck'),dataset:{live:"map",liveLink:"1"},querySelector:N,querySelectorAll:s=>s==="[data-dl-mode]"?modeButtons:[]};
 ctx.window.Wstep.pokaz({od});
 const pdBodyNode={...N("[data-pd-body]"),querySelector:N};
 const pdDeck={querySelector:s=>s==="[data-pd-body]"?pdBodyNode:N(s)};
 const click=(sel,el={})=>handlers.click({clientX:el.x,clientY:el.y,target:{closest:s=>s===sel?{...N("click:"+sel),...el,closest:s=>s==="[data-live]"?deck:s==="[data-pd-training]"?pdDeck:null}:null}});
 const pdClick=(act,attrs={})=>click("[data-pd-action]",{dataset:{pdAction:act,...attrs}});
 const switchMode=k=>click("[data-dl-mode]",{dataset:{dlMode:k}});
 const submit=v=>{const inp=N("input");inp.value=v;const form={querySelector:s=>s==="input"?inp:null,closest:()=>deck};let prevented=false;handlers.submit({target:{closest:s=>s==="[data-dl-form]"?form:null},preventDefault(){prevented=true}});assert.equal(prevented,true);};
 const feedback=()=>N("[data-dl-feedback]").innerHTML;
 return {api:ctx.window.Wstep,N,deck,switchMode,submit,click,feedback,storageWrites,modes,pdClick,pdBodyNode};
}
test("Przewodnik zastępuje zrzuty interaktywnymi pełnymi pytaniami",()=>{
 const h=harness();assert.match(h.N(".ws-karta").innerHTML,/data-live="map"/);
 assert.doesNotMatch(src,/src="podglad\/|data-podglad=/);
 for(const k of h.modes){h.switchMode(k);assert.equal(h.deck.dataset.live,k);const dom=h.N(".ws-live-panel").innerHTML;assert.match(dom,/TRENING · BEZ PUNKTÓW/);assert.match(dom,/data-dl-feedback/);assert.match(dom,/Zagraj/);}
 assert.deepEqual(h.storageWrites,[]);
});
test("Wskazanie na rzeczywistej mapie i osobne zatwierdzenie, kilometry jak w grze",()=>{
 const h=harness();const [x,y]=DATA.city;assert.ok(h.api.demoDist(x,y)<.2);assert.ok(h.api.demoDist(250,250)>100);
 const map=(x,y)=>h.click("[data-dl-map]",{x,y,getScreenCTM(){return {inverse:()=>({})}},createSVGPoint(){return {matrixTransform(){return {x:this.x,y:this.y}}}}});
 map(250,250);
 assert.match(h.feedback(),/Znacznik ustawiony/);assert.doesNotMatch(h.N("[data-dl-mark]").innerHTML,/Gdynia|dl-map-line/);
 h.click("[data-dl-confirm]");assert.match(h.feedback(),/km od Gdyni/);assert.match(h.N("[data-dl-mark]").innerHTML,/dl-map-line/);
 h.click("[data-dl-replay]");map(x,y);h.click("[data-dl-confirm]");assert.match(h.feedback(),/Bardzo blisko/);assert.deepEqual(h.storageWrites,[]);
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
 h.switchMode("list");h.submit("brzeski");assert.match(h.feedback(),/1\/12/);
 h.submit("powiat brzeski");assert.match(h.feedback(),/już jest/);
 h.submit("miasto Opole");assert.match(h.feedback(),/2\/12/);
 for(const g of DATA.list.items.filter(x=>!["brzeski","Opole"].includes(x.n)))h.submit(g.n);
 assert.match(h.feedback(),/Wszystkie 12/);
 assert.equal((h.N("[data-dl-list]").outerHTML.match(/class="filled"/g)||[]).length,12);
 assert.match(h.N("[data-dl-listmap]").innerHTML,/kędzierzyńsko-kozielski/);assert.deepEqual(h.storageWrites,[]);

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
 h.submit("Katowice");assert.match(h.feedback(),/cieplej/i);h.submit("Kraków");assert.match(h.feedback(),/Trafione/);
 h.switchMode("route");h.submit("powiat opolski");assert.match(h.feedback(),/Opole → powiat opolski → powiat strzelecki/);
 assert.deepEqual(h.storageWrites,[]);
});
test("Powtórzenie minipokazu resetuje listę bez zapisu nagród",()=>{
 const h=harness();h.switchMode("list");h.submit("Opole");assert.match(h.feedback(),/1\/12/);
 h.click("[data-dl-replay]");h.submit("Opole");assert.match(h.feedback(),/1\/12/);
 assert.deepEqual(h.storageWrites,[]);
});

test("Osadzone dane zgodne dokładnie z projekcją i aktualnymi danymi właściwych gier",()=>{
 const {build}=require("../narzedzia/generuj-wstep-dane.cjs");
 const actual=build(path.join(__dirname,".."));
 assert.equal(JSON.stringify(DATA),JSON.stringify(actual));assert.equal(DATA.warm.length,2479);
 assert.equal(DATA.list.items.length,12);assert.ok(DATA.counties.length>10000);
 assert.ok(DATA.shape.d.length>1000);
 // Zestaw miast pochodzi z Konturówki, a nie środka obwiedni powiatu.
 const K=JSON.parse(read("konturowka.json")).zestawy.find(z=>z.id==="wojewodzkie").o;
 assert.deepEqual(DATA.board.map(x=>x.n),K.map(x=>x.n));
});
test("Podbój: prawdziwe dane i oddzielny scenariusz bez zapisu",()=>{
 const h=harness(3),html=h.N(".ws-karta").innerHTML;
 assert.match(html,/Granice 380 powiatów/);assert.match(html,/nie aktualny stan gry/);assert.match(html,/href="podboj.html"/);
 assert.match(html,/PRÓBA TRENINGOWA/);assert.match(html,/Bez punktów, monet i zapisu/);
 assert.doesNotMatch(src,/data-pd-proba|PD_GRACZE|podboj-mini\.json|Wypróbuj zwycięstwo|Przetestuj zwycięstwo|Online\.podboj|conq_start|conq_wynik/);
 assert.match(html,/ball-pl/);assert.match(html,/ball-ah/);assert.doesNotMatch(html,/data-pd-pion/);
 const topo=require("../topojson-client.min.js");
 for(const n of ["powiaty.topojson","powiaty-lekkie.json"]){
   const t=JSON.parse(read(n)),g=t.objects.powiaty.geometries,nb=topo.neighbors(g),index=k=>g.findIndex(x=>x.properties.k===k),prop=k=>g[index(k)].properties;
   assert.deepEqual(Array.from(h.api.pdNeighbors).sort(),nb[index("1609")].map(i=>g[i].properties.k).sort());
   for(const r of h.api.pdRounds){
     if(r.t==="s")assert.equal(nb[index(r.pair[0])].includes(index(r.pair[1])),r.answer==="Tak");
     if(r.t==="k"){assert.equal(r.answer,"powiat "+prop(r.county).n);assert.ok(DATA.list.items.some(x=>x.k===r.county&&x.d));}
   }
 }
 const ctx={window:{}};vm.createContext(ctx);vm.runInContext(read("tablice-powiaty.js"),ctx);
 const b=JSON.parse(read("baza.json"));
 for(const r of h.api.pdRounds){
   if(r.t==="t")assert.equal(ctx.window.POWIATY.find(x=>x.kod===r.plate).nazwa,r.answer);
   if(r.t==="p"){
     const gm=b.gminy.find(x=>x.k===r.gmina);assert.ok(gm);assert.match(r.q,new RegExp(gm.n));
     assert.equal(r.answer,"powiat "+DATA.list.items.find(x=>x.k===gm.k.slice(0,4)).n);
   }
   assert.equal(r.opts.filter(x=>x===r.answer).length,1);
 }
});
test("Podbój: wybór, osiem odpowiedzi, próg pięciu, obrona i brak udawanego zdobycia",()=>{
 const h=harness(3),r=h.api.pdRounds;
 const body=()=>h.pdBodyNode.innerHTML,click=h.pdClick;
 assert.equal(r.length,8);
 click("pick",{pdTarget:"1661"});assert.equal(body(),"");
 click("pick",{pdTarget:"1609"});assert.match(body(),/potrzeba 5 z 8/);
 click("start");assert.match(body(),/Pytanie 1 z 8/);
 function finish(n){
   r.forEach((q,i)=>{
     const idx=q.opts.indexOf(q.answer),a=i<n?idx:(idx+1)%q.opts.length;
     click("answer",{pdAnswer:String(a)});assert.match(body(),i<n?/Dobrze!/:/Nie tym razem/);
     // A second click cannot inflate the score or change a wrong answer.
     const once=body();click("answer",{pdAnswer:String(idx)});assert.equal(body(),once);
     click("next");
     if(i<7)assert.match(body(),new RegExp("Pytanie "+(i+2)+" z 8"));
   });
 }
 finish(4);assert.match(body(),/Nie udało się zdobyć powiatu/);assert.doesNotMatch(body(),/class="pd-region pd-owned"/);
 click("replay");assert.match(body(),/Wybierz wolny powiat/);
 click("pick",{pdTarget:"1609"});click("start");finish(5);
 assert.match(body(),/Powiat zdobyty w treningu!/);assert.match(body(),/Obrona: 5 \/ 8/);
 assert.equal((body().match(/class="pd-region pd-owned"/g)||[]).length,1);
 assert.equal((body().match(/class="pd-region pd-neighbor"/g)||[]).length,h.api.pdNeighbors.length);
 click("replay");click("pick",{pdTarget:"1609"});click("start");finish(8);
 assert.match(body(),/Twierdza w treningu!/);assert.match(body(),/Zwykły atak nie odbierze twierdzy/);
 assert.deepEqual(h.storageWrites,[]);
 const notDone=h.api.pdOutcome([true,true,true,true,true]);assert.equal(notDone.won,false);assert.equal(notDone.fortress,false);
});
test("Kształt Krakowa ma rzeczywistą granicę i zdjęcie lotnicze offline, nie ujawnia nazwy",()=>{
 const h=harness();h.switchMode("shape");const html=h.N(".ws-live-panel").innerHTML;
 assert.match(html,/data:image\/webp;base64/);assert.match(html,/clip-path="url\(#ws-ksztalt-/);assert.ok(html.includes(DATA.shape.d));
 assert.doesNotMatch(html,/Kraków/);
 h.submit("Opole");assert.match(h.N("[data-dl-shape-count]").textContent,/1 \/ 6/);
 h.submit("Kraków");assert.match(h.feedback(),/granice Krakowa/);
 assert.deepEqual(h.storageWrites,[]);
});
test("Gmina dnia ma realne nazwy, wybór niejednoznacznych i nie zdradza celu",()=>{
 const h=harness();h.switchMode("warm");assert.doesNotMatch(h.N(".ws-live-panel").innerHTML,/Kraków/);
 h.submit("nieistniejaca-gmina");assert.match(h.feedback(),/Nie ma gminy/);
 const counts=new Map();for(const g of DATA.warm)counts.set(g[1],(counts.get(g[1])||0)+1);
 const duplicate=[...counts].find(([n,c])=>c>1)[0];h.submit(duplicate);assert.match(h.feedback(),/Jest kilka gmin/);assert.match(h.N("[data-dl-warmmatches]").innerHTML,/data-dl-warm=/);
 h.submit("Warszawa");assert.match(h.feedback(),/km/);h.submit("Warszawa");assert.match(h.feedback(),/już była/);
 const neighbor=DATA.warm.find(g=>g[5]&&g[2]===g[1]);h.submit(neighbor[2]);assert.match(h.feedback(),/graniczy.*Gorąco/);
 assert.deepEqual(h.storageWrites,[]);
});
