const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {potwierdz,identyczne,komunikat}=require('../przenosiny.js');
function fixture({user='a',state={konto:'a',wersja:2},contents={'karty-zetony':'7','saga-v1':'{"gw":{"1":3}}'},server=null,values={},sessionAfter=null}={}){
 let checks=0,sync=0,reads=0;
 const remote=server??{wersja:2,dane:{...contents}};
 const kv=Object.entries(values);
 const storage={length:kv.length,key:i=>kv[i][0],getItem:k=>values[k]??null};
 const online={session:async()=>{checks++;return (sessionAfter&&checks>1?sessionAfter:user)?{user:{id:sessionAfter&&checks>1?sessionAfter:user}}:null;},postep:{pobierz:async()=>{reads++;return remote;}}};
 const postep={stan:()=>state,nalezy:k=>Object.keys(contents).includes(k),zapisany:()=>({...contents}),synchronizuj:async()=>{sync++;return false;}};
 return {online,postep,storage,remote,calls:()=>({sync,reads})};
}
test('Potwierdzenie wymaga odczytu tego samego postępu z serwera, nawet kiedy zwykła synchronizacja mówi false (nic do zmiany)',async()=>{
 const x=fixture();assert.deepEqual(await potwierdz(x.online,x.postep,x.storage),{ok:true});
 assert.deepEqual(x.calls(),{sync:1,reads:1});
 assert.match(komunikat({ok:true}),/ranking, Podbój, wygląd maskotki/i);
 assert.equal(identyczne({a:'2',b:'1'},{b:'1',a:'2'}),true);
 assert.equal(identyczne({a:'2'},{a:2}),false);
});
test('Bez sesji i przy stanie innego konta nie wykonuje dodatkowego zapisu',async()=>{
 for(const [x,powod] of [[fixture({user:''}),'konto'],[fixture({state:{konto:'b',wersja:2}}),'inne-konto']]){
   const w=await potwierdz(x.online,x.postep,x.storage);assert.deepEqual(w,{ok:false,powod});assert.deepEqual(x.calls(),{sync:0,reads:0});
 }
});
test('Nie potwierdza, kiedy serwer ma niepełny, inny lub późniejszy zapis, a także gdy sesja zmieniła się w trakcie',async()=>{
 for(const server of [{dane:{},wersja:2},{dane:{'karty-zetony':'100'},wersja:2},{dane:{'karty-zetony':'7','saga-v1':'{"gw":{"1":3}}'},wersja:3},{}]){
   const x=fixture({server});assert.deepEqual(await potwierdz(x.online,x.postep,x.storage),{ok:false,powod:'niezgodny'});
 }
 const y=fixture({sessionAfter:'b'});assert.deepEqual(await potwierdz(y.online,y.postep,y.storage),{ok:false,powod:'konto'});
 assert.equal(y.calls().reads,0);
});
test('Duży klucz obecny lokalnie, ale pomijany przez synchronizację, nie daje pozytywnego potwierdzenia',async()=>{
 const x=fixture({values:{'karty-zetony':'x'.repeat(400000)}});
 assert.deepEqual(await potwierdz(x.online,x.postep,x.storage),{ok:false,powod:'za-duzy'});assert.deepEqual(x.calls(),{sync:0,reads:0});
 // Sekretów urządzenia nie badamy i nie eksportujemy.
 const s=fixture({values:{'ranking-urzadzenie':'x'.repeat(400000),'online-session':'s'}});
 assert.deepEqual(await potwierdz(s.online,s.postep,s.storage),{ok:true});
});
test('Brak połączenia nie wygląda jak gotowy zapis i nie nadaje żadnej nagrody',async()=>{
 const x=fixture();x.online.postep.pobierz=async()=>{throw Error('brak połączenia')};
 assert.deepEqual(await potwierdz(x.online,x.postep,x.storage),{ok:false,powod:'polaczenie'});
 assert.match(komunikat({ok:false,powod:'polaczenie'}),/Zostań na tym adresie/);
 const login=fs.readFileSync('logowanie.html','utf8'),profil=fs.readFileSync('profil.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(profil,/href="logowanie.html#przeniesienie"/);
 assert.match(login,/id="potwierdzZapis" hidden/);
 assert.match(login,/Przenosiny\.potwierdz\(Online,Postep,localStorage\)/);
 assert.match(login,/przenosiny\.js\?v=1/);
 assert.ok(sw.includes('./przenosiny.js?v=1'));
 const src=fs.readFileSync('przenosiny.js','utf8');
 assert.doesNotMatch(src,/\b(?:publish|publishGuest|rpcGracza|location|FileReader|setItem|removeItem|postMessage)\b/);
});
