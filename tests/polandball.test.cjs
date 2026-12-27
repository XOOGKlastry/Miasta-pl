const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"..","polandball.js"),"utf8");
const shared=fs.readFileSync(path.join(__dirname,"..","wspolne.js"),"utf8");

function srodowisko(){
  const ev=new Map(),winEv=new Map(),timers=new Map(),rafs=new Map();
  let nr=0,mutacje=null;
  const ids={};
  class El{
    constructor(tagName,id="",rect={left:0,top:0,width:40,height:40}){
      this.tagName=tagName.toUpperCase();this.id=id;this.rect=rect;this.nodeType=1;this.className="";this.dataset={};
      this.children=[];this.parentNode=null;this.hidden=false;this.disabled=false;this._html="";this.attrs={};
      this.classList={contains:k=>this.className.split(" ").includes(k)};
    }
    get isConnected(){return this===doc.body||this===doc.head||!!this.parentNode?.isConnected;}
    get firstChild(){return this.children[0]||this._html||null;}
    get lastElementChild(){return this.children.at(-1)||null;}
    get innerHTML(){return this._html;}
    set innerHTML(x){this._html=x;this.children.forEach(c=>c.parentNode=null);this.children=[];}
    appendChild(n){n.remove();n.parentNode=this;this.children.push(n);return n;}
    insertBefore(n,b){n.remove();n.parentNode=this;this.children.splice(this.children.indexOf(b),0,n);return n;}
    remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}
    contains(n){for(let p=n;p;p=p.parentNode)if(p===this)return true;return false;}
    setAttribute(k,v){this.attrs[k]=v;}
    getAttribute(k){return this.attrs[k]??null;}
    getBoundingClientRect(){return this.rect;}
    getClientRects(){return this.isConnected&&!this.hidden&&!this.closest("[hidden],.hidden")?[this.rect]:[];}
    matches(s){return s.split(",").some(sel=>{
      if(sel==="[hidden]")return this.hidden;
      if(sel===".hidden")return this.classList.contains("hidden");
      if(sel.startsWith("#")&&sel.includes(" ")){const [p,k]=sel.split(" ");return this.tagName===k.toUpperCase()&&!!this.parentNode?.closest(p);}
      if(sel.startsWith(".")&&sel.includes(" ")){const [p,k]=sel.split(" ");return this.tagName===k.toUpperCase()&&!!this.parentNode?.closest(p);}
      if(sel.startsWith("#"))return this.id===sel.slice(1);
      if(sel.startsWith("."))return this.classList.contains(sel.slice(1));
      return this.tagName===sel.toUpperCase();
    });}
    closest(s){for(let p=this;p;p=p.parentNode)if(p.matches(s))return p;return null;}
  }
  const doc={readyState:"loading",body:new El("body"),head:new El("head"),querySelectorAll:()=>[],
    getElementById(id){return ids[id]||this.head.children.find(e=>e.id===id)||null;},
    createElement:t=>new El(t),addEventListener:(n,f)=>ev.set(n,f),removeEventListener:n=>ev.delete(n)};
  const wn={addEventListener:(n,f)=>winEv.set(n,f),removeEventListener:n=>winEv.delete(n)};
  const make=(tag,id,r)=>{const a=ids[id]=new El(tag,id,r);doc.body.appendChild(a);return a;};
  class MO{constructor(fn){mutacje=fn;}observe(){}disconnect(){mutacje=null;}}
  const runTimers=()=>{const f=[...timers.values()];timers.clear();f.forEach(g=>g());};
  const flush=()=>{const f=[...rafs.values()];rafs.clear();f.forEach(g=>g());};
  const setTimeout=f=>(timers.set(++nr,f),nr);
  const c={window:wn,document:doc,console,setTimeout,clearTimeout:i=>timers.delete(i),setInterval:setTimeout,clearInterval:i=>timers.delete(i),requestAnimationFrame:f=>(rafs.set(++nr,f),nr),cancelAnimationFrame:i=>rafs.delete(i),MutationObserver:MO,matchMedia:()=>({matches:false})};
  vm.runInNewContext(src,c);
  return {PB:wn.PB,wn,make,doc,El,ev,winEv,runTimers,flush,mutacje:arr=>mutacje?.(arr)};
}

