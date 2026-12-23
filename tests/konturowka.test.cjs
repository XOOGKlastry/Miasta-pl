const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'),c=f=>fs.readFileSync(path.join(R,f),'utf8'),D=JSON.parse(c('konturowka.json'));
const zest=id=>D.zestawy.find(z=>z.id===id),strona=(id,n)=>zest(id).o.find(o=>o.n===n)?.s;
test('Dopływy Wisły i Odry mają właściwe strony',()=>{
  for(const n of ['Soła','Skawa','Raba','Dunajec','Wisłoka','San','Wieprz','Świder','Narew','Drwęca','Osa'])assert.equal(strona('d-wisla',n),'P',n);
  for(const n of ['Przemsza','Nida','Kamienna','Radomka','Pilica','Bzura','Brda','Wda','Wierzyca'])assert.equal(strona('d-wisla',n),'L',n);
  for(const n of ['Olza','Ruda','Kłodnica','Mała Panew','Widawa','Barycz','Obrzyca','Warta','Ina'])assert.equal(strona('d-odra',n),'P',n);
  for(const n of ['Osobłoga','Nysa Kłodzka','Oława','Ślęza','Bystrzyca','Kaczawa','Bóbr','Nysa Łużycka'])assert.equal(strona('d-odra',n),'L',n);
});
test('Dopływy idą od źródła do ujścia i kończą się przy rzece głównej',()=>{
  for(const z of D.zestawy.filter(z=>z.r==='doplywy')){let m=-1;for(const o of z.o){assert.ok(o.m>=m,o.n);m=o.m;const [x,y]=o.l.at(-1);
    assert.ok(Math.min(...z.l.map(p=>Math.hypot((p[0]-x)*.62,p[1]-y)))<.06,z.n+' '+o.n);}}
});
test('Zestawy: nazwy bez powtórzeń, obiekty w Polsce, w każdym co najmniej 11 najważniejszych',()=>{
  assert.equal(D.zestawy.length,12);
  for(const z of D.zestawy){assert.equal(new Set(z.o.map(o=>o.n)).size,z.o.length,z.id);assert.ok(z.o.filter(o=>o.w).length>=11,z.id);
    for(const o of z.o)for(const [x,y] of o.x?[o.x]:o.l||(o.p||[]).flat())assert.ok(x>13.4&&x<26&&y>48.6&&y<55.2,o.n);}
  assert.equal(zest('parki').o.length,23);assert.equal(zest('wojewodztwa').o.length,16);
});
test('Gra jest w menu i działa bez sieci',()=>{assert.match(c('gry.html'),/href="konturowka\.html"/);for(const f of ['konturowka.html','konturowka.js','konturowka.css','konturowka.json'])assert.ok(c('sw.js').includes('./'+f),f);assert.match(c('konturowka.css'),/prefers-reduced-motion:no-preference/);});
