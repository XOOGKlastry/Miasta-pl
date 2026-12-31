const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../gospodarka/econ-engine.js');
const H=E.HOUR,M=E.MIN,DAY=E.DAY,T=Math.floor(1700000000000/DAY)*DAY+4*H;
const ids=['2410','2401','2402','2403','2404','2405','2406'];
const basic={wood:3,food:4,stone:2,metal:3,energy:3,rareTier:0,recruitment:{population:100000,tier:3,source:'fixture',year:2025}};
const countyInput=Object.fromEntries(ids.map(id=>[id,{...basic,name:'Powiat '+id}]));
const adjacency={'2410':['2401','2402','2403','2404','2405','2410','1999'],'2401':['2406'],'2406':[]};
const setup=(cfg={})=>E.newGame({counties:countyInput,adjacency,start:'2410',now:T,opponents:{},botEnabled:false,...cfg});
const c=(s,id='2410')=>s.counties[id];
const q=(s,id='2410')=>E.countySummary(s,id);
const clone=o=>JSON.parse(JSON.stringify(o));
const zeros=()=>Object.fromEntries(E.RES.map(k=>[k,0]));
const fill=(s,id='2410')=>{c(s,id).stock={...q(s,id).capacity};return s};
const nextJob=(s,type)=>s.queue.find(j=>j.type===type);
const finish=(s,type)=>{const j=nextJob(s,type);assert.ok(j,'expected '+type);E.tick(s,j.readyAt);return j};
function claim(s,id){assert(E.quizClaim(s,id,8,s.now).ok)}
function buildTest(s,id,key){fill(s,id);assert(E.build(s,id,key,s.now).ok);}
function hire8(s,id='2410'){while(c(s,id).army<8){fill(s,id);assert(E.recruit(s,id,1,s.now).ok);finish(s,'recruit')}assert.equal(c(s,id).army,8)}
function forceAttack(s,to,strength=8){hire8(s);fill(s);const r=E.attack(s,'2410',to,strength,s.now);assert(r.ok,r.error);finish(s,'attack');return r}
function ownedBuilt(s,id){claim(s,id);assert(E.quizClaim(s,id,8,s.now).ok);}
function oldSave(s,pool,army){const t=clone(s);delete t.localEconomyVersion;delete t.startCounty;for(const x of Object.values(t.counties)){delete x.stock;delete x.army;delete x.burnt;delete x.occupation;delete x.lastProduction;}t.stock=clone(pool);t.army=army;t.lastProduction=t.now;return t}
test('deterministyczny start: tylko pierwszy powiat ma zasoby i 5 armii, realna adjacency',()=>{
 const a=setup(),b=setup();assert.deepEqual(a,b);assert.equal(c(a).army,5);assert.equal(c(a).owner,'player');assert.equal(c(a).defense,5);assert.deepEqual(c(a).stock,{gold:850,wood:300,food:240,metal:310});assert.deepEqual(c(a,'2401').stock,zeros());assert.equal(c(a,'2401').army,0);assert(a.adjacency['2401'].includes('2410'));assert(!a.adjacency['2410'].includes('2410'));assert(!a.adjacency['2410'].includes('1999'));assert.equal(a.stock,undefined);assert.equal(a.army,undefined);
 assert.throws(()=>E.newGame({counties:{bad:{}},now:T}));
});
test('lokalna produkcja godzinowa, bez duplikacji przez JSON i cofanie czasu',()=>{
 let s=setup();let before=clone(c(s).stock);assert.deepEqual(q(s).production,{gold:12,wood:15,food:20,metal:12});E.tick(s,T+H-1);assert.deepEqual(c(s).stock,before);E.tick(s,T+H);const a=clone(c(s).stock);assert.equal(a.gold,before.gold+12);assert.equal(a.wood,before.wood+15);E.tick(s,T+H);E.tick(s,T);assert.deepEqual(c(s).stock,a);s=clone(s);E.tick(s,T+2*H);assert.equal(c(s).stock.wood,a.wood+15);
});
test('produkcja dwóch powiatów nie zasila jednego magazynu, energia również lokalna',()=>{
 const s=setup();ownedBuilt(s,'2401');buildTest(s,'2401','farma');c(s,'2401').stock=zeros();const before=clone(c(s).stock);
 E.tick(s,s.now+H);assert.equal(c(s).stock.food,before.food+20);assert.equal(c(s,'2401').stock.food,20);assert.equal(q(s).energy.bonusPct,0);assert.equal(q(s,'2401').energy.bonusPct,0);assert.equal(E.summary(s).production.food,40);
});
test('magazyn ogranicza nowe saldo po długiej przerwie, oddzielnie',()=>{
 const s=setup();E.tick(s,T+3650*DAY);assert.equal(c(s).stock.wood,q(s).capacity.wood);assert.equal(c(s).stock.food,q(s).capacity.food);assert.equal(c(s).stock.gold,q(s).capacity.gold);assert.equal(s.queue.length,0);
});
test('budowa pobiera lokalny koszt raz, jest natychmiastowa i zachowuje limity',()=>{
 const s=setup(),quote=E.buildQuote(s,'2410','kamieniolom');assert(quote.ok);assert.equal(quote.durationMs,0);assert(!E.buildQuote(s,'2401','kamieniolom').ok);const before=clone(c(s).stock);assert(E.build(s,'2410','kamieniolom',T).ok);for(const [r,v] of Object.entries(quote.cost))assert.equal(c(s).stock[r],before[r]-v);assert.equal(c(s).buildings.kamieniolom,1);assert.equal(s.queue.length,0);assert.equal(q(s).production.metal,21);assert(!E.buildQuote(s,'2410','warsztat').ok);fill(s);assert(E.build(s,'2410','ratusz',T).ok);assert.equal(q(s).maxPlants,4);assert(E.buildQuote(s,'2410','warsztat').ok);
});
test('energia jest lokalną premią produkcji, nie magazynem ani dodatkowym limitem',()=>{
 const s=setup();const before=q(s).production;assert.equal(q(s).energy.potential,3);assert.equal(q(s).energy.bonusPct,0);buildTest(s,'2410','elektrownia');assert.equal(q(s).energy.bonusPct,8);assert.equal(q(s).production.food,before.food+Math.floor(before.food*.08));assert.equal(q(s).production.gold,before.gold);
 const t=setup({counties:{...countyInput,'2410':{...basic,energy:5}}});buildTest(t,'2410','elektrownia');assert.equal(q(t).energy.bonusPct,10);buildTest(t,'2410','ratusz');buildTest(t,'2410','elektrownia');assert.equal(q(t).energy.bonusPct,20);
 const u=setup({counties:{...countyInput,'2401':{...basic,energy:null}}});claim(u,'2401');assert.equal(q(u,'2401').energy.potential,null);assert.equal(q(u,'2401').energy.bonusPct,0);assert.equal(E.RES.includes('energy'),false);
});
test('brak danych lub zero daje tylko umowny minimalny obrót, bez zakładu',()=>{
 const s=setup({counties:{...countyInput,'2410':{...basic,stone:null,wood:0,food:4}}});assert.equal(c(s).potential.stone,null);assert.equal(c(s).buildings.tartak,0);assert(E.buildQuote(s,'2410','kamieniolom').ok);assert(!E.buildQuote(s,'2410','tartak').ok);assert.equal(q(s).production.wood,1);
});
test('rekrutacja jeden oddział – koszt od razu, jednostka dopiero po terminie',()=>{
 const s=setup(),quote=E.recruitQuote(s,'2410',1),before=clone(c(s).stock);assert(quote.ok);assert.equal(quote.durationMs,5*H);assert.equal(quote.cost.gold,91);assert(!E.recruitQuote(s,'2410',2).ok);const r=E.recruit(s,'2410',1,T);assert(r.ok);assert.equal(c(s).army,5);assert.equal(s.queue.length,1);assert.equal(c(s).stock.gold,before.gold-91);assert(!E.recruit(s,'2410',1,T).ok);E.tick(s,r.job.readyAt-1);assert.equal(c(s).army,5);E.tick(s,r.job.readyAt);assert.equal(c(s).army,6);E.tick(s,r.job.readyAt);assert.equal(c(s).army,6);
});
test('rekrutacja zależy od danych populacji, koszar, nie od samego rzadkiego złoża',()=>{
 const withTier=(tier,rareTier=0)=>setup({counties:{...countyInput,'2410':{...basic,recruitment:tier===null?null:{population:100000,tier},rareTier}}});
 assert.equal(E.recruitQuote(withTier(null),'2410').durationMs,8*H);assert.equal(E.recruitQuote(withTier(1),'2410').durationMs,8*H);assert.equal(E.recruitQuote(withTier(5),'2410').durationMs,2*H);assert.equal(E.recruitQuote(withTier(3,3),'2410').durationMs,E.recruitQuote(withTier(3),'2410').durationMs);
 const s=withTier(3);buildTest(s,'2410','ratusz');buildTest(s,'2410','koszary');assert.equal(E.recruitQuote(s,'2410').durationMs,4.5*H);assert(E.recruitQuote(s,'2410').cost.gold<91);
});
test('lokalny limit armii wlicza rekrutację, atak i nie pozwala dublować',()=>{
 const s=setup();hire8(s);assert(!E.recruitQuote(s,'2410',1).ok);const a=E.attack(s,'2410','2401',5,s.now);assert(a.ok);assert.equal(c(s).army,3);assert.equal(q(s).armyReserved,5);assert(!E.recruitQuote(s,'2410').ok);finish(s,'attack');assert.equal(c(s).army,3);assert.equal(c(s,'2401').army,3);assert.equal(E.summary(s).army,6);assert.equal(q(s).armyReserved,0);
});
test('sąsiedni neutralny powiat: atak kosztuje zasoby źródła, trwa, spala zabudowę i przenosi ocalałych',()=>{
 const s=setup();assert(!E.attackQuote(s,'2410','2406',5).ok);assert(!E.attackQuote(s,'2410','2401',4).ok);const before=clone(c(s).stock),a=E.attack(s,'2410','2401',5,T);assert(a.ok);assert.equal(s.attacksUsed,1);assert.equal(c(s,'2401').owner,null);for(const [r,v] of Object.entries(a.job.cost))assert.equal(c(s).stock[r],before[r]-v);E.tick(s,a.job.readyAt-1);assert.equal(c(s,'2401').owner,null);E.tick(s,a.job.readyAt);assert.equal(c(s,'2401').owner,'player');assert.equal(c(s,'2401').defense,5);assert.equal(c(s,'2401').army,3);assert.equal(c(s).army,0);assert(c(s,'2401').burnt);assert(Object.values(c(s,'2401').buildings).every(x=>x===0));assert.deepEqual(c(s,'2401').stock,zeros());assert.deepEqual(q(s,'2401').production,{gold:7,wood:6,food:8,metal:12});assert(!E.recruitQuote(s,'2401').ok);assert(!E.attackQuote(s,'2401','2406',5).ok);
});
test('zdobyty powiat odbudowuje się po prawdziwych dostawach – bez darmowych zasobów',()=>{
 const s=setup();assert(E.attack(s,'2410','2401',5,T).ok);finish(s,'attack');assert(!E.buildQuote(s,'2401','ratusz').ok);const cost=E.buildQuote(s,'2401','ratusz').cost;for(const [r,n] of Object.entries(cost)){assert(E.supply(s,'2410','2401',r,n,s.now).ok)}assert.deepEqual(c(s,'2401').stock,zeros());while(nextJob(s,'supply'))finish(s,'supply');assert(!c(s,'2401').burnt);assert.equal(q(s,'2401').production.gold,12);assert(!E.recruitQuote(s,'2401').ok);assert.equal(c(s,'2401').army,3);assert.deepEqual(c(s,'2401').stock,zeros());
});
test('atak zwykłego przeciwnika wymaga przewagi; po zdobyciu obie strony bez starej infrastruktury',()=>{
 const s=setup({opponents:{'2402':{defense:6}}});hire8(s);fill(s);assert(!E.attackQuote(s,'2410','2402',6).ok);assert(E.attack(s,'2410','2402',7,s.now).ok);finish(s,'attack');assert.equal(c(s,'2402').owner,'player');assert.equal(c(s,'2402').defense,7);assert(c(s,'2402').burnt);assert.equal(c(s,'2402').buildings.koszary,0);
});
test('rzadkie surowce: rosnący koszt, siła i czas; nie wystarcza podstawowe 5',()=>{
 const s=setup({counties:{...countyInput,'2402':{...basic,rareTier:1},'2403':{...basic,rareTier:3}}});hire8(s);fill(s);const qq=['2401','2402','2403'].map(id=>E.attackQuote(s,'2410',id,8));assert(qq.every(x=>x.ok));assert.deepEqual(qq.map(x=>x.required),[5,6,8]);assert(qq[0].durationMs<qq[1].durationMs&&qq[1].durationMs<qq[2].durationMs);assert(qq[0].cost.gold<qq[1].cost.gold&&qq[1].cost.gold<qq[2].cost.gold);
});
test('twierdza 8/8 wymaga trzech drogich etapów – pozostali wracają przed finałem, potem okupują',()=>{
 const s=setup({opponents:{'2402':{defense:8}}});const costs=[];
 for(let i=1;i<=3;i++){hire8(s);fill(s);const quote=E.attackQuote(s,'2410','2402',8);assert(quote.ok);assert.equal(quote.stage,i);assert.equal(quote.steps,3);costs.push(quote.cost.gold);assert(E.attack(s,'2410','2402',8,s.now).ok);finish(s,'attack');if(i<3){assert.equal(c(s,'2402').owner,'bot');assert.equal(s.sieges['2402'].completed,i);assert.equal(c(s).army,4)}else{assert.equal(c(s,'2402').owner,'player');assert.equal(c(s,'2402').defense,8);assert.equal(c(s,'2402').army,4);assert.equal(c(s).army,0);assert(!s.sieges['2402'])}}
 assert(costs[0]<costs[1]&&costs[1]<costs[2]);
});
test('stolica nie może zostać przejęta pojedynczym zwycięstwem',()=>{
 const s=setup({opponents:{'2403':{defense:6,capital:true}}});for(let i=1;i<=3;i++){forceAttack(s,'2403');if(i<3){assert.equal(c(s,'2403').owner,'bot');assert.equal(s.sieges['2403'].completed,i)}else assert.equal(c(s,'2403').owner,'player')}assert.equal(c(s,'2403').capital,false);
});
test('tarcze i ochrona blokują atak i rozstrzygnięcie; oddział wraca z małą stratą',()=>{
 const s=setup({opponents:{'2402':{defense:4,shieldUntil:T+H},'2403':{defense:4,protectedUntil:T+H}}});assert(!E.attackQuote(s,'2410','2402',5).ok);assert(!E.quizClaim(s,'2403',8,T).ok);E.tick(s,T+H);fill(s);assert(E.attack(s,'2410','2402',5,s.now).ok);const j=nextJob(s,'attack');c(s,'2402').shieldUntil=j.readyAt+H;finish(s,'attack');assert.equal(c(s,'2402').owner,'bot');assert.equal(c(s).army,4);
});
test('utraty źródła podczas ataku nie teleportują ocalałych do innego powiatu',()=>{
 const s=setup();assert(E.attack(s,'2410','2401',5,T).ok);c(s).owner='bot';c(s).occupation++;finish(s,'attack');assert.notEqual(c(s,'2401').owner,'player');assert.equal(E.summary(s).army,0);assert.equal(s.queue.length,0);
});
test('zmiana obrony, właściciela, tarczy lub stolicy resetuje oblężenie',()=>{
 for(const mode of ['defense','owner','shield','capital']){const s=setup({opponents:{'2402':{defense:8}}});forceAttack(s,'2402');assert.equal(s.sieges['2402'].completed,1);hire8(s);fill(s);assert(E.attack(s,'2410','2402',8,s.now).ok);const target=c(s,'2402');if(mode==='defense')target.defense=7;if(mode==='owner')target.owner=null;if(mode==='shield')target.shieldUntil=s.now+M;if(mode==='capital')target.capital=true;finish(s,'attack');assert.notEqual(target.owner,'player');assert.equal(s.sieges['2402'],undefined)}
});
test('transport armii zachowuje liczbę jednostek i docelową pojemność, tylko po własnej trasie',()=>{
 const s=setup();ownedBuilt(s,'2401');claim(s,'2406');fill(s);const quote=E.transferQuote(s,'2410','2406',3);assert(quote.ok);assert.deepEqual(quote.route,['2410','2401','2406']);assert.equal(quote.durationMs,75*M);assert(!E.transferQuote(s,'2410','2402',1).ok);const before=E.summary(s).army;assert(E.transfer(s,'2410','2406',3,T).ok);assert.equal(c(s).army,2);assert.equal(c(s,'2406').army,0);assert.equal(E.summary(s).army+E.summary(s).inFlightArmy,before);assert.equal(q(s,'2406').armyReserved,3);finish(s,'transfer');assert.equal(c(s,'2406').army,3);assert.equal(E.summary(s).army,before);
});
test('przerwanie trasy oddziału zwraca go na źródło, bez duplikacji',()=>{
 const s=setup();ownedBuilt(s,'2401');claim(s,'2406');fill(s);assert(E.transfer(s,'2410','2406',3,s.now).ok);c(s,'2401').owner='bot';c(s,'2401').occupation++;finish(s,'transfer');assert.equal(c(s).army,5);assert.equal(c(s,'2406').army,0);assert.equal(s.queue.length,0);
});
test('recapture po utracie w trakcie transportu nie przywraca historycznej trasy',()=>{
 const s=setup();ownedBuilt(s,'2401');claim(s,'2406');fill(s);assert(E.transfer(s,'2410','2406',3,s.now).ok);c(s,'2401').owner='bot';c(s,'2401').occupation++;c(s,'2401').owner='player';c(s,'2401').occupation++;finish(s,'transfer');assert.equal(c(s).army,5);assert.equal(c(s,'2406').army,0);
});
test('transport surowca pobiera ładunek i koszt, dociera dokładnie raz',()=>{
 const s=setup();claim(s,'2401');const before=clone(c(s).stock),quote=E.supplyQuote(s,'2410','2401','gold',120);assert(quote.ok);const r=E.supply(s,'2410','2401','gold',120,T);assert(r.ok);assert.equal(c(s).stock.gold,before.gold-120-quote.cost.gold);assert.equal(c(s,'2401').stock.gold,0);finish(s,'supply');assert.equal(c(s,'2401').stock.gold,120);E.tick(s,s.now);assert.equal(c(s,'2401').stock.gold,120);
});
test('ładunek nie przekracza magazynu ze wcześniejszymi dostawami; zwrot nie dubluje i koszt pozostaje pobrany',()=>{
 const s=setup();claim(s,'2401');fill(s);assert(E.supply(s,'2410','2401','wood',600,T).ok);assert(!E.supplyQuote(s,'2410','2401','wood',250).ok);const beforeGold=c(s).stock.gold;c(s,'2401').owner='bot';c(s,'2401').occupation++;finish(s,'supply');assert.equal(c(s).stock.wood,800);assert.equal(c(s).stock.gold,beforeGold);assert.equal(c(s,'2401').stock.wood,0);
});
test('transfer i dostawy nie przechodzą przez nieposiadane terytorium',()=>{
 const s=setup();assert(!E.transfer(s,'2410','2406',1,T).ok);assert(!E.supply(s,'2410','2406','gold',1,T).ok);assert.equal(s.queue.length,0);
});
test('utracony powiat anuluje płatną rekrutację; nie dostaje armii po ponownym przejęciu',()=>{
 const s=setup();ownedBuilt(s,'2401');buildTest(s,'2401','koszary');fill(s,'2401');const r=E.recruit(s,'2401',1,s.now);assert(r.ok);c(s,'2401').owner='bot';c(s,'2401').occupation++;c(s,'2401').owner='player';c(s,'2401').occupation++;finish(s,'recruit');assert.equal(c(s,'2401').army,0);
});
test('legacy: dokładne sumy, własność, budynki, terminy i niepowtarzalna migracja',()=>{
 const s=setup();ownedBuilt(s,'2401');buildTest(s,'2401','magazyn');const pool={gold:4000,wood:950,food:840,stone:911,metal:999},legacy=oldSave(s,pool,3);
 legacy.queue=[{id:7,type:'recruit',countyId:'2410',strength:1,readyAt:T+4*H,cost:{gold:45}},{id:8,type:'attack',fromId:'2410',countyId:'2402',strength:4,readyAt:T+H,cost:{gold:100},targetOwner:null,targetKey:JSON.stringify([null,0,false,0,0,0]),pricing:{required:4,rareTier:0}}];legacy.nextId=9;
 const before=clone(legacy);E.migrateLocal(legacy);assert.deepEqual(E.summary(legacy).stock,{gold:4000,wood:950,food:840,metal:1910});assert.equal(E.summary(legacy).army,3);assert.equal(E.summary(legacy).inFlightArmy,4);assert.deepEqual(c(legacy,'2401').buildings,before.counties['2401'].buildings);assert.equal(c(legacy,'2401').owner,'player');assert.equal(legacy.queue[0].readyAt,T+4*H);assert.equal(legacy.queue[1].readyAt,T+H);assert.equal(c(legacy).army,3);assert.equal(c(legacy,'2401').stock.gold,1000);assert.equal(c(legacy).stock.gold,3000);assert.equal(legacy.stock,undefined);
 const again=clone(legacy);E.migrateLocal(legacy);assert.deepEqual(legacy,again);E.tick(legacy,T+H);assert.equal(c(legacy,'2402').owner,'player');assert(c(legacy,'2402').burnt);assert.equal(c(legacy,'2402').army,3);assert.equal(c(legacy).army,3);assert.equal(nextJob(legacy,'recruit').readyAt,T+4*H);
});
test('legacy rzadki atak snapshot przy odświeżeniu nie dopłaca i zachowuje terminy',()=>{
 let s=setup();const a=E.attack(s,'2410','2401',5,T);assert(a.ok);s=oldSave(s,c(s).stock,0);delete s.queue[0].pricing;const before=clone(s);assert.throws(()=>E.refreshPotentials(s,{'2410':basic}));assert.deepEqual(s,before);
 E.refreshPotentials(s,{...countyInput,'2401':{...basic,rareTier:3,rare:[{economicEligible:true}]}});assert.equal(s.queue[0].pricing.required,5);assert.equal(s.queue[0].pricing.rareTier,0);assert.equal(s.queue[0].readyAt,before.queue[0].readyAt);assert.deepEqual(E.summary(s).stock,before.stock);finish(s,'attack');assert.equal(c(s,'2401').owner,'player');assert.equal(c(s,'2401').army,3);
});
test('legacy skrajny nadmiar zasobów pozostaje bez utraty przy odświeżeniu i tick',()=>{
 const s=oldSave(setup(),{gold:4000,wood:1200,food:0,stone:0,metal:0},5);E.migrateLocal(s);assert.equal(c(s).stock.gold,4000);assert.equal(c(s).stock.wood,1200);E.tick(s,s.now+H);assert.equal(c(s).stock.gold,4000);assert.equal(c(s).stock.wood,1200);
});
test('legacy opłacona budowa / rekrutacja kończą się w zapisanych terminach, bez ponownego pobrania',()=>{
 const s=setup(),before=clone(c(s).stock),legacy=oldSave(s,before,5);
 legacy.queue=[{id:1,type:'build',countyId:'2410',building:'kamieniolom',level:1,readyAt:T+2*H,cost:{gold:110}},{id:2,type:'recruit',countyId:'2410',strength:1,readyAt:T+3*H,cost:{gold:90}}];
 E.tick(legacy,T+H);assert.equal(c(legacy).buildings.kamieniolom,0);assert.equal(c(legacy).army,5);finish(legacy,'build');assert.equal(c(legacy).buildings.kamieniolom,1);finish(legacy,'recruit');assert.equal(c(legacy).army,6);assert(c(legacy).stock.gold>=before.gold);
});
test('nielegalna migracja pustego zapisu nie tworzy własności ani surowców',()=>{
 const s=oldSave(setup(),{gold:1,wood:0,food:0,stone:0,metal:0},0);c(s).owner='bot';assert.throws(()=>E.migrateLocal(s));assert.equal(s.stock.gold,1);
});
test('fortyfikacja i tarcza pobierają opłatę w tym powiecie, cooldown działa',()=>{
 const s=setup();const costs=[];for(let i=6;i<=8;i++){fill(s);const qq=E.fortifyQuote(s,'2410'),before=clone(c(s).stock);assert(qq.ok);assert.equal(qq.next,i);assert(E.fortify(s,'2410',s.now).ok);for(const [r,v] of Object.entries(qq.cost))assert.equal(c(s).stock[r],before[r]-v);costs.push(qq.cost.gold)}assert(costs[0]<costs[1]&&costs[1]<costs[2]);fill(s);assert.deepEqual(E.shield(s,'2410',T).cost,{gold:300});assert(!E.shield(s,'2410',T).ok);E.tick(s,T+DAY);fill(s);assert(!E.shield(s,'2410',s.now).ok);E.tick(s,T+3*DAY);fill(s);assert(E.shield(s,'2410',s.now).ok);
});
test('bot może zniszczyć zdobyty powiat; ostatnie terytorium jest bezpieczne',()=>{
 const s=setup({botEnabled:true,opponents:{'2406':{defense:7}}});assert(E.attack(s,'2410','2401',5,T).ok);finish(s,'attack');assert(nextJob(s,'botAttack'));finish(s,'botAttack');assert.equal(c(s,'2401').owner,'bot');assert(c(s,'2401').burnt);assert.deepEqual(c(s,'2401').stock,zeros());assert.equal(c(s,'2401').army,0);assert.equal(c(s).owner,'player');
});
test('lokalna wymiana wymaga miejscowego targu i nie dotyka sąsiedniego magazynu',()=>{
 const s=setup();assert(!E.trade(s,'2410','wood','metal',30,T).ok);buildTest(s,'2410','targ');c(s).stock.metal=0;const before=clone(c(s).stock);assert(E.trade(s,'2410','wood','metal',30,T).ok);assert.equal(c(s).stock.wood,before.wood-30);assert.equal(c(s).stock.metal,10);claim(s,'2401');assert(!E.trade(s,'2401','wood','metal',30,T).ok);assert.deepEqual(c(s,'2401').stock,zeros());assert(!E.trade(s,'2410','wood','wood',30,T).ok);assert(!E.trade(s,'2410','wood','metal',Infinity,T).ok);
});
test('minigry – nagroda miejscowa i limit, brak premii za spalony powiat',()=>{
 const s=setup();const before=clone(c(s).stock);assert(E.quizReward(s,'2410',T).ok);assert.equal(c(s).stock.gold,before.gold);assert.equal(c(s).stock.wood,before.wood+8);assert(!E.quizReward(s,'2410',T).ok);claim(s,'2401');assert(!E.quizReward(s,'2401',T+5*M).ok);assert(E.quizReward(s,'2410',T+5*M).ok);assert(E.quizReward(s,'2410',T+10*M).ok);assert(!E.quizReward(s,'2410',T+15*M).ok);
});
test('quiz demonstracyjny używa istniejącego progu 5; zdobycie spala, nie tworzy jednostek',()=>{
 const s=setup();assert(!E.quizClaim(s,'2401',4,T).ok);assert(E.quizClaim(s,'2401',5,T).ok);assert.equal(c(s,'2401').owner,'player');assert.equal(c(s,'2401').army,0);assert(c(s,'2401').burnt);assert(!E.quizClaim(s,'2401',7,T).ok);assert(E.quizClaim(s,'2401',8,T).ok);assert.equal(c(s,'2401').defense,5);assert(!c(s,'2401').burnt);assert(E.quizClaim(s,'2401',8,T).ok);assert.equal(c(s,'2401').defense,8);
});
test('limit ataków reset w dobie UTC, minigra nie zmienia limitów',()=>{
 const s=setup();s.attacksUsed=10;assert(!E.attackQuote(s,'2410','2401',5).ok);assert(!E.quizClaim(s,'2401',8,T).ok);E.tick(s,(Math.floor(T/DAY)+1)*DAY);assert.equal(s.attacksUsed,0);assert.equal(E.summary(s).attacksLeft,10);
});
test('nieznany rareTier pozostaje null; złoże bez aktualnego OG nie daje premii',()=>{
 const s=setup({counties:{...countyInput,'2410':{...basic,rareTier:3,rare:[{economicEligible:false}]},'2401':{...basic,rareTier:null}}});assert.equal(c(s,'2401').potential.rareTier,null);assert.equal(E.attackQuote(s,'2410','2401',5).rareKnown,false);assert.equal(q(s).rareGoldBonus,0);
});
test('premia OG lokalna, nie mnoży jej stolica, spalony powiat produkuje tylko bazę do odbudowy',()=>{
 const s=setup({counties:{...countyInput,'2410':{...basic,rareTier:3,rare:[{economicEligible:true}]},'2401':{...basic,rareTier:1,rare:[{economicEligible:true}]}}});assert.equal(q(s).rareGoldBonus,6);assert.equal(q(s).production.gold,18);c(s).capital=true;assert.equal(q(s).production.gold,23);claim(s,'2401');assert.equal(q(s,'2401').rareGoldBonus,0);assert(E.quizClaim(s,'2401',8,T).ok);assert.equal(q(s,'2401').rareGoldBonus,1);assert.equal(E.summary(s).rareGoldBonus,7);
});
test('odtworzenie podczas ataku, rekrutacji i dostawy bez podwójnego pobrania / zakończenia',()=>{
 const s=setup();claim(s,'2401');assert(E.supply(s,'2410','2401','wood',30,T).ok);assert(E.recruit(s,'2410',1,T).ok);assert(E.attack(s,'2410','2402',5,T).ok);const saved=clone(s),end=T+8*H;E.tick(s,end);E.tick(saved,end);assert.deepEqual(saved,clone(s));const before=clone(saved);E.tick(saved,end);assert.deepEqual(saved,before);
});
test('odświeżenie geologii zachowuje garnizon, zapasy, terminy i zachowuje nowy tier rekrutacji',()=>{
 const s=setup();assert(E.recruit(s,'2410',1,T).ok);const before=clone(s),data={...countyInput,'2410':{...basic,recruitment:{population:250000,tier:5,source:'fixture',year:2026}}};assert(E.refreshPotentials(s,data).ok);assert.deepEqual(c(s).stock,before.counties['2410'].stock);assert.equal(c(s).army,5);assert.equal(c(s).potential.recruitment.tier,5);assert.equal(s.queue[0].readyAt,before.queue[0].readyAt);finish(s,'recruit');assert.equal(E.recruitQuote(s,'2410').durationMs,2*H);
});
test('Pszczyna/Tychy: prawdziwe dane i sąsiedztwo – droga do zdobycia oraz odbudowy bez zastrzyku',()=>{
 const dataPath=process.env.KROLESTWA_RESOURCES||require('node:path').resolve(__dirname,'../gospodarka/resources.json'),topoPath=process.env.KROLESTWA_TOPO||require('node:path').resolve(__dirname,'../topojson-client.min.js'),shapePath=process.env.KROLESTWA_SHAPES||require('node:path').resolve(__dirname,'../powiaty-lekkie.json');
 const raw=require(dataPath),topo=require(topoPath),shapes=require(shapePath).objects.powiaty.geometries,nb=topo.neighbors(shapes),adj=Object.fromEntries(shapes.map((g,i)=>[g.properties.k,nb[i].map(j=>shapes[j].properties.k)]));
 const s=E.newGame({counties:raw.counties,adjacency:adj,start:'2410',now:T,botEnabled:false});assert(adj['2410'].includes('2477'));assert.equal(q(s).energy.potential,raw.counties['2410'].energy);assert.equal(q(s,'2477').energy.bonusPct,0);const target=c(s,'2477'),strength=E.needStrength(target);
 while(c(s).army<strength){const r=E.recruit(s,'2410',1,s.now);assert(r.ok,r.error);finish(s,'recruit');}
 let hours=0;while(!E.attackQuote(s,'2410','2477',strength).ok&&hours<24){E.tick(s,s.now+H);hours++}
 const qq=E.attackQuote(s,'2410','2477',strength);assert(qq.ok,qq.error);assert(E.attack(s,'2410','2477',strength,s.now).ok);finish(s,'attack');assert.equal(target.owner,'player');assert(target.burnt);assert.equal(q(s,'2477').energy.potential,raw.counties['2477'].energy);assert.equal(q(s,'2477').energy.bonusPct,0);assert(target.army>0);assert.equal(c(s).army,0);const rebuild=E.buildQuote(s,'2477','ratusz').cost;
 for(const [r,n] of Object.entries(rebuild)){const shipment=E.supply(s,'2410','2477',r,n,s.now);assert(shipment.ok,shipment.error);}
 while(nextJob(s,'supply'))finish(s,'supply');assert(!target.burnt);assert(!E.recruitQuote(s,'2477').ok);
});

