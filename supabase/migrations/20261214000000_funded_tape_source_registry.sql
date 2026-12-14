-- Funded Tape site, step 5 (Dec 14, 2026): public source registry, reader votes and
-- submissions, source weights, and the scored daily Top 3 / weekly Top 5.
--
-- The registry (funded_tape.sources) is the source of truth for where FT-grok looks.
-- Weights are recomputed nightly from: channel tier, how often a source's items hold
-- up when checked (trust), reader votes (capped), and affiliate ties. Item scores and
-- rankings are computed here in SQL, so the site, the bots and the auto-review all
-- read the same numbers. Rules for the bots: plan/SCORING.md.
--
-- Apply: supabase db query --linked -f supabase/migrations/20261214000000_funded_tape_source_registry.sql
--        (run from ~/@Pomo651/blackout-clock). Safe to re-run.

-- ---------- scoring config (versioned; bots read it every run) ----------

create table if not exists funded_tape.scoring_config (
  version         text primary key,
  params          jsonb not null,
  effective_from  timestamptz not null default now(),
  notes           text
);
alter table funded_tape.scoring_config enable row level security;

insert into funded_tape.scoring_config (version, params, notes) values ('v1.0', $json$
{
  "tiers": {
    "1": {"label": "Official page",     "base": 1.00, "cap": 1.00},
    "2": {"label": "Firm account",      "base": 0.90, "cap": 0.95},
    "3": {"label": "Press",             "base": 0.60, "cap": 0.85},
    "4": {"label": "Review site",       "base": 0.45, "cap": 0.58},
    "5": {"label": "Community",         "base": 0.40, "cap": 0.55},
    "6": {"label": "Creator",           "base": 0.35, "cap": 0.45}
  },
  "pending_weight": 0.30,
  "min_weight": 0.05,
  "votes": {"window_days": 90, "min_voters": 10, "per_doubling": 0.03, "max_bonus": 0.15},
  "trust": {"window_days": 90, "floor": 0.8, "span": 0.4},
  "affiliate_penalty": 0.10,
  "item": {
    "weights": {"source": 40, "impact": 25, "corroboration": 15, "reach": 10, "freshness": 10},
    "impact": {"rule_change": 1.0, "payout": 1.0, "pricing": 0.8, "launch": 0.7, "allegation": 0.7, "promo": 0.4, "unknown": 0.5},
    "impact_adj_max": 0.2,
    "reach": {"top_firm": 1.0, "other_firm": 0.6, "unknown": 0.4},
    "freshness_floor": 0.5,
    "min_score": 40,
    "daily_top": 3
  },
  "weekly": {"top": 5, "follow_up_points": 8, "follow_up_max_days": 3, "still_live_points": 5, "max_promos": 1, "min_categories": 2},
  "top_firms": ["Topstep","FTMO","Apex Trader Funding","FundedNext","The5ers","Tradeify","Alpha Capital","Lucid Trading",
                "Take Profit Trader","MyFundedFutures","FundingPips","E8 Markets","Blue Guardian","Earn2Trade",
                "Funded Trading Plus","Goat Funded Trader","BrightFunded","FXIFY","Bulenox","Maven Trading"],
  "enforce_ranking": false
}
$json$::jsonb, 'First public scoring. Ranking check (#7) is warn-only until FT-grok confirms it reads the registry.')
on conflict (version) do nothing;

create or replace function funded_tape.cfg() returns jsonb
language sql stable set search_path = funded_tape, public as $$
  select params || jsonb_build_object('version', version)
    from scoring_config where effective_from <= now() order by effective_from desc limit 1;
$$;

-- ---------- sources: registry fields ----------

-- One stable key per channel, so an item URL can be matched to its source:
-- x:<handle>, reddit:<sub>, yt:<@handle|name>, tg:<channel>, web:<host>.
create or replace function funded_tape.source_key(u text) returns text
language plpgsql immutable as $$
declare host text; p text[];
begin
  if u is null then return null; end if;
  host := lower(regexp_replace(substring(u from '^[a-zA-Z]+://([^/?#]+)'), '^(www\.|m\.|mobile\.)', ''));
  p := array_remove(string_to_array(lower(coalesce(substring(u from '^[a-zA-Z]+://[^/?#]+(/[^?#]*)'), '')), '/'), '');
  if host is null then return null; end if;
  if host in ('x.com','twitter.com') and cardinality(p) >= 1 then return 'x:' || p[1]; end if;
  if host = 'reddit.com' and cardinality(p) >= 2 and p[1] = 'r' then return 'reddit:' || p[2]; end if;
  if host = 'youtube.com' and cardinality(p) >= 1 then return 'yt:' || p[1]; end if;
  if host = 't.me' and cardinality(p) >= 1 then return 'tg:' || p[1]; end if;
  return 'web:' || host;
end $$;

create or replace function funded_tape.slugify(t text) returns text
language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]+', '-', 'g'));
$$;

alter table funded_tape.sources
  add column if not exists channel_tier      smallint check (channel_tier between 1 and 6),
  add column if not exists status            text not null default 'active' check (status in ('active','pending','retired')),
  add column if not exists firm              text,
  add column if not exists affiliate         boolean not null default false,
  add column if not exists description       text,
  add column if not exists added_by          text,
  add column if not exists slug              text,
  add column if not exists match_key         text,
  add column if not exists weight            numeric(4,3),
  add column if not exists weight_breakdown  jsonb,
  add column if not exists weight_updated_at timestamptz;

