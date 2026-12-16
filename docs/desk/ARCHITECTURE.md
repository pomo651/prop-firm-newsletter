# Trading Desk: Architecture

| | |
|---|---|
| **Reads with** | [PRD](PRD.md) (requirement IDs below refer to it) · floor prototype `floor-demo/glass-demo.html` |
| **Status** | Decided 2026-11-11 as Trading Desk in the blackout-clock repo. **Moved into the Funded Tape site on 2026-12-15** (Jason: "let's just use trading Desk… tweak its UI and experience to sync the same as current prop-firm-newsletter"). Plan: `plan/trading-desk-merge-plan-2026-12-15.html`. |
| **Constraint** | Zero budget: free tiers only. No new paid service. |

## 0. The move (2026-12-15)

| What | Before (blackout-clock) | Now (prop-firm-newsletter/site) |
|---|---|---|
| Name | DeskHQ | **Trading Desk** |
| URLs | `/`, `/office`, `/journal`, `/rules`, `/leaderboard`, `/me`, `/login` | `/desk`, `/desk/office`, `/desk/journal`, `/desk/rules`, **`/desk/streaks`**, `/desk/me`, `/desk/login` |
| Old URLs | — | 308 redirects in blackout-clock's `next.config.ts` (`/` is a 307) |
| Code | `deskhq/`, `app/(deskhq)/` | `site/desk/`, `site/app/desk/` |
| Look | Kids Map style, green, light only | Funded Tape tokens (site/DESIGN.md §7): light/dark, orange/green accent |
| Database | Supabase `fqgryxjuecjgelcjdvmq`, `desk_*` tables | **Same** (no data moved). Migrations stay in blackout-clock (`supabase/migrations/2026111*_deskhq*.sql`) |
| Cron job secret | `JOB_SECRET` | `DESK_JOB_SECRET` (same value) |
| Stays in blackout-clock | `/admin/roadmap` (Trading Desk roadmap board), the migrations, the old code (unused) | — |

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| App | The Funded Tape Next.js 16 site (`site/`, App Router) on Vercel Hobby, project `prop-firm-newsletter` | One domain and one top bar with the newsletter (2026-12-15). Trading Desk lives under `/desk`. |
| Database + auth | **The same Supabase project** as Funded Tape (`fqgryxjuecjgelcjdvmq`) | Jason 2026-11-11. One project, one bill (free). Desk tables are prefixed `desk_` (schema `public`); the newsletter uses schema `funded_tape`. |
| Sign-in | **Google only**, through Supabase Auth (`signInWithOAuth`, PKCE), returning to `/desk/login/callback` | The newsletter itself has no sign-in. Supabase Auth's redirect list holds the FT production URL and `https://prop-firm-newsletter-*-pomo651s-projects.vercel.app/**` for previews (set 2026-12-15). |
| Floor | three.js, orthographic isometric camera: `desk/floor/engine.ts` is a one-to-one TypeScript port of the approved prototype, mounted by `FloorView.tsx` | PRD FLOOR-1 named React Three Fiber; the build uses three.js directly because the prototype is imperative three.js and the floor must match it (§4.1). Client-only, loaded with `import()` only on desk pages, so newsletter pages carry none of it. |
| Realtime | **Supabase Realtime**: presence (who is on the floor, where they stand) and broadcast (positions, floor changes, voice signalling) | Free tier: 200 connections, 100 messages/s. |
| Tea room voice | **Browser-to-browser WebRTC (mesh)**, signalling over a Supabase Realtime broadcast channel, Google's public STUN server, no TURN | Free with no account. A mesh is fine up to about 8 people, so the tea room is **capped at 8**. Without TURN, a few strict networks can't connect; the UI says so. |
| Voice logging | The browser's **Web Speech API** (speech to text on the device) | Free. Where it isn't available the Voice button falls back to typing. |
| AI read | `/api/desk/read-trade` calling a cheap vision model by plain `fetch` (Anthropic Haiku, then OpenAI mini) | Only runs if an API key is set. With no key, or over the daily limit (**30 reads per trader per day**), the form opens empty (LOG-7). |
| 3D models (FLOOR-8) | Kenney Mini Characters and Furniture Kit, CC0, in `site/public/deskhq/` (served at `/deskhq/…`; the folder name is kept so the engine's asset paths didn't change) | Free, no attribution required. |
| Check-ins (WORK-9) | **Supabase `pg_cron` + `pg_net`** call `/api/desk/check-ins` every minute while a check-in is due (`supabase/cron/desk_check_ins.sql` in this repo, job `deskhq-check-ins-tick`); the route sends **Web Push** with `web-push` and the VAPID keys, shown by `site/public/sw.js`. Notification links are absolute, so phones subscribed on the old blackout-clock domain still land on the right page | Free. Vercel Hobby cron runs only once a day. |
| Screenshots | A **private** Supabase Storage bucket `desk-shots`, objects at `<user_id>/<uuid>.<ext>` | Only the owner can read or write. |

