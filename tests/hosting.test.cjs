const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {publiczny,zamien,adres,dodatki,buduj,STARY_ATLAS}=require("../narzedzia/buduj-gre.cjs");
test("wydanie publiczne wyklucza narzędzia, SQL, panel admina i pliki ukryte",()=>{
 for(const f of ["index.html","sw.js","grafiki/plansza/plansza.json","mapki/2477011.json","miejsca/x.webp","fakty/24.json"])assert.ok(publiczny(f),f);
 for(const f of ["admin.html","przeglad.html",".env",".github/a.js","narzedzia/test.js","supabase/migration.sql","tests/a.js","docs/a.html"])assert.ok(!publiczny(f),f);
});
test("zmiana hostów zachowuje linki kart, ścieżki i fragmenty, preview bez indeksowania",()=>{
 const G="https://gra.polskiatlas.pl",A="https://polskiatlas.pl";
 const s=zamien("index.html",'<head><a href="https://xoogklastry.github.io/plots/?q=2477011&tab=przeglad"><a href="https://xoogklastry.github.io/Miasta-pl/gry.html#x">',G,A,true);
 assert.match(s,/noindex,nofollow/);assert.match(s,/polskiatlas\.pl\/\?q=2477011&tab=przeglad/);assert.match(s,/gra\.polskiatlas\.pl\/gry\.html#x/);
 assert.match(zamien("wspolne.js",'a[data-przejscie][href$="/plots/"]',G,A),/href="https:\/\/polskiatlas\.pl\/"/);
 assert.match(dodatki(G,true)._headers,/X-Robots-Tag: noindex/);assert.doesNotMatch(dodatki(G,false)._headers,/X-Robots-Tag/);
 assert.throws(()=>adres("http://x.example"));assert.throws(()=>adres("https://x.example/p"));assert.throws(()=>adres("https://user@x.example/"));
});
test("testowa paczka nie nadpisuje cudzego folderu",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pa-build-test-")),r=path.join(tmp,"src"),o=path.join(tmp,"dist");
 try{fs.mkdirSync(r);fs.writeFileSync(path.join(r,"index.html"),"<head></head>");fs.writeFileSync(path.join(r,"sw.js"),'const ASSETS = ["./index.html"];');fs.writeFileSync(path.join(r,"admin.html"),"not public");const x=buduj({root:r,cel:o,gra:"https://preview.example",atlas:STARY_ATLAS,preview:true});
 assert.equal(x.pliki,6);assert.ok(!fs.existsSync(path.join(o,"admin.html")));assert.match(fs.readFileSync(path.join(o,"index.html"),"utf8"),/noindex/);assert.throws(()=>buduj({root:r,cel:o,gra:"https://preview.example",atlas:STARY_ATLAS,preview:true}));}
 finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
