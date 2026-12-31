const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const L=require('../gospodarka/building-layout.js');
test('slot geometry: every true PRG county and gmina gets nine unique interior dry-land anchors, no random positions',()=>{
 const keys=['ratusz','tartak','farma','kamieniolom','warsztat','elektrownia','magazyn','koszary','targ'];
 let countyCount=0,gminaCount=0;const folder=path.join(__dirname,'../gospodarka/geography-coverage');
 for(const file of fs.readdirSync(folder).filter(x=>x.endsWith('.json'))){const data=JSON.parse(fs.readFileSync(path.join(folder,file)));
  for(const [kind,units] of [['county',data.counties],['gmina',data.gminas]])for(const [id,rec] of Object.entries(units)){assert.ok(Array.isArray(rec.landPoints)&&rec.landPoints.length>=9,id);const layout=L.layout(rec.path,keys,{...(rec.points||{}),...(rec.originalPoints||{})},870,725,rec.landPoints),rings=L.rings(rec.path),positions=Object.values(layout.slots),land=new Set(rec.landPoints.map(p=>p.join(',')));assert.equal(positions.length,9,id);assert.equal(new Set(positions.map(x=>x.join(','))).size,9,id);assert.ok(positions.every(p=>L.contains(rings,...p)),id);assert.ok(positions.every(p=>land.has(p.join(','))),id);if(kind==='county')countyCount++;else gminaCount++;}
 }
 assert.equal(countyCount,380);assert.equal(gminaCount,2479);
});
test('existing valid Pszczyna anchors preserved; output stable, holes not selected, port substitutes market',()=>{
 const data=require('../gospodarka/geography-coverage/24.json'),m=require('../gospodarka/maps.json').counties['2410'],keys=['ratusz','tartak','farma','kamieniolom','warsztat','elektrownia','magazyn','koszary','targ'],rec=data.counties['2410'],a=L.layout(rec.path,keys,m.points),b=L.layout(rec.path,keys,m.points);assert.deepEqual(a,b);for(const [k,p] of Object.entries(m.points)){if(L.contains(L.rings(rec.path),...p))assert.deepEqual(a.slots[k],p);}
 const hole='M0,0L870,0L870,725L0,725ZM200,200L600,200L600,500L200,500Z';assert.equal(L.contains(L.rings(hole),400,300),false);const allowed=[[50,50],[100,50],[150,50],[700,50],[780,100],[700,600],[780,650],[100,650],[150,600],[50,550]];const c=L.layout(hole,[...keys.slice(0,-1),'port'],{ratusz:[400,300]},870,725,allowed);assert.ok(c.slots.port);assert.equal(c.slots.targ,undefined);assert.ok(Object.values(c.slots).every(p=>L.contains(L.rings(hole),...p)));assert.ok(Object.values(c.slots).every(p=>allowed.some(q=>q.join(',')===p.join(','))));assert.equal(Object.keys(L.layout(hole,keys,{},870,725,[]).slots).length,0);
});

test('all 15 confirmed original detailed-map anchors remain exact and on land',()=>{const d=require('../gospodarka/geography-coverage/24.json'),m=require('../gospodarka/maps.json').counties,keys=['ratusz','tartak','farma','kamieniolom','warsztat','elektrownia','magazyn','koszary','targ'];let total=0;for(const id of Object.keys(m)){const r=d.counties[id],a=L.layout(r.path,keys,{...r.points,...r.originalPoints},870,725,r.landPoints);for(const [k,p] of Object.entries(r.originalPoints||{})){assert.deepEqual(a.slots[k],p,id+' '+k);total++;}}assert.equal(total,15);});