test("24 miny, pięć dotychczasowych aliasów, bez licznika i z niezmienioną flagą",()=>{
  const {PB}=srodowisko();
  const names=["neutral","curious","happy","wow","thinking","sad","blink","focus","delight","laugh","wink","skeptical","fear","angry","touched","embarrassed","impatient","sleepy","relieved","proud","look-left","look-right","look-up","look-down"];
  const oczy=new Set();
  for(const name of names){
    const svg=PB.svg(name);
    assert.match(svg,/circle cx="41" cy="42" r="33"/);
    assert.match(svg,/rect y="42" width="82" height="42"/);
    assert.doesNotMatch(svg,/class="clock"|class="year"/);
    const m=svg.match(/<g class="pb-oczy" transform="[^"]+">(.*?)<\/g><\/g><\/g><\/svg>/s);
    assert.ok(m,name);oczy.add(m[1]);
  }
  assert.equal(oczy.size,24);
  for(const old of ["zwykla","radosc","smutek","zdziwienie","mrugniecie"])assert.match(PB.svg(old),/pb-kula/);
  assert.notEqual(PB.svg("zwykla").match(/pbk\d+/)[0],PB.svg("zwykla").match(/pbk\d+/)[0]);
  assert.doesNotMatch(PB.svg("<script>"),/<script>/);
});

