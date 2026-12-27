const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(enabled=true){const db=new Map(),calls=[];const c={window:{ONLINE_CONFIG:{url:enabled?'https://test.supabase.co':'',key:enabled?'public-key':''}},localStorage:{getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)},fetch:async (url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({access_token:'token',refresh_token:'refresh',expires_in:3600,user:{id:'u'}})}},Date,console};vm.createContext(c);vm.runInContext(fs.readFileSync('online.js','utf8'),c);return {api:c.window.Online,db,calls};}
test('Brak konfiguracji: konta wyłączone, próba logowania ma czytelny błąd',async()=>{const {api,calls}=setup(false);assert.equal(api.enabled(),false);await assert.rejects(api.email('a@b.pl'),/konfiguracji/);assert.equal(calls.length,0);});
test('E-mail OTP tworzy konto i sesję bez hasła',async()=>{const {api,db,calls}=setup();await api.email('a@b.pl');await api.verify('a@b.pl','123456');assert.equal(JSON.parse(calls[0].options.body).create_user,true);assert.equal(JSON.parse(calls[1].options.body).type,'email');assert.equal((await api.session()).user.id,'u');assert.ok(db.has('online-session'));});
test('Równoległe odnowienie sesji wykonuje jedną prośbę',async()=>{const {api,db,calls}=setup();db.set('online-session',JSON.stringify({expires_at:0,refresh_token:'r'}));await Promise.all([api.session(),api.session()]);assert.equal(calls.length,1);assert.match(calls[0].url,/grant_type=refresh_token/);});
test('Wylogowanie usuwa sesję, punkty liczą trafienia, nie żetony',async()=>{const {api,db}=setup();await api.verify('a@b.pl','123456');db.set('nauka-v1',JSON.stringify({a:{ok:3,no:9},b:{ok:2}}));db.set('karty-zetony','100');assert.equal(api.points(),50);await api.logout();assert.equal(await api.session(),null);assert.equal(db.get('karty-zetony'),'100');});
test('Google: przycisk dostaje skrót nonce, Supabase wartość jawną, a bez identyfikatora przycisku nie ma',async()=>{
 const {webcrypto,createHash}=require('node:crypto');
 const zbuduj=id=>{const db=new Map(),calls=[],g={};const c={window:{ONLINE_CONFIG:{url:'https://test.supabase.co',key:'public-key',googleClientId:id}},crypto:webcrypto,TextEncoder,localStorage:{getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)},fetch:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({access_token:'t',refresh_token:'r',expires_in:3600,user:{id:'u'}})}},Date,console};
  c.google=c.window.google={accounts:{id:{initialize:o=>g.o=o,renderButton:()=>g.przycisk=true}}};vm.createContext(c);vm.runInContext(fs.readFileSync('online.js','utf8'),c);return {api:c.window.Online,calls,g,db};};
 const a=zbuduj('123-abc.apps.googleusercontent.com');let wejscie;assert.equal(await a.api.googlePrzycisk({clientWidth:320},f=>wejscie=f()),true);assert.ok(a.g.przycisk);
 a.g.o.callback({credential:'token-google'});await wejscie;const b=JSON.parse(a.calls[0].options.body);
 assert.match(a.calls[0].url,/grant_type=id_token$/);assert.equal(b.provider,'google');assert.equal(b.id_token,'token-google');assert.notEqual(b.nonce,a.g.o.nonce);assert.equal(createHash('sha256').update(b.nonce).digest('hex'),a.g.o.nonce);assert.ok(a.db.has('online-session'));
 const z=zbuduj('');assert.equal(await z.api.googlePrzycisk({clientWidth:320},()=>{}),false);assert.equal(z.g.przycisk,undefined);
});
test('Podbój: osobna kosmetyczna preferencja nie publikuje wyniku ani stanu mapy',async()=>{
 const {api,db,calls}=setup();
 db.set('ranking-urzadzenie',JSON.stringify({id:'device-fixture',sekret:'fake-secret-for-unit-test-only'}));
 db.set('online-session',JSON.stringify({access_token:'fixture-token',expires_at:Date.now()+3600000}));
 await api.podboj.pionki();await api.podboj.pionek(null);await api.podboj.pionek('ah');
 assert.deepEqual(calls.map(c=>c.url.split('/').pop()),['conq_pionki','conq_pionek','conq_pionek']);
 assert.deepEqual(JSON.parse(calls[0].options.body),{});
 assert.equal(JSON.parse(calls[1].options.body).p_kod,null);
 assert.deepEqual(JSON.parse(calls[2].options.body),{p_device:'device-fixture',p_token:'fake-secret-for-unit-test-only',p_kod:'ah'});
 assert.equal(calls[2].options.headers.Authorization,'Bearer fixture-token');
});
test('Kody pionków w kliencie są dokładnie dozwolonymi kodami bazy',()=>{
 const skins=require('../podboj-pionki.js').KRAJE.map(x=>x.id).sort();
 const sql=fs.readFileSync('supabase/migrations/20261224_podboj_pionki.sql','utf8');
 for(const m of sql.matchAll(/conq_pionek in \(([^)]+)\)|p_kod not in\s*\(([^)]+)\)/g)){
  const list=[...(m[1]||m[2]).matchAll(/'([^']+)'/g)].map(x=>x[1]).sort();
  assert.deepEqual(list,skins);
 }
 assert.equal([...sql.matchAll(/conq_pionek in \(|p_kod not in\s*\(/g)].length,3);
 assert.match(sql,/s\.user_id = auth\.uid\(\) and s\.public_id = v_me/);
 assert.match(sql,/s\.device_id = p_device/);
 assert.match(sql,/s\.token_hash = encode\(extensions\.digest\(p_token, 'sha256'\), 'hex'\)/);
 assert.match(sql,/select distinct p\.owner from public\.conq_powiaty p where p\.owner is not null/);
});

