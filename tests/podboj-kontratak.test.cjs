const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const K=require('../podboj-kontratak.js');
const me='11111111-1111-4111-8111-111111111111',rival='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333';
const e=(id,k,kind,attacker,defender)=>({id,k,kind,attacker,defender,attacker_nick:'Gracz',created:'2026-12-30T00:00:00Z'});
const loss=(id,k='2469')=>e(id,k,'takeover',rival,me);
const win=(id,k='2469')=>e(id,k,'takeover',me,rival);

test('Kontratak wynika tylko z przejęcia/utraty powiatu przez właściwego gracza',()=>{
 const map=K.reduce(new Map(),[
  loss(1),e(2,'2468','siege',rival,me),e(3,'2467','capital_hit',rival,me),
  e(4,'2466','takeover',rival,other),e(5,'abc','takeover',rival,me),e(-3,'2465','takeover',rival,me),
  e(6,'2464','siege_capture',other,me)
 ],me);
 assert.deepEqual(K.active(map,me,new Map([['2469',{owner:rival}],['2464',{owner:other}]] )).map(m=>m.k),['2464','2469']);
 assert.equal(map.size,2);
});
test('Odbicie kończą rzeczywiste zdarzenia przejęcia, także po rozstrzygnięciu poza aktywną sesją',()=>{
 const map=K.reduce(new Map(),[loss(1),win(2),win(2),e(3,'2468','takeover',me,rival),loss(4,'2469')],me);
 assert.equal(map.get('2469').loss,4);assert.equal(map.get('2469').recovered,false);
 K.reduce(map,[e(3,'2469','claim',me,null)],me);assert.equal(map.get('2469').recovered,false);
 K.reduce(map,[e(5,'2469','siege_capture',me,rival)],me);
 assert.equal(map.get('2469').recovered,true);assert.equal(map.get('2469').recovery,5);
 assert.equal(K.active(map,me,new Map([['2469',{owner:me}]])).length,0);
 assert.equal(K.recent(map,me,new Map([['2469',{owner:me}]]),Date.parse('2026-12-30T01:00Z')).length,1);
 assert.equal(K.recent(map,me,new Map([['2469',{owner:rival}]]),Date.parse('2026-12-30T01:00Z')).length,0);
 const old=K.reduce(new Map(),[win(20),loss(10)],me);assert.equal(K.active(old,me,new Map()).length,0);
});
test('Zwykły atak, wolny powiat, twierdza, stolica i blokady korzystają z tych samych warunków',()=>{
 const ja={limit:5,ataki:2},base={s:{score:4},moj:false,obok:true,ile:2,przebij:true};
 assert.equal(K.decide(base,ja).kind,'atak');assert.equal(K.decide(base,ja).cel,5);
 assert.equal(K.decide({...base,stolicaRywala:true},ja).cel,6);
 assert.match(K.decide({...base,stolicaRywala:true},ja).desc,/trzy bitwy/);
 assert.equal(K.decide({...base,wolny:true,przebij:false,zdobadz:true},ja).cel,5);
 assert.equal(K.decide({...base,s:{score:8},przebij:false,pojedynek:true},ja).kind,'pojedynek');
 assert.match(K.decide({...base,s:{score:8},przebij:false,pojedynek:true},ja).desc,/24 h/);
 for(const [m,j,pattern] of [
  [{...base,s:{score:4,pojedynek:true}},ja,/pojedynek/],
  [{...base,chroniony:true},ja,/ochronę/],
  [{...base,oslona:true},ja,/tarcza|tarczą/],
  [{...base,obok:false},ja,/granicy/],
  [{...base,ile:0,stolicaRywala:true},ja,/nowym starcie/],
  [{...base,ile:0,s:{score:8}},ja,/nowym starcie/],
  [base,{limit:5,ataki:5},/limit ataków/]
 ]){
  const a=K.decide(m,j);assert.equal(a.kind,null);assert.match(a.reason,pattern);
 }
});
test('Niezależna historia odtwarza stare straty i paginuje; przełączenie konta nie ujawnia poprzednich misji',async()=>{
 const rows=Array.from({length:100},(_,i)=>e(i+1,'2469','fortress',me,null));
 rows[5]=loss(6);rows.push(loss(101,'2468'),win(102));
 const calls=[],history=K.createHistory(async after=>{calls.push(after);return rows.filter(r=>r.id>after).slice(0,100);},()=>{});
 await history.sync(me);
 assert.deepEqual(calls,[0,100]);assert.equal(history.ready,true);
 assert.equal(history.map.get('2469').recovered,true);assert.equal(history.map.get('2468').loss,101);
 await history.sync(other);assert.equal(history.me,other);assert.equal(history.map.size,0);
 assert.equal(calls.at(-1),0);
});
test('Wynik wyświetla celebrację tylko dla konkretnej misji, realnego zdarzenia i świeżego przejęcia',()=>{
 const items=new Map();global.sessionStorage={setItem:(k,v)=>items.set(k,v),getItem:k=>items.get(k)||null};
 try{
  K.rememberAttempt('a','2469',me,{k:'2469',loss:9});
  assert.equal(K.finished('a','2469',me,{wynik:'przejety',events:[win(10)]}),true);
  assert.equal(K.finished('a','2469',me,{wynik:'przejety',powtorka:true,events:[win(10)]}),false);
  assert.equal(K.finished('a','2469',me,{wynik:'przejety',events:[win(8)]}),false);
  assert.equal(K.finished('a','2469',me,{wynik:'przejety',events:[e(10,'2469','takeover',rival,me)]}),false);
  assert.equal(K.finished('a','2469',other,{wynik:'przejety',events:[win(10)]}),false);
  assert.equal(K.finished('b','2469',me,{wynik:'przejety',events:[win(10)]}),false);
  for(const wynik of ['wyzwanie','stolica_uszkodzona','za_malo','stracony','bez_zmian'])assert.equal(K.finished('a','2469',me,{wynik,events:[win(10)]}),false);
  assert.match(K.resultBanner('<x>'),/&lt;x&gt;/);assert.doesNotMatch(K.resultBanner('<x>'),/<x>/);
 }finally{delete global.sessionStorage}
});
test('Misja renderuje tylko znany powiat, prawdziwego rywala i przyciski będące zwykłym atakiem / mapą',()=>{
 const map=K.reduce(new Map(),[loss(1)],me);
 const state=new Map([['2469',{owner:rival,nick:'<img onerror=alert(1)>',score:4}]]);
 const mapBtn={dataset:{pkoMap:'2469'}},attackBtn={dataset:{pkoAttack:'2469'}};
 const box={innerHTML:'',hidden:true,querySelector(){return null;},querySelectorAll(sel){return sel==='[data-pko-map]'?[mapBtn]:this.innerHTML.includes('data-pko-attack')?[attackBtn]:[];}};
 const history={me,ready:true,failed:false,map};let selected='',attacked='';
 const ctx={me,state,byCounty:new Map([['2469',{full:'Tychy'}]]),eligibility:()=>({kind:'atak',cel:5,reason:'',desc:''})};
 K.render(box,history,ctx,{navigate:k=>{selected=k;},attack:k=>{attacked=k;}});
 assert.equal(box.hidden,false);assert.match(box.innerHTML,/Tychy/);assert.match(box.innerHTML,/&lt;img/);assert.doesNotMatch(box.innerHTML,/<img onerror/);
 mapBtn.onclick();attackBtn.onclick();assert.equal(selected,'2469');assert.equal(attacked,'2469');
 K.render(box,history,{...ctx,eligibility:()=>({kind:null,reason:'Powiat chroniony tarczą'})},{navigate(){},attack(){}});
 assert.doesNotMatch(box.innerHTML,/data-pko-attack/);assert.match(box.innerHTML,/chroniony tarczą/);
});
test('Integracja misji korzysta z istniejącego conq_start i nie zmienia ekonomii',()=>{
 const s=fs.readFileSync('podboj.js','utf8'),q=fs.readFileSync('podboj-gra.js','utf8'),html=fs.readFileSync('podboj.html','utf8'),quiz=fs.readFileSync('wyzwanie.html','utf8'),css=fs.readFileSync('podboj-kontratak.css','utf8');
 assert.match(s,/graj\(k,ocena\.kind,null,b\)/);assert.match(s,/Online\.podboj\.start\(k,rodzaj,pojedynek\)/);
 assert.match(s,/kontrHistoria\.sync\(JA\?\.me\)/);assert.match(s,/KONTRATAK\.rememberAttempt\(r\.id,k,JA\.me/);
 assert.match(s,/data-scene-counter/);assert.match(q,/swiezy&&kontratakOdbity/);
 for(const h of [html,quiz]){assert.match(h,/podboj-kontratak\.js\?v=1/);assert.match(h,/podboj-kontratak\.css\?v=1/);}
 assert.match(css,/prefers-reduced-motion:reduce/);
});
