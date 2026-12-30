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
const my=async(p)=>rpc(p,'conq_sklep');
const buy=(p,k,c)=>rpc(p,'conq_sklep_kup',[k,c],['text','int']);
const put=(p,k,c)=>rpc(p,'conq_sklep_zaloz',[k,c],['text','text']);
const look=(p,id)=>rpc(p,'conq_sklep_wyglad',[id],['uuid']);
await q('insert into public.conq_portfel(public_id,monety) values($1,1000),($2,100),($3,1000)',[A,B,C]);
const initial=await my(A);assert.equal(initial.katalog.length,9);assert.equal(initial.monety,1000);assert.deepEqual(initial.zakupy,[]);assert.deepEqual(initial.stroj,{});
await assert.rejects(buy(A,'marshal',1),/Cena się zmieniła/);await assert.rejects(buy(A,'marshal',-160),/Cena się zmieniła/);await assert.rejects(buy(A,'fictional',0),/Nieznany/);await assert.rejects(buy(B,'marshal',160),/Za mało/);await assert.rejects(put(A,'hat','marshal'),/Nie masz/);await assert.rejects(put(A,'bogus',null),/Nieznana/);assert.equal((await my(A)).monety,1000);
const bought=await buy(A,'marshal',160);assert.equal(bought.monety,840);assert.deepEqual(bought.zakupy,['marshal']);assert.deepEqual(bought.stroj,{});assert.equal((await buy(A,'marshal',160)).monety,840);assert.equal((await my(B)).monety,100);
assert.deepEqual(await look(B,A),{});await assert.rejects(put(B,'hat','marshal'),/Nie masz/);await assert.rejects(put(A,'uniform','marshal'),/Nie masz/);const dressed=await put(A,'hat','marshal');assert.deepEqual(dressed.stroj,{hat:'marshal'});assert.equal(dressed.monety,840);assert.deepEqual(await look(B,A),{hat:'marshal'});assert.deepEqual((await my(B)).zakupy,[]);
assert.deepEqual((await put(A,'hat',null)).stroj,{});assert.equal((await put(A,'hat','marshal')).monety,840);
// Equipment replacement in a slot does not destroy a previous purchase.
assert.equal((await buy(A,'helmet_gold',220)).monety,620);assert.deepEqual((await put(A,'hat','helmet_gold')).stroj,{hat:'helmet_gold'});assert.deepEqual((await put(A,'hat','marshal')).zakupy,['helmet_gold','marshal']);assert.equal((await my(A)).monety,620);
await assert.rejects(my('unknown'),/dołącz/);await assert.rejects(look('unknown',A),/dołącz/);
console.log('PASS catalog, purchase prices, insufficient gold, replay, owner-only inventory, equipment, public look only');
// Check the public access model, including internal helper and anonymous guest secret.
for(const r of ['anon','authenticated']){
 const t=await q("select has_table_privilege($1,'public.conq_sklep_katalog','SELECT') k,has_table_privilege($1,'public.conq_sklep_zakupy','SELECT') z,has_table_privilege($1,'public.conq_sklep_stroj','SELECT') s,has_function_privilege($1,'public._conq_sklep_stan(uuid)','EXECUTE') f",[r]);assert.deepEqual(t[0],{k:false,z:false,s:false,f:false});
}
const R=await q("select bool_and(relrowsecurity) as safe from pg_class where relname in ('conq_sklep_katalog','conq_sklep_zakupy','conq_sklep_stroj')");assert.equal(R[0].safe,true);
const G='dddddddd-dddd-4ddd-8ddd-dddddddddddd',D='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',U4='ffffffff-ffff-4fff-8fff-ffffffffffff',token='test-guest-secret-0123456789';
await as('unknown');await q("insert into public.guest_scores(device_id,public_id,token_hash,nickname) values($1,$2,encode(extensions.digest($3,'sha256'),'hex'),'Gość')",[D,G,token]);await q('insert into public.conq_portfel(public_id,monety) values($1,1000)',[G]);
await assert.rejects(q('select public.conq_sklep_kup($1,$2,\'marshal\',160)',[D,'wrong-secret-0000000000000000']),/dołącz/);
const guest=(await q('select public.conq_sklep_kup($1,$2,\'marshal\',160) as data',[D,token]))[0].data;assert.equal(guest.monety,840);
await q('select public.conq_sklep_zaloz($1,$2,\'hat\',\'marshal\')',[D,token]);
// Same public_id preserved by existing account linking function.
await q('insert into auth.users(id) values($1)',[U4]);await q("select set_config('app.test_uid',$1,false)",[U4]);
const linked=(await q('select public.konto_polacz($1,$2) id',[D,token]))[0].id;assert.equal(linked,G);
const after=(await q('select public.conq_sklep(null,null) as data'))[0].data;assert.deepEqual(after.stroj,{hat:'marshal'});assert.equal(after.monety,840);
await q('delete from public.player_scores where public_id=$1',[G]);assert.equal((await q('select count(*)::int n from public.conq_sklep_zakupy where public_id=$1',[G]))[0].n,0);assert.equal((await q('select count(*)::int n from public.conq_sklep_stroj where public_id=$1',[G]))[0].n,0);
console.log('PASS RLS grants, guest secret, guest-account transfer, deletion cleanup');await db.close();
