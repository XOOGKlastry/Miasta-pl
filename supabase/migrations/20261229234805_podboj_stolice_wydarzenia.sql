-- Podbój: trzy wygrane bitwy o stolicę wyznaczoną przez gracza.
-- Każdy normalny atak, rozstrzygnięty pojedynek lub pełny 48h cykl oblężenia
-- może dać najwyżej jeden punkt. Zmiana właściciela / przeniesienie stolicy zeruje postęp.
-- Dwa pierwsze zwycięstwa nie zmieniają własności, łupów, nagród ani wyniku powiatu.
-- Zdarzenia animacji są trwałym dziennikiem tylko dla zainteresowanych graczy.
begin;

create table if not exists public.conq_stolica_ataki(
  k text not null,
  attacker uuid not null,
  defender uuid not null,
  wygrane smallint not null check (wygrane between 1 and 3),
  primary key(k, attacker),
  check (attacker <> defender)
);
alter table public.conq_stolica_ataki enable row level security;
revoke all on table public.conq_stolica_ataki from public, anon, authenticated;
create index if not exists conq_stolica_ataki_attacker on public.conq_stolica_ataki(attacker);

alter table public.conq_pojedynki drop constraint if exists conq_pojedynki_status_check;
alter table public.conq_pojedynki add constraint conq_pojedynki_status_check
  check (status in ('start','czeka','obronione','zdobyte','anulowany','stolica_uszkodzona'));

alter table public.conq_proby
  add column if not exists target_recorded boolean not null default false,
  add column if not exists target_owner uuid,
  add column if not exists target_since timestamptz,
  add column if not exists stolica_postep jsonb;

create table if not exists public.conq_zdarzenia(
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('claim','takeover','fortress','siege','siege_capture','capital_hit')),
  k text not null,
  attacker uuid not null,
  defender uuid,
  attacker_nick text not null,
  defender_nick text,
  attacker_pionek text,
  defender_pionek text,
  created timestamptz not null default clock_timestamp(),
  score smallint check (score between 0 and 8),
  capital_hits smallint check (capital_hits between 1 and 3),
  capital_required smallint check (capital_required = 3),
  txn bigint not null
);
alter table public.conq_zdarzenia enable row level security;
revoke all on table public.conq_zdarzenia from public, anon, authenticated;
revoke all on sequence public.conq_zdarzenia_id_seq from public, anon, authenticated;
create index if not exists conq_zdarzenia_attacker on public.conq_zdarzenia(attacker, id);
create index if not exists conq_zdarzenia_defender on public.conq_zdarzenia(defender, id);
create index if not exists conq_zdarzenia_txn on public.conq_zdarzenia(txn, id);

-- Wyłącznie publiczny kod pionka; prywatne ustawienia garderoby nie są kopiowane.
create or replace function public._conq_kod_pionka(p uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.conq_pionek from public.player_scores s where s.public_id = p),
                  (select s.conq_pionek from public.guest_scores s where s.public_id = p))
$$;
revoke all on function public._conq_kod_pionka(uuid) from public, anon, authenticated;

create or replace function public._conq_zdarzenie(
  p_kind text, p_k text, p_attacker uuid, p_defender uuid, p_score int default null, p_hits int default null
) returns void language sql security definer set search_path = '' as $$
  insert into public.conq_zdarzenia(kind,k,attacker,defender,attacker_nick,defender_nick,
    attacker_pionek,defender_pionek,score,capital_hits,capital_required,txn)
  values(p_kind,p_k,p_attacker,p_defender,public._conq_nick(p_attacker),
    case when p_defender is not null then public._conq_nick(p_defender) end,
    public._conq_kod_pionka(p_attacker),public._conq_kod_pionka(p_defender),
    p_score,p_hits,case when p_hits is not null then 3 end,txid_current())
$$;
revoke all on function public._conq_zdarzenie(text,text,uuid,uuid,int,int) from public, anon, authenticated;

-- Jawna lista pól; identyfikator transakcji nigdy nie wychodzi poza bazę.
create or replace function public._conq_zdarzenie_json(e public.conq_zdarzenia) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id',e.id,'kind',e.kind,'k',e.k,'attacker',e.attacker,
    'defender',e.defender,'attacker_nick',e.attacker_nick,'defender_nick',e.defender_nick,
    'attacker_pionek',e.attacker_pionek,'defender_pionek',e.defender_pionek,
    'created',e.created,'score',e.score,'capital_hits',e.capital_hits,'capital_required',e.capital_required)
$$;
revoke all on function public._conq_zdarzenie_json(public.conq_zdarzenia) from public, anon, authenticated;

create or replace function public._conq_zdarzenia_transakcji(p_me uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public._conq_zdarzenie_json(e) order by e.id),'[]'::jsonb)
  from public.conq_zdarzenia e
  where e.txn = txid_current() and (e.attacker = p_me or e.defender = p_me)
$$;
revoke all on function public._conq_zdarzenia_transakcji(uuid) from public, anon, authenticated;

