const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('../wyzwanie-znajomego-model.js'),M=require('../gablota-model.js'),W=require('../wardrobe.js'),topo=require('../topojson-client.min.js');
const read=f=>fs.readFileSync(f,'utf8'),tp=JSON.parse(read('powiaty-lekkie.json')),tg=JSON.parse(read('gminy.topojson'));
const data=A.units(tp,tg,topo),byCode=new Map(data.gminy.map(x=>[x.k,x])),owned=new Set(['2477011','2410022','2414031','2408052','2469011','2470011']);
test('PRG i profil gminy: prawdziwy identyfikator Tychów, pięć rzeczywistych gmin i powtarzalny zestaw',()=>{
 assert.equal(data.powiaty.length,380);assert.equal(data.gminy.length,2479);assert.equal(byCode.size,2479);
 const id='2477011',rows=A.build(data.gminy,id,A.seed('atlas-gmina-v1:'+id));assert.equal(rows.length,5);assert.equal(rows[0].id,id);assert.deepEqual(rows,A.build(data.gminy.slice().reverse(),id,A.seed('atlas-gmina-v1:'+id)));
 assert.equal(A.materialize(rows,data.gminy)[0].unit.n,'Tychy');assert.deepEqual(A.materialize(rows,data.gminy).map(q=>q.unit.n),['Tychy','Kobiór','Lędziny','Wyry','Katowice']);
 for(const row of A.materialize(rows,data.gminy)){assert.equal(row.options.length,4);assert.equal(new Set(row.options.map(A.name)).size,4);assert.ok(row.context.every(u=>u.f.geometry));const p=A.projection(row.context.map(x=>x.f),500,10);assert.ok(p.H>0);assert.match(p.path(row.unit.f.geometry,.1),/^M.+Z$/);}
 assert.equal(A.build(data.gminy,'0000001'),null);assert.equal(A.build(data.gminy,'<img>'),null);
});
test('Link przenosi dokładne pytania i opcje bez zależności od losowania, wynik nie jest rankingiem',()=>{
 const rows=A.build(data.gminy,null,A.seed('sample')),link=A.link(rows,4),p=new URL(link,'https://xoogklastry.github.io/Miasta-pl/').searchParams;
 assert.equal(A.scoreParam(p.get('wynik')),4);assert.equal(A.scoreParam('6'),null);assert.equal(A.scoreParam('4.0'),null);assert.equal(A.scoreParam(''),null);
 const decoded=A.decode(p.get('zestaw'));assert.deepEqual(decoded,rows);assert.deepEqual(A.materialize(decoded,data.gminy).map(q=>[q.id,q.options.map(x=>x.k)]),rows.map(r=>[r.id,r.options]));
 assert.equal(A.decode('arbitrary'),null);assert.equal(A.decode(p.get('zestaw').replace(/\d/,'X')),null);
 assert.equal(A.materialize(decoded,data.gminy.filter(x=>x.k!==rows[0].id)),null,'zmiana granicy nie może zmienić pytań na inne');
 const bad=structuredClone(rows);bad[0].options[0]=bad[0].options[1];assert.equal(A.encode(bad),null);
 const game=A.session(A.materialize(decoded,data.gminy));assert.equal(game.next(),false);assert.equal(game.answer('123'),null);for(let n=0;n<5;n++){const q=game.current;assert.equal(game.answer(q.id).ok,true);assert.equal(game.answer(q.id),null);assert.ok(game.next());}assert.equal(game.done,true);assert.equal(game.score,5);
 const html=read('wyzwanie-znajomego.html'),app=read('wyzwanie-znajomego.js');assert.doesNotMatch(html,/src="(?:postep|online|wspolne)\.js/);assert.doesNotMatch(app,/ZP\.zapisz|Karty\.|localStorage|Postep\.|Online\./);assert.match(html,/bez limitu czasu, kart, żetonów i rankingu/i);assert.match(app,/deklarowany, bez weryfikacji serwera/);
});
function fake(tag){return {tag,children:[],dataset:{},attrs:{},hidden:false,disabled:false,value:'',textContent:'',classList:{add(){},toggle(){}},setAttribute(k,v){this.attrs[k]=v;},append(...a){this.children.push(...a);},replaceChildren(...a){this.children=a;},focus(){},select(){}};}
test('Prawdziwy skrypt ekranu: link z wynikiem, pięć pytań, kopia identycznego zestawu',async()=>{
 const rows=A.build(data.gminy,'2477011',A.seed('test')),url='https://xoogklastry.github.io/Miasta-pl/'+A.link(rows,2),doc={items:new Map(),getElementById(k){if(!this.items.has(k))this.items.set(k,fake(k));return this.items.get(k);},createElement:fake,createElementNS:(_,tag)=>fake(tag)};
 let copied='',writes=0;const window={AtlasWyzwanie:A,topojson:topo};const ctx={window,document:doc,URL,URLSearchParams,location:new URL(url),navigator:{clipboard:{writeText:async t=>{copied=t;}}},localStorage:{setItem(){writes++;}},fetch:async u=>({ok:true,json:async()=>u.startsWith('powiat')?tp:tg})};
 vm.runInNewContext(read('wyzwanie-znajomego.js'),ctx);await new Promise(r=>setImmediate(r));const $=id=>doc.getElementById(id);assert.equal($('wz-start-button').disabled,false);$('wz-start-button').onclick();
 assert.equal($('wz-play').hidden,false);for(let i=0;i<5;i++){assert.equal($('wz-progress-label').textContent,'Pytanie '+(i+1)+' z 5');assert.equal($('wz-options').children.length,4);const b=$('wz-options').children.find(x=>x.dataset.k===rows[i].id);b.onclick();b.onclick();$('wz-next').onclick();}
 assert.equal($('wz-score').textContent,'5 / 5');assert.match($('wz-compare').textContent,/2\/5 \(deklarowany/);assert.equal($('wz-results').children.length,5);$('wz-share-result').onclick();await new Promise(r=>setImmediate(r));
 const p=new URL(copied).searchParams;assert.deepEqual(A.decode(p.get('zestaw')),rows);assert.equal(p.get('wynik'),'5');assert.equal(writes,0);
});
test('Gablota przyjmuje wyłącznie należące do bieżącego profilu karty i maksymalnie pięć, bez premiowania',()=>{
 const good=[...owned],x=JSON.stringify({owner:'local-a',cards:[good[0],good[0],...good,'0000001']});assert.deepEqual(M.favorite(x,'local-b',owned,byCode),[]);assert.equal(M.favorite(x,'local-a',owned,byCode).length,5);
 assert.deepEqual(M.favorite('!!!','local-a',owned,byCode),[]);assert.deepEqual(M.clean([good[0],good[1]],new Set([good[1]]),byCode),[good[1]]);
 const h=read('profil.html');assert.match(h,/window\.Gablota\?\.cards\(K,m\)/);assert.match(h,/href="paszport\.html"/);assert.match(h,/id="gab-region"/);assert.match(h,/id="gab-weak"/);assert.doesNotMatch(h,/Ulubione karty|id="gab-(cards|picker|count)"/);assert.doesNotMatch(read('gablota.js'),/setFavorites|renderCards|previewCard|renderPicker/);
 assert.doesNotMatch(read('gablota.js'),/ZP\.zapisz|nagrodaZa|\.doInwentarza|\.otworzPaczke/);
});
test('Mapa faktycznych osiągnięć używa progów Sagi, nie samego posiadania gwiazdki',()=>{
 const c={window:{},Date,Math,JSON,localStorage:{getItem:k=>null}};vm.runInNewContext(read('saga.js'),c);const S=c.window.Saga;
 const gw={0:1,1:1,2:1,3:1,4:1,5:1,6:1};const r=M.buildRegions(S,1,{gw});assert.equal(r.length,16);assert.equal(r[0].status,'started');assert.equal(r[0].completed,5);assert.equal(r[0].stars,6);assert.equal(r[1].status,'started');assert.equal(r[2].status,'untouched');gw[5]=2;assert.equal(M.buildRegions(S,1,{gw})[0].status,'complete');
 const wojNames=new Set(JSON.parse(read('woj-lekkie.json')).features.map(f=>f.properties.nazwa));assert.deepEqual(new Set(r.map(x=>x.woj)),wojNames);
 const weak=M.weak({'gmina:2477011':{ok:1,no:4},'gmina:2410022':{ok:8,no:1},'gmina:0000001':{no:9},'herb:Tychy':{no:3},'powiat:2477':{ok:2,no:2}},data.gminy,data.powiaty);assert.deepEqual(weak.map(x=>x.id),['2477011','2477']);assert.equal(weak[0].woj,'śląskie');
});
test('Nowy ekran i moduły są wpisane do offline; powrót do katalogu zachowuje filtry',()=>{
 const sw=read('sw.js'),N=require('../nawigacja-gier.js'),K=require('../gry-katalog.js'),u=p=>new URL(p,'https://xoogklastry.github.io/Miasta-pl/').href;
 for(const f of ['wyzwanie-znajomego.html','wyzwanie-znajomego-model.js?v=1','wyzwanie-znajomego.js?v=1','wyzwanie-znajomego.css?v=1','gablota.js?v=7','gablota-model.js?v=5','gablota.css?v=6','wardrobe.js?v=2'])assert.ok(sw.includes('./'+f),f);
 assert.match(sw,/QUERY_PAGES=\[.+"wyzwanie-znajomego\.html"/);assert.ok(K.GRY['wyzwanie-znajomego.html']);assert.equal(Object.keys(K.GRY).length,29);
 assert.equal(N.resolve(u('wyzwanie-znajomego.html'),u('gry.html')).href,'gry.html?powrot=1');assert.equal(N.resolve(u('wyzwanie-znajomego.html'),u('profil.html')).href,'profil.html');assert.equal(N.resolve(u('wyzwanie-znajomego.html?gmina=2477011'),'https://xoogklastry.github.io/plots/').href,'gry.html');
});

test('Gablota: trofea wynikają z rzeczywistych kart, krain i zapisanych odznak, nie z preferencji',()=>{
 const known=new Map([['2477011',{rz:'zloto'}],['2469011',{rz:'legenda'}],['2410022',{rz:'zwykla'}]]);
 const empty=M.trophies({owned:new Set(['0000001']),known,regions:[],xp:-1,badges:{bad:{woj:'śląskie',rok:'edycja 2026'}},validWoj:['śląskie']});assert.equal(empty.length,0);assert.deepEqual(W.available(empty).filter(c=>c.unlocked).map(c=>c.id),['beanie','beret','tuft','fringe','curls','round','square','rosette']);
 const achieved=M.trophies({owned:new Set(['2477011','2469011']),known,regions:[{status:'complete'}],xp:100,streak:8,chain:10,badges:{'edycja 2026:śląskie':{woj:'śląskie',rok:'edycja 2026'},'edycja 2026:opolskie':{woj:'opolskie',rok:'edycja 2026'},'other':{woj:'śląskie',rok:'edycja 2026'}},validWoj:['śląskie']});
 const ids=achieved.map(a=>a.id);for(const id of ['hits-100','chain-10','streak-7','card-1','legend','region-1','set:edycja 2026:śląskie'])assert.ok(ids.includes(id),id);assert.equal(ids.length,7);
 const unlocked=W.available(achieved).filter(x=>x.unlocked).map(c=>c.id);for(const id of ['scarf','cap','hat','medal','gold','silver','round','sport','sailor'])assert.ok(unlocked.includes(id),id);assert.ok(!unlocked.includes('crown'));
 const saved=JSON.stringify({owner:'local-a',cards:['2477011'],trophies:['legend','legend','fake','card-1','hits-100','region-1'],cosmetic:'crown'});
 assert.deepEqual(M.preferences(saved,'local-a',achieved),{trophies:['legend','card-1','hits-100'],wardrobe:W.empty()});
 assert.deepEqual(M.preferences(saved,'local-b',[]),{trophies:[],wardrobe:W.empty()});
 const own=JSON.stringify({owner:'local-a',trophies:[],wardrobe:{hat:'',hair:'',glasses:'',medal:'scarf'}});assert.deepEqual(M.preferences(own,'local-a',achieved),{trophies:[],wardrobe:{hat:'',hair:'',glasses:'',medal:'scarf'}});assert.deepEqual(M.preferences(own,'local-a',empty),{trophies:[],wardrobe:W.empty()});
 const all=M.trophies({regions:Array.from({length:16},()=>({status:'complete'}))});assert.ok(W.available(all).find(x=>x.id==='crown').unlocked);
 const html=read('profil.html');for(const id of ['gab-stage','gab-outfit-list','gab-trophies','gab-trophy-list'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(read('gablota.js'),/localStorage\.setItem\(M\.KEY,JSON\.stringify\(\{owner:who,cards,trophies:/);assert.doesNotMatch(read('gablota.js'),/\.nagrodaZa\(|\.dodajJoker\(|\.ustaw\(\{/);
});

// PZ_GAB_BROWSER=1 PZ_GAB_URL=http://127.0.0.1:8812/profil.html node --test tests/gablota-wyzwanie.test.cjs
// Własny, odizolowany profil testowy: nie dotyka postępu rzeczywistego gracza.
test('Szafa i trofea na 320/390 px oraz desktop: brak gabloty kart, zachowane dawne dane',{skip:process.env.PZ_GAB_BROWSER!=='1'},async()=>{
 const {chromium}=require('playwright'),browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PZ_CHROMIUM?{executablePath:process.env.PZ_CHROMIUM}:{})});
 try{for(const width of [320,390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
  try{const page=await ctx.newPage(),url=process.env.PZ_GAB_URL||'http://127.0.0.1:8812/profil.html',origin=new URL(url).origin;
   await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await ctx.addInitScript(()=>{if(!localStorage.getItem('profil-v1')){localStorage.setItem('profil-v1',JSON.stringify({nick:'Gablotka testowa',awatar:'🐺',utworzono:'2026-10-01',id:'local-test-gab'}));localStorage.setItem('nauka-v1',JSON.stringify({'kontur:2477011':{ok:100},'kontur:2469011':{ok:1}}));localStorage.setItem('saga-v1',JSON.stringify({gw:{0:1,1:1,2:1,3:1,4:1,5:2}}));localStorage.setItem('atlas-gablota-v1',JSON.stringify({owner:'local-test-gab',cards:['2469011','2477011','0000001'],trophies:['card-1'],wardrobe:{hat:'',hair:'',glasses:'',medal:''}}));}});
   await page.goto(url);await page.locator('#gab-outfit-edit:enabled').waitFor();await page.locator('#gab-trophy-edit:enabled').waitFor();assert.equal(await page.locator('#gab-select,#gab-cards,#gab-picker').count(),0);
   const snapshot=()=>page.evaluate(()=>Object.fromEntries(['nauka-v1','saga-v1','karty-zetony','karty-paczki','karty-zestawy-v1'].map(k=>[k,localStorage.getItem(k)])));const before=await snapshot();
   await page.locator('#gab-outfit-edit').click();assert.equal(await page.locator('[data-outfit="crown"]').isDisabled(),true);
   await page.locator('#gab-outfit-list [data-outfit="cap"]').click();
   await page.locator('#gab-slot-tabs [data-slot="glasses"]').click();await page.locator('[data-outfit="round"]').click();
   await page.locator('#gab-slot-tabs [data-slot="medal"]').click();assert.equal(await page.locator('[data-outfit="scarf"]').isEnabled(),true);await page.locator('[data-outfit="scarf"]').click();
   assert.match(await page.locator('#gab-outfit-name').textContent(),/3\/4/);
   assert.equal(await page.locator('#gab-stage .pb-wardrobe').count(),3);assert.equal(await page.locator('[data-outfit="scarf"]').getAttribute('aria-pressed'),'true');
   assert.deepEqual(await page.evaluate(()=>Wardrobe.selection()),{hat:'cap',hair:'',glasses:'round',medal:'scarf'});
   await page.locator('#gab-slot-tabs [data-slot="glasses"]').click();await page.locator('[data-outfit=""]').click();assert.equal(await page.locator('#gab-stage .pb-wardrobe').count(),2);assert.deepEqual(await page.evaluate(()=>Wardrobe.selection()),{hat:'cap',hair:'',glasses:'',medal:'scarf'});
   await page.locator('#gab-slot-tabs [data-slot="hair"]').click();await page.locator('[data-outfit="curls"]').click();assert.equal(await page.locator('#gab-stage [data-item="curls"]').count(),1);assert.equal(await page.locator('#gab-stage [data-item="cap"]').count(),0);
   assert.deepEqual(await page.evaluate(()=>Wardrobe.selection()),{hat:'',hair:'curls',glasses:'',medal:'scarf'});await page.locator('#gab-slot-tabs [data-slot="hat"]').click();await page.locator('[data-outfit="cap"]').click();assert.equal(await page.locator('#gab-stage [data-item="curls"]').count(),0);assert.equal(await page.evaluate(()=>Wardrobe.selection().hair),'curls');
   await page.locator('#gab-wardrobe-close').click();await page.locator('#gab-trophy-edit').click();assert.ok(await page.locator('[data-trophy="card-1"]').isEnabled());await page.locator('[data-trophy="card-1"]').click();assert.equal(await page.locator('[data-trophy="card-1"]').getAttribute('aria-pressed'),'false');
   assert.ok(await page.locator('.tresc').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert.deepEqual(await snapshot(),before);
   await page.reload();await page.locator('#gab-outfit-edit:enabled').waitFor();assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('atlas-gablota-v1')).cards),['2469011','2477011','0000001']);assert.match(await page.locator('#gab-outfit-name').textContent(),/3\/4/);assert.equal(await page.evaluate(()=>Wardrobe.selection().hair),'curls');assert.equal(await page.locator('#gab-stage .pb-wardrobe').count(),2);assert.equal(await page.locator('#gab-cards').count(),0);
   if(process.env.PZ_GAB_SCREEN){await page.locator('.prof-results').screenshot({path:process.env.PZ_GAB_SCREEN+'-'+width+'.png'});}
  }finally{await ctx.close();}
 }}finally{await browser.close();}
});
