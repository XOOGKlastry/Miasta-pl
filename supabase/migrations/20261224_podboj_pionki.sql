-- Wyłącznie wygląd pionka. Własność powiatów, monety i wyniki pozostają bez zmian.
-- NULL oznacza, że gracz jeszcze nie wybrał pionka. Kody historyczne to motywy graficzne.
alter table public.player_scores add column if not exists conq_pionek text
  check (conq_pionek in ('pl','cz','de','fr','it','gb','ua','se','fi','no','dk','is','ch','at','nl','be','ie','es','lt','lv','ee','ro','gr','hu','ah','pr','ron'));
alter table public.guest_scores add column if not exists conq_pionek text
  check (conq_pionek in ('pl','cz','de','fr','it','gb','ua','se','fi','no','dk','is','ch','at','nl','be','ie','es','lt','lv','ee','ro','gr','hu','ah','pr','ron'));

-- Publiczna mapa już ujawnia publiczny identyfikator właściciela.
-- Zwracamy tylko wybrane dekoracje właścicieli, nie dane konta ani telemetrię.
create or replace function public.conq_pionki()
returns table(owner uuid, pionek text)
language sql stable security definer set search_path = '' as $$
  with owners as (
    select distinct p.owner from public.conq_powiaty p where p.owner is not null
  )
  select o.owner, coalesce(p.conq_pionek, g.conq_pionek)
  from owners o
  left join public.player_scores p on p.public_id = o.owner
  left join public.guest_scores g on g.public_id = o.owner
  where coalesce(p.conq_pionek, g.conq_pionek) is not null
$$;
revoke all on function public.conq_pionki() from public, anon, authenticated;
grant execute on function public.conq_pionki() to anon, authenticated;

-- Czytanie (p_kod = NULL) lub zapis kosmetycznej preferencji wyłącznie własnego profilu,
-- po tym samym uwierzytelnieniu co pozostałe operacje Podboju. Bez zapisu rankingu.
create or replace function public.conq_pionek(p_device uuid, p_token text, p_kod text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public._ja(p_device, p_token); v_kod text;
begin
  if v_me is null then raise exception 'Najpierw dołącz do Podboju.'; end if;
  if p_kod is not null and p_kod not in
    ('pl','cz','de','fr','it','gb','ua','se','fi','no','dk','is','ch','at','nl','be','ie','es','lt','lv','ee','ro','gr','hu','ah','pr','ron')
    then raise exception 'Nieznany pionek.'; end if;
  if auth.uid() is not null then
    select s.conq_pionek into v_kod from public.player_scores s
      where s.user_id = auth.uid() and s.public_id = v_me;
    if found then
      if p_kod is not null then
        update public.player_scores s set conq_pionek = p_kod
          where s.user_id = auth.uid() and s.public_id = v_me
          returning s.conq_pionek into v_kod;
      end if;
      return v_kod;
    end if;
  end if;
  if p_device is null or p_token is null or char_length(p_token) < 24
    then raise exception 'Najpierw dołącz do Podboju.'; end if;
  select s.conq_pionek into v_kod from public.guest_scores s
    where s.public_id = v_me and s.device_id = p_device
      and s.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found then raise exception 'Najpierw dołącz do Podboju.'; end if;
  if p_kod is not null then
    update public.guest_scores s set conq_pionek = p_kod
      where s.public_id = v_me and s.device_id = p_device
        and s.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
        returning s.conq_pionek into v_kod;
  end if;
  return v_kod;
end $$;
revoke all on function public.conq_pionek(uuid, text, text) from public, anon, authenticated;
grant execute on function public.conq_pionek(uuid, text, text) to anon, authenticated;

-- Zachowaj też wygląd przy istniejącej migracji profilu gościa na konto.
create or replace function public.konto_polacz(p_device uuid, p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_ja uuid := auth.uid(); v uuid; g public.guest_scores%rowtype;
begin
  if v_ja is null then raise exception 'Zaloguj się ponownie'; end if;
  select public_id into v from public.player_scores where user_id = v_ja;
  if v is not null then return v; end if;
  if p_device is null or p_token is null or char_length(p_token) < 24 then return null; end if;
  select * into g from public.guest_scores
    where device_id = p_device and token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') for update;
  if not found then return null; end if;
  insert into public.player_scores(user_id, public_id, nickname, visible, points, cards, duel_points, duel_wins, stats, dm_open, conq_pionek)
    values (v_ja, g.public_id, g.nickname, g.visible, g.points, least(g.cards, 3000), g.duel_points, g.duel_wins, g.stats, g.dm_open, g.conq_pionek);
  delete from public.guest_scores where device_id = p_device;
  return g.public_id;
end $$;
revoke all on function public.konto_polacz(uuid, text) from public, anon;
grant execute on function public.konto_polacz(uuid, text) to authenticated;
