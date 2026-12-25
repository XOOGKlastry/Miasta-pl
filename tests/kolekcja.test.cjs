const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const K=require('../kolekcja.js'),topo=require('../topojson-client.min.js');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const base=read('baza.json'),extra=read('karty-dane.json'),t=read('gminy.topojson');
const counties=new Map(base.powiaty.map(p=>[p.k,p.n]));
const rows=base.gminy.filter(g=>/^[0-9]{6}[123]$/.test(g.k)).map(g=>({...g,...extra.gminy[g.k],powiat:+g.k.slice(2,4)>=61?'miasto na prawach powiatu':'powiat '+counties.get(g.k.slice(0,4))}));
const by=new Map(rows.map(g=>[g.k,g])),object=Object.values(t.objects).sort((a,b)=>b.geometries.length-a.geometries.length)[0];
test('Kolekcja: katalog prawdziwych gmin i PRG, TERYT 1/2/3, powiaty i województwa',()=>{
 const features=topo.feature(t,object).features;
 assert.equal(features.length,2479);assert.equal(rows.length,2479);
 assert.equal(K.group(rows,2).size,16);assert.equal(K.group(rows,4).size,380);
 assert.deepEqual(new Set(features.map(f=>f.properties.k)),new Set(by.keys()));
 const city=K.scopeRows(rows,'24','2477');assert.deepEqual(city.map(g=>g.n),['Tychy']);
 const pszcz=K.scopeRows(rows,'24','2410');assert(pszcz.length>1);assert(pszcz.some(g=>g.k==='2410022'));
 const own=new Set([city[0].k,pszcz[0].k,'9999992']);
 assert.deepEqual(K.progress(rows,own),{count:2,total:2479,missing:2477});
 assert.deepEqual(K.progress(city,own),{count:1,total:1,missing:0});
 assert.deepEqual(K.progress([],own),{count:0,total:0,missing:0});
 // wszystkie gminy rzeczywiście rysują się z geometrii PRG, nie z uproszczonego zmyślonego konturu
 const source=fs.readFileSync('wspolne.js','utf8'),start=source.indexOf('function projection('),end=source.indexOf('/* ---- pasek czasu',start);
 const P=vm.runInNewContext(source.slice(start,end)+';projection',{})(features,640,8);
 assert(features.every(f=>P.path(f.geometry,.15).startsWith('M')));
});
test('Misja powiatowa: wybiera rozpoczętą, bliską ukończeniu, pomija już kompletne',()=>{
 const p=K.scopeRows(rows,'24','2410'),q=K.scopeRows(rows,'24','2414');
 const own=new Set([...p.slice(0,-1),q[0],by.get('2477011')].map(g=>g.k));
 assert.equal(K.closestCounty(K.scopeRows(rows,'24',''),own),'2410');
 p.forEach(g=>own.add(g.k));assert.notEqual(K.closestCounty(K.scopeRows(rows,'24',''),own),'2410');
 assert(K.closestCounty(K.scopeRows(rows,'24',''),new Set()));
 assert.equal(K.closestCounty([],new Set()),'');
});
test('Pierwsza piątka: rzeczywiste wartości, rok wskaźnika, remisy i brakujące dane',()=>{
 const s=K.scopeRows(rows,'24',''),forest=K.topMission(s,'lesistosc_proc'),biz=K.topMission(s,'firmy_na_1000');
 assert.equal(forest.year,null);assert.deepEqual(forest.rows.map(g=>g.n),['Krupski Młyn','Kalety','Kobiór','Miasteczko Śląskie','Kuźnia Raciborska']);
 assert.equal(biz.year,2025);assert.deepEqual(biz.rows.map(g=>g.n),['Szczyrk','Katowice','Jaworze','Wisła','Bielsko-Biała']);
 const mixed=[10,9,8,7,6,6,3,null].map((v,i)=>({k:'010101'+i,n:String(i),firmy_na_1000:v,lata:{firmy_na_1000:2025}}));
 mixed.push({k:'0201011',n:'starszy',firmy_na_1000:99,lata:{firmy_na_1000:2024}});
 const z=K.topMission(mixed,'firmy_na_1000');assert.equal(z.rows.length,6);assert.equal(z.available,7);assert.equal(z.year,2025);assert(!z.rows.some(g=>g.n==='starszy'));
 assert.equal(K.topMission(rows,'nieznany').rows.length,0);
 const meta=K.topMission([{k:'1010012',n:'Test',firmy_na_1000:10}],'firmy_na_1000',extra.zrodla);assert.equal(meta.year,2025);assert.equal(meta.rows.length,1);
 assert.equal(K.topMission([],'lesistosc_proc').rows.length,0);
});
test('Sąsiedztwo PRG Tychów: 7 rzeczywistych gmin, także spoza własnego powiatu',()=>{
 const nb=K.adjacent(t,topo),ks=nb.get('2477011');
 assert.deepEqual(new Set(ks),new Set(['2414011','2469011','2414031','2414042','2410022','2408021','2408052']));
 for(const k of ks){assert(by.has(k));assert(nb.get(k).includes('2477011'));}
 assert.equal(nb.size,2479);assert(!ks.includes('2477011'));
});
test('Album korzysta z istniejącego stanu i podglądu karty, nowe widoki nie zapisują postępu',()=>{
 const h=fs.readFileSync('karty.html','utf8'),js=fs.readFileSync('kolekcja.js','utf8');
 assert.match(h,/id="kolekcja"/);assert.match(h,/kolekcja\.js\?v=1/);assert.match(h,/kolekcja\.css\?v=1/);
 assert.match(h,/Kolekcja\.init\(\$\("kolekcja"\),D,geo,g=>\{const st=Karty\.zdobyte\(\);podglad\(g,st\.mam\.has\(g\.k\),st\)/);
 assert.match(h,/kolekcja\?\.update\(st\)/);assert.match(h,/e\.persisted\)rysuj\(\)/);
 assert.match(js,/ksztalt\.html\?rodzaj=g/);assert.match(js,/pytania są losowane według zwykłych zasad/);
 assert.doesNotMatch(js,/localStorage|sessionStorage|setItem|nagrodaZa|dodajJoker|\.zeton\(/);
});
test('Nowy album jest dostępny z cache; ukończona sugestia nie znika automatycznie',()=>{
 const sw=fs.readFileSync('sw.js','utf8'),js=fs.readFileSync('kolekcja.js','utf8');
 for(const a of ['kolekcja.js?v=1','kolekcja.css?v=1','gminy.topojson?v=17','karty.js?v=41'])assert.ok(sw.includes('./'+a),a);
 assert.match(js,/if\(!pow&&!suggestedCounty\)suggestedCounty=closestCounty/);
 assert.match(js,/Wybierz kolejny powiat/);
});