-- Odczyt po kursorze, maks. 100 na stronę. Brak uprawnień do tabeli.
create or replace function public.conq_wydarzenia(p_device uuid, p_token text, p_after bigint default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public._ja(p_device,p_token);
begin
  if v_me is null then raise exception 'Najpierw dołącz do Podboju.'; end if;
  -- Czekamy na wszystkie wstawiające transakcje, aby kursor sekwencji nie ominął
  -- niższego ID zatwierdzonego później. Odczyt nie wykonuje tick ani zapisu.
  lock table public.conq_zdarzenia in share mode;
  return (select coalesce(jsonb_agg(public._conq_zdarzenie_json(e) order by e.id),'[]'::jsonb)
    from (select x.* from public.conq_zdarzenia x
          where x.id > greatest(0,coalesce(p_after,0)) and (x.attacker = v_me or x.defender = v_me)
          order by x.id limit 100) e);
end $$;
revoke all on function public.conq_wydarzenia(uuid,text,bigint) from public, anon, authenticated;
grant execute on function public.conq_wydarzenia(uuid,text,bigint) to anon, authenticated;

-- Zmiana właściciela albo stolicy (nawet przeniesienie z powrotem) unieważnia stare trafienia.
create or replace function public._conq_stolica_reset_powiat() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.conq_stolica_ataki where k = old.k;
    return old;
  end if;
  if old.owner is distinct from new.owner then
    delete from public.conq_stolica_ataki where k = old.k;
  end if;
  return new;
end $$;
revoke all on function public._conq_stolica_reset_powiat() from public, anon, authenticated;
drop trigger if exists conq_stolica_reset_powiat on public.conq_powiaty;
create trigger conq_stolica_reset_powiat after update of owner or delete on public.conq_powiaty
  for each row execute function public._conq_stolica_reset_powiat();

create or replace function public._conq_stolica_reset_portfel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.stolica is distinct from new.stolica or old.stolica_od is distinct from new.stolica_od then
    delete from public.conq_stolica_ataki where k in (old.stolica,new.stolica);
  end if;
  return new;
end $$;
revoke all on function public._conq_stolica_reset_portfel() from public, anon, authenticated;
drop trigger if exists conq_stolica_reset_portfel on public.conq_portfel;
create trigger conq_stolica_reset_portfel after update of stolica, stolica_od on public.conq_portfel
  for each row execute function public._conq_stolica_reset_portfel();

create or replace function public._conq_stolica_postep(p_k text,p_attacker uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when p.owner <> p_attacker and pf.stolica=p.k then
    jsonb_build_object('wygrane',coalesce(a.wygrane,0),'wymagane',3) end
  from public.conq_powiaty p join public.conq_portfel pf on pf.public_id=p.owner
  left join public.conq_stolica_ataki a on a.k=p.k and a.attacker=p_attacker and a.defender=p.owner
  where p.k=p_k
$$;
revoke all on function public._conq_stolica_postep(text,uuid) from public, anon, authenticated;

-- Wywołuje wyłącznie rozstrzygnięcie wygranej. Powiat i portfel są blokowane:
-- ten sam atak nie trafi drugi raz, nie da się połączyć trafień różnych graczy.
-- 0 zwykły powiat; 1/2 uszkodzenie; 3 przejęcie dozwolone; -1 zmieniony właściciel.
create or replace function public._conq_stolica_wygrana(
  p_k text,p_attacker uuid,p_defender uuid,p_score int
) returns int language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_cap text; v_hits int;
begin
  select p.owner into v_owner from public.conq_powiaty p where p.k=p_k for update;
  if v_owner is distinct from p_defender or v_owner = p_attacker or v_owner is null then return -1; end if;
  select pf.stolica into v_cap from public.conq_portfel pf where pf.public_id=v_owner for update;
  if v_cap is distinct from p_k then return 0; end if;
  insert into public.conq_stolica_ataki as a(k,attacker,defender,wygrane)
  values(p_k,p_attacker,p_defender,1)
  on conflict(k,attacker) do update set defender=excluded.defender,
    wygrane=case when a.defender=excluded.defender then least(3,a.wygrane+1) else 1 end
  returning wygrane into v_hits;
  if v_hits < 3 then
    perform public._conq_zdarzenie('capital_hit',p_k,p_attacker,p_defender,p_score,v_hits);
    perform public._conq_wiad(p_attacker,p_defender,
      public._conq_nick(p_attacker)||' wygrał bitwę o Twoją stolicę ('||v_hits||'/3). Nadal należy do Ciebie.',
      'result',jsonb_build_object('podboj',jsonb_build_object('k',p_k,'stolica_postep',v_hits)));
  end if;
  return v_hits;
end $$;
revoke all on function public._conq_stolica_wygrana(text,uuid,uuid,int) from public, anon, authenticated;

-- Jedyny wspólny punkt przejęcia. Nie może ominąć bramki trzech wygranych,
-- także gdy przyszły kod wywoła wersję trzyargumentową.
create or replace function public._conq_przejmij_zdarzenie(p_k text,p_kto uuid,p_score integer,p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_stary uuid; v_cap text; v_hits int; n int;
begin
  perform pg_advisory_xact_lock(hashtext('conq-powiat'),hashtext(p_k));
  select owner into v_stary from public.conq_powiaty where k=p_k for update;
  if v_stary is not null and v_stary <> p_kto then
    select stolica into v_cap from public.conq_portfel where public_id=v_stary for update;
    if v_cap = p_k then
      select wygrane into v_hits from public.conq_stolica_ataki
        where k=p_k and attacker=p_kto and defender=v_stary;
      if coalesce(v_hits,0) <> 3 then raise exception 'Stolica wymaga trzech wygranych bitew'; end if;
    end if;
    perform public._conq_lup(p_k,v_stary,p_kto);
  end if;
  insert into public.conq_powiaty(k,owner,score,since,price) values(p_k,p_kto,p_score,now(),null)
  on conflict(k) do update set owner=excluded.owner,score=excluded.score,since=now(),price=null,
    tarcza_do=null,tarcza_od=null;
  if p_k = any(public._conq_stolice_woj()) then
    insert into public.conq_stolice_zdobyte(public_id,k) values(p_kto,p_k) on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then perform public._conq_monety(p_kto,public._conq_ust('stolica_woj_odkrycie')); end if;
  end if;
  if v_stary is distinct from p_kto then
    perform public._conq_zdarzenie(case when v_stary is null then 'claim'
      when p_kind='siege_capture' then 'siege_capture' else 'takeover' end,
      p_k,p_kto,v_stary,p_score,v_hits);
    if p_score=8 then perform public._conq_zdarzenie('fortress',p_k,p_kto,null,8); end if;
  end if;
end $$;
revoke all on function public._conq_przejmij_zdarzenie(text,uuid,int,text) from public, anon, authenticated;
create or replace function public._conq_przejmij(p_k text,p_kto uuid,p_score integer) returns void
language sql security definer set search_path = '' as $$
  select public._conq_przejmij_zdarzenie(p_k,p_kto,p_score,'takeover')
$$;
revoke all on function public._conq_przejmij(text,uuid,int) from public, anon, authenticated;

create or replace function public.conq_stolica(p_device uuid, p_token text, p_k text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public._ja(p_device, p_token); r record; v_ile int; v_koszt int := 0;
begin
  if v_me is null then raise exception 'Najpierw zapisz swój pseudonim w rankingu.'; end if;
  perform pg_advisory_xact_lock(hashtext('conq-powiat'),hashtext(p_k));
  perform 1 from public.conq_powiaty x where x.k = p_k and x.owner = v_me for update;
  if not found then raise exception 'To nie jest Twój powiat'; end if;
  select count(*) into v_ile from public.conq_powiaty x where x.owner = v_me;
  if v_ile < 10 then raise exception 'Stolicę wybierasz, gdy masz co najmniej 10 powiatów (masz %).', v_ile; end if;
  perform public._conq_dochod(v_me);
  select * into r from public.conq_portfel where public_id = v_me for update;
  if r.stolica = p_k then return jsonb_build_object('stolica', p_k, 'monety', r.monety); end if;
  if r.stolica is not null and exists(select 1 from public.conq_powiaty x where x.k = r.stolica and x.owner = v_me) then v_koszt := public._conq_ust('koszt_stolicy'); end if;
  if coalesce(r.monety, 0) < v_koszt then raise exception 'Przeniesienie stolicy kosztuje % monet.', v_koszt; end if;
  update public.conq_portfel set monety = monety - v_koszt, stolica = p_k, stolica_od = now() where public_id = v_me returning * into r;
  return jsonb_build_object('stolica', p_k, 'monety', r.monety, 'koszt', v_koszt);
end $$;


create or replace function public.conq_start(p_device uuid, p_token text, p_k text, p_rodzaj text, p_pojedynek uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public._ja(p_device, p_token); p record; v_ile int; v_seed text; v_id uuid; d record; v_duel uuid; v_moj boolean; v_lim int; v_och timestamptz;
begin
  if v_me is null then raise exception 'Najpierw zapisz swój pseudonim w rankingu.'; end if;
  perform public._conq_tick();
  if not exists(select 1 from public.conq_sasiedzi s where s.k = p_k) then raise exception 'Nie ma takiego powiatu'; end if;
  select * into p from public.conq_powiaty x where x.k = p_k;
  if p_rodzaj = 'obrona' then
    select * into d from public.conq_pojedynki x where x.id = p_pojedynek;
    if not found or d.defender <> v_me or d.status <> 'czeka' then raise exception 'Ten pojedynek już się zakończył'; end if;
    insert into public.conq_proby(gracz, k, rodzaj, seed, pojedynek) values (v_me, d.k, 'obrona', d.seed, d.id) returning id into v_id;
    return jsonb_build_object('id', v_id, 'seed', d.seed, 'k', d.k, 'rodzaj', 'obrona', 'cel', d.ch_score, 'rywal', public._conq_nick(d.challenger));
  end if;
  perform pg_advisory_xact_lock(hashtext('conq-powiat'),hashtext(p_k));
  select * into p from public.conq_powiaty x where x.k=p_k for update;
  v_lim := public._conq_limit(v_me);
  if public._conq_ataki(v_me) >= v_lim then
    raise exception 'Wykorzystałeś dziś % ataków. Kup dodatkowy atak za monety albo wróć jutro!', v_lim; end if;
  if exists(select 1 from public.conq_pojedynki x where x.k = p_k and x.status in ('start','czeka')) then raise exception 'O ten powiat trwa już pojedynek'; end if;
  if p.owner is not null and p.owner <> v_me and p.tarcza_do > now() then
    raise exception 'Ten powiat chroni tarcza do %. Zaatakuj inny.', to_char(p.tarcza_do at time zone 'Europe/Warsaw', 'DD.MM HH24:MI'); end if;
  if p.owner is not null and p.owner <> v_me then
    v_och := public._conq_ochrona(p.owner);
    if v_och is not null then
      raise exception 'Ten gracz dopiero zaczyna i ma ochronę do %. Zaatakuj kogoś innego.', to_char(v_och at time zone 'Europe/Warsaw', 'DD.MM HH24:MI'); end if;
  end if;
  select count(*) into v_ile from public.conq_powiaty x where x.owner = v_me;
  v_moj := coalesce(p.owner = v_me, false);
  if not v_moj and v_ile > 0 and not exists(
      select 1 from public.conq_sasiedzi s join public.conq_powiaty m on m.k = s.nb and m.owner = v_me where s.k = p_k) then
    raise exception 'Możesz atakować tylko powiaty graniczące z Twoimi'; end if;
  if v_ile = 0 and p.owner is not null then
    if p_rodzaj = 'pojedynek' or p.score >= 8 then raise exception 'Na nowy start wybierz wolny powiat albo zwykły cudzy (nie twierdzę)'; end if;
    if exists(select 1 from public.conq_portfel x where x.public_id = p.owner and x.stolica = p_k) then
      raise exception 'Na nowy start nie możesz zaczynać od cudzej stolicy'; end if;
  end if;
  -- kto atakuje innego gracza, traci ochronę nowego gracza
  if p.owner is not null and p.owner <> v_me then
    update public.conq_portfel set ochrona_do = null where public_id = v_me and ochrona_do is not null;
  end if;
  v_seed := encode(extensions.gen_random_bytes(8), 'hex');
  if p_rodzaj = 'pojedynek' then
    if p.owner is null or p.owner = v_me or p.score < 8 then raise exception 'Pojedynek jest tylko o cudzą twierdzę (8 z 8)'; end if;
    insert into public.conq_pojedynki(k, challenger, defender, seed) values (p_k, v_me, p.owner, v_seed) returning id into v_duel;
    insert into public.conq_proby(gracz,k,rodzaj,seed,pojedynek,target_recorded,target_owner,target_since)
      values(v_me,p_k,'pojedynek',v_seed,v_duel,true,p.owner,p.since) returning id into v_id;
    return jsonb_build_object('id', v_id, 'seed', v_seed, 'k', p_k, 'rodzaj', 'pojedynek', 'rywal', public._conq_nick(p.owner), 'stolica_postep', public._conq_stolica_postep(p_k,v_me));
  end if;
  if p.owner is not null and p.owner <> v_me and p.score >= 8 then raise exception 'To twierdza (8 z 8). Wyzwij właściciela na pojedynek.'; end if;
  insert into public.conq_proby(gracz,k,rodzaj,seed,target_recorded,target_owner,target_since)
    values(v_me,p_k,'atak',v_seed,true,p.owner,p.since) returning id into v_id;
  return jsonb_build_object('id', v_id, 'seed', v_seed, 'k', p_k, 'rodzaj', 'atak',
    'cel', public._conq_cel(p_k, v_me), 'stolica', coalesce((select x.stolica = p_k from public.conq_portfel x where x.public_id = p.owner), false),
    'wlasny', v_moj, 'rywal', case when p.owner is null or p.owner = v_me then null else public._conq_nick(p.owner) end,
    'skarb', p_k = any(public._conq_skarby(public._tydzien())), 'nowy_start', v_ile = 0, 'stolica_postep', public._conq_stolica_postep(p_k,v_me));
end $$;


create or replace function public.conq_wynik(p_device uuid, p_token text, p_id uuid, p_score integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public._ja(p_device, p_token); a record; p record; d record; v_s int := least(8, greatest(0, coalesce(p_score, 0))); v_wynik text;
  v_nowe boolean := false; v_out jsonb; t text := public._tydzien(); v_miejsce int; v_skarb jsonb; v_zad int; v_m0 int; v_lup int := 0;
  v_ile0 int; v_bylo boolean; v_odb int := 0; v_nagr int; v_paczka text; v_stol int := 0; v_hits int := 0; v_postep jsonb;
begin
  if v_me is null then raise exception 'Najpierw zapisz swój pseudonim w rankingu.'; end if;
  select * into a from public.conq_proby x where x.id = p_id for update;
  if not found or a.gracz <> v_me then raise exception 'Nie ma takiej próby'; end if;
  if a.done then return jsonb_build_object('wynik', coalesce(a.wynik, 'juz'), 'score', a.score, 'k', a.k, 'powtorka', true, 'stolica_postep', a.stolica_postep, 'events','[]'::jsonb); end if;
  if a.started < clock_timestamp() - interval '20 minutes' then
    update public.conq_proby set done = true, score = 0, wynik = 'czas' where id = p_id;
    return jsonb_build_object('wynik', 'czas');
  end if;
  v_nowe := not exists(select 1 from public.conq_powiaty m where m.owner = v_me and left(m.k, 2) = left(a.k, 2));
  select count(*) into v_ile0 from public.conq_powiaty m where m.owner = v_me;
  if a.rodzaj = 'atak' then
    perform pg_advisory_xact_lock(hashtext('conq-powiat'),hashtext(a.k));
    select * into p from public.conq_powiaty x where x.k = a.k for update;
    if (a.target_recorded and (a.target_owner is distinct from p.owner or a.target_since is distinct from p.since))
      or (p.owner is not null and p.owner <> v_me and (p.tarcza_do > now() or public._conq_ochrona(p.owner) is not null))
      or exists(select 1 from public.conq_pojedynki x where x.k=a.k and x.status in ('start','czeka')) then
      update public.conq_proby set done=true,score=v_s,wynik='anulowany' where id=p_id;
      return jsonb_build_object('wynik','anulowany','score',v_s,'k',a.k,'events','[]'::jsonb);
    end if;
    if p.k is null then
      if v_s >= 5 then perform public._conq_przejmij(a.k, v_me, v_s); v_wynik := 'zdobyty'; else v_wynik := 'za_malo'; end if;
    elsif p.owner = v_me then
      if v_s > p.score then
        update public.conq_powiaty set score = v_s where k = a.k;
        if v_s=8 then perform public._conq_zdarzenie('fortress',a.k,v_me,null,8); end if;
        v_wynik := 'umocniony';
      else v_wynik := 'bez_zmian'; end if;
    elsif p.score < 8 and v_s >= public._conq_cel(a.k, v_me) then
      v_hits := public._conq_stolica_wygrana(a.k,v_me,p.owner,v_s);
      if v_hits > 0 then v_postep := jsonb_build_object('wygrane',v_hits,'wymagane',3); end if;
      if v_hits between 1 and 2 then
        v_wynik := 'stolica_uszkodzona';
      elsif v_hits < 0 then
        v_wynik := 'anulowany';
      else
        v_m0 := coalesce((select monety from public.conq_portfel where public_id = v_me), 0);
      perform public._conq_przejmij(a.k, v_me, v_s); v_wynik := 'przejety';
      if exists(select 1 from public.conq_stolice_zdobyte z where z.public_id = v_me and z.k = a.k and z.kiedy = now()) then v_stol := public._conq_ust('stolica_woj_odkrycie'); end if;
      v_lup := coalesce((select monety from public.conq_portfel where public_id = v_me), 0) - v_m0 - v_stol;
      perform public._conq_wiad(v_me, p.owner, public._conq_nick(v_me) || ' przejął Twój powiat (' || v_s || ' : ' || p.score || '). Odbij go na mapie Podboju!', 'result', jsonb_build_object('podboj', jsonb_build_object('k', a.k)));
      end if;
    else v_wynik := 'za_malo';
    end if;
    update public.conq_proby set done = true, score = v_s, wynik = v_wynik, nowe_woj = v_nowe and v_wynik in ('zdobyty','przejety'), stolica_postep=v_postep where id = p_id;
    if v_wynik = 'zdobyty' and exists(select 1 from public.conq_stolice_zdobyte z where z.public_id = v_me and z.k = a.k and z.kiedy = now()) then v_stol := public._conq_ust('stolica_woj_odkrycie'); end if;
    v_out := jsonb_build_object('wynik', v_wynik, 'score', v_s, 'k', a.k, 'lup', v_lup, 'stolica_postep',v_postep);
    if v_stol > 0 then v_out := v_out || jsonb_build_object('stolica_woj', jsonb_build_object('monety', v_stol, 'szanse', public._conq_ust('stolica_woj_szanse'), 'dzienne', public._conq_ust('stolica_woj_dzienne'))); end if;
    -- nowy start: pierwszy powiat (pierwszy w ogóle albo po utracie wszystkich)
    if v_wynik in ('zdobyty','przejety') and v_ile0 = 0 then
      v_bylo := exists(select 1 from public.conq_proby x where x.gracz = v_me and x.id <> p_id and x.wynik in ('zdobyty','przejety'));
      if v_bylo and coalesce((select odbudowa_od from public.conq_portfel where public_id = v_me), '-infinity') < now() - interval '7 days' then
        v_odb := 40; perform public._conq_monety(v_me, v_odb);
      end if;
      insert into public.conq_portfel(public_id, ochrona_do, odbudowa_od) values (v_me, now() + interval '48 hours', case when v_odb > 0 then now() end)
        on conflict (public_id) do update set ochrona_do = now() + interval '48 hours',
          odbudowa_od = case when v_odb > 0 then now() else public.conq_portfel.odbudowa_od end;
      v_out := v_out || jsonb_build_object('nowy_start', jsonb_build_object('ochrona_do', now() + interval '48 hours', 'monety', v_odb, 'powrot', v_bylo));
    end if;
    -- skarby tygodnia: każdy osobno, nagroda zależy od miejsca
    if v_wynik in ('zdobyty','przejety') and a.k = any(public._conq_skarby(t))
       and not exists(select 1 from public.conq_skarby s where s.tydzien = t and s.k = a.k and s.public_id = v_me) then
      perform pg_advisory_xact_lock(hashtext('conq_skarb' || t || a.k));
      v_miejsce := (select count(*) from public.conq_skarby s where s.tydzien = t and s.k = a.k) + 1;
      insert into public.conq_skarby(tydzien, k, public_id, miejsce) values (t, a.k, v_me, v_miejsce);
      v_nagr := public._conq_ust(case when v_miejsce = 1 then 'skarb_1' when v_miejsce <= 3 then 'skarb_2' else 'skarb_dalej' end);
      v_paczka := case when v_miejsce = 1 then 'legenda' when v_miejsce <= 3 then 'zloto' else 'srebro' end;
      perform public._conq_monety(v_me, v_nagr);
      v_skarb := jsonb_build_object('miejsce', v_miejsce, 'monety', v_nagr, 'paczka', v_paczka, 'tydzien', t, 'k', a.k);
      v_out := v_out || jsonb_build_object('skarb', v_skarb);
    end if;
  else
    select * into d from public.conq_pojedynki x where x.id = a.pojedynek for update;
    if not found then
      update public.conq_proby set done=true,score=v_s,wynik='anulowany' where id=p_id;
      return jsonb_build_object('wynik','anulowany','score',v_s,'k',a.k,'events','[]'::jsonb);
    end if;
    perform pg_advisory_xact_lock(hashtext('conq-powiat'),hashtext(d.k));
    select * into p from public.conq_powiaty x where x.k=d.k for update;
    if p.owner is distinct from d.defender
      or (a.rodzaj='pojedynek' and a.target_recorded and a.target_since is distinct from p.since)
      or (d.status='czeka' and d.expires<now()) then
      -- Nie anuluj przeterminowanego pojedynku: tick rozstrzyga go raz zgodnie z regułą walkoweru.
      if p.owner is distinct from d.defender then
        update public.conq_pojedynki set status='anulowany' where id=d.id and status in ('start','czeka');
      end if;
      update public.conq_proby set done=true,score=v_s,wynik='anulowany' where id=p_id;
      return jsonb_build_object('wynik','anulowany','score',v_s,'k',a.k,'events','[]'::jsonb);
    end if;
    if a.rodzaj = 'pojedynek' then
      if d.status <> 'start' then
        update public.conq_proby set done = true, score = v_s, wynik = 'anulowany' where id = p_id;
        return jsonb_build_object('wynik', 'anulowany');
      end if;
      update public.conq_pojedynki set ch_score = v_s, status = 'czeka', expires = now() + interval '24 hours' where id = d.id;
      perform public._conq_wiad(v_me, d.defender, public._conq_nick(v_me) || ' wyzywa Cię na pojedynek o Twoją twierdzę (' || v_s || ' z 8). Masz 24 godziny na obronę na mapie Podboju.', 'challenge', jsonb_build_object('podboj', jsonb_build_object('k', d.k, 'pojedynek', d.id)));
      update public.conq_proby set done = true, score = v_s, wynik = 'wyzwanie' where id = p_id;
      v_out := jsonb_build_object('wynik', 'wyzwanie', 'score', v_s, 'k', d.k);
    else
      if d.status <> 'czeka' then
        update public.conq_proby set done = true, score = v_s, wynik = 'po_czasie' where id = p_id;
        return jsonb_build_object('wynik', 'po_czasie');
      end if;
      update public.conq_pojedynki set def_score = v_s, status = case when v_s >= d.ch_score then 'obronione' else 'zdobyte' end where id = d.id;
      if v_s >= d.ch_score then
        perform public._conq_wiad(v_me, d.challenger, public._conq_nick(v_me) || ' obronił twierdzę (' || v_s || ' : ' || d.ch_score || ').', 'result', jsonb_build_object('podboj', jsonb_build_object('k', d.k)));
        update public.conq_proby set done = true, score = v_s, wynik = 'obronione' where id = p_id;
        v_out := jsonb_build_object('wynik', 'obronione', 'score', v_s, 'k', d.k, 'rywal_wynik', d.ch_score);
      else
        v_hits := public._conq_stolica_wygrana(d.k,d.challenger,d.defender,d.ch_score);
        if v_hits > 0 then v_postep := jsonb_build_object('wygrane',v_hits,'wymagane',3); end if;
        if v_hits between 1 and 2 then
          perform public._conq_wiad(v_me,d.challenger,'Wygrywasz bitwę o stolicę ('||v_hits||'/3). Powtórz atak, aby ją przejąć.',
            'result',jsonb_build_object('podboj',jsonb_build_object('k',d.k,'stolica_postep',v_hits)));
          update public.conq_pojedynki set status='stolica_uszkodzona' where id=d.id;
          v_wynik := 'stolica_uszkodzona';
        elsif v_hits < 0 then
          v_wynik := 'anulowany';
        else
          perform public._conq_przejmij(d.k,d.challenger,d.ch_score);
          perform public._conq_wiad(v_me,d.challenger,'Wygrywasz pojedynek ('||d.ch_score||' : '||v_s||')! Twierdza jest Twoja.',
            'result',jsonb_build_object('podboj',jsonb_build_object('k',d.k)));
          v_wynik := 'stracony';
        end if;
        update public.conq_proby set done=true,score=v_s,wynik=v_wynik,stolica_postep=v_postep where id=p_id;
        v_out := jsonb_build_object('wynik',v_wynik,'score',v_s,'k',d.k,'rywal_wynik',d.ch_score,'stolica_postep',v_postep);
      end if;
    end if;
  end if;
  v_zad := public._conq_zadania_wyplac(v_me);
  return v_out || jsonb_build_object('zadania_monety', v_zad, 'monety', coalesce((select monety from public.conq_portfel where public_id = v_me), 0), 'events',public._conq_zdarzenia_transakcji(v_me));
end $$;


create or replace function public._conq_oblezenia() returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_pow record; v_hits int; v_och timestamptz; v_wyslane text[] := '{}';
  v_odc jsonb := coalesce((select jsonb_agg(to_jsonb(x)) from public._conq_odciete() x), '[]'::jsonb);
begin
  for r in select o.*, p.score from public.conq_oblezenia o join jsonb_to_recordset(v_odc) as t(k text, owner uuid, oblegajacy uuid, c text) on t.k = o.k and t.owner = o.owner and t.oblegajacy=o.oblegajacy
           join public.conq_powiaty p on p.k = o.k and p.owner = o.owner
           where o.aktywne and o.koniec < now() for update of o skip locked loop
    perform pg_advisory_xact_lock(hashtext('conq-powiat'),hashtext(r.k));
    select * into v_pow from public.conq_powiaty x where x.k=r.k for update;
    if v_pow.owner is distinct from r.owner then
      update public.conq_oblezenia set aktywne=false where k=r.k;
      continue;
    end if;
    -- Sąsiedztwo mogło się zmienić od pierwszego obrazu tick, np. odsiecz
    -- lub wcześniej rozstrzygnięte oblężenie w tej samej transakcji.
    if not exists(select 1 from public._conq_odciete() t
      where t.k=r.k and t.owner=r.owner and t.oblegajacy=r.oblegajacy) then
      update public.conq_oblezenia set aktywne=false where k=r.k;
      continue;
    end if;
    v_och:=greatest(v_pow.tarcza_do,public._conq_ochrona(r.owner));
    if v_och>now() then
      update public.conq_oblezenia set koniec=v_och where k=r.k;
      continue;
    end if;
    if exists(select 1 from public.conq_pojedynki d where d.k=r.k and d.status in ('start','czeka')) then continue; end if;
    v_hits:=public._conq_stolica_wygrana(r.k,r.oblegajacy,r.owner,least(v_pow.score,4));
    if v_hits between 1 and 2 then
      update public.conq_oblezenia set start=now(),koniec=now()+interval '48 hours' where k=r.k;
      perform public._conq_wiad(r.owner,r.oblegajacy,'Zakończony cykl oblężenia stolicy ('||v_hits||'/3). Trwa następny cykl 48 godzin.',
        'result',jsonb_build_object('podboj',jsonb_build_object('k',r.k,'stolica_postep',v_hits)));
      continue;
    elsif v_hits < 0 then
      update public.conq_oblezenia set aktywne=false where k=r.k;
      continue;
    end if;
    perform public._conq_przejmij_zdarzenie(r.k,r.oblegajacy,least(v_pow.score,4),'siege_capture');
    update public.conq_oblezenia set aktywne = false where k = r.k;
    if not (r.owner::text || r.oblegajacy::text) = any(v_wyslane) then
      v_wyslane := v_wyslane || (r.owner::text || r.oblegajacy::text);
      perform public._conq_wiad(r.owner, r.oblegajacy, 'Oblężenie zakończone: odcięte powiaty gracza ' || public._conq_nick(r.owner) || ' są teraz Twoje.', 'result', jsonb_build_object('podboj', jsonb_build_object('k', r.k)));
      perform public._conq_wiad(r.oblegajacy, r.owner, 'Straciłeś odcięte powiaty na rzecz gracza ' || public._conq_nick(r.oblegajacy) || '.', 'result', jsonb_build_object('podboj', jsonb_build_object('k', r.k)));
    end if;
  end loop;
  update public.conq_oblezenia o set aktywne = false
   where o.aktywne and not exists(select 1 from jsonb_to_recordset(v_odc) as t(k text, owner uuid, oblegajacy uuid, c text) where t.k = o.k and t.owner = o.owner and t.oblegajacy=o.oblegajacy);
  v_wyslane := '{}';
  for r in select t.* from jsonb_to_recordset(v_odc) as t(k text, owner uuid, oblegajacy uuid, c text) join public.conq_powiaty p on p.k = t.k and p.owner = t.owner
           where not exists(select 1 from public.conq_oblezenia o where o.k = t.k and o.aktywne and o.owner = t.owner and o.oblegajacy=t.oblegajacy) loop
    insert into public.conq_oblezenia(k, owner, oblegajacy, start, koniec, odsiecz, aktywne) values (r.k, r.owner, r.oblegajacy, now(), now() + interval '48 hours', 0, true)
    on conflict (k) do update set owner = excluded.owner, oblegajacy = excluded.oblegajacy, start = excluded.start, koniec = excluded.koniec, odsiecz = 0, aktywne = true
    where not public.conq_oblezenia.aktywne or public.conq_oblezenia.owner is distinct from excluded.owner
       or public.conq_oblezenia.oblegajacy is distinct from excluded.oblegajacy;
    if not found then continue; end if;
    perform public._conq_zdarzenie('siege',r.k,r.oblegajacy,r.owner);
    if not (r.owner::text || r.c) = any(v_wyslane) then
      v_wyslane := v_wyslane || (r.owner::text || r.c);
      perform public._conq_wiad(r.oblegajacy, r.owner, 'Twoje powiaty zostały odcięte i otoczone! Masz 48 godzin, żeby do nich dojść i połączyć je z resztą na mapie Podboju.', 'challenge', jsonb_build_object('podboj', jsonb_build_object('k', r.k)));
    end if;
  end loop;
end $$;


create or replace function public._conq_tick()
returns void language plpgsql security definer set search_path = '' as $$
declare d record; p record; v_hits int;
begin
  update public.conq_pojedynki set status = 'anulowany' where status = 'start' and created < now() - interval '30 minutes';
  for d in select * from public.conq_pojedynki where status = 'czeka' and expires < now() for update skip locked loop
    perform pg_advisory_xact_lock(hashtext('conq-powiat'),hashtext(d.k));
    select * into p from public.conq_powiaty x where x.k=d.k for update;
    if p.owner is distinct from d.defender or p.tarcza_do>now() or public._conq_ochrona(d.defender) is not null then
      update public.conq_pojedynki set status='anulowany' where id=d.id;
      continue;
    end if;
    v_hits:=public._conq_stolica_wygrana(d.k,d.challenger,d.defender,d.ch_score);
    if v_hits between 1 and 2 then
      perform public._conq_wiad(d.defender,d.challenger,'Wygrywasz bitwę walkowerem ('||v_hits||'/3). Stolica nadal należy do obrońcy.',
        'result',jsonb_build_object('podboj',jsonb_build_object('k',d.k,'stolica_postep',v_hits)));
    elsif v_hits >= 0 then
      perform public._conq_przejmij(d.k,d.challenger,d.ch_score);
      perform public._conq_wiad(d.defender,d.challenger,'Wygrywasz pojedynek walkowerem: obrońca nie zagrał w ciągu doby. Powiat jest Twój!',
        'result',jsonb_build_object('podboj',jsonb_build_object('k',d.k)));
      perform public._conq_wiad(d.challenger,d.defender,'Straciłeś powiat w pojedynku walkowerem.',
        'result',jsonb_build_object('podboj',jsonb_build_object('k',d.k)));
    end if;
    update public.conq_pojedynki set status=case when v_hits<0 then 'anulowany' when v_hits between 1 and 2 then 'stolica_uszkodzona' else 'zdobyte' end where id=d.id;
  end loop;
  perform public._conq_oblezenia();
end $$;


create or replace function public.conq_ja(p_device uuid, p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public._ja(p_device, p_token); v_dochod int; v_zad int; v_dzis date; r record; t text := public._tydzien(); v_wk boolean := public._conq_weekend();
begin
  if v_me is null then return null; end if;
  perform public._conq_tick();
  v_dochod := public._conq_dochod(v_me);
  v_zad := public._conq_zadania_wyplac(v_me);
  v_dzis := public._conq_dzien();
  -- zarobek od ostatniej wizyty (godzinówka, dzienne) pokazujemy raz i zerujemy
  select * into r from public.conq_portfel where public_id = v_me for update;
  update public.conq_portfel set zarobek = 0 where public_id = v_me and zarobek <> 0;
  return jsonb_build_object(
    'me', v_me,
    'ataki', public._conq_ataki(v_me),
    'limit', public._conq_limit(v_me),
    'monety', coalesce(r.monety, 0),
    'dochod', v_dochod,
    'zarobek', coalesce(r.zarobek, 0),
    'dochod_dzienny', public._conq_dochod_dzienny(v_me),
    'dochod_godzinowy', public._conq_dochod_godzinowy(v_me, v_wk),
    'dzienne', public._conq_dzienne(v_me, v_wk),
    'weekend', public._conq_weekend_okno(),
    'powiaty', (select count(*) from public.conq_powiaty where owner = v_me),
    'przygraniczne', (select count(*) from public.conq_powiaty p join public.conq_granica g on g.k = p.k where p.owner = v_me),
    'stolice_woj', (select coalesce(jsonb_agg(p.k order by p.k), '[]'::jsonb) from public.conq_powiaty p where p.owner = v_me and p.k = any(public._conq_stolice_woj())),
    'stolice_woj_zdobyte', (select coalesce(jsonb_agg(z.k order by z.k), '[]'::jsonb) from public.conq_stolice_zdobyte z where z.public_id = v_me),
    'stolica', (select x.stolica from public.conq_portfel x join public.conq_powiaty p on p.k = x.stolica and p.owner = x.public_id where x.public_id = v_me),
    'stolice_ataki', (select coalesce(jsonb_object_agg(a.k,jsonb_build_object('wygrane',a.wygrane,'wymagane',3)),'{}'::jsonb)
      from public.conq_stolica_ataki a join public.conq_powiaty p on p.k=a.k and p.owner=a.defender
      join public.conq_portfel pf on pf.public_id=p.owner and pf.stolica=p.k where a.attacker=v_me),
    'koszt_stolicy', public._conq_ust('koszt_stolicy'),
    'stolica_bezpieczna', public._conq_stolica_bezpieczna(v_me),
    'koszt_tarczy', public._conq_ust('koszt_tarczy'),
    'tarcze', (select count(*) from public.conq_powiaty p where p.owner = v_me and p.tarcza_do > now()),
    'ochrona_do', public._conq_ochrona(v_me),
    'grał', exists(select 1 from public.conq_proby x where x.gracz = v_me and x.wynik in ('zdobyty','przejety')),
    'odbudowa', r.odbudowa_od is null or r.odbudowa_od < now() - interval '7 days',
    'wojewoda', (select coalesce(jsonb_agg(w.woj order by w.woj), '[]'::jsonb) from public._conq_wojewodowie() w where w.owner = v_me),
    'zadania_monety', v_zad,
    'koszt_ataku', public._conq_koszt_ataku_gracza(v_me), 'koszt_ataku_przyrost', public._conq_ust('koszt_ataku_przyrost'), 'kupione', coalesce((select f.atak_kupione from public.conq_portfel f where f.public_id = v_me and f.atak_dzien = public._conq_dzien()), 0),
    'ustawienia', (select jsonb_object_agg(klucz, wartosc) from public.conq_ustawienia),
    'zadania', (select jsonb_agg(jsonb_build_object('kod', kod, 'opis', public._conq_zadanie_opis(kod),
                 'zrobione', exists(select 1 from public.conq_zadania z where z.dzien = v_dzis and z.public_id = v_me and z.kod = x.kod))) from unnest(public._conq_zadania_dnia(v_dzis)) as x(kod)),
    'komplet', exists(select 1 from public.conq_zadania z where z.dzien = v_dzis and z.public_id = v_me and z.kod = 'komplet'),
    'skarb_miejsce', (select min(s.miejsce) from public.conq_skarby s where s.tydzien = t and s.public_id = v_me),
    'skarby_moje', (select coalesce(jsonb_agg(jsonb_build_object('k', s.k, 'miejsce', s.miejsce) order by s.kiedy), '[]'::jsonb) from public.conq_skarby s where s.tydzien = t and s.public_id = v_me),
    'obrony', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'k', d.k, 'nick', public._conq_nick(d.challenger), 'expires', d.expires, 'wynik', d.ch_score) order by d.expires), '[]'::jsonb)
               from public.conq_pojedynki d where d.defender = v_me and d.status = 'czeka'),
    'moje_pojedynki', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'k', d.k, 'nick', public._conq_nick(d.defender), 'expires', d.expires, 'wynik', d.ch_score) order by d.expires), '[]'::jsonb)
               from public.conq_pojedynki d where d.challenger = v_me and d.status = 'czeka'),
    'oblezony', (select coalesce(jsonb_agg(jsonb_build_object('k', o.k, 'nick', public._conq_nick(o.oblegajacy), 'koniec', o.koniec) order by o.koniec), '[]'::jsonb)
               from public.conq_oblezenia o where o.aktywne and o.owner = v_me),
    'oblegam', (select coalesce(jsonb_agg(jsonb_build_object('k', o.k, 'nick', public._conq_nick(o.owner), 'koniec', o.koniec) order by o.koniec), '[]'::jsonb)
               from public.conq_oblezenia o where o.aktywne and o.oblegajacy = v_me));
