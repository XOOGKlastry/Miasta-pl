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
 assert.deepEqual(scripts,['topojson-client.min.js','wardrobe.js','podboj-pionki.js','podboj-sklep.js','podboj-sceny.js','podboj-plansza.js','gospodarka/mapa-wspolna.js','gospodarka/econ-icons.js','gospodarka/city-art.js','gospodarka/econ-engine.js','gospodarka/county-traits.js','gospodarka/building-layout.js','gospodarka/memory-herby.js','gospodarka/army-visual.js','gospodarka/battle-feedback.js','gospodarka/post-battle-memory.js','podboj-pytania.js','gospodarka/quiz-ticket.js','gospodarka/logistics-ui.js','gospodarka/demo-world.js','gospodarka/app.js']);
 assert.ok(scripts.every(x=>fs.existsSync(path.join(root,x))));
 assert.match(app,/saveKey=demoMode\?'pa-krolestwa-showcase-v1':'pa-krolestwa-sandbox-v1'/);
 assert.deepEqual([...app.matchAll(/localStorage\.setItem\(([^,]+),/g)].map(m=>m[1]),['saveKey','legacyBackupKey']);
 assert.match(app,/fetch\(['"]gospodarka\/resources\.json\?v=4['"]\)/);
 assert.match(app,/fetch\(['"]gospodarka\/maps\.json['"]\)/);
 assert.match(app,/fetch\('gospodarka\/county-coverage\/'\+r\+'\.json\?v=6'\)/);
 assert.doesNotMatch(app,/fetch\([^)]*geography(?:-facts)?\.json|fetch\([^)]*geography-coverage\//);
 assert.deepEqual([...adapter.matchAll(/fetch\("([^"]+)"/g)].map(m=>m[1]),['woj-lekkie.json?v=1','powiaty-lekkie.json?v=1']);
 for(const src of [app,adapter,engine])assert.doesNotMatch(src,/\b(?:Online|Supabase|XMLHttpRequest|sendBeacon|WebSocket)\b|\/rest\/v1\/rpc/);
 assert.match(app,/pionki\.current\(\)/);assert.match(app,/scenes\.own\(\)/);assert.doesNotMatch(app,/PodbojSklep\.(?:mount|sync|look)|pionki\.save\(/);
});
test('gotowe sprite’y i lokalne ikony mają pliki i atrybucję; brak sieci',()=>{
 const html=read('gospodarka.html'),icons=read('gospodarka/econ-icons.js'),lic=read('gospodarka/econ-icons-LICENSE.md'),spriteLic=read('gospodarka/sprites/ATTRIBUTION.md');
 assert.match(html,/gospodarka\/econ-icons-LICENSE\.md/);assert.match(html,/gospodarka\/sprites\/ATTRIBUTION\.md/);
 assert.ok(html.indexOf('gospodarka/econ-icons.js')<html.indexOf('gospodarka/app.js'));
 const ctx=vm.createContext({window:{}});vm.runInContext(icons,ctx);const I=ctx.window.EconIcons;
 for(const k of ['wood','food','stone','metal','energy','ratusz','tartak','farma','kamieniolom','warsztat','elektrownia','magazyn','koszary','targ','port']){
  const markup=I.icon(k);assert.match(markup,/<img /);assert.ok(markup.includes('gospodarka/sprites/'+k+'.webp'));assert.ok(fs.statSync(path.join(root,'gospodarka/sprites/'+k+'.webp')).size>100);
 }
 assert.match(I.icon('gold'),/waluty\.svg\?v=1#coin/);
 for(const k of ['army','shield','rare']){const svg=I.icon(k);assert.match(svg,/<svg .*viewBox=/);assert.match(svg,/<(path|g) /);}
 assert.match(lic,/Game-icons\.net/i);assert.match(lic,/CC BY 3\.0/i);assert.match(spriteLic,/CC0 1\.0/i);assert.match(spriteLic,/Kenney/);assert.match(spriteLic,/Unknown Horizons/);assert.match(spriteLic,/CC BY-SA 3.0/);assert.ok(fs.existsSync(path.join(root,'gospodarka/sprites/CC-BY-SA-3.0.txt')));assert.doesNotMatch(icons,/\bfetch\(|https?:\/\//);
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
 assert.match(app,/tab==='build'\?landscape\(c\):''/);assert.match(html,/data-action="open-map"/);assert.match(app,/function openBuildingSlot/);assert.match(app,/function buildFromSlot/);assert.match(app,/buildingLayout\.layout/);assert.doesNotMatch(app,/function renderMapPotential|function miniPotential/);
 assert.match(app,/data-action="building-focus"/);
});

test('lokalny magazyn i garnizon, natychmiastowy potencjał, transport i rzetelna geografia',()=>{
 const app=read('gospodarka/app.js'),html=read('gospodarka.html'),r=JSON.parse(read('gospodarka/resources.json')),g=JSON.parse(read('gospodarka/geography.json')),facts=JSON.parse(read('gospodarka/geography-facts.json'));
 assert.match(app,/E\.countySummary\(state,id\)/);
 assert.doesNotMatch(app,/state\.stock\b|state\.army\b/);
 assert.match(app,/function select\(id,open=false\)/);
 assert.match(html,/id="resources"/);assert.doesNotMatch(html,/id="map-potential"/);assert.match(app,/data-action="rare"/);assert.match(app,/E\.routeMode\(state,id,c.id\)/);assert.match(app,/E\.tradeQuote\(state,c.id,tradeFrom,tradeTo,tradeAmount,tradePartner/);assert.match(app,/data-ready=/);assert.match(app,/startRebuildQuiz\(/);
 assert.match(app,/E\.recruitQuote\(state,c.id,1\)/);
 assert.match(app,/E\.transferQuote\(state,c.id,transferTo,transferAmount\)/);
 assert.match(app,/E\.supplyQuote\(state,supplyFrom,c.id,supplyRes,supplyAmount\)/);
 assert.match(app,/E\.trade\(s,id,fr,to,amount,at,tradePartner/);
 assert.match(app,/if\(c\.burnt\)|c\.burnt\?/);
 assert.equal(Object.keys(g.counties).length,380);
 assert.equal(Object.keys(g.gminas).length,2479);
 const coveredC=new Set(),coveredG=new Set();
 const files=fs.readdirSync(path.join(root,'gospodarka/geography-coverage')).filter(f=>f.endsWith('.json'));
 assert.equal(files.length,16);
 for(const file of files){const geo=JSON.parse(read('gospodarka/geography-coverage/'+file));assert.equal(geo.projection,'EPSG:2180');assert.ok(geo.overview?.bbox?.length===4&&/BDOT10k/.test(geo.overview.source)&&/BDOO/.test(geo.overview.source));assert.match(geo.overview.image,/^gospodarka\/geography-coverage\/\d{2}\.webp$/);assert.ok(fs.statSync(path.join(root,geo.overview.image)).size>10000);
  for(const [id,c] of Object.entries(geo.counties)){assert.ok(g.counties[id]&&!coveredC.has(id));coveredC.add(id);assert.equal(c.bbox.length,4);assert.match(c.path,/^M/);}
  for(const [id,c] of Object.entries(geo.gminas)){assert.ok(g.gminas[id]&&!coveredG.has(id));coveredG.add(id);assert.match(c.path,/^M/);}
 }
 assert.equal(coveredC.size,380);assert.equal(coveredG.size,2479);
 const assigned=new Set();
 for(const [id,c] of Object.entries(g.counties)){assert.ok(r.counties[id].recruitment?.tier>=1);for(const code of c.gminas){assert.ok(g.gminas[code]&&!assigned.has(code));assigned.add(code);}}
 assert.equal(assigned.size,2479);
 for(const [id,c] of Object.entries(g.gminas)){assert.equal(c.atlasUrl,'https://xoogklastry.github.io/plots/?q='+id+'&tab=przeglad');assert.ok(c.woodPct>=0&&c.woodPct<=100);assert.ok(Array.isArray(facts[id])&&facts[id].every(x=>x.t&&x.o&&/^https?:/.test(x.src)));}
 assert.match(app,/data-cover-base/);assert.match(app,/coverage\.overview/);assert.doesNotMatch(app,/geography-coverage\.json/);
 assert.ok(!fs.existsSync(path.join(root,'gospodarka/geography-coverage.json')));
});

test('rzeczywiste zużycie energii, drogi utwardzone i dostęp morski zachowują jednostki i pokrycie',()=>{
 const r=JSON.parse(read('gospodarka/resources.json')),g=JSON.parse(read('gospodarka/geography.json'));
 assert.equal(Object.values(r.counties).filter(c=>c.coastal===true).length,20);
 for(const id of ['2261','3262','3263','2861'])assert.equal(r.counties[id].coastal,true);
 for(const id of ['2477','2410','2469'])assert.equal(r.counties[id].coastal,false);
 for(const [id,p] of Object.entries(r.counties)){
  assert.ok(Number.isFinite(p.raw.electricityMWh)&&p.raw.electricityMWh>0,id);
  assert.equal(p.raw.electricityYear,2025);assert.ok(Number.isFinite(p.raw.pavedRoadKm)&&p.raw.pavedRoadKm>=0,id);
  assert.ok(p.raw.pavedRoadKm<=p.raw.allRoadKm&&p.raw.pavedRoadPct>=0&&p.raw.pavedRoadPct<=100,id);
  assert.equal(p.raw.electricityMWh,g.counties[id].electricityMWh);
  assert.equal(p.coastal,g.counties[id].coastal);assert.ok(p.energy>=1&&p.energy<=5&&p.stone>=1&&p.stone<=5,id);
 }
 assert.equal(Object.values(g.gminas).filter(c=>Number.isFinite(c.electricityMWh)).length,1020);
 assert.ok(Object.values(g.gminas).every(c=>Number.isFinite(c.pavedRoadKm)&&c.pavedRoadKm>=0));
 assert.ok(Object.values(g.counties).every(c=>c.waterPct==null||(c.waterPct>=0&&c.waterPct<=100)));
});

test('powiat: dane zużycia gospodarstw i dróg z resources, bez gmin i dodatkowych pobrań',()=>{
 const app=read('gospodarka/app.js'),r=JSON.parse(read('gospodarka/resources.json'));
 const fn=app.slice(app.indexOf('function countyResourceFacts('),app.indexOf('function renderCounty('));
 const box={area:v=>v.toLocaleString('pl-PL',{maximumFractionDigits:1}),esc:String,btn:()=>''};vm.runInNewContext(fn+'this.f=countyResourceFacts;',box);
 const normalize=s=>s.replace(/\s/g,''),ps=box.f({potential:r.counties['2410']});
 assert.match(normalize(ps),/89734,9MWh/);assert.match(normalize(ps),/1025,4km/);assert.match(ps,/<details class="local-resource-facts">/);
 assert.doesNotMatch(app,/geographyArea|gmina-fact|geography-coverage/);
 assert.doesNotMatch(app,/gminy\.topojson/);assert.match(read('podboj-gra.js'),/fetch\('gminy\.topojson/); // wyłącznie po uruchomieniu quizu, nie w gospodarce
});
test('county-only regional manifests: all 380 records and references byte-equivalent as parsed data',()=>{
 const originals=path.join(root,'gospodarka/geography-coverage'),slim=path.join(root,'gospodarka/county-coverage');
 const files=fs.readdirSync(slim).filter(f=>f.endsWith('.json'));assert.equal(files.length,16);let n=0;
 for(const f of files){const original=JSON.parse(fs.readFileSync(path.join(originals,f))),runtime=JSON.parse(fs.readFileSync(path.join(slim,f)));assert.ok(!Object.hasOwn(runtime,'gminas'));delete original.gminas;assert.deepEqual(runtime,original,f);n+=Object.keys(runtime.counties).length;}
 assert.equal(n,380);
});
test('direct selected county actions use authoritative real quotes and available building highlights',()=>{
 const app=read('gospodarka/app.js'),html=read('gospodarka.html');
 assert.match(html,/id="quick-attack"/);assert.match(app,/E\.quizQuote\(state,c.id\)/);assert.match(app,/E\.attackQuote\(state,id,c.id,strength\)/);
 assert.match(app,/case'attack-quiz':startRebuildQuiz\('capture'\)/);assert.doesNotMatch(app,/quiz-score|case'quiz-claim'/);
 assert.match(app,/ready=c.owner==='player'&&!c.burnt&&E\.buildQuote\(state,c.id,k\).ok/);assert.match(app,/slot-ready-plus/);
});

test('targowisko i port używają tych samych ikon co magazyn; energia nie jest towarem, stan surowców zachowuje klucze',()=>{
 const app=read('gospodarka/app.js'),icons=read('gospodarka/econ-icons.js'),lic=read('gospodarka/sprites/ATTRIBUTION.md');
 const trade=app.slice(app.indexOf('function tradeResourceRow'),app.indexOf('function countyResourceFacts'));
 assert.match(trade,/E\.RES\.map\(k=>/);assert.match(trade,/icon\(k\)/);assert.match(trade,/aria-pressed/);assert.match(trade,/E\.tradeQuote\(state,selected,tradeFrom,tradeTo,raw,tradePartner/);assert.match(trade,/Math\.floor\(amount\/rate\)/);
 assert.match(app,/metal:'Materiały'/);assert.match(icons,/\['food','stone','metal','energy'\]\.includes\(k\)\?5:4/);
 for(const source of ['bread','wheat','brick-pile','road','metal-bar','pylon'])assert.match(lic,new RegExp(source+'\\.html'));
 assert.equal(require('../gospodarka/econ-engine.js').RES.includes('energy'),false);assert.deepEqual(require('../gospodarka/econ-engine.js').RES,['gold','wood','food','metal']);
});

test('cechy każdego powiatu trafiają do lokalnej rozgrywki bez zmiany geometrii ani bazowych atrybutów',()=>{
 const T=require('../gospodarka/county-traits.js'),r=JSON.parse(read('gospodarka/resources.json')),i=JSON.parse(read('gospodarka/county-indicators.json')),joined=T.join(r,i),E=require('../gospodarka/econ-engine.js');
 assert.equal(Object.keys(joined.counties).length,380);for(const [id,p] of Object.entries(joined.counties)){
 assert.deepEqual(p.raw,r.counties[id].raw);assert.deepEqual(p.rare,r.counties[id].rare);assert.deepEqual(p.recruitment,r.counties[id].recruitment);for(const [k,v] of Object.entries(p.traits.tiers))assert(v===null||(Number.isInteger(v)&&v>=1&&v<=5),id+' '+k);assert(Number.isFinite(p.traits.values.pavedRoadDensity));}
 assert.equal(joined.counties['2469'].traits.tiers.business,5);assert.equal(T.rank(null,[1,2,3,4]),null);assert.equal(T.rank(4,[1,2,3,4]),4);assert.throws(()=>T.join(r,{...i,counties:{}}));assert.deepEqual(E.RES,['gold','wood','food','metal']);
 const app=read('gospodarka/app.js');assert.match(app,/CountyTraits\.join\(resource,indicators\)/);assert.match(app,/data-action="traits"/);assert.match(app,/legacyBackupKey=saveKey\+'-before-materials'/);assert.match(app,/Nie został nadpisany/);
});

test('premie widoczne na panelu i twierdze odrębne od pionków, bez zmiany mechaniki',()=>{
 const app=read('gospodarka/app.js'),html=read('gospodarka.html'),css=read('gospodarka/style.css');
 assert.match(app,/const isFortress=c=>!!c\?\.owner&&c\.defense===8/);assert.match(html,/id="gFortBorders"/);assert.match(html,/id="gFort"/);assert.match(app,/fortressIds\(\).*filter/s);assert.match(app,/fortMarks\.join\(''\)/);assert.match(app,/nextFortress\(\)/);assert.match(html,/id="next-fortress"/);assert.match(css,/#mapa #gFortBorders \.fort-border/);
 assert.match(app,/bonusPreview\(c,q\)/);const bonus=app.slice(app.indexOf('function bonusPreview'),app.indexOf('function renderResources'));for(const key of ['mining','tax','tourism','business','roads','rebuild','recruit','energy'])assert.match(bonus,new RegExp("add\\('"+key+"'"));assert.match(bonus,/Potencjał premii/);assert.match(bonus,/po budowie/);assert.match(bonus,/po odbudowie/);assert.match(app,/fortressHUD\(c\)\+E\.RES\.map/);
});
