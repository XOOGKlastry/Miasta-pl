/* Bez zależności: node --test tests/wstep.test.cjs */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const czytaj=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
// PK.plansza na sztucznej pamięci telefonu: zwraca, czy pokazano wstęp i dokąd poszedł gracz
function plansza(pamiec,search=''){
 const p={...pamiec},w={idz:null,wstep:null};
 const ctx={localStorage:{getItem:k=>p[k]??null,setItem:(k,v)=>{p[k]=String(v);}},location:{pathname:'/index.html',search,replace:u=>{w.idz=u;}},history:{replaceState(){}},
  document:{readyState:'loading',addEventListener(){}},Wstep:{pokaz:o=>{w.wstep=o;}}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(czytaj('pierwsze-kroki.js'),ctx);
 w.wynik=ctx.PK.plansza('wyzwanie.html?tryb=saga&poziom=0');w.pamiec=p;return w;
}
test('nowy gracz: wstęp, a po nim pierwsze pytanie',()=>{
 const w=plansza({'tm-od':'2026-12-20'});assert.equal(w.idz,null);assert.equal(w.wstep.koniec,'Gramy!');
 w.wstep.po();assert.match(w.idz,/poziom=0&pierwszy=1$/);assert.equal(w.pamiec['pk-start'],'1');
});
test('kto już grał, nie widzi wstępu sam z siebie',()=>{
 for(const p of [{'tm-od':'?'},{'pk-start':'1'},{'saga-v1':'{"gw":{"0":2}}'}])assert.equal(plansza(p).wstep,null);
});
test('Profil → Jak grać: wstęp wraca, a gracz z postępem zostaje na planszy',()=>{
 const w=plansza({'saga-v1':'{"gw":{"0":2}}'},'?wstep=1');assert.equal(w.wstep.po,undefined);assert.match(czytaj('profil.html'),/index\.html\?wstep=1/);
});
test('wstęp ma „Pomiń” i wczytuje się po maskotce',()=>{
 const h=czytaj('index.html');assert.match(czytaj('wstep.js'),/Pomiń/);assert.ok(h.indexOf('polandball.js')<h.indexOf('wstep.js'));assert.ok(h.indexOf('wstep.js')<h.indexOf('PK.plansza('));
});
test('ekran startowy: najpierw gry, potem Codzienne, a Podbój dopiero później jako nowy tryb',()=>{
 const s=czytaj('wstep.js'),st=s.slice(s.indexOf('function start(o)')),i=k=>{const n=st.indexOf(k);assert.ok(n>0,k);return n;};
 assert.ok(i('data-graj>')<i('st-gry"')&&i('st-gry"')<i('st-cdz"')&&i('st-cdz"')<i('st-pd"')&&i('st-pd"')<i('Gdzie co jest'));assert.match(st,/Nowy tryb/);
 const e=s.slice(s.indexOf('const EKRANY='));assert.ok(e.indexOf('Jakie są gry</h1>')>0&&e.indexOf('Jakie są gry</h1>')<e.indexOf('>Codzienne</h1>')&&e.indexOf('>Codzienne</h1>')<e.indexOf('Podbój Polski</h1>'));
});
test('wagi przewodnika są odwzorowaniem aktualnego modelu OVR i pokrycia edycji',()=>{
 const ctx={window:{},document:{addEventListener(){}}};vm.createContext(ctx);
 vm.runInContext(czytaj('karty.js'),ctx);vm.runInContext(czytaj('wstep.js'),ctx);
 const Model=ctx.window.KartyModel,{wagiModel}=ctx.window.Wstep;
 const b=JSON.parse(czytaj('baza.json')),meta=JSON.parse(czytaj('karty-dane.json'));
 const g=b.gminy.filter(x=>/[123]$/.test(x.k)).map(x=>({...x,...meta.gminy[x.k],woj:x.k.slice(0,2)}));
 Model.calculate(g,meta.rok,meta.wstrzymane);
 for(const gr of ['miasto','wies']){
  const rows=wagiModel(Model,gr,{g,meta});
  assert.equal(rows.length,Model.STATY.filter(x=>x[gr]>0).length);
  for(const s of rows){const stat=Model.STATY.find(x=>x.k===s.k);assert.equal(s.w,stat[gr]);assert.equal(s.kier,Model.kier(stat,gr));}
  assert.equal(rows.find(s=>s.k==='ludnosc').kier,gr==='miasto'?'r':'o');
  assert.equal(rows.some(s=>s.k==='kanalizacja_proc'),false);
 }
 const w=wagiModel(Model,'wies',{g,meta}),m=wagiModel(Model,'miasto',{g,meta});
 assert.equal(w.find(s=>s.k==='szkoly_na_1000').wstrzymana,false);
 assert.equal(m.find(s=>s.k==='zadluzenie_na_mieszk').wstrzymana,true);
 const few=[{grupa:'wies',ludnosc:100},{grupa:'wies'}];
 assert.equal(wagiModel(Model,'wies',{g:few,meta:{}}).find(s=>s.k==='ludnosc').wstrzymana,true);
 assert.match(czytaj('karty.js'),/DANE.meta.szkoly_status/);
 assert.doesNotMatch(czytaj('karty.js'),/Szkoły publiczne: oczekiwanie/);
});
test('rzeczywisty handler wstępu: demonstracja zdobywania kart i zmiana grupy OVR, bez pokazu ulepszeń',async()=>{
 let reduce=true,timerId=0;const timers=new Map(),nodes=new Map(),clicks={},calls=[],ctx={window:{},matchMedia:()=>({matches:reduce}),setTimeout,clearTimeout,document:{}};
 function n(sel){if(!nodes.has(sel)){const st=new Set();nodes.set(sel,{innerHTML:'',textContent:'',attrs:{},classList:{add(x){st.add(x)},contains(x){return st.has(x)},toggle(x,on){if(on===undefined)on=!st.has(x);on?st.add(x):st.delete(x);return on}},setAttribute(k,v){this.attrs[k]=v},focus(){},scrollTop:0});}return nodes.get(sel);}
 const demoButtons=['kontur','fragment','paczka'].map(s=>Object.assign(n('demo:'+s),{dataset:{demoKarty:s}}));
 const groupButtons=['miasto','wies'].map(s=>Object.assign(n('gr:'+s),{dataset:{grupaOvr:s}}));
 const root={...n('root'),querySelector:s=>s==='[data-pd]'?null:n(s),querySelectorAll:s=>s==='[data-demo-karty]'?demoButtons:s==='[data-grupa-ovr]'?groupButtons:[],addEventListener(k,f){clicks[k]=f},remove(){}};
 ctx.document={getElementById:()=>null,createElement:t=>t==='section'?root:{},head:{appendChild(){}},body:{children:[],appendChild(){}},addEventListener(){},removeEventListener(){},querySelector:()=>null};
 vm.createContext(ctx);vm.runInContext(czytaj('karty.js'),ctx);
 ctx.window.setTimeout=(f,ms)=>{timers.set(++timerId,{f,ms});return timerId};ctx.window.clearTimeout=k=>timers.delete(k);
 ctx.PB=ctx.window.PB={styl(){},svg:s=>{calls.push(s);return '<svg></svg>'}};
 // Stub only the data load, not the real screen/click handlers. No reward APIs are used.
 ctx.window.Karty={PROGI:{zwykla:3,srebro:4,zloto:5,diament:6,legenda:7},dane:()=>null,zaladuj:async()=>({g:[{grupa:'miasto',ludnosc:100},{grupa:'wies',ludnosc:20}],meta:{wstrzymane:['zadluzenie_na_mieszk']}})};
 vm.runInContext(czytaj('wstep.js'),ctx);
 ctx.window.Wstep.pokaz({od:4});assert.match(n('.ws-karta').innerHTML,/Karty gmin/);
 function click(sel,el={}){clicks.click({target:{closest:s=>s===sel?el:null}})}
 reduce=false;click('[data-demo-karty]',demoButtons[0]);assert.match(n('.ws-demo-opis').textContent,/od razu pełna karta/);assert.equal(demoButtons[0].attrs['aria-pressed'],'true');assert.equal(calls.at(-1),'proud');const run=ms=>{const [key,x]=[...timers].find(([,x])=>x.ms===ms);timers.delete(key);x.f()};run(850);assert.equal(calls.at(-1),'delight');run(1600);assert.equal(calls.at(-1),'blink');run(130);assert.equal(calls.at(-1),'delight');run(2100);assert.equal(calls.at(-1),'look-left');run(620);assert.equal(calls.at(-1),'delight');
 click('[data-demo-karty]',demoButtons[2]);assert.match(n('.ws-demo-opis').textContent,/25 żetonów/);assert.equal(calls.at(-1),'delight');
 click('.ws-dalej');assert.match(n('.ws-karta').innerHTML,/Co znaczy OVR/);assert.match(n('.ws-wagi').innerHTML,/Dochód gminy z PIT\/os\./);
 click('[data-grupa-ovr]',groupButtons[1]);assert.match(n('.ws-wagi').innerHTML,/Lesistość/);assert.doesNotMatch(n('.ws-wagi').innerHTML,/Dochód gminy z PIT\/os\./);
 assert.doesNotMatch(n('.ws-karta').innerHTML,/data-demo-ulepsz|ws-upgrade|pełne ulepszenie|hologram/);
 await new Promise(r=>setImmediate(r));
 assert.match(n('.ws-ovr-status').textContent,/Wagi tej edycji/);
 click('.ws-kula');assert.equal(calls.at(-1),'radosc');assert.equal(n('.ws-kula').attrs['data-reakcja'],'hop');assert.equal(timers.size,1);
 for(const [face,motion] of [['wink','roll'],['wow','double'],['proud','nod'],['curious','peek'],['delight','double']]){
   click('.ws-kula');assert.equal(calls.at(-1),face);assert.equal(n('.ws-kula').attrs['data-reakcja'],motion);assert.equal(timers.size,1);
 }
 assert.match(n('.ws-guide-line, .st-dymek').textContent,/zabawa/i);
 click('.ws-wstecz');assert.match(n('.ws-karta').innerHTML,/Karty gmin/);assert.equal(n('.ws-step-count').textContent,'Etap 5 / 7');
 reduce=true;click('.ws-kula');assert.equal(timers.size,0);
 click('.ws-pom');assert.equal(timers.size,0);
 ctx.window.Wstep.start();assert.match(root.innerHTML,/OVR pokazuje ocenę gminy w grze/);assert.match(root.innerHTML,/PRÓBA TRENINGOWA/);assert.doesNotMatch(root.innerHTML,/ws-upgrade|data-demo-ulepsz|pełne ulepszenie|hologram/);
});

test('Przewodnik ma naturalne mrugnięcie, dostępne wskazówki i więcej ruchów, bez animacji przy ograniczeniu ruchu',()=>{
 const s=czytaj('wstep.js');
 for(const k of ['wsPbBigHop','wsPbDouble','wsPbRoll','wsPbNod','wsPbPeek','wsQuickBlink'])assert.match(s,new RegExp('@keyframes '+k));
 assert.match(s,/rotate\(360deg\)/);
 assert.match(s,/ws-guide-line" aria-live="polite"/);
 assert.match(s,/prefers-reduced-motion:reduce[\s\S]*animation:none!important/);
 assert.match(s,/document.hidden/);
 assert.match(s,/aria-label="Poprzedni krok"/);
});
