const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("Polski Atlas: The Game zachowuje adres, dane i ikonę aplikacji",()=>{
 const m=JSON.parse(read("manifest.webmanifest")),sw=read("sw.js");
 assert.equal(m.name,"Polski Atlas: The Game");assert.equal(m.short_name,"Atlas Game");assert.equal(m.start_url,"./index.html");assert.equal(m.scope,"./");assert.equal(m.icons[0].src,"icon-192.png");
 assert.match(sw,/PREFIX \+ "polskoznawca-v159-karty-share-ikony"/);assert.match(sw,/QUERY_PAGES=\[.+"profil\.html"/);
 assert.match(read("karty.js"),/navigator\.locks\.request\("polskoznawca-paczka"/);
 for(const p of fs.readdirSync(path.join(__dirname,"..")).filter(p=>p.endsWith(".html"))) {
  const s=read(p);
  assert.doesNotMatch(s,/<title>[^<]*PolskoZnawca/i,p);
  assert.doesNotMatch(s,/>mapapolski\.com</i,p);
  if(s.includes('przejscie.js?v='))assert.match(s,/przejscie\.js\?v=5/,p);
 }
 for(const p of ["logo-gry.svg?v=1","logo-gry-kompakt.svg?v=1","wstep.js?v=19","przejscie.js?v=5"])assert.ok(sw.includes("./"+p),p);
 assert.match(read("index.html"),/src="logo-gry-kompakt.svg\?v=1"/);
 assert.match(read("wstep.js"),/src="logo-gry-kompakt\.svg\?v=1"/);
});
test("logo 02: kulka jest literą O, obie oczy mrugają, obrót pełny i możliwość ograniczenia ruchu",()=>{
 for(const p of ["logo-gry.svg","logo-gry-kompakt.svg"]){
  const s=read(p);
  assert.match(s,/<title id="pa-title">Polski Atlas: The Game<\/title>/);
  assert.equal((s.match(/class="pa-eye"/g)||[]).length,2,p);
  assert.equal((s.match(/class="pa-roll"/g)||[]).length,1,p);
  assert.match(s,/rotate\(360deg\)/);assert.match(s,/scaleY\(\.10\)/);assert.match(s,/prefers-reduced-motion:reduce/);
  assert.match(s,/animation:none!important/);
  // Original mascot's coordinates, tilt and colors.
  for(const a of ['cx="34.49" cy="42.71"','cx="65.51" cy="38.48"','fill="#E23B3B" transform="rotate(-9 50 50)"'])assert.ok(s.includes(a),p);
 }
 assert.doesNotMatch(read("logo-gry-static.svg"),/animation:/);
});
