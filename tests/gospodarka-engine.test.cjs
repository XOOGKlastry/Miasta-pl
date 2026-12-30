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
