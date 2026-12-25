const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
function fixture(reduced=true){
  const timers=new Map(),nodes=[],calls=[];let nr=0;
  class El{
    constructor(tag){this.tag=tag;this.children=new Map();this.classList={add:(...args)=>{this.className=[...new Set((this.className||'').split(' ').concat(args))].join(' ')},remove:(...args)=>{this.className=(this.className||'').split(' ').filter(x=>!args.includes(x)).join(' ')},contains:x=>(this.className||'').split(' ').includes(x)};this.events={};this.hidden=false;this.inert=false;this.isConnected=false;this.open=false;}
    set innerHTML(v){this.html=v;this.children.clear()}
    get innerHTML(){return this.html||''}
    querySelector(s){if(!this.children.has(s))this.children.set(s,new El(s));return this.children.get(s)}
    querySelectorAll(s){return s.includes('[data-a]')?[this.querySelector('.pk-dol [data-a]')]:[]}
    addEventListener(k,f){this.events[k]=f} setAttribute(k,v){this[k]=v} showModal(){this.open=true}close(){this.open=false}remove(){this.isConnected=false}focus(){this.focused=true}click(){return this.onclick?.()}
    appendChild(n){n.isConnected=true;return n}
  }
  const active=new El('active');active.isConnected=true;
  const document={activeElement:active,querySelector:()=>nodes.find(n=>n.open&&n.isConnected)||null,createElement:t=>{const el=new El(t);nodes.push(el);return el},body:{appendChild(n){n.isConnected=true}}};
  const ctx=vm.createContext({document,window:{},navigator:{},matchMedia:()=>({matches:reduced}),setTimeout:(fn,ms)=>{timers.set(++nr,{fn,ms});return nr},clearTimeout:id=>timers.delete(id),console});
  return {ctx,nodes,calls,timers,active};
}
function srcPack(){const html=read('karty.html');return html.slice(html.indexOf('function otworzPaczke(){'),html.indexOf('function podglad('));}
function srcReveal(){const js=read('karty.js');return js.slice(js.indexOf('  async function prezentacja('),js.indexOf('  function doInwentarza('));}
function packEnv(reduced){const f=fixture(reduced);let commit=0,reveals=0,refresh=0;
  const list=[{k:'2477011',_kolorPaczki:'diament'},{k:'2408011',_kolorPaczki:'diament'}];
  Object.assign(f.ctx,{KULA_P:'<img src="kulka.svg">',Karty:{NAZWA_PACZKI:{diament:'Diamentowa'},async otworzPaczke(){commit++;return list},prezentacja(l,cb){assert.equal(l,list);reveals++;cb()}},rysuj:()=>refresh++,ZP:{komunikat(){}}});vm.runInContext(srcPack(),f.ctx);return {...f,counts:()=>[commit,reveals,refresh]};}
test('Otwieranie rzeczywistej paczki: anuluj przed transakcją; kliknięcie podwójne nie duplikuje nagród',async()=>{
  const f=packEnv(false);f.ctx.otworzPaczke();let o=f.nodes[0];o.querySelector('.pak-anuluj').onclick();assert.deepEqual(f.counts(),[0,0,0]);assert.equal(o.isConnected,false);
  f.ctx.otworzPaczke();o=f.nodes[1];const pk=o.querySelector('.paczka'),one=pk.onclick();await pk.onclick();await one;
  assert.deepEqual(f.counts(),[1,0,0]);assert.match(pk.className,/pak-diament/);assert.equal(f.timers.size,1);
  o.querySelector('.pak-skip').onclick();o.querySelector('.pak-skip').onclick();assert.deepEqual(f.counts(),[1,1,1]);assert.equal(f.timers.size,0);assert.equal(o.isConnected,false);
});
test('Ograniczony ruch: karta ujawniona bez czekania, pomimo tej samej transakcji',async()=>{
  const f=packEnv(true);f.ctx.otworzPaczke();const o=f.nodes[0];await o.querySelector('.paczka').onclick();assert.deepEqual(f.counts(),[1,1,1]);assert.equal(f.timers.size,0);
});
function revealEnv(reduced){const f=fixture(reduced);let done=0;Object.assign(f.ctx,{styl(){},zaladuj:async()=>{},geometrie:async()=>{},WOJ:{},KOLEJ:['legenda','diament','zloto','srebro','zwykla'],NAZWA_PACZKI:{zloto:'Złota'},DUPLIKAT:2,IKONA:'',TYP:{'gmina miejska':'M'},RZ:{zloto:'złota',zwykla:'zwykła'},esc:String,mnp:()=>false,karta:g=>'<div class="kk">'+g.k+'</div>',rekordyHTML:()=>'',holo(){},podepnijMapy(){}});
  f.ctx.window.ZP={fanfary:()=>f.calls.push('fanfary')};vm.runInContext(srcReveal(),f.ctx);const base={woj:'śląskie',typ:'gmina miejska',powiat:'Tychy',ovr:83,_paczka:true,_kolorPaczki:'zloto'};return {...f,base,done:()=>done++,count:()=>done};}
test('Pomiń animację: przeskok do rzeczywistych kart anuluje wszystkie opóźnione kroki i kończy raz',async()=>{
  const f=revealEnv(false);await f.ctx.prezentacja([{...f.base,k:'2477011',rz:'zloto'},{...f.base,k:'2408011',rz:'zwykla'}],f.done);
  const w=f.nodes[0];assert.ok(w.open);assert.ok(f.timers.size>1);w.querySelector('.pk-pomin').onclick();assert.equal(f.timers.size,0);assert.match(w.innerHTML,/2477011/);assert.match(w.innerHTML,/2408011/);assert.match(w.className,/podsum/);
  w.querySelector('[data-a=koniec]').onclick();w.querySelector('.pk-pomin').onclick();assert.equal(f.count(),1);assert.equal(w.isConnected,false);assert.deepEqual(f.calls,[]);
});
test('Ograniczony ruch odsłania pojedynczą kartę i od razu udostępnia przyciski',async()=>{
  const f=revealEnv(true);await f.ctx.prezentacja([{...f.base,k:'2477011',rz:'zloto'}],f.done);
  const w=f.nodes[0];assert.match(w.className,/faza4 faza5/);assert.equal(w.querySelector('.pk-karta').hidden,false);assert.equal(w.querySelector('.pk-karta').inert,false);assert.equal(w.querySelector('.pk-dol').hidden,false);assert.equal(f.timers.size,0);
  w.querySelector('.pk-pomin').onclick();w.querySelector('.pk-pomin').onclick();assert.equal(f.count(),1);assert.deepEqual(f.calls,[]);
});
test('Rzadkości i OVR zachowują dane, etykieta PIT nie obiecuje pensji',()=>{
  const js=read('karty.js'),html=read('karty.html');assert.match(js,/najwyższy dochód gminy z PIT na mieszkańca/);assert.doesNotMatch(js,/Zarobki|najwyższe zarobki/);assert.match(js,/\.kk\.karta-atlas\.r-diament>\.kk-ramka/);assert.match(js,/\.pk\.r-legenda\.faza4/);assert.match(html,/pakOderwij/);assert.match(html,/prefers-reduced-motion:reduce/);
});
