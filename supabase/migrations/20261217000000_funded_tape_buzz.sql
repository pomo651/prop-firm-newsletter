-- Scoring v1.2 (Dec 15, 2026, pomo651): more weight for social posts, especially hot ones.
--
-- 1. items.engagement (jsonb): {likes, reposts, replies, comments, upvotes, views} as counted when collected.
--    FT-sources / FT-community send it on every X, Reddit and YouTube item (POST /api/bot/items).
-- 2. New score part "buzz" (15 points): log-scaled interactions against a per-channel "hot" level,
--    or how many community / creator sources (T5/T6) discuss the same firm + category, whichever is higher.
--    Weights: source 40 -> 35, corroboration 15 -> 10, freshness 10 -> 5, buzz 0 -> 15 (impact 25, reach 10 unchanged).
-- 3. New category "discussion" (Community talk): a hot thread can rank without a firm page to check against,
--    if FT-PM checked the thread itself (verified = the post exists and the summary is fair), buzz >= 0.6,
--    and at most 2 per edition. Claims of wrongdoing stay "allegation" with its evidence gate.
--
-- Apply: supabase db query --linked -f supabase/migrations/20261217000000_funded_tape_buzz.sql
--        (run from ~/@Pomo651/blackout-clock). Safe to re-run.

alter table funded_tape.items add column if not exists engagement jsonb;
alter table funded_tape.items drop constraint if exists items_category_check;
alter table funded_tape.items add constraint items_category_check
  check (category in ('rule_change','launch','payout','pricing','promo','allegation','discussion'));

insert into funded_tape.scoring_config (version, params, notes)
select 'v1.2',
       jsonb_set(jsonb_set(params,
         '{item,weights}', '{"source": 35, "impact": 25, "corroboration": 10, "buzz": 15, "reach": 10, "freshness": 5}'::jsonb),
         '{item,impact,discussion}', '0.6'::jsonb)
       || jsonb_build_object('buzz', '{"hot": {"x": 2000, "community": 300, "youtube": 2000, "other": 500},
                                       "discussion_full": 4, "discussion_min": 0.6, "max_discussion": 2}'::jsonb),
       'Buzz part for hot social posts, discussion category (pomo651, Dec 15, 2026). See plan/SCORING.md.'
  from funded_tape.scoring_config where version = 'v1.1'
on conflict (version) do nothing;

drop function if exists funded_tape.item_scores(date);

create or replace function funded_tape.item_scores(d date) returns table (
  id bigint, url text, title text, firm text, category text, status text, verified boolean,
  source_id bigint, source_name text, source_tier smallint, source_weight numeric,
  sources_n int, impact numeric, reach numeric, freshness numeric, buzz numeric, community_n int, engagement jsonb,
  p_source numeric, p_impact numeric, p_corr numeric, p_buzz numeric, p_reach numeric, p_fresh numeric, score numeric,
  gate_verified boolean, gate_allegation boolean, gate_window boolean, gate_discussion boolean, impact_reason text, notes text)
