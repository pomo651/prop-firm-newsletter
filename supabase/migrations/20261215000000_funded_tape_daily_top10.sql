-- Funded Tape site, step 6 (Dec 15, 2026): the daily edition goes from Top 3 to Top 10, and the
-- Daily page shows which firm each story is about.
--
-- 1. Scoring v1.1 = v1.0 with item.daily_top 10 (pomo651: three stories kept repeating the same few
--    firms). Gates, weights, the 40-point floor and one-per-firm are unchanged, so a thin day still
--    prints fewer. Weekly Top 5 is unchanged.
-- 2. ft_editions also returns stories [{headline, firm, url}]: firm comes from the picked item the
--    section cites (items.firm, written by FT-grok), url is the section's first source.
--
-- Apply: supabase db query --linked -f supabase/migrations/20261215000000_funded_tape_daily_top10.sql
--        (run from ~/@Pomo651/blackout-clock). Safe to re-run.

insert into funded_tape.scoring_config (version, params, notes)
select 'v1.1', jsonb_set(params, '{item,daily_top}', '10'::jsonb),
       'Daily Top 3 → Top 10 (pomo651, Dec 15, 2026). Everything else as v1.0.'
  from funded_tape.scoring_config where version = 'v1.0'
on conflict (version) do nothing;

create or replace function public.ft_editions(include_drafts boolean default false) returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select coalesce(jsonb_agg(e order by e.edition_date desc), '[]'::jsonb) from (
    select edition_date, subject, preview, status, published_at,
           jsonb_array_length(sections) as section_count,
           (select coalesce(jsonb_agg(s->>'headline'), '[]'::jsonb) from jsonb_array_elements(sections) s) as headlines,
           (select coalesce(jsonb_agg(jsonb_build_object(
                     'headline', s->>'headline',
                     'url', s->'sources'->>0,
                     'firm', (select it.firm from items it
                               where it.firm is not null
                                 and it.url in (select jsonb_array_elements_text(coalesce(s->'sources', '[]'::jsonb)))
                               order by (it.status = 'picked') desc, it.id limit 1))
                   order by n), '[]'::jsonb)
              from jsonb_array_elements(sections) with ordinality as x(s, n)) as stories
      from editions
     where status = 'published' or include_drafts) e;
$$;
