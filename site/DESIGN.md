# Funded Tape public site: design guide

Applies to the public site (`app/(site)/*`, styles in `app/globals.css`). The admin (`/admin`) keeps the bustem guide in `app/admin/THEME.md`; don't mix the two.

Reference: Substack's reader pages, mainly [substack.com/explore](https://substack.com/explore) (layout, light + dark) and [substack.com/jobs](https://substack.com/jobs) (serif headlines, warm gradient hero). We borrow the feel, not the brand: no Substack logo, copy or illustrations.

## 1. Principles

| Rule | What it means here |
|---|---|
| Reading first | Serif headlines and serif article body (20px / 32px), one content column of about 680px |
| One accent | The accent colour marks the primary action, links that matter and "live" signals. Nothing else is coloured, except status tags |
| Quiet chrome | Hairline dividers (1px `--line`), no shadows except the small card lift |
| Same page in both themes | Every colour is a token. Components never hard-code hex values |

## 2. Layout

```
┌──────────────────────────────────────────────────────────────┐
│ top bar (sticky, 62px): logo · page pills · Read today's ed.  │
├──────────────────────────────────────────────────────────────┤
│  page content, centred (no rail on any page)                 │
│  inner pages 1048px · editions 680px · home 1184px           │
├──────────────────────────────────────────────────────────────┤
│ bottom bar: logo + disclaimer · page links · Appearance       │
└──────────────────────────────────────────────────────────────┘
```