-- active stays the "counted on the home page" flag; it follows status.
create or replace function funded_tape.sources_bi() returns trigger
language plpgsql as $$
begin
  new.match_key := funded_tape.source_key(new.url);
  new.channel_tier := coalesce(new.channel_tier,
    case new.kind when 'official' then 1 when 'press' then 3 when 'review' then 4
                  when 'youtube' then 6 else 5 end);
  if tg_op = 'INSERT' and new.slug is null then
    new.slug := nullif(funded_tape.slugify(new.name), '');
    if new.slug is null or exists (select 1 from funded_tape.sources s where s.slug = new.slug) then
      new.slug := coalesce(new.slug || '-', 'source-') || new.id;
    end if;
  end if;
  new.active := (new.status = 'active');
  -- a new pending source counts at the fixed pending weight right away (not only after the nightly run)
  if new.status = 'pending' and new.weight is null then
    new.weight := (select (params->>'pending_weight')::numeric from funded_tape.scoring_config
                    where effective_from <= now() order by effective_from desc limit 1);
  end if;
  return new;
end $$;
drop trigger if exists sources_bi on funded_tape.sources;
create trigger sources_bi before insert or update on funded_tape.sources
  for each row execute function funded_tape.sources_bi();

-- ---------- items: link to the registry + pick fields ----------

alter table funded_tape.items
  add column if not exists source_id      bigint references funded_tape.sources(id) on delete set null,
  add column if not exists verified       boolean,
  add column if not exists impact_adj     numeric(3,2),
  add column if not exists impact_reason  text,
  add column if not exists expires_at     timestamptz,
  add column if not exists scoring_version text;
create index if not exists items_source_id_idx on funded_tape.items (source_id);

alter table funded_tape.editions
  add column if not exists ranking         jsonb,          -- snapshot of ft_daily_ranking at publish time
  add column if not exists override_reason text;           -- FT-editor's reason when picks differ from the ranking

alter table funded_tape.publish_log
  add column if not exists warnings jsonb not null default '[]'::jsonb;

-- ---------- reader votes and submissions ----------

-- voter_hash / ip_hash are salted SHA-256 made by the site; no raw IP or cookie is stored.
create table if not exists funded_tape.source_votes (
  source_id   bigint not null references funded_tape.sources(id) on delete cascade,
  voter_hash  text not null,
  ip_hash     text not null,
  created_at  timestamptz not null default now(),
  primary key (source_id, voter_hash)
);
create index if not exists source_votes_ip_idx on funded_tape.source_votes (ip_hash, created_at desc);
alter table funded_tape.source_votes enable row level security;

