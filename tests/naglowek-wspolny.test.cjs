const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const read=p=>fs.readFileSync(p,"utf8");
const first=s=>s.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0]||"";
const globalRow=h=>h.match(/<!--pa-global-->([\s\S]*?)<!--\/pa-global-->/)?.[1]?.replace(' id="jokery"',"").replace(' aria-current="page"',"").replace('<span class="znacz hidden" id="kolNowe">0</span>',"");
test("Jedna statyczna belka marki i zasobów we wszystkich ekranach gracza",()=>{
 const files=fs.readdirSync('.').filter(p=>p.endsWith(".html")&&read(p).includes('class="ekran-'));
 const base=globalRow(first(read("index.html")));
 assert.ok(base);assert.ok(files.length>=35);
 for(const p of files){
   const s=read(p),h=first(s);
   assert.equal(globalRow(h),base,p);
   assert.doesNotMatch(h,/puchar|href="ranking\.html/);
   assert.equal((h.match(/class="zp-jk"/g)||[]).length,1,p);
   assert.equal((h.match(/class="zp-kol"/g)||[]).length,1,p);
   assert.equal((h.match(/class="zp-mon"/g)||[]).length,1,p);
   assert.match(h,/pa-game-wordmark[^>]*alt="Polski Atlas: The Game"/);
   assert.match(h,/button type="button" class="zp-jk"[^>]*aria-label="Podpowiedzi 50\/50/);
   assert.match(h,/class="zp-kol" href="karty\.html"/);
   assert.match(h,/pa-context-row/);
   assert.match(s,/<\/header><script>ZPStart.naglowek\(\)<\/script>/);
   assert.match(s,/naglowek\.js\?v=10/);
   assert.match(s,/naglowek\.css\?v=7/);
 }
 assert.match(read("index.html"),/id="jokery"/);
 assert.match(first(read("profil.html")),/id="ikonaProfil"/);
 assert.match(first(read("tablice.html")),/id="btnMode"/);
 assert.match(first(read("tablice.html")),/id="hudStreakCell"/);
 assert.match(first(read("gdzie.html")),/id="round"/);
 assert.match(first(read("trasa.html")),/id="wroc"/);
 assert.match(first(read("ranking.html")),/<h1>Ranking<small>odkrywcy/);
 for(const p of ["index.html","codzienne.html","gry.html","ranking.html","profil.html","podboj.html"])
   assert.match(read(p),/<a href="ranking\.html"[^>]*data-n="znajomi"[^>]*><svg[^>]*>[\s\S]*?<\/svg>Ranking<\/a>/);
 assert.match(read("sw.js"),/naglowek\.css\?v=7/);
 assert.match(read("sw.js"),/naglowek\.js\?v=10/);
 assert.match(read("wspolne.js"),/naglowek\.js\?v=10/);
});
test("Odznaka wiadomości na Rankingu, 50/50 otwiera skarbiec bez salda i bez podwójnego zdarzenia",()=>{
 let badge=null,rankRemoved=0,labels={};
 const events=[];
 const hint={tagName:"BUTTON",dataset:{},addEventListener:(type,fn)=>events.push(type)};
 const nav={querySelector:s=>badge,appendChild:b=>badge=b,setAttribute:(k,v)=>labels[k]=v};
 const h={querySelectorAll:s=>s===".zp-jk"?[hint]:[]};
 const win={addEventListener(){}};
 const d={readyState:"loading",addEventListener(){},getElementById(){return null},querySelector:s=>s==="body header"?h:s.includes('data-n="znajomi"')?nav:null,querySelectorAll:()=>[{remove:()=>rankRemoved++}],createElement:()=>({remove:()=>badge=null})};
 vm.runInNewContext(read("naglowek.js"),{window:win,document:d,location:{pathname:"/gry.html",search:""}});
 win.ZPNaglowek.dodaj();win.ZPNaglowek.dodaj();
 assert.equal(rankRemoved,2);assert.deepEqual(events,["click"]);
 win.ZPNaglowek.odznaka(3);assert.equal(badge.textContent,3);assert.equal(nav.href,"ranking.html");assert.match(labels["aria-label"],/Ranking.*3/);
 win.ZPNaglowek.odznaka(12);assert.equal(badge.textContent,"9+");
 win.ZPNaglowek.odznaka(0);assert.equal(badge,null);assert.equal(nav.href,"ranking.html");
});
