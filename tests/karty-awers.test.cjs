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