create table if not exists funded_tape.source_submissions (
  id              bigint generated always as identity primary key,
  url             text not null,
  match_key       text,
  kind_hint       text,
  firm            text,
  why             text,
  affiliated      boolean not null default false,
  submitter_hash  text,
  status          text not null default 'pending' check (status in ('pending','accepted','rejected','duplicate')),
  decision_reason text,
  decided_by      text,
  decided_at      timestamptz,
  source_id       bigint references funded_tape.sources(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists source_submissions_status_idx on funded_tape.source_submissions (status, created_at desc);
alter table funded_tape.source_submissions enable row level security;

-- ---------- tiers for the 71 seeded sources (FT-PM can change any of them) ----------

update funded_tape.sources set channel_tier = 1 where kind = 'official' and channel_tier is distinct from 1;
update funded_tape.sources set channel_tier = 3 where kind = 'press';
update funded_tape.sources set channel_tier = 4 where kind = 'review';
update funded_tape.sources set channel_tier = 5 where kind = 'community';
update funded_tape.sources set channel_tier = 6 where kind = 'youtube';
update funded_tape.sources set channel_tier = 2 where url in (
  'https://x.com/FTMO_com','https://x.com/Topstep','https://x.com/AskTopstep','https://x.com/TopstepTV',
  'https://x.com/ApexTradeFund','https://x.com/FundedNext','https://x.com/fundingpips','https://x.com/the5erstrading',
  'https://x.com/GoatFunded','https://x.com/Tradeify','https://x.com/MyFundedFutures','https://x.com/AlphaCapitalUK',
  'https://x.com/BlueGuardiancom','https://x.com/E8Markets','https://x.com/earn2trade','https://x.com/FFNFunding',
  'https://t.me/FundedNextOfficialCommunity','https://t.me/FXIFYCOM','https://t.me/blueguardiancapital');
update funded_tape.sources set channel_tier = 3 where url = 'https://x.com/payoutjunction';
update funded_tape.sources set channel_tier = 4 where url in ('https://x.com/PropFirmMatch','https://x.com/TrustedPropHub');
update funded_tape.sources set channel_tier = 5 where url in ('https://x.com/PropFirm_Bridge','https://x.com/DamnPropFirms',
  'https://x.com/DodgysDD','https://x.com/TheH0n3stTrader');
-- a CEO's personal account is not an official statement (editorial rules)
update funded_tape.sources set channel_tier = 6 where url in ('https://x.com/EthanFFNCEO','https://x.com/arjoio',
  'https://x.com/traderkane','https://x.com/tradernickfx','https://x.com/TradesByMatt','https://x.com/NickDoesFutures',
  'https://x.com/LSPTrades');
update funded_tape.sources set affiliate = true where url in ('https://propfirmmatch.com/','https://x.com/PropFirmMatch');
update funded_tape.sources set added_by = coalesce(added_by, 'seed');
-- fire the trigger once so match_key / slug / active are filled for existing rows
update funded_tape.sources set slug = coalesce(slug, nullif(funded_tape.slugify(name), '')) where slug is null;
update funded_tape.sources set name = name;
-- de-duplicate slugs that collided
update funded_tape.sources s set slug = s.slug || '-' || s.id
 where exists (select 1 from funded_tape.sources o where o.slug = s.slug and o.id < s.id);
create unique index if not exists sources_slug_idx on funded_tape.sources (slug);
create index if not exists sources_match_key_idx on funded_tape.sources (match_key);

-- ---------- resolving an item to its source ----------

-- Returns the source id for an item URL; creates a pending source when the channel is unknown.
create or replace function funded_tape.resolve_source(item_url text, given_id bigint, given_source_url text,
                                                     source_name text, evidence text, evidence_url text,
                                                     collected_by text) returns bigint
language plpgsql set search_path = funded_tape, public as $$
declare sid bigint; k text; t smallint; kd text; nm text;
begin
  if given_id is not null and exists (select 1 from sources where id = given_id) then return given_id; end if;
  if given_source_url is not null then
    select id into sid from sources where url = given_source_url;
    if sid is not null then return sid; end if;
  end if;
  k := source_key(item_url);
  if k is null then return null; end if;
  select id into sid from sources where match_key = k
   order by (status = 'active') desc, channel_tier, id limit 1;
  if sid is not null then return sid; end if;
  -- unknown channel: register it as pending so FT-PM can review it
  if k like 'x:%' then
    kd := 'x'; t := case when evidence = 'firm_x_post' and source_key(evidence_url) = k then 2 else 5 end;
    nm := '@' || substring(item_url from '(?i)(?:x|twitter)\.com/([^/?#]+)');
  elsif k like 'reddit:%' then kd := 'community'; t := 5; nm := 'r/' || substring(k from 8);
  elsif k like 'yt:%' then kd := 'youtube'; t := 6; nm := substring(k from 4);
  elsif k like 'tg:%' then kd := 'community'; t := 5; nm := 'Telegram ' || substring(k from 4);
  else
    t := case when evidence = 'official' and source_key(evidence_url) = k then 1 else 3 end;
    kd := case when t = 1 then 'official' else 'press' end;
    nm := substring(k from 5);
  end if;
  insert into sources (name, kind, url, channel_tier, status, added_by)
  values (coalesce(nm, source_name, k), kd,
          case when k like 'web:%' then 'https://' || substring(k from 5) || '/'
               when k like 'x:%' then 'https://x.com/' || substring(nm from 2)
               else item_url end,
          t, 'pending', coalesce(collected_by, 'bot'))
  on conflict (url) do update set url = excluded.url
  returning id into sid;
  return sid;
end $$;

-- ---------- weights ----------

create or replace function public.ft_recompute_source_weights(only_id bigint default null) returns int
language plpgsql security definer set search_path = funded_tape, public as $$
declare c jsonb := cfg(); n int;
begin
  with stats as (
    select s.id, s.status, s.channel_tier, s.affiliate,
           (c->'tiers'->(s.channel_tier::text)->>'base')::numeric as base,
           (c->'tiers'->(s.channel_tier::text)->>'cap')::numeric as cap,
           (select count(*) from items i where i.source_id = s.id and i.verified is not null
               and i.collected_at > now() - ((c->'trust'->>'window_days')::int * interval '1 day')) as reviewed,
           (select count(*) from items i where i.source_id = s.id and i.verified
               and i.collected_at > now() - ((c->'trust'->>'window_days')::int * interval '1 day')) as held_up,
           (select count(distinct v.voter_hash) from source_votes v where v.source_id = s.id
               and v.created_at > now() - ((c->'votes'->>'window_days')::int * interval '1 day')) as voters
      from sources s where only_id is null or s.id = only_id
  ), calc as (
    select *,
           round((c->'trust'->>'floor')::numeric + (c->'trust'->>'span')::numeric * (held_up + 1)::numeric / (reviewed + 2), 3) as trust,
           case when voters >= (c->'votes'->>'min_voters')::int
                then round(least((c->'votes'->>'max_bonus')::numeric,
                                 (c->'votes'->>'per_doubling')::numeric * log(2, 1 + voters)), 3)
                else 0 end as vote_bonus,
           case when affiliate then (c->>'affiliate_penalty')::numeric else 0 end as penalty
      from stats
  )
  update sources s set
    weight = case when calc.status = 'pending' then (c->>'pending_weight')::numeric
                  else greatest((c->>'min_weight')::numeric,
                                least(calc.cap, calc.base * calc.trust * (1 + calc.vote_bonus) - calc.penalty)) end,
    weight_breakdown = jsonb_build_object(
      'tier', calc.channel_tier, 'tier_label', c->'tiers'->(calc.channel_tier::text)->>'label',
      'base', calc.base, 'cap', calc.cap, 'trust', calc.trust, 'held_up', calc.held_up, 'reviewed', calc.reviewed,
      'voters', calc.voters, 'vote_bonus', calc.vote_bonus, 'affiliate_penalty', calc.penalty,
      'pending', calc.status = 'pending',
      'uncapped', round(calc.base * calc.trust * (1 + calc.vote_bonus) - calc.penalty, 3),
      'version', c->>'version'),
    weight_updated_at = now()
  from calc where s.id = calc.id;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- scoring ----------

-- Every candidate item for one edition date, with its score parts and gates.
-- Candidates: collected for that morning's run (9 AM ET the day before to 9 AM ET that day).
create or replace function funded_tape.item_scores(d date) returns table (
  id bigint, url text, title text, firm text, category text, status text, verified boolean,
  source_id bigint, source_name text, source_tier smallint, source_weight numeric,
  sources_n int, impact numeric, reach numeric, freshness numeric,
  p_source numeric, p_impact numeric, p_corr numeric, p_reach numeric, p_fresh numeric, score numeric,
  gate_verified boolean, gate_allegation boolean, gate_window boolean, impact_reason text, notes text)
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
    select x.id, count(distinct x.sid)::int as n, max(s.weight) as wmax
      from srcset x join sources s on s.id = x.sid group by x.id
  )
  select a.id, a.url, a.title, a.firm, a.category, a.status, a.verified,
         a.source_id, s.name, s.channel_tier, coalesce(s.weight, 0),
         coalesce(g.n, 0), imp.v, rch.v, fr.v,
         round((c.c->'item'->'weights'->>'source')::numeric * coalesce(g.wmax, s.weight, 0), 1),
         round((c.c->'item'->'weights'->>'impact')::numeric * imp.v, 1),
         round((c.c->'item'->'weights'->>'corroboration')::numeric * least(1, greatest(coalesce(g.n, 1) - 1, 0) / 2.0), 1),
         round((c.c->'item'->'weights'->>'reach')::numeric * rch.v, 1),
         round((c.c->'item'->'weights'->>'freshness')::numeric * fr.v, 1),
         round((c.c->'item'->'weights'->>'source')::numeric * coalesce(g.wmax, s.weight, 0)
             + (c.c->'item'->'weights'->>'impact')::numeric * imp.v
             + (c.c->'item'->'weights'->>'corroboration')::numeric * least(1, greatest(coalesce(g.n, 1) - 1, 0) / 2.0)
             + (c.c->'item'->'weights'->>'reach')::numeric * rch.v
             + (c.c->'item'->'weights'->>'freshness')::numeric * fr.v, 1),
         (a.status <> 'rejected' and coalesce(a.verified, a.status = 'picked')),
         (coalesce(a.category, '') <> 'allegation' or a.evidence in ('official', 'firm_x_post')),
         -- a date-only timestamp (midnight UTC, e.g. "updated Dec 8" on a rules page) counts for that whole day
         ((a.at > w.cutoff - interval '24 hours'
           or (a.at = date_trunc('day', a.at) and a.at + interval '1 day' > w.cutoff - interval '24 hours'))
          and a.at <= w.cutoff + interval '3 hours'),
         a.impact_reason, a.notes
    from cand a cross join c cross join w
    left join sources s on s.id = a.source_id
    left join agg g on g.id = a.id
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

-- Daily ranking: gates first, then score, one item per firm, top N above the floor.
create or replace function public.ft_daily_ranking(d date) returns jsonb
language plpgsql stable security definer set search_path = funded_tape, public as $$
declare c jsonb := cfg(); out jsonb;
begin
  with s as (select * from item_scores(d)),
  g as (
    select s.*, (gate_verified and gate_allegation and gate_window) as passed,
           row_number() over (partition by lower(coalesce(firm, url)), (gate_verified and gate_allegation and gate_window)
                              order by score desc, id) as firm_rank
      from s
  ),
  r as (
    select g.*, case when passed and firm_rank = 1 and score >= (c->'item'->>'min_score')::numeric
                     then row_number() over (partition by (passed and firm_rank = 1 and score >= (c->'item'->>'min_score')::numeric)
                                             order by score desc, id) end as rnk
      from g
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
        'parts', jsonb_build_object('source', p_source, 'impact', p_impact, 'corroboration', p_corr, 'reach', p_reach, 'freshness', p_fresh),
        'gates', jsonb_build_object('checked', gate_verified, 'allegation', gate_allegation, 'window', gate_window,
                                    'one_per_firm', firm_rank = 1 or not passed),
        'passed', passed and firm_rank = 1,
        'rank', rnk,
        'top', coalesce(rnk <= (c->'item'->>'daily_top')::int, false),
        'impact_reason', impact_reason)
      order by rnk nulls last, passed desc, score desc), '[]'::jsonb))
    into out from r;
  return out;
