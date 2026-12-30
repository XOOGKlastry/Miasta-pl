-- Wspólna rezerwacja nazw urządzeń i kont. Nie przemianowujemy istniejących graczy.
-- Istniejące kolizje są zachowane dla tych samych public_id, ale kolejne osoby
-- nie mogą przejąć ich nazwy. Zmiana pseudonimu uwalnia rezerwację.
-- Wiersz o kluczu głównym serializuje także jednoczesne próby dwóch graczy.
lock table public.guest_scores, public.player_scores in share row exclusive mode;
create schema if not exists ranking_private;
revoke all on schema ranking_private from public, anon, authenticated;

create or replace function ranking_private.nick_key(p_nickname text)
returns text language sql immutable strict set search_path = '' as $$
 select lower(regexp_replace(normalize(p_nickname, NFC),
   '^[[:space:]' || chr(160) || chr(8239) || chr(65279) || ']+|[[:space:]' || chr(160) || chr(8239) || chr(65279) || ']+$', '', 'g'));
$$;
revoke all on function ranking_private.nick_key(text) from public, anon, authenticated;

create table ranking_private.nick_claims(
  nick_key text primary key,
  owners uuid[] not null check(cardinality(owners)>0)
);
alter table ranking_private.nick_claims enable row level security;
revoke all on table ranking_private.nick_claims from public, anon, authenticated;

insert into ranking_private.nick_claims(nick_key,owners)
select k,array_agg(distinct public_id order by public_id)
from (
 select ranking_private.nick_key(nickname) k,public_id from public.guest_scores
 union all
 select ranking_private.nick_key(nickname) k,public_id from public.player_scores
) old
where k is not null and k <> '' and public_id is not null
group by k;

create or replace function ranking_private.nick_claim()
returns trigger language plpgsql security definer set search_path = '' as $$
declare old_key text; new_key text; old_owner uuid; new_owner uuid; remaining uuid[];
begin
 if tg_op <> 'INSERT' then
   old_key := ranking_private.nick_key(old.nickname); old_owner := old.public_id;
 end if;
 if tg_op <> 'DELETE' then
   new_key := ranking_private.nick_key(new.nickname); new_owner := new.public_id;
 end if;
 -- Zwykła synchronizacja wyników nie dotyka rezerwacji i nie blokuje gracza,
 -- który miał duplikat jeszcze przed migracją.
 if tg_op = 'UPDATE' and old_key is not distinct from new_key and old_owner = new_owner then
   return new;
 end if;
 if tg_op <> 'DELETE' then
   if new_key is null or char_length(new_key) not between 3 and 24 then
     raise exception 'Pseudonim musi mieć od 3 do 24 znaków';
   end if;
   if new_owner is null then raise exception 'Nieprawidłowy identyfikator gracza'; end if;
   -- Nie ma okna pomiędzy sprawdzeniem a zapisem: unikalny klucz jest arbitrem.
   insert into ranking_private.nick_claims as claims(nick_key, owners)
   values (new_key, array[new_owner])
   on conflict(nick_key) do update set owners = claims.owners
   where new_owner = any(claims.owners);
   if not found then
     raise exception using errcode = '23505', message = 'Ten pseudonim jest już zajęty. Wybierz inny.';
   end if;
 end if;
 if tg_op <> 'INSERT' and old_key is not null and old_owner is not null then
   -- konto_polacz przenosi public_id z gościa na konto w tej samej transakcji.
   -- Nie zwalniamy nazwy, jeśli druga tabela nadal zawiera właściciela.
   if not exists (select 1 from public.player_scores where public_id=old_owner and ranking_private.nick_key(nickname)=old_key)
      and not exists (select 1 from public.guest_scores where public_id=old_owner and ranking_private.nick_key(nickname)=old_key) then
     select array_remove(owners,old_owner) into remaining
       from ranking_private.nick_claims where nick_key=old_key for update;
     if found then
       if cardinality(remaining)=0 then delete from ranking_private.nick_claims where nick_key=old_key;
       else update ranking_private.nick_claims set owners=remaining where nick_key=old_key;
       end if;
     end if;
   end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function ranking_private.nick_claim() from public, anon, authenticated;

-- AFTER (zamiast BEFORE) działa na rzeczywistym wierszu po INSERT...ON CONFLICT
-- i pozwala użyć właściwego public_id podczas aktualizacji istniejącego konta.
create trigger rank_nick_claim after insert or update of nickname,public_id or delete on public.guest_scores
 for each row execute function ranking_private.nick_claim();
create trigger rank_nick_claim after insert or update of nickname,public_id or delete on public.player_scores
 for each row execute function ranking_private.nick_claim();

-- Dotychczas authenticated mógł podać dowolne public_id w bezpośrednim INSERT/UPDATE.
-- Zachowujemy istniejące uprawnienia do pól rankingu i działanie starego RPC
-- SECURITY INVOKER, ale public_id nadaje wyłącznie baza / zaufany transfer konta.
revoke insert, update on public.player_scores from public, anon, authenticated;
revoke insert(public_id), update(public_id) on public.player_scores from public, anon, authenticated;
grant insert(user_id,nickname,visible,points,cards,duel_points,duel_wins,stats,dm_open,updated_at,conq_pionek)
 on public.player_scores to authenticated;
