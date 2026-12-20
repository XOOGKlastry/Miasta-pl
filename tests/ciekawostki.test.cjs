/* Ciekawostki na kartach: pliki z mapapolski.com i miejsce na karcie. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const NAG=json('fakty-karty.json'),GMINY=json('baza.json').gminy.filter(g=>/[123]$/.test(g.k));
test('Prawie każda gmina ma nagłówek, a pełne teksty mają źródło',()=>{
  assert.ok(Object.keys(NAG).length>=GMINY.length*.95);
  const pelne=Object.assign({},...fs.readdirSync('fakty').map(f=>json('fakty/'+f)));
  assert.equal(Object.keys(pelne).length,Object.keys(NAG).length);
  for(const [k,n] of Object.entries(NAG)){
    const l=pelne[k];assert.ok(l&&l.length>=1&&l.length<=3,k);assert.equal(l[0].n,n,k);
    for(const f of l){assert.match(f.link,/^https?:\/\//,k);assert.ok(f.t.length>10&&f.t.length<=310,k);assert.ok(f.etykieta,k);}
  }
});
test('Pasek z ciekawostką nie zdradza gminy na karcie w ciemno i jest tylko na dużej karcie',()=>{
  const s=fs.readFileSync('karty.js','utf8');
  assert.match(s,/ot&&pelna&&!o\.ukryj&&!o\.rowna&&naglowekFaktu/);
});
test('Każdy ekran gry ma układ na komputer, zapis postępu i wpis w pamięci offline',()=>{
  const sw=fs.readFileSync('sw.js','utf8');
  for(const f of ['index','gry','karty','profil','ranking','codzienne','herb','gdzie','wyzwanie','tablice','podboj','trasa','encyklopedia']){
    const s=fs.readFileSync(f+'.html','utf8');
    assert.match(s,/komputer\.css\?v=/,f);assert.match(s,/postep\.js\?v=/,f);assert.match(s,/<body[^>]*class="ekran-/,f);
  }
  for(const p of ['postep.js?v=1','komputer.css?v=2','naglowek.css?v=3','start.js?v=1','fakty-karty.json','online.js?v=11'])assert.ok(sw.includes('./'+p),p);
  const css=fs.readFileSync('komputer.css','utf8');
  assert.equal(css.slice(0,css.indexOf('@media')).includes('.wrap{'),false,'telefon bez zmian');
});

test('Nic nie skacze: nagłówek i motyw są w HTML, a plik ma jedną wersję w całej grze',()=>{
  const ekrany=fs.readdirSync('.').filter(f=>f.endsWith('.html')&&/class="ekran-/.test(fs.readFileSync(f,'utf8')));
  assert.ok(ekrany.length>=28);
  for(const f of ekrany){
    const s=fs.readFileSync(f,'utf8');
    assert.match(s,/start\.js\?v=/,f);assert.match(s,/naglowek\.css\?v=/,f);assert.match(s,/przejscie\.js\?v=/,f);
    if(s.includes('wspolne.css?v='))assert.match(s,/<html lang="pl" class="plansza">/,f);
    if(f!=='tablice.html')assert.match(s,/class="zp-mapa"[^>]*mapapolski/,f);
    if(s.includes('nav class="dol"'))assert.match(s,/data-n="mapa"/,f);
  }
  // środek ekranu odsłania start.js; na telefonie wynik wchodzi w miejsce pola do wpisywania
  assert.match(fs.readFileSync('naglowek.css','utf8'),/html\.zp-start [^{]*main[^{]*\{visibility:hidden\}/);
  assert.match(fs.readFileSync('start.js','utf8'),/classList\.remove\("zp-start"\)/);
  assert.match(fs.readFileSync('wspolne.css','utf8'),/\.app main>\.feedback\{height:var\(--dol\)/);
  // pliki z ?v= są brane z pamięci telefonu bez pytania serwera, więc dwie różne wersje oznaczałyby starą kopię
  const wersje=new Map();
  for(const f of fs.readdirSync('.').filter(f=>/\.(html|js|css)$/.test(f)))
    for(const [,p,v] of fs.readFileSync(f,'utf8').matchAll(/(?<![\w-])([a-z][\w-]*\.(?:js|css))\?v=(\d+)/g)){
      if(wersje.has(p))assert.equal(v,wersje.get(p),p+' w '+f);else wersje.set(p,v);
    }
});

test('Instalacja: gra ma własny identyfikator i tylko ikony PNG',()=>{
  // id liczy się od domeny, nie od folderu: "./" dawało ten sam identyfikator grze, wersji testowej i mapie,
  // więc po instalacji jednej pozostałych nie dało się już zainstalować. Bez id liczy się start_url.
  const m=json('manifest.webmanifest');
  assert.equal(m.id,undefined);assert.equal(m.start_url,'./index.html');
  assert.ok(m.icons.every(i=>i.type==='image/png'));assert.ok(m.icons.some(i=>i.purpose==='maskable'));
  const sw=fs.readFileSync('sw.js','utf8');
  for(const f of ['index.html','profil.html','logowanie.html'])assert.match(fs.readFileSync(f,'utf8'),/instaluj\.js\?v=2"/,f);
  assert.ok(sw.includes('./instaluj.js?v=2'));
});
