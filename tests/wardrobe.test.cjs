const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const W=require('../wardrobe.js'),M=require('../gablota-model.js');
test('31 różnych ozdób SVG w czterech slotach, bez wstrzykiwania treści',()=>{
 assert.equal(W.catalog.length,31);assert.equal(new Set(W.catalog.map(x=>x.id)).size,31);
 assert.deepEqual(W.SLOTS,['hat','hair','glasses','medal']);
 for(const c of W.catalog){const svg=W.svg({[c.slot]:c.id});assert.ok(svg.includes('data-item="'+c.id+'"'),c.id);assert.ok(svg.includes('data-slot="'+c.slot+'"'));assert.doesNotMatch(svg,/NaN|undefined|<script|onerror/);}
 assert.deepEqual(W.clean({hat:'round',glasses:'x" onerror="1',medal:'scarf'}),{hat:'',hair:'',glasses:'',medal:'scarf'});
 const combo=W.svg({hat:'cap',hair:'',glasses:'round',medal:'scarf'});assert.equal((combo.match(/class="pb-wardrobe"/g)||[]).length,3);assert.doesNotMatch(W.svg({hat:'<script>'}),/script/);
});
test('Stare zapisy wchodzą tylko do właściwego slotu, nowy wielokrotny zapis wygrywa',()=>{
 for(const [old,slot] of [['cap','hat'],['hat','hat'],['crown','hat'],['scarf','medal'],['medal','medal']]){
  assert.deepEqual(W.fromSaved({owner:'me',cosmetic:old},'me'),{...W.empty(),[slot]:old});
 }
 assert.deepEqual(W.fromSaved({owner:'me',cosmetic:'crown',wardrobe:{hat:'',medal:'scarf'}},'me'),{...W.empty(),medal:'scarf'});
 assert.deepEqual(W.fromSaved({owner:'other',wardrobe:{hat:'beanie',hair:'',glasses:'round',medal:'rosette'}},'me'),W.empty());
 assert.deepEqual(W.fromSaved('!!!','me'),W.empty());assert.deepEqual(W.fromSaved({owner:'',cosmetic:'scarf'},''),W.empty());
 const earned=[{id:'card-1'},{id:'region-1'}],pref=M.preferences(JSON.stringify({owner:'me',wardrobe:{hat:'cap',hair:'',glasses:'monocle',medal:'scarf'}}),'me',earned);
 assert.deepEqual(pref.wardrobe,{hat:'cap',hair:'',glasses:'monocle',medal:'scarf'});
 assert.deepEqual(M.preferences(JSON.stringify({owner:'me',wardrobe:{hat:'cap',hair:'',glasses:'round',medal:'scarf'}}),'me',[]).wardrobe,{hat:'',hair:'',glasses:'round',medal:''});
});
test('Odczyt w grach jest lekki i nie tworzy profilu ani zapisów; izolacja właściciela',()=>{
 let entries={'profil-v1':JSON.stringify({id:'abc'}),'atlas-gablota-v1':JSON.stringify({owner:'abc',wardrobe:{hat:'beanie',hair:'',glasses:'round',medal:'rosette'}})},writes=0;
 const ctx={window:{localStorage:{getItem:k=>entries[k],setItem:()=>writes++}}};vm.runInNewContext(fs.readFileSync('wardrobe.js','utf8'),ctx);
 const r=()=>JSON.parse(JSON.stringify(ctx.window.Wardrobe.selection()));
 assert.deepEqual(r(),{hat:'beanie',hair:'',glasses:'round',medal:'rosette'});entries['profil-v1']=JSON.stringify({id:'other'});assert.deepEqual(r(),W.empty());delete entries['profil-v1'];assert.deepEqual(r(),W.empty());assert.equal(writes,0);
});

test('Przy niedostępnym albumie zmiana jednej startowej ozdoby nie usuwa kart, trofeów i pozostałych ozdób',()=>{
 const old={owner:'me',cards:['2477011','2469011'],trophies:['card-1'],wardrobe:{hat:'crown',hair:'',glasses:'gold',medal:'scarf'}};const raw=JSON.stringify(old);
 const next=M.starterWardrobe(raw,'me','glasses','round');assert.deepEqual(next,{...old,wardrobe:{hat:'crown',hair:'',glasses:'round',medal:'scarf'}});
 assert.equal(M.starterWardrobe(raw,'me','glasses','gold'),null);assert.equal(M.starterWardrobe(raw,'me','hat','round'),null);assert.deepEqual(M.starterWardrobe(raw,'me','medal','').wardrobe,{hat:'crown',hair:'',glasses:'gold',medal:''});
 assert.deepEqual(M.starterWardrobe(raw,'new','hat','beanie'),{owner:'new',wardrobe:{hat:'beanie',hair:'',glasses:'',medal:''}});
});

test('Osiem fryzur, nakrycie nie kasuje fryzury, a wybór fryzury zdejmuje nakrycie',()=>{
 const items=W.catalog.filter(x=>x.slot==='hair');assert.equal(items.length,8);assert.ok(items.some(x=>x.id==='tuft'&&!x.trophy));
 const hair=W.choose({hat:'beanie',glasses:'round'},'hair','curls');assert.deepEqual(hair,{hat:'',hair:'curls',glasses:'round',medal:''});assert.match(W.svg(hair),/data-item="curls"/);
 const cap=W.choose(hair,'hat','beanie');assert.equal(cap.hair,'curls');assert.doesNotMatch(W.svg(cap),/data-item="curls"/);assert.match(W.svg(W.choose(cap,'hat','')),/data-item="curls"/);
 const legacy=W.fromSaved({owner:'me',wardrobe:{hat:'beanie',glasses:'round',medal:'scarf'}},'me');assert.equal(legacy.hair,'');
 assert.deepEqual(W.publicSnapshot({...cap,owner:'PRIVATE',secret:'PRIVATE'}),{v:1,hat:'beanie',hair:'',glasses:'round',medal:''});
 assert.deepEqual(W.publicRead({avatar:{v:1,hat:'<script>',hair:'curls',glasses:'round',medal:'nope',owner:'PRIVATE'}}),{hat:'',hair:'curls',glasses:'round',medal:''});
 assert.equal(W.publicRead({avatar:{v:2,hair:'curls'}}),null);assert.equal(W.publicRead({}),null);
 const starter=M.starterWardrobe(JSON.stringify({owner:'me',wardrobe:cap}),'me','hair','tuft');assert.equal(starter.wardrobe.hat,'');assert.equal(starter.wardrobe.hair,'tuft');
});
