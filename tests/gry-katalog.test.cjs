const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const K=require("../gry-katalog.js");
test("Katalog opisuje faktyczne gry, bez fikcyjnych linków do nagród",()=>{
 const html=fs.readFileSync("gry.html","utf8");
 const links=[...html.matchAll(/<a class="pole (?:gra[^"]*|wlasna)" href="([^"]+)"/g)].map(x=>x[1].replace(/&amp;/g,"&")).filter(k=>!k.startsWith("http")&&k!=="encyklopedia.html");
 assert.equal(links.length,Object.keys(K.GRY).length);
 assert.equal(new Set(links).size,links.length);
 for(const k of links){assert.ok(K.GRY[k],k);assert.ok(fs.existsSync(k.split("?")[0]),k);}
 assert.ok(K.GRY["cieplo.html"]);assert.doesNotMatch(html,/const GMINNE=|znak-z/);
});
test("wyszukiwanie działa bez polskich znaków i łączy słowa z opisem i kategorią",()=>{
 const s=K.read(null),row={key:"konturowka.html",name:"Konturówka",category:"Granice"};
 assert.ok(K.matches(row,"konturowka parki", "all",s));assert.ok(K.matches(row,"gory", "all",s));
 assert.ok(!K.matches(row,"mapa herby","all",s));assert.ok(!K.matches(row,"", "recent",s));
 assert.equal(K.norm("ŁÓDŹ Śląsk"),"lodz slask");
});
test("ulubione i ostatnie zachowują rozróżnienie wariantów, filtrują złe i obce linki",()=>{
 let s=K.read('{ "favorite":["ksztalt.html?rodzaj=g","ksztalt.html?rodzaj=g","https://obca.strona/"],"recent":["__proto__","herb.html"]}');
 assert.deepEqual(s.favorite,["ksztalt.html?rodzaj=g"]);assert.deepEqual(s.recent,["herb.html"]);
 s=K.favorite(s,"ksztalt.html?rodzaj=p");assert.equal(s.favorite.length,2);
 assert.ok(K.matches({key:"ksztalt.html?rodzaj=p"}, "","favorite",s));
 s=K.favorite(s,"ksztalt.html?rodzaj=g");assert.deepEqual(s.favorite,["ksztalt.html?rodzaj=p"]);
 s=K.recent(s,"herb.html");s=K.recent(s,"gdzie.html");s=K.recent(s,"herb.html");assert.deepEqual(s.recent,["herb.html","gdzie.html"]);
 for(const k of Object.keys(K.GRY))s=K.recent(s,k);assert.equal(s.recent.length,K.MAX_RECENT);
 assert.equal(K.read("!!!").favorite.length,0);
});
test("katalog działa offline i zachowuje nawigację oraz dostępne kontrolki",()=>{
 const html=fs.readFileSync("gry.html","utf8"),js=fs.readFileSync("gry-katalog.js","utf8"),css=fs.readFileSync("gry-katalog.css","utf8"),sw=fs.readFileSync("sw.js","utf8");
 for(const asset of ["gry-katalog.js?v=10","gry-katalog.css?v=6"]){assert.ok(html.includes(asset));assert.ok(sw.includes("./"+asset));}
 assert.match(js,/cell\.append\(a\)/);assert.match(js,/cell\.append\(button\)/);assert.match(html,/role="status" aria-live="polite"/);
 assert.match(js,/state\.recent\).*recentGrid\.append\(r\.cell\)/);assert.match(css,/\.katalog-gwiazda\{[^}]*width:44px;height:44px/);
 assert.match(css,/\.siatka\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(min-width:660px\)\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(min-width:1100px\)\{[^}]*repeat\(4,minmax\(0,1fr\)\)/);
});

