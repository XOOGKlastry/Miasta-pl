// Integration test using fresh, in-memory PostgreSQL through PGlite; no real database credentials.
// Install @electric-sql/pglite@0.6.4 in a temporary directory, then run:
// NODE_PATH=/path/to/temporary/node_modules node tests/podboj-stolice.integration.mjs
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {PGlite}=require('@electric-sql/pglite');
const {pgcrypto}=require('@electric-sql/pglite/contrib/pgcrypto');
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../supabase',import.meta.url));
const db=new PGlite({extensions:{pgcrypto}});
await db.waitReady;
const q=(sql,vals=[])=>db.query(sql,vals).then(r=>r.rows);
const exec=sql=>db.exec(sql);
await exec(`create role anon; create role authenticated;
  create schema auth; create schema extensions;
  create extension pgcrypto schema extensions;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('app.test_uid',true),'')::uuid $$;
  create table public.guest_scores(device_id uuid primary key, token_hash text not null,
    nickname text not null,visible boolean not null default false,points bigint not null default 0,
    cards int not null default 0,duel_points bigint not null default 0,duel_wins int not null default 0,
    updated_at timestamptz not null default now());`);
await exec(readFileSync(root+'/schema.sql','utf8'));
await exec(readFileSync(root+'/migrations/20261004_ranking_pojedynkow.sql','utf8'));
await exec(readFileSync(root+'/migrations/20261008_profile_wiadomosci.sql','utf8'));
// Historical repository migrations contain same-day forward references. Only the new migration
// is compiled under full function-body checking; old RPCs are executed by the tests below.
await exec('set check_function_bodies = off');
for(const f of readdirSync(root+'/migrations').sort().filter(f=>f.includes('podboj')||f.includes('wydarzenie_tygodnia'))){
  if(f.includes('podboj_stolice_wydarzenia')) await exec('set check_function_bodies = on');
  const sql=readFileSync(root+'/migrations/'+f,'utf8').replace(/create extension if not exists pg_cron;\s*select cron.schedule\([^;]+;/g,'');
  try{await exec(sql);console.log('APPLIED',f);}catch(e){console.error('FAIL',f,e.message,e.detail,e.where);process.exit(1);}
}
console.log('MIGRATION COMPLETE');
const A='11111111-1111-4111-8111-111111111111', B='22222222-2222-4222-8222-222222222222', C='33333333-3333-4333-8333-333333333333';
const U1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', U2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', U3='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const users={[A]:U1,[B]:U2,[C]:U3};
await q("insert into auth.users(id) values($1),($2),($3)",[U1,U2,U3]);
await q("insert into public.player_scores(user_id,public_id,nickname,visible,conq_pionek) values($1,$2,'Ala',true,'pl'),($3,$4,'Bartek',true,'cz'),($5,$6,'Cezary',true,'fr')",[U1,A,U2,B,U3,C]);
const as=async p=>q("select set_config('app.test_uid',$1,false)",[users[p]||'']);
const rpc=async (p,name,args=[],casts=[])=>{
  await as(p);
  const fields=args.map((_,i)=>'$'+(i+1)+(casts[i]?'::'+casts[i]:'')).join(',');
  return (await q('select public.'+name+'(null::uuid,null::text'+(fields?','+fields:'')+') as data',args))[0].data;
};
const start=(p,k,kind='atak',duel=null)=>rpc(p,'conq_start',[k,kind,duel],['text','text','uuid']);
const result=(p,id,score)=>rpc(p,'conq_wynik',[id,score],['uuid','int']);
const feed=(p,after=0)=>rpc(p,'conq_wydarzenia',[after],['bigint']);
const tick=()=>exec('select public._conq_tick();');
const row=(k)=>q('select owner,score from public.conq_powiaty where k=$1',[k]).then(r=>r[0]);
const progress=(p,k)=>q('select wygrane from public.conq_stolica_ataki where attacker=$1 and k=$2',[p,k]).then(r=>r[0]?.wygrane||0);
const place=(k,p,s)=>q('insert into public.conq_powiaty(k,owner,score) values($1,$2,$3)',[k,p,s]);
const reset=async()=>{
  await exec('truncate public.conq_powiaty, public.conq_proby, public.conq_pojedynki, public.conq_oblezenia, public.conq_stolica_ataki, public.conq_zdarzenia, public.conq_portfel, public.conq_zadania, public.conq_stolice_zdobyte, public.conq_skarby, public.player_messages restart identity;');
  await q('insert into public.conq_portfel(public_id,monety) values($1,1000),($2,1000),($3,1000)',[A,B,C]);
};
const cap=(p,k)=>q('update public.conq_portfel set stolica=$1,stolica_od=clock_timestamp() where public_id=$2',[k,p]);
const assertOwner=async(k,p,s)=>assert.deepEqual(await row(k),{owner:p,score:s});
const assertEvent=(r,kind,hits=null)=>{
  const e=r.events.find(e=>e.kind===kind);
  assert.ok(e,JSON.stringify(r));
  assert.equal(e.capital_hits,hits); return e;
};

await reset(); await place('0201',B,4); await place('0209',A,5); await place('0212',C,5); await cap(B,'0201');
const a1=await start(A,'0201'); assert.deepEqual(a1.stolica_postep,{wygrane:0,wymagane:3});
let r=await result(A,a1.id,6);
assert.equal(r.wynik,'stolica_uszkodzona');assert.deepEqual(r.stolica_postep,{wygrane:1,wymagane:3});
const e1=assertEvent(r,'capital_hit',1);assert.equal(e1.attacker,A);assert.equal(e1.defender,B);assert.equal(e1.attacker_pionek,'pl');assert.equal(e1.defender_pionek,'cz');
await assertOwner('0201',B,4);assert.equal(await progress(A,'0201'),1);
r=await result(A,a1.id,8);assert.equal(r.powtorka,true);assert.equal(r.stolica_postep.wygrane,1);assert.deepEqual(r.events,[]);
r=await result(A,(await start(A,'0201')).id,5);assert.equal(r.wynik,'za_malo');assert.equal(await progress(A,'0201'),1);
r=await result(C,(await start(C,'0201')).id,6);assert.equal(r.wynik,'stolica_uszkodzona');assert.equal(await progress(C,'0201'),1);
r=await result(A,(await start(A,'0201')).id,6);assert.equal(r.stolica_postep.wygrane,2);await assertOwner('0201',B,4);
const pending=await start(A,'0201');await q("update public.conq_powiaty set tarcza_do=now()+interval '1 hour' where k='0201'");
r=await result(A,pending.id,8);assert.equal(r.wynik,'anulowany');assert.equal(await progress(A,'0201'),2);
await assert.rejects(start(A,'0201'),/tarcza/);
await q("update public.conq_powiaty set tarcza_do=null where k='0201'");
const my=await rpc(A,'conq_ja');assert.deepEqual(my.stolice_ataki['0201'],{wygrane:2,wymagane:3});assert.equal(typeof my.koszt_ataku_przyrost,'number');
const before=(await q('select monety from public.conq_portfel where public_id=$1',[B]))[0].monety;
r=await result(A,(await start(A,'0201')).id,6);
assert.equal(r.wynik,'przejety');assert.equal(r.stolica_postep.wygrane,3);
assertEvent(r,'takeover',3);await assertOwner('0201',A,6);assert.equal(await progress(A,'0201'),0);assert.equal(await progress(C,'0201'),0);
const bWallet=(await q('select stolica,monety from public.conq_portfel where public_id=$1',[B]))[0];
assert.equal(bWallet.stolica,null);assert.equal(bWallet.monety,before-Math.floor(before*.2));assert.equal(r.lup,Math.floor(before*.2));
const aFeed=await feed(A);const bFeed=await feed(B);const cFeed=await feed(C);
assert.deepEqual(aFeed.map(e=>e.kind),['capital_hit','capital_hit','takeover']);
assert.deepEqual(bFeed.map(e=>e.kind),['capital_hit','capital_hit','capital_hit','takeover']);
assert.deepEqual(cFeed.map(e=>e.kind),['capital_hit']);
assert.deepEqual((await feed(A,aFeed[0].id)).map(e=>e.id),aFeed.slice(1).map(e=>e.id));
assert.equal(Object.hasOwn(e1,'txn'),false);
await assert.rejects(feed('unknown'),/dołącz/);
console.log('PASS three wins, replay, independent attackers, failure, shield, loot, own feed, privacy, progressive-price fields');

await reset();await place('0201',B,4);await place('0209',A,5);await place('0210',B,5);await cap(B,'0201');
r=await result(A,(await start(A,'0201')).id,6);assert.equal(r.stolica_postep.wygrane,1);
await cap(B,'0210');await cap(B,'0201');assert.equal(await progress(A,'0201'),0);
r=await result(A,(await start(A,'0201')).id,6);assert.equal(r.stolica_postep.wygrane,1);
const old=await start(A,'0201');
await q("update public.conq_powiaty set owner=$1,since=clock_timestamp() where k='0201'",[C]);await cap(C,'0201');
assert.equal((await result(A,old.id,8)).wynik,'anulowany');assert.equal(await progress(A,'0201'),0);
await assert.rejects(exec('select public._conq_przejmij(\'0201\',\''+A+'\',8)'),/trzech/);
console.log('PASS reset on capital move / owner change, stale attempt rejected, direct takeover guard');

await reset();r=await result(A,(await start(A,'0201')).id,8);assert.equal(r.wynik,'zdobyty');
assert.deepEqual(r.events.map(e=>e.kind),['claim','fortress']);await assertOwner('0201',A,8);
r=await result(A,(await start(A,'0209')).id,5);assert.equal(r.wynik,'zdobyty');assert.deepEqual(r.events.map(e=>e.kind),['claim']);
r=await result(A,(await start(A,'0209')).id,8);assert.equal(r.wynik,'umocniony');assert.deepEqual(r.events.map(e=>e.kind),['fortress']);
console.log('PASS claim and fortress animations only after real matching results');

await reset();await place('0201',B,8);await place('0209',A,5);await cap(B,'0201');
async function duel(){
 const s=await start(A,'0201','pojedynek');let a=await result(A,s.id,7);assert.equal(a.wynik,'wyzwanie');
 return (await q("select id from public.conq_pojedynki where k='0201' and status='czeka'"))[0].id;
}
let duelId=await duel();let defend=await start(B,'0201','obrona',duelId);
r=await result(B,defend.id,6);assert.equal(r.wynik,'stolica_uszkodzona');assert.equal(r.stolica_postep.wygrane,1);
assertEvent(r,'capital_hit',1);await assertOwner('0201',B,8);assert.equal((await result(B,defend.id,0)).powtorka,true);
duelId=await duel();await q("update public.conq_pojedynki set expires=now()-interval '1 second' where id=$1",[duelId]);await tick();await tick();
assert.equal(await progress(A,'0201'),2);await assertOwner('0201',B,8);
duelId=await duel();defend=await start(B,'0201','obrona',duelId);
r=await result(B,defend.id,6);assert.equal(r.wynik,'stracony');assert.equal(r.stolica_postep.wygrane,3);
assertEvent(r,'takeover',3);await assertOwner('0201',A,7);assert.equal(await progress(A,'0201'),0);
assert.deepEqual((await feed(A)).map(e=>e.kind),['capital_hit','capital_hit','takeover']);
console.log('PASS capital fortress duel, walkover once, defender replay, asynchronous loss');

await reset();await exec("insert into public.conq_sasiedzi(k,nb) values('9901','9901'),('9901','9902'),('9902','9901'),('9902','9902'),('9903','9903'),('9903','9904'),('9904','9903'),('9904','9904') on conflict do nothing;");
await place('9901',B,6);await place('9902',A,5);await place('9903',B,5);await place('9904',B,5);await cap(B,'9901');
await tick();await tick();assert.equal(await progress(A,'9901'),0);
assert.deepEqual((await feed(A)).map(e=>e.kind),['siege']);
for(let i=1;i<=3;i++){
  await q("update public.conq_oblezenia set start=now()-interval '48 hours 1 second',koniec=now()-interval '1 second' where k='9901'");
  await tick();await tick();
  if(i<3){assert.equal(await progress(A,'9901'),i);await assertOwner('9901',B,6);}
}
await assertOwner('9901',A,4);assert.equal(await progress(A,'9901'),0);
assert.deepEqual((await feed(A)).map(e=>[e.kind,e.capital_hits]),[['siege',null],['capital_hit',1],['capital_hit',2],['siege_capture',3]]);
console.log('PASS cut-off starts once, only full 48h cycles hit, third cycle captures');


// Odsiecz: poprzednia składowa jest zapamiętana, same zmiany oblegającego,
// wygaśnięcie i zniknięcie odcięcia NIE oznaczają odbudowy.
await exec("insert into public.conq_sasiedzi(k,nb) values('9911','9911'),('9911','9912'),('9912','9911'),('9912','9912'),('9912','9913'),('9913','9912'),('9913','9913'),('9913','9914'),('9914','9913'),('9914','9914') on conflict do nothing;");
async function reliefFixture(){
 await reset();await place('9911',B,6);await place('9912',A,5);await place('9913',B,5);await place('9914',B,5);
 await tick();
 assert.deepEqual((await q("select relief_anchor from public.conq_oblezenia where k='9911'"))[0].relief_anchor,['9913','9914']);
 assert.equal((await feed(B)).filter(e=>e.kind==='siege').length,1);
}
const relieved=async p=>(await feed(p)).filter(e=>e.kind==='relief');
await reliefFixture();
r=await result(B,(await start(B,'9912')).id,6);assert.equal(r.wynik,'przejety');
await tick();await tick();
const re=await relieved(B);assert.equal(re.length,1);assert.equal(re[0].k,'9911');assert.equal(re[0].attacker,A);assert.equal(re[0].defender,B);assert.equal(re[0].score,6);
assert.equal((await relieved(A))[0].id,re[0].id);assert.deepEqual(await relieved(C),[]);await assertOwner('9911',B,6);
assert.equal((await q("select aktywne from public.conq_oblezenia where k='9911'"))[0].aktywne,false);
assert.equal((await q("select count(*)::int as n from public.conq_stolica_ataki"))[0].n,0);
console.log('PASS relief requires genuine reconnection and emits one persistent event to original participants');

await reliefFixture();await q("delete from public.conq_powiaty where k='9912'");await tick();assert.deepEqual(await relieved(B),[]);
await reliefFixture();await q("delete from public.conq_powiaty where k in ('9913','9914')");await tick();assert.deepEqual(await relieved(B),[]);
await reliefFixture();await q("update public.conq_powiaty set owner=$1 where k='9912'",[C]);await tick();assert.deepEqual(await relieved(B),[]);
assert.equal((await q("select oblegajacy from public.conq_oblezenia where k='9911'"))[0].oblegajacy,C);
await reliefFixture();await q("update public.conq_oblezenia set koniec=now()-interval '1 second' where k='9911'");await tick();
assert.deepEqual(await relieved(B),[]);assert.ok((await feed(B)).some(e=>e.kind==='siege_capture'));await assertOwner('9911',A,4);
await reliefFixture();r=await result(A,(await start(A,'9911')).id,7);assert.equal(r.wynik,'przejety');await tick();assert.deepEqual(await relieved(B),[]);
console.log('PASS no false relief for released neighbor, mainland lost, new besieger, expired siege or captured county');

// Backfill tylko nadal potwierdzonych, aktywnych oblężeń, bez odtwarzania historii.
const reliefMigration=readFileSync(root+'/migrations/'+readdirSync(root+'/migrations').find(f=>f.includes('podboj_odbudowa_odciecia')),'utf8');
await reliefFixture();await q("update public.conq_oblezenia set relief_anchor='{}' where k='9911'");await exec(reliefMigration);
assert.deepEqual((await q("select relief_anchor from public.conq_oblezenia where k='9911'"))[0].relief_anchor,['9913','9914']);assert.deepEqual(await relieved(B),[]);
await reliefFixture();await q("update public.conq_oblezenia set relief_anchor='{}' where k='9911'");
await q("update public.conq_powiaty set owner=$1 where k='9912'",[B]);await exec(reliefMigration);await tick();assert.deepEqual(await relieved(B),[]);
assert.equal((await q("select has_function_privilege('anon','public._conq_relief_emit()','execute') as yes"))[0].yes,false);
console.log('PASS cautious existing-siege metadata backfill and private trigger privileges');

await reset();
await q("insert into public.conq_powiaty(k,owner,score) select distinct k,$1::uuid,5 from public.conq_sasiedzi where k not like '99%' on conflict do nothing",[A]);
const nationwideStart=performance.now();
const mainland=(await q("select public._conq_relief_mainland($1) as ks",[A]))[0].ks;
assert.equal(mainland.length,(await q('select count(*)::int as n from public.conq_powiaty'))[0].n);
console.log('PASS nationwide bounded component search:',mainland.length,'counties,',Math.round(performance.now()-nationwideStart),'ms in local PGlite');


await reliefFixture();
const perms=(await q("select has_table_privilege('anon','public.conq_zdarzenia','select') as direct_feed, has_table_privilege('authenticated','public.conq_stolica_ataki','insert') as direct_progress, has_function_privilege('anon','public._conq_stolica_wygrana(text,uuid,uuid,int)','execute') as direct_hit, has_function_privilege('anon','public.conq_wydarzenia(uuid,text,bigint)','execute') as rpc_feed"))[0];
assert.deepEqual(perms,{direct_feed:false,direct_progress:false,direct_hit:false,rpc_feed:true});
console.log('PASS security grants');

await q("insert into public.guest_scores(device_id,public_id,token_hash,nickname) values('dddddddd-dddd-4ddd-8ddd-dddddddddddd',$1,'fake','Ala')",[A]);
const n=(await q('select count(*)::int as n from public.conq_zdarzenia where attacker=$1 or defender=$1',[A]))[0].n;
assert.ok(n>0);
await q('delete from public.guest_scores where public_id=$1',[A]);
assert.equal((await q('select count(*)::int as n from public.conq_zdarzenia where attacker=$1 or defender=$1',[A]))[0].n,n);
await q('delete from public.player_scores where public_id=$1',[A]);
assert.equal((await q('select count(*)::int as n from public.conq_zdarzenia where attacker=$1 or defender=$1',[A]))[0].n,0);
console.log('PASS profile deletion purges identifiers; guest-to-account transfer retains history');
await db.close();
