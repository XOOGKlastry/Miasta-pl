/* Zapis postępu na koncie: scalanie dwóch urządzeń i kolejność zapisów. */
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
// serwer w pamięci: ta sama zasada wersji co funkcja postep_zapisz w bazie
function serwer(){const s={w:null};return {s,
  pobierz:async()=>s.w&&{dane:JSON.parse(JSON.stringify(s.w.dane)),wersja:s.w.wersja},
  zapisz:async(dane,w)=>{if(!w){if(s.w)return -1;s.w={dane,wersja:1};return 1;}if(!s.w||s.w.wersja!==w)return -1;s.w={dane,wersja:w+1};return w+1;}};}
function telefon(srv,start={},kto='gracz-1'){
  const db=new Map(Object.entries(start));if(kto)db.set('online-session','{}');
  const ls={getItem:k=>db.has(k)?db.get(k):null,setItem:(k,v)=>db.set(k,String(v)),removeItem:k=>db.delete(k),key:i=>[...db.keys()][i]??null,get length(){return db.size;}};
  const w={localStorage:ls,ONLINE_CONFIG:{},location:{pathname:'/logowanie.html'},document:{}};
  const Online={session:async()=>({user:{id:kto}}),postep:srv};w.Online=Online;
  const c={window:w,Online,Date,JSON,setInterval(){},setTimeout};vm.createContext(c);vm.runInContext(fs.readFileSync('postep.js','utf8'),c);return {P:w.Postep,db};
}
const {P}=telefon(serwer());const J=JSON.stringify;

test('Wysyłany jest tylko postęp, nigdy sesja, sekret urządzenia ani klucze admina',()=>{
  for(const k of ['online-session','ranking-urzadzenie','ranking-ja','admin-klucz','admin-token','admin-szkic-v1','pl-miasta-osm-v2','pkce-verifier','postep-stan'])assert.equal(P.nalezy(k),false,k);
  for(const k of ['karty-paczki','saga-v1','nauka-v1','wiecej-best-miks-dsm','pl-best-dsm-pl','szostka-2026-12-19','wydarzenie-2026-W51'])assert.equal(P.nalezy(k),true,k);
});
test('Scalanie: rekordy po większym, karty razem, gwiazdki po lepszym wyniku',()=>{
  const w=P.scal({'herb-best-x':'700','karty-paczki':J(['a','b']),'saga-v1':J({gw:{1:3,2:1}}),'nauka-v1':J({x:{ok:2,no:1}})},{'herb-best-x':'900','karty-paczki':J(['b','c']),'saga-v1':J({gw:{1:2,3:2}}),'nauka-v1':J({x:{ok:5,no:0},y:{ok:1}}),'online-session':'zle'});
  assert.equal(w['herb-best-x'],'900');assert.deepEqual(JSON.parse(w['karty-paczki']).sort(),['a','b','c']);
  assert.deepEqual(JSON.parse(w['saga-v1']).gw,{1:3,2:1,3:2});assert.deepEqual(JSON.parse(w['nauka-v1']),{x:{ok:5,no:1},y:{ok:1}});
  assert.equal('online-session' in w,false);
});
test('Scalanie: zagadka dnia nie miesza prób, seria dni po nowszym dniu, pseudonim z konta',()=>{
  const w=P.scal({'szostka-2026-12-19':J({proby:['x','y'],done:false}),'dzis-seria':J({d:'2026-12-19',n:1}),'nick':'Nowy'},{'szostka-2026-12-19':J({proby:['z'],done:true}),'dzis-seria':J({d:'2026-12-10',n:8}),'nick':'Ala'});
  assert.deepEqual(JSON.parse(w['szostka-2026-12-19']),{proby:['z'],done:true});assert.deepEqual(JSON.parse(w['dzis-seria']),{d:'2026-12-19',n:1});assert.equal(w.nick,'Ala');
});
test('Telefon i komputer: postęp przechodzi w obie strony, a wydane żetony nie wracają',async()=>{
  const srv=serwer(),tel=telefon(srv,{'karty-zetony':'25','karty-paczki':J(['a'])}),komp=telefon(srv,{});
  await tel.P.synchronizuj();assert.equal(await komp.P.synchronizuj(),true);
  assert.equal(komp.db.get('karty-zetony'),'25');
  tel.db.set('karty-zetony','0');tel.db.set('karty-paczki',J(['a','b']));await tel.P.wyslij();
  assert.equal(srv.s.w.dane['karty-zetony'],'0');
  komp.db.set('jokery','4');assert.equal(await komp.P.wyslij(),false,'konflikt czeka na menu');
  await komp.P.synchronizuj();await tel.P.synchronizuj();
  assert.equal(tel.db.get('jokery'),'4');assert.deepEqual(JSON.parse(komp.db.get('karty-paczki')).sort(),['a','b']);
});
test('Bez zmian nie ma zapisu, a inne konto na tym samym urządzeniu nie dostaje cudzego postępu',async()=>{
  const srv=serwer(),a=telefon(srv,{'jokery':'7'});await a.P.synchronizuj();await a.P.synchronizuj();await a.P.wyslij();assert.equal(srv.s.w.wersja,1);
  const srv2=serwer(),b=telefon(srv2,Object.fromEntries(a.db),'gracz-2');await b.P.synchronizuj();
  assert.equal(b.db.has('jokery'),false);assert.equal(Object.keys(srv2.s.w.dane).length,0);
});