end $$;

revoke all on function public._conq_oblezenia() from public, anon, authenticated;
revoke all on function public._conq_tick() from public, anon, authenticated;
revoke all on function public.conq_stolica(uuid,text,text) from public;
grant execute on function public.conq_stolica(uuid,text,text) to anon, authenticated;
revoke all on function public.conq_start(uuid,text,text,text,uuid) from public;
grant execute on function public.conq_start(uuid,text,text,text,uuid) to anon, authenticated;
revoke all on function public.conq_wynik(uuid,text,uuid,int) from public;
grant execute on function public.conq_wynik(uuid,text,uuid,int) to anon, authenticated;
revoke all on function public.conq_ja(uuid,text) from public;
grant execute on function public.conq_ja(uuid,text) to anon, authenticated;

-- Usunięcie konta/gościa usuwa również nowe identyfikatory, pseudonimy i postęp bitew.
-- Migracja gościa na konto (konto_polacz) zachowuje ten sam public_id, więc nie kasujemy jego historii.
create or replace function public._conq_zdarzenia_usun_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.player_scores s where s.public_id=old.public_id)
     or exists(select 1 from public.guest_scores s where s.public_id=old.public_id) then
    return old;
  end if;
  delete from public.conq_zdarzenia where attacker=old.public_id or defender=old.public_id;
  delete from public.conq_stolica_ataki where attacker=old.public_id or defender=old.public_id;
  return old;
end $$;
revoke all on function public._conq_zdarzenia_usun_profil() from public, anon, authenticated;
drop trigger if exists conq_zdarzenia_usun_profil on public.player_scores;
create trigger conq_zdarzenia_usun_profil after delete on public.player_scores
  for each row execute function public._conq_zdarzenia_usun_profil();
drop trigger if exists conq_zdarzenia_usun_profil on public.guest_scores;
create trigger conq_zdarzenia_usun_profil after delete on public.guest_scores
  for each row execute function public._conq_zdarzenia_usun_profil();

commit;