language sql stable set search_path = funded_tape, public as $$
  with c as (select cfg() as c),
  w as (select ((d::timestamp + time '06:00') at time zone 'America/New_York') as cutoff),
  cand as (
    select i.*, coalesce(i.source_published_at, i.collected_at) as at
      from items i, w
     where i.collected_at >  w.cutoff - interval '21 hours'
       and i.collected_at <= w.cutoff + interval '3 hours'
  ),
  srcset as (
    -- the item's own source, the source of its evidence link, and other non-rejected items
    -- about the same firm + category in the same run
    select a.id, s.id as sid from cand a join sources s on s.id = a.source_id
    union
    select a.id, s.id from cand a join sources s on s.match_key = source_key(a.evidence_url) and s.status <> 'retired'
    union
    select a.id, b.source_id from cand a join cand b
      on b.id <> a.id and b.status <> 'rejected' and b.source_id is not null
     and lower(b.firm) = lower(a.firm) and b.category = a.category
  ),
  agg as (
    select x.id, count(distinct x.sid)::int as n, max(s.weight) as wmax,
           count(distinct x.sid) filter (where s.channel_tier >= 5)::int as comm_n
      from srcset x join sources s on s.id = x.sid group by x.id
  )
  select a.id, a.url, a.title, a.firm, a.category, a.status, a.verified,
         a.source_id, s.name, s.channel_tier, coalesce(s.weight, 0),
         coalesce(g.n, 0), imp.v, rch.v, fr.v, bz.v, coalesce(g.comm_n, 0), a.engagement,
         round((c.c->'item'->'weights'->>'source')::numeric * coalesce(g.wmax, s.weight, 0), 1),
         round((c.c->'item'->'weights'->>'impact')::numeric * imp.v, 1),
         round((c.c->'item'->'weights'->>'corroboration')::numeric * least(1, greatest(coalesce(g.n, 1) - 1, 0) / 2.0), 1),
         round(coalesce((c.c->'item'->'weights'->>'buzz')::numeric, 0) * bz.v, 1),
         round((c.c->'item'->'weights'->>'reach')::numeric * rch.v, 1),
         round((c.c->'item'->'weights'->>'freshness')::numeric * fr.v, 1),
         round((c.c->'item'->'weights'->>'source')::numeric * coalesce(g.wmax, s.weight, 0)
             + (c.c->'item'->'weights'->>'impact')::numeric * imp.v
             + (c.c->'item'->'weights'->>'corroboration')::numeric * least(1, greatest(coalesce(g.n, 1) - 1, 0) / 2.0)
             + coalesce((c.c->'item'->'weights'->>'buzz')::numeric, 0) * bz.v
             + (c.c->'item'->'weights'->>'reach')::numeric * rch.v
             + (c.c->'item'->'weights'->>'freshness')::numeric * fr.v, 1),
         (a.status <> 'rejected' and coalesce(a.verified, a.status = 'picked')),
         (coalesce(a.category, '') <> 'allegation' or a.evidence in ('official', 'firm_x_post')),
         -- a date-only timestamp (midnight UTC, e.g. "updated Dec 8" on a rules page) counts for that whole day
         ((a.at > w.cutoff - interval '24 hours'
           or (a.at = date_trunc('day', a.at) and a.at + interval '1 day' > w.cutoff - interval '24 hours'))
          and a.at <= w.cutoff + interval '3 hours'),
         -- "discussion" (community talk) only ranks when it is actually hot
         (coalesce(a.category, '') <> 'discussion' or bz.v >= coalesce((c.c->'buzz'->>'discussion_min')::numeric, 1)),
         a.impact_reason, a.notes
    from cand a cross join c cross join w
    left join sources s on s.id = a.source_id
    left join agg g on g.id = a.id
    -- Buzz (v1.2): how hot the post is. Interactions = likes + 2 x reposts + 3 x replies/comments + upvotes,
    -- on a log scale against the config's "hot" level for that channel; or, if higher, how many community
    -- and creator sources (T5/T6) talk about the same firm + category in this run.
    cross join lateral (select
        coalesce((a.engagement->>'likes')::numeric, 0) + 2 * coalesce((a.engagement->>'reposts')::numeric, 0)
        + 3 * (coalesce((a.engagement->>'replies')::numeric, 0) + coalesce((a.engagement->>'comments')::numeric, 0))
        + coalesce((a.engagement->>'upvotes')::numeric, 0) as n) eng
    cross join lateral (select greatest(0, least(1, greatest(
        case when eng.n > 0 then ln(1 + eng.n) / ln(1 + coalesce(
             (c.c->'buzz'->'hot'->>case when s.kind in ('x', 'youtube', 'community') then s.kind else 'other' end)::numeric,
             (c.c->'buzz'->'hot'->>'other')::numeric, 500)) else 0 end,
        coalesce(g.comm_n, 0) / coalesce((c.c->'buzz'->>'discussion_full')::numeric, 4)))) as v) bz
    cross join lateral (select greatest(0, least(1,
        coalesce((c.c->'item'->'impact'->>coalesce(a.category, 'unknown'))::numeric, (c.c->'item'->'impact'->>'unknown')::numeric)
        + greatest(-(c.c->'item'->>'impact_adj_max')::numeric, least((c.c->'item'->>'impact_adj_max')::numeric, coalesce(a.impact_adj, 0))))) as v) imp
    cross join lateral (select case
        when a.firm is null then (c.c->'item'->'reach'->>'unknown')::numeric
        when exists (select 1 from jsonb_array_elements_text(c.c->'top_firms') f
                      where lower(a.firm) like lower(f) || '%' or lower(f) like lower(a.firm) || '%')
          then (c.c->'item'->'reach'->>'top_firm')::numeric
        else (c.c->'item'->'reach'->>'other_firm')::numeric end as v) rch
    cross join lateral (select greatest((c.c->'item'->>'freshness_floor')::numeric,
        least(1, 1 - (1 - (c.c->'item'->>'freshness_floor')::numeric)
                   * greatest(0, extract(epoch from (w.cutoff - a.at)) / 86400.0))) as v) fr;
$$;