**Env vars** (Vercel production + preview, `site/.env.local`, names in `site/.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `DESK_JOB_SECRET`, `ANTHROPIC_API_KEY`, plus the site's existing `SUPABASE_SERVICE_ROLE_KEY` and `RESEND_API_KEY`.

## 2. Code layout

The desk code imports nothing from the newsletter's data layer (`site/lib/`). It does use the site's shell: `components/SiteHeader`, `SiteFooter` and `BrandMark`.

```
site/
  proxy.ts                  runs on /desk only: refreshes the Supabase session; signed-out
                            visitors of private desk pages go to /desk/login
  app/desk/
    layout.tsx              Funded Tape top bar + .dq wrapper, desk.css, manifest, no pinch zoom
    desk.css                desk styles; every colour is a Funded Tape token (DESIGN.md §7)
    page.tsx                /desk            landing (public)
    login/page.tsx          /desk/login      "Sign in with Google" (public)
    login/callback/route.ts                  OAuth code exchange
    (floor)/                one layout keeps the floor mounted across the four pages below
      layout.tsx            FloorShell (desk/components/FloorShell.tsx)
      office/page.tsx       /desk/office     floor on a computer, the watched floor on a phone
      journal/page.tsx      /desk/journal    Day / Month (DASH-*)
      rules/page.tsx        /desk/rules      the trader's rules (RULE-*)
      streaks/page.tsx      /desk/streaks    public streak board (LB-*)
    me/page.tsx             /desk/me         name, character, colour, time zone
  app/api/desk/
    read-trade/  feedback/  check-ins/ (DESK_JOB_SECRET)  still-working/  manifest/ (home-screen app)
  desk/                     desk-only code: supabase.ts, logic.ts, useDesk.ts, realtime.ts,
                            components/, floor/, home/, voice/
  public/deskhq/            models, lite floor pictures, landing screenshots, icons
  public/sw.js              push service worker
  tests/unit/desk/          npm test (vitest)
  scripts/test-deskhq-db.sh database rule checks
```

**Look:** see `site/DESIGN.md` §7. In short: the Funded Tape top bar is on every desk page, with the **Trading Desk** pill selected; below it the desk's own row (`desk/components/Nav.tsx`: Funded Tape mark + "Trading Desk" in the serif, outlined page pills, Feedback and account pills) on plain pages, and the bottom tab bar with the accent + (Log trade) on phones. On a computer `/desk/office` is the floor filling the window under the 62px top bar, with a floating panel on the left (`SideTabs` at its foot); `FloorEngine.setInset()` shifts the camera so the room centers in the space the panel leaves; in windows under 1200px the panel starts folded into a rail (FLOOR-11). Journal, Rules and Streaks keep that panel and open as a card over the dimmed floor (`PageFrame`, `.dq-modal`). On a phone, or signed out, `PageFrame` is a normal page with the Funded Tape footer. The 3D scene follows the theme too: light = day, dark = night (`desk/floor/look.ts` watches `data-theme` on `<html>` and calls `FloorEngine.setLook()`; the Day / Night switch on the floor writes the same `ft-theme` setting as the footer).

**Landing:** `app/desk/page.tsx`, Funded Tape home style: accent banner (`.hero-card`), the live floor demo in a browser frame (`desk/home/FloorDemo.tsx` → `desk/floor/demo.ts`, made-up people, nothing touches the database), room tabs as topic pills, the 1→2→3 flow, the streaks banner. Product screenshots in `public/deskhq/home/` come in four looks each (`<name>-<light|dark>-<orange|green>.png`, taken 2026-12-15 from the real pages without the site top bar, with a throwaway test trader deleted afterwards); `desk/home/ThemedShot.tsx` renders all four and `desk.css` (`.dq-themed`) shows only the one matching the reader's Appearance and accent. Re-take all four when a desk screen changes. The newsletter home links here with a promo card under its banner.

## 3. Data model

All tables have RLS on. **Every rule that protects the record is enforced in the database**, not only in the UI.

| Table | Columns (core) | Rules |
|---|---|---|
| `desk_profile` | `user_id` pk → auth.users, `display_name`, `color`, `time_zone` (IANA, default from the browser at first sign-in), `last_desk`, `created_at` | Owner reads and updates. Others see the name and color only through the floor and leaderboard functions. |
| `desk_rule` | `id`, `user_id`, `text` (1–120 chars), `position`, `created_at`, `archived_at` | Owner only. At most 10 active (RULE-1). **No insert, update or archive while the owner has an open session** (RULE-3). Archived, not deleted, so old checks keep their text. |
| `desk_session` | `id`, `user_id`, `desk_no` (1–20 or null = "working, no desk", WORK-3), `trading_day` (date in the trader's time zone at start), `rules` jsonb (snapshot of the active rules at start), `started_at`, `stopped_at`, `wired` (🎧 Wired in, ROOM-8; default false, so a new session starts not wired in), `next_check_at` (WORK-9; start + 4h, then "Still working" + 2h), `nudged` (0/1 asked/2 reminded for that check), `auto_stopped`, `gate_due` (auto-stopped with trades: the check is still owed) | Unique: one open session per user, one open session per desk. Written only through RPCs. |
| `desk_trade` | `id`, `user_id`, `session_id`, `trading_day`, `pair`, `direction` (long/short), `planned`, `result` (win/loss/null), `r` (numeric > 0, null), `source` (photo/voice/text), `screenshot_path`, `transcript`, `ai_original` jsonb, `created_at` (server), `updated_at` | Insert only through `desk_log_trade` (needs an open session, LOG-2; time from the server, LOG-6). A trigger rejects any change to time, pair, direction, planned, screenshot, session or day (§5.1). **No delete policy.** Owner can update `result` and `r` only. |
| `desk_rule_check` | `session_id`, `rule_id`, `rule_text`, `kept` | Written by `desk_stop_work` only. |
| `desk_feedback` | `id`, `user_id`, `email` (the account's own, from auth.users), `kind` (bug/idea/other), `body` (1–2000), `page`, `via` (button/box), `screenshot_path`, `day`, `emailed_at`, `created_at` | Written only by `desk_send_feedback()` (signed in, at most 5 per trader per trading day). Owner reads own rows. Screenshots in the private bucket `desk-feedback` under `<user_id>/`. `/api/desk/feedback` emails each row to `FEEDBACK_TO` (default pomo651.io@gmail.com) through Resend when `RESEND_API_KEY` is set; without the key rows are only saved (`emailed_at` stays null) |
| `desk_room_message` | `id`, `room` ('meeting'), `user_id`, `body` (1–500), `created_at` | Any signed-in user reads the last 200 and posts as themselves. The meeting room and the #floor tab (ROOM-8) are the same messages; each page holds one live subscription (`deskhq/useRoomChat.ts`). |
| `desk_push_sub` | `endpoint` pk, `user_id`, `p256dh`, `auth`, `created_at` | One row per browser that turned on check-in alerts. RLS on, no policies: written by `desk_save_push()`, read and pruned (404/410) by the check-ins route with the service role. |
| `desk_ai_use` | `user_id`, `day`, `count` | Written by the AI route with the service role. |

### 3.1 Day mark and streak (DAY-*, STR-*)

Computed by SQL functions from `desk_trade`, `desk_session` and `desk_rule_check`. Nothing the client writes holds a streak (STR-3).

```
day(user, d) has trades?
  no  -> no mark (doesn't count, doesn't break)          DAY-2
  yes -> an open session on d, or one
         stopped by a missed check-in that
         still owes its check (gate_due)? -> pending     DAY-3, WORK-9
         every trade planned
         and no "Broken" answer from a session on d that has trades -> ✓ else ✗
                                                         DAY-1, STOP-4, STOP-5
current streak = ✓ days in a row back from the latest marked day (pending is skipped)
best streak    = longest run of ✓ days
```

### 3.2 RPCs (security definer, `auth.uid()` only)

| RPC | Does |
|---|---|
| `desk_start_work(desk_no int null)` | Fails if the caller has an open session (WORK-6: finish the gate first) or the desk is taken. `null` = first free desk, else last desk if free; all 20 taken → no desk (WORK-2/3). Snapshots the active rules. |
| `desk_log_trade(pair, direction, planned, source, screenshot_path, transcript, ai_original)` | Needs an open session. Normalizes and checks the pair (Family Fridge AI-T4). |
| `desk_set_result(trade_id, result, r)` | Win/Loss and R, any time (§5.1). |
| `desk_stop_work(answers jsonb)` | STOP-1: every trade of the session's day has a result and R. STOP-2: every snapshot rule answered. Writes the checks, closes the session, returns the day mark, the reason and the streak (STOP-3). |
| `desk_floor_state()` | Open sessions with desk, display name, color, avatar, today's "N of M planned" and `wired`. No money, no Win/Loss (WORK-7). |
| `desk_set_wired(on)` | 🎧 Wired in on or off for the caller's open session (ROOM-8). No open session → `not_working`. |
| `desk_still_working()` | WORK-9: next check-in 2 hours from now. No open session → `not_working`. |
| `desk_finish_check(session_id, answers)` | WORK-9: the stop gate for a session that was stopped for the caller (`gate_due`): that day's trades complete, that session's rules answered. Same result as `desk_stop_work`. |
| `desk_save_push(endpoint, p256dh, auth)` | Saves this browser's push subscription for the caller. |
| `desk_check_tick()` | **Service role only.** Every open session whose check is due moves one step: ask (at `next_check_at`), remind (+20 min), stop (+30 min; `auto_stopped`, `gate_due` if it has trades, then `realtime.send` `changed` on `desk:floor`). Returns who to notify and with what. |
| `desk_my_days(from, to)`, `desk_my_streak()` | Dashboard data. |
| `desk_leaderboard()` | Public (anon too): display name, color, current and best streak for everyone with a ✓ day (LB-1..3). Ties go to whoever reached the streak first. |

## 4. Realtime

| Channel | Kind | Payload |
|---|---|---|
| `desk:floor` | presence | `user_id`, name, color, `x`, `z`, `room`, `desk_no`, speaking |
| `desk:floor` | broadcast `move` | `user_id`, `x`, `z`, facing, ~8 times a second while walking, nothing while standing still |
| `desk:floor` | broadcast `changed` | sent after start/stop/log/wired in so everyone refetches `desk_floor_state()` |
| `desk:tea` | broadcast | WebRTC offer / answer / ICE between two `user_id`s |

Desk ownership is never taken from presence: it comes from `desk_session` through `desk_floor_state()` (the database is the referee when two people sit at once).

## 5. Phones

The office page checks for a coarse pointer and a narrow screen. Phones get three tabs, Floor / Today / #floor (WORK-2). **Floor** is the 2.5D floor watched rather than walked (`phone-floor-v2.html`): `desk/floor/PhoneFloor3D.tsx` loads the engine with `import()` and constructs it with `{ phone: true }`, which hides the trader until seated (and their floating name: the desk tag says "You"), drops the keyboard, caps drawing at 30 frames a second, halves the shadow map, shortens desk tags to "Alex 3/3", hangs a green "＋ 07" over free desks until the trader is at work, and reports taps through `onDeskTap` (a desk's screen, chair, tags or sitter) and `onCatTap`. `desk/floor/views.ts` holds the four rooms (`ROOMS`, `VIEWS`): Office 1 and Office 2 are seen from behind the chairs at `OFFICE_AZ`, Tea and Meeting at the computer's isometric angle; the camera glides between them (`setView`) and jumps to the first. The page shows them as underlined room tabs and puts the "Tap a ＋" bar over the floor. It is fed the same `desk_floor_state()` rows, floor presence and `move` broadcasts as the computer floor. Tapping a free desk calls `desk_start_work(desk_no)` (null still means "last desk or first free", used by "Start work without a desk" when all 20 are taken). **Lite floor** is `desk/floor/LiteFloor.tsx`, used when WebGL fails or the hidden setting (localStorage `dq-floor-lite` = `on`) is set. `npm run render:floor-lite` (in `site/`: `scripts/floor-lite/`, bun + Playwright with software WebGL; `PLAYWRIGHT=/path/to/playwright/index.mjs` if it isn't installed) renders, at both camera angles, the empty floor and the floor with every screen lit in both looks (`base-iso-day.webp`, `lit-office-night.webp`, …), and each character (lit by day, used in both looks) seated (with the chair), wired in and standing, plus `floor.json` (per angle, the affine map from tiles to image pixels) into `public/deskhq/lite/`; the component places lit-desk patches, people, the green ＋ and HTML name tags with that map and moves one CSS transform between the rooms. Re-run it when the floor, furniture, characters or `OFFICE_AZ` change. The ☕ Tea room joins the same `desk:tea` WebRTC call through `desk/voice/useTeaVoice.ts` (mic prompt first; a phone has no floor presence to count the room beforehand, so a newcomer who makes it 9 leaves again within 5 s); while in the call the phone tracks presence at a spot in the tea room (`teaSpot()`), so computers and phones show it standing there. 📋 Meeting opens #floor. Under the floor, Tangerine's card opens `CatChat` with `meow()` and the "At work now" list. **Today** is the At work card (Wired in, Stop work) and the day's trades. The desk pages' viewport is the device width with zoom off (the newsletter pages keep normal zoom), and phone text fields are 16px (iPhone Safari zooms into smaller focused fields). The home-screen app manifest is `/api/desk/manifest` (linked from `app/desk/layout.tsx`): "Trading Desk", Funded Tape mark icons in `public/deskhq/icons/`, `start_url` `/desk/office`. The newsletter pages have no manifest.

## 6. Testing

| What | How |
|---|---|
| Logic | `npm test` in `site/` (`tests/unit/desk/`) |
| Database rules | `site/scripts/test-deskhq-db.sh`: 45 checks (locks, no delete, RLS between traders, stop gate, day marks, streak, leaderboard, anon access, check-ins: ask / remind / still working / auto stop / owed check) in one transaction that always rolls back |
| End to end | Run on 2026-11-11 with Playwright on software WebGL against `next start`, with two test users: walk to a desk, sit, log, stop gate, ✓ and streak, phone Start work, presence between two computers, desk changes reaching the other screen (~1.6s), tea room door, voice bar, hang-up on leaving, leaderboard, journal. Test users were deleted afterwards. |
| End to end (after the move) | 2026-12-15, Playwright on software WebGL against `next start` of the FT site, two throwaway traders: signed-out redirect and public streaks, Trading Desk pill, landing floor demo, desktop office under the top bar, log a trade, Esc → stop gate → ✓ Kept + streak, journal card over the floor, dark theme, green accent, phone office/log/stop/journal, no sideways scroll at 390px. 21/21 passed, no page errors. Test users deleted afterwards. |

## 7. What Jason has to do

| Step | Why only Jason |
|---|---|
| ~~Create a Google OAuth client~~ **Done 2026-11-11.** Web client, redirect URI `https://fqgryxjuecjgelcjdvmq.supabase.co/auth/v1/callback`; Claude turned Google on in Supabase through the Management API. The secret lives only in Supabase Auth settings. | — |
| ~~Add an AI key to Vercel~~ **Done 2026-11-11.** `ANTHROPIC_API_KEY` is set in Vercel (production, preview, development, marked sensitive) and in `.env.local`. The live `/api/desk/read-trade` read a typed trade and a screenshot correctly. | — |
