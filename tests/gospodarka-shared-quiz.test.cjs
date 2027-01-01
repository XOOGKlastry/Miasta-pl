const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const topo=require('../topojson-client.min.js'),PP=require('../podboj-pytania.js'),T=require('../gospodarka/quiz-ticket.js');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const ctx={window:{},topojson:topo,fetch:async f=>({json:async()=>read(f.split('?')[0])})};vm.createContext(ctx);vm.runInContext(fs.readFileSync('gospodarka/mapa-wspolna.js','utf8'),ctx);vm.runInContext(fs.readFileSync('tablice-powiaty.js','utf8'),ctx);
const raw=read('herby.json').miasta;
const d=ctx.window.EconMap.loadPowiaty().then(powAll=>({powAll,herby:raw,seatCities:raw,centres:read('centra.json'),tab:ctx.window.POWIATY,miejsca:read('miejsca.json').miasta.filter(x=>x.zdjecia?.length),rzeki:read('rzeki.json').miasta,...require('../odkrycia-pytania.js').przygotuj(read('odkrycia.json'))}));
const g=PP.gminyData(read('gminy.topojson'),topo);
function rnd(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let x=Math.imul(seed^seed>>>15,1|seed);x=x+Math.imul(x^x>>>7,61|x)^x;return ((x^x>>>14)>>>0)/4294967296;};}
test('Both shared modes: all counties eight questions, genuine PRG contour and named geographic seat excluded',async()=>{
 const D=await d;const withG={...D,gminy:g};let n=0,external=0;
 for(const p of D.powAll){const qs=PP.zestaw(withG,p.k,rnd(31)),again=PP.zestaw(withG,p.k,rnd(31));assert.equal(qs.length,8,p.k);const q=qs.find(x=>x.t==='gm');assert(q,p.k);n++;assert.deepEqual(q.targets,again.find(x=>x.t==='gm').targets);assert.equal(new Set(q.targets).size,3);
  assert(q.features.every(f=>f.k.startsWith(q.area.k)&&f.f.geometry));const seat=raw.find(c=>c.n===q.seat.n);assert(seat);const tab=D.tab.find(t=>t.nazwa==='powiat '+q.area.n&&t.woj===q.area.woj);assert.equal(({2204:'Pruszcz Gdański','0206':'Jelenia Góra'})[q.area.k]||tab?.siedziba,q.seat.n);
  if(!q.features.some(x=>PP.gminaContains(x.f.geometry,q.seat.lon,q.seat.lat)))external++;for(const k of q.targets){const x=q.features.find(f=>f.k===k);assert(!x.seat,p.k);assert(!PP.gminaContains(x.f.geometry,q.seat.lon,q.seat.lat));assert.notEqual(x.name.split(' (')[0],q.seat.n);}
 }
 assert.equal(n,380);assert(external>0);console.log({n,external});
 assert.equal(PP.zestaw({...D,gminy:null},'2410',rnd(31)).filter(q=>q.t==='gm').length,0);
 const old=PP.zestaw(D,'2410',rnd(31)),fall=PP.zestaw({...D,gminy:null},'2410',rnd(31));assert.deepEqual(old,fall);
});
// Independent official fixtures, not self-confirming expectations from the plate table.
test('County seats: Pruszcz Gdański, Karkonoski and three positive local fixtures',async()=>{
 const D={...await d,gminy:g};
 // Statut: https://edziennik.gdansk.uw.gov.pl/WDU_G/2023/4532/akt.pdf
 // Rename: https://eli.gov.pl/api/acts/DU/2020/1331/text.html
 // Gminy: https://www.gov.pl/web/us-jelenia-gora/zasieg-terytorialny
 const fixtures=[
  ['2204','2204','Pruszcz Gdański',8,false,['2204011','2204042']],
  ['2261','2204','Pruszcz Gdański',8,false,['2204011','2204042']],
  ['0206','0206','Jelenia Góra',9,true,[]],
  ['0261','0206','Jelenia Góra',9,true,[]],
  ['2410','2410','Pszczyna',6,false,[]],
  ['2477','2414','Bieruń',5,false,[]],
  ['2402','2402','Bielsko-Biała',10,true,[]]
 ];
 for(const [attack,area,name,count,external,excluded] of fixtures){
  for(const seed of [0,1,2,31,999]){
   const q=PP.gminaRound(D,attack,rnd(seed));assert(q,attack);assert.equal(q.area.k,area,attack);
   assert.equal(q.seat.n,name,attack);assert.equal(q.features.length,count,attack);
   assert.equal(!q.features.some(f=>PP.gminaContains(f.f.geometry,q.seat.lon,q.seat.lat)),external,attack);
   for(const k of excluded){assert(q.features.find(f=>f.k===k)?.seat,k);assert(!q.targets.includes(k),k);}
   for(const k of q.targets)assert(!q.features.find(f=>f.k===k).seat,k);
  }
 }
});
test('Ticket validates attempts, increments rounds once and cannot replay a completed result',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 T.create(storage,'2410','rebuild',8,'test');assert(!T.finish(storage,'test'));assert(T.begin(storage,'test'));assert(!T.begin(storage,'test'));
 const r=[];for(let i=0;i<8;i++){r.push({t:i===3?'gm':'k',pts:i===4?0:1000});assert(T.progress(storage,'test',r));assert(!T.progress(storage,'test',r));}
 assert(T.finish(storage,'test'));assert(!T.finish(storage,'test'));assert(!T.consume(storage,'different'));let result=T.consume(storage,'test');assert.equal(result.mode,'rebuild');assert.equal(result.res.filter(PP.dobra).length,7);assert(!T.consume(storage,'test'));
 T.create(storage,'2410','capture',5,'other');T.cancel(storage,'other');assert(!T.begin(storage,'other'));
});
test('Shared quiz uses same live renderer and isolates result/telemetry from global state',()=>{
 const html=fs.readFileSync('wyzwanie.html','utf8'),game=fs.readFileSync('podboj-gra.js','utf8'),app=fs.readFileSync('gospodarka/app.js','utf8');
 assert.match(html,/gm:rundaGM/);assert.match(game,/PodbojPytania\.zestaw\(D,S.k,ZP.seeded/);assert.match(game,/if\(local\|\|S.rodzaj==='atak'\)/);
 assert.match(app,/location.replace\('wyzwanie.html\?tryb=podboj&lokalna=1/);assert.match(app,/KingdomQuizTicket.consume\(sessionStorage,id\)/);
 assert.match(html,/if\(window.PA_OFFLINE_KINGDOM\) ZP.jokerCel\(null\)/);assert.match(html,/if\(window.PA_OFFLINE_KINGDOM\)\{ZP.poswiata/);assert.doesNotMatch(app,/renderRebuildQuiz|quizMunicipalMap/);
 assert.match(game,/if\(local\)\{\s*const t=KingdomQuizTicket.finish/);
});