end $$;

-- Weekly Top 5 from that week's daily picks (week = the 7 days ending on week_end).
-- A follow-up = a later, non-rejected item about the same firm and the same category.
create or replace function public.ft_weekly_ranking(week_end date) returns jsonb
language plpgsql stable security definer set search_path = funded_tape, public as $$
declare
  c jsonb := cfg();
  top_n int := (c->'weekly'->>'top')::int;
  rec record; chosen jsonb := '[]'::jsonb; firms text[] := '{}'; cats text[] := '{}'; promos int := 0;
  pool jsonb := '[]'::jsonb;
begin
  for rec in
    with picks as (
      select i.id, i.url, i.title, i.firm, i.category, i.expires_at,
             (i.picked_at at time zone 'America/New_York')::date as day
        from items i
       where i.status = 'picked'
         and (i.picked_at at time zone 'America/New_York')::date between week_end - 6 and week_end
    ),
    base as (
      select p.*,
             coalesce((select (x->>'score')::numeric from editions e, jsonb_array_elements(e.ranking->'items') x
                        where e.edition_date = p.day and (x->>'id')::bigint = p.id),
                      (select (x->>'score')::numeric from jsonb_array_elements(public.ft_daily_ranking(p.day)->'items') x
                        where (x->>'id')::bigint = p.id), 0) as day_score,
             least((c->'weekly'->>'follow_up_max_days')::int,
                   (select count(distinct (j.collected_at at time zone 'America/New_York')::date) from items j
                     where lower(j.firm) = lower(p.firm) and j.category is not distinct from p.category
                       and j.id <> p.id and j.status <> 'rejected'
                       and (j.collected_at at time zone 'America/New_York')::date between p.day + 1 and week_end)) as follow_ups,
             (p.expires_at is null or p.expires_at > ((week_end + 1)::timestamp at time zone 'America/New_York')) as still_live
        from picks p
    )
    select b.*, b.day_score + (c->'weekly'->>'follow_up_points')::numeric * b.follow_ups
               + case when b.still_live then (c->'weekly'->>'still_live_points')::numeric else 0 end as week_score
      from base b order by week_score desc, id
  loop
    pool := pool || jsonb_build_object('id', rec.id, 'url', rec.url, 'title', rec.title, 'firm', rec.firm,
              'category', rec.category, 'day', rec.day, 'day_score', rec.day_score, 'follow_ups', rec.follow_ups,
              'still_live', rec.still_live, 'week_score', rec.week_score);
    continue when jsonb_array_length(chosen) >= top_n;
    continue when lower(coalesce(rec.firm, rec.url)) = any(firms);
    continue when rec.category = 'promo' and promos >= (c->'weekly'->>'max_promos')::int;
    -- keep the last slot for a second category if we only have one so far
    continue when jsonb_array_length(chosen) = top_n - 1 and cardinality(cats) < (c->'weekly'->>'min_categories')::int
                  and coalesce(rec.category, '?') = any(cats);
    chosen := chosen || jsonb_build_object('rank', jsonb_array_length(chosen) + 1, 'id', rec.id, 'url', rec.url,
              'title', rec.title, 'firm', rec.firm, 'category', rec.category, 'day', rec.day,
              'day_score', rec.day_score, 'follow_ups', rec.follow_ups, 'still_live', rec.still_live,
              'week_score', rec.week_score);
    firms := array_append(firms, lower(coalesce(rec.firm, rec.url)));
    if not coalesce(rec.category, '?') = any(cats) then cats := array_append(cats, coalesce(rec.category, '?')); end if;
    if rec.category = 'promo' then promos := promos + 1; end if;
  end loop;
  return jsonb_build_object('week_start', week_end - 6, 'week_end', week_end, 'scoring_version', c->>'version',
                            'top', chosen, 'candidates', pool);
