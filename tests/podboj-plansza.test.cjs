const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const P=require('../podboj-pionki.js');
const S=require('../podboj-sklep.js');
const C=require('../podboj-sceny.js');
const W=require('../wardrobe.js');
const M=require('../podboj-plansza.js');
const flush=()=>new Promise(r=>setImmediate(r));
test('Mapa: priorytet stolicy i wyboru, jeden pionek właściciela na widoku kraju, bez nakładania',()=>{
 const list=[{k:'2410',owner:'a',score:5,x:100,y:100},{k:'2411',owner:'a',score:8,x:180,y:100},
 {k:'2412',owner:'b',score:5,x:102,y:100},{k:'2413',owner:'c',score:7,x:300,y:100},{k:'2414',owner:'c',score:5,x:200,y:90},
 {k:'2415',owner:null,score:0,x:350,y:100},{k:'2416',owner:'d',score:7,x:600,y:100}];
 const capitals=new Map([['2410','a']]);
 const far=M.select(list,{view:[0,0,500,500],scaleX:1,scaleY:1,me:'a',capitals});
 assert.deepEqual(far.map(a=>a.k),['2410','2413']);
 const near=M.select(list,{view:[0,0,270,270],scaleX:2,scaleY:2,selected:'2412',me:'a',skip:'2414',capitals});
 assert.deepEqual(near.map(a=>a.k),['2412','2411']);
 assert.equal(near[0].detail,true);
 assert.equal(near[1].size,21);
});
test('Mapa: strój jak w prawdziwych scenach, kolory zamków tylko na istniejących twierdzach',()=>{
 const old={scenes:global.PodbojSceny,shop:global.PodbojSklep,wardrobe:global.Wardrobe};
 global.PodbojSceny=C;global.PodbojSklep=S;global.Wardrobe=W;
 try{
  const actor={skin:'pr',color:'#123456',outfit:{hair:'curly',glasses:'round'},cosmetics:{hat:'marshal',uniform:'uniform_green',medal:'order_sun',flag:'banner_gold',fortress:'castle_red'}};
  const marker={k:'2410',owner:'me',x:200,y:100,size:20,detail:true,capital:true,score:8};
  const html=M.marker(marker,actor);
  assert.match(html,/ball-pr/);assert.match(html,/#3b5560/);assert.match(html,/#687549/);assert.match(html,/#efc55c/);
  assert.match(html,/flag-pr/);assert.match(html,/#b9654d/);
  assert.doesNotMatch(M.marker({...marker,score:7},actor),/pd-map-castle/);
  assert.doesNotMatch(M.marker({...marker,detail:false},actor),/pd-map-castle|pd-map-standard/);
  assert.doesNotMatch(M.marker({...marker,k:'" onload="x'},actor),/onload/);
  assert.match(M.portrait(actor),/ball-pr/);
  assert.match(P.mapScene({skin:'pr',enemy:'fr',barwa:'#123456',ownCosmetics:{uniform:'uniform_blue'},enemyCosmetics:{hat:'marshal'}},{x:0,y:0},{x:1,y:0},.2,C.actor),/#354d6b/);
  assert.match(P.mapScene({skin:'pr',enemy:'fr',barwa:'#123456',ownCosmetics:{uniform:'uniform_blue'},enemyCosmetics:{hat:'marshal'}},{x:0,y:0},{x:1,y:0},.2,C.actor),/#3b5560/);
 }finally{global.PodbojSceny=old.scenes;global.PodbojSklep=old.shop;global.Wardrobe=old.wardrobe;}
});
test('Odczyt wyposażenia: tylko widoczni gracze, deduplikacja, limit żądań, zmiana konta i czas ważności',async()=>{
 const active=new Map(),calls=[];let time=0;
 const cache=M.createCache(id=>{calls.push(id);return new Promise(r=>active.set(id,r));},()=>{}, {ttl:100,max:2,now:()=>time});
 cache.update(['a']);await flush();assert.deepEqual(calls,[]);
 cache.setScope('me');cache.update(['a','a','me','b','c']);await flush();assert.deepEqual(calls,['a','b']);
 cache.update(['a','d']);active.get('a')({hat:'marshal'});await flush();
 assert.deepEqual(calls,['a','b','d']);assert.deepEqual(cache.get('a'),{hat:'marshal'});
 cache.setScope('me2');cache.update(['a']);assert.equal(cache.get('a'),undefined);
 active.get('b')({});active.get('d')({});await flush();assert.deepEqual(calls,['a','b','d','a']);
 active.get('a')({new:true});await flush();assert.deepEqual(cache.get('a'),{new:true});
 time=101;assert.equal(cache.get('a'),undefined);cache.update(['a']);await flush();assert.equal(calls.at(-1),'a');active.get('a')({});await flush();
});
test('Warstwa stroju i przycisk dostępne w rzeczywistej grze, wersjonowane razem z SW',()=>{
 const html=fs.readFileSync('podboj.html','utf8'),js=fs.readFileSync('podboj.js','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(html,/id="pd-pionki-mapa"[^>]+aria-pressed="true"/);
 assert.ok(html.indexOf('podboj-plansza.js?v=1')<html.indexOf('podboj.js?v=15'));
 assert.match(sw,/podboj-plansza\.js\?v=1/);
 assert.match(js,/GARDEROBA_MAPY\.update\(\[selectedOwner,\.\.\.visible\.map\(a=>a.owner\)\]\)/);
 assert.match(js,/SKLEP\?\.own\(id\)/);
 assert.match(js,/outfit:SCENY\.own\(\)/);
 assert.match(js,/zoomScale=\(56\/100\)\/Math\.abs\(ct\.a\)/);
});
