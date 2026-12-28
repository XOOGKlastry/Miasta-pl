const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const rank=fs.readFileSync('ranking-spolecznosc.js','utf8'),cards=fs.readFileSync('karta-w-ciemno.js','utf8');
const cleanStats=vm.runInNewContext(rank.slice(rank.indexOf(' const cleanStats='),rank.indexOf(' const status='))+'\ncleanStats');
const cleanSharedResult=vm.runInNewContext(cards.slice(cards.indexOf(' function cleanSharedResult('),cards.indexOf(' function wejscieZLinku('))+'\ncleanSharedResult');
test('Profil nie przyjmuje HTML, obiektów ani dowolnych wartości zamiast liczników',()=>{
 const bad='<b>NIEUFNE</b>';
 const v=cleanStats({v:1,rz:{zwykla:[bad],srebro:5},naj:['2463011',bad],woj:{n:bad,ile:bad,z:{}},poz:bad,gw:['9'],lan:bad,ser:-1,odz:Infinity},['zwykla','srebro']);
 assert.equal(v.rz.zwykla,0);assert.equal(v.rz.srebro,5);assert.equal(v.naj.join(','),'2463011');assert.equal(v.woj.ile,0);assert.equal(v.woj.z,0);
 for(const k of ['poz','gw','lan','ser','odz'])assert.equal(v[k],0);
 assert.match(rank,/esc\(st\.woj\.n\)/);
 assert.match(rank,/st=cleanStats\(p\.stats,KOL\)/);
});
test('Wyniki znajomego walidują pola liczbowe i pozostawiają poprawne rundy',()=>{
 const w={o:'Gracz',a:3,b:2,r:[{m:'Ludność',a:'Tychy',b:'Katowice',av:34,bv:39}]};
 assert.equal(cleanSharedResult(w),w);
 assert.throws(()=>cleanSharedResult({...w,a:'<b>NIEUFNE</b>'}));
 assert.throws(()=>cleanSharedResult({...w,r:[{...w.r[0],av:['<b>NIEUFNE</b>']}]}));
 assert.throws(()=>cleanSharedResult({...w,r:Array(6).fill(w.r[0])}));
 assert.match(cards,/cleanSharedResult\(z64\(q\.get\('wynik'\)\)\)/);
});