end $$;

-- ---------- bot writes (extended, backward compatible) ----------

-- rows: [{name, kind, url, active?, status?, channel_tier?, firm?, affiliate?, description?}]
-- A re-send keeps the current status unless status (or active) is sent.
create or replace function public.ft_upsert_sources(rows jsonb) returns int
language plpgsql security definer set search_path = funded_tape, public as $$
declare r jsonb; n int := 0; st text;
begin
  for r in select * from jsonb_array_elements(rows) loop
    st := coalesce(r->>'status', case (r->>'active')::boolean when true then 'active' when false then 'retired' end);
    insert into sources (name, kind, url, status, channel_tier, firm, affiliate, description, added_by)
    values (r->>'name', coalesce(r->>'kind','other'), r->>'url', coalesce(st, 'active'),
            (r->>'channel_tier')::smallint, r->>'firm', coalesce((r->>'affiliate')::boolean, false),
            r->>'description', coalesce(r->>'added_by', 'FT-PM'))
    on conflict (url) do update set
      name         = excluded.name,
      kind         = excluded.kind,
      status       = coalesce(st, sources.status),
      channel_tier = coalesce((r->>'channel_tier')::smallint, sources.channel_tier),
      firm         = coalesce(excluded.firm, sources.firm),
      affiliate    = coalesce((r->>'affiliate')::boolean, sources.affiliate),
      description  = coalesce(excluded.description, sources.description);
    n := n + 1;
  end loop;
  perform public.ft_recompute_source_weights();
  return n;
end $$;

-- rows: [{url, title, source_name, source_id?, source_url?, ..., verified?, impact_adj?, impact_reason?,
--         expires_at?, scoring_version?}]
-- Every item is linked to a registry source: by source_id, by source_url, or by matching its URL.
-- An unknown channel is registered as a pending source. A picked item counts as checked.
create or replace function public.ft_upsert_items(rows jsonb) returns int
language plpgsql security definer set search_path = funded_tape, public as $$
declare n int; c jsonb := cfg();
begin
  insert into items (url, title, summary, source_name, source_url, firm, collected_by, collected_at, status, picked_at,
                     category, source_published_at, evidence, evidence_url, notes,
                     source_id, verified, impact_adj, impact_reason, expires_at, scoring_version)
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
         r->>'impact_reason', (r->>'expires_at')::timestamptz, coalesce(r->>'scoring_version', c->>'version')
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
    scoring_version     = excluded.scoring_version;
  get diagnostics n = row_count;
  return n;
end $$;

-- Bots: same as before, plus override_reason (FT-editor's reason when its picks differ from the ranking).
create or replace function public.ft_upsert_edition(e jsonb) returns jsonb
language plpgsql security definer set search_path = funded_tape, public as $$
declare r editions;
begin
  if exists (select 1 from editions where edition_date = (e->>'edition_date')::date and status = 'published') then
    raise exception 'edition % is already published; ask pomo651 to unpublish it first', e->>'edition_date';
  end if;
  insert into editions (edition_date, subject, preview, intro, outro, sections, status, override_reason, updated_at)
  values ((e->>'edition_date')::date, e->>'subject', e->>'preview', e->>'intro', e->>'outro',
          coalesce(e->'sections','[]'::jsonb), 'draft', nullif(trim(e->>'override_reason'), ''), now())
  on conflict (edition_date) do update set
    subject = excluded.subject, preview = excluded.preview, intro = excluded.intro, outro = excluded.outro,
    sections = excluded.sections, override_reason = excluded.override_reason, updated_at = now()
  returning * into r;
  return jsonb_build_object('edition_date', r.edition_date, 'status', r.status);
end $$;

-- ---------- reader actions (site, BotID-checked; hashes made by the site) ----------

-- Toggle an upvote. Limits: one vote per source per browser, one per source per network
-- in 30 days, 30 votes per network per day.
create or replace function public.ft_vote_source(sid bigint, voter text, ip text, up boolean default true) returns jsonb
language plpgsql security definer set search_path = funded_tape, public as $$
begin
  if not exists (select 1 from sources where id = sid) then raise exception 'unknown source'; end if;
  if not exists (select 1 from sources where id = sid and status = 'active') then
    raise exception 'this source is waiting for review; votes open once it is accepted';
  end if;
  if up then
    if exists (select 1 from source_votes where source_id = sid and voter_hash = voter) then
      null;
    elsif exists (select 1 from source_votes where source_id = sid and ip_hash = ip and created_at > now() - interval '30 days') then
      raise exception 'already voted for this source from this network';
    elsif (select count(*) from source_votes where ip_hash = ip and created_at > now() - interval '1 day') >= 30 then
      raise exception 'vote limit reached, try again tomorrow';
    else
      insert into source_votes (source_id, voter_hash, ip_hash) values (sid, voter, ip);
    end if;
  else
    delete from source_votes where source_id = sid and voter_hash = voter;
  end if;
  return jsonb_build_object('source_id', sid, 'voted', up,
    'votes', (select count(*) from source_votes where source_id = sid
               and created_at > now() - ((cfg()->'votes'->>'window_days')::int * interval '1 day')));
end $$;

-- s: {url, kind_hint?, firm?, why?, affiliated?}. Already-tracked channels are answered at once.
create or replace function public.ft_submit_source(s jsonb, submitter text) returns jsonb
language plpgsql security definer set search_path = funded_tape, public as $$
declare k text; existing sources; r source_submissions;
begin
  if coalesce(s->>'url', '') !~ '^https?://[^ ]+\.[^ ]+' then raise exception 'please send a full link (https://...)'; end if;
  if (select count(*) from source_submissions where submitter_hash = submitter and created_at > now() - interval '1 day') >= 5 then
    raise exception 'limit reached: 5 suggestions a day';
  end if;
  k := source_key(s->>'url');
  select * into existing from sources where match_key = k and status = 'active' order by channel_tier, id limit 1;
  insert into source_submissions (url, match_key, kind_hint, firm, why, affiliated, submitter_hash,
                                  status, decision_reason, decided_by, decided_at, source_id)
  values (s->>'url', k, s->>'kind_hint', left(s->>'firm', 120), left(s->>'why', 1000),
          coalesce((s->>'affiliated')::boolean, false), submitter,
          case when existing.id is not null then 'duplicate' else 'pending' end,
          case when existing.id is not null then 'Already tracked as ' || existing.name end,
          case when existing.id is not null then 'site' end,
          case when existing.id is not null then now() end,
          existing.id)
  returning * into r;
  return jsonb_build_object('id', r.id, 'status', r.status, 'reason', r.decision_reason,
                            'source_slug', existing.slug);
end $$;

-- ---------- FT-PM: review reader submissions ----------

create or replace function public.ft_pending_submissions() returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'url', url, 'match_key', match_key, 'kind_hint', kind_hint,
           'firm', firm, 'why', why, 'affiliated', affiliated, 'created_at', created_at) order by created_at), '[]'::jsonb)
    from source_submissions where status = 'pending';
