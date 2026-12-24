-- Jednorazowe losowanie dla uczestników Podboju, którzy nie wybrali pionka.
-- Tylko współczesne państwa; historyczne motywy pozostają świadomym wyborem.
-- Zapisujemy wyłącznie kosmetyczne conq_pionek i nigdy nie nadpisujemy wyboru.
with uczestnicy as (
  select owner as id from public.conq_powiaty
  union select gracz from public.conq_proby
  union select public_id from public.conq_portfel
), brak as (
  select s.public_id from public.player_scores s join uczestnicy u on u.id=s.public_id
    where s.conq_pionek is null
  union
  select s.public_id from public.guest_scores s join uczestnicy u on u.id=s.public_id
    where s.conq_pionek is null
), kraje as (
  select array_agg(kod order by random()) as kody
  from unnest(array['pl','cz','de','fr','it','gb','ua','se','fi','no','dk','is','ch','at','nl','be','ie','es','lt','lv','ee','ro','gr','hu']::text[]) kod
), losy as materialized (
  select public_id, kody[1+((row_number() over(order by random())-1)%cardinality(kody))::int] as kod
  from brak cross join kraje
), konta as (
  update public.player_scores s set conq_pionek=l.kod from losy l
  where s.public_id=l.public_id and s.conq_pionek is null returning s.conq_pionek
), goscie as (
  update public.guest_scores s set conq_pionek=l.kod from losy l
  where s.public_id=l.public_id and s.conq_pionek is null returning s.conq_pionek
)
select (select count(*) from konta) as konta, (select count(*) from goscie) as goscie;
