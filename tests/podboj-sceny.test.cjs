const {test,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const S=require('../podboj-sceny.js'),P=require('../podboj-pionki.js');
const makeStore=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
beforeEach(()=>{global.localStorage=makeStore();global.sessionStorage=makeStore();});
const v={me:'ja',skin:'cz',ownNick:'Dawid',ownOutfit:{hat:'beanie',glasses:'round',medal:'order'},enemy:'pl',enemyNick:'Rywal',enemyOutfit:{hair:'curls',glasses:'square',medal:'rosette'},barwa:'#ba4532'};
test('Sceny są zależne od wyniku serwera, nie od liczby odpowiedzi ani lokalnego stanu',()=>{
 assert.deepEqual(S.fromResult(v,{wynik:'zdobyty',score:5}).map(s=>s.kind),['flag']);
 assert.deepEqual(S.fromResult(v,{wynik:'zdobyty',score:8}).map(s=>s.kind),['flag','fortress']);
 assert.deepEqual(S.fromResult(v,{wynik:'przejety',score:8}).map(s=>s.kind),['bonk','fortress']);
 assert.deepEqual(S.fromResult(v,{wynik:'umocniony',score:8}).map(s=>s.kind),['fortress']);
 assert.deepEqual(S.fromResult(v,{wynik:'stracony'}).map(s=>s.kind),['loss']);
 assert.deepEqual(S.fromResult(v,{wynik:'stolica_uszkodzona'}).map(s=>s.kind),['capital']);
 for(const wynik of ['wyzwanie','bez_zmian','czas','blad','za_malo','obronione'])assert.deepEqual(S.fromResult(v,{wynik,score:8}),[]);
 assert.deepEqual(S.fromResult(v,{wynik:'przejety',score:8,powtorka:true}),[]);
 assert.deepEqual(S.fromResult(null,{wynik:'przejety',score:8}),[]);
});
test('Obie rzeczywiste skórki i wszystkie aktywne elementy garderoby pojawiają się w scence',()=>{
 const s=S.scene(S.fromResult(v,{wynik:'przejety',score:7})[0]);
 for(const x of ['ball-cz','ball-pl','beanie','round','order','curls','square','rosette','pcs-fly','pcs-bat','pcs-impact','pcs-dizzy'])assert.ok(s.includes(x),x);
 const win=S.scene(S.fromResult(v,{wynik:'zdobyty',score:5})[0]);
 assert.match(win,/flag-cz/);assert.doesNotMatch(win,/pcs-fly|pcs-bat/);
 const lose=S.scene(S.fromResult(v,{wynik:'stracony'})[0]);assert.ok(lose.indexOf('ball-pl')<lose.indexOf('ball-cz'));
 const f=S.scene({kind:'fortress',attacker:{skin:'cz'}});assert.match(f,/pcs-castle/);
 const b=S.scene({kind:'siege',attacker:{skin:'cz'}});assert.match(b,/pcs-flames/);assert.match(b,/pcs-houses/);assert.match(b,/pcs-smoke/);
});
test('Nieznane lub złośliwe dane nie wstrzykują HTML i nie ujawniają prywatnej garderoby',()=>{
 const bad=S.scene({kind:'bonk',label:'<img onerror=alert(1)>',attacker:{skin:'"><script>',outfit:{hat:'<script>'},nick:'<img>',color:'url(javascript:1)'}});
 assert.doesNotMatch(bad,/<script>|<img |url\(javascript:/);assert.match(bad,/&lt;img/);
 assert.deepEqual(S.publicOutfit({stats:{avatar:{v:1,hat:'bad'}}}).hat,'');
 assert.deepEqual(S.publicOutfit({stats:{wardrobe:{hat:'beanie'}}}),{});
});
test('Feed odróżnia stratę od własnego przejęcia, odcięcie, twierdzę i zdarzenie stolicy',async()=>{
 const base={id:1,k:'2477',attacker:'a',defender:'d',attacker_pionek:'cz',defender_pionek:'pl'};
 const lookup=async id=>({outfit:{hat:id==='a'?'beanie':'beret'}});
 assert.equal((await S.fromEvent({...base,kind:'takeover'},'a',lookup)).kind,'bonk');
 const loss=await S.fromEvent({...base,kind:'takeover'},'d',lookup);
 assert.equal(loss.kind,'loss');assert.equal(loss.attacker.skin,'cz');assert.equal(loss.defender.outfit.hat,'beret');
 for(const [kind,want] of [['siege','siege'],['claim','flag'],['fortress','fortress'],['capital_hit','capital']])assert.equal((await S.fromEvent({...base,kind},'d',lookup)).kind,want);
 assert.equal(await S.fromEvent({...base,kind:'fake'},'d',lookup),null);
});
test('Wydarzenie nie powtarza się po przejściu między wynikiem a mapą, inny gracz ma osobną historię',()=>{
 const rows=[{id:1,k:'2477',attacker:'a',defender:'d'},{id:2,k:'2478',attacker:'a',defender:'x'},{id:3,k:'invalid',attacker:'a',defender:'d'}];
 assert.equal(S.unseen('a',rows).length,2);
 S.markShown('a',[1]);assert.deepEqual(S.unseen('a',rows).map(x=>x.id),[2]);
 assert.deepEqual(S.unseen('d',rows).map(x=>x.id),[1]);
});
test('Każdy flagowy motyw pionka ma odpowiadający mu symbol flagi; sceny obsługują ograniczony ruch i cache',()=>{
 const f=fs.readFileSync('podboj-flagi.svg','utf8');
 P.KRAJE.forEach(k=>assert.ok(f.includes('id="flag-'+k.id+'"'),k.id));
 const css=fs.readFileSync('podboj-sceny.css','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/translate\(93px,-156px\)/);
 for(const p of ['podboj-sceny.js?v=2','podboj-sceny.css?v=2','podboj-flagi.svg?v=1'])assert.ok(sw.includes(p),p);
 for(const file of ['podboj.html','wyzwanie.html'])assert.match(fs.readFileSync(file,'utf8'),/podboj-sceny\.js\?v=2/);
});
test('Odczyt dziennika przekazuje kursor i dane uwierzytelniające jedynie do skonfigurowanego RPC',async()=>{
 const originalFetch=global.fetch;
 try{
  global.Online={enabled:()=>true,dolaczony:()=>true,session:async()=>({access_token:'test-session'}),urzadzenie:()=>({id:'device',sekret:'test-secret'})};
  global.ONLINE_CONFIG={url:'https://test.supabase.co',key:'test-publishable'};
  let captured;
  global.fetch=async (url,opt)=>{captured={url,opt};return {ok:true,json:async()=>[{id:17}]}};
  assert.deepEqual(await S.feed(16),[{id:17}]);
  assert.equal(captured.url,'https://test.supabase.co/rest/v1/rpc/conq_wydarzenia');
  assert.deepEqual(JSON.parse(captured.opt.body),{p_device:'device',p_token:'test-secret',p_after:16});
  assert.equal(captured.opt.headers.Authorization,'Bearer test-session');
  global.fetch=async()=>({ok:false,status:404});await assert.rejects(S.feed(16));
 }finally{global.fetch=originalFetch;delete global.Online;delete global.ONLINE_CONFIG;}
});
test('Sekwencja pokazuje wpierw zdobycie, potem twierdzę; przycisk nie opuszcza wyniku gry',()=>{
 const target={innerHTML:'',isConnected:true,button:{},querySelector(){return this.innerHTML.includes('pcs-next')?this.button:null;}};
 S.playSequence(target,S.fromResult(v,{wynik:'zdobyty',score:8}));
 assert.match(target.innerHTML,/Powiat zdobyty/);assert.doesNotMatch(target.innerHTML,/Twierdza gotowa/);
 target.button.onclick();
 assert.match(target.innerHTML,/Twierdza gotowa/);assert.doesNotMatch(target.innerHTML,/pcs-next/);
});

test('Odbudowa tylko po potwierdzonym zdarzeniu odsieczy: role graczy, strój, ruiny, belki i domy',async()=>{
 const base={id:99,k:'2477',attacker:'a',defender:'d',attacker_pionek:'cz',defender_pionek:'pl'};
 const lookup=async id=>({outfit:{hat:id==='d'?'beret':'beanie',medal:'order'}});
 const e=await S.fromEvent({...base,kind:'relief'},'d',lookup);
 assert.equal(e.kind,'relief');assert.equal(e.attacker.skin,'pl');assert.equal(e.defending,true);
 assert.equal((await S.fromEvent({...base,kind:'relief'},'a',lookup)).defending,false);
 const html=S.scene(e);
 for(const x of ['pcs-rebuild-ruins','pcs-rebuild-beams','pcs-rebuilt-one','pcs-rebuilt-two','pcs-rebuild-hammer','ball-pl','beret','order']) assert.ok(html.includes(x),x);
 assert.doesNotMatch(html,/ball-cz|pcs-flames|pcs-bat/);
 assert.match(S.scene({kind:'relief',attacker:{skin:'pl'}}),/helmet/);
 assert.deepEqual(S.fromResult(v,{wynik:'relief',score:8}),[]);
 const css=fs.readFileSync('podboj-sceny.css','utf8');
 assert.match(css,/pcs-clear-ruins/);assert.match(css,/pcs-home-two/);assert.match(css,/prefers-reduced-motion:reduce[^{]*\{[^\n]*pcs-rebuild-ruins/);
});
