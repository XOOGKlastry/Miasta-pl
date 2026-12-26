const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("Plansza: marka, nawigacja, osobny wiersz liczników i bezkolizyjny dock",()=>{
 const h=read("index.html"),head=h.slice(h.indexOf('<header class="gora pa-board-header pa-common-header">'),h.indexOf('</header><script>ZPStart.naglowek()'));
 assert.match(head,/class="pa-game-wordmark"/); assert.match(head,/id="kraina"/);assert.match(head,/class="pa-board-metrics"/);
 for(const id of ["sumaGw","seria","kolNowe"])assert.equal((h.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
 assert.equal((head.match(/class="zp-mon"/g)||[]).length,1);
 assert.match(head,/stat-icons\.svg\?v=1#star/);assert.match(head,/stat-icons\.svg\?v=1#flame/);
 assert.doesNotMatch(head,/puchar|ranking\.html/);
 assert.match(head,/class="pa-context-row"/);assert.match(head,/class="zp-jk"/);assert.match(head,/id="jokery"/);
 assert.match(read("naglowek.css"),/pa-global-row\{display:grid;grid-template-columns:minmax\(0,1fr\) max-content 44px/);
 assert.match(read("naglowek.css"),/pa-board-metrics\{display:flex;align-items:center/);
 assert.match(h,/\.pa-map-dock \.kostka-btn\{position:static/);
 assert.match(h,/\.pa-map-dock \.kostka-btn span\{position:static/);
 assert.match(h,/<div class="pa-map-dock">\s*<a class="dzis-btn"[\s\S]*?<button class="kostka-btn"/);
});
test("Jeden własny zestaw ikon statystyk i 12 awatarów bez zmiany zapisanych wartości",()=>{
 const sprite=read("stat-icons.svg"),profile=read("profil.html"),konto=read("konto.js");
 const ids=[...sprite.matchAll(/<symbol id="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
 for(const id of ["target","flame","star","cards","chain","duel","trophy","city","thermometer","chart","map","book","settings","person","progress","rank","lock","back","chevron","check","close","coin","edit"])assert.ok(ids.includes(id),id);
 assert.equal(ids.filter(i=>i.startsWith("avatar-")).length,12);
 assert.match(konto,/AWATARY=\["🦊","🐻","🦉","🐺","🦌","🐗","🦅","🐿️","🦫","🐸","🦔","🐝"\]/);
 assert.match(profile,/Konto\.ustaw\(\{awatar:a\}\)/);
 assert.match(read("sw.js"),/stat-icons\.svg\?v=1/);
});