$$;

-- rows: [{id, decision: accept|reject, reason, name?, kind?, channel_tier?, firm?, affiliate?}]
create or replace function public.ft_decide_submissions(rows jsonb) returns int
language plpgsql security definer set search_path = funded_tape, public as $$
declare r jsonb; sub source_submissions; sid bigint; n int := 0;
begin
  for r in select * from jsonb_array_elements(rows) loop
    select * into sub from source_submissions where id = (r->>'id')::bigint;
    if not found then raise exception 'submission % not found', r->>'id'; end if;
    if coalesce(trim(r->>'reason'), '') = '' then raise exception 'submission %: a public reason is required', sub.id; end if;
    if r->>'decision' = 'accept' then
      insert into sources (name, kind, url, status, channel_tier, firm, affiliate, added_by)
      values (coalesce(r->>'name', sub.url), coalesce(r->>'kind', 'other'), sub.url, 'active',
              (r->>'channel_tier')::smallint, coalesce(r->>'firm', sub.firm),
              coalesce((r->>'affiliate')::boolean, sub.affiliated), 'reader')
      on conflict (url) do update set status = 'active',
        channel_tier = coalesce(excluded.channel_tier, sources.channel_tier)
      returning id into sid;
      update source_submissions set status = 'accepted', source_id = sid, decision_reason = r->>'reason',
             decided_by = 'FT-PM', decided_at = now() where id = sub.id;
      perform public.ft_recompute_source_weights(sid);
    elsif r->>'decision' = 'reject' then
      update source_submissions set status = 'rejected', decision_reason = r->>'reason',
             decided_by = 'FT-PM', decided_at = now() where id = sub.id;
    else
      raise exception 'submission %: decision must be accept or reject', sub.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- reads ----------

-- The registry: every source with its weight and breakdown, plus the scoring config.
-- Same data for the bots (/api/bot/registry) and the public (/sources.json).
create or replace function public.ft_registry() returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select jsonb_build_object(
    'scoring_version', cfg()->>'version',
    'scoring', cfg() - 'version',
    'generated_at', now(),
    'sources', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'slug', s.slug, 'name', s.name, 'url', s.url, 'kind', s.kind, 'channel_tier', s.channel_tier,
        'tier_label', cfg()->'tiers'->(s.channel_tier::text)->>'label', 'status', s.status, 'firm', s.firm,
        'affiliate', s.affiliate, 'weight', s.weight, 'weight_breakdown', s.weight_breakdown,
        'match_key', s.match_key, 'added_by', s.added_by)
        order by s.weight desc nulls last, s.name) from sources s where s.status <> 'retired'), '[]'::jsonb));
$$;

-- Public list for /sources: registry fields plus 30-day activity and vote counts.
create or replace function public.ft_public_sources() returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select jsonb_build_object(
    'scoring_version', cfg()->>'version',
    'tiers', cfg()->'tiers',
    'votes', cfg()->'votes',
    'pending_weight', (cfg()->>'pending_weight')::numeric,
    'totals', jsonb_build_object(
      'active', (select count(*) from sources where status = 'active'),
      'pending', (select count(*) from sources where status = 'pending'),
      'by_readers', (select count(*) from source_submissions where status = 'accepted'),
      'votes', (select count(*) from source_votes),
      'submissions', (select count(*) from source_submissions)),
    'sources', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'slug', s.slug, 'name', s.name, 'url', s.url, 'channel_tier', s.channel_tier, 'status', s.status,
        'affiliate', s.affiliate, 'weight', s.weight, 'breakdown', s.weight_breakdown, 'added_by', s.added_by,
        'items_30d', (select count(*) from items i where i.source_id = s.id and i.collected_at > now() - interval '30 days'),
        'picked_30d', (select count(*) from items i where i.source_id = s.id and i.status = 'picked' and i.collected_at > now() - interval '30 days'),
        'votes', (select count(*) from source_votes v where v.source_id = s.id
                   and v.created_at > now() - ((cfg()->'votes'->>'window_days')::int * interval '1 day')))
        order by s.status, s.weight desc nulls last, s.name) from sources s where s.status <> 'retired'), '[]'::jsonb));