test('automatyczna odbudowa: prognoza, próg, koszty, brak rekrutacji, zachowanie nadwyżki',()=>{
 const s=setup();claim(s,'2401');const p=c(s,'2401'),eta=q(s,'2401').rebuild;
 assert.equal(eta.hours,18);assert.equal(eta.readyAt,T+18*H);assert.equal(eta.progress,0);
 E.tick(s,T+17*H);assert(p.burnt);assert.equal(p.stock.gold,119);assert(!E.recruitQuote(s,'2401').ok);
 E.tick(s,T+18*H);assert(!p.burnt);assert.equal(p.stock.gold,6);assert.equal(p.stock.wood,58);assert.equal(p.stock.metal,181);assert.equal(p.buildings.ratusz,1);assert.equal(p.buildings.koszary,0);
 assert.equal(q(s,'2401').rebuild,null);assert(!E.recruitQuote(s,'2401').ok);
 E.tick(s,T+19*H);assert.equal(p.stock.gold,18);
});
test('8/8 odbudowuje darmowo bez obrony, kosztów i zmiany garnizonu; 7/8 nie',()=>{
 const s=setup();assert(E.quizClaim(s,'2401',5,T).ok);E.tick(s,T+3*H);const p=c(s,'2401'),before=clone(p.stock),used=s.attacksUsed;
 assert(!E.quizClaim(s,'2401',7,s.now).ok);assert.deepEqual(p.stock,before);assert(p.burnt);
 assert(E.quizClaim(s,'2401',8,s.now).rebuilt);assert(!p.burnt);assert.deepEqual(p.stock,before);assert.equal(p.army,0);assert.equal(p.defense,5);assert.equal(s.attacksUsed,used);assert(!E.recruitQuote(s,'2401').ok);
});
test('powiat z zerem i brakami danych sam odbuduje się; długie offline = kroki godzinowe',()=>{
 const s=setup({counties:{...countyInput,'2401':{...basic,stone:null,wood:0,food:null,metal:0,recruitment:null}}});
 claim(s,'2401');const t=clone(s),eta=q(s,'2401').rebuild;assert.equal(eta.hours,50);assert.equal(eta.rate.wood,1);
 for(let i=1;i<=53;i++)E.tick(s,T+i*H);E.tick(t,T+53*H);
 assert.deepEqual(t,clone(s));assert(!c(s,'2401').burnt);assert.equal(c(s,'2401').stock.wood,3);
});
const coastalInput={...countyInput,'2410':{...basic,coastal:true},'2401':{...basic,coastal:true},'2406':{...basic,coastal:true}};
test('port zastępuje targ tylko nad morzem, wszyscy inni nadmorscy partnerami, wymiana 1:1',()=>{
 const s=setup({counties:coastalInput});assert(!E.buildQuote(s,'2410','targ').ok);assert(E.buildQuote(s,'2410','port').ok);
 assert(!E.portOperational(s,'2410'));buildTest(s,'2410','port');assert(E.portOperational(s,'2410'));assert.deepEqual(E.seaTradePartners(s,'2410'),['2401','2406']);
 c(s).stock.metal=0;const before=clone(c(s).stock);assert.equal(E.tradeQuote(s,'2410','wood','metal',30).rate,1);assert(E.trade(s,'2410','wood','metal',30,T).ok);assert.equal(c(s).stock.wood,before.wood-30);assert.equal(c(s).stock.metal,30);
 assert(!E.buildQuote(s,'2402','port').ok);claim(s,'2401');assert.deepEqual(E.seaTradePartners(s,'2410'),['2401','2406']);c(s,'2406').owner='bot';c(s,'2406').stock.wood=47;c(s,'2406').stock.metal=82;const rivalBefore=clone(c(s,'2406').stock),burntBefore=clone(c(s,'2401').stock);
 assert(E.tradeQuote(s,'2410','wood','metal',30,'2406').ok);assert(!E.tradeQuote(s,'2410','wood','metal',30,'2402').ok);assert(!E.tradeQuote(s,'2410','wood','metal',30,'2410').ok);assert(E.trade(s,'2410','wood','metal',30,T,'2406').ok);assert.deepEqual(c(s,'2406').stock,rivalBefore);assert(E.trade(s,'2410','wood','metal',30,T,'2401').ok);assert.deepEqual(c(s,'2401').stock,burntBefore);
 assert(E.quizClaim(s,'2401',8,T).ok);buildTest(s,'2401','port');assert.deepEqual(E.seaTradePartners(s,'2410'),['2401','2406']);
});
test('stary targ nad morzem migruje do portu zachowując poziom, zasoby i armie',()=>{
 const s=setup();buildTest(s,'2410','targ');const before=clone(c(s).stock);
 assert(E.refreshPotentials(s,coastalInput).ok);assert.equal(c(s).buildings.targ,0);assert.equal(c(s).buildings.port,1);assert(E.portOperational(s,'2410'));assert.deepEqual(c(s).stock,before);assert.equal(c(s).army,5);
 const again=clone(s);E.refreshPotentials(s,coastalInput);assert.deepEqual(clone(s),again);
});
test('morska wyprawa tylko z działającego portu na wybrzeże, wyższy koszt/czas, bez teleportacji przed końcem',()=>{
 const s=setup({counties:coastalInput});assert(!E.attackQuote(s,'2410','2406',5).ok);buildTest(s,'2410','port');fill(s);
 const land=E.attackQuote(s,'2410','2401',5),sea=E.attackQuote(s,'2410','2406',5);assert(land.ok&&sea.ok);assert.equal(land.routeMode,'land');assert.equal(sea.routeMode,'sea');assert.equal(sea.cost.gold,Math.ceil(land.cost.gold*1.4));assert.equal(sea.durationMs,2*land.durationMs);
 assert(!E.attackQuote(s,'2410','2405',4).ok);assert(E.attack(s,'2410','2406',5,T).ok);assert.equal(nextJob(s,'attack').routeMode,'sea');assert.equal(c(s,'2406').owner,null);finish(s,'attack');assert.equal(c(s,'2406').owner,'player');assert(c(s,'2406').burnt);
});
test('utrata portu podczas wyprawy morskiej przerywa ją, nie zdobywa celu',()=>{
 const s=setup({counties:coastalInput});buildTest(s,'2410','port');fill(s);assert(E.attack(s,'2410','2406',5,T).ok);c(s).buildings.port=0;finish(s,'attack');assert.notEqual(c(s,'2406').owner,'player');assert.equal(c(s).army,4);
});
test('ochrona i trzy etapy twierdzy działają też na morzu',()=>{
 const s=setup({counties:coastalInput,opponents:{'2406':{defense:8,shieldUntil:T+H}}});buildTest(s,'2410','port');hire8(s);fill(s);const v=E.attackQuote(s,'2410','2406',8);assert(v.ok,v.error);assert.equal(v.steps,3);assert.equal(v.required,8);assert.equal(v.routeMode,'sea');
});

