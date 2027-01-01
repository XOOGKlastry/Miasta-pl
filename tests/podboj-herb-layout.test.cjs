const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('Herb w Wyzwaniach ma własną, określoną przez scenę ramę, niezależną od rozmiaru grafiki',()=>{
 const html=read('wyzwanie.html');
 const rule=html.match(/#herbImg\{([^}]+)\}/)?.[1];
 assert.ok(rule);
 for(const declaration of ['position:absolute','grid-area:auto','inset:0','margin:auto','width:auto','height:auto','max-width:72%','max-height:86%','object-fit:contain'])assert.ok(rule.split(';').includes(declaration),declaration);
 assert.match(html,/function rundaH\(q\)\{[\s\S]*?\$\("herbImg"\)\.src=q\.c\.img/);
 assert.match(read('sw.js'),/polskoznawca-v170-miasta-krolestw/);
});

// PZ_PODBOJ_HERB_BROWSER=1 PZ_CHROMIUM=/tmp/chromium PZ_PODBOJ_URL=http://127.0.0.1:18743/wyzwanie.html node --test tests/podboj-herb-layout.test.cjs
test('Podbój w Chromium: rzeczywiste pytania i herby w całości na niskich ekranach, także po odpowiedzi',{skip:process.env.PZ_PODBOJ_HERB_BROWSER!=='1'},async()=>{
 const {chromium}=require('playwright');
 const base=process.env.PZ_PODBOJ_URL||'http://127.0.0.1:18743/wyzwanie.html',origin=new URL(base).origin;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PZ_CHROMIUM?{executablePath:process.env.PZ_CHROMIUM}:{})});
 const viewports=[[320,568,'2477','Tychy'],[360,640,'2477','Tychy'],[390,740,'2477','Tychy'],[390,844,'1465','Warszawa'],[360,480,'2461','Bielsko-Biała'],[1280,720,'1465','Warszawa']];
 try{
  for(const [width,height,k,name] of viewports){
   const context=await browser.newContext({viewport:{width,height},isMobile:width<1000,deviceScaleFactor:1,hasTouch:width<1000,reducedMotion:'reduce',serviceWorkers:'block'});
   try{
    const page=await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    // Dane i prawdziwe herby z lokalnej kopii; żadna próba ani punkt nie trafia do sieci.
    await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const address=new URL(base);address.search=new URLSearchParams({tryb:'podboj',proba:'regresja-herb-'+width+'-'+height,k,seed:'initial'});
    await page.goto(address.toString());await page.locator('#zaczynam:not(:disabled)').waitFor();
    const seed=await page.evaluate(({k,name})=>{for(let i=0;i<200;i++){const s='herb-'+i,q=PodbojPytania.zestaw(D,k,ZP.seeded('podboj-'+s));if(q[0]?.t==='h'&&q[0].c.n===name)return s;}},{k,name});
    assert.ok(seed,'Brak deterministycznego pytania o '+name);
    address.searchParams.set('seed',seed);
    await page.goto(address.toString());await page.locator('#zaczynam:not(:disabled)').waitFor();
    await page.locator('#zaczynam').click();await page.locator('#herbImg:not(.hidden)').waitFor();
    await page.waitForFunction(()=>{const i=document.getElementById('herbImg');return i.complete&&i.naturalWidth>0;});
    const measure=()=>page.evaluate(()=>{
     const img=document.getElementById('herbImg'),stage=document.getElementById('stage'),a=document.getElementById('answers');
     const i=img.getBoundingClientRect(),s=stage.getBoundingClientRect(),answers=a.getBoundingClientRect();
     return {i:i.toJSON(),s:s.toJSON(),answers:answers.toJSON(),natural:img.naturalWidth/img.naturalHeight,stageScroll:stage.scrollHeight,stageClient:stage.clientHeight,overflowX:document.documentElement.scrollWidth>innerWidth};
    });
    const check=({i,s,answers,natural,stageScroll,stageClient,overflowX})=>{
     const label=width+'×'+height+' '+name;
     assert.ok(i.width>40&&i.height>40,label+' herb nie może zniknąć');
     assert.ok(i.left>=s.left&&i.top>=s.top&&i.right<=s.right&&i.bottom<=s.bottom,label+' pełny herb w ramie');
     assert.ok(Math.abs(i.width/i.height-natural)<.02,label+' proporcje herbu');
     assert.ok(stageScroll<=stageClient+1,label+' brak ukrytego nadmiaru treści');
     assert.ok(answers.top>=s.bottom||answers.left>=s.right,label+' odpowiedzi nie zasłaniają sceny');
     assert.equal(overflowX,false,label+' brak przewijania w poziomie');
    };
    check(await measure());
    await page.locator('#answers button').filter({hasText:new RegExp('^'+name+'$')}).click();
    await page.locator('#feedback:not(.hidden)').waitFor();
    check(await measure());
    const progress=await page.evaluate(key=>JSON.parse(localStorage.getItem('podboj-proba-'+key)).res,'regresja-herb-'+width+'-'+height);
    assert.deepEqual(progress,[{t:'h',pts:1000}]);
    await page.locator('#nextBtn').scrollIntoViewIfNeeded();
    assert.ok(await page.locator('#nextBtn').isVisible(),'Dalej osiągalne');
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
});
