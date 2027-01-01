const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const E=require('../gospodarka/econ-engine.js'),L=require('../gospodarka/logistics-ui.js'),A=require('../gospodarka/army-visual.js');
const T=Date.UTC(2026,11,31),base={wood:3,food:4,stone:2,metal:3,energy:3,rareTier:0,recruitment:{tier:3,population:100000}};
function state(){const s=E.newGame({counties:Object.fromEntries(['2410','2477','2414','2402'].map(id=>[id,{...base,name:id}])),adjacency:{2410:['2477'],2477:['2414'],2414:['2402']},start:'2410',now:T,opponents:{},botEnabled:false});assert(E.quizClaim(s,'2477',8,T).ok);assert(E.quizClaim(s,'2414',8,T).ok);return s;}
test('visual destinations only through owned counties, no mutation or fake road',()=>{
 const s=state(),before=JSON.stringify(s);assert.deepEqual(L.destinations(E,s,'2410').sort(),['2414','2477']);
 assert.deepEqual(L.quote(E,s,'army','2410','2414','gold',2).route,['2410','2477','2414']);
 assert.equal(L.quote(E,s,'army','2410','2402','gold',1).ok,false);assert.equal(JSON.stringify(s),before);
 s.counties['2477'].owner='bot';assert.deepEqual(L.destinations(E,s,'2410'),[]);
});
test('limits match the real engine including reserved troops, destination capacity and shipping gold fee',()=>{
 const s=state();const m=L.maxAmount(E,s,'army','2410','2414','gold');assert.equal(m,5);
 assert(E.transfer(s,'2410','2414',3,T).ok);assert.equal(L.maxAmount(E,s,'army','2410','2414','gold'),2);
 for(const k of E.RES){const max=L.maxAmount(E,s,'supply','2410','2414',k);assert(max>0);assert(E.supplyQuote(s,'2410','2414',k,max).ok);if(max<3000)assert(!E.supplyQuote(s,'2410','2414',k,max+1).ok);}
 const gold=s.counties['2410'].stock.gold,amount=L.maxAmount(E,s,'supply','2410','2414','gold');const q=E.supplyQuote(s,'2410','2414','gold',amount);assert(q.ok);assert(amount+q.cost.gold<=gold);
 const r=E.supply(s,'2410','2414','gold',amount,T);assert(r.ok);assert.equal(s.counties['2410'].stock.gold,gold-amount-q.cost.gold);
 assert.deepEqual(A.route(r.job,{2410:{center:[0,0]},2477:{center:[1,1]},2414:{center:[2,2]}}),[[0,0],[1,1],[2,2]]);
 assert.match(L.cargoArt('gold',amount),/waluty\.svg/);assert.match(L.cargoArt('wood',22),/wood\.webp/);assert.doesNotMatch(L.cargoArt('energy',1),/energy\.webp/);
});
test('menu controls wired to the same engine, not another save or simulated route',()=>{
 const app=fs.readFileSync('gospodarka/app.js','utf8'),html=fs.readFileSync('gospodarka.html','utf8'),ui=fs.readFileSync('gospodarka/logistics-ui.js','utf8');
 for(const label of ['Pokaż miasto','Pokaż armię','Przerzuć wojsko','Przerzuć surowce'])assert(ui.includes(label));
 for(const id of ['county-context','logistics-panel','gLogistics','gCargo'])assert(html.includes('id="'+id+'"'));
 assert.match(app,/logistics\?\.mapClick\(id\)/);assert.match(app,/mutate\(E\.transfer,from,to,amount\)/);assert.match(app,/mutate\(E\.supply,from,to,resource,amount\)/);
 assert.match(ui,/state\(\)\.counties\[plan\.from\]\?\.owner/);assert.match(ui,/A\.position\(A\.route\(j,shapes\),A\.progress\(j,s\.now\)\)/);
 assert.doesNotMatch(ui,/localStorage|fetch\(|WebSocket|Math\.random/);
});