test('maksymalna trzecia runda nadmorskiej twierdzy-stolicy nie przekracza najwyższych magazynów',()=>{
 const s=setup({counties:{...coastalInput,'2406':{...basic,coastal:true,rareTier:3}},opponents:{'2406':{defense:8,capital:true}}});
 for(let i=1;i<=5;i++){if(i>1)buildTest(s,'2410','ratusz');buildTest(s,'2410','magazyn');}
 buildTest(s,'2410','port');hire8(s);fill(s);
 for(let i=1;i<=3;i++){hire8(s);fill(s);const v=E.attackQuote(s,'2410','2406',8);assert(v.ok,v.error);assert.equal(v.stage,i);for(const [r,n] of Object.entries(v.cost))assert(n<=q(s).capacity[r],r+': '+n);assert(E.attack(s,'2410','2406',8,s.now).ok);finish(s,'attack');}
 assert.equal(c(s,'2406').owner,'player');
});
test('prawdziwa geografia morska: Gdańsk–Świnoujście, a nie Tychy',()=>{
 const path=process.env.KROLESTWA_RESOURCES||require('node:path').resolve(__dirname,'../gospodarka/resources.json'),topoPath=process.env.KROLESTWA_TOPO||require('node:path').resolve(__dirname,'../topojson-client.min.js'),shapePath=process.env.KROLESTWA_SHAPES||require('node:path').resolve(__dirname,'../powiaty-lekkie.json');
 const raw=require(path),topo=require(topoPath),shapes=require(shapePath).objects.powiaty.geometries,nb=topo.neighbors(shapes),adj=Object.fromEntries(shapes.map((g,i)=>[g.properties.k,nb[i].map(j=>shapes[j].properties.k)]));
 assert.equal(Object.values(raw.counties).filter(c=>c.coastal===true).length,20);assert.equal(raw.counties['2261'].coastal,true);assert.equal(raw.counties['3263'].coastal,true);assert.equal(raw.counties['2477'].coastal,false);
 const s=E.newGame({counties:raw.counties,adjacency:adj,start:'2261',now:T,opponents:{},botEnabled:false});
 assert(!adj['2261'].includes('3263'));assert.equal(E.routeMode(s,'2261','3263'),null);
 buildTest(s,'2261','port');fill(s,'2261');assert(E.portOperational(s,'2261'));assert.equal(E.routeMode(s,'2261','3263'),'sea');assert.equal(E.routeMode(s,'2261','2477'),null);assert(E.seaTradePartners(s,'2261').includes('3263'));
 const strength=E.needStrength(c(s,'3263'));hire8(s,'2261');fill(s,'2261');
 const quote=E.attackQuote(s,'2261','3263',strength);assert(quote.ok,quote.error);assert.equal(quote.routeMode,'sea');
 assert(E.attack(s,'2261','3263',strength,s.now).ok);finish(s,'attack');assert(c(s,'3263').burnt);assert.equal(c(s,'3263').owner,'player');
 const eta=q(s,'3263').rebuild;E.tick(s,eta.readyAt);assert(!c(s,'3263').burnt);assert.equal(c(s,'3263').buildings.port,0);assert(!E.portOperational(s,'3263'));
});

