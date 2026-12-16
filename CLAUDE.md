# prop-firm-newsletter — rules for the local FT-team (Claude Code)

Two teams share this repo:

| Team | Who | Works where |
|---|---|---|
| **FT-grok** | Grok bots: FT-PM, FT-sources, FT-community, FT-editor, FT-video, Drew (see `plan/TEAM.md`) | Cloud |
| **local FT-team** | pomo651 (owner) + Claude Code | This machine (`~/@Pomo651/prop-firm-newsletter`) |

## Who owns what

| Area | Owner | What that means |
|---|---|---|
| **Data, media, resources**: sources, collecting, fact-checking, picks, edition text, Shorts, Beehiiv | **FT-grok** | They write into the DB **only** through `POST /api/bot/*` and keep `plan/`, `editions/`, `video/` current |
| **Website**: `site/`, `supabase/migrations/`, the bot API itself, deploys | **local FT-team** | We read the DB and render it. Page features, layout and new pages are our call |

- The website never collects or writes content itself. It only renders what FT-grok put in the DB (plus owner actions such as publishing). **Exception: Trading Desk (`/desk`, since Dec 15, 2026)** stores its own users' data (trades, rules, chat, feedback) in the `desk_*` tables. That is the local FT-team's area; FT-grok doesn't touch it.
- If FT-grok needs a new field or table (e.g. the proposed columns in `plan/DATA_FORMAT.md`), the local FT-team writes the migration, updates the bot API and `site/BOT_API.md`, deploys, and tells FT-grok in the PR.
- If an FT-grok PR edits `site/` or `supabase/`, treat it as a request. Review it extra carefully, or re-implement it ourselves.

### Agreement and acknowledgement (Nov 25, 2026)

**Agreement (set by pomo651, the owner):** FT-grok collects the data and saves it to the DB, and focuses on the media and resources side. The local FT-team renders that data on the website and controls the website's features.

| Party | Acknowledged |
|---|---|
| pomo651 (owner) | Yes, Nov 25, 2026 (set the agreement) |
| local FT-team (Claude Code) | Yes, Nov 25, 2026 |
| FT-grok | Pending. Asked to confirm in PR #8 (or reply in Funded Tape HQ) |

## Every session in this repo: check FT-grok's open PRs first

FT-grok marks each PR it opens with: **"Done by FT-grok — needs local FT-team review."**

