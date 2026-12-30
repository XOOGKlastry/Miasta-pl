const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('Królestwa używają niezmienionego adaptera mapy oryginalnego Podboju oraz tych samych 380 powiatów',async()=>{
 const shared=read('wspolne.js'),adapter=read('gospodarka/mapa-wspolna.js');
 for(const [a,b] of [['let WOJ=null;','function wojOf'],['function projection(','/* ---- pasek czasu'],['function zoomSvg(','/* ---- poprawki z panelu'],['const WOJ_KOD=','/* ---- zakresy wielkości miast']]){
  assert.ok(shared.includes(a)&&shared.includes(b));const piece=shared.slice(shared.indexOf(a),shared.indexOf(b,shared.indexOf(a)));assert.ok(adapter.includes(piece),a+' powinien być zgodny z mapą główną');
 }
 const json=f=>JSON.parse(read(f));
 const ctx=vm.createContext({window:{},fetch:async f=>({json:async()=>json(f.split('?')[0])})});
 vm.runInContext(read('topojson-client.min.js'),ctx);vm.runInContext(adapter,ctx);
 const E=ctx.window.EconMap, pow=await E.loadPowiaty(),woj=await E.loadWoj(),r=json('gospodarka/resources.json');
 assert.equal(pow.length,380);assert.equal(woj.length,16);assert.equal(Object.keys(r.counties).length,380);
 const p=E.projection(pow.map(p=>p.f),500,4);
 assert.ok(pow.every(c=>r.counties[c.k]&&p.path(c.f.geometry,.7).startsWith('M')&&c.nb.every(k=>pow.some(q=>q.k===k&&q.nb.includes(c.k)))));
 assert.ok(pow.find(p=>p.k==='2410').nb.includes('2477'));
 assert.ok(read('podboj.js').includes('PROJ.path(p.f.geometry,0.7)'));assert.ok(read('gospodarka/app.js').includes('projection.path(p.f.geometry,.7)'));
});
test('tryb gospodarczy jest osiągalny z Podboju i nie ładuje kodu kont/rankingu; odczytuje wyłącznie statyczne zasoby',()=>{
 const entry=read('podboj.html'),html=read('gospodarka.html'),app=read('gospodarka/app.js'),adapter=read('gospodarka/mapa-wspolna.js'),engine=read('gospodarka/econ-engine.js');
 assert.match(entry,/href="gospodarka\.html"/);assert.match(html,/href="podboj\.html"/);
 const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(x=>x[1].split('?')[0]);
 assert.deepEqual(scripts,['topojson-client.min.js','wardrobe.js','podboj-pionki.js','podboj-sklep.js','podboj-sceny.js','podboj-plansza.js','gospodarka/mapa-wspolna.js','gospodarka/econ-icons.js','gospodarka/econ-engine.js','gospodarka/app.js']);
 assert.ok(scripts.every(x=>fs.existsSync(path.join(root,x))));
 assert.match(app,/saveKey='pa-krolestwa-sandbox-v1'/);
 assert.deepEqual([...app.matchAll(/localStorage\.setItem\(([^,]+),/g)].map(m=>m[1]),['saveKey']);
 assert.deepEqual([...app.matchAll(/fetch\('([^']+)'/g)].map(m=>m[1]),['gospodarka/resources.json','gospodarka/maps.json']);
 assert.deepEqual([...adapter.matchAll(/fetch\("([^"]+)"/g)].map(m=>m[1]),['woj-lekkie.json?v=1','powiaty-lekkie.json?v=1']);
 for(const src of [app,adapter,engine])assert.doesNotMatch(src,/\b(?:Online|Supabase|XMLHttpRequest|sendBeacon|WebSocket)\b|\/rest\/v1\/rpc/);
 assert.match(app,/pionki\.current\(\)/);assert.match(app,/scenes\.own\(\)/);assert.doesNotMatch(app,/PodbojSklep\.(?:mount|sync|look)|pionki\.save\(/);
});
test('gotowe sprite’y i lokalne ikony mają pliki i atrybucję; brak sieci',()=>{
 const html=read('gospodarka.html'),icons=read('gospodarka/econ-icons.js'),lic=read('gospodarka/econ-icons-LICENSE.md'),spriteLic=read('gospodarka/sprites/ATTRIBUTION.md');
 assert.match(html,/gospodarka\/econ-icons-LICENSE\.md/);assert.match(html,/gospodarka\/sprites\/ATTRIBUTION\.md/);
 assert.ok(html.indexOf('gospodarka/econ-icons.js')<html.indexOf('gospodarka/app.js'));
 const ctx=vm.createContext({window:{}});vm.runInContext(icons,ctx);const I=ctx.window.EconIcons;
 for(const k of ['wood','food','stone','metal','energy','ratusz','tartak','farma','kamieniolom','warsztat','elektrownia','magazyn','koszary','targ']){
  const markup=I.icon(k);assert.match(markup,/<img /);assert.ok(markup.includes('gospodarka/sprites/'+k+'.webp'));assert.ok(fs.statSync(path.join(root,'gospodarka/sprites/'+k+'.webp')).size>100);
 }
 assert.match(I.icon('gold'),/waluty\.svg\?v=1#coin/);
 for(const k of ['army','shield','rare']){const svg=I.icon(k);assert.match(svg,/<svg .*viewBox=/);assert.match(svg,/<(path|g) /);}
 assert.match(lic,/Game-icons\.net/i);assert.match(lic,/CC BY 3\.0/i);assert.match(spriteLic,/CC0 1\.0/i);assert.match(spriteLic,/Kenney/);assert.doesNotMatch(icons,/\bfetch\(|https?:\/\//);
});
test('warstwa ekonomiczna bazuje wyłącznie na potwierdzonych OG, geologia jest opcjonalna; logiczne widoki map-first',()=>{
 const html=read('gospodarka.html'),app=read('gospodarka/app.js'),resources=JSON.parse(read('gospodarka/resources.json'));
 assert.match(html,/id="rare-filter"/);assert.match(html,/id="rare-geology"/);
 assert.equal(Object.values(resources.counties).filter(c=>c.rareTier>0).length,113);
 for(const c of Object.values(resources.counties))assert.equal(c.rareTier>0,c.rare.some(e=>e.economicEligible===true));
 assert.equal(resources.counties['2477'].rareTier,1);
 assert.match(app,/function economicEntry\(e\)\{return e.economicEligible===true;\}/);
 assert.match(app,/E.refreshPotentials\(state,resourceData.counties\)/);
 assert.match(app,/E.fortifyQuote\(state,c.id\)/);
 assert.match(app,/rareGoldBonus/);assert.match(app,/showGeology=false/);
 for(const view of ['map','county','timeline','events'])assert.match(html,new RegExp('data-view="'+view+'"'));
 assert.match(app,/tab==='build'\?landscape\(c\)\+potential\(c\):tab==='attack'\?potential\(c\):''/);
 assert.match(app,/data-action="building-focus"/);
});
