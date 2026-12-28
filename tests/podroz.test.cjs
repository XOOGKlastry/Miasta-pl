const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const M=require("../podroz-model.js"),DATA=require("../podroz-dane.json");
function seeded(seed){let s=Math.imul(seed+1,100003);return()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296;}
test("13 rzeczywistych tras z oficjalnymi źródłami, 3 autostrady i 10 linii",()=>{
 assert.equal(M.validate(DATA),DATA);
 assert.equal(DATA.routes.length,13);
 assert.equal(DATA.routes.filter(r=>r.type==="road").length,3);
 assert.equal(DATA.routes.find(r=>r.id==="lk9").points[0],"Warszawa Wschodnia");
 assert.ok(DATA.routes.find(r=>r.id==="lk9").points.indexOf("Malbork")<DATA.routes.find(r=>r.id==="lk9").points.indexOf("Tczew"));
 assert.deepEqual(DATA.routes.find(r=>r.id==="a2").points,["w. Świecko","Rzepin","Poznań","w. Modła (Konin)","w. Łódź Północ","w. Konotopa (Warszawa)"]);
});
test("Każde losowane pytanie zachowuje kierunek, kolejność i prawdziwe końce (oba kierunki)",()=>{
 let forward=0,reverse=0;
 for(let seed=0;seed<100;seed++)for(const r of DATA.routes)for(const level of [3,4,5]){
   const q=M.makeRound(r,level,seeded(seed));
   assert.ok(q.order.length>=3&&q.order.length<=level);
   assert.equal(new Set(q.options).size,q.order.length);
   assert.deepEqual([...q.options].sort(),[...q.order].sort());
   assert.notDeepEqual(q.options,q.order);
   const sequence=[q.start,...q.order,q.finish].map(x=>r.points.indexOf(x));
   assert.ok(sequence.every(x=>x>=0));
   const sign=Math.sign(sequence.at(-1)-sequence[0]);
   assert.ok(sequence.every((x,i)=>!i||sign*(x-sequence[i-1])>0));
   if(sign===1)forward++;else reverse++;
 }
 assert.ok(forward>0&&reverse>0);
});
test("Sesja mieszana gwarantuje oba typy tras, bez powtórek",()=>{
 for(let seed=0;seed<20;seed++){
  const rounds=M.session(DATA,"mixed",4,seeded(seed));
  assert.equal(rounds.length,5);assert.equal(new Set(rounds.map(x=>x.id)).size,5);
  assert.equal(rounds.filter(x=>x.type==="road").length,2);
  assert.equal(rounds.filter(x=>x.type==="rail").length,3);
  assert.ok(M.session(DATA,"road",5,seeded(seed)).every(x=>x.type==="road"));
  assert.equal(M.session(DATA,"road",5,seeded(seed)).length,3);
  assert.equal(M.session(DATA,"rail",5,seeded(seed)).length,5);
 }
});
test("Ocena przyznaje punkty tylko za prawidłową pozycję i odrzuca zły zestaw",()=>{
 const round={order:["A","B","C","D"]};
 assert.deepEqual(M.grade(round,["A","B","D","C"]),{ok:2,n:4,positions:[true,true,false,false],perfect:false,prefix:2});
 assert.equal(M.grade(round,["A","B","C","D"]).perfect,true);
 assert.equal(M.grade(round,["A","A","B","C"]),null);
 assert.equal(M.grade(round,["A","B","C","F"]),null);
 assert.equal(M.grade(round,["A"]),null);
 assert.equal(M.grade(round,null),null);
});
test("Zmiana kolejności nie modyfikuje wejścia; rekord sumuje rzeczywiste pozycje",()=>{
 const list=["A","B","C"];
 assert.deepEqual(M.move(list,1,-1),["B","A","C"]);
 assert.deepEqual(M.move(list,0,-1),list);
 assert.deepEqual(list,["A","B","C"]);
 assert.deepEqual(M.summary([{ok:3,n:3,perfect:true},{ok:2,n:5,perfect:false}]),{ok:5,n:8,percent:63,perfect:1,rounds:2});
});
test("Nieprawidłowe dane, duplikaty, źródła i ustawienia blokują rundę",()=>{
 for(const patch of [{points:["A","B","C","D","A"]},{source:"brak"},{id:DATA.routes[1].id},{type:"unknown"}]){
  const d=structuredClone(DATA);Object.assign(d.routes[0],patch);assert.throws(()=>M.validate(d));
 }
 const d=structuredClone(DATA);d.sources.plk.url="javascript:alert(1)";assert.throws(()=>M.validate(d));
 assert.throws(()=>M.session(DATA,"bad",4));assert.throws(()=>M.session(DATA,"mixed",1));
});
test("Ekran gry działa z wspólną belką i nie zapisuje monet, kart lub podpowiedzi",()=>{
 const h=fs.readFileSync("podroz.html","utf8"),js=fs.readFileSync("podroz.js","utf8");
 assert.match(h,/<!--pa-global-->/);assert.match(h,/nawigacja-gier\.js\?v=\d/);
 assert.match(h,/id="pd-stations"/);
 assert.doesNotMatch(js,/ZP\.(zeton|zapisz|dodajJoker|nagrodaDnia|kartyPoGrze)\(/);
 assert.match(js,/localStorage\.setItem\("podroz-rekord-v1-/);
});
test("Tablica drogowa i kolejowa odsłania wyłącznie wybór gracza, potem prawidłową kolejność",()=>{
 const h=fs.readFileSync("podroz.html","utf8"),js=fs.readFileSync("podroz.js","utf8"),css=fs.readFileSync("podroz.css","utf8"),sw=fs.readFileSync("sw.js","utf8");
 assert.match(h,/id="pd-board-title"/);
 assert.match(h,/id="pd-board-counter"/);
 assert.match(js,/grade\?answer:selected\[i\]\|\|""/);
 assert.match(js,/previousSlots\[i\]!==name/);
 assert.match(js,/Twój wybór: /);
 assert.match(js,/PRAWIDŁOWA KOLEJNOŚĆ/);
 assert.match(js,/nie odległości w km/);
 assert.match(js,/nie rozkład jazdy/);
 assert.match(css,/@keyframes pd-sign-reveal/);assert.match(css,/@keyframes pd-flap/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\).*\.pd-name\.pd-flip.*animation:none/);
 for (const asset of ["podroz.css?v=2","podroz.js?v=3"]) {assert.ok(h.includes(asset));assert.ok(sw.includes(asset));}
});
