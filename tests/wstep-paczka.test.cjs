const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
async function setup({forbidReads=true}={}){
 const local=new Map([["karty-zasady","4"],["nauka-v1",'{"kontur:2477011":{"ok":40}}'],["karty-paczki",'["2477011"]']]),reads=[],writes=[];
 const context={window:{},document:{addEventListener(){}},localStorage:{getItem(k){reads.push(k);if(forbidReads)throw Error("Próba odczytu postępu "+k);return local.get(k)||null;},setItem(k,v){writes.push([k,v]);throw Error("Próba zapisu postępu "+k);}},setTimeout,fetch:async u=>({ok:fs.existsSync(u),json:async()=>JSON.parse(fs.readFileSync(u,"utf8"))})};
 vm.createContext(context);
 vm.runInContext(fs.readFileSync("karty.js","utf8"),context);
 vm.runInContext(fs.readFileSync("wstep-paczka.js","utf8"),context);
 const K=context.window.Karty,P=context.window.WstepPaczka,D=await K.zaladuj();
 return {K,P,D,context,reads,writes};
}
const keys=html=>[...html.matchAll(/<span data-k="([^"]+)"/g)].map(m=>m[1]);
test("Otwarta paczka zawiera realne gminy i dane z aktualnego modelu, bez losowania i dostępu do zbiorów gracza",async()=>{
 const {K,P,D,reads,writes}=await setup();
 const c=P.cards(D);assert.equal(c.length,2);
 assert.deepEqual(Array.from(c,g=>g.n),["Tychy","Katowice"]);
 assert.ok(c.every(g=>K.DROP.zwykla.some(([rz,w])=>rz===g.rz&&w>0)));
 assert.equal(K.KART_W_PACZCE.zwykla,c.length);
 const h=P.cardsHTML(K,D);
 assert.equal((h.match(/class="zt-pack-choice"/g)||[]).length,2);
 assert.match(h,/Dane i oceny bazowe:/);
 for(const g of c){
  assert.ok(h.includes('data-pack-open="'+g.k+'"'));
  assert.ok(h.includes(K.wartosc(g,"ludnosc")));
  assert.ok(h.includes('aria-label="OVR '+g.ovr+'"'));
  assert.ok(h.includes('r-'+g.rz));
 }
 assert.doesNotMatch(h,/data-ovr=|data-c=|data-nb=|Ulepszenia karty|hologram/);
 assert.deepEqual(reads,[]);assert.deepEqual(writes,[]);
 assert.match(P.render(),/data-pack-stage/);
 assert.match(P.render(),/data-pack-result hidden/);
 assert.match(P.render(),/data-pack-detail[^>]*hidden/);
});
test("Awers i rewers demonstracji pokazują wszystkie aktualne aktywne wskaźniki i tę samą bazową ocenę OVR",async()=>{
 const {K,P,D,reads,writes}=await setup();
 for(const g of P.cards(D)){
  const front=K.karta(g,{tryb:"pelna",rowna:true,pokaz:true,bezSzczegolow:true}),rear=K.tyl(g,{rowna:true,pokaz:true});
  assert.equal(keys(front).length,8);
  const all=K.STATY.filter(s=>!s.info&&!(D.meta.wstrzymane||[]).includes(s.k)).map(s=>s.k).sort();
  assert.deepEqual([...keys(front),...keys(rear)].sort(),Array.from(all));
  for(const s of keys(rear))assert.ok(rear.includes(K.wartosc(g,s)));
  for(const face of [front,rear]){
   assert.ok(face.includes('aria-label="OVR '+g.ovr+'"'));
   assert.ok(face.includes('class="kk-mapka" data-m="'+g.k+'"'));
   assert.doesNotMatch(face,/data-ovr=|data-c=|data-nb=|Ulepszenia karty|hologram|Premia <strong>/);
  }
  const h=P.detailHTML(K,g);
  assert.match(h,/<div class="kk-strona przod" aria-hidden="false">/);
  assert.match(h,/<div class="kk-strona tyl" hidden inert aria-hidden="true">/);
  assert.match(h,/data-pack-face="przod" aria-pressed="true"/);
  assert.match(h,/data-pack-face="tyl" aria-pressed="false"/);
 }
 assert.deepEqual(reads,[]);assert.deepEqual(writes,[]);
});
test("Normalna karta gracza nadal pokazuje jego premię, rekordy i ulepszenia (demonstracja nie ingeruje w zwykły renderer)",async()=>{
 const {K,P,D,writes}=await setup({forbidReads:false});
 const g=P.cards(D)[0],h=K.tyl(g);
 assert.match(h,/Ulepszenia karty/);
 assert.match(h,/data-ovr="/);
 assert.match(h,/Premia <strong>\+4/);
 const plain=K.tyl(g,{rowna:true,pokaz:true});
 assert.match(plain,new RegExp('aria-label="OVR '+g.ovr+'"'));
 assert.doesNotMatch(plain,/Ulepszenia karty|data-ovr=/);
 assert.deepEqual(writes,[]);
});
function stubEl(extra={}){
 return {hidden:false,inert:false,isConnected:true,innerHTML:"",textContent:"",attrs:{},dataset:{},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k]??null;},querySelector(){return null;},querySelectorAll(){return[];},focus(){this.focused=true;},...extra};
}
test("Montowanie jest idempotentne, wybór karty i obie strony działają bez ponownego otwierania paczki",async()=>{
 const {K,P,D,context,reads,writes}=await setup();
 context.window.matchMedia=()=>({matches:true});context.document.readyState="complete";
 let requests=0;K.styl=()=>{};K.geometrie=()=>Promise.resolve();K.podepnijMapy=()=>{};
 K.zaladuj=async()=>{requests++;return D;};
 const front=stubEl(),rear=stubEl({hidden:true,inert:true});
 const flip=stubEl({dataset:{strona:"przod"},attrs:{role:"button"},classList:{contains:k=>k==="kk-flip",toggle(){}},querySelector:s=>s.includes("przod")?front:rear});
 const a=stubEl({dataset:{packFace:"przod"}}),b=stubEl({dataset:{packFace:"tyl"}}),backBtn=stubEl();
 const result=stubEl(),status=stubEl(),stage=stubEl(),detail=stubEl({querySelector:s=>s===".kk-flip"?flip:s==="[data-pack-back]"?backBtn:null,querySelectorAll:s=>s==="[data-pack-face]"?[a,b]:[]});
 const handlers=[];
 const root=stubEl({contains:()=>true,querySelector:s=>({"[data-pack-stage]":stage,"[data-pack-loading]":status,"[data-pack-result]":result,"[data-pack-detail]":detail})[s],addEventListener(type,f){handlers.push({type,f});}});
 const deck={querySelector:()=>root};
 P.mount(deck);P.mount(deck);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(requests,1);assert.equal(handlers.length,2);
 assert.equal(stage.hidden,true);assert.equal(status.hidden,true);assert.equal(result.hidden,false);assert.equal(detail.hidden,true);
 const click=handlers.find(x=>x.type==="click").f;
 const choose=(attr,ds)=>click({target:{closest:()=>({dataset:ds,hasAttribute:k=>k===attr,classList:{contains:()=>false}})},stopPropagation(){}});
 choose("data-pack-open",{packOpen:"2477011"});
 assert.equal(result.hidden,true);assert.equal(detail.hidden,false);assert.ok(detail.innerHTML.includes("REWERS"));
 choose("data-pack-face",{packFace:"tyl"});
 assert.equal(flip.dataset.strona,"tyl");assert.equal(front.hidden,true);assert.equal(front.inert,true);assert.equal(rear.hidden,false);assert.equal(b.attrs["aria-pressed"],"true");
 choose("data-pack-face",{packFace:"przod"});
 assert.equal(flip.dataset.strona,"przod");assert.equal(front.hidden,false);assert.equal(rear.hidden,true);
 choose("data-pack-back",{});
 assert.equal(detail.hidden,true);assert.equal(result.hidden,false);assert.equal(requests,1);
 assert.deepEqual(reads,[]);assert.deepEqual(writes,[]);
});