$$;

create or replace function public.ft_public_source(slug_in text) returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select jsonb_build_object(
    'id', s.id, 'slug', s.slug, 'name', s.name, 'url', s.url, 'kind', s.kind, 'channel_tier', s.channel_tier,
    'tier_label', cfg()->'tiers'->(s.channel_tier::text)->>'label', 'status', s.status, 'firm', s.firm,
    'affiliate', s.affiliate, 'description', s.description, 'added_by', s.added_by, 'created_at', s.created_at,
    'weight', s.weight, 'breakdown', s.weight_breakdown, 'weight_updated_at', s.weight_updated_at,
    'votes', (select count(*) from source_votes v where v.source_id = s.id
               and v.created_at > now() - ((cfg()->'votes'->>'window_days')::int * interval '1 day')),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'url', i.url, 'title', i.title,
                 'category', i.category, 'status', i.status, 'verified', i.verified, 'collected_at', i.collected_at,
                 'firm', i.firm) order by i.collected_at desc)
               from (select * from items i where i.source_id = s.id and i.collected_at > now() - interval '30 days'
                      order by i.collected_at desc limit 50) i), '[]'::jsonb))
    from sources s where s.slug = slug_in and s.status <> 'retired';
$$;

create or replace function public.ft_submissions_log(lim int default 100) returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'url', x.url, 'status', x.status, 'reason', x.decision_reason,
           'decided_by', x.decided_by, 'decided_at', x.decided_at, 'created_at', x.created_at,
           'source_slug', (select slug from sources where id = x.source_id)) order by x.created_at desc), '[]'::jsonb)
    from (select * from source_submissions order by created_at desc limit lim) x;
$$;

-- ---------- auto-review: check 7 (picks match the ranking) ----------

-- Warnings never block publishing. Check 7 is a warning until scoring_config.enforce_ranking is true.
create or replace function public.ft_ranking_issues(d date) returns jsonb
language plpgsql stable security definer set search_path = funded_tape, public as $$
declare e editions; rk jsonb; s jsonb; i int := 0; ids bigint[]; bad text[] := '{}'; top_ids bigint[];
begin
  select * into e from editions where edition_date = d;
  if not found then return '[]'::jsonb; end if;
  if coalesce(trim(e.override_reason), '') <> '' then return '[]'::jsonb; end if;
  rk := public.ft_daily_ranking(d);
  select coalesce(array_agg((x->>'id')::bigint), '{}') into top_ids
    from jsonb_array_elements(rk->'items') x where (x->>'top')::boolean;
  for s in select * from jsonb_array_elements(e.sections) loop
    i := i + 1;
    select coalesce(array_agg(it.id), '{}') into ids from items it
     where it.status = 'picked' and it.url in (select jsonb_array_elements_text(coalesce(s->'sources', '[]'::jsonb)));
    if cardinality(ids) > 0 and not (ids && top_ids) then
      bad := array_append(bad, format('Section %s: its picked item is not in today''s Top %s by score (send override_reason to explain).',
                                      i, rk->>'top_n'));
    end if;
  end loop;
  return to_jsonb(bad);
end $$;

create or replace function public.ft_auto_publish(d date) returns jsonb
language plpgsql security definer set search_path = funded_tape, public as $$
declare
  e editions;
  reasons jsonb;
  warnings jsonb := '[]'::jsonb;
  result text;
begin
  select * into e from editions where edition_date = d;
  if found and e.status = 'published' then
    result := 'skipped';
    reasons := '["Already published."]'::jsonb;
  else
    reasons := public.ft_review_edition(d);
    if (cfg()->>'enforce_ranking')::boolean then
      reasons := reasons || public.ft_ranking_issues(d);
    else
      warnings := public.ft_ranking_issues(d);
    end if;
    if jsonb_array_length(reasons) = 0 then
      update editions set status = 'published', published_at = now(), updated_at = now(),
             ranking = public.ft_daily_ranking(d) where edition_date = d;
      result := 'published';
    else
      result := 'held';
    end if;
  end if;
  insert into publish_log (edition_date, result, reasons, warnings) values (d, result, reasons, warnings);
  return jsonb_build_object('result', result, 'reasons', reasons, 'warnings', warnings, 'subject', e.subject, 'edition_date', d);
end $$;

-- owner publish also snapshots the ranking
create or replace function public.ft_owner_action(d date, action text, video_url text default null) returns jsonb
language plpgsql security definer set search_path = funded_tape, public as $$
begin
  if action = 'publish' then
    update editions set status = 'published', published_at = coalesce(published_at, now()), updated_at = now(),
           ranking = public.ft_daily_ranking(d)
     where edition_date = d;
  elsif action = 'unpublish' then
    update editions set status = 'draft', published_at = null, updated_at = now() where edition_date = d;
  elsif action = 'approve_video' then
    update videos set status = 'approved', approved_at = now(), updated_at = now() where edition_date = d;
  elsif action = 'unapprove_video' then
    update videos set status = 'draft', approved_at = null, updated_at = now() where edition_date = d;
  elsif action = 'mark_uploaded' then
    update videos set status = 'uploaded', approved_at = coalesce(approved_at, now()),
                      video_url = coalesce(ft_owner_action.video_url, videos.video_url), updated_at = now()
     where edition_date = d;
  else
    raise exception 'unknown action %', action;
  end if;
  if not found then raise exception 'nothing to % for %', action, d; end if;
  return public.ft_edition(d, true);
end $$;

-- edition page: the ranking snapshot (published) or the live ranking (drafts), plus warnings in the review
create or replace function public.ft_edition(d date, include_drafts boolean default false) returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select (to_jsonb(e) - 'id' - 'ranking') || jsonb_build_object(
           'video', (select to_jsonb(v) - 'id' - 'edition_date' from videos v
                      where v.edition_date = e.edition_date and (v.status <> 'draft' or include_drafts)),
           'ranking', coalesce(e.ranking, case when include_drafts then public.ft_daily_ranking(e.edition_date) end),
           'review', case when include_drafts then
                      (select jsonb_build_object('result', l.result, 'reasons', l.reasons, 'warnings', l.warnings, 'ran_at', l.ran_at)
                         from publish_log l where l.edition_date = e.edition_date order by l.ran_at desc limit 1) end)
    from editions e
   where edition_date = d and (status = 'published' or include_drafts);
