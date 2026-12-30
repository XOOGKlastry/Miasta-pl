// Test migracji na odizolowanym PostgreSQL (PGlite), bez połączenia z produkcją.
// NODE_PATH=/tmp/testdeps/node_modules node tests/ranking-nick.integration.mjs
import {createRequire} from 'node:module';
import {readFileSync as read} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{PGlite}=require('@electric-sql/pglite'),{pgcrypto}=require('@electric-sql/pglite/contrib/pgcrypto');
const db=new PGlite({extensions:{pgcrypto}});await db.waitReady;
const q=(sql,args=[])=>db.query(sql,args).then(x=>x.rows);
const exec=sql=>db.exec(sql),file=f=>read(new URL('../supabase/'+f,import.meta.url),'utf8');
await exec(`create role anon; create role authenticated;
 create schema auth; create schema extensions; create extension pgcrypto schema extensions;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('app.test_uid',true),'')::uuid $$;
 grant usage on schema auth to anon,authenticated;
 create table public.guest_scores(device_id uuid primary key, token_hash text not null,
 nickname text not null,visible boolean not null default false,points bigint not null default 0,
 cards int not null default 0,duel_points bigint not null default 0,duel_wins int not null default 0,
 updated_at timestamptz not null default now());`);
await exec(file('schema.sql'));await exec(file('migrations/20261004_ranking_pojedynkow.sql'));await exec(file('migrations/20261008_profile_wiadomosci.sql'));
await exec(`alter table public.player_scores add column conq_pionek text;
 alter table public.guest_scores add column conq_pionek text;
 grant select,insert,update on public.player_scores to authenticated;
 create policy own_select on public.player_scores for select to authenticated using (visible or auth.uid()=user_id);
 create policy own_insert on public.player_scores for insert to authenticated with check (auth.uid()=user_id);
 create policy own_update on public.player_scores for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);`);
const link=file('migrations/20261219_konto_postep.sql');
await exec(link.slice(link.indexOf('create or replace function public.konto_polacz'),link.indexOf('-- Usunięcie konta')));
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',C='33333333-3333-4333-8333-333333333333',D='44444444-4444-4444-8444-444444444444';
const U='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',V='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',token='test-guest-secret-0123456789';
await q("insert into auth.users(id) values($1),($2)",[U,V]);
const guest=async(id,n,pts=100)=> (await q('select public.publish_guest_score2($1,$2,$3,true,$4,3) as id',[id,token,n,pts]))[0].id;
const status=async(id,t=token)=> (await q('select public.ranking_nick_konflikt($1,$2) as k',[id,t]))[0].k;
const user=async(id)=>q("select set_config('app.test_uid',$1,false)",[id]);
const account=async(n)=> (await q('select public.publish_score2($1,true,150,3) as id',[n]))[0].id;
// Stary konflikt: dwa dotychczasowe urządzenia o tej samej nazwie.
const pidA=await guest(A,'Żółw'),pidB=await guest(B,'żÓŁW ');assert.notEqual(pidA,pidB);
await exec(file('migrations/20261230065100_ranking_unikalne_pseudonimy.sql'));
assert.equal(await status(A),true);assert.equal(await status(B),true);
assert.equal(await status(A,'wrong-secret-0000000000000000'),false);
await assert.rejects(guest(C,'  ŻÓŁW '),/już zajęty/);
await assert.rejects(guest(C,'Z\u0307o\u0301łw'),/już zajęty/);
assert.equal(await guest(A,'Żółw'),pidA);
assert.equal(await guest(B,'Panda'),pidB); // szybka zmiana w ciągu 5 s naprawdę jest zapisana
assert.equal(await status(A),false);assert.equal(await status(B),false);
assert.equal((await q('select nickname from public.guest_scores where device_id=$1',[B]))[0].nickname,'Panda');
await assert.rejects(guest(B,'ŻÓŁW'),/już zajęty/); // także w ciągu 5 s
assert.equal((await q('select nickname from public.guest_scores where device_id=$1',[B]))[0].nickname,'Panda');
console.log('PASS zachowanie istniejących danych, NFC + polskie litery, unikalność i szybka zmiana');
const pidC=await guest(C,'  Krokodyl ');assert.ok(pidC);
await assert.rejects(guest(D,'\u00a0krokodyl\u00a0'),/już zajęty/);
await assert.rejects(guest(D,'\tKROKODYL\t'),/już zajęty/);
// Stary RPC również wymusza rezerwację.
await assert.rejects(q("select public.publish_guest_score($1,$2,'Panda',true,1,1)",[D,token]),/już zajęty/);
await q("select public.publish_guest_score($1,$2,'Nowy',true,1,1)",[B,token]);
assert.equal((await q('select nickname from public.guest_scores where device_id=$1',[B]))[0].nickname,'Nowy');
assert.ok(await guest(D,'PANDA'));
await user(U);
await assert.rejects(account('Krokodyl'),/już zajęty/);
const linked=(await q('select public.konto_polacz($1,$2) as id',[C,token]))[0].id;assert.equal(linked,pidC);
assert.equal((await q('select count(*)::int n from public.guest_scores where device_id=$1',[C]))[0].n,0);
assert.equal(await account('krokodyl'),pidC); // upsert konta zachowuje właściwego właściciela
await user(V);
await assert.rejects(account('krokodyl'),/już zajęty/);
const idV=await account('Zając');assert.ok(idV);
await assert.rejects(account('PANDA'),/już zajęty/);
assert.equal((await q('select nickname from public.player_scores where user_id=$1',[V]))[0].nickname,'Zając');
await q('delete from public.player_scores where user_id=$1',[U]);
assert.equal(await account('KROKODYL'),idV); // nazwa zwalnia się po usunięciu
console.log('PASS obie tabele, stary RPC, migracja gość-konto, upsert, usunięcie');
for(const role of ['anon','authenticated']){
 const [r]=await q("select has_schema_privilege($1,'ranking_private','USAGE') s,has_table_privilege($1,'ranking_private.nick_claims','SELECT') t,has_function_privilege($1,'ranking_private.nick_claim()','EXECUTE') f",[role]);
 assert.deepEqual(r,{s:false,t:false,f:false});
}
const [cols]=await q("select has_column_privilege('authenticated','public.player_scores','public_id','INSERT') i,has_column_privilege('authenticated','public.player_scores','public_id','UPDATE') u,has_column_privilege('authenticated','public.player_scores','nickname','UPDATE') n");
assert.deepEqual(cols,{i:false,u:false,n:true});
await exec('set role authenticated');
await assert.rejects(q("update public.player_scores set public_id=$1 where user_id=$2",[pidA,V]),/permission denied/);
await assert.rejects(q("update public.player_scores set nickname='PANDA' where user_id=$1",[V]),/już zajęty/);
await q("update public.player_scores set nickname='Nowy Zając' where user_id=$1",[V]);
await exec('reset role');
assert.equal((await q('select nickname from public.player_scores where user_id=$1',[V]))[0].nickname,'Nowy Zając');
const verify=await q("select count(*)::int n from ranking_private.nick_claims where cardinality(owners)>1");assert.equal(verify[0].n,0);
console.log('PASS bezpośrednia RLS, zakaz podszywania public_id, prywatny rejestr');
await db.close();
