const {test,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const P=require('../podboj-pionki.js');
const makeStore=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
beforeEach(()=>{global.localStorage=makeStore();global.sessionStorage=makeStore();});
test('27 skórki mają własne symbole; neutralny rywal nie jest narodowością',()=>{
 assert.equal(P.KRAJE.length,27);assert.equal(new Set(P.KRAJE.map(k=>k.id)).size,27);
 const sprite=fs.readFileSync('podboj-pionki.svg','utf8');
 P.KRAJE.forEach(k=>{assert.ok(sprite.includes('id="ball-'+k.id+'"'),k.id);assert.ok(P.svg(k.id).includes('#ball-'+k.id));});
 assert.ok(P.svg('neutral','#FF0000').includes('#ball-neutral'));assert.ok(!P.KRAJE.some(k=>k.id==='neutral'));
 assert.ok(P.KRAJE.find(k=>k.id==='ah').opis.includes('motyw'));
});
test('wybór zachowuje tylko zweryfikowane kody i ma domyślną Polskę',()=>{
 assert.equal(P.current(),'pl');assert.equal(P.save('ah'),true);assert.equal(P.current(),'ah');
 assert.equal(P.save('<script>'),false);assert.equal(P.current(),'ah');assert.equal(P.save('neutral'),false);
 localStorage.setItem('atlas-podboj-pionek-v1','obcy');assert.equal(P.current(),'pl');
 assert.equal(P.kolor('url(javascript:x)'),'#81898e');
});
test('przejęcie tylko po świeżej odpowiedzi serwera i aktualnym właścicielu, bez powtórki',()=>{
 P.save('cz');P.remember('proba','2417','me','rywal','#123456','ah');
 assert.equal(P.takeCapture('2417','me',new Map([['2417',{owner:'me'}]])),null);
 const v=P.confirmCapture('proba','2417','przejety');assert.ok(v);assert.equal(v.skin,'cz');assert.equal(v.enemy,'ah');
 assert.equal(P.confirmCapture('proba','2417','przejety'),null);
 assert.equal(P.takeCapture('2418','me',new Map()),null);
 assert.equal(P.takeCapture('2417','me',new Map([['2417',{owner:'me'}]])).oldOwner,'rywal');
 assert.equal(P.takeCapture('2417','me',new Map([['2417',{owner:'me'}]])),null);
});
test('próba nieudana, wolny powiat, obrona własna, pojedynek oczekujący nie pokazują przejęcia',()=>{
 for(const r of ['zdobyty','za_malo','wyzwanie','obronione','stracony','bez_zmian','juz','blad']){
  P.remember('p','2417','me','rywal','#123456');assert.equal(P.confirmCapture('p','2417',r),null,r);
 }
 for(const old of [null,'me']){
  P.remember('p','2417','me',old,'#123456');assert.equal(P.confirmCapture('p','2417','przejety'),null);
 }
 P.remember('p','2417','me','rywal','#123456');assert.equal(P.confirmCapture('p2','2417','przejety'),null);
 assert.equal(P.confirmCapture('p','2418','przejety'),null);
});
test('obecny stan może unieważnić animację; inny gracz i stary token również',()=>{
 P.remember('p','2417','me','rywal','#123456');P.confirmCapture('p','2417','przejety');
 assert.equal(P.takeCapture('2417','inny',new Map([['2417',{owner:'inny'}]])),null);
 P.remember('p','2417','me','rywal','#123456');P.confirmCapture('p','2417','przejety');
 assert.equal(P.takeCapture('2417','me',new Map([['2417',{owner:'inny'}]])),null);
 P.remember('p','2417','me','rywal','#123456');
 const key='atlas-podboj-scena-v1',v=JSON.parse(sessionStorage.getItem(key));v.at-=31*60*1000;sessionStorage.setItem(key,JSON.stringify(v));
 assert.equal(P.confirmCapture('p','2417','przejety'),null);
});
test('wycofanie tylko do realnego sąsiada należącego do tego samego rywala',()=>{
 const p={k:'2417',lon:0,lat:0,nb:['2418','2419','2461']};
 const a={k:'2418',lon:1,lat:1},b={k:'2419',lon:2,lat:1},c={k:'2461',lon:.2,lat:.2},d={k:'2462',lon:.1,lat:.1};
 const byCode=new Map([a,b,c,d].map(x=>[x.k,x])),state=new Map([[a.k,{owner:'rywal'}],[b.k,{owner:'rywal'}],[c.k,{owner:'me'}],[d.k,{owner:'rywal'}]]);
 assert.equal(P.retreat(p,byCode,state,'rywal'),a);
 state.delete(a.k);assert.equal(P.retreat(p,byCode,state,'rywal'),b);
 state.delete(b.k);assert.equal(P.retreat(p,byCode,state,'rywal'),null);
});
test('animacja ma zwycięzcę, przegranego i efekt gwiazd; respektuje ograniczenie ruchu oraz brak powtórki przy otwarciu',()=>{
 const v={skin:'pl',enemy:'de',barwa:'#123456'};
 assert.match(P.scene(v),/ball-pl/);assert.match(P.scene(v),/ball-de/);assert.match(P.scene(v),/pd-impact/);assert.match(P.scene(v),/pd-bat-move/);
 assert.match(P.scene({skin:'pl'}),/ball-neutral/);
 assert.match(P.mapScene(v,{x:10,y:20},{x:20,y:25},.2),/--pd-out-x:50px;--pd-out-y:25px/);
 const css=fs.readFileSync('podboj-pionki.css','utf8'),js=fs.readFileSync('podboj-gra.js','utf8'),map=fs.readFileSync('podboj.js','utf8');
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(js,/if\(zap&&zap.wynik\)\{pokazKoniec\(zap.wynik,zap.res\|\|\[\]\);return;/);
 assert.match(js,/confirmCapture\(S.id,S.k,w.wynik\)/);
 assert.match(map,/PIONKI.takeCapture\(k,JA.me,STAN\)/);
 const html=fs.readFileSync('podboj.html','utf8');
 assert.match(html,/aria-controls="pd-pionki-panel" aria-expanded="false"/);
 assert.ok(html.indexOf('pd-mapa-pole')<html.indexOf('id="komunikaty"'));
});

test('brak przycisku testowego w wyborze pionka – tylko rzeczywiste przejęcia',()=>{
 const html=fs.readFileSync('podboj.html','utf8'),js=fs.readFileSync('podboj.js','utf8');
 assert.doesNotMatch(html,/pd-demo-przejecia|pd-demo-scena/);
 assert.doesNotMatch(js,/pd-demo-przejecia|pd-demo-scena/);
 assert.match(html,/id="pd-kraje"/);
 assert.match(js,/PIONKI.takeCapture/);
});
test('jednorazowy losowy przydział dopuszcza wyłącznie współczesne pionki uczestników bez wyboru',()=>{
 const sql=fs.readFileSync('narzedzia/podboj-losuj-brakujace-pionki.sql','utf8');
 const list=sql.match(/unnest\(array\[([^\]]+)\]/)[1].match(/'[a-z]+'/g).map(s=>s.slice(1,-1));
 assert.deepEqual(list,P.KRAJE.filter(k=>!['ah','pr','ron'].includes(k.id)).map(k=>k.id));
 assert.match(sql,/select owner as id from public.conq_powiaty/);
 assert.match(sql,/select gracz from public.conq_proby/);
 assert.match(sql,/select public_id from public.conq_portfel/);
 assert.match(sql,/order by random\(\)/);
 assert.equal((sql.match(/set conq_pionek=l.kod from losy l\s+where s.public_id=l.public_id and s.conq_pionek is null/g)||[]).length,2);
});