grant update(nickname,visible,points,cards,duel_points,duel_wins,stats,dm_open,updated_at,conq_pionek)
 on public.player_scores to authenticated;

-- Informacja wyłącznie o własnym, starszym konflikcie; klient nie pobiera
-- rezerwacji ani prywatnych danych innych graczy.
create or replace function public.ranking_nick_konflikt(p_device uuid, p_token text)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists (select 1 from ranking_private.nick_claims c
 where cardinality(c.owners)>1 and public._ja(p_device,p_token)=any(c.owners));
$$;
revoke all on function public.ranking_nick_konflikt(uuid,text) from public, anon, authenticated;
grant execute on function public.ranking_nick_konflikt(uuid,text) to anon, authenticated;

-- Gość mógł dostać pozorny sukces tuż po zapisie (stary limit 5 sekund).
-- Limit zostaje dla aktualizacji statystyk, ale nie może pomijać zmiany nazwy.
create or replace function public.publish_guest_score(p_device uuid, p_token text, p_nickname text,
 p_visible boolean, p_points bigint, p_cards integer, p_duel_points bigint default 0, p_duel_wins integer default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare
 v_hash text;
 v_row public.guest_scores%rowtype;
begin
 if p_device is null or p_token is null or char_length(p_token) < 24 then raise exception 'Nieprawidłowy identyfikator gracza'; end if;
 if p_nickname is null or char_length(trim(p_nickname)) not between 3 and 24 then raise exception 'Pseudonim musi mieć od 3 do 24 znaków'; end if;
 v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');
 select * into v_row from public.guest_scores where device_id = p_device for update;
 if found then
   if v_row.token_hash <> v_hash then raise exception 'To urządzenie nie może zmienić tego wyniku'; end if;
   if v_row.updated_at > now() - interval '5 seconds' and v_row.nickname=trim(p_nickname) then return; end if;
   update public.guest_scores set nickname=trim(p_nickname), visible=p_visible,
     points=least(greatest(p_points,0),50000000), cards=least(greatest(p_cards,0),5000),
     duel_points=least(greatest(coalesce(p_duel_points,0),0),10000000), duel_wins=least(greatest(coalesce(p_duel_wins,0),0),1000000),
     updated_at=now() where device_id=p_device;
 else
   insert into public.guest_scores(device_id,token_hash,nickname,visible,points,cards,duel_points,duel_wins)
   values(p_device,v_hash,trim(p_nickname),p_visible,least(greatest(p_points,0),50000000),least(greatest(p_cards,0),5000),
     least(greatest(coalesce(p_duel_points,0),0),10000000),least(greatest(coalesce(p_duel_wins,0),0),1000000));
 end if;
end $$;

create or replace function public.publish_guest_score2(p_device uuid, p_token text, p_nickname text, p_visible boolean, p_points bigint, p_cards integer,
  p_duel_points bigint default 0, p_duel_wins integer default 0, p_stats jsonb default null, p_dm_open boolean default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_hash text;
  v_id uuid;
  v_row public.guest_scores%rowtype;
begin
  if p_device is null or p_token is null or char_length(p_token) < 24 then raise exception 'Nieprawidłowy identyfikator gracza'; end if;
  if p_nickname is null or char_length(trim(p_nickname)) not between 3 and 24 then raise exception 'Pseudonim musi mieć od 3 do 24 znaków'; end if;
  if p_stats is not null and (jsonb_typeof(p_stats) <> 'object' or pg_column_size(p_stats) >= 4000) then p_stats := null; end if;
  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');
  select * into v_row from public.guest_scores where device_id = p_device for update;
  if found then
    if v_row.token_hash <> v_hash then raise exception 'To urządzenie nie może zmienić tego wyniku'; end if;
    if v_row.updated_at > now() - interval '5 seconds' and v_row.nickname=trim(p_nickname) then return v_row.public_id; end if;
    update public.guest_scores set nickname = trim(p_nickname), visible = p_visible,
      points = least(greatest(p_points, 0), 50000000), cards = least(greatest(p_cards, 0), 5000),
      duel_points = least(greatest(coalesce(p_duel_points, 0), 0), 10000000), duel_wins = least(greatest(coalesce(p_duel_wins, 0), 0), 1000000),
      stats = coalesce(p_stats, stats), dm_open = coalesce(p_dm_open, dm_open),
      updated_at = now()
    where device_id = p_device;
    return v_row.public_id;
  end if;
  insert into public.guest_scores(device_id, token_hash, nickname, visible, points, cards, duel_points, duel_wins, stats, dm_open)
  values (p_device, v_hash, trim(p_nickname), p_visible, least(greatest(p_points, 0), 50000000), least(greatest(p_cards, 0), 5000),
    least(greatest(coalesce(p_duel_points, 0), 0), 10000000), least(greatest(coalesce(p_duel_wins, 0), 0), 1000000),
    coalesce(p_stats, '{}'::jsonb), coalesce(p_dm_open, true))
  returning public_id into v_id;
  return v_id;
end $$;

notify pgrst, 'reload schema';
