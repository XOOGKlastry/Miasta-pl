const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
async function load(){
  const local=new Map([['karty-zasady','4']]);
  const ctx={window:{},document:{addEventListener(){}},localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,String(v))},navigator:{},setTimeout(){},
    fetch:async u=>({ok:true,json:async()=>fs.existsSync(u)?JSON.parse(fs.readFileSync(u,'utf8')):{}})};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync('karty.js','utf8'),ctx);
  const K=ctx.window.Karty,M=ctx.window.KartyModel,D=await K.zaladuj();
  return {K,M,D,local};
}
const rows=html=>[...html.matchAll(/<span data-k="([^"]+)"[^>]*>.*?<\/span>/g)].map(r=>({key:r[1],html:r[0]}));
const keys=html=>rows(html).map(r=>r.key);
test('Nowe awersy wszystkich 2479 prawdziwych kart: 8 różnych kluczowych wskaźników, mini 2; brak wstrzymanych',async()=>{
  const {K,D}=await load();assert.equal(D.g.length,2479);
  for(const g of D.g){
    const full=K.karta(g,{tryb:'pelna',rowna:true,bezSzczegolow:true}),mini=K.karta(g,{rowna:true});
    const a=keys(full),m=keys(mini);
    assert.equal(a.length,8,g.n);assert.equal(new Set(a).size,a.length);
    assert.equal(m.length,2,g.n);assert.equal(m[0],'ludnosc');assert.ok(a.includes(m[1]),g.n);
    assert.ok(a.includes('ludnosc'));assert.ok(a.includes('bezrobocie_proc'));
    assert.ok(a.includes(g.grupa==='wies'?'lesistosc_proc':'pit_na_mieszk'));
    assert.ok(a.every(k=>!(D.meta.wstrzymane||[]).includes(k)));
    const real=rows(full).find(r=>r.key==='ludnosc');
    assert.ok(real.html.includes(K.wartosc(g,'ludnosc')),g.n);
    assert.ok(real.html.includes('<b>'+(g.oc.ludnosc??'?')+'</b>'),g.n);
  }
});
test('Rekord krajowy/wojewódzki trafia na awers; reszta danych na odwrocie bez powtórzeń',async()=>{
  const {K,M,D}=await load();
  const g=D.g.find(g=>g.rekordy.some(r=>r.k==='powierzchnia'&&r.scope==='pl'));
  assert.ok(g,'prawdziwy rekord powierzchni');
  for(const x of [g,D.g.find(x=>x.grupa==='wies'),D.g.find(x=>x.grupa==='miasto')]){
    const f=K.karta(x,{tryb:'pelna',bezSzczegolow:true}),b=K.tyl(x),front=keys(f),back=keys(b);
    const all=M.STATY.filter(s=>!s.info&&!(D.meta.wstrzymane||[]).includes(s.k)).map(s=>s.k).sort();
    assert.deepEqual([...front,...back].sort(),[...all],x.n);
    assert.equal(new Set([...front,...back]).size,all.length);
    assert.ok(f.includes('class="kk-mapka" data-m="'+x.k+'"'));
    if(x.herb)assert.ok(f.includes('class="kk-herb"'));
  }
  const front=K.karta(g,{tryb:'pelna',bezSzczegolow:true});
  assert.ok(front.includes('kk-rekord-znak'));
  assert.ok(rows(front).some(r=>g.rekordy.some(x=>x.k===r.key)&&r.html.includes('kk-rekord-znak')));
});
test('Karta w ciemno: ten sam zestaw pozycji niezależnie od osiągnięć; ukryty wynik i wartość nieobecne',async()=>{
  const {K,M,D}=await load();
  for(const grupa of ['miasto','wies']){
    const cards=D.g.filter(g=>g.grupa===grupa&&g.ovr!=null).slice(0,20);
    for(const ukryj of ['ludnosc','powierzchnia','saldo_migracji','lesistosc_proc']){
      const expected=[...new Set([...M.TWARZ[grupa].filter(k=>!(D.meta.wstrzymane||[]).includes(k)),ukryj])];
      for(const g of cards){
        const html=K.karta(g,{tryb:'pelna',ukryj,rowna:true,bezSzczegolow:true});
        assert.deepEqual(keys(html),expected);assert.match(html,/data-blind="true"/);assert.match(html,/class="kk-ovr"[^>]* disabled/);
        const hidden=rows(html).find(r=>r.key===ukryj).html;
        assert.match(hidden,/<b>\?<\/b><i><\/i>/);
        assert.ok(!hidden.includes(K.wartosc(g,ukryj)));
        assert.ok(!html.includes('kk-rekord-znak')&&!html.includes('kk-wyroznienie')&&!html.includes('kk-wst'));
      }
    }
  }
});
test('Karta zablokowana zachowuje rzadkość i postęp bez nazwy, herbu i wartości',async()=>{
  const {K,D}=await load(),g=D.g.find(x=>x.herb&&x.n.length>12);
  for(const tryb of ['pelna','mini']){
    const html=K.karta(g,{tryb,otwarta:false,postep:2});
    assert.match(html,/zablokowana/);assert.match(html,/Do zdobycia<\/span><b>2 \/ /);
    assert.match(html,/kk-nazwa">\?\?\?/);assert.doesNotMatch(html,/kk-herb" |kk-st"|kk-rekord-znak|kk-wst"/);
    assert.ok(!html.includes(g.n)&&!html.includes(K.wartosc(g,'ludnosc')));
  }
});
test('Zmiana prezentacji nie mutuje OVR, rzadkości i premii ani kolekcji',async()=>{
  const {K,D,local}=await load(),g=D.g.find(x=>x.ovr!=null&&x.rekordy.length);
  const before=JSON.stringify(g),storage=[...local];
  K.karta(g,{tryb:'pelna',rowna:true,bezSzczegolow:true});K.karta(g,{rowna:true});K.tyl(g);K.panel(g);
  assert.equal(JSON.stringify(g),before);assert.deepEqual([...local],storage);
});
test('Nowy elastyczny awers resetuje stare bezwzględne przesunięcie herbu i OVR',()=>{
 const s=fs.readFileSync('karty.js','utf8');
 assert.match(s,/\.kk\.karta-atlas \.kk-lewa\{position:relative;inset:auto;width:auto;min-height:0/);
});
test('Nazwy gmin na awersie, miniaturze i odwrocie mają całe niełamliwe słowa',async()=>{
  const {K,D}=await load();
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  for(const g of D.g){
    const words=g.n.trim().split(/\s+/).map(esc);
    for(const html of [K.karta(g,{tryb:'pelna',rowna:true}),K.karta(g,{rowna:true}),K.tyl(g)]){
      const size=Number(html.match(/--kk-nazwa-max:([\d.]+)cqw/)[1]);
      assert.ok(size>0&&size<=10.2,g.n);
      assert.deepEqual([...html.matchAll(/class="kk-slowo">([^<]+)<\/span>/g)].map(m=>m[1]),words,g.n);
      assert.doesNotMatch(html,/<wbr>/,g.n);
    }
  }
  const s=fs.readFileSync('karty.js','utf8');
  assert.match(s,/\.kk\.karta-atlas \.kk-slowo,\.kk\.karta-atlas-tyl \.kk-slowo\{display:inline-block;white-space:nowrap;word-break:normal;overflow-wrap:normal;hyphens:none/);
  assert.match(s,/\.kk\.karta-atlas \.kk-st>span em\{grid-column:1\/-1;[^}]*overflow-wrap:normal/);
  assert.match(s,/@container \(max-width:215px\)\{\.kk\.karta-atlas\.kk-pelna \.kk-st/);
  const album=fs.readFileSync('karty.html','utf8'),blind=fs.readFileSync('karta-w-ciemno.css','utf8');
  assert.match(album,/--w:min\(90vw,340px\)/);
  assert.doesNotMatch(album,/Math\.max\(165|Math\.max\(170/);
  assert.match(blind,/\.kwc-karta\{width:min\(90vw,340px\);flex:none/);
});
test('Długi wyraz korzysta z kroju Barlow, a rozmiar awaryjny zapobiega ucięciu do czasu załadowania fontu',async()=>{
  const {K,D}=await load();
  const g=D.g.find(g=>g.n==='Goczałkowice-Zdrój');assert.ok(g);
  const html=K.karta(g,{tryb:'pelna',rowna:true});
  const m=html.match(/--kk-nazwa-max:([\d.]+)cqw;--kk-nazwa-awaryjna:([\d.]+)cqw/);
  assert.ok(m);const normal=Number(m[1]),fallback=Number(m[2]);
  assert.ok(normal*318/100>=23&&normal*318/100<=28,'czytelny rozmiar na typowym telefonie');
  // z metryk fontów: Barlow Condensed 800 = 8.358em, Rubik 800 = 12.18em.
  for(const w of [120,220,318]){
    assert.ok(normal*w/100*8.36<w*.88,'Barlow mieści cały wyraz');
    assert.ok(fallback*w/100*12.18<w*.88,'Rubik mieści cały wyraz');
  }
  for(const g of D.g){
    const h=K.karta(g,{rowna:true});
    const v=h.match(/--kk-nazwa-max:([\d.]+)cqw;--kk-nazwa-awaryjna:([\d.]+)cqw/);
    assert.ok(v&&Number(v[1])>0&&Number(v[1])<=10.2&&Number(v[2])>0&&Number(v[2])<=10.2,g.n);
  }
  const s=fs.readFileSync('karty.js','utf8');
  assert.match(s,/faces\.length&&faces\.every/);
  assert.match(s,/html\.kk-font-barlow \.kk\{--kk-nazwa-rozmiar:var\(--kk-nazwa-max\)\}/);
});
test('Awers i rewers: nie ma klatki z dwiema widocznymi stronami, także na starym Androidzie',async()=>{
  const {K,D}=await load(),g=D.g.find(g=>g.n==='Katowice');assert.ok(g);
  for(const enc of [false,true]){
    const html=K.flipHTML(g,{tryb:'pelna',rowna:true},enc);
    assert.match(html,/data-strona="przod"/);
    assert.match(html,/<div class="kk-strona przod" aria-hidden="false">/);
    assert.match(html,/<div class="kk-strona tyl" hidden inert aria-hidden="true">/);
    const root=mockFlip(enc);
    assert.equal(K.odwrocKarte(root),true);assert.equal(root.dataset.strona,'tyl');
    assert.equal(root.front.hidden,true);assert.equal(root.front.inert,true);assert.equal(root.front.attrs['aria-hidden'],'true');
    assert.equal(root.back.hidden,false);assert.equal(root.back.inert,false);assert.equal(root.back.attrs['aria-hidden'],'false');
    assert.equal(K.odwrocKarte(root),false);assert.equal(root.dataset.strona,'przod');
    assert.equal(root.front.hidden,false);assert.equal(root.back.hidden,true);assert.equal(root.back.inert,true);
    if(enc)assert.equal(root.attrs['aria-pressed'],'false');
  }
  const css=fs.readFileSync('karty.js','utf8');
  assert.match(css,/\.kk-flip\{height:auto!important;perspective:none!important;transform:none!important/);
  assert.match(css,/\.kk-flip>\.kk-strona\{position:relative!important;inset:auto!important;transform:none!important/);
  assert.match(css,/\.kk-flip:not\(\[data-strona\]\)\.odwrocona>\.przod\{display:none!important;visibility:hidden!important;pointer-events:none!important/);
  assert.match(css,/\.kk-flip>\.kk-strona>\.kk\{width:100%!important;height:auto!important;aspect-ratio:auto!important;transform:none!important/);
  for(const file of ['karty.html','encyklopedia.html']){
    const s=fs.readFileSync(file,'utf8');
    assert.match(s,/Karty\.flipHTML\(g/);
    assert.match(s,/Karty\.odwrocKarte\(f(?:l)?\)/);
    assert.doesNotMatch(s,/rotateY\(|backface-visibility:hidden|style\.height=przod\(\)|fl\.style\.height/);
  }
  assert.match(css,/\.pk \.pk-karta\[hidden\],\.pk \.pk-dol\[hidden\]\{display:none!important/);
});
function mockFlip(enc=false){
  const root={dataset:{strona:'przod'},attrs:{role:enc?'button':null},classList:{toggle(){}},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}};
  let a=false,b=true;
  const make=(front)=>({attrs:{'aria-hidden':front?'false':'true'},inert:!front,get hidden(){return front?a:b},set hidden(v){if(front)a=v;else b=v;assert.ok(a||b,'ani jedna klatka z nakładającymi się stronami')},setAttribute(k,v){this.attrs[k]=v}});
  root.front=make(true);root.back=make(false);root.querySelector=s=>s.includes('przod')?root.front:root.back;
  return root;
}
test('Rzeczywista funkcja podglądu albumu: Katowice, obie strony i zamknięcie, bez zmian kolekcji',async()=>{
  const {K,D,local}=await load(),g=D.g.find(g=>g.n==='Katowice'),before=[...local];
  const root=mockFlip(),btn={attrs:{},setAttribute(k,v){this.attrs[k]=v},textContent:'',focus(){}};
  let closed=0,focused=0,restored=0;
  const wrap={inert:false},main={scrollTop:246};
  const close={focus(){focused++}};
  const node={attrs:{},isConnected:false,classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=v},
    remove(){this.isConnected=false;closed++},querySelector(s){return s==='.kk-flip'?root:s==='.odwroc'?btn:s==='.close-preview'?close:{};}};
  const ctx={Karty:{...K,holo(){},podepnijMapy(){},linki(){return ''}},
    document:{activeElement:{isConnected:true,focus(opts){assert.equal(opts.preventScroll,true);restored++}},querySelector(s){return s==='.wrap'?wrap:node.isConnected?node:null},createElement(){return node},body:{appendChild(n){n.isConnected=true}}},$:()=>main};
  const s=fs.readFileSync('karty.html','utf8');
  vm.createContext(ctx);vm.runInContext(s.slice(s.indexOf('function podglad('),s.indexOf('\nKarty.styl();',s.indexOf('function podglad(')))+'\nthis.podgladTest=podglad;',ctx);
  ctx.podgladTest(g,true,{postep:{}});assert.equal(focused,1);assert.equal(wrap.inert,true);main.scrollTop=0;
  assert.equal(node.attrs.role,'dialog');assert.match(node.innerHTML,/class="kk-strona tyl" hidden inert/);
  const klik={target:{closest(sel){return sel==='.odwroc'?btn:null;}}};
  node.onclick(klik);assert.equal(root.back.hidden,false);assert.equal(root.front.hidden,true);assert.equal(btn.attrs['aria-pressed'],'true');
  node.onclick(klik);assert.equal(root.back.hidden,true);assert.equal(root.front.hidden,false);
  const ovr={target:{closest(sel){return sel==='.kk-flip'||sel.includes('.kk-ovr')?{}:null;}}};
  node.onclick(ovr);assert.equal(root.dataset.strona,'przod');
  node.onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(closed,1);assert.equal(restored,1);assert.equal(node.isConnected,false);assert.equal(wrap.inert,false);assert.equal(main.scrollTop,246);
  assert.deepEqual([...local],before);
});
test('Kolekcjonerski rant i tablica nazwy: pięć różnych materiałów, bez ingerencji w zasady i lustrzane strony',async()=>{
 const {K,D}=await load(),css=fs.readFileSync('karty.js','utf8');
 const style=css.slice(css.indexOf('/* Kolekcja: drukowana karta'),css.indexOf('/* Wspólna bariera'));
 const palette=new Set(['#29483d']);
 for(const r of ['srebro','zloto','diament','legenda']){
   const rule=style.match(new RegExp('\\.kk\\.karta-atlas\\.r-'+r+',\\.kk\\.karta-atlas-tyl\\.r-'+r+'\\{[^}]*--plate:(#[0-9a-f]{6})'));
   assert.ok(rule,r);palette.add(rule[1]);
 }
 assert.equal(palette.size,5);
 assert.match(style,/padding-box,linear-gradient\(/);
 assert.match(style,/\.kk\.karta-atlas \.kk-tozsamosc\{[^}]*var\(--plate\)/);
 assert.match(style,/\.kk\.karta-atlas \.kk-pb\{position:absolute;top:auto;bottom:/);
 assert.doesNotMatch(style,/rotateY|preserve-3d|backface-visibility/);
 const g=D.g.find(g=>g.n==='Katowice');assert.ok(g);
 const f=K.karta(g,{tryb:'pelna',rowna:true}),b=K.tyl(g);
 assert.match(f,/karta-atlas kk-pelna r-zloto/);assert.match(b,/karta-atlas-tyl r-zloto/);
 assert.equal(keys(f).length,8);
});
test('Skrajne oceny: prawdziwe rangi bazowe, kierunki i rekordy; brak barw dla powierzchni i braków danych',async()=>{
 const {K,M,D}=await load();
 let plus=0,minus=0,neutral=0,bezrobocie=0,wsie=0;
 for(const g of D.g){
   const f=K.karta(g,{tryb:'pelna',rowna:true}),b=K.tyl(g),mini=K.karta(g,{rowna:true});
   const all=[...rows(f),...rows(b),...rows(mini)];
   for(const r of all){
     const score=g.oc[r.key],s=M.STATY.find(x=>x.k===r.key),rekord=g.rekordy.find(x=>x.k===r.key);
     let expected=null;
     if(r.key!=='powierzchnia'&&Number.isFinite(score)&&Number.isFinite(g[r.key])){
       if(score>=85)expected='plus';
       else if(score<=50)expected='minus';
       else if(rekord)expected=(rekord.dir==='max')!==(M.kier(s,g.grupa)==='o')?'plus':'minus';
     }
     if(expected){
       assert.match(r.html,new RegExp('kk-skraj-'+expected),g.n+': '+r.key);
       assert.match(r.html,expected==='plus'?/▲ Atut/:/▼ Słabość/);
       if(expected==='plus')plus++;else minus++;
       if(r.key==='bezrobocie_proc'&&score>=85&&g.bezrobocie_proc<=3)bezrobocie++;
       if(r.key==='gestosc'&&g.grupa==='wies'&&score>=85)wsie++;
     }else{
       assert.doesNotMatch(r.html,/kk-skraj-(plus|minus)/,g.n+': '+r.key);neutral++;
     }
   }
 }
 assert.ok(plus>1000&&minus>1000&&neutral>10000);assert.ok(bezrobocie>0&&wsie>0);
});
test('Karta w ciemno nie przekazuje wskazówek przez wygląd ani podpis nowych oznaczeń',async()=>{
 const {K,D}=await load();
 for(const g of D.g.filter(g=>g.ovr!=null).slice(0,40)){
   for(const k of ['ludnosc','bezrobocie_proc','lesistosc_proc']){
     const f=K.karta(g,{tryb:'pelna',ukryj:k,rowna:true,bezSzczegolow:true});
     assert.doesNotMatch(f,/kk-skraj-|Wysoka ocena bazowa|Niska ocena bazowa|▲ Atut|▼ Słabość|Odkryj ciekawostkę/);
   }
 }
});
test('Obie strony tej samej karty mają wspólne elementy i prawdziwą zachętę otwierającą ciekawostkę',async()=>{
 const {K,D}=await load();
 const g=D.g.find(g=>g.n==='Katowice');assert.ok(g);
 const f=K.karta(g,{tryb:'pelna',bezSzczegolow:true}),b=K.tyl(g);
 for(const html of [f,b]){
   for(const cl of ['kk-top','kk-hero','kk-lewa','kk-nazwa','kk-tozsamosc','kk-st','kk-rz','kk-ovr'])assert.ok(html.includes('class="'+cl+'"'),cl);
   assert.match(html,/class="kk-wst" data-c="2469011"/);
   assert.match(html,/CZY WIESZ, ŻE…/);assert.match(html,/Odkryj ciekawostkę/);
   assert.match(html,/class="kk-herb"/);assert.match(html,/#2463|#\d+/);
 }
 assert.match(b,/REWERS/);assert.match(b,/Ulepszenia karty/);assert.doesNotMatch(b,/class="kk-mapka"/);
 const s=fs.readFileSync('karty.js','utf8');
 assert.match(s,/\.kk-pb,\.kk-wst,\.kk-fakt/);
 assert.match(s,/ciekawostki\(b.dataset.c\)/);
});