test("kafelek: duża scena, pełny tytuł, oddzielna gwiazdka i link",()=>{const css=fs.readFileSync("gry-katalog.css","utf8"),js=fs.readFileSync("gry-katalog.js","utf8");assert.match(css,/body\.ekran-gry #katalog-gier \.katalog-kafel>a\.pole\{display:flex;flex-direction:column/);assert.match(css,/\.miniatura-kafla\{[^}]*aspect-ratio:10\/7/);assert.match(css,/\.katalog-tekst b\{[^}]*overflow-wrap:normal;word-break:normal/);assert.match(css,/\.katalog-graj\{[^}]*padding:2px 42px/);assert.match(js,/a\.append\(play\)/);});

test("powrót nie próbuje ustawić fokusu przed odsłonięciem ekranu",()=>{const js=fs.readFileSync("gry-katalog.js","utf8");assert.match(js,/if\(root\.classList\.contains\("zp-start"\)\)\{const observer=new MutationObserver/);assert.match(js,/document\.activeElement\?\.tagName/);});


test("Każda gra ma własną miniaturę mechaniki, w tym prawdziwe herby, zdjęcia i granice",()=>{
 const sceny=Object.keys(K.GRY).map(K.miniatura);assert.equal(new Set(sceny).size,sceny.length);
 for(const mini of sceny){assert.match(mini,/viewBox="0 0 100 70"/);assert.match(mini,/aria-hidden="true"/);assert.match(mini,/class="mk-/);for(const [,href] of mini.matchAll(/<image href="([^"]+)"/g))assert.ok(fs.existsSync(href),href);}
 assert.match(K.miniatura("herb.html"),/herby\/tychy\.webp/);assert.match(K.miniatura("zdjecie.html"),/podglad\/zdjecie\.webp/);
 assert.equal(K.miniatura("https://obca.strona/"),""); assert.match(K.miniatura("podroz.html"),/Warszawa.*Kutno.*Poznań/);
 assert.ok(K.matches({key:"podroz.html",name:"Polska w podróży",category:"Minigry"},"kolej autostrada", "all",K.read(null)));
});
test("Animacja ograniczona do widocznych kafelków, pauza zakładki i ruch ograniczony",()=>{
 const js=fs.readFileSync("gry-katalog.js","utf8"),css=fs.readFileSync("gry-katalog.css","utf8");
 assert.match(js,/new IntersectionObserver/);assert.match(js,/e\.isIntersecting/);assert.match(js,/root:main/);assert.match(js,/visibilitychange/);
 assert.match(css,/@media \(prefers-reduced-motion:no-preference\)/);assert.match(css,/infinite paused/);assert.match(css,/\.tresc:not\(\.mk-pauza\) \.miniatura-kafla\.mk-widoczna/);assert.match(css,/animation-play-state:running/);
});

test("Podbój pozostaje wyróżniony, obie trasy wracają do Minigier",()=>{
 const h=fs.readFileSync("gry.html","utf8");
 assert.match(h,/trening-skrot[\s\S]*?href="podboj.html"[\s\S]*?class="naglowek">Mapa i miasta/);
 assert.doesNotMatch(h,/class="naglowek">Podróże/);
 assert.match(h,/class="naglowek">Minigry<\/div>[\s\S]*?href="podroz.html"[\s\S]*?href="trasa.html\?trening=1"[\s\S]*?class="naglowek">Wiedza/);
 assert.equal([...h.matchAll(/href="podboj.html"/g)].length,1);assert.equal([...h.matchAll(/href="podroz.html"/g)].length,1);
});
test("Tablica pokazuje wyróżnik i 12 gwiazd UE, bez przykładowego numeru",()=>{
 const s=K.miniatura("tablice.html");
 assert.match(s,/>ST<\/text>/);assert.match(s,/>PO<\/text>/);assert.doesNotMatch(s,/>[^<]*12345/);
 assert.equal([...s.matchAll(/fill="#ffda40"/g)].length,24);assert.match(s,/>PL<\/text>/);assert.match(s,/fill="#003399"/);
});
test("Rzut kostką korzysta z realnych kategorii Saga i zamyka przerwany rzut",()=>{
 const h=fs.readFileSync("gry.html","utf8"),js=fs.readFileSync("gry-katalog.js","utf8");
 assert.match(h,/data-pb="W co dziś gramy\?"[\s\S]*?id="katalog-rzut"/);
 assert.match(h,/saga.js\?v=24/);assert.match(js,/glob.Saga\?\.KOSTKA/);assert.match(js,/wyzwanie.html\?tryb=kostka&kat=/);
 assert.match(js,/dialog.addEventListener\("close",\(\)=>\{clearTimeout\(timer\)/);
});

test("Podbój i trasa korzystają z prawdziwych granic i sąsiedztw PRG",()=>{
 const dane=require("../podboj-mini.json").p,by=new Map(dane.map(p=>[p.k,p]));
 assert.ok(K.POWIATY_KADR.length>30);
 for(const [kod,c,d] of K.POWIATY_KADR){assert.deepEqual(c,by.get(kod).c);assert.equal(d,by.get(kod).d);}
 assert.equal(K.TRASA_POWIATY.length,5);
 const l=K.TRASA_POWIATY;
 for(let i=1;i<l.length;i++)assert.ok(by.get(l[i-1]).nb.includes(l[i]));
 assert.equal(require("../trasa-logika.js").opis(dane,l[0],l.at(-1)).kroki,l.length-1);
 const conquest=K.miniatura("podboj.html"),route=K.miniatura("trasa.html?trening=1"),svg=fs.readFileSync("podboj-pionki.svg","utf8");
 for(const country of ['pl','cz']){assert.ok(conquest.includes('podboj-pionki.svg?v=1#ball-'+country));assert.ok(svg.includes('id="ball-'+country+'"'));}
 assert.match(conquest,/class="mk-kij"/);assert.match(conquest,/class="mk-gwiazdki"/);assert.match(conquest,/class="mk-przejecie"/);
 assert.match(route,/class="mk-droga"/);assert.match(route,/4 kroki/);assert.doesNotMatch(route,/mk-kij|mk-potwierdz/);
 const css=fs.readFileSync("gry-katalog.css","utf8");assert.match(css,/\.miniatura-kafla\.mk-widoczna :is\(\.mk-kij[^}]*animation-play-state:running/);
});
test("Podróż na rzeczywistej linii LK3, etykiety Nowy tryb i radosne oczy w miejsce zielonego ptaszka",()=>{
 const lk3=require('../podroz-dane.json').routes.find(r=>r.id==='lk3'),s=K.miniatura('podroz.html');
 assert.match(s,/LK 3/);assert.ok(lk3.points.findIndex(x=>x.startsWith('Warszawa'))<lk3.points.indexOf('Kutno'));assert.ok(lk3.points.indexOf('Kutno')<lk3.points.findIndex(x=>x.startsWith('Poznań')));
 assert.match(s,/class="mk-pociag"/);
 assert.deepEqual([...K.NOWE_TRYBY],['podboj.html','podroz.html','trasa.html?trening=1']);
 const mini=K.miniatura('gdzie.html');assert.match(mini,/class="mk-potwierdz"/);assert.match(mini,/fill="#e23b3b"/);assert.doesNotMatch(mini,/l2\.8 3\.2 5-6/);
 assert.match(fs.readFileSync('gry-katalog.js','utf8'),/badge\.textContent="Nowy tryb"/);
});

test("Jedna radosna maskotka na każdej miniaturze; Podbój zachowuje dwóch różnych graczy",()=>{
 for(const key of Object.keys(K.GRY)){
  const s=K.miniatura(key);assert.ok((s.match(/class="mk-potwierdz"/g)||[]).length<=1,key);
 }
 for(const key of ['gdzie.html','ksztalt.html?rodzaj=p','ksztalt.html?rodzaj=g','slepa.html','slepa.html?tryb=g'])assert.equal((K.miniatura(key).match(/class="mk-potwierdz"/g)||[]).length,1,key);
 assert.equal((K.miniatura('podboj.html').match(/#ball-(pl|cz)/g)||[]).length,2);
});
test("Graniczą czy nie: dwie rzeczywiste jednostki oddzielone innymi powiatami, odpowiedź NIE",()=>{
 const by=new Map(require('../podboj-mini.json').p.map(p=>[p.k,p])),[a,b]=K.SASIEDZI_NIE.map(k=>by.get(k));
 assert.ok(a&&b);assert.ok(!a.nb.includes(b.k)&&!b.nb.includes(a.k));assert.ok(a.nb.some(k=>b.nb.includes(k)));
 const s=K.miniatura('sasiedzi.html');assert.match(s,/data-powiat="1011"/);assert.match(s,/data-powiat="1005"/);assert.match(s,/class="mk-odpowiedz-nie"[^>]*>[^]+?>NIE<\/text>/);assert.equal((s.match(/class="mk-potwierdz"/g)||[]).length,1);
});
