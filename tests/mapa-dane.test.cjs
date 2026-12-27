/* Dane z polskiatlas.pl i gra „Więcej czy mniej?” na wskaźnikach gmin. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={window:{},fetch:async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('mapa-dane.json','utf8'))})};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('mapa-dane.js','utf8'),ctx);
const M=ctx.window.MapaDane,D=M.przyjmij(JSON.parse(fs.readFileSync('mapa-dane.json','utf8')));
const baza=JSON.parse(fs.readFileSync('baza.json','utf8'));
const ziarno=s=>()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};

test('Plik danych: te same gminy co w grze, pełne opisy, pokrycie co najmniej 90%',()=>{
  const kody=baza.gminy.map(g=>g.k).filter(k=>/[123]$/.test(k)).sort();
  assert.deepEqual([...D.gminy],kody);
  assert.equal(new Set(D.wskazniki.map(w=>w.k)).size,D.wskazniki.length);
  for(const w of D.wskazniki){
    for(const pole of ['k','n','p','j','d','zrodlo'])assert.ok(w[pole],w.k+': '+pole);
    assert.ok(D.dzialy[w.d],w.k);assert.ok(w.rok>=2020&&w.rok<=2100,w.k);assert.match(w.p,/\?$/);
    assert.equal(w.v.length,kody.length);
    assert.ok(w.v.filter(v=>v!==null).length>=.9*kody.length,w.k);
    assert.ok(w.v.every(v=>v===null||Number.isFinite(v)),w.k);
  }
  for(const d of Object.keys(D.dzialy))assert.ok(D.wskazniki.filter(w=>w.gra&&w.d===d).length>=3,'za mało pytań w dziale '+d);
});
test('Brak danych nie staje się zerem, nieznana gmina nie ma wskaźników',()=>{
  assert.equal(M.tekst(D.wskazniki[0],null),'brak danych');
  assert.equal(M.gmina('0000000').length,0);
  assert.ok(M.gmina('2478011').every(x=>x.v!==null));
});
test('Wartości z jednostką: odmiana lat i dni, znak zmiany, spacje w tysiącach',()=>{
  const w=k=>D.wskazniki.find(x=>x.k===k),t=(k,v)=>M.tekst(w(k),v).replace(/\s/g,' ');
  assert.equal(t('wojt_lata',1),'1 rok');assert.equal(t('wojt_lata',2),'2 lata');assert.equal(t('wojt_lata',12),'12 lat');assert.equal(t('wojt_lata',22),'22 lata');
  assert.equal(t('imgw_upal',1),'1 dzień');assert.equal(t('imgw_upal',9),'9 dni');
  assert.equal(t('ludnosc_zmiana_1995',12.5),'+12,5%');assert.equal(t('mf_dlug_os',7312),'7 312 zł');assert.equal(t('usl_inpost',67),'67');
});
test('Źródło jest krótkie i ma rok, adres mapy prowadzi do gminy',()=>{
  for(const w of D.wskazniki){const z=M.zrodlo(w);assert.ok(z.length<=45,z);assert.match(z,/, \d{4}$/);}
  assert.match(M.adres('2478011'),/plots\/\?q=2478011/);
});
test('Więcej czy mniej: para ma zawsze różne wartości na ekranie, a dłuższa seria daje bliższe pary',()=>{
  const lista=D.gminy.map(k=>({k})),los=ziarno(7);
  for(const w of D.wskazniki.filter(x=>x.gra)){
    const poz=M.pozycje(w,lista),odl={0:[],20:[]};
    for(const seria of [0,20])for(let i=0;i<60;i++){
      const a=lista[Math.floor(los()*lista.length)];if(!poz.has(a.k))continue;
      const b=M.rywal(w,a,lista,new Set([a.k]),seria,poz,los);assert.ok(b,w.k);
      assert.notEqual(M.tekst(w,M.wartosc(w,a.k)),M.tekst(w,M.wartosc(w,b.k)),w.k);
      odl[seria].push(Math.abs(poz.get(a.k)-poz.get(b.k)));
    }
    const sr=l=>l.reduce((x,y)=>x+y,0)/l.length;assert.ok(sr(odl[20])<sr(odl[0]),w.k);
  }
});
test('Maskotka ma źrenice w każdej minie, a wszystkie rysunki kulki mają oczy',()=>{
  const c={window:{},document:{readyState:'complete',addEventListener(){},querySelectorAll:()=>[]},setTimeout(){}};vm.createContext(c);vm.runInContext(fs.readFileSync('polandball.js','utf8'),c);
  for(const m of ['zwykla','radosc','smutek','zdziwienie','mrugniecie',undefined])assert.match(c.window.PB.svg(m),/fill="#1D140A"/,String(m));
  for(const p of ['icon.svg','kulka.svg','przejscie.js'])assert.match(fs.readFileSync(p,'utf8'),/#1D140A/,p);
  for(const p of ['karty.html','memory.html'])assert.match(fs.readFileSync(p,'utf8'),/src="kulka.svg"/,p);
  assert.match(fs.readFileSync('karty.js','utf8'),/\(PB\.gracz\|\|PB\.svg\)\("zwykla"\)/);
  assert.match(c.window.PB.gracz("zwykla"),/fill="#1D140A"/);
});
test('Pojedynek na jednym telefonie oddaje kolej drugiemu graczowi',()=>{
  // to wywołanie raz już zniknęło i pojedynek kończył się po pierwszym graczu
  assert.match(fs.readFileSync('wspolne.js','utf8'),/if\(POJ\)\{setTimeout\(koniecRundyPoj,\d+\);return;\}/);
});
test('Strony: opis, ikona i tytuł z nazwą gry; pliki z pamięci offline istnieją',()=>{
  for(const p of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){
    const s=fs.readFileSync(p,'utf8');if(/name="robots" content="noindex"/.test(s))continue;
    assert.match(s,/<meta name="description" content="[^"]{20,}"/,p);assert.match(s,/rel="icon"/,p);assert.match(s,/<title>[^<]*Polski Atlas: The Game[^<]*<\/title>/,p);
  }
  const zasoby=fs.readFileSync('sw.js','utf8').match(/const ASSETS = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g).map(x=>x.slice(1,-1).split('?')[0]);
  for(const z of zasoby)if(z!=='./')assert.ok(fs.existsSync(z),z);
});
