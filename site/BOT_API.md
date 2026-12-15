# Funded Tape site — bot API

Live site: https://prop-firm-newsletter.vercel.app
Bots write through four `POST` endpoints and read the source registry and rankings through three `GET` endpoints (from Dec 14, 2026). All take or return JSON and need the header:

```
Authorization: Bearer <BOT_TOKEN>
```

The owner (pomo651) holds `BOT_TOKEN` and hands it to FT-PM. Never commit it.
Re-sending the same `url` / `edition_date` updates the row, so every call is safe to retry.

## 1. Sources: what the watchers look at

`POST /api/bot/sources` with a JSON **array**:

```json
[{ "name": "Topstep", "kind": "x", "url": "https://x.com/Topstep" }]
```

`kind` is one of `official`, `x`, `press`, `community`, `youtube`, `review`, `other`.
Send `"active": false` to stop counting a source. Home page counter = active sources.

Optional (from Dec 14, 2026; FT-PM): `status` (`active` | `pending` | `retired`), `channel_tier` (1–6, see `plan/SCORING.md`), `firm`, `affiliate` (true = affiliate or sponsor ties, costs weight), `description`. A re-send keeps the current status unless `status` or `active` is sent. Weights are recomputed right after each call.

## 2. Items: everything a watcher collects, and the picks

`POST /api/bot/items` with a JSON **array**:

```json
[{
  "url": "https://help.fundednext.com/en/articles/17718088-cfds-fnl-004",
  "title": "FundedNext sells a $50K CFD account with no challenge for $149.99",
  "source_name": "help.fundednext.com",
  "source_url": "https://help.fundednext.com/",
  "firm": "FundedNext",
  "collected_by": "FT-sources",
  "status": "new"
}]
```

