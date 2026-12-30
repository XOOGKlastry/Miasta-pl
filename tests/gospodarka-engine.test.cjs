const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../gospodarka/econ-engine.js');
const H=E.HOUR,M=E.MIN,DAY=E.DAY,T=Math.floor(1700000000000/DAY)*DAY+4*H;
const basic={wood:3,food:4,stone:2,metal:3,energy:3,rareTier:0};
const ids=['2410','2401','2402','2403','2404','2405','2406'];
const adjacency={'2410':['2401','2402','2403','2404','2405','2410','1999'],'2401':['2406'],'2406':[]};
const countyInput=Object.fromEntries(ids.map(id=>[id,{...basic,name:'Powiat '+id}]));
const setup=(cfg={})=>E.newGame({counties:countyInput,adjacency,start:'2410',now:T,opponents:{},botEnabled:false,...cfg});
const fill=s=>{const cap=E.summary(s).capacity;for(const k of E.RES)s.stock[k]=cap[k];return s;};
const nextJob=(s,type)=>s.queue.find(q=>q.type===type);
const finish=(s,type)=>{const j=nextJob(s,type);assert.ok(j,'expected job '+type);E.tick(s,j.readyAt);return j;};
function hire8(s){fill(s);const n=8-s.army;if(n){assert.equal(E.recruit(s,'2410',n,s.now).ok,true);}assert.equal(s.army,8);}
function forceAttack(s,to,strength=8){hire8(s);fill(s);const r=E.attack(s,'2410',to,strength,s.now);assert.equal(r.ok,true,r.error);finish(s,'attack');return r;}
test('deterministyczny start i symetryczna adjacency – bez wymyślonych TERYT',()=>{
 const a=setup(),b=setup();assert.deepEqual(a,b);assert.equal(a.army,5);assert.equal(a.counties['2410'].owner,'player');assert.equal(a.counties['2410'].defense,5);assert.equal(a.counties['2401'].owner,null);assert.ok(a.adjacency['2401'].includes('2410'));assert.ok(a.adjacency['2406'].includes('2401'));assert.ok(!a.adjacency['2410'].includes('2410'));assert.ok(!a.adjacency['2410'].includes('1999'));
 assert.throws(()=>E.newGame({counties:{bad:{}},now:T}));
});
test('godzinowa produkcja bez duplikacji, bez czasu wstecz, po JSON',()=>{
 let s=setup();const b=E.summary(s);assert.deepEqual(b.production,{gold:5,wood:9,food:12,stone:0,metal:0});E.tick(s,T+H-1);assert.deepEqual(s.stock,b.stock);
 E.tick(s,T+H);const a={...s.stock};assert.equal(a.wood,b.stock.wood+9);assert.equal(a.gold,b.stock.gold+5);E.tick(s,T+H);E.tick(s,T+1);assert.deepEqual(s.stock,a);
 s=JSON.parse(JSON.stringify(s));E.tick(s,T+2*H);assert.equal(s.stock.wood,a.wood+9);
});
test('magazyn ogranicza saldo nawet po bardzo długiej przerwie',()=>{
 const s=setup();E.tick(s,T+3650*DAY);const {capacity}=E.summary(s);assert.equal(s.stock.wood,capacity.wood);assert.equal(s.stock.food,capacity.food);assert.equal(s.stock.gold,capacity.gold);assert.equal(s.queue.length,0);
});
test('budowa pobiera koszt raz, jest natychmiastowa i zachowuje wymagania',()=>{
 const s=setup(),q=E.buildQuote(s,'2410','kamieniolom');assert(q.ok);assert.equal(q.durationMs,0);assert(!E.buildQuote(s,'2401','kamieniolom').ok);assert(!E.buildQuote(s,'2410','niewiadomy').ok);
 const before={...s.stock};const r=E.build(s,'2410','kamieniolom',T);assert(r.ok);assert.equal(s.counties['2410'].buildings.kamieniolom,1);for(const [k,v] of Object.entries(q.cost))assert.equal(s.stock[k],before[k]-v);assert.equal(s.queue.length,0);assert.equal(E.summary(s).production.stone,6);
 assert(!E.buildQuote(s,'2410','kamieniolom').ok);assert(!E.buildQuote(s,'2410','warsztat').ok);assert.equal(E.summary(s).activePlants,3);
 fill(s);assert(E.build(s,'2410','ratusz',s.now).ok);assert.equal(s.counties['2410'].buildings.ratusz,2);assert.equal(E.summary(s).maxPlants,4);assert.equal(E.summary(s).energy.capacity,7);assert(E.buildQuote(s,'2410','warsztat').ok);
 E.tick(s,T);assert.equal(s.counties['2410'].buildings.ratusz,2);
});
test('brak danych i zero nie generują fikcyjnego surowca',()=>{
 const s=setup({counties:{...countyInput,'2410':{...basic,stone:null,wood:0,food:4}}});
 assert.equal(s.counties['2410'].potential.stone,null);assert.equal(s.counties['2410'].buildings.tartak,0);assert(!E.buildQuote(s,'2410','kamieniolom').ok);assert(!E.buildQuote(s,'2410','tartak').ok);assert.equal(E.summary(s).production.wood,0);
});
test('rekrutacja nie przekracza 8, również z oddziałem w podróży',()=>{
 const s=setup();assert(!E.recruitQuote(s,'2410',4).ok);assert(E.recruit(s,'2410',3,T).ok);assert.equal(s.army,8);
 assert(E.attack(s,'2410','2401',5,s.now).ok);assert.equal(s.army,3);assert(!E.recruitQuote(s,'2410',1).ok);finish(s,'attack');assert(s.army<8);assert(s.army>=0);
});
test('sąsiedni neutralny powiat: atak kosztuje zasoby, trwa i daje stan własności',()=>{
 const s=setup();assert(!E.attackQuote(s,'2410','2406',5).ok);assert(!E.attackQuote(s,'2410','2401',4).ok);
 const q=E.attackQuote(s,'2410','2401',5),r=E.attack(s,'2410','2401',5,T);assert(q.ok&&r.ok);assert.equal(s.attacksUsed,1);assert.equal(s.counties['2401'].owner,null);E.tick(s,r.job.readyAt-1);assert.equal(s.counties['2401'].owner,null);E.tick(s,r.job.readyAt);
 assert.equal(s.counties['2401'].owner,'player');assert.equal(s.counties['2401'].defense,5);assert.equal(s.counties['2401'].buildings.ratusz,1);assert.equal(E.summary(s).owned,2);assert(E.attackQuote(s,'2401','2406',5).error.includes('jednostek'));assert(s.army<5);
});
test('zwykły wróg wymaga przewagi nad obroną, a nie powtórzenia wyniku',()=>{
 const s=setup({opponents:{'2402':{defense:6}}});hire8(s);fill(s);
 assert(!E.attackQuote(s,'2410','2402',6).ok);assert(E.attackQuote(s,'2410','2402',7).ok);assert(E.attack(s,'2410','2402',7,s.now).ok);finish(s,'attack');assert.equal(s.counties['2402'].owner,'player');assert.equal(s.counties['2402'].defense,7);
});
test('rzadkie surowce: rosnący koszt, siła i czas; nie wystarcza podstawowe 5',()=>{
 const cs={...countyInput,'2402':{...basic,rareTier:1},'2403':{...basic,rareTier:3}};
 const s=setup({counties:cs});hire8(s);fill(s);
 const q0=E.attackQuote(s,'2410','2401',8),q1=E.attackQuote(s,'2410','2402',8),q3=E.attackQuote(s,'2410','2403',8);
 assert(q0.ok&&q1.ok&&q3.ok);assert.equal(q0.required,5);assert.equal(q1.required,6);assert.equal(q3.required,8);assert(q0.durationMs<q1.durationMs&&q1.durationMs<q3.durationMs);assert(q0.cost.gold<q1.cost.gold&&q1.cost.gold<q3.cost.gold);assert(!E.attackQuote(s,'2410','2403',7).ok);
});
test('twierdza 8/8 wymaga 3 drogich, skutecznych etapów; straty i ataki',()=>{
 const s=setup({opponents:{'2402':{defense:8}}});hire8(s);fill(s);const q=E.attackQuote(s,'2410','2402',8);assert(q.ok);assert(q.fortress);assert.equal(q.steps,3);assert.equal(q.required,8);assert(q.durationMs>2*E.attackQuote(s,'2410','2401',8).durationMs);
 for(let i=1;i<=3;i++){forceAttack(s,'2402');assert.equal(s.army,4);if(i<3){assert.equal(s.counties['2402'].owner,'bot');assert.equal(s.sieges['2402'].completed,i);}else{assert.equal(s.counties['2402'].owner,'player');assert.equal(s.counties['2402'].defense,8);assert(!s.sieges['2402']);}}
 assert.equal(s.attacksUsed,3);
});
test('stolica nie może zostać przejęta pojedynczym zwycięstwem gospodarczym',()=>{
 const s=setup({opponents:{'2403':{defense:6,capital:true}}});
 for(let i=1;i<=3;i++){forceAttack(s,'2403');if(i<3){assert.equal(s.counties['2403'].owner,'bot');assert.equal(s.sieges['2403'].completed,i);}else assert.equal(s.counties['2403'].owner,'player');}
 assert.equal(s.counties['2403'].capital,false);
});
test('tarcze/ochrona blokują atak i ponowną ocenę przed rozstrzygnięciem',()=>{
 const s=setup({opponents:{'2402':{defense:4,shieldUntil:T+H},'2403':{defense:4,protectedUntil:T+H}}});
 assert(!E.attackQuote(s,'2410','2402',5).ok);assert(!E.attackQuote(s,'2410','2403',5).ok);assert(!E.quizClaim(s,'2403',8,T).ok);
 E.tick(s,T+H);fill(s);assert(E.attack(s,'2410','2402',5,s.now).ok);const j=nextJob(s,'attack');s.counties['2402'].shieldUntil=j.readyAt+H;finish(s,'attack');
 assert.equal(s.counties['2402'].owner,'bot');assert.equal(s.army,4);
});
test('zmiana właściciela celu/utraty powiatu źródłowego nie tworzy duplikatów',()=>{
 for(const mode of ['owner','source']){const s=setup();assert(E.attack(s,'2410','2401',5,T).ok);if(mode==='owner')s.counties['2401'].owner='bot';else s.counties['2410'].owner='bot';finish(s,'attack');assert.notEqual(s.counties['2401'].owner,'player');assert.equal(s.army,4);assert.equal(s.queue.filter(x=>x.type==='attack').length,0);}
});
test('starszy zapis: opłacona budowa/rekrutacja kończy się teraz bez podwójnego pobrania',()=>{
 const s=setup(),bq=E.buildQuote(s,'2410','kamieniolom'),rq=E.recruitQuote(s,'2410',3);for(const q of [bq,rq])for(const [k,v] of Object.entries(q.cost))s.stock[k]-=v;
 s.queue.push({id:1,type:'build',countyId:'2410',building:'kamieniolom',level:1,readyAt:T+H,cost:bq.cost},{id:2,type:'recruit',countyId:'2410',strength:3,readyAt:T+H,cost:rq.cost});
 const before={...s.stock};E.tick(s,T);assert.equal(s.counties['2410'].buildings.kamieniolom,1);assert.equal(s.army,8);assert.equal(s.queue.length,0);assert.deepEqual(s.stock,before);E.tick(s,T);assert.deepEqual(s.stock,before);
});
test('starszy zapis: utrata powiatu podczas budowy anuluje płatny wpis',()=>{
 const s=setup();s.queue.push({id:1,type:'build',countyId:'2410',building:'kamieniolom',level:1,readyAt:T+H,cost:{}});s.counties['2410'].owner='bot';E.tick(s,T);assert.equal(s.counties['2410'].buildings.kamieniolom,0);assert.equal(s.events[0].type,'cancel');
});
test('lokalny bot powiadamia i można skutecznie obronić powiat',()=>{
 const s=setup({botEnabled:true,opponents:{'2406':{defense:7}}});assert(E.attack(s,'2410','2401',5,T).ok);finish(s,'attack');assert(nextJob(s,'botAttack'));assert.equal(s.events[0].type,'warning');
 fill(s);assert(E.fortify(s,'2401',s.now).ok);finish(s,'botAttack');assert.equal(s.counties['2401'].owner,'player');
 const t=setup({botEnabled:true,opponents:{'2406':{defense:7}}});assert(E.attack(t,'2410','2401',5,T).ok);finish(t,'attack');finish(t,'botAttack');assert.equal(t.counties['2401'].owner,'bot');assert.equal(t.counties['2410'].owner,'player');assert.equal(t.counties['2401'].buildings.tartak,0);
});
test('własna tarcza nie znika przed dobą i obowiązuje cooldown',()=>{
 const s=setup();assert(E.shield(s,'2410',T).ok);assert(!E.shield(s,'2410',T).ok);E.tick(s,T+DAY);fill(s);assert(!E.shield(s,'2410',s.now).ok);E.tick(s,T+3*DAY);fill(s);assert(E.shield(s,'2410',s.now).ok);
});
test('limit ataków, reset doby UTC; minigry nie zmieniają limitów',()=>{
 const s=setup();s.attacksUsed=10;assert(!E.attackQuote(s,'2410','2401',5).ok);assert(!E.quizClaim(s,'2401',8,T).ok);assert.equal(E.summary(s).attacksLeft,0);
 E.tick(s,(Math.floor(T/DAY)+1)*DAY);assert.equal(s.attacksUsed,0);assert.equal(E.summary(s).attacksLeft,10);
});
test('minigry – mała nagroda bez czasu budowy, limit i brak podwójnych premii',()=>{
 const s=setup();assert(E.build(s,'2410','magazyn',T).ok);const gold=s.stock.gold,wood=s.stock.wood;assert(E.quizReward(s,'2410',T).ok);assert.equal(s.stock.gold,gold);assert.equal(s.stock.wood,wood+8);assert.equal(s.queue.length,0);assert(!E.quizReward(s,'2410',T).ok);
 assert(E.quizReward(s,'2410',T+5*M).ok);assert(E.quizReward(s,'2410',T+10*M).ok);assert(!E.quizReward(s,'2410',T+15*M).ok);
});
test('targ nie pozwala handlować przed budową, wymiana 3:1 i brak duplikacji',()=>{
 const s=setup();assert(!E.trade(s,'wood','metal',30,T).ok);assert(E.build(s,'2410','targ',T).ok);const a={...s.stock};assert(E.trade(s,'wood','metal',30,s.now).ok);assert.equal(s.stock.wood,a.wood-30);assert.equal(s.stock.metal,a.metal+10);assert(!E.trade(s,'wood','wood',30,s.now).ok);assert(!E.trade(s,'wood','metal',Infinity,s.now).ok);
});
test('quiz demonstracyjny używa istniejącego progu 5 i nie znosi ochrony',()=>{
 const s=setup();assert(!E.quizClaim(s,'2401',4,T).ok);assert.equal(s.attacksUsed,1);assert(E.quizClaim(s,'2401',5,T).ok);assert.equal(s.counties['2401'].owner,'player');assert.equal(s.counties['2401'].defense,5);assert(E.quizClaim(s,'2401',8,T).ok);assert.equal(s.counties['2401'].defense,8);assert(!E.quizClaim(s,'2401',7,T).ok);assert(!E.quizClaim(s,'2402',NaN,T).ok);
});