$$;

-- admin: count items per source by source_id now (source_url was never filled by the bots)
create or replace function public.ft_admin_snapshot(recent_days int default 14) returns jsonb
language sql stable security definer set search_path = funded_tape, public as $$
  select jsonb_build_object(
    'at', now(),
    'totals', jsonb_build_object(
      'items',    (select count(*) from items),
      'new',      (select count(*) from items where status = 'new'),
      'picked',   (select count(*) from items where status = 'picked'),
      'rejected', (select count(*) from items where status = 'rejected')),
    'items', (select coalesce(jsonb_agg(to_jsonb(i) order by i.collected_at desc), '[]'::jsonb) from (
        select id, url, title, summary, source_name, source_url, firm, collected_by, collected_at,
               status, picked_at, category, source_published_at, evidence, evidence_url, notes
          from items order by collected_at desc limit 500) i),
    'sources', (select coalesce(jsonb_agg(to_jsonb(s) order by s.kind, s.name), '[]'::jsonb) from (
        select s.id, s.name, s.kind, s.url, s.active, s.created_at, s.status, s.channel_tier, s.weight, s.slug,
               (select count(*) from items i where i.source_id = s.id) as items_total,
               (select count(*) from items i where i.source_id = s.id
                   and i.collected_at > now() - recent_days * interval '1 day') as items_recent,
               (select count(*) from items i where i.source_id = s.id and i.status = 'picked') as picks_total,
               (select max(i.collected_at) from items i where i.source_id = s.id) as last_item_at
          from sources s where s.status <> 'retired') s),
    'editions', (select coalesce(jsonb_agg(to_jsonb(e) order by e.edition_date desc), '[]'::jsonb) from (
        select e.edition_date, e.subject, e.status, e.published_at, e.updated_at,
               jsonb_array_length(e.sections) as section_count,
               (select jsonb_build_object('status', v.status, 'video_url', v.video_url, 'title', v.title,
                                          'approved_at', v.approved_at, 'updated_at', v.updated_at)
                  from videos v where v.edition_date = e.edition_date) as video,
               (select jsonb_build_object('result', l.result, 'reasons', l.reasons, 'ran_at', l.ran_at)
                  from publish_log l where l.edition_date = e.edition_date
                 order by l.ran_at desc limit 1) as review
          from editions e order by e.edition_date desc limit 60) e),
    'log', (select coalesce(jsonb_agg(to_jsonb(l) order by l.ran_at desc), '[]'::jsonb) from (
        select edition_date, ran_at, result, reasons from publish_log order by ran_at desc limit 30) l)
  );
$$;

-- ---------- backfill: link every existing item to a source ----------

-- items picked by FT-PM count as checked
update funded_tape.items set verified = true where status = 'picked' and verified is null;
update funded_tape.items i
   set source_id = funded_tape.resolve_source(i.url, null, i.source_url, i.source_name, i.evidence, i.evidence_url, i.collected_by)
 where i.source_id is null;
-- a channel FT-PM already picked from has been vetted by FT-PM: activate it
update funded_tape.sources s set status = 'active'
 where s.status = 'pending' and exists (select 1 from funded_tape.items i where i.source_id = s.id and i.status = 'picked');
update funded_tape.items set scoring_version = 'v1.0' where scoring_version is null;
select public.ft_recompute_source_weights();

-- ---------- grants ----------

revoke all on function public.ft_recompute_source_weights(bigint), public.ft_daily_ranking(date),
  public.ft_weekly_ranking(date), public.ft_upsert_sources(jsonb), public.ft_upsert_items(jsonb), public.ft_upsert_edition(jsonb),
  public.ft_vote_source(bigint, text, text, boolean), public.ft_submit_source(jsonb, text),
  public.ft_pending_submissions(), public.ft_decide_submissions(jsonb), public.ft_registry(),
  public.ft_public_sources(), public.ft_public_source(text), public.ft_submissions_log(int),
  public.ft_ranking_issues(date), public.ft_auto_publish(date), public.ft_owner_action(date, text, text),
  public.ft_edition(date, boolean), public.ft_admin_snapshot(int)
  from public, anon, authenticated;
grant execute on function public.ft_recompute_source_weights(bigint), public.ft_daily_ranking(date),
  public.ft_weekly_ranking(date), public.ft_upsert_sources(jsonb), public.ft_upsert_items(jsonb), public.ft_upsert_edition(jsonb),
  public.ft_vote_source(bigint, text, text, boolean), public.ft_submit_source(jsonb, text),
  public.ft_pending_submissions(), public.ft_decide_submissions(jsonb), public.ft_registry(),
  public.ft_public_sources(), public.ft_public_source(text), public.ft_submissions_log(int),
  public.ft_ranking_issues(date), public.ft_auto_publish(date), public.ft_owner_action(date, text, text),
  public.ft_edition(date, boolean), public.ft_admin_snapshot(int)
  to service_role;
revoke all on function funded_tape.cfg(), funded_tape.item_scores(date),
  funded_tape.resolve_source(text, bigint, text, text, text, text, text) from public, anon, authenticated;

-- Nightly weight refresh at 4:30 AM ET (09:30 UTC in winter), before the 5:15 AM sweep.
select cron.unschedule('funded-tape-source-weights') where exists (select 1 from cron.job where jobname = 'funded-tape-source-weights');
select cron.schedule('funded-tape-source-weights', '30 9 * * *', $cron$ select public.ft_recompute_source_weights(); $cron$);

notify pgrst, 'reload schema';
