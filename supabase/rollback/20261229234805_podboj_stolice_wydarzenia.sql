-- MANUAL INCIDENT ROLLBACK ONLY. Never apply as an ordinary migration.
-- Restores the seven pre-deploy function bodies (read-only live schema hash comparison).
-- Preserves all existing territory, gold, attempt, duel, and event rows; no DML or table drops.
-- Capital-hit progress and events remain stored but old capture rules resume.
-- If rollback is needed after publication, roll back the client as well.
-- Do not restore an old snapshot or undo players' confirmed actions.
begin;
create or replace function public._conq_przejmij(p_k text, p_kto uuid, p_score integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v_stary uuid; n int;
begin
  select owner into v_stary from public.conq_powiaty where k = p_k;
  if v_stary is not null and v_stary <> p_kto then perform public._conq_lup(p_k, v_stary, p_kto); end if;
  insert into public.conq_powiaty(k, owner, score, since, price) values (p_k, p_kto, p_score, now(), null)
  on conflict (k) do update set owner = excluded.owner, score = excluded.score, since = now(), price = null;
  if p_k = any(public._conq_stolice_woj()) then
    insert into public.conq_stolice_zdobyte(public_id, k) values (p_kto, p_k) on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then perform public._conq_monety(p_kto, public._conq_ust('stolica_woj_odkrycie')); end if;
  end if;
end $$;

create or replace function public.conq_stolica(p_device uuid, p_token text, p_k text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public._ja(p_device, p_token); r record; v_ile int; v_koszt int := 0;
begin
  if v_me is null then raise exception 'Najpierw zapisz swój pseudonim w rankingu.'; end if;
  if not exists(select 1 from public.conq_powiaty x where x.k = p_k and x.owner = v_me) then raise exception 'To nie jest Twój powiat'; end if;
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
    insert into public.conq_proby(gracz, k, rodzaj, seed, pojedynek) values (v_me, p_k, 'pojedynek', v_seed, v_duel) returning id into v_id;
    return jsonb_build_object('id', v_id, 'seed', v_seed, 'k', p_k, 'rodzaj', 'pojedynek', 'rywal', public._conq_nick(p.owner));
  end if;
  if p.owner is not null and p.owner <> v_me and p.score >= 8 then raise exception 'To twierdza (8 z 8). Wyzwij właściciela na pojedynek.'; end if;
  insert into public.conq_proby(gracz, k, rodzaj, seed) values (v_me, p_k, 'atak', v_seed) returning id into v_id;
  return jsonb_build_object('id', v_id, 'seed', v_seed, 'k', p_k, 'rodzaj', 'atak',
    'cel', public._conq_cel(p_k, v_me), 'stolica', coalesce((select x.stolica = p_k from public.conq_portfel x where x.public_id = p.owner), false),
    'wlasny', v_moj, 'rywal', case when p.owner is null or p.owner = v_me then null else public._conq_nick(p.owner) end,
    'skarb', p_k = any(public._conq_skarby(public._tydzien())), 'nowy_start', v_ile = 0);
end $$;

create or replace function public.conq_wynik(p_device uuid, p_token text, p_id uuid, p_score integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public._ja(p_device, p_token); a record; p record; d record; v_s int := least(8, greatest(0, coalesce(p_score, 0))); v_wynik text;
  v_nowe boolean := false; v_out jsonb; t text := public._tydzien(); v_miejsce int; v_skarb jsonb; v_zad int; v_m0 int; v_lup int := 0;
  v_ile0 int; v_bylo boolean; v_odb int := 0; v_nagr int; v_paczka text; v_stol int := 0;
begin
  if v_me is null then raise exception 'Najpierw zapisz swój pseudonim w rankingu.'; end if;
  select * into a from public.conq_proby x where x.id = p_id for update;
  if not found or a.gracz <> v_me then raise exception 'Nie ma takiej próby'; end if;
  if a.done then return jsonb_build_object('wynik', coalesce(a.wynik, 'juz'), 'score', a.score, 'powtorka', true); end if;
  if a.started < clock_timestamp() - interval '20 minutes' then
    update public.conq_proby set done = true, score = 0, wynik = 'czas' where id = p_id;
    return jsonb_build_object('wynik', 'czas');
  end if;
  v_nowe := not exists(select 1 from public.conq_powiaty m where m.owner = v_me and left(m.k, 2) = left(a.k, 2));
  select count(*) into v_ile0 from public.conq_powiaty m where m.owner = v_me;
  select * into p from public.conq_powiaty x where x.k = a.k for update;
  if a.rodzaj = 'atak' then
    if p.k is null then
      if v_s >= 5 then perform public._conq_przejmij(a.k, v_me, v_s); v_wynik := 'zdobyty'; else v_wynik := 'za_malo'; end if;
    elsif p.owner = v_me then
      if v_s > p.score then update public.conq_powiaty set score = v_s where k = a.k; v_wynik := 'umocniony'; else v_wynik := 'bez_zmian'; end if;
    elsif p.score < 8 and v_s >= public._conq_cel(a.k, v_me) then
      v_m0 := coalesce((select monety from public.conq_portfel where public_id = v_me), 0);
      perform public._conq_przejmij(a.k, v_me, v_s); v_wynik := 'przejety';
      if exists(select 1 from public.conq_stolice_zdobyte z where z.public_id = v_me and z.k = a.k and z.kiedy = now()) then v_stol := public._conq_ust('stolica_woj_odkrycie'); end if;
      v_lup := coalesce((select monety from public.conq_portfel where public_id = v_me), 0) - v_m0 - v_stol;
      perform public._conq_wiad(v_me, p.owner, public._conq_nick(v_me) || ' przejął Twój powiat (' || v_s || ' : ' || p.score || '). Odbij go na mapie Podboju!', 'result', jsonb_build_object('podboj', jsonb_build_object('k', a.k)));
    else v_wynik := 'za_malo';
    end if;
    update public.conq_proby set done = true, score = v_s, wynik = v_wynik, nowe_woj = v_nowe and v_wynik in ('zdobyty','przejety') where id = p_id;
    if v_wynik = 'zdobyty' and exists(select 1 from public.conq_stolice_zdobyte z where z.public_id = v_me and z.k = a.k and z.kiedy = now()) then v_stol := public._conq_ust('stolica_woj_odkrycie'); end if;
    v_out := jsonb_build_object('wynik', v_wynik, 'score', v_s, 'k', a.k, 'lup', v_lup);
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
        perform public._conq_przejmij(d.k, d.challenger, d.ch_score);
        perform public._conq_wiad(v_me, d.challenger, 'Wygrywasz pojedynek (' || d.ch_score || ' : ' || v_s || ')! Twierdza jest Twoja.', 'result', jsonb_build_object('podboj', jsonb_build_object('k', d.k)));
        update public.conq_proby set done = true, score = v_s, wynik = 'stracony' where id = p_id;
        v_out := jsonb_build_object('wynik', 'stracony', 'score', v_s, 'k', d.k, 'rywal_wynik', d.ch_score);
      end if;
    end if;
  end if;
  v_zad := public._conq_zadania_wyplac(v_me);
  return v_out || jsonb_build_object('zadania_monety', v_zad, 'monety', coalesce((select monety from public.conq_portfel where public_id = v_me), 0));
end $$;

create or replace function public._conq_oblezenia() returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_wyslane text[] := '{}';
  v_odc jsonb := coalesce((select jsonb_agg(to_jsonb(x)) from public._conq_odciete() x), '[]'::jsonb);
begin
  for r in select o.*, p.score from public.conq_oblezenia o join jsonb_to_recordset(v_odc) as t(k text, owner uuid, oblegajacy uuid, c text) on t.k = o.k and t.owner = o.owner
           join public.conq_powiaty p on p.k = o.k and p.owner = o.owner
           where o.aktywne and o.koniec < now() for update of o skip locked loop
    perform public._conq_przejmij(r.k, r.oblegajacy, least(r.score, 4));
    update public.conq_oblezenia set aktywne = false where k = r.k;
    if not (r.owner::text || r.oblegajacy::text) = any(v_wyslane) then
      v_wyslane := v_wyslane || (r.owner::text || r.oblegajacy::text);
      perform public._conq_wiad(r.owner, r.oblegajacy, 'Oblężenie zakończone: odcięte powiaty gracza ' || public._conq_nick(r.owner) || ' są teraz Twoje.', 'result', jsonb_build_object('podboj', jsonb_build_object('k', r.k)));
      perform public._conq_wiad(r.oblegajacy, r.owner, 'Straciłeś odcięte powiaty na rzecz gracza ' || public._conq_nick(r.oblegajacy) || '.', 'result', jsonb_build_object('podboj', jsonb_build_object('k', r.k)));
    end if;
  end loop;
  update public.conq_oblezenia o set aktywne = false
   where o.aktywne and not exists(select 1 from jsonb_to_recordset(v_odc) as t(k text, owner uuid, oblegajacy uuid, c text) where t.k = o.k and t.owner = o.owner);
  v_wyslane := '{}';
  for r in select t.* from jsonb_to_recordset(v_odc) as t(k text, owner uuid, oblegajacy uuid, c text) join public.conq_powiaty p on p.k = t.k and p.owner = t.owner
           where not exists(select 1 from public.conq_oblezenia o where o.k = t.k and o.aktywne and o.owner = t.owner) loop
    insert into public.conq_oblezenia(k, owner, oblegajacy, start, koniec, odsiecz, aktywne) values (r.k, r.owner, r.oblegajacy, now(), now() + interval '48 hours', 0, true)
    on conflict (k) do update set owner = excluded.owner, oblegajacy = excluded.oblegajacy, start = excluded.start, koniec = excluded.koniec, odsiecz = 0, aktywne = true;
    if not (r.owner::text || r.c) = any(v_wyslane) then
      v_wyslane := v_wyslane || (r.owner::text || r.c);
      perform public._conq_wiad(r.oblegajacy, r.owner, 'Twoje powiaty zostały odcięte i otoczone! Masz 48 godzin, żeby do nich dojść i połączyć je z resztą na mapie Podboju.', 'challenge', jsonb_build_object('podboj', jsonb_build_object('k', r.k)));
    end if;
  end loop;
end $$;

create or replace function public._conq_tick()
returns void language plpgsql security definer set search_path = '' as $$
declare d record;
begin
  update public.conq_pojedynki set status = 'anulowany' where status = 'start' and created < now() - interval '30 minutes';
  for d in select * from public.conq_pojedynki where status = 'czeka' and expires < now() for update skip locked loop
    if exists(select 1 from public.conq_powiaty p where p.k = d.k and p.owner = d.defender) then
      perform public._conq_przejmij(d.k, d.challenger, d.ch_score);
    end if;
    update public.conq_pojedynki set status = 'zdobyte' where id = d.id;
    perform public._conq_wiad(d.defender, d.challenger, 'Wygrywasz pojedynek walkowerem: obrońca nie zagrał w ciągu doby. Powiat jest Twój!', 'result', jsonb_build_object('podboj', jsonb_build_object('k', d.k)));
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

commit;
