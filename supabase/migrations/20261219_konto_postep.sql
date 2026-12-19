-- Konto gracza: zapis postępu na serwerze, połączenie profilu z telefonu z kontem i usuwanie konta.
-- Wszystko tylko przez funkcje i tylko dla zalogowanego (auth.uid()); tabela ma RLS bez polityk.
-- Plik można uruchomić wiele razy.

create table if not exists public.gracz_postep(
  user_id uuid primary key references auth.users(id) on delete cascade,
  dane jsonb not null default '{}'::jsonb check (jsonb_typeof(dane) = 'object'),
  wersja int not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.gracz_postep enable row level security;
revoke all on public.gracz_postep from public, anon, authenticated;

create or replace function public.postep_pobierz()
returns table(dane jsonb, wersja int, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.dane, p.wersja, p.updated_at from public.gracz_postep p where p.user_id = auth.uid()
$$;

-- Zapis z kontrolą wersji: -1 znaczy, że w międzyczasie zapisało inne urządzenie (gra scala postęp i próbuje ponownie).
create or replace function public.postep_zapisz(p_dane jsonb, p_wersja int)
returns int language plpgsql security definer set search_path = '' as $$
declare v_ja uuid := auth.uid(); v int;
begin
  if v_ja is null then raise exception 'Zaloguj się ponownie'; end if;
  if p_dane is null or jsonb_typeof(p_dane) <> 'object' then raise exception 'Nieprawidłowy zapis postępu'; end if;
  if octet_length(p_dane::text) > 2000000 then raise exception 'Zapis postępu jest za duży'; end if;
  if coalesce(p_wersja, 0) = 0 then
    insert into public.gracz_postep(user_id, dane) values (v_ja, p_dane) on conflict (user_id) do nothing returning wersja into v;
  else
    update public.gracz_postep set dane = p_dane, wersja = wersja + 1, updated_at = now()
      where user_id = v_ja and wersja = p_wersja returning wersja into v;
  end if;
  return coalesce(v, -1);
end $$;

-- Pierwsze logowanie na telefonie, który już jest w rankingu: konto przejmuje jego public_id,
-- więc powiaty w Podboju, monety, wiadomości i walki zostają przy graczu.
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
  insert into public.player_scores(user_id, public_id, nickname, visible, points, cards, duel_points, duel_wins, stats, dm_open)
    values (v_ja, g.public_id, g.nickname, g.visible, g.points, least(g.cards, 3000), g.duel_points, g.duel_wins, g.stats, g.dm_open);
  delete from public.guest_scores where device_id = p_device;
  return g.public_id;
end $$;

-- Usunięcie konta na żądanie gracza: profil, postęp, wiadomości, wyniki i powiaty (wracają jako wolne).
create or replace function public.konto_usun()
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_ja uuid := auth.uid(); v uuid;
begin
  if v_ja is null then raise exception 'Zaloguj się ponownie'; end if;
  select public_id into v from public.player_scores where user_id = v_ja;
  if v is not null then
    delete from public.player_messages where from_id = v or to_id = v;
    delete from public.player_blocks where owner_id = v or blocked_id = v;
    delete from public.player_reports where reporter_id = v;
    update public.app_zgloszenia set public_id = null where public_id = v;
    delete from public.event_scores where public_id = v;
    delete from public.live_answers a using public.live_matches m where a.match_id = m.id and (m.a = v or m.b = v);
    delete from public.live_matches where a = v or b = v;
    delete from public.live_players where public_id = v;
    delete from public.conq_oblezenia where owner = v or oblegajacy = v;
    delete from public.conq_pojedynki where challenger = v or defender = v;
    delete from public.conq_proby where gracz = v;
    delete from public.conq_powiaty where owner = v;
    delete from public.conq_portfel where public_id = v;
    delete from public.conq_skarb where public_id = v;
    delete from public.conq_skarby where public_id = v;
    delete from public.conq_zadania where public_id = v;
    delete from public.conq_zakupy where public_id = v;
    delete from public.conq_stolice_zdobyte where public_id = v;
  end if;
  delete from auth.users where id = v_ja;   -- player_scores i gracz_postep znikają kaskadowo
  return true;
end $$;

revoke all on function public.postep_pobierz() from public, anon;
revoke all on function public.postep_zapisz(jsonb, int) from public, anon;
revoke all on function public.konto_polacz(uuid, text) from public, anon;
revoke all on function public.konto_usun() from public, anon;
grant execute on function public.postep_pobierz() to authenticated;
grant execute on function public.postep_zapisz(jsonb, int) to authenticated;
grant execute on function public.konto_polacz(uuid, text) to authenticated;
grant execute on function public.konto_usun() to authenticated;
notify pgrst, 'reload schema';