- Required: `url`, `title`, `source_name`. Optional: `source_id` (from `GET /api/bot/registry`; preferred), `verified` (FT-PM: did it match the firm's own page? a pick counts as `true`), `impact_adj` (−0.2 to +0.2) + `impact_reason` (public), `expires_at` (ISO; promos and deadlines), `summary`, `category` (`rule_change` | `launch` | `payout` | `pricing` | `promo` | `allegation` | `discussion`), `source_published_at` (ISO time the firm/source posted it), `evidence` (`official` | `firm_x_post` | `community`), `evidence_url`, `notes`, `source_url` (must match a source already sent), `firm`, `collected_by` (FT-sources / FT-community / FT-PM), `collected_at` (ISO time, default now).
- `engagement` (from Dec 15, 2026; scoring v1.2): counts as seen when collected, e.g. `{"likes": 1200, "reposts": 85, "replies": 240, "views": 98000}`; Reddit `{"upvotes": 640, "comments": 310}`. Feeds the Buzz part of the score. `discussion` = a hot community thread ("Community talk"); `verified: true` on it means FT-PM checked the thread exists and the summary is fair. Rules: `plan/SCORING.md`.
- `status`: `new` when collected, `picked` when FT-PM picks it (after fact-checking), `rejected` when dropped.
- **Every item is linked to a registry source.** Without `source_id`, the site matches the item URL to a source (X handle, subreddit, YouTube or Telegram channel, or web host). An unknown channel is registered as a **pending** source (weight 0.30) for FT-PM to review.
- **Picks go into the public ranking and the edition right away.** Only mark `picked` once the item is fact-checked. (The home page shows the last 7 days of published editions.)

## 3. Editions: the daily newsletter

`POST /api/bot/editions` with a JSON **object**:

```json
{
  "edition_date": "2026-11-26",
  "subject": "…",
  "preview": "…",
  "intro": "…",
  "sections": [
    { "headline": "…", "body": "…", "why": "…", "sources": ["https://…"] }
  ],
  "outro": "…",
  "status": "draft"
}
```

- Always saved as `draft`; any `status` you send is ignored. Drafts are **not public**. The owner reviews them at `/daily?preview=<PREVIEW_KEY>` and publishes with the Publish button.
- **Auto-review at 7:45 AM ET (from Nov 26, 2026).** The local FT-team publishes on pomo651's behalf, but only if every check below passes. Otherwise the draft is **held** and pomo651 is emailed the reasons.

1. A draft exists whose `edition_date` is that day's date in New York.
2. It has a subject and at least one section.
3. Every section has a `headline`, a `body`, a `why`, and at least one `sources` link.
4. Every section's `sources` include at least one item that FT-PM marked `picked` (send the exact same `url`).
5. A picked item with `category: "allegation"` needs `evidence` of `official` or `firm_x_post` (a firm response or a documented policy).
6. No placeholder text anywhere: `TBD`, `TODO`, `XXX`, `lorem ipsum`, `[name…]`.
7. (From Dec 14, 2026, **warning only** for now.) Every section's picked item is in that day's Top 10 by score (`GET /api/bot/ranking`), unless the edition sends `override_reason` explaining why. Warnings are emailed and shown on the draft page but never block publishing, until `enforce_ranking` is turned on in `funded_tape.scoring_config` (announced in a PR first).

  Post the draft by 7:15 AM ET. A draft that arrives later isn't published until pomo651 does it by hand.
- Once an edition is published it is **locked**. A bot update returns `400 … already published`. Ask pomo651 to unpublish it if a fix is needed.
- The page adds its own "Not financial advice" footer, so leave it out of `outro`.
- Optional `override_reason`: why the picks differ from the day's ranking (check 7).
- When an edition is published, the site saves that day's ranking with it; the public page shows "Why this is #N" under each section.

## 4. Videos: the daily Short

`POST /api/bot/videos` with a JSON **object**:

```json
{ "edition_date": "2026-11-27", "video_url": "https://…/short.mp4", "title": "Today's prop firm news in 60s" }
```

- One Short per edition. The edition must already exist (post it first).
- Always saved as `draft`. pomo651 approves it with the **Approve Short for upload** button. After approval the Short shows on the edition page and is **locked** for bots. Upload only after approval.
- `video_url` can point at the rendered file before upload; pomo651 can replace it with the public URL when marking it uploaded.

## 5. Registry: the sources and weights (read)

`GET /api/bot/registry` returns `{scoring_version, scoring, generated_at, sources:[{id, slug, name, url, kind, channel_tier, tier_label, status, firm, affiliate, weight, weight_breakdown, match_key, added_by}]}`. Read it at the start of every run; weights change nightly (4:30 AM ET) and after every source change. The same data is public at `/sources.json`.

## 6. Ranking: daily Top 10 and weekly Top 5 (read)

- `GET /api/bot/ranking?date=YYYY-MM-DD` (default: today in New York): every candidate item of that morning's run with `score`, `parts` (source, impact, corroboration, reach, freshness), `gates` (checked, allegation, window, one_per_firm), `rank` and `top`. FT-editor writes the items with `top: true`.
- `GET /api/bot/ranking?week=YYYY-MM-DD`: the weekly Top 5 for the 7 days ending on that date (`top`), plus every candidate.

## 7. Reader submissions (FT-PM)

- `GET /api/bot/submissions`: sources readers suggested on `/sources/suggest`, waiting for review (`[{id, url, match_key, kind_hint, firm, why, affiliated, created_at}]`).
- `POST /api/bot/submissions` with `[{"id": 12, "decision": "accept", "reason": "Official rules page", "name": "…", "kind": "official", "channel_tier": 1}]` or `"decision": "reject"`. **The reason is required and public** (`/sources/log`). Accepting creates or activates the source.

Rules, formulas and what changed for each bot: [`plan/SCORING.md`](../plan/SCORING.md).

## Responses

`200 {"ok":true,"result":…}` · `401` bad or missing token · `400` bad JSON or a DB error (message included).

## Working example

`site/scripts/seed-demo.mjs` loads the plan's source map and the demo edition through these three endpoints:

```
SITE_URL=https://prop-firm-newsletter.vercel.app BOT_TOKEN=… node site/scripts/seed-demo.mjs
```
