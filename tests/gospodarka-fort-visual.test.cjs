'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('stale twierdze mają ilustrację bez wyniku; zamiast niej zwykły powiat ma poziom obrony 1–7',()=>{
 const app=read('gospodarka/app.js'),html=read('gospodarka.html'),css=read('gospodarka/style.css');
 const art=app.slice(app.indexOf('function fortressArt'),app.indexOf('const fortressIcon='));
 assert.match(app,/const isFortress=c=>!!c\?\.owner&&c\.defense===8/);
 assert.match(app,/fort-mark integrated/);
 assert.match(app,/!fort&&Number\.isInteger\(level\)&&level>=1&&level<=7/);
 assert.match(app,/defense-mark.*data-level=/);
 assert.match(art,/<path.*fill=/s);
 assert.doesNotMatch(art,/<text|8\/8/);
 assert.doesNotMatch(app,/(?:TWIERDZA|Twierdza) 8\/8/);
 assert.doesNotMatch(html,/Twierdza 8\/8/);
 assert.match(html,/id="gFort"[\s\S]*id="gPionki"[\s\S]*id="gArmy"/);
 assert.match(html,/Poziom obrony/);
 assert.match(css,/#mapa \.fort-art/);
 assert.match(app,/Quiz '\+req\+'\/8/);
});

test('utrzymano poziomy i wymóg maksymalnego wyniku w silniku; jedynie scena nie opisuje twierdzy ułamkiem',()=>{
 const E=require('../gospodarka/econ-engine.js'),F=require('../gospodarka/battle-feedback.js');
 const t=Date.UTC(2026,11,31),s=E.newGame({counties:{'2410':{name:'Start',wood:3,food:3,metal:3,energy:3},'2411':{name:'Cel',wood:3,food:3,metal:3,energy:3}},adjacency:{'2410':['2411']},start:'2410',now:t,botEnabled:false,opponents:{'2411':{defense:8}}});
 const target=s.counties['2411'];assert.equal(target.defense,8);assert.equal(E.campaignSteps(target),3);
 assert.equal(E.quizQuote(s,target.id).required,8);
 const c=s.counties['2410'];for(const k of E.RES)c.stock[k]=2000;
 for(let level=6;level<=8;level++){const before=F.snapshot(s),r=E.fortify(s,c.id,t);assert(r.ok,r.error);assert.equal(c.defense,level);if(level===8)assert.equal(F.changes(s,before,r).find(x=>x.kind==='fortress').caption,'Twierdza gotowa!');}
});