test("każda stara mina korzysta z kanonicznej geometrii; neutralna nie ma brwi i mruga wewnątrz zachowanej projekcji",()=>{
  const {PB}=srodowisko(),face=m=>PB.svg(m).match(/<g class="pb-oczy".*<\/svg>/s)[0];
  const alias={zwykla:"neutral",radosc:"delight",smutek:"sad",zdziwienie:"wow",mrugniecie:"wink"};
  for(const [a,b] of Object.entries(alias))assert.equal(face(a),face(b),a);
  assert.doesNotMatch(face("zwykla"),/pb-brwi/);
  assert.match(face("neutral"),/pb-eye-idle/);
  assert.equal((face("neutral").match(/pb-zr/g)||[]).length,2);
  assert.match(face("sad"),/class="pb-brwi"/);
  assert.match(face("focus"),/class="pb-brwi"/);
  // Wewnętrzny element mruga, nie nadpisujemy transformacji skali nosa i oczu.
  assert.match(src,/\.pb-kula \.pb-eye-idle\{transform-origin:81px 44.65px;animation:pbMrug/);
});
test("miny zależą od serii, po błędzie wspierają, stres tylko na końcu",()=>{
  const {PB}=srodowisko();
  assert.equal(PB.minaWyniku(true,1),"radosc");
  assert.equal(PB.minaWyniku(true,2),"happy");
  assert.equal(PB.minaWyniku(true,3),"proud");
  assert.equal(PB.minaWyniku(true,5),"delight");
  assert.equal(PB.minaWyniku(true,10),"delight");
  assert.equal(PB.minaWyniku(false,0,1),"smutek");
  assert.equal(PB.minaWyniku(false,0,2),"thinking");
  assert.equal(PB.minaZegara(6000,30000),"");
  assert.equal(PB.minaZegara(4500,30000),"focus");
  assert.equal(PB.minaZegara(1000,30000),"fear");
  assert.equal(PB.minaZegara(0,30000),"");
  assert.equal(PB.kierunek(-10,1),"look-left");
  assert.equal(PB.kierunek(10,1),"look-right");
  assert.equal(PB.kierunek(0,-10),"look-up");
  assert.equal(PB.kierunek(0,10),"look-down");
});

test("gaze: hover, klawiatura i dotyk; wynik nie znika przez feedback, nowe pytanie go resetuje",()=>{
  const f=srodowisko(), {PB,doc,El,ev,winEv}=f;
  const g=f.make("div","gora",{left:0,top:30,width:360,height:50});
  const chip=new El("span"),score=new El("span");g.appendChild(chip);g.appendChild(score);
  const a=f.make("div","answers",{left:10,top:400,width:340,height:150});
  const l=new El("button","l",{left:10,top:400,width:160,height:65}),r=new El("button","r",{left:190,top:400,width:160,height:65});
  a.appendChild(l);a.appendChild(r);
  const t=f.make("div","tbar");const feedback=f.make("div","feedback");feedback.hidden=true;
  const wynik=f.make("section","summary");wynik.hidden=true;
  ev.get("DOMContentLoaded")();
  const guide=()=>g.children.find(x=>x.className==="pb-przewodnik");
  assert.ok(guide());assert.equal(g.children.indexOf(guide()),1);assert.equal(guide().dataset.mina,"zwykla");
  // Target correctness/label has no bearing on direction; disabled option not followed.
  l.textContent="A";r.textContent="B";r.attrs["data-correct"]="true";
  ev.get("pointerover")({type:"pointerover",target:l});assert.equal(guide().dataset.mina,"look-left");
  ev.get("focusin")({type:"focusin",target:r});assert.equal(guide().dataset.mina,"look-right");
  r.disabled=true;ev.get("pointerdown")({type:"pointerdown",target:r});assert.equal(guide().dataset.mina,"look-right");
  ev.get("pointerdown")({type:"pointerdown",target:l});assert.equal(guide().dataset.mina,"look-left");
  f.runTimers();assert.equal(guide().dataset.mina,"zwykla");
  PB.zegar(t,4500,30000);assert.equal(guide().dataset.mina,"focus");
  PB.zegar(t,1000,30000);assert.equal(guide().dataset.mina,"fear");
  PB.odpowiedz(true,5);assert.equal(guide().dataset.mina,"delight");assert.equal(guide().dataset.reakcja,"ok");
  feedback.hidden=false;f.mutacje([{target:feedback,type:"attributes"}]);f.flush();
  assert.equal(guide().dataset.mina,"delight");
  PB.zegarStop(t);assert.equal(guide().dataset.mina,"delight");
  feedback.hidden=true;f.mutacje([{target:feedback,type:"attributes"}]);f.flush();assert.equal(guide().dataset.mina,"zwykla");
  // New answer buttons are another reset path.
  PB.odpowiedz(false,0);assert.equal(guide().dataset.mina,"smutek");assert.equal(guide().dataset.reakcja,"blad");
  const n=new El("button");a.appendChild(n);f.mutacje([{target:a,type:"childList",addedNodes:[n]}]);f.flush();assert.equal(guide().dataset.mina,"zwykla");
  wynik.hidden=false;f.mutacje([{target:wynik,type:"attributes"}]);f.flush();assert.equal(guide(),undefined);
  winEv.get("pagehide")();assert.ok(!ev.has("pointerover"));assert.ok(!guide());
  wynik.hidden=true;winEv.get("pageshow")();assert.ok(guide());assert.ok(ev.has("pointerover"));
});

test("hook zegara i odpowiedzi jest ozdobny, nie modyfikuje przyznawania nagród",()=>{
  const functions=shared.slice(shared.indexOf("let pbBlad="),shared.indexOf("/* gry z własnym zegarem"));
  const events=[],intervals=new Map();let now=1000,nr=0;
  const context={window:{PB:{zegar:(_,ms,total)=>events.push(["czas",ms,total]),zegarStop:()=>events.push(["stop"])}},Date:{now:()=>now},document:{hidden:false,addEventListener(){},removeEventListener(){}},console,
    setInterval:f=>(intervals.set(++nr,f),nr),clearInterval:i=>intervals.delete(i)};
  vm.createContext(context);vm.runInContext(functions,context);
  const box={classList:{remove(){},toggle(){}}},fill={style:{}};
  const z=context.pasek(box,fill,10,()=>events.push(["koniec"]),()=>false,{});
  assert.deepEqual(events,[["czas",10000,10000]]);
  now+=9000;for(const f of intervals.values())f();
  assert.deepEqual(events.at(-1),["czas",1000,10000]);
  now+=1000;for(const f of intervals.values())f();
  assert.deepEqual(events.slice(-3),[["czas",0,10000],["stop"],["koniec"]]);
  assert.equal(box._czas,null);assert.equal(intervals.size,0);
  z.stop();assert.deepEqual(events.at(-1),["koniec"]);
  // Uszkodzona ozdoba nie może zatrzymać odliczania.
  context.window.PB.zegar=()=>{throw new Error("ozdoba")};
  const box2={classList:{remove(){},toggle(){}}},fill2={style:{}};
  context.pasek(box2,fill2,1,()=>events.push(["koniec2"]));
  now+=1000;for(const f of intervals.values())f();
  assert.deepEqual(events.at(-1),["koniec2"]);
  const zapis=shared.slice(shared.indexOf("function zapisz("),shared.indexOf("function waga("));
  assert.match(zapis,/seriaOdp\(ok\);pb\("odpowiedz",ok,seria\(\)\)/);
  assert.match(zapis,/if\(!cicho\)/);
  assert.match(zapis,/punktyMonet\(kind\)/);
  assert.match(zapis,/localStorage.setItem\(NAUKA,JSON.stringify\(s\)\)/);
});

test("przewodnik na ekranie powtórki działa bez zegara i znika przed podsumowaniem",()=>{
  const f=srodowisko(), {PB,El,ev}=f;
  const g=f.make("div","pow-top");g.appendChild(new El("span"));g.appendChild(new El("span"));
  const a=f.make("div","pow-answers",{left:10,top:400,width:340,height:150});a.className="answers";
  const l=new El("button","l",{left:10,top:400,width:160,height:65}),r=new El("button","r",{left:190,top:400,width:160,height:65});a.appendChild(l);a.appendChild(r);
  const end=f.make("section","pow-summary");end.hidden=true;
  ev.get("DOMContentLoaded")();
  const guide=()=>g.children.find(x=>x.className==="pb-przewodnik");
  ev.get("focusin")({type:"focusin",target:r});assert.equal(guide().dataset.mina,"look-right");
  PB.odpowiedz(true,3);assert.equal(guide().dataset.mina,"proud");
  a.appendChild(new El("button"));f.mutacje([{target:a,type:"childList",addedNodes:[a.lastElementChild]}]);f.flush();assert.equal(guide().dataset.mina,"zwykla");
  end.hidden=false;f.mutacje([{target:end,type:"attributes"}]);f.flush();assert.equal(guide(),undefined);
});

test("radość bez gwiazd w źrenicach i wymiana oczu bez restartu ciała",()=>{
  const {PB}=srodowisko(),joy=PB.svg("delight");
  assert.doesNotMatch(joy,/<polygon|#F8CE66/);
  assert.equal((joy.match(/fill="#1D140A"/g)||[]).length,2);
  assert.equal((joy.match(/r="1.55" fill="#fff"/g)||[]).length,2);
  const eyes={outerHTML:"old"},body={keep:true},svg={querySelector:s=>s===".pb-oczy"?eyes:null,body};
  assert.equal(PB.ustawMine(svg,"blink"),true);assert.match(eyes.outerHTML,/pb-eye-motion/);assert.doesNotMatch(eyes.outerHTML,/<ellipse/);
  assert.equal(PB.ustawMine(svg,"look-right"),true);assert.match(eyes.outerHTML,/<ellipse/);assert.equal(svg.body,body);
  assert.equal(PB.ustawMine({querySelector:()=>null},"delight"),false);
});

test("reakcje wyniku poruszają kulą i cieniem, korzystają z tych samych oczu oraz szanują ograniczony ruch",()=>{
  assert.match(src,/data-reakcja="ok"[^\n]*pbNagroda/);
  assert.match(src,/data-reakcja="blad"[^\n]*pbSpokoj/);
  assert.match(src,/data-reakcja="ok"[^\n]*pbCienNagrody/);
  assert.match(src,/prefers-reduced-motion:reduce[^\n]+data-reakcja/);
  assert.match(src,/ustawMine\(kula,m\)/);
});

// Tylko własny pionek i przewodnik korzystają z lokalnego stroju; odświeżenie nie resetuje oczu.
test("strój gracza od neutralnego NPC, podgląd od stałej preferencji, zegar wyśrodkowany",()=>{
 const {PB,wn,doc,winEv}=srodowisko();let selected={hat:"cap",glasses:"round",medal:"medal"};
 wn.Wardrobe={selection:()=>selected,svg:o=>Object.entries(o).filter(x=>x[1]).map(([k,v])=>'<g data-fixture="'+k+'-'+v+'"/>').join("")};
 assert.doesNotMatch(PB.svg("zwykla"),/pb-stroj|data-fixture/);
 const current=PB.gracz("happy");assert.match(current,/data-pb-gracz="1"/);assert.match(current,/hat-cap/);assert.match(current,/glasses-round/);assert.match(current,/medal-medal/);
 const preview=PB.gracz("smutek",{hat:"crown",glasses:"",medal:""});assert.match(preview,/hat-crown/);assert.doesNotMatch(preview,/data-pb-gracz|glasses-round|medal-medal/);
 const timer=PB.zegarSrc();assert.equal(timer,PB.zegarSrc());const image=decodeURIComponent(timer.split(",")[1]);assert.match(image,/viewBox="-3 -2 88 88"/);assert.match(image,/hat-cap/);assert.doesNotMatch(image,/pb-cien/);
 const overlay={innerHTML:""},img={getAttribute:()=>""};doc.querySelectorAll=q=>q.startsWith("img")?[img]:[overlay];
 selected={hat:"",glasses:"",medal:"medal"};winEv.get("storage")({key:"atlas-gablota-v1"});assert.doesNotMatch(overlay.innerHTML,/hat-cap/);assert.match(overlay.innerHTML,/medal-medal/);assert.match(decodeURIComponent(img.src),/medal-medal/);
 selected={hat:"",glasses:"",medal:""};assert.equal(PB.zegarSrc(),"kulka.svg");
});
