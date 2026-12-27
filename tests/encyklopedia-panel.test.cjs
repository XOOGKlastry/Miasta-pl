const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const enc=fs.readFileSync('encyklopedia.html','utf8'),B=JSON.parse(fs.readFileSync('baza.json','utf8'));
test('Jeden panel dla wszystkich 66 miast na prawach powiatu; zwykłe powiaty i województwa bez wymyślonych kart',()=>{
  const idx=Object.assign({},...B.powiaty.map(x=>({['p'+x.k]:{...x,rodzaj:'p'}})),...B.gminy.map(x=>({['g'+x.k]:{...x,rodzaj:'g'}})));
  const ctx=vm.createContext({IDX:idx,ZP:{norm:x=>x.toLowerCase()}});
  vm.runInContext(enc.slice(enc.indexOf('function jedenPanel('),enc.indexOf('function opis(')),ctx);
  const city=B.powiaty.filter(x=>x.typ==='miasto na prawach powiatu');assert.equal(city.length,66);
  for(const x of city)assert.equal(ctx.jedenPanel('p'+x.k),'g'+x.k+'011',x.n);
  for(const x of B.powiaty.filter(x=>x.typ!=='miasto na prawach powiatu'))assert.equal(ctx.jedenPanel('p'+x.k),'p'+x.k);
  assert.equal(ctx.jedenPanel('w24'),'w24');assert.equal(ctx.jedenPanel('g2410012'),'g2410012');
  delete idx.g2477011;assert.equal(ctx.jedenPanel('p2477'),'p2477','brak dokładnej karty nie może wskazać innej gminy');
});
test('Panel admina usunięty z dwóch głównych wejść; plik i logika admina nadal istnieją',()=>{
  for(const file of ['profil.html','statystyki.html'])assert.doesNotMatch(fs.readFileSync(file,'utf8'),/href="admin\.html"|adminLink/);
  assert.ok(fs.existsSync('admin.html'));assert.match(fs.readFileSync('przeglad.html','utf8'),/admin\.html/);
});
test('Każdy przycisk mapy w encyklopedii i informacjach ma oryginalny znak Atlasu',()=>{
  for(const f of ['encyklopedia.html','informacje.html']){
    const s=fs.readFileSync(f,'utf8');
    for(const a of s.matchAll(/<a\b[^>]*data-przejscie="#306078"[^>]*>[\s\S]*?<\/a>/g))assert.match(a[0],/mapapolski\.svg\?v=1/,f);
  }
  assert.match(enc,/otwarteID!==id/);assert.match(enc,/id=jedenPanel\(id\)/);
});
// PZ_ENCY_BROWSER=1 PZ_CHROMIUM=/tmp/chromium PZ_ENCY_URL=http://127.0.0.1:8894 node --test tests/encyklopedia-panel.test.cjs
test('Chromium: miasto-powiat i gmina otwierają identyczny awers/rewers; dane i zwykłe powiaty dostępne', {skip:process.env.PZ_ENCY_BROWSER!=='1'},async()=>{
  const {chromium}=require('playwright');
  const browser=await chromium.launch({executablePath:process.env.PZ_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{for(const width of [320,390,1280]){
    const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),origin=process.env.PZ_ENCY_URL||'http://127.0.0.1:8894',errors=[];
    page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const base=origin+'/encyklopedia.html';
    for(const id of ['p2477','g2477011','p2469','g2410012']){
      const canonical={p2477:'g2477011',g2477011:'g2477011',p2469:'g2469011',g2410012:'g2410012'}[id];
      await page.goto(base+'#'+id);await page.locator('#encKarta .enc-flip').waitFor();
      assert.equal(new URL(page.url()).hash,'#'+canonical);
      assert.equal(await page.locator('#encKarta .kk-strona.przod .kk').getAttribute('data-k'),canonical.slice(1));
      assert.equal(await page.locator('.tytul-gminy.z-karta h2').textContent(),'Dane i położenie');
      assert.equal(await page.locator('#encKarta .kk-strona.tyl').isVisible(),false);
      await page.locator('.enc-flip').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#encKarta .kk-strona.tyl').isVisible(),true);assert.equal(await page.locator('#encKarta .kk-strona.przod').isVisible(),false);
      await page.keyboard.press('Enter');assert.equal(await page.locator('#encKarta .kk-strona.przod').isVisible(),true);
      assert.ok(await page.locator('.enc-mapa').getAttribute('href').then(x=>x.includes('q='+canonical.slice(1))));
      await page.locator('#zMapy h3').waitFor({state:'attached'});assert.match(await page.locator('#zMapy h3').textContent(),/Więcej o gminie/);
      assert.ok(await page.locator('#karta').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      if(process.env.PZ_ENCY_SCREEN&&id==='p2477')await page.locator('#encKarta').screenshot({path:process.env.PZ_ENCY_SCREEN+'-'+width+'.png'});
    }
    await page.goto(base+'#p2410');await page.locator('#encKarty .kk').first().waitFor();assert.equal(new URL(page.url()).hash,'#p2410');assert.ok(await page.locator('#encKarty .kk').count()>1);assert.equal(await page.locator('h2').last().textContent(),'pszczyński');
    await page.locator('#encKarty .kk[data-k="2410012"]').click();await page.locator('#encKarta .enc-flip').waitFor();assert.equal(new URL(page.url()).hash,'#g2410012');
    await page.goto(base+'#w24');await page.locator('#dzieci .chipy a').first().waitFor();assert.ok(await page.locator('#dzieci .chipy a').count()>1);assert.equal(await page.locator('#encKarta').count(),0);
    assert.deepEqual(errors,[]);await context.close();
  }}finally{await browser.close();}
});