test('Publiczne kosmetyki przechodzą przez istniejący stats JSONB tylko za zgodą i bez danych lokalnego profilu',async()=>{
 const db=new Map(),calls=[];const id='11111111-2222-4333-8444-555555555555';const localStorage={getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 const c={window:{ONLINE_CONFIG:{url:'https://test.supabase.co',key:'fixture-anon'},localStorage},localStorage,Karty:{zaladuj:async()=>{},migracja:()=>{},dane:()=>({PO_K:{},g:[]}),zdobyte:()=>({mam:new Set()}),KOLEJ:[],odznaki:()=>({})},fetch:async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>id}},Date,console};
 vm.createContext(c);vm.runInContext(fs.readFileSync('wardrobe.js','utf8'),c);vm.runInContext(fs.readFileSync('online.js','utf8'),c);const api=c.window.Online;
 db.set('ranking-urzadzenie',JSON.stringify({id,sekret:'fixture-secret-that-is-never-sent-to-real-server'}));db.set('profil-v1',JSON.stringify({id:'local-owner',email:'private-fixture'}));db.set('atlas-gablota-v1',JSON.stringify({owner:'local-owner',wardrobe:{hair:'curls',glasses:'round',medal:'rosette',hat:'',html:'<script>'},cards:['secret-code']}));
 db.set('ranking-profile',JSON.stringify({nick:'Fixture',visible:true,avatar:true,avatarOwner:'device:'+id}));await api.publishGuest('Fixture',true,true);const st=calls.at(-1).body.p_stats;assert.equal(st.avatar.hair,'curls');assert.deepEqual(st.avatar,{v:1,hat:'',hair:'curls',glasses:'round',medal:'rosette'});assert.doesNotMatch(JSON.stringify(st),/local-owner|secret-code|private-fixture|script/);
 db.set('online-session',JSON.stringify({user:{id:'other-account'},access_token:'fixture-token',expires_at:Date.now()+3600000}));assert.equal(api.avatarAllowed(),false);await api.publish('Fixture',true,true);assert.equal(calls.at(-1).body.p_stats.avatar,undefined);db.delete('online-session');await api.publishGuest('Fixture',false,true);assert.equal(calls.at(-1).body.p_stats.avatar,undefined);db.set('ranking-profile',JSON.stringify({nick:'Fixture',visible:true,avatar:false}));await api.publishGuest('Fixture',true,true);assert.equal(calls.at(-1).body.p_stats.avatar,undefined);
});