test('unknown rareTier pozostaje null; wycena nie udaje potwierdzenia złoża',()=>{
 const s=setup({counties:{...countyInput,'2401':{...basic,rareTier:null}}});
 assert.equal(s.counties['2401'].potential.rareTier,null);const q=E.attackQuote(s,'2410','2401',5);assert(q.ok);assert.equal(q.rareTier,null);assert.equal(q.rareKnown,false);
});
test('zmiana obrony, właściciela albo ochrony resetuje etapy i odwołuje wysłany oddział',()=>{
 for(const mode of ['defense','owner','shield','capital']){
  const s=setup({opponents:{'2402':{defense:8}}});forceAttack(s,'2402');assert.equal(s.sieges['2402'].completed,1);
  hire8(s);fill(s);assert(E.attack(s,'2410','2402',8,s.now).ok);
  const c=s.counties['2402'];if(mode==='defense')c.defense=7;if(mode==='owner')c.owner=null;if(mode==='shield')c.shieldUntil=s.now+M;if(mode==='capital')c.capital=true;
  finish(s,'attack');assert.notEqual(c.owner,'player');assert.equal(s.sieges['2402'],undefined);
 }
});
test('odtworzenie zapisu po natychmiastowej budowie i w trakcie ataku nie podwaja produkcji ani zakończenia',()=>{
 let s=setup();assert(E.build(s,'2410','magazyn',T).ok);assert(E.attack(s,'2410','2401',5,T).ok);
 const saved=JSON.parse(JSON.stringify(s)), end=T+2*H;E.tick(s,end);E.tick(saved,end);assert.deepEqual(saved.stock,s.stock);assert.deepEqual(saved.events,s.events);assert.deepEqual(saved.queue,s.queue);assert.equal(saved.counties['2401'].owner,'player');const before=JSON.stringify(saved);E.tick(saved,end);assert.equal(JSON.stringify(saved),before);
});

