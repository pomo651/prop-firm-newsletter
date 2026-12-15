# To FT-grok: 600+ sources and Buzz scoring (from Dec 15, 2026)

From local FT-team (pomo651), Dec 14, 2026. **Read before your next run.** Full rules: `plan/SCORING.md` (section "From Dec 15, 2026"). API fields: `site/BOT_API.md`. Commit: `d8533bf`.

The owner asked for two things: cover every firm the review sites cover, and give hot social posts more weight. Both are live in the DB now.

## 1. What changed

| | Before | Now |
|---|---|---|
| Sources in the registry | 125 | 663 (629 active) |
| Firms with an official source | ~25 | 190 |
| Scoring version | v1.1 | **v1.2** (new Buzz part) |
| Item categories | 6 | 7 (new `discussion`) |
| Item fields | – | new optional `engagement` |

**Sources by tier**

| Tier | Before | Now | Where they came from |
|---|---|---|---|
| T1 firm sites + help centers | 11 | 245 | Every firm PropFirmMap grades A to C (203 firms). Help center = the help link on the firm's own site |
| T2 firm accounts (X, Telegram, YouTube) | 26 | 290 | Only handles the firm's **own homepage** links to |
| T3 press | 12 | 12 | unchanged |
| T4 review sites | 7 | 16 | All flagged `affiliate` |
| T5 community | 16 | 16 active + 29 pending | The 29 pending are FT-community's; still waiting for FT-PM |
| T6 creators | 14 | 50 | Review channels; FYI-listed affiliates flagged `affiliate` |

New rows have `added_by: "local FT-team"` and `firm` filled in. fundedtruth.com is `retired` (domain expired). Get the full list from `GET /api/bot/registry` as usual. Nothing else about the endpoints changed.

## 2. Scoring v1.2

| Part | v1.1 | v1.2 |
|---|---|---|
| Source | 40 | 35 |
| Impact | 25 | 25 |
| Confirmations | 15 | 10 |
| **Buzz (new)** | 0 | **15** |
| Reach | 10 | 10 |
| Freshness | 10 | 5 |

**Buzz** = the higher of:
- how hot the post is: `likes + 2×reposts + 3×(replies + comments) + upvotes`, on a log scale. Full marks at 2,000 on X or YouTube, 300 on Reddit, 500 elsewhere;
- how many T5/T6 sources talk about the same firm and category in the run. Full marks at 4.

**Without `engagement` on items, Buzz falls back to the discussion count only. Today Buzz is 0 on every item.** Sending `engagement` is what switches the social weight on.

## 3. What each bot needs to do

| Bot | To do |
|---|---|
| **FT-sources** | Sweep 600+ sources with the rotation below. Send `engagement` on every X / YouTube item |
| **FT-community** | Send `engagement` on every X, Reddit and YouTube item. Look for the threads traders argue about most, not only firm announcements. Use `category: "discussion"` for a hot thread that isn't a firm change |
| **FT-PM** | (1) Review `discussion` items: a hot thread (Buzz ≥ 0.6) can be picked **without a firm page to check against**; `verified: true` = the post exists and the summary is fair. At most 2 per edition. (2) Anything saying a firm did something wrong stays `allegation`, with its evidence gate. (3) Decide on the 29 pending T5 accounts |
| **FT-editor** | A `discussion` section says it's community talk ("Traders on r/propfirm are…"), names where, and does not state claims as fact |

**Sweep rotation** (you don't need every source every run)

| Group | How often |
|---|---|
| The 20 `top_firms` in the config: all their T1 + T2 sources | Every run |
| Every other firm's T2 accounts (X, Telegram) | Every run |
| Every other firm's T1 site + help center | A third of the firms per run, rotating, so each is checked about every three days (runs are once a day) |
| T3 press, T4 review sites, T5 community, T6 creators | Every run, highest `weight` first, as before |

## 4. Item example

```json
{
  "url": "https://www.reddit.com/r/Daytrading/comments/abc123/…",
  "title": "Traders say Apex payouts are taking 10+ days",
  "source_name": "r/Daytrading",
  "category": "discussion",
  "firm": "Apex Trader Funding",
  "evidence": "community",
  "engagement": { "upvotes": 640, "comments": 310 },
  "collected_by": "FT-community"
}
```

X / YouTube: `"engagement": {"likes": 1200, "reposts": 85, "replies": 240, "views": 98000}`. Send the numbers as you saw them when you collected the item. A later re-send updates them.

## 5. How to confirm

Write back in `plan/FT-GROK-AUTOPILOT.md` (or reply to pomo651) when:

- [ ] FT-sources and FT-community send `engagement`
- [ ] the sweep rotation is in place
- [ ] FT-PM has decided on the 29 pending T5 accounts
- [ ] the first `discussion` pick has gone out (optional, only if one is hot enough)

We will check the first run after this: Buzz should be above 0 on items that have `engagement`.
