const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const read=f=>fs.readFileSync(f,"utf8");
const L=h=>{const rgb=h.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
const contrast=(a,b)=>{const [x,y]=[L(a),L(b)].sort((a,b)=>a-b);return(y+.05)/(x+.05)};
test("Nowe barwy: czytelny papier, żółty przycisk, sukces i błąd; nie zmieniają znaku gry",()=>{
 for(const [a,b] of [["FFF8E7","3A2A14"],["F4BF46","3A2A14"],["287E4B","FFFFFF"],["B43D34","FFFFFF"],["719E65","1D2E18"]])assert.ok(contrast(a,b)>=4.5,a+" / "+b);
 const a=read("plansza.css"),g=read("wspolne.css"),n=read("naglowek.css");
 assert.match(a,/--krem:#FFF8E7/);assert.match(a,/--zolt:#F4BF46/);assert.match(g,/--ok:#287E4B;--red:#B43D34/);
 assert.match(g,/html\.plansza \.app \.pytanie\{font-family:Rubik/);
 assert.match(n,/body\.ekran-gry \.siatka a\.gra :is\(\.znak-k,\.znak-z\)\{[^}]*position:static/);
 assert.match(n,/body\.ekran-codzienne \.dzien \.rzad \.klocek\{position:static/);
 assert.match(read("gry.html"),/class="pole trening-skrot" href="statystyki.html"/);
});
test("Nowe wersje arkuszy i maskotki w offline oraz na ekranach, z osobną stroną powtórki",()=>{
 const sw=read("sw.js");
 for(const p of ["plansza.css?v=7","wspolne.css?v=30","komputer.css?v=3","naglowek.css?v=7","polandball.js?v=10","wspolne.js?v=53","powtorka.html","powtorka-model.js?v=1","powtorka.css?v=1","powtorka.js?v=1","gminy.topojson?v=17"])assert.ok(sw.includes('"./'+p+'"'),p);
 const p=read("powtorka.html");
 assert.match(p,/id="pow-top"/);assert.match(p,/wspolne\.css\?v=30/);assert.match(p,/naglowek\.css\?v=7/);
 assert.match(read("powtorka.js"),/PB\.odpowiedz\(r\.trafione,visualStreak\)/);
});
function service(scope,keys,fetchFn=()=>Promise.reject(Error("offline"))){
 const events={},deleted=[],lookup=[];const caches={keys:async()=>keys,delete:async k=>deleted.push(k),match:async q=>{lookup.push(q);return q==="./powtorka.html"?"powtorka":undefined;}};
 const self={registration:{scope},clients:{claim:async()=>{}},addEventListener:(k,f)=>events[k]=f};
 const context={self,caches,URL,location:{origin:"https://xoogklastry.github.io"},fetch:fetchFn,Response:{error:()=>"ERROR"}};
 vm.runInNewContext(read("sw.js"),context);
 return {events,deleted,lookup};
}
test("Nowy cache gry nigdy nie kasuje cache Atlasu ani wersji testowej",async()=>{
 const keys=["mapa-shell-20261223","polskoznawca-v109-ruch-powrot","test-polskoznawca-v109-ruch-powrot",read("sw.js").match(/CACHE = PREFIX \+ "([^"]+)"/)[1],"inna-apka"];
 const f=service("https://xoogklastry.github.io/Miasta-pl/",keys);let v;f.events.activate({waitUntil:p=>v=p});await v;assert.deepEqual(f.deleted,["polskoznawca-v109-ruch-powrot"]);
 const t=service("https://xoogklastry.github.io/Miasta-pl/test/",keys);t.events.activate({waitUntil:p=>v=p});await v;assert.deepEqual(t.deleted,["test-polskoznawca-v109-ruch-powrot"]);
});
test("Powtórka z TERYT otwiera swoją stronę także z fallbackiem offline",async()=>{
 const f=service("https://xoogklastry.github.io/Miasta-pl/",[]);let p;
 f.events.fetch({request:{method:"GET",url:"https://xoogklastry.github.io/Miasta-pl/powtorka.html?rodzaj=gmina&kod=2478011",mode:"navigate"},respondWith:v=>p=v});
 assert.equal(await p,"powtorka");assert.equal(f.lookup.at(-1),"./powtorka.html");assert.ok(!f.lookup.includes("./index.html"));
});
