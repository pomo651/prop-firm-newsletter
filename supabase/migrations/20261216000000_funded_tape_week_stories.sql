-- Home page (Dec 15, 2026): every story from the published editions of the last `days` days,
-- newest edition first, in edition order. Firm, category and source come from the item the section
-- cites (same match as ft_editions: picked items first).
--
-- Apply: supabase db query --linked -f supabase/migrations/20261216000000_funded_tape_week_stories.sql
--        (run from ~/@Pomo651/blackout-clock). Safe to re-run.

create or replace function public.ft_week_stories(days int default 7) returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'edition_date', e.edition_date, 'n', x.n,
           'headline', x.s->>'headline', 'body', x.s->>'body', 'why', x.s->>'why',
           'url', x.s->'sources'->>0,
           'firm', it.firm, 'category', it.category, 'source', it.source_name)
         order by e.edition_date desc, x.n), '[]'::jsonb)
    from editions e
    cross join lateral jsonb_array_elements(e.sections) with ordinality as x(s, n)
    left join lateral (
      select i.firm, i.category, i.source_name from items i
       where i.url in (select jsonb_array_elements_text(coalesce(x.s->'sources', '[]'::jsonb)))
       order by (i.status = 'picked') desc, (i.firm is not null) desc, i.id limit 1) it on true
   where e.status = 'published'
     and e.edition_date > (now() at time zone 'America/New_York')::date - days;
$$;

revoke all on function public.ft_week_stories(int) from public, anon, authenticated;
grant execute on function public.ft_week_stories(int) to service_role;