// Engine-only behavioral tests: fixtures use known IDs; the real art
// manifest is independently verified by the UI/data integration.
const memoryIDs=ids.slice();
function afterMemoryBattle(cfg={}){const s=setup(cfg);assert(E.configureMemory(s,memoryIDs).ok);const a=E.attack(s,'2410','2401',5,s.now);assert(a.ok,a.error);finish(s,'attack');return s;}
function solveMemory(s){const m=s.memoryChallenge;for(const id of new Set(m.deck)){const pair=m.deck.map((x,i)=>x===id?i:-1).filter(i=>i>=0);for(const i of pair)if(!m.matched.includes(i)){const result=E.memoryFlip(s,m.id,i,s.now+50);assert(result.ok,result.error);}}return E.memorySummary(s);}
test('memory: zwycięstwo w walce rozliczone od razu; 6 par, 60s, odzysk tylko maks. dwóch rzeczywiście utraconych jednostek',()=>{
 const s=afterMemoryBattle(),m=E.memorySummary(s);assert.equal(c(s,'2401').owner,'player');assert.equal(c(s,'2401').army,3);assert.equal(c(s).army,0);assert.equal(m.status,'pending');assert.equal(m.baseLoss,2);assert.equal(m.saveCount,2);assert.equal(m.recipientId,'2401');assert.equal(m.pairCount,6);assert(m.cards.every(x=>x.countyId===null&&!x.faceUp));
 assert.equal(new Set(s.memoryChallenge.deck).size,6);for(const id of new Set(s.memoryChallenge.deck))assert.equal(s.memoryChallenge.deck.filter(x=>x===id).length,2);
 const before=clone(c(s,'2401')),used=s.attacksUsed;assert(E.memoryStart(s,m.id,s.now).ok);assert.equal(E.memorySummary(s).deadline,s.now+60_000);assert(!E.memoryStart(s,m.id,s.now).ok);
 const result=solveMemory(s);assert.equal(result.status,'won');assert.equal(result.saved,2);assert.equal(result.matchedPairs,6);assert.equal(c(s,'2401').army,before.army+2);assert.equal(c(s,'2401').owner,before.owner);assert.equal(c(s,'2401').defense,before.defense);assert.equal(c(s,'2401').burnt,before.burnt);assert.deepEqual(c(s,'2401').stock,before.stock);assert.equal(s.attacksUsed,used);
 const frozen=clone(s);assert(!E.memoryFlip(s,m.id,0,s.now).ok);assert(!E.memoryStart(s,m.id,s.now).ok);assert(!E.memorySkip(s,m.id,s.now).ok);assert.deepEqual(clone(s),frozen);
});
test('memory: niezgodne pary odkrywają dwie karty na 850ms, bez klikania trzeciej lub tej samej karty',()=>{
 const s=afterMemoryBattle(),id=s.memoryChallenge.id;assert(E.memoryStart(s,id,s.now).ok);const deck=s.memoryChallenge.deck,a=0,b=deck.findIndex(x=>x!==deck[0]),third=deck.findIndex((_,i)=>i!==a&&i!==b);
 assert(E.memoryFlip(s,id,a,s.now).ok);assert(!E.memoryFlip(s,id,a,s.now).ok);assert.equal(E.memorySummary(s).cards[a].countyId,deck[a]);const r=E.memoryFlip(s,id,b,s.now);assert(r.ok&&!r.paired);
 assert.equal(r.challenge.lockedUntil,s.now+850);assert(r.challenge.cards[a].faceUp&&r.challenge.cards[b].faceUp);assert(!E.memoryFlip(s,id,third,s.now+849).ok);E.tick(s,s.now+1);assert(E.memorySummary(s).cards.every(x=>!x.faceUp));assert.equal(E.memorySummary(s).matchedPairs,0);assert(E.memoryFlip(s,id,third,s.now).ok);assert(!E.memoryFlip(s,id,-1,s.now).ok);assert(!E.memoryFlip(s,id,12,s.now).ok);
});
test('memory: zapis i powrót w połowie, identyczny układ, deadline nie resetuje się, nagroda raz',()=>{
 const s=afterMemoryBattle(),id=s.memoryChallenge.id;assert(E.memoryStart(s,id,s.now).ok);const deadline=s.memoryChallenge.deadline; {const a=0,b=s.memoryChallenge.deck.indexOf(s.memoryChallenge.deck[0],1);assert(E.memoryFlip(s,id,a,s.now).ok);assert(E.memoryFlip(s,id,b,s.now+100).ok);}
 const restored=clone(s);assert(E.configureMemory(restored,memoryIDs.slice().reverse()).ok);assert.equal(E.memorySummary(restored).deadline,deadline);assert.deepEqual(restored.memoryChallenge.deck,s.memoryChallenge.deck);assert.equal(E.memorySummary(restored).matchedPairs,1);assert(!E.memoryStart(restored,id,restored.now).ok);
 assert.equal(solveMemory(restored).saved,2);assert(!E.memoryFlip(restored,id,0,restored.now).ok);assert.equal(c(restored,'2401').army,5);assert.equal(c(s,'2401').army,3);
});
test('memory: oferta czeka po powrocie offline, zegar upływa od startu; upływ i pominięcie bez bonusu',()=>{
 const s=afterMemoryBattle(),id=s.memoryChallenge.id;E.tick(s,s.now+2*H);assert.equal(E.memorySummary(s).status,'pending');assert(E.memoryStart(s,id,s.now).ok);const deadline=s.memoryChallenge.deadline;const saved=clone(s);E.tick(saved,deadline);assert.equal(E.memorySummary(saved).status,'expired');assert.equal(E.memorySummary(saved).saved,0);assert.equal(c(saved,'2401').army,3);assert(!E.memoryFlip(saved,id,0,deadline).ok);
 assert(E.memorySkip(s,id,s.now).ok);assert.equal(E.memorySummary(s).status,'skipped');assert.equal(c(s,'2401').army,3);
});
test('memory: ani utracony, ani odbity powiat nie dostaje oddziałów; pojemność i rezerwacje chronią garnizon',()=>{
 const s=afterMemoryBattle(),id=s.memoryChallenge.id;assert(E.memoryStart(s,id,s.now).ok);const p=c(s,'2401');p.owner='bot';p.occupation++;p.owner='player';p.occupation++;
 assert(!E.memoryFlip(s,id,0,s.now).ok);assert.equal(E.memorySummary(s).status,'lost');assert.equal(p.army,3);
 const full=afterMemoryBattle(),f=full.memoryChallenge.id;assert(E.memoryStart(full,f,full.now).ok);c(full,'2401').army=7;full.queue.push({id:99,type:'recruit',countyId:'2401',occupation:c(full,'2401').occupation,strength:1,readyAt:full.now+H});
 const r=solveMemory(full);assert.equal(r.status,'won');assert.equal(r.saved,0);assert.equal(c(full,'2401').army,7);assert.equal(q(full,'2401').armyReserved,1);
});
test('memory: etap oblężenia przywraca oddziały wyłącznie powracającemu garnizonowi, bez zajęcia twierdzy',()=>{
 const s=setup({opponents:{'2402':{defense:8}}});assert(E.configureMemory(s,memoryIDs).ok);forceAttack(s,'2402');const m=E.memorySummary(s);assert.equal(m.recipientId,'2410');assert.equal(m.countyId,'2402');assert.equal(m.baseLoss,4);assert.equal(c(s).army,4);assert.equal(c(s,'2402').owner,'bot');assert.equal(s.sieges['2402'].completed,1);
 assert(E.memoryStart(s,m.id,s.now).ok);assert.equal(solveMemory(s).saved,2);assert.equal(c(s).army,6);assert.equal(c(s,'2402').owner,'bot');assert.equal(s.sieges['2402'].completed,1);
});
test('memory: nie istnieje dla quizu ani przerwanej wyprawy; kolejna zatwierdzona wyprawa zamyka starszą ofertę',()=>{
 const s=setup();assert(!E.configureMemory(s,['2401','2401','nieistniejący']).ok);assert(E.configureMemory(s,memoryIDs).ok);assert(E.quizClaim(s,'2401',8,T).ok);assert.equal(E.memorySummary(s),null);
 assert(E.attack(s,'2410','2402',5,T).ok);c(s,'2402').shieldUntil=nextJob(s,'attack').readyAt+H;finish(s,'attack');assert.equal(E.memorySummary(s),null);
 const t=afterMemoryBattle(),old=t.memoryChallenge.id;assert(!E.attack(t,'2410','2402',5,t.now).ok);assert.equal(E.memorySummary(t).status,'pending');hire8(t,'2410');fill(t);assert(E.attack(t,'2410','2402',5,t.now).ok);assert.equal(E.memorySummary(t).status,'skipped');assert(!E.memoryStart(t,old,t.now).ok);finish(t,'attack');assert.notEqual(E.memorySummary(t).id,old);
});
test('quizQuote i minStrength przewidywalne, bez kosztu: ochrona, brak sąsiada, obrona, odbudowa',()=>{
 const s=setup({opponents:{'2402':{defense:8,shieldUntil:T+H}}});assert.equal(E.quizQuote(s,'2401').minScore,5);assert(E.quizQuote(s,'2401').ok);assert.equal(E.quizQuote(s,'2402').minScore,8);assert(!E.quizQuote(s,'2402').ok);assert.equal(E.attackQuote(s,'2410','2402',8).minStrength,8);assert(!E.quizQuote(s,'2406').ok);
 assert(E.quizClaim(s,'2401',5,T).ok);const r=E.quizQuote(s,'2401');assert(r.ok&&r.mode==='rebuild');assert.equal(r.minScore,8);assert(E.quizClaim(s,'2401',8,T).ok);assert.equal(E.quizQuote(s,'2401').mode,'defend');assert.equal(E.quizQuote(s,'2401').minScore,6);
});
test('prawdziwy katalog herbów powiatów: 12 potwierdzonych ID daje sześć par wyłącznie z tej listy',()=>{
 const dataPath=process.env.KROLESTWA_RESOURCES||require('node:path').resolve(__dirname,'../gospodarka/resources.json'),topoPath=process.env.KROLESTWA_TOPO||require('node:path').resolve(__dirname,'../topojson-client.min.js'),shapePath=process.env.KROLESTWA_SHAPES||require('node:path').resolve(__dirname,'../powiaty-lekkie.json');
 const raw=require(dataPath),topo=require(topoPath),shapes=require(shapePath).objects.powiaty.geometries,nb=topo.neighbors(shapes),adj=Object.fromEntries(shapes.map((g,i)=>[g.properties.k,nb[i].map(j=>shapes[j].properties.k)]));
 const verified=['1465','0264','1261','1061','2469','2477','2261','2262','3064','3262','0461','0463'],s=E.newGame({counties:raw.counties,adjacency:adj,start:'2410',now:T,opponents:{},botEnabled:false,memoryCatalog:verified});
 const strength=E.needStrength(c(s,'2477'));hire8(s);fill(s);assert(E.attack(s,'2410','2477',strength,s.now).ok);finish(s,'attack');assert.equal(E.memorySummary(s).status,'pending');assert(s.memoryChallenge.deck.every(id=>verified.includes(id)));assert.equal(new Set(s.memoryChallenge.deck).size,6);
});

