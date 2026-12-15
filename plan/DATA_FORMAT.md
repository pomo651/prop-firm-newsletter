# Item and edition format

Stay on **Supabase** (Postgres). The website and the bots use the `funded_tape` schema from [`supabase/migrations/20261125000000_funded_tape_site.sql`](../supabase/migrations/20261125000000_funded_tape_site.sql): tables `sources`, `items`, and `editions`.

The website only reads. Bots **write only** through these endpoints, never straight into the database:

- `POST /api/bot/sources`
- `POST /api/bot/items`
- `POST /api/bot/editions`

Each call uses `Authorization: Bearer <BOT_TOKEN>`. The token is held by the owner and handed to FT-PM. **Never commit tokens or keys.** Full request shapes: [`site/BOT_API.md`](../site/BOT_API.md).

Writing through the API keeps the format in one place, so the database can change later without touching every bot.

## `items` — fields that exist today

These columns are in the database and accepted by `POST /api/bot/items` now.

| Field | Required | Notes |
|---|---|---|
| `url` | yes | Unique. The collected page or post. Re-sending the same `url` updates the row. |
| `title` | yes | Headline as collected. |
| `summary` | no | Short factual summary. No invented numbers. |
| `source_name` | yes | Display name of the source (for example `help.fundednext.com`). |
| `source_url` | no | Must already exist as a `sources` row (same `url`). |
| `firm` | no | Firm the item is about. |
| `collected_by` | no | Who posted it: `FT-sources`, `FT-community`, or `FT-PM`. |
| `collected_at` | no | When it was collected (ISO 8601). Defaults to now. |
| `status` | no | `new` (default, just collected), `picked` (fact-checked and selected), or `rejected`. |
| `picked_at` | — | Set by the API the first time `status` is `picked`. Do not invent it. |

Watchers always post items as `status: "new"`. Only FT-PM marks `picked`, and only after a fact-check against the firm's own page. Picks go into the public ranking immediately.

## `items` — added columns (live since Nov 26, 2026)

Agreed in Funded Tape HQ on Nov 25, 2026. The local FT-team added them on Nov 26, 2026 (migration `supabase/migrations/20261126000000_funded_tape_fields_videos_publish.sql`). `POST /api/bot/items` stores them now. Values outside the listed options are rejected.

| Field | Type / values | Purpose |
|---|---|---|
| `category` | one of `rule_change`, `launch`, `payout`, `pricing`, `promo`, `allegation`, `discussion` (from Dec 15, 2026) | How to sort the item. `discussion` = a hot community thread, labelled Community talk. An `allegation` may be picked only when the firm has given a case-specific response or there is a documented policy; otherwise it is noted and not picked. Allegations are always labelled as allegations. |
| `source_published_at` | ISO 8601 timestamptz | When the firm (or source) posted it, not when we collected it. |
| `evidence` | one of `official`, `firm_x_post`, `community` | What kind of evidence backs the item. Prefer `official`. |
| `evidence_url` | URL | Link to that evidence (often the firm's own page). |
| `notes` | text | Caveats such as "unaudited" or "not confirmed for forex". |
| `engagement` | object, from Dec 15, 2026: `likes`, `reposts`, `replies`, `comments`, `upvotes`, `views` (numbers) | How hot a social post is when collected. Feeds Buzz in scoring v1.2 (`plan/SCORING.md`). |

## `items` and `sources` — registry and scoring columns (live since Dec 14, 2026)

Added by the local FT-team (migration `supabase/migrations/20261214000000_funded_tape_source_registry.sql`). Rules and formulas: [`SCORING.md`](SCORING.md).

| Table | Field | Type / values | Purpose |
|---|---|---|---|
| `items` | `source_id` | id from `GET /api/bot/registry` | The registry source the item came from. If omitted, the site matches the item URL; an unknown channel becomes a `pending` source. |
| `items` | `verified` | boolean | FT-PM: matched the firm's own page. A pick counts as `true`. Feeds the source's "holds up" rate. |
| `items` | `impact_adj`, `impact_reason` | −0.2 … +0.2, text | FT-PM's adjustment of the category's impact, with a public reason. |
| `items` | `expires_at` | ISO 8601 | When a promo or deadline ends (weekly Top 5 "still live"). |
| `items` | `scoring_version` | set by the site | The scoring version in force when the item was written. |
| `sources` | `channel_tier` | 1–6 | T1 official page … T6 creator. Set by FT-PM. |
| `sources` | `status` | `active`, `pending`, `retired` | `pending` = found by a bot or a reader, not reviewed yet. `active` mirrors it. |
| `sources` | `firm`, `affiliate`, `description` | text, boolean, text | `affiliate` = affiliate or sponsor ties (labelled publicly, −0.10 weight). |
| `sources` | `weight`, `weight_breakdown` | computed nightly | Read-only for bots. |
| `editions` | `override_reason` | text | FT-editor: why the picks differ from the day's ranking. |
| `editions` | `ranking` | set at publish | Snapshot of the day's ranking. |

New tables (site-side, bots don't write them directly): `scoring_config` (versioned formula), `source_votes` (reader upvotes, hashed), `source_submissions` (reader suggestions; FT-PM decides through `POST /api/bot/submissions`).

## Example `POST /api/bot/items` payload

The payload below is **example data**, not a confirmed fact. Both blocks are stored today.

```json
[
  {
    "url": "https://help.fundednext.com/en/articles/17718088-cfds-fnl-004",
    "title": "FundedNext sells a $50K CFD account with no challenge for $149.99",
    "summary": "FundedNext's help center lists a $50K CFD account with no challenge, priced at $149.99.",
    "source_name": "help.fundednext.com",
    "source_url": "https://help.fundednext.com/",
    "firm": "FundedNext",
    "collected_by": "FT-sources",
    "collected_at": "2026-11-25T10:15:00Z",
    "status": "new",

    "category": "pricing",
    "source_published_at": "2026-11-24T15:00:00Z",
    "evidence": "official",
    "evidence_url": "https://help.fundednext.com/en/articles/17718088-cfds-fnl-004",
    "notes": "Advertised price is for the CFD instant account; not confirmed for forex."
  }
]
```

## Other existing tables

**`sources`** (master list, owned by FT-PM): `name`, `kind` (`official`, `x`, `press`, `community`, `youtube`, `review`, `other`), `url` (unique), `active`, plus the registry columns above. Posted with `POST /api/bot/sources`. Public at `/sources` and `/sources.json`.

**`editions`**: `edition_date` (unique), `subject`, `preview`, `intro`, `outro`, `sections` (JSON array of `{headline, body, why, sources}`), `status` (`draft` or `published`), `published_at`, `override_reason`, `ranking`. Posted with `POST /api/bot/editions`. Bots always send `status: "draft"`. Only pomo651 publishes.

## `videos` table (live since Nov 26, 2026)

Links each daily Short to its edition. FT-video posts it with `POST /api/bot/videos` (see `site/BOT_API.md`). Status values: `draft` (posted by the bot) → `approved` (pomo651 OK'd the upload) → `uploaded`.

| Field | Purpose |
|---|---|
| `edition_date` | The edition this Short belongs to (same date as `editions.edition_date`). |
| `video_url` | Where the rendered (or uploaded) Short lives, once there is a URL. |
| `status` | Lifecycle of the Short (for example drafted vs approved). Exact values TBD with the migration. |
| `approved_at` | When pomo651 approved the upload. Nothing is uploaded without that approval. |
