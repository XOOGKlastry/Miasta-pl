const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("Plansza: marka, nawigacja, osobny wiersz liczników i opcje w nagłówku zamiast belki",()=>{
 const h=read("index.html"),head=h.slice(h.indexOf('<header class="gora pa-board-header pa-common-header">'),h.indexOf('</header><script>ZPStart.naglowek()'));
 assert.match(head,/class="pa-game-wordmark"/); assert.match(head,/id="kraina"/);assert.match(head,/class="pa-board-metrics"/);
 for(const id of ["sumaGw","seria","kolNowe"])assert.equal((h.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
 assert.equal((head.match(/class="zp-mon"/g)||[]).length,1);
 assert.match(head,/stat-icons\.svg\?v=1#star/);assert.match(head,/stat-icons\.svg\?v=1#flame/);
 assert.doesNotMatch(head,/puchar|ranking\.html/);
 assert.match(head,/class="pa-context-row"/);assert.match(head,/class="zp-jk"/);assert.match(head,/id="jokery"/);
 assert.match(read("naglowek.css"),/pa-global-row\{display:grid;grid-template-columns:minmax\(0,1fr\) max-content 44px/);
 assert.match(read("naglowek.css"),/pa-board-metrics\{display:flex;align-items:center/);
 assert.doesNotMatch(h,/id="(?:planszaPasek|dzisBtn|kostkaBtn)"|function kostka\(/);
 assert.match(head,/id="planszaMenuBtn"[^>]+aria-haspopup="dialog"/);
 assert.match(h,/<dialog id="planszaMenu"/);assert.match(h,/data-sz="1"/);assert.match(h,/data-sz="2"/);
 assert.match(h,/href="paszport.html\?sezon=/);assert.match(h,/id="wydBtn"/);
 assert.match(read("naglowek.js"),/function odznakaDnia\(\)/);assert.match(read("plansza.css"),/\.zp-dzien\{/);

});
test("Jeden własny zestaw ikon statystyk i Polandball zamiast wyboru zwierząt",()=>{
 const sprite=read("stat-icons.svg"),profile=read("profil.html"),konto=read("konto.js");
 const ids=[...sprite.matchAll(/<symbol id="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
 for(const id of ["target","flame","star","cards","chain","duel","trophy","city","thermometer","chart","map","book","settings","person","progress","rank","lock","back","chevron","check","close","coin","edit"])assert.ok(ids.includes(id),id);
 assert.equal(ids.filter(i=>i.startsWith("avatar-")).length,12);
 assert.doesNotMatch(konto,/AWATARY|awatar:.*Math\.random/);
 assert.doesNotMatch(profile,/Konto\.ustaw\(\{awatar:|data-awatar=/);assert.match(profile,/aria-controls="gab-outfits"/);
 assert.match(read("sw.js"),/stat-icons\.svg\?v=1/);
});

// Oba sezony muszą prezentować nazwy wszystkich typów pytań silnika.
test("Żaden typ pytania na planszy nie wyświetla undefined",()=>{
 const vm=require("node:vm"),ctx={window:{},localStorage:{getItem:()=>null}};vm.createContext(ctx);
 vm.runInContext(read("saga.js"),ctx);
 const t=vm.runInContext('('+read("index.html").match(/const TYPY=(\{[^;]+\});/)[1]+')',ctx);
 const q=vm.runInContext('('+read("wyzwanie.html").match(/const TYPY=(\{[^;]+\});/)[1]+')',ctx);
 for(const sezon of [1,2])for(let n=0;n<ctx.window.Saga.ILE;n++)for(const g of ctx.window.Saga.poziom(n,sezon).gry){assert.ok(t[g.t],g.t);assert.equal(t[g.t],q[g.t][1],g.t);}
});
