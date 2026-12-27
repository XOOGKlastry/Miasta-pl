const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const path=require("node:path"),http=require("node:http");
const root=path.resolve(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8"),html=read("statystyki.html"),P=require("../powtorka-model.js");

test("Jedna przewijana powierzchnia i panele o naturalnej wysokości",()=>{
  assert.match(html,/<main class="stats-page" aria-label="Statystyki nauki">/);
  assert.match(html,/\.app>main\.stats-page\{[^}]*min-height:0[^}]*overflow-y:auto[^}]*display:block/);
  assert.match(html,/\.stats-content\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(html,/\.kafle\{[^}]*repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html,/\.map-rodzaj\{[^}]*repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html,/#map\{[^}]*width:100%;height:clamp\(/);
  assert.doesNotMatch(html,/<div class="scroll">/);
  assert.doesNotMatch(html,/<section class="stage"/);
  assert.match(html,/@media\(max-width:359px\)\{/);
  assert.match(html,/overflow-wrap:anywhere/);
  assert.match(html,/map-rodzaj button\{[^}]*min-height:44px/);
  for(const id of ["chart","map","target","progress","book","trophy","settings","close","chevron"])assert.ok(html.includes('stat-icons.svg?v=1#'+id),id);
});

function fixture(data={},rest={}){
  const mem=new Map(Object.entries({"nauka-v1":JSON.stringify(data),...rest})),writes=[],ids=new Map(),storage={
    get length(){return mem.size},key(i){return [...mem.keys()][i]??null},getItem(k){return mem.get(k)??null},setItem(k,v){writes.push(k);mem.set(k,String(v));},removeItem(k){writes.push(k);mem.delete(k)}
  };
  const make=tag=>({tag,children:[],style:{},attrs:{},className:"",textContent:"",append(...nodes){for(const n of nodes)n.tag==="fragment"?this.children.push(...n.children):this.children.push(n);},replaceChildren(...nodes){this.children=[];this.append(...nodes);},setAttribute(k,v){this.attrs[k]=String(v);}});
  const get=id=>{if(!ids.has(id))ids.set(id,make("div"));return ids.get(id);},doc={createElement:make,createElementNS:(_,tag)=>make(tag),createDocumentFragment:()=>make("fragment"),createTextNode:textContent=>({tag:"#text",textContent}),getElementById:get};
  const u=(k,n)=>({k,n,label:n,full:n,woj:"śląskie",powiat:"powiat",lon:19,lat:50,f:{type:"Feature",geometry:{type:"Polygon",coordinates:[[[19,50],[20,50],[20,51],[19,50]]]}}});
  const pow=[u("2401","powiat testowy"),u("2402","drugi powiat")],gminy=[u("2401012","gmina testowa")];
  const ZP={$:get,fmt:String,nauka:()=>data,statystyki(kind){
    let ok=0,no=0,dobrze=0,srednio=0,slabo=0;for(const [k,r] of Object.entries(data)){if(kind&&!k.startsWith(kind+":"))continue;ok+=r.ok;no+=r.no;if(r.no>r.ok)slabo++;else if(r.ok-r.no>=2)dobrze++;else srednio++;}return {ok,no,dobrze,srednio,slabo};
  },loadPowiaty:async()=>pow,loadGminy:async()=>gminy,projection:()=>({H:500,path:()=>"M0 0L1 1L0 1Z"}),opanowane:(k,id)=>data[k+":"+id]?"slabo":"nowe",fitViewport(){},registerSW(){}};
  const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
  vm.runInNewContext(script,{ZP,Powtorka:P,localStorage:storage,document:doc,location:{reload(){}},confirm:()=>false});
  return {get,mem,writes};
}
const txt=e=>(e.textContent||"")+(e.children||[]).map(txt).join("");
const flush=()=>new Promise(r=>setImmediate(r));
test("Prawdziwe liczniki, rekordy, kategorie oraz powtórki – odczyt danych bez zmiany nagród",async()=>{
  const f=fixture({"powiat:2401":{ok:1,no:4},"powiat:2402":{ok:4,no:0},"gmina:2401012":{ok:0,no:2}},{"dzis-seria":'{"n":7}',"pl-best-abc":"25","pl-best-def":"42","karty-zetony":"17"});await flush();
  const ks=f.get("kafle").children;
  assert.equal(ks.length,4);assert.deepEqual(ks.map(e=>e.children[1].textContent),["11","45%","1","7"]);
  assert.match(txt(ks[1]),/5 poprawnych/);
  const rec=f.get("rekordy").children;assert.equal(rec.length,14);
  assert.equal(rec[0].href,"miasta.html");assert.equal(rec[0].children[2].textContent,"42");
  assert.match(txt(f.get("katego")),/1 z 2 umiem/);assert.match(txt(f.get("katego")),/1 mylę/);
  assert(f.get("powtorki").children.some(e=>e.href?.includes("kod=2401012")));
  assert(f.get("myle").children.some(e=>e.href?.includes("kod=2401")));
  assert(f.get("map").children.some(e=>e.attrs.href?.includes("kod=2401")));
  await f.get("map-gmina").onclick();
  assert.equal(f.get("map-gmina").attrs["aria-pressed"],"true");
  assert(f.get("map").children.some(e=>e.attrs.href?.includes("kod=2401012")));
  assert.equal(f.mem.get("karty-zetony"),"17");assert.equal(f.writes.length,0);
});
test("Bez odpowiedzi nie pokazuje zmyślonego procentu ani błędów",async()=>{
  const f=fixture();await flush();
  assert.deepEqual(f.get("kafle").children.map(e=>e.children[1].textContent),["0","–","0","0"]);
  assert.match(txt(f.get("kafle").children[1]),/Brak odpowiedzi/);
  assert.match(txt(f.get("katego")),/Zagraj/);
  assert.match(txt(f.get("myle")),/Na razie bez pomyłek/);
  assert.equal(f.get("map").children.filter(e=>e.attrs.href).length,0);
  assert.equal(f.writes.length,0);
});

/* Browser optional: node --test tests/stats-ui.test.cjs wykonuje te asercje,
   jeśli Playwright i działający Chromium są dostępne. Nie pobiera przeglądarki. */
test("Chromium: widok 320/360 px i desktop bez przepełnień i dostępne wszystkie panele",async t=>{
  let chromium;try{chromium=require("playwright").chromium}catch(_){t.skip("Brak Playwright");return;}
  let b;
  try{const exe=process.env.STATS_CHROMIUM; b=await chromium.launch({headless:true,...(exe?{executablePath:exe}:{}),args:["--no-sandbox","--disable-dev-shm-usage"]});}catch(_){t.skip("Brak działającego Chromium");return;}
  const server=http.createServer((req,res)=>{
    const p=new URL(req.url,"http://127.0.0.1").pathname,rel=p.slice(1);
    if(!rel||rel.includes("..")){res.writeHead(404);return res.end();}
    const f=path.join(root,rel);fs.readFile(f,(e,data)=>{if(e){res.writeHead(404);return res.end()}const ext=path.extname(f);res.setHeader("Content-Type",{".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json"}[ext]||"application/octet-stream");res.end(data);});
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  try{
    for(const width of [320,360,1280]){
      const page=await b.newPage({viewport:{width,height:640}});const errors=[];page.on("pageerror",e=>errors.push(e.message));
      await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:")?r.continue():r.abort());
      await page.addInitScript(()=>{localStorage.setItem("nauka-v1",JSON.stringify({"powiat:2401":{ok:1,no:4},"gmina:2477011":{ok:0,no:2},"gmina:2469011":{ok:5,no:1},"gmina:2410022":{ok:1,no:1}}));});
      await page.goto("http://127.0.0.1:"+server.address().port+"/statystyki.html");
      await page.waitForFunction(()=>document.querySelectorAll("#kafle .kafel").length===4&&document.querySelector("#map path"));
      const layout=await page.evaluate(()=>{
        const main=document.querySelector(".stats-page");
        return {mainScroll:main.scrollHeight>main.clientHeight,overflow:[main,...document.querySelectorAll(".stats-panel,.kafle,.powtorka-link,.rekord-link")].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className),bottom:document.querySelector("#clearBtn").getBoundingClientRect().bottom};
      });
      if(width<1000)assert.equal(layout.mainScroll,true,width+" px: jeden scroll");assert.deepEqual(layout.overflow,[],width+" px");
      assert.equal(await page.locator("#map path").count(),380);
      await page.locator("#map-gmina").click();await page.waitForFunction(()=>document.querySelector("#map a[href*='rodzaj=gmina']"));
      assert.equal(await page.locator("#map path").count(),2479);
      assert.equal(await page.locator("#map").getAttribute("data-kind"),"gmina");
      assert.equal(await page.locator("#map path.nowe").first().evaluate(e=>getComputedStyle(e).strokeWidth),"0.1px");
      const link=page.locator("#map a[href*='kod=2477011']");
      assert.equal(await link.locator("path").getAttribute("class"),"slabo");
      assert.match(await link.getAttribute("aria-label"),/Mylę/);
      assert.equal(await page.locator("#map a[href*='kod=2469011'] path").getAttribute("class"),"dobrze");
      assert.equal(await page.locator("#map a[href*='kod=2410022'] path").getAttribute("class"),"srednio");
      if(process.env.STATS_SCREEN)await page.locator(".stats-map").screenshot({path:process.env.STATS_SCREEN+"-"+width+".png"});
      await page.locator("#clearBtn").scrollIntoViewIfNeeded();assert(await page.locator("#clearBtn").isVisible());assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await b.close();await new Promise(r=>server.close(r));}
});
