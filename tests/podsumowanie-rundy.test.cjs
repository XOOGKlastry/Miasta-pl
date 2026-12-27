const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const topo=require('../topojson-client.min.js');
const read=p=>fs.readFileSync(p,'utf8');
function loadGeometry(path,object){const t=JSON.parse(read(path));return topo.feature(t,t.objects[object]||Object.values(t.objects)[0]).features.map(f=>({k:String(f.properties.k),f,n:f.properties.n}));}
function setup(){const src=read('wspolne.js');const ctx={window:{topojson:topo},loadWoj:async()=>JSON.parse(read('woj-lekkie.json')).features.map(f=>({f})),loadPowiaty:async()=>loadGeometry('powiaty-lekkie.json','powiaty'),loadGminy:async()=>loadGeometry('gminy.topojson','gminy')};vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('function zapamietajMiejsce('),src.indexOf('function obserwujKoniec(')),ctx);return ctx;}
test('Mapa rundy: tylko pomyłki z rzeczywistymi identyfikatorami, bez powtórzonych miejsc',async()=>{
  const c=setup(),r={bledy:new Map()};for(const [kind,id] of [['gmina','2477011'],['gmina','2477011'],['powiat','2477'],['gmina','9999991'],['miasto','Tychy'],['powiat','<bad>'],['kontur','2477011']])c.zapamietajPomylke(r,kind,id);
  assert.equal(r.bledy.size,3);assert.equal(r.bledy.get('gmina:2477011').ile,2);
  const m=await c.mapaPomylekRundy(r);assert.equal(m.woj.length,16);assert.equal(m.trafione.length,2);assert.equal(m.nieznane,1);
  assert.ok(m.trafione.every(x=>x.u.f.geometry.coordinates.length>0));assert.equal(m.trafione[0].u.n,'Tychy');assert.equal(c.powtorkaRundyLink('gmina','2477011'),'powtorka.html?rodzaj=gmina&kod=2477011');
});
test('Prezentacja wyników nie rozlicza monet, kart, punktów ani nagrody; reset błędów po rundzie',()=>{
 const s=read('wspolne.js'),prezentacja=s.slice(s.indexOf('function zapamietajMiejsce'),s.indexOf('function obserwujKoniec'));
 assert.doesNotMatch(prezentacja,/localStorage|nagrodaDnia|punktyMonet|kartyPoGrze|zapisz\(/);assert.match(s,/const s=sesja;sesja=\{ok:0,wszystkie:0,bledy:new Map\(\),trafienia:new Map\(\),seria:0,rekordSerii:0\}/);assert.match(s,/pokazPodsumowanieRundy\(el,s\);[\s\S]{1,1000}kartyPoGrze\(\)/);assert.match(s,/else\{sesja\.seria=0;zapamietajPomylke\(sesja,kind,id\)/);assert.match(read('wspolne.css'),/prefers-reduced-motion:reduce/);
});

test('Mapa poznanych miejsc łączy prawdziwe trafienia, błędy i oba wyniki bez wymyślonych granic',async()=>{
 const c=setup(),r={bledy:new Map(),trafienia:new Map()};
 c.zapamietajPomylke(r,'gmina','2477011');c.zapamietajPomylke(r,'powiat','2477');
 for(const [kind,id] of [['gmina','2477011'],['gmina','2477011'],['gmina','2469011'],['miasto','Tychy'],['powiat','9999']])c.zapamietajMiejsce(r.trafienia,kind,id);
 const miejsca=c.miejscaRundy(r);assert.equal(miejsca.length,4);
 const tych=miejsca.find(x=>x.id==='2477011');assert.equal(tych.trafienia,2);assert.equal(tych.pomylki,1);
 const result=await c.mapaPomylekRundy(r);assert.equal(result.nieznane,1);assert.equal(result.trafione.length,3);
 assert.ok(result.trafione.find(x=>x.id==='2469011').trafienia);
 assert.ok(result.trafione.every(x=>x.u.f.geometry.coordinates.length>0));
});
test('Nowa karta w podsumowaniu jest potwierdzeniem wyniku istniejącego mechanizmu',()=>{
 const s=read('wspolne.js'), part=s.slice(s.indexOf('function obserwujKoniec'),s.indexOf('function przyciskKolekcji'));
 assert.match(part,/!panel\?\.isConnected\|\|el\.classList\.contains\("hidden"\)\|\|!wynik\?\.karty\?\.length/);
 assert.equal((part.match(/kartyPoGrze\(\)/g)||[]).length,1);
 const k=read('karty.js'),f=k.slice(k.indexOf('async function sprawdzPoGrze'),k.indexOf('return {nazwaGry'));
 assert.equal((f.match(/await nowe\(\)/g)||[]).length,1);assert.match(f,/return \{karty:n,paczki:p\}/);
});