create or replace function public.ft_daily_ranking(d date) returns jsonb
language plpgsql stable security definer set search_path = funded_tape, public as $$
declare c jsonb := cfg(); out jsonb;
begin
  with s as (select * from item_scores(d)),
  g as (
    select s.*, (gate_verified and gate_allegation and gate_window and gate_discussion) as passed,
           row_number() over (partition by lower(coalesce(firm, url)), (gate_verified and gate_allegation and gate_window and gate_discussion)
                              order by score desc, id) as firm_rank
      from s
  ),
  -- at most buzz.max_discussion community-talk stories per edition
  g2 as (
    select g.*, (category = 'discussion' and passed and firm_rank = 1
                 and row_number() over (partition by (category = 'discussion' and passed and firm_rank = 1) order by score desc, id)
                     > coalesce((c->'buzz'->>'max_discussion')::int, 0)) as over_cap
      from g
  ),
  r as (
    select g2.*, case when passed and firm_rank = 1 and not over_cap and score >= (c->'item'->>'min_score')::numeric
                     then row_number() over (partition by (passed and firm_rank = 1 and not over_cap and score >= (c->'item'->>'min_score')::numeric)
                                             order by score desc, id) end as rnk
      from g2
  )
  select jsonb_build_object(
    'date', d,
    'scoring_version', c->>'version',
    'cutoff', ((d::timestamp + time '06:00') at time zone 'America/New_York'),
    'top_n', (c->'item'->>'daily_top')::int,
    'min_score', (c->'item'->>'min_score')::numeric,
    'computed_at', now(),
    'items', coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'url', url, 'title', title, 'firm', firm, 'category', category, 'status', status,
        'source', jsonb_build_object('id', source_id, 'name', source_name, 'tier', source_tier, 'weight', source_weight),
        'confirmations', sources_n,
        'score', score,
        'parts', jsonb_build_object('source', p_source, 'impact', p_impact, 'corroboration', p_corr, 'buzz', p_buzz, 'reach', p_reach, 'freshness', p_fresh),
        'buzz', jsonb_build_object('value', buzz, 'community_sources', community_n, 'engagement', engagement),
        'gates', jsonb_build_object('checked', gate_verified, 'allegation', gate_allegation, 'window', gate_window,
                                    'discussion', gate_discussion and not over_cap,
                                    'one_per_firm', firm_rank = 1 or not passed),
        'passed', passed and firm_rank = 1 and not over_cap,
        'rank', rnk,
        'top', coalesce(rnk <= (c->'item'->>'daily_top')::int, false),
        'impact_reason', impact_reason)
      order by rnk nulls last, passed desc, score desc), '[]'::jsonb))
    into out from r;
  return out;
end $$;

create or replace function public.ft_upsert_items(rows jsonb) returns int
language plpgsql security definer set search_path = funded_tape, public as $$
declare n int; c jsonb := cfg();
begin
  insert into items (url, title, summary, source_name, source_url, firm, collected_by, collected_at, status, picked_at,
                     category, source_published_at, evidence, evidence_url, notes,
                     source_id, verified, impact_adj, impact_reason, expires_at, scoring_version, engagement)
  select r->>'url', r->>'title', r->>'summary', r->>'source_name',
         (select s.url from sources s where s.url = r->>'source_url'),
         r->>'firm', r->>'collected_by',
         coalesce((r->>'collected_at')::timestamptz, now()),
         coalesce(r->>'status','new'),
         case when r->>'status' = 'picked' then coalesce((r->>'picked_at')::timestamptz, now()) end,
         r->>'category', (r->>'source_published_at')::timestamptz, r->>'evidence', r->>'evidence_url', r->>'notes',
         resolve_source(r->>'url', (r->>'source_id')::bigint, r->>'source_url', r->>'source_name',
                        r->>'evidence', r->>'evidence_url', r->>'collected_by'),
         coalesce((r->>'verified')::boolean, case when r->>'status' = 'picked' then true end),
         case when r->>'impact_adj' is not null then   -- LEAST/GREATEST skip NULLs, so guard explicitly
           greatest(-(c->'item'->>'impact_adj_max')::numeric, least((c->'item'->>'impact_adj_max')::numeric, (r->>'impact_adj')::numeric)) end,
         r->>'impact_reason', (r->>'expires_at')::timestamptz, coalesce(r->>'scoring_version', c->>'version'),
         case when jsonb_typeof(r->'engagement') = 'object' then r->'engagement' end
    from jsonb_array_elements(rows) r
  on conflict (url) do update set
    title               = excluded.title,
    summary             = coalesce(excluded.summary, items.summary),
    source_name         = excluded.source_name,
    source_url          = coalesce(excluded.source_url, items.source_url),
    firm                = coalesce(excluded.firm, items.firm),
    collected_by        = coalesce(excluded.collected_by, items.collected_by),
    status              = excluded.status,
    picked_at           = case when excluded.status = 'picked' then coalesce(items.picked_at, excluded.picked_at) end,
    category            = coalesce(excluded.category, items.category),
    source_published_at = coalesce(excluded.source_published_at, items.source_published_at),
    evidence            = coalesce(excluded.evidence, items.evidence),
    evidence_url        = coalesce(excluded.evidence_url, items.evidence_url),
    notes               = coalesce(excluded.notes, items.notes),
    source_id           = coalesce(excluded.source_id, items.source_id),
    verified            = coalesce(excluded.verified, items.verified),
    impact_adj          = coalesce(excluded.impact_adj, items.impact_adj),
    impact_reason       = coalesce(excluded.impact_reason, items.impact_reason),
    expires_at          = coalesce(excluded.expires_at, items.expires_at),
    scoring_version     = excluded.scoring_version,
    engagement          = coalesce(excluded.engagement, items.engagement);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function funded_tape.item_scores(date) from public, anon, authenticated;
notify pgrst, 'reload schema';