test('v1: cztery zasoby zachowują oba salda, istniejące budynki, płatne zadania i ładunek w tranzcie',()=>{
 const s=setup();ownedBuilt(s,'2401');c(s,'2410').stock={gold:4000,wood:300,food:240,stone:1000,metal:900};c(s,'2401').stock={gold:2,wood:3,food:4,stone:19,metal:21};s.localEconomyVersion=1;
 s.queue=[{id:10,type:'supply',countyId:'2401',fromId:'2410',resource:'stone',amount:40,fromOccupation:c(s).occupation,route:[{id:'2410',occupation:c(s).occupation},{id:'2401',occupation:c(s,'2401').occupation}],readyAt:T+M,cost:{gold:8}},{id:11,type:'build',countyId:'2410',building:'kamieniolom',level:1,occupation:c(s).occupation,readyAt:T+2*M,cost:{gold:110,stone:20,metal:10}}];s.nextId=12;
 const before=clone(s),expected=1900+40;E.migrateLocal(s);assert.equal(s.localEconomyVersion,2);assert.equal(c(s).stock.metal,1900);assert.equal(c(s,'2401').stock.metal,40);assert.equal(E.summary(s).stock.metal,expected);assert.equal(c(s).stock.gold,4000);assert.equal(c(s).stock.stone,undefined);assert.equal(q(s).capacity.metal,1600);assert.equal(s.queue[0].resource,'metal');assert.deepEqual(s.queue[1].cost,{gold:110,metal:30});assert.equal(s.queue[1].readyAt,before.queue[1].readyAt);assert.deepEqual(c(s).buildings,before.counties['2410'].buildings);assert.equal(c(s).army,before.counties['2410'].army);const once=clone(s);E.migrateLocal(s);assert.deepEqual(clone(s),once);finish(s,'supply');assert.equal(c(s,'2401').stock.metal,80);finish(s,'build');assert.equal(c(s).buildings.kamieniolom,1);assert.equal(c(s).stock.metal,1900);assert.equal(c(s).stock.gold,4000);
});
test('migracja nie modyfikuje żadnego powiatu, jeżeli choć jedno ze starych sald jest nieprawidłowe',()=>{const s=setup();s.localEconomyVersion=1;c(s).stock.stone=9;c(s,'2406').stock.stone=-1;const before=clone(s);assert.throws(()=>E.migrateLocal(s));assert.deepEqual(clone(s),before);});
test('pasywne cechy: podatki i noclegi, przedsiębiorczość, transport i odbudowa; brak danych neutralny',()=>{
 const hi={...basic,traits:{values:{},tiers:{tax:5,business:5,tourism:5,unemployment:5,roads:5}}},low={...basic,traits:{values:{},tiers:{tax:1,business:1,tourism:1,unemployment:1,roads:1}}};
 const s=setup({counties:{...countyInput,'2410':hi,'2401':hi,'2406':low}}),base=setup();assert.deepEqual(q(s).bonuses,{taxGold:4,tourismGold:4,businessPct:12,rebuildPct:10,roadPct:20,energyPct:0});assert.equal(q(s).production.gold,q(base).production.gold+8);
 buildTest(s,'2410','warsztat');buildTest(base,'2410','warsztat');assert.equal(q(s).production.metal,q(base).production.metal+1);assert.equal(E.RES.length,4);assert(!E.RES.includes('energy'));assert(!E.RES.includes('stone'));
 claim(s,'2401');claim(base,'2401');const a=q(s,'2401'),b=q(base,'2401');assert.equal(a.production.gold,b.production.gold);assert.deepEqual(a.rebuild.cost,{gold:120,wood:45,metal:32});assert.deepEqual(b.rebuild.cost,{gold:120,wood:50,metal:35});assert.equal(q(s,'2401').energy.bonusPct,0);assert.equal(E.recruitQuote(s,'2410').durationMs,E.recruitQuote(base,'2410').durationMs);
 const t=E.transferQuote(s,'2410','2401',1),t0=E.transferQuote(base,'2410','2401',1);assert.equal(t.roadPct,20);assert.equal(t.durationMs,28*M);assert.equal(t0.durationMs,35*M);const supply=E.supplyQuote(s,'2410','2401','metal',100);assert.equal(supply.roadPct,20);assert.equal(supply.durationMs,24*M);assert(!E.supplyQuote(s,'2410','2401','stone',100).ok);
 assert.equal(q(base).bonuses.taxGold,0);assert.equal(q(base).bonuses.rebuildPct,0);
});
