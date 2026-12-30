-- Wyłącznie wygląd Podboju. Zakupy za złoto z istniejącego skarbca. Brak bonusów do walki.
begin;
create table if not exists public.conq_sklep_katalog(
 kod text primary key, slot text not null check(slot in ('hat','uniform','medal','flag','fortress')),
 nazwa text not null, cena int not null check(cena>0), unique(kod,slot));
insert into public.conq_sklep_katalog(kod,slot,nazwa,cena) values
 ('marshal','hat','Czapka marszałka',160),('helmet_gold','hat','Hełm paradny',220),('crown_guard','hat','Korona dowódcy',420),
 ('uniform_blue','uniform','Mundur granatowy',180),('uniform_green','uniform','Mundur oliwkowy',180),
 ('order_sun','medal','Order Słońca',120),('banner_gold','flag','Sztandar z frędzlami',150),
 ('castle_red','fortress','Twierdza ceglasta',280),('castle_gold','fortress','Twierdza królewska',450)
on conflict(kod) do nothing;
create table if not exists public.conq_sklep_zakupy(
 public_id uuid not null, kod text not null references public.conq_sklep_katalog(kod), primary key(public_id,kod));
create table if not exists public.conq_sklep_stroj(
 public_id uuid not null, slot text not null, kod text not null,
 primary key(public_id,slot), foreign key(kod,slot) references public.conq_sklep_katalog(kod,slot),
 foreign key(public_id,kod) references public.conq_sklep_zakupy(public_id,kod) on delete cascade);
alter table public.conq_sklep_katalog enable row level security;
alter table public.conq_sklep_zakupy enable row level security;
alter table public.conq_sklep_stroj enable row level security;
revoke all on public.conq_sklep_katalog, public.conq_sklep_zakupy, public.conq_sklep_stroj from public, anon, authenticated;