test('natychmiastowa rekrutacja zużywa surowce raz i rabat rozbudowanych koszar',()=>{
 const s=setup(),q=E.recruitQuote(s,'2410',3);assert(q.ok);assert.equal(q.durationMs,0);const before={...s.stock};assert(E.recruit(s,'2410',3,T).ok);assert.equal(s.army,8);assert.equal(s.queue.length,0);for(const [k,v] of Object.entries(q.cost))assert.equal(s.stock[k],before[k]-v);assert(!E.recruit(s,'2410',1,T).ok);
 const b=setup();fill(b);assert(E.build(b,'2410','ratusz',T).ok);assert(E.build(b,'2410','koszary',T).ok);assert(E.recruitQuote(b,'2410',3).cost.gold<q.cost.gold);
});

test('balans: wyższa rekrutacja marginalna bez oszczędzania przez dzielenie zakupów',()=>{
 const s=setup(),one=E.recruitQuote(s,'2410',1),three=E.recruitQuote(s,'2410',3);assert.equal(one.cost.gold,91);assert.equal(three.cost.gold,305);
 const a={...s.stock};assert(E.recruit(s,'2410',3,T).ok);
 const bulk={...s.stock};const t=setup();for(let i=0;i<3;i++)assert(E.recruit(t,'2410',1,T).ok);
 assert.deepEqual(t.stock,bulk);assert.equal(bulk.gold,a.gold-305);
 assert.equal(three.durationMs,0);
 const b=setup();fill(b);assert(E.build(b,'2410','ratusz',T).ok);const barracks=E.buildQuote(b,'2410','koszary');assert.equal(barracks.cost.gold,340);assert.equal(barracks.durationMs,0);assert(E.build(b,'2410','koszary',T).ok);assert(E.recruitQuote(b,'2410',3).cost.gold<three.cost.gold);
});
test('wolny zwykły powiat: atak kosztuje 240 złota i jest osiągalny na uczciwym starcie',()=>{
 const s=setup(),q=E.attackQuote(s,'2410','2401',5);assert(q.ok);assert.deepEqual(q.cost,{gold:240,wood:53,food:75,stone:35,metal:28});assert.equal(q.durationMs,35*M);
 const before={...s.stock};assert(E.attack(s,'2410','2401',5,T).ok);assert.equal(s.stock.gold,before.gold-240);finish(s,'attack');assert.equal(s.counties['2401'].owner,'player');assert.equal(s.army,3);assert(E.recruit(s,'2410',2,s.now).ok);
});
test('rywalizacja o rzadkie OG: tier 2/3 droższe od 0/1 i od siebie, zwykłe złoże nic nie podbija',()=>{
 const cs={...countyInput,'2402':{...basic,rareTier:1},'2403':{...basic,rareTier:2},'2404':{...basic,rareTier:3},'2405':{...basic,rareTier:0,rare:[{type:'coal',economicEligible:false}]}};
 const s=setup({counties:cs});hire8(s);fill(s);
 const q=[1,2,3,4,5].map(i=>E.attackQuote(s,'2410','240'+i,8));
 assert(q.every(x=>x.ok));assert(q[0].cost.gold<q[1].cost.gold&&q[1].cost.gold<q[2].cost.gold&&q[2].cost.gold<q[3].cost.gold);
 assert.deepEqual(q[0].cost,q[4].cost);assert.equal(q[0].durationMs,q[4].durationMs);assert.equal(q[0].required,q[4].required);
});
test('twierdza i stolica: trzy etapy, każdy następny droższy, realne zapotrzebowanie na magazyn',()=>{
 for(const def of [{defense:8},{defense:6,capital:true}]){
  const s=setup({opponents:{'2402':def}}),costs=[];
  for(let i=1;i<=3;i++){hire8(s);fill(s);const q=E.attackQuote(s,'2410','2402',8);assert(q.ok,q.error);assert.equal(q.stage,i);assert.equal(q.steps,3);costs.push(q.cost.gold);assert(E.attack(s,'2410','2402',8,s.now).ok);finish(s,'attack');if(i<3)assert.equal(s.counties['2402'].owner,'bot');}
  assert.equal(s.counties['2402'].owner,'player');assert(costs[0]<costs[1]&&costs[1]<costs[2]);
 }
 const s=setup({counties:{...countyInput,'2402':{...basic,rareTier:3}},opponents:{'2402':{defense:8}}});
 for(let i=1;i<=2;i++){forceAttack(s,'2402');assert.equal(s.counties['2402'].owner,'bot');}
 hire8(s);fill(s);const expensive=E.attackQuote(s,'2410','2402',8);assert.equal(expensive.stage,3);assert(!expensive.ok);assert(expensive.cost.food>E.summary(s).capacity.food);
 fill(s);assert(E.build(s,'2410','magazyn',s.now).ok);fill(s);assert(E.attackQuote(s,'2410','2402',8).ok);assert(E.attack(s,'2410','2402',8,s.now).ok);finish(s,'attack');assert.equal(s.counties['2402'].owner,'player');
});
test('fortyfikacja wycena zgodna z pobraniem, każdy poziom droższy, tarcza nie zmieniona',()=>{
 const s=setup(),quotes=[];
 for(let i=6;i<=8;i++){fill(s);const q=E.fortifyQuote(s,'2410');const before={...s.stock};assert(q.ok);assert.equal(q.next,i);const r=E.fortify(s,'2410',T);assert(r.ok);assert.deepEqual(q.cost,r.cost);for(const [k,v] of Object.entries(q.cost))assert.equal(s.stock[k],before[k]-v);quotes.push(q.cost.gold);}
 assert(quotes[0]<quotes[1]&&quotes[1]<quotes[2]);assert.equal(s.counties['2410'].defense,8);assert(!E.fortifyQuote(s,'2410').ok);
 fill(s);assert.deepEqual(E.shield(s,'2410',T).cost,{gold:300});
});
test('migracja aktualnych OG zachowuje stan, legacy snapshot zapewnia brak dopłaty i nowych wymagań',()=>{
 let s=setup();assert(E.attack(s,'2410','2401',5,T).ok);const job=s.queue[0];delete job.pricing; // prawdziwy dawny kształt zapisu
 s=JSON.parse(JSON.stringify(s));const saved=structuredClone(s);
 const migrated={...countyInput,'2401':{...basic,rareTier:3,rare:[{type:'coal',economicEligible:true}]}};
 assert.throws(()=>E.refreshPotentials(s,{'2410':basic}));assert.deepEqual(s,saved);
 assert(E.refreshPotentials(s,migrated).ok);assert.equal(s.counties['2401'].potential.rareTier,3);assert.deepEqual(s.stock,saved.stock);assert.equal(s.army,saved.army);assert.equal(s.counties['2410'].owner,'player');assert.equal(s.now,saved.now);
 const q=s.queue[0];assert.equal(q.readyAt,saved.queue[0].readyAt);assert.deepEqual(q.cost,saved.queue[0].cost);assert.equal(q.pricing.required,5);assert.equal(q.pricing.rareTier,0);
 E.tick(s,q.readyAt);assert.equal(s.counties['2401'].owner,'player');assert.equal(s.army,3);assert.deepEqual(s.stock,saved.stock);assert.equal(s.attacksUsed,1);
});
test('odświeżenie geologii nie psuje trwającej kampanii ani odczytu nowej ceny',()=>{
 const initial={...countyInput,'2402':{...basic,rareTier:3}};
 const s=setup({counties:initial,opponents:{'2402':{defense:8}}});forceAttack(s,'2402');assert.equal(s.sieges['2402'].completed,1);
 const prevProgress=structuredClone(s.sieges),before={...s.stock};const newData={...countyInput,'2402':{...basic,rareTier:0,rare:[{type:'coal',economicEligible:false}]}};
 const result=E.refreshPotentials(s,newData);assert(result.ok);assert.deepEqual(s.sieges,prevProgress);assert.deepEqual(s.stock,before);assert.equal(s.counties['2402'].owner,'bot');assert.equal(E.attackQuote(s,'2410','2402',8).rareTier,0);
 hire8(s);fill(s);const q=E.attackQuote(s,'2410','2402',8);assert(q.ok);assert.equal(q.stage,2);assert.equal(q.steps,3);
});
test('Pszczyna – osiągalna ścieżka rozwoju do Tychów bez nadpisywania zasobów',()=>{
 // Realna adjacency oraz indeksy bazowe Pszczyny; tier2 to trudniejszy
 // przypadek demonstracyjny, także po przyszłej zmianie danych OG.
 const r=require('../gospodarka/resources.json');const topo=require('../topojson-client.min.js');
 const shapes=require('../powiaty-lekkie.json').objects.powiaty.geometries,nb=topo.neighbors(shapes);
 const adjacency=Object.fromEntries(shapes.map((g,i)=>[g.properties.k,nb[i].map(j=>shapes[j].properties.k)]));
 const s=E.newGame({counties:{...r.counties,'2477':{...r.counties['2477'],rareTier:2}},adjacency,start:'2410',now:T,botEnabled:false});
 assert.equal(s.counties['2477'].owner,null);assert.equal(s.stock.gold,850);assert.equal(s.stock.food,240);assert.equal(s.army,5);assert(!E.attackQuote(s,'2410','2477',5).ok);assert(E.recruit(s,'2410',2,T).ok);assert.equal(s.stock.gold,657);assert(!E.attackQuote(s,'2410','2477',7).ok);
 for(let h=0;h<6;h++)E.tick(s,s.now+H);
 const q=E.attackQuote(s,'2410','2477',7);assert(q.ok,q.error);assert.deepEqual(q.cost,{gold:585,wood:131,food:186,stone:88,metal:71});assert(E.attack(s,'2410','2477',7,s.now).ok);finish(s,'attack');assert.equal(s.counties['2477'].owner,'player');assert.equal(s.army,3);
});
test('Pszczyna/Tychy: aktualne dane obszarów górniczych pozwalają rozpocząć rozwój bez zastrzyku zasobów',()=>{
 const r=require('../gospodarka/resources.json'),topo=require('../topojson-client.min.js');
 const shapes=require('../powiaty-lekkie.json').objects.powiaty.geometries,nb=topo.neighbors(shapes);
 const adjacency=Object.fromEntries(shapes.map((g,i)=>[g.properties.k,nb[i].map(j=>shapes[j].properties.k)]));
 const s=E.newGame({counties:r.counties,adjacency,start:'2410',now:T,botEnabled:false});
 const target=s.counties['2477'],strength=E.needStrength(target);
 assert.equal(target.owner,null);assert([1,2].includes(target.potential.rareTier)); // 1 aktualne OG, 2 przed weryfikacją
 const recruit=E.recruit(s,'2410',strength-s.army,T);assert(recruit.ok);assert.equal(s.army,strength);
 let hours=0;while(!E.attackQuote(s,'2410','2477',strength).ok&&hours<6){E.tick(s,s.now+H);hours++;}
 const q=E.attackQuote(s,'2410','2477',strength);assert(q.ok,q.error);
 if(target.potential.rareTier===1){assert.equal(hours,0);assert.deepEqual(q.cost,{gold:365,wood:81,food:115,stone:54,metal:44});assert.equal(q.durationMs,59*M);}
 assert(E.attack(s,'2410','2477',strength,s.now).ok);finish(s,'attack');assert.equal(target.owner,'player');assert.equal(s.army,3);assert(s.stock.gold<425);
 if(target.potential.rareTier===1){
  assert.deepEqual(s.stock,{gold:394,wood:203,food:83,stone:126,metal:67});
  assert(E.build(s,'2410','warsztat',s.now).ok);assert(E.summary(s).production.metal>0);
  assert(E.build(s,'2410','ratusz',s.now).ok); // no direct resource mutation
  E.tick(s,s.now+10*H);assert(E.build(s,'2410','kamieniolom',s.now).ok);assert(E.summary(s).production.stone>0);
 }
});
test('premia OG tylko za jawne economicEligible; stolica nie mnoży bonusu i utracony powiat go nie daje',()=>{
 const cs={...countyInput,'2410':{...basic,rareTier:3,rare:[{type:'coal',economicEligible:true}]},'2401':{...basic,rareTier:1,rare:[{economicEligible:true}]},'2402':{...basic,rareTier:2,rare:[{economicEligible:true}]},'2403':{...basic,rareTier:3,rare:[{economicEligible:false}]},'2404':{...basic,rareTier:3,rare:[{type:'copper'}]},'2405':{...basic,rareTier:null,rare:[{economicEligible:true}]}};
 const s=setup({counties:cs});assert.equal(E.summary(s).rareGoldBonus,6);assert.equal(E.summary(s).production.gold,11);
 for(const id of ['2401','2402','2403','2404','2405'])s.counties[id].owner='player';
 s.counties['2410'].capital=true;assert.equal(E.summary(s).rareGoldBonus,10);assert.equal(E.summary(s).production.gold,45);
 E.tick(s,T+H);assert.equal(s.stock.gold,895);s.counties['2402'].owner='bot';assert.equal(E.summary(s).rareGoldBonus,7);
 E.tick(s,T+2*H);assert.equal(s.stock.gold,932);assert.equal(E.summary(s).production.gold,37);
});
test('migration legacy: stare złoża nie dają wstecz premii OG; nowe punkty produkcji dopiero po refresh',()=>{
 const legacy={...countyInput,'2410':{...basic,rareTier:3,rare:[{type:'coal'}]}};
 let s=setup({counties:legacy});s=JSON.parse(JSON.stringify(s));E.tick(s,T+2*H);assert.equal(E.summary(s).rareGoldBonus,0);assert.equal(s.stock.gold,860);
 const fresh={...legacy,'2410':{...basic,rareTier:3,rare:[{type:'coal',economicEligible:true}]}};
 E.refreshPotentials(s,fresh);assert.equal(s.stock.gold,860);assert.equal(E.summary(s).rareGoldBonus,6);assert.equal(E.summary(s).production.gold,11);
 E.tick(s,s.now+H);assert.equal(s.stock.gold,871);E.tick(s,s.now);assert.equal(s.stock.gold,871);
});