- Home (`/`) follows Substack's home: a rounded accent banner (`.hero-card`, white serif title, white primary button, counters), then "This week's Top 10s": outlined pill topic filters (`.topic`, black when selected, a › button when they overflow) and a 4-column masonry of story cards (`components/WeekGrid.tsx`, `.masonry` / `.wk`, 3 / 2 / 1 columns below 1200 / 900 / 560px). A card is a light grey (`--hover`) rounded box: logo + firm, headline at 17px / 400, Why it matters in a white inset box, category tag + "#N · date". The newest #1 story is a big card spanning 2 columns with a logo cover. Home is up to 1184px wide (`--home-w`), no rail.
- Each edition (`/daily/<date>`) is one 680px column, no rail (pomo651, Dec 14, 2026): eyebrow "<day> · Top N picks", then one `.pick` row per story, **ordered by score** (the publish-time ranking snapshot; `#s-N` anchors keep the editor's numbering). A row: big orange serif rank number (44px); one firm line with logo + firm + category tag + **score ▾** (dashed underline; opens the "Why this is #N" breakdown below the row, a hidden checkbox, no JS) and, at the right end, one **source icon** per source (`.src-chip`, `components/SourceChip.tsx`: that site's own icon (X, Reddit, YouTube, Telegram, a firm's site) + ↗, opens the original in a new tab, tooltip "Post on X · @handle"); headline (SF Pro Display 22 / 700 / 28); Why it matters with an orange left rule; then **Show details ▾**, the only line under it (the story body, hidden by default, serif 17 / 27 with a grey left rule; opens by itself when the URL has `#s-N`, `components/OpenFromHash.tsx`). Daily (`/daily`) has a cover card for the latest edition, the firm × day tracker (`.tracker`, horizontal scroll with a sticky firm column on phones) and a 3-column grid of edition cards (`.ed-card`).
- No sidebar (pomo651, Dec 14, 2026; Substack home has none). The top bar (`components/SiteHeader.tsx`, `.topbar`) holds the logo, the four pages as topic-style pills (`.nav a`, black when current) and the primary button; it is as wide as home (1184px). The bottom bar (`components/SiteFooter.tsx`, `.footer`) holds the logo, the disclaimer, the page links and the theme switch. Shared logo + page list: `components/Brand.tsx`.
- Content is centred, max width 1048px (`--content-w`), via `.page` in `app/(site)/layout.tsx`. Source pages and other article pages centre their 700px column.
- Below 820px the top bar wraps: logo + button on one row, the page pills scroll sideways on the next. The bottom bar stacks into one column.
- Side gutter on phones: 16px. No horizontal page scroll.

## 3. Type

Sizes are measured from Substack's live pages (explore, jobs, a post on on.substack.com) on Dec 14, 2026. The one deliberate difference: Substack's serif is Cahuenga, its own licensed font, so we use Spectral (free) in the same places.

| Role | Font | Size / weight / line height | Substack source |
|---|---|---|---|
| Hero h1 | Spectral | clamp(34px, 4.4vw, 55px) / 400 / 1.24 | jobs hero (Cahuenga 55/400) |
| Article h1 (edition, source, inner pages) | Spectral | 32px / 600 / 36px | post title |
| Subtitle / lede | Spectral | 18px / 400 / 24px, `--muted` | post subtitle |
| Article body (source pages) | Spectral | 20px / 400 / 32px (18/29 on phones) | post body |
| Edition story details (hidden by default) | Spectral | 17px / 400 / 27px | (ours: shorter, it's the secondary text) |
| Article h2 | Spectral | 27.5px / 600 / 32px | post h3 |
| Section h2 | Spectral | 24px / 500 / 30px | explore h4 (Cahuenga 24/500) |
| Card title, story headline | SF Pro Display (`--display`) | 20px / 700 / 24px | explore / jobs cards |
| Feed post title | System sans | 17px / 600 / 24px | explore feed |
| UI body copy | System sans | 15px / 400 / 1.4 | feed preview text |
| Hero paragraph, page intro | System sans | 17px / 400 / 23px | jobs copy |
| Nav pill | System sans | 15px / 500 / 20px (active 600) | home topic pills |
| Button | System sans | 15px / 600 / 20px | "Start publishing" |
| Chip, tab, meta (name · time), card text | System sans | 13px / 600 or 400 / 20px | explore chips, bylines |
| Small byline, date | System sans | 11px / 500 / 20px | SF Compact 11/500 |
| Eyebrow | System sans | 12px / 600, uppercase, 0.14em tracking, `--accent-ink` | (ours) |

Rule of thumb: small UI text uses a fixed 20px line height, as Substack does; only long reading text uses a ratio. Spectral is loaded with `next/font/google` (self-hosted at build, no runtime request to Google).

## 4. Colour tokens

Set on `<html>` by two attributes: `data-theme` (`light` | `dark`) and `data-accent` (`green` | `orange`).

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#ffffff` | `#151617` | page |
| `--surface` | `#ffffff` | `#1c1d1f` | cards |
| `--surface-2` | `#f0f0f0` | `#2a2b2d` | secondary button, hover, chips |
| `--line` | `#e6e6e6` | `#2e3033` | hairlines |
| `--text` | `#363737` | `#ececec` | body |
| `--heading` | `#1f2020` | `#ffffff` | headlines |
| `--muted` | `#757575` | `#a3a3a3` | meta |
| `--faint` | `#929292` | `#7c7c7c` | captions |

| Accent | `--accent` (fills) | `--accent-ink` (text, light / dark) |
|---|---|---|
| orange (Substack, **default**) | `#ff6719` | `#e8590c` / `#ff7a33` |
| green (previous brand) | `#17705f` | `#17705f` / `#3cb393` |

`--accent-soft` is the accent at 12% (light) or 18% (dark). Status pairs (`--warn-*`, `--bad-*`, `--info-*`) have their own light/dark values in `globals.css`.

## 5. Components

| Component | Spec |
|---|---|
| Primary button `.btn.primary` | accent fill, white text, radius 8px, 15px/600, 10px 18px padding |
| Secondary button `.btn` | `--surface-2` fill, no border, same size |
| Pill chip `.chip` | radius 8px, 13px/600, `--surface-2`; selected = `--text` fill + `--bg` text (Explore's "All") |
| Soft pill `.pill-soft` | accent-soft fill, accent-ink text (Substack's "Subscribe") |
| Card `.card` | `--surface`, 1px `--line`, radius 12px, 24px padding |
| Post row `.post` | 40px round logo, name · time, title, category tag (edition pages) |
| Logo `<Logo>` (`.avatar`) | The firm's or source's own site icon on a white circle with a hairline, served by `/api/logo?d=<domain>` (favicon, cached 30 days). The domain comes from `lib/logos.ts`: firm name → official site, else the source URL (help.topstep.com → topstep.com), else the account name on X / Reddit / Telegram (x.com/E8Markets → e8markets.com). Unknown or no icon → the first letter on `--accent-soft`. Used on the home cards, Top sources, the Sources table and each source page |
| Home banner `.hero-card` | rounded 16px accent card with a soft white highlight, white serif title, white primary button + white-outline ghost button (Substack home banner) |
| Topic pill `.topic` | radius 999px, 15px / 500, hairline outline on `--surface`; selected = `--heading` fill + `--bg` text; count in `--faint` |
| Story card `.wk` | `--hover` fill, radius 16px, 16px padding; big variant spans 2 columns with a logo cover |

## 6. Theme + accent switch

- Bottom bar, right side: **Appearance** = Auto / Light / Dark (Substack's settings choice), with two colour dots right beside it for the **accent** (Orange default, Green).
- Defaults: Auto + Orange. Saved in `localStorage` (`ft-theme`, `ft-accent`). A tiny inline script sets the attributes before first paint so there is no flash.
- URL override for sharing a comparison: `?theme=dark&accent=orange` (also saved).

## 7. Trading Desk (`/desk`)

Added Dec 15, 2026, when DeskHQ moved in (docs/desk/ARCHITECTURE.md §0). The desk is an app, not a reading page, so it keeps its own layouts (floor, side panel, sheets, phone tab bar) but takes all colour and type from this guide.

| Rule | What it means on the desk |
|---|---|
| Tokens only | `app/desk/desk.css` maps its `--dq-*` names to this site's tokens (`--dq-primary` = `--accent`, `--dq-ink` = `--heading`, `--dq-sunk` = `--surface-2`, social = `--info-*`, status = `--ok-*` / `--bad-*` / `--warn-*`). So the Appearance and accent switches apply to the desk too. `--ok-bg` / `--ok-ink` were added to `globals.css` for ✓ marks |
| Shell | The site top bar on every desk page, with a **Trading Desk** pill (in `NAV`). Plain desk pages (landing, sign in, Me, phone pages) end with the site footer. The office floor fills the window below the 62px top bar, with no footer |
| Type | Page and sheet titles in Spectral (32/600, sheets 24/600); section h2 Spectral 24/500; numbers in the sans at 700, tabular; eyebrows as on the site |
| Buttons | `.dq-btn` = the site's `.btn` (8px radius, `--surface-2`); primary = accent fill. Segmented controls look like the Appearance switch (`.seg`). Page pills look like topic pills |
| Icons | Line icons in the tab bars (`desk/components/Nav.tsx`). No emoji in buttons, tabs or headings. Emoji stay only inside the rooms' own world: 🐱 Tangerine, ☕ tea room, 📋 meeting room, 🎧 Wired in |
| Status | Word + symbol + colour, never colour alone: PLANNED stamp, ✓ Kept / ✗ Broke, ✓ / ✗ days |
| 3D floor | The trading hall (since 2026-12-15, concept B of `docs/desk/office-concepts/`): two-screen desks with live candle charts, a market wall on the left (8 chart screens, a ticker that only says which markets are open plus house rules, Tokyo / London / New York clocks with an open lamp), server racks, the glass ☕ tea room (voice) and 📋 meeting room. **Look follows the site theme**: light = day (oak floor, white desks, warm light), dark = night (dark tiles, dark desks, blue screen glow, warm lamps in the rooms). Screens show dark charts in both. Colours live in `LOOKS` in `desk/floor/engine.ts`; `FloorEngine.setLook()` switches live. A **Day / Night** switch over the floor (`desk/components/LookSwitch.tsx`; top right on a computer, bottom right of the floor on a phone) sets the site's Light / Dark, so panels and floor never disagree. No prices anywhere on the floor (no market data, no signals). Name tags stay dark pills in both looks |
| Landing | Home style: `.hero-card` banner, live floor in a browser frame, topic-pill room tabs, grey rounded cards, a second accent banner for streaks. Product screenshots must match the reader's look: one picture per theme × accent (`desk/home/ThemedShot.tsx`), taken without the site top bar |
| Phone | Desk pages can't be pinch-zoomed (only under `/desk`), inputs are 16px, the bottom tab bar holds the accent + (Log trade) |