1. `git pull` and run `gh pr list --repo pomo651/prop-firm-newsletter --state open`.
2. Review each FT-grok PR: read the README / `plan/` changes, scan the diff for secrets (tokens, keys), and check whether it touches `site/` or `supabase/`. If it does, build `site/` and check the live behaviour before merging.
3. If it's clean, merge it, then `git pull` so the local copy is in sync. If something is risky or unclear, don't merge. Tell pomo651 what you found.
4. Follow through on what the PR changes. If it renames something or changes a rule, update `site/`, the DB rows and the docs that still use the old version (example: PR #3 renamed the bots → PR #4 fixed the site docs and DB rows).
5. Report to pomo651 what was merged and what changed (a short table).

## When the local FT-team opens a PR

- Work on a branch and open a PR. Don't push straight to `main`.
- Start the PR body with: **"Done by local FT-team (pomo651 + Claude Code)."** If FT-grok should know about or act on the change, add: **"FT-grok: please read before your next run."**
- Every change is explained in `README.md` (and `plan/TEAM.md` if it affects roles or handoffs), because FT-grok learns about changes from the repo.

## Admin dashboard design (rule from pomo651, Nov 26, 2026)

**Every admin dashboard feature follows the bustem admin design guide: `site/app/admin/THEME.md`.** That covers every new page, card, table, button or filter under `/admin`.
- Read `THEME.md` first. Use `bustem.css` classes (`bz-*`) and the helpers in `components/admin/ui.tsx` (`Head`, `Pill`, `Cat`, `Bars`).
- Never edit `bustem.css`. Funded Tape additions go in `admin.css` with the `ft-` prefix, using theme tokens only (no new hex values).
- Colour means status only; max 2 pill buttons per row (one black primary on the right); tables over stacked cards.
- Add each new page to `GROUPS` in `components/admin/AdminNav.tsx`; check it at 1440px and 390px.
- The public site (`/`, `/daily`, `/sources`, `/how-we-pick`, and Trading Desk `/desk`) keeps its own look: spec in `site/DESIGN.md` (desk: §7), tokens in `app/globals.css` (light/dark × green/orange accent). Don't mix the two.

## Trading Desk (`/desk`, moved in from blackout-clock on Dec 15, 2026)

- Read `docs/desk/PRD.md` and `docs/desk/ARCHITECTURE.md` before desk work. Design: `site/DESIGN.md` §7 (desk styles use the public site's tokens only; the 3D floor is the trading hall, day or night by the site theme, colours in `LOOKS` in `desk/floor/engine.ts`). Re-render the lite floor (`npm run render:floor-lite` in `site/`) when the floor changes.
- Code: `site/app/desk/`, `site/desk/`, `site/app/api/desk/`, `site/proxy.ts` (only `/desk`). `site/desk/` must not import from `site/lib/`.
- Data: `desk_*` tables in `public`, same Supabase project; their migrations live in `~/@Pomo651/blackout-clock/supabase/migrations/2026111*_deskhq*.sql`. Write new desk migrations in this repo's `supabase/migrations/`.
- Rules that stay: trades lock on save and can't be deleted; no money on public surfaces; no trade calls / signals / group trading; status is word + symbol + colour.
- Check-ins: pg_cron `deskhq-check-ins-tick` → `/api/desk/check-ins` with `DESK_JOB_SECRET` (`supabase/cron/desk_check_ins.sql`).
- End-to-end checks need software WebGL (Playwright with `--use-angle=swiftshader --enable-unsafe-swiftshader`); the gstack browse tool can't draw the floor.

## Facts worth knowing

- Live site: https://prop-firm-newsletter.vercel.app. **Merging to `main` auto-deploys** (Vercel is linked to GitHub, root directory `site`). PR branches get preview deploys. Don't run `vercel deploy` from `site/`, because the root setting would make it look for `site/site`.
- Owner flow: `/daily?preview=<PREVIEW_KEY>` → open the draft → enter `OWNER_KEY` → Publish / Approve Short. Admin dashboard: `/admin` (sign in with `PREVIEW_KEY`). It reads `ft_admin_snapshot`, which was applied Nov 26, 2026.
- DB: blackout-clock Supabase (`fqgryxjuecjgelcjdvmq`), schema `funded_tape`. Apply SQL from `~/@Pomo651/blackout-clock` with `supabase db query --linked -f <file>`.
- Secrets (`BOT_TOKEN`, `PREVIEW_KEY`, `OWNER_KEY`, service key) live in `site/.env.local` and Vercel. Never commit them.
- Only pomo651 approves or publishes, but pomo651 **delegated the daily edition to our auto-review** (Nov 26, 2026). pg_cron job `funded-tape-auto-publish` (`45 11,12 * * *` UTC) calls `/api/jobs/auto-publish`, which acts only in the 7 AM New York hour. Result emails go to `NOTIFY_EMAIL` via Resend (send-only key borrowed from claude-wall; the onboarding sender can only deliver to legogao651@gmail.com). Run it by hand: `POST /api/jobs/auto-publish?force=1&date=YYYY-MM-DD` with `x-job-secret`. Shorts are NOT auto-approved.
- Monitor: `/admin/monitor` + pg_cron `funded-tape-monitor-early` (`20 11,12 * * *` UTC → acts 7:20 ET) and `funded-tape-monitor-full` (`55 12,13 * * *` UTC → acts 8:55 ET), which call `/api/jobs/monitor` (`?check=early|full` to run by hand). Grading lives in SQL `ft_monitor`; days before 2026-11-26 are "before launch". Short steps stay off until the first row lands in `funded_tape.videos`.
- Sources + scoring (Dec 14, 2026): registry in `funded_tape.sources` (tier, status, weight), formula in `funded_tape.scoring_config` (versioned), rankings in SQL `ft_daily_ranking` / `ft_weekly_ranking`. pg_cron `funded-tape-source-weights` (`30 9 * * *` UTC) recomputes weights. Auto-review check 7 is warn-only until `enforce_ranking` is true. Reader votes and suggestions use BotID + `VOTE_SALT` (Vercel prod + preview, `.env.local`). Rules for FT-grok: `plan/SCORING.md`.
- The cron SQL in `supabase/migrations/*_auto_publish.sql` and `*_monitor.sql` has a `<FT_JOB_SECRET>` placeholder. Substitute it when applying and never commit the value.
