'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const A=require('../gospodarka/army-visual.js'),E=require('../gospodarka/econ-engine.js'),F=require('../gospodarka/battle-feedback.js');
const T=Date.UTC(2026,11,31),H=E.HOUR;
const s0=()=>E.newGame({counties:{'2410':{name:'Start',wood:3,food:3,metal:3,energy:3},'2411':{name:'Cel',wood:3,food:3,metal:3,energy:3},'2412':{name:'Rywal'}},adjacency:{'2410':['2411','2412'],'2411':['2412']},start:'2410',now:T,botEnabled:false,opponents:{'2412':{defense:8}}});
test('garnizon nie liczy rezerwacji i nie udaje że obrona bota to armia',()=>{
 const s=s0();assert.equal(A.garrison(s,'2410'),5);assert.equal(A.garrison(s,'2412'),0);assert.equal(A.garrison(s,'2411'),0);
 const old=F.snapshot(s);const r=E.recruit(s,'2410',1,T);assert(r.ok);assert.equal(r.job.startedAt,T);assert.equal(A.garrison(s,'2410'),5);assert.equal(A.recruits(s,'2410').length,1);assert.equal(F.changes(s,old,r)[0].kind,'recruit-start');
 const before=F.snapshot(s);E.tick(s,r.job.readyAt);assert.equal(A.garrison(s,'2410'),6);assert.equal(A.recruits(s,'2410').length,0);assert.deepEqual(F.changes(s,before).map(x=>x.kind),['recruit-ready']);
});
test('faktyczna liczba kulek, dokładny przebieg zleceń i jawny brak starego czasu startu',()=>{
 const shapes={'2410':{center:[0,0]},'2411':{center:[10,0]},'2412':{center:[10,20]}},s=s0();
 const a=E.attack(s,'2410','2411',5,T);assert(a.ok);assert.equal(A.garrison(s,'2410'),0);
 const m=A.marches(s,shapes);assert.equal(m.length,1);assert.equal(m[0].job.strength,5);assert.equal(A.progress(a.job,(T+a.job.readyAt)/2),.5);assert.deepEqual(A.position(m[0].points,.5),[5,0]);
 const old={...a.job};delete old.startedAt;assert.equal(A.progress(old,T),null);assert.deepEqual(A.position(m[0].points,null),[0,0]);
 const multi={...a.job,route:[{id:'2410'},{id:'2411'},{id:'2412'}]};assert.deepEqual(A.position(A.route(multi,shapes),.75),[10,10]);assert.deepEqual(A.route({...multi,route:[{id:'2410'},{id:'9999'}]},shapes),[]);
 E.tick(s,a.job.readyAt);assert.equal(A.marches(s,shapes).length,0);assert.equal(A.garrison(s,'2411'),3);
 for(let n=0;n<=8;n++){assert.equal((A.formation({skin:'pl'},n).match(/data-unit="/g)||[]).length,n);assert.equal((A.scene({skin:'pl'},n,'march').match(/data-unit="/g)||[]).length,n);}
 assert.equal(A.unitCount(-1),0);assert.equal(A.unitCount(1.5),0);assert.equal(A.unitCount(9),0);
});
test('transfer ma dokładny czas startu i scenę tylko po autorytatywnym zdarzeniu',()=>{
 const s=s0();const target=s.counties['2411'];target.owner='player';target.burnt=false;target.buildings.ratusz=1;target.buildings.koszary=1;target.army=0;const b=F.snapshot(s);
 const t=E.transfer(s,'2410','2411',2,T);assert(t.ok);assert.equal(t.job.startedAt,T);assert.equal(A.garrison(s,'2410'),3);assert.equal(A.garrison(s,'2411'),0);assert.equal(F.changes(s,b,t)[0].kind,'march');
 const before=F.snapshot(s);E.tick(s,t.job.readyAt);assert.equal(A.garrison(s,'2411'),2);assert.equal(F.changes(s,before)[0].kind,'arrival');
});
test('świta bez tabliczki pozostaje przy dowódcy, szkolenie osobno od gotowych',()=>{
 for(let n=0;n<=8;n++){
  const slots=A.escortSlots(n,42);assert.equal(slots.length,n);
  assert.equal(new Set(slots.map(x=>x.join(','))).size,n);
  assert(slots.every(([x,y])=>Math.abs(x)<=34&&Math.abs(y)<=15));
  const html=A.escort({skin:'pl'},n,42,n<8);
  assert.equal((html.match(/data-unit="/g)||[]).length,n);
  assert.equal((html.match(/data-training="1"/g)||[]).length,n<8?1:0);
  assert.doesNotMatch(html,/<rect x="-20"|ks-label/);
  const march=A.procession({skin:'pl'},n);
  assert.equal((march.match(/data-unit="/g)||[]).length,n);
  assert.equal((march.match(/class="ks-commander"/g)||[]).length,1);
 }
});