-- Funkcja pomocnicza tylko dla RPC. Stan zakupów i saldo nigdy nie trafiają do publicznego odczytu.
create or replace function public._conq_sklep_stan(p_me uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('monety',coalesce((select monety from public.conq_portfel where public_id=p_me),0),
 'katalog',coalesce((select jsonb_agg(jsonb_build_object('kod',kod,'slot',slot,'nazwa',nazwa,'cena',cena) order by slot,cena,kod) from public.conq_sklep_katalog),'[]'::jsonb),
 'zakupy',coalesce((select jsonb_agg(kod order by kod) from public.conq_sklep_zakupy where public_id=p_me),'[]'::jsonb),
 'stroj',coalesce((select jsonb_object_agg(slot,kod) from public.conq_sklep_stroj where public_id=p_me),'{}'::jsonb));
$$;
revoke all on function public._conq_sklep_stan(uuid) from public,anon,authenticated;

create or replace function public.conq_sklep(p_device uuid,p_token text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_me uuid:=public._ja(p_device,p_token);
begin
 if v_me is null then raise exception 'Najpierw dołącz do Podboju.'; end if;
 return public._conq_sklep_stan(v_me);
end $$;
revoke all on function public.conq_sklep(uuid,text) from public,anon,authenticated;
grant execute on function public.conq_sklep(uuid,text) to anon,authenticated;

-- Ten sam profil gościa/konta co reszta gry, bez jakiegokolwiek public_id dostarczanego przez klienta.
-- Blokada wiersza portfela jest wspólna dla operacji konkurencyjnie wydających złoto. Cena z katalogu.
-- Zakup+ponowienie tego samego kodu nie pobiera ponownie pieniędzy. Zakup nie zakłada dekoracji.
create or replace function public.conq_sklep_kup(p_device uuid,p_token text,p_kod text,p_cena int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_me uuid:=public._ja(p_device,p_token);v_cena int;v_monety int;
begin
 if v_me is null then raise exception 'Najpierw dołącz do Podboju.'; end if;
 select cena into v_cena from public.conq_sklep_katalog where kod=p_kod;
 if v_cena is null then raise exception 'Nieznany przedmiot.'; end if;
 select monety into v_monety from public.conq_portfel where public_id=v_me for update;
 if not found then raise exception 'Najpierw wejdź do Podboju.'; end if;
 if exists(select 1 from public.conq_sklep_zakupy where public_id=v_me and kod=p_kod) then return public._conq_sklep_stan(v_me); end if;
 if p_cena is distinct from v_cena then raise exception 'Cena się zmieniła. Odśwież sklep.'; end if;
 if v_monety<v_cena then raise exception 'Za mało monet w skarbcu.'; end if;
 update public.conq_portfel set monety=monety-v_cena where public_id=v_me;
 insert into public.conq_sklep_zakupy(public_id,kod) values(v_me,p_kod);
 return public._conq_sklep_stan(v_me);
end $$;
revoke all on function public.conq_sklep_kup(uuid,text,text,int) from public,anon,authenticated;
grant execute on function public.conq_sklep_kup(uuid,text,text,int) to anon,authenticated;

-- Założenie i zdjęcie są darmowe. Typ przedmiotu i prawo posiadania są weryfikowane także przez FK.
create or replace function public.conq_sklep_zaloz(p_device uuid,p_token text,p_slot text,p_kod text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_me uuid:=public._ja(p_device,p_token);
begin
 if v_me is null then raise exception 'Najpierw dołącz do Podboju.'; end if;
 if p_slot is null or p_slot not in ('hat','uniform','medal','flag','fortress') then raise exception 'Nieznana kategoria.'; end if;
 perform 1 from public.conq_portfel where public_id=v_me for update;
 if not found then raise exception 'Najpierw wejdź do Podboju.'; end if;
 if p_kod is null then delete from public.conq_sklep_stroj where public_id=v_me and slot=p_slot;
 else
  if not exists(select 1 from public.conq_sklep_zakupy z join public.conq_sklep_katalog k on k.kod=z.kod where z.public_id=v_me and z.kod=p_kod and k.slot=p_slot) then raise exception 'Nie masz tego przedmiotu.'; end if;
  insert into public.conq_sklep_stroj(public_id,slot,kod) values(v_me,p_slot,p_kod) on conflict(public_id,slot) do update set kod=excluded.kod;
 end if;
 return public._conq_sklep_stan(v_me);
end $$;
revoke all on function public.conq_sklep_zaloz(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.conq_sklep_zaloz(uuid,text,text,text) to anon,authenticated;

-- Tylko celowo założony wygląd pionka Podboju dla znanego ID gracza. Brak salda i historii zakupów.
create or replace function public.conq_sklep_wyglad(p_device uuid,p_token text,p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if public._ja(p_device,p_token) is null then raise exception 'Najpierw dołącz do Podboju.'; end if;
 return coalesce((select jsonb_object_agg(s.slot,s.kod) from public.conq_sklep_stroj s where s.public_id=p_owner),'{}'::jsonb);
end $$;
revoke all on function public.conq_sklep_wyglad(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.conq_sklep_wyglad(uuid,text,uuid) to anon,authenticated;

-- Gość po założeniu konta zachowuje public_id i przedmioty. Usunięcie profilu usuwa stan zakupów.
create or replace function public._conq_sklep_usun_profil() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.player_scores s where s.public_id=old.public_id) or exists(select 1 from public.guest_scores s where s.public_id=old.public_id) then return old; end if;
 delete from public.conq_sklep_zakupy where public_id=old.public_id;
 return old;
end $$;
revoke all on function public._conq_sklep_usun_profil() from public,anon,authenticated;
drop trigger if exists conq_sklep_usun_profil on public.player_scores;
create trigger conq_sklep_usun_profil after delete on public.player_scores for each row execute function public._conq_sklep_usun_profil();
drop trigger if exists conq_sklep_usun_profil on public.guest_scores;
create trigger conq_sklep_usun_profil after delete on public.guest_scores for each row execute function public._conq_sklep_usun_profil();
commit;
