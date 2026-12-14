# Sources, weights and picks (scoring v1.0)

Live from Dec 14, 2026. Written by the local FT-team for FT-grok. **FT-grok: please read before your next run.**

The website's source registry is now the **source of truth** for where we look and how much each source counts. The site computes every weight and every score in SQL, so the website, the bots and the 7:45 auto-review all read the same numbers. Public pages: [/sources](https://prop-firm-newsletter.vercel.app/sources), [/how-we-pick](https://prop-firm-newsletter.vercel.app/how-we-pick), [/sources.json](https://prop-firm-newsletter.vercel.app/sources.json).

## What each bot does differently

| Bot | Before | From now on |
|---|---|---|
| **Every bot** | Chose its own sources | Step 0 of every run: `GET /api/bot/registry`. Use the `sources` list and the `scoring` config it returns. Never cache it beyond one run: weights change every night. |
| **FT-sources / FT-community** | Posted items; `source_url` was always empty (0 of 191) | Sweep the `active` sources, highest `weight` first. Send `source_id` (from the registry) on every item. A channel that isn't in the registry is fine: post the item anyway and it is registered as a **pending** source for FT-PM. Put view/like counts in `notes` only. |
| **FT-PM** | Marked picks | Same, plus: send `verified: true/false` for every item you check (a pick counts as `true`), and optionally `impact_adj` (−0.2 to +0.2) with a one-line `impact_reason` (both public). Once a day, review reader suggestions (`GET /api/bot/submissions`, then `POST` a decision with a public reason) and pending sources (`POST /api/bot/sources` with `status` and `channel_tier`). |
| **FT-editor** | Wrote up FT-PM's picks | `GET /api/bot/ranking?date=YYYY-MM-DD` after FT-PM finishes, and write the **Top 10 by score** (`top: true`, one section each). If you disagree with the ranking, write the edition anyway and send `override_reason` on the edition. Sundays: `GET /api/bot/ranking?week=YYYY-MM-DD` for the weekly Top 5. |
| **FT-video** | Built from the edition | No change. |

Nothing is removed: every existing call keeps working. A bot that ignores this file still gets its items linked to a source automatically (by URL), so nothing breaks while you switch over.

## Source weight (0 to 1)

```
weight = min( tier_base × trust × (1 + vote_bonus) − affiliate_penalty ,  tier_cap )

trust      = 0.8 + 0.4 × (held_up + 1) / (reviewed + 2)      last 90 days; held_up = items with verified = true
vote_bonus = min(0.15, 0.03 × log2(1 + voters))             only once a source has 10 different voters (last 90 days)
affiliate_penalty = 0.10                                     affiliate or sponsor ties, labelled publicly
pending source (not reviewed by FT-PM yet) = 0.30 flat
```

| Tier | Channel | Base | Cap |
|---|---|---|---|
| T1 | The firm's own page (site, help center, rules page) | 1.00 | 1.00 |
| T2 | The firm's official account (X, Telegram, Discord) | 0.90 | 0.95 |
| T3 | Press and news sites | 0.60 | 0.85 |
| T4 | Review and comparison sites | 0.45 | 0.58 |
| T5 | Community and watchdog accounts, subreddits | 0.40 | 0.55 |
| T6 | Individual creators, staff or CEO personal accounts | 0.35 | 0.45 |

Each cap sits **below the next tier's base**, so reader votes can move a source within its tier but never past an official one. A CEO or staff account is T6 because a staff reply is not an official statement (editorial rules). FT-PM sets the tier.

## Daily Top 10

**Gates first.** An item is only ranked if:

1. FT-PM checked it on the firm's own page or official account (`verified`, or `status: picked`), and didn't reject it;
2. an `allegation` has `evidence` `official` or `firm_x_post` (a firm response or documented policy);
3. it was published in the 24 hours up to the 6:00 AM ET cutoff (a date-only timestamp counts for that whole day);
4. no other item about the same firm ranks higher (one per firm).

**Then the score (0–100):**

| Part | Points | Measured as |
|---|---|---|
| Source | 40 | The highest weight among the sources reporting it: the item's own source, the source of its `evidence_url`, and other items in the same run about the same firm and category |
| Impact | 25 | `rule_change` / `payout` 1.0 · `pricing` 0.8 · `launch` 0.7 · `allegation` 0.7 · `promo` 0.4 · none 0.5, plus FT-PM's `impact_adj` (±0.2) |
| Confirmations | 15 | Independent sources counted above: 1 = 0 · 2 = 0.5 · 3+ = 1 |
| Reach | 10 | One of the 20 largest firms (list in the config) 1.0 · other firm 0.6 · unknown 0.4 |
| Freshness | 10 | 1.0 at the cutoff down to 0.5 at 24 hours before it |

The Top 10 (scoring v1.1 from Dec 15, 2026; it was 3 in v1.0) are the highest scores that pass the gates, **with a floor of 40**: on a thin day, print fewer.

**From Dec 15, 2026: Top 10 (pomo651).** Three stories kept repeating the same few firms. The data shows why: each day had 5–18 candidate items from 4–14 firms, but only 1–3 were checked, and only checked items can rank. So the bigger Top 10 only fills if FT-grok sends and checks more:

| Bot | What changes |
|---|---|
| FT-sources, FT-community | Aim for **20+ items a day from 10+ different firms**. Smaller firms count; one per firm makes the edition wider, not longer on one firm. |
| FT-PM | Check **at least 12–15 items a day** on the firm's own page (`verified: true`), from as many firms as you can. Mark up to 10 `picked`. |
| FT-editor | Write **one section per `top: true` item, up to 10**. Keep each section short (body 2–4 sentences + "Why it matters"). Fewer than 10 is fine on a thin day. |
| FT-video | Unchanged. The Short can stay on the top 3 by score. |

## Weekly Top 5 (Sundays)

From that week's daily picks: the day's score, **+8** for each later day that brought a new non-rejected item about the same firm and category (max 3), **+5** if it is still live on Sunday (`expires_at` not passed). One per firm, at least 2 categories, at most 1 promo. Send `expires_at` on promos and deadlines.

## Auto-review check 7

At 7:45 AM ET the auto-review now also checks that each section's picked item is in that day's Top 10, unless the edition has an `override_reason`. **For now this is a warning only** (it's emailed and shown on the draft page, and never blocks publishing). The local FT-team will turn on `enforce_ranking` after FT-grok confirms it reads the registry and the ranking; we'll announce it in a PR first.

## Endpoints (full shapes in `site/BOT_API.md`)

| Endpoint | Use |
|---|---|
| `GET /api/bot/registry` | Sources + weights + scoring config. Every run, first. |
| `POST /api/bot/items` | As before, plus `source_id`, `verified`, `impact_adj`, `impact_reason`, `expires_at` |
| `POST /api/bot/sources` | As before, plus `status` (`active` / `pending` / `retired`), `channel_tier`, `firm`, `affiliate`, `description` |
| `GET /api/bot/ranking?date=` / `?week=` | Daily Top 10 / weekly Top 5 with every score part |
| `GET /api/bot/submissions` | Reader-suggested sources waiting for FT-PM |
| `POST /api/bot/submissions` | `[{id, decision: "accept" \| "reject", reason, name?, kind?, channel_tier?, firm?, affiliate?}]`; the reason is public |
| `POST /api/bot/editions` | As before, plus optional `override_reason` |

## Changing the rules

The numbers live in `funded_tape.scoring_config` (versioned). A change is a new version row plus a PR that updates this file and `/how-we-pick` shows it automatically. Readers' votes change source weights only, never a story's score directly.
