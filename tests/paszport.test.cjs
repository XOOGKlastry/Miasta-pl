const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=f=>fs.readFileSync(f,'utf8');const clone=x=>JSON.parse(JSON.stringify(x));
function context(){
 const db=new Map(),session=new Map();const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)});
 const ls=storage(db),ss=storage(session),w={localStorage:ls,sessionStorage:ss};const ctx={window:w,localStorage:ls,sessionStorage:ss,JSON,Date,Math,URLSearchParams};vm.createContext(ctx);
 for(const f of ['saga.js','plansza-zywa.js','paszport.js','postep.js'])vm.runInContext(source(f),ctx);
 return {ctx,S:w.Saga,P:w.AtlasPaszport,Z:w.PlanszaZywa,PS:w.Postep,db,session};
}
const gwKrainy=(s=0)=>Object.fromEntries(Array.from({length:6},(_,i)=>[s*6+i,i===5?2:1]));
test('Stempel wymaga wszystkich sześciu poziomów, w tym 2 gwiazdki stolicy, niezależnie od kolejności',()=>{
 const {S,db,P,session}=context();
 for(let i=0;i<5;i++)S.zapisz(i,1,100,1);S.zapisz(5,1,100,1);
 assert.equal(S.postepKrainy(0,S.stan(1),1).komplet,false);assert.equal(S.stan(1).pieczecie,undefined);assert.equal(session.size,0);
 S.zapisz(5,2,200,1);const po=S.stan(1),d=po.pieczecie[0];assert.match(d,/^\d{4}-\d{2}-\d{2}T/);assert.equal(po.gw[5],2);assert.equal(po.wynik[5],200);assert.equal(po.ost,5);
 const marker=JSON.parse(session.get('paszport-nowa'));assert.equal(marker.data,d);assert.equal(P.nowaPotwierdzona(S,marker).nazwa,'Zachodniopomorskie');
 session.clear();S.zapisz(5,3,300,1);assert.equal(S.stan(1).pieczecie[0],d);assert.equal(session.size,0);
 assert.equal(P.model(S,S.stan(2),2).filter(x=>x.komplet).length,0);assert.equal(db.size,1,'wyłącznie dotychczasowy zapis saga');
 assert.equal(P.nowaPotwierdzona(S,{...marker,sezon:2}),null);
});
test('Dawna ukończona kraina nie dostaje dzisiejszej daty, także po poprawieniu gwiazdek',()=>{
 const {S,P,db,session}=context();db.set('saga-v1',JSON.stringify({gw:gwKrainy(1),wynik:{}}));
 assert.equal(P.model(S,S.stan(1),1)[1].komplet,true);assert.equal(P.model(S,S.stan(1),1)[1].data,null);
 S.zapisz(11,3,500,1);assert.equal(S.stan(1).pieczecie,undefined);assert.equal(session.size,0);
 db.set('saga-s2',JSON.stringify({gw:{...gwKrainy(0),5:1},wynik:{},pieczecie:{0:'2026-01-01T10:00:00.000Z'}}));
 assert.equal(P.model(S,S.stan(2),2)[0].data,null); // osierocona pieczęć nie jest wystawiana
 S.zapisz(5,2,500,2);assert.notEqual(S.stan(2).pieczecie[0],'2026-01-01T10:00:00.000Z');assert.equal(P.model(S,S.stan(2),2)[0].komplet,true);
});
test('Dwa urządzenia: zachowuje najwcześniejszą potwierdzoną datę, bez stemplowania po scaleniu części',()=>{
 const {PS,P,S}=context(),J=JSON.stringify,old='2026-12-19T12:00:00.000Z',now='2026-12-25T18:00:00.000Z';
 const a={gw:gwKrainy(),wynik:{0:7},pieczecie:{0:old,1:old}},b={gw:{...gwKrainy(),0:3},wynik:{0:8},pieczecie:{0:now}},m=JSON.parse(PS.scal({'saga-v1':J(a)},{'saga-v1':J(b)})['saga-v1']);
 assert.deepEqual(clone(m.pieczecie),{0:old});assert.equal(m.gw[0],3);assert.equal(m.wynik[0],8);
 assert.equal(JSON.parse(PS.scal({'saga-v1':J(b)},{'saga-v1':J(a)})['saga-v1']).pieczecie[0],old);
 const c={gw:{0:1,1:1,2:1},wynik:{},pieczecie:{0:old}},d={gw:{3:1,4:1,5:2},wynik:{},pieczecie:{0:now}};
 const z=JSON.parse(PS.scal({'saga-s2':J(c)},{'saga-s2':J(d)})['saga-s2']);assert.equal(z.pieczecie,undefined);assert.equal(S.postepKrainy(0,z,2).komplet,true);assert.equal(P.model(S,z,2)[0].data,null);
 // Pojedynczy zapis z nieprawidłową datą lub niepełną krainą też nie daje odznaki.
 const invalid={gw:gwKrainy(),pieczecie:{0:'2026-02-31T12:00:00.000Z'}};
 assert.equal(JSON.parse(PS.scal({}, {'saga-v1':J(invalid)})['saga-v1']).pieczecie,undefined);
 assert.equal(JSON.parse(PS.scal({'saga-v1':J(c)}, {})['saga-v1']).pieczecie,undefined);
});
test('Herby wszystkich rzeczywistych województw, zasób lokalny, aktualne nazwy i źródła',()=>{
 const {S,P}=context(),d=JSON.parse(source('paszport-herby.json'));assert.equal(Object.keys(d.herby).length,S.SWIATY.length);
 for(const s of S.SWIATY){const h=d.herby[s.woj];assert.ok(P.poprawnyHerb(h),s.nazwa);assert.equal(Buffer.from(h.png,'base64').subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.match(h.plik,/^POL województwo .+ COA.svg$/);assert.doesNotMatch(h.plik,/II RP|incorrect|1999|2002/);assert.equal(h.licencja,'Public domain');}
 assert.equal(P.poprawnyHerb({zrodlo:'javascript:alert(1)',png:'iVBORw0KGgoAB=',licencja:'Public domain'}),false);
});
test('Żywa plansza: motywy w każdym istniejącym panelu, własne ikony, żadnych nowych pól',()=>{
 const {Z}=context(),m=JSON.parse(source('grafiki/plansza/plansza.json')).regions;assert.equal(m.length,16);assert.equal(Object.keys(Z.MOTYWY).length,16);
 for(const p of m){const d=Z.dekoracje(p.id);assert.match(d,/pz-zywa.*aria-hidden="true"/);assert.ok(d.includes('pz-ruch'));assert.doesNotMatch(d,/NaN|undefined|<button|<a /);assert.ok(Z.MOTYWY[p.id].every(x=>x[1]>=0&&x[1]<=100&&x[2]>=0&&x[2]<=100));assert.ok(fs.existsSync('grafiki/plansza/'+p.id+'.webp'));}
 for(const id of ['lancuch','ksztalt','ciemno','mapa','flame','star','star-empty','lock','passport','boss','check']){const svg=Z.ikona(id),[,f,fig]=svg.match(/href="([^"]+)\?v=1#([^"]+)"/);assert.match(source(f),new RegExp('symbol id="'+fig+'"'));}
 assert.equal(Z.ikona('constructor'),'');assert.equal(Z.dekoracje('constructor'),'<div class="pz-zywa" aria-hidden="true"></div>');
 assert.match(source('plansza-zywa.css'),/\.malowany:not\(\.widac\).*animation-play-state:paused!important/);assert.match(source('plansza-zywa.css'),/prefers-reduced-motion:reduce/);assert.match(source('index.html'),/\.kr,\.chmury,\.malowany/);
});
test('Rzeczywisty renderer planszy z wszystkimi poziomami i dostępny link do paszportu',()=>{
 const {ctx,S,Z}=context(),src=source('index.html');const html=src.split('function rysujMalowana(W,uk,pl){')[1].split('// tła krain')[0];const uklad='function ukladMalowany(W){'+src.split('function ukladMalowany(W){')[1].split('const BANER_M=96;')[0];
 const ids=src.match(/const MAL_ID=(\{[^;]+\});/)[1];Object.assign(ctx,{Saga:S,PlanszaZywa:Z,MALOWANA:JSON.parse(source('grafiki/plansza/plansza.json')),MAL_ID:JSON.parse(ids),BANER_M:96,GORA:140,DOL:150,TYDZ:{kraina:0},SEZON:1,stan:{gw:gwKrainy()},biez:6,WOJ:{},wczytujTla:()=>{},gwiazdkiHtml:()=>Z.ikona('star')});
 vm.runInContext(uklad+'\nfunction rysujMalowana(W,uk,pl){'+html,ctx);
 for(const W of [320,390,430,636]){const pl={querySelectorAll:()=>[]};const u=ctx.ukladMalowany(W);ctx.rysujMalowana(W,u,pl);assert.equal((pl.innerHTML.match(/class="malowany"/g)||[]).length,16);assert.match(pl.innerHTML,/data-tlo="grafiki\/plansza\/zachodniopomorskie\.webp\?v=4"/);assert.match(pl.innerHTML,/data-tlo="grafiki\/plansza\/slaskie\.webp\?v=4"/);assert.equal((pl.innerHTML.match(/data-tlo="grafiki\/plansza\/[^"]+\.webp\?v=2"/g)||[]).length,14);assert.equal((pl.innerHTML.match(/class="wezel /g)||[]).length,96);assert.equal((pl.innerHTML.match(/pa-kraina-zdobyta/g)||[]).length,1);assert.equal((pl.innerHTML.match(/class="pz-zywa"/g)||[]).length,16);assert.equal((pl.innerHTML.match(/--pz-size:/g)||[]).length,96);for(const [i,p] of u.panele.entries()){for(const [j,l] of p.r.levels.entries()){const q=u.pts[i*6+j];assert.equal(q.x,W*l.x/100);assert.equal(q.y,u.top[i]+p.h*l.y/100);assert.ok(q.rozmiar>=38&&q.rozmiar<=100);}}assert.doesNotMatch(pl.innerHTML,/NaN|undefined|🔥|🔗/);}
 assert.match(src,/href="paszport.html\?sezon=/);assert.match(source('paszport.html'),/paszport-regiony/);assert.match(source('paszport.html'),/data-paszport-sezon="2"/);
});
test('Śląskie: punkty są na nowej trasie z Beskidów i pozostałe trzy zachowane',()=>{
 const r=JSON.parse(source('grafiki/plansza/plansza.json')).regions.find(r=>r.id==='slaskie');
 assert.deepEqual([r.w,r.h],[483,1383]);
 const px=r.levels.map(l=>[Math.round(l.x*r.w/100),Math.round(l.y*r.h/100)]);
 assert.deepEqual(px,[[424,1245],[340,1008],[135,755],[267,441],[343,283],[350,143]]);
 for(let i=1;i<px.length;i++)assert.ok(px[i][1]<px[i-1][1]);
 assert.match(source('index.html'),/grafiki\/plansza\/plansza\.json\?v=3/);
 assert.match(source('sw.js'),/grafiki\/plansza\/plansza\.json\?v=3/);
});
