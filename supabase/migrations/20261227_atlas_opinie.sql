-- Liczniki łapek i ocen opowieści dla Polskiego Atlasu (27.12.2026).
--  * Czyta zdarzenia pa.tak:, pa.nie:, pa.ocena1–5: z app_ruch (zapisuje je licz_ruch) i zwraca same sumy.
--  * Cofnięty głos ma w nazwie minus (pa.tak-:…) i odejmuje się od sumy. W bazie nie ma informacji, kto głosował.
--  * Nazwa ma najwyżej 48 znaków, a z minusem o jeden znak tytułu mniej, dlatego sumujemy po pierwszych 44 znakach.
--  * Funkcja tylko czyta, dlatego może ją wywołać strona bez logowania (także przez GET, z pamięcią podręczną przeglądarki).
create or replace function public.atlas_opinie()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(q.z, q.n), '{}'::jsonb)
    from (select left(regexp_replace(r.zdarzenie, '^pa\.(tak|nie|ocena[1-5])-:', 'pa.\1:'), 44) as z,
                 sum(case when r.zdarzenie ~ '^pa\.(tak|nie|ocena[1-5])-:' then -r.ile else r.ile end)::int as n
            from public.app_ruch r
           where r.zdarzenie like 'pa.%' and r.zdarzenie ~ '^pa\.(tak|nie|ocena[1-5])-?:[a-z0-9-]+'
           group by 1) q
   where q.n > 0
$$;
revoke all on function public.atlas_opinie() from public;
grant execute on function public.atlas_opinie() to anon, authenticated;
