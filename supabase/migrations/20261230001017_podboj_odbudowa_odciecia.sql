-- Wyłącznie animacja odsieczy: obecny algorytm oblężenia i ekonomia bez zmian.
-- Po aktywnym oblężeniu zachowujemy zbiór powiatów dawnej głównej składowej.
-- Sam brak w _conq_odciete() nie dowodzi odsieczy: może oznaczać utratę
-- właściciela, zmianę oblegającego, wolnego sąsiada lub utratę głównej składowej.
begin;

alter table public.conq_zdarzenia drop constraint if exists conq_zdarzenia_kind_check;
alter table public.conq_zdarzenia add constraint conq_zdarzenia_kind_check
  check(kind in ('claim','takeover','fortress','siege','siege_capture','capital_hit','relief'));

alter table public.conq_oblezenia add column if not exists relief_anchor text[] not null default '{}';

-- Ta sama deterministyczna reguła głównej składowej co _conq_odciete().
-- Ograniczony BFS: odwiedzamy każdą składową właściciela tylko raz, zamiast
-- pełnej macierzy osiągalności (k,root) dla każdego powiatu.
create or replace function public._conq_relief_mainland(p_owner uuid) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare v_left text[]; v_part text[]; v_main text[] := '{}';
begin
  select coalesce(array_agg(k order by k),'{}'::text[]) into v_left
  from public.conq_powiaty where owner=p_owner;
  while cardinality(v_left)>0 loop
    with recursive reach(k) as (
      select v_left[1]
      union
      select s.nb from reach r join public.conq_sasiedzi s on s.k=r.k
        join public.conq_powiaty p on p.k=s.nb and p.owner=p_owner where s.k<>s.nb
    )
    select array_agg(k order by k) into v_part from reach;
    -- Posortowany pierwszy korzeń zapewnia rozstrzyganie remisów wg najmniejszego kodu.
    if cardinality(v_part)>cardinality(v_main) then v_main:=v_part; end if;
    select coalesce(array_agg(x order by x),'{}'::text[]) into v_left
    from unnest(v_left) x where not x=any(v_part);
  end loop;
  return v_main;
end $$;
revoke all on function public._conq_relief_mainland(uuid) from public, anon, authenticated;

-- Zbiór, a nie jeden punkt: utrata pojedynczego powiatu nie przekreśla odsieczy.
-- Pusta tablica oznacza brak podstaw do potwierdzenia poprzedniego odcięcia.
create or replace function public._conq_relief_anchor(p_owner uuid,p_k text) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare v_main text[];
begin
  if not exists(select 1 from public.conq_powiaty where k=p_k and owner=p_owner) then
    return '{}'::text[];
  end if;
  v_main:=public._conq_relief_mainland(p_owner);
  if p_k=any(v_main) then return '{}'::text[]; end if;
  return v_main;
end $$;
revoke all on function public._conq_relief_anchor(uuid,text) from public, anon, authenticated;

-- Czy dawniej odcięty powiat ma ciągłą drogę po powiatach tego właściciela
-- do choć jednego nadal posiadanego powiatu dawnej głównej składowej?
create or replace function public._conq_relief_connected(p_owner uuid,p_k text,p_anchor text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  with recursive reach(k) as (
    select k from public.conq_powiaty where k=p_k and owner=p_owner
    union
    select s.nb from reach r join public.conq_sasiedzi s on s.k=r.k
      join public.conq_powiaty p on p.k=s.nb and p.owner=p_owner where s.k<>s.nb
  )
  select exists(select 1 from reach where k=any(p_anchor) and k<>p_k)
$$;
revoke all on function public._conq_relief_connected(uuid,text,text[]) from public, anon, authenticated;

-- Ostrożna inicjalizacja dawnych aktywnych oblężeń, tylko gdy nadal można
-- wskazać faktycznie osobną główną składową. Nie generujemy dawnych zdarzeń.
with cut as materialized (select * from public._conq_odciete()), active_cut as materialized (
  select x.k,x.owner,x.oblegajacy from cut x join public.conq_oblezenia o
    on x.k=o.k and x.owner=o.owner and x.oblegajacy=o.oblegajacy
  where o.aktywne and cardinality(o.relief_anchor)=0
), owner_main as materialized (
  select u.owner,public._conq_relief_mainland(u.owner) as anchor
  from (select distinct owner from active_cut) u
)
update public.conq_oblezenia o
set relief_anchor=m.anchor
from active_cut x join owner_main m on m.owner=x.owner
where o.aktywne and cardinality(o.relief_anchor)=0
  and x.k=o.k and x.owner=o.owner and x.oblegajacy=o.oblegajacy;

-- Kotwice są ustalane przy rozpoczęciu nowego oblężenia, nie przy każdym
-- odczycie, ticku, ochronie ani kolejnym 48h cyklu oblężenia stolicy.
create or replace function public._conq_relief_remember() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.aktywne then
    if tg_op='INSERT' then
      new.relief_anchor:=public._conq_relief_anchor(new.owner,new.k);
    elsif not old.aktywne or old.owner is distinct from new.owner
       or old.oblegajacy is distinct from new.oblegajacy then
      new.relief_anchor:=public._conq_relief_anchor(new.owner,new.k);
    end if;
  end if;
  return new;
end $$;
revoke all on function public._conq_relief_remember() from public, anon, authenticated;
drop trigger if exists conq_relief_remember on public.conq_oblezenia;
create trigger conq_relief_remember before insert or update of aktywne,owner,oblegajacy
on public.conq_oblezenia for each row execute function public._conq_relief_remember();

-- Tylko rzeczywisty koniec tego samego aktywnego oblężenia.
-- Zachowujemy dotychczasowe role feedu: attacker = dawny oblegający,
-- defender = właściciel odsieczonego terenu, którego widzimy w scence odbudowy.
create or replace function public._conq_relief_emit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_score int;
begin
  if not old.aktywne or new.aktywne or new.owner is distinct from old.owner
     or new.oblegajacy is distinct from old.oblegajacy
     or cardinality(old.relief_anchor)=0 then return new; end if;
  select owner,score into v_owner,v_score from public.conq_powiaty where k=old.k for share;
  if v_owner=old.owner and public._conq_relief_connected(old.owner,old.k,old.relief_anchor) then
    perform public._conq_zdarzenie('relief',old.k,old.oblegajacy,old.owner,v_score);
  end if;
  return new;
end $$;
revoke all on function public._conq_relief_emit() from public, anon, authenticated;
drop trigger if exists conq_relief_emit on public.conq_oblezenia;
create trigger conq_relief_emit after update of aktywne
on public.conq_oblezenia for each row execute function public._conq_relief_emit();

commit;
