# Trading Desk: Product Requirements Document

| | |
|---|---|
| **Product** | Trading Desk (working name): a virtual trading floor for independent traders. You go to your desk to start trading, log every trade as it happens, and leave the desk to stop. Every trade is marked planned or not, and days you trade by your own rules build a public streak. |
| **Doc owner** | Jason |
| **Status** | Scope, floor and engineering decided 2026-11-11. Jason accepted every open proposal and every Claude default ("后面都按照你的先往下做"). Engineering: [ARCHITECTURE.md](ARCHITECTURE.md). v1 built 2026-11-11 (code in `app/(deskhq)/`, `deskhq/`; database migration `20261111200000_deskhq.sql`). Google sign-in on since 2026-11-11. The UI is in English (Jason 2026-11-11; it was Chinese, like the floor prototype) and in the Kids Map style (Jason 2026-11-11): white app, green `#0b7a5e` for "go", purple for the social rooms, rounded cards, pill tabs, a bottom tab bar with a green + (Log trade) in the middle. On a computer the office is a floating panel over the floor, as Kids Map floats its panel over the map. FLOOR-8 done 2026-11-11: 13 Kenney Mini Characters (picked on `/me`) with their idle/walk/sit animations, Kenney desk chairs recolored to style A; tables, monitors and trees stay the prototype's, which already match style A. AI read on since 2026-11-11 (Anthropic key in Vercel). |
| **Last updated** | 2026-12-15 |
| **Moved (2026-12-15)** | DeskHQ became **Trading Desk** inside the Funded Tape site (`prop-firm-newsletter/site`, under `/desk`). Read every path in this doc with `/desk` in front: `/office` is `/desk/office`, `/leaderboard` is **`/desk/streaks`**, `/me` is `/desk/me`. The look is now Funded Tape's (site/DESIGN.md §7): the "Kids Map style" and green "go" colour described below were replaced by the site's tokens, with light/dark and the orange (default) or green accent; emoji were dropped from buttons, tabs and headings (rooms, the cat and 🎧 Wired in keep theirs). Rules, logging, the stop gate, streaks and the floor are unchanged. Engineering: [ARCHITECTURE.md](ARCHITECTURE.md) §0. |
| **Lives at** | `/desk` on the Funded Tape site (https://prop-firm-newsletter.vercel.app/desk), since 2026-12-15. Before: the root `/` of the blackout-clock repo, whose old URLs now redirect here. |
| **Reference** | Family Fridge Trades: `~/@Pomo651/family-fridge/docs/product/trades/PRD.md`. Logging and the dashboard follow it. **No code is shared:** Family Fridge is React Native; Trading Desk is this Next.js app. |

---

## 1. Summary

A trader who works alone at home has no office, no colleagues and nobody who sees whether they kept their plan. Trading Desk gives them:

1. A **2.5D trading floor** with 20 desks. On a computer you walk your avatar to a free desk to start trading. On a phone you watch the same floor and tap a free desk.
2. **Trade logging like Family Fridge**: screenshot, voice or type. You log at the moment of the trade, and the log time is the server's time and can't be changed. **Planned or not** is the main mark. Afterwards only **Win/Loss** and **R** can be edited.
3. **Stop trading** only when every trade of the day is complete and you've checked your own rules.
4. A **day check**: every trade planned and no rule broken. Checks in a row make a **streak**.
5. **Your dashboard**: Day and Month views like the Fridge, plus results.
6. A **public streak leaderboard**.
7. **Public rooms**: a tea room and a meeting room.

What we reward is discipline (planned trades, rules kept), not profit.

## 2. Goals, non-goals, anti-goals

### 2.1 Goals

| # | Goal |
|---|---|
| G1 | Logging a trade takes one "+" tap, one screenshot or sentence, and one save, the same as Family Fridge. |
| G2 | "Planned or not" is visible on every trade, everywhere a trade is shown. |
| G3 | A trade can't be logged late and its time can't be edited. The record shows what you decided at the time. |
| G4 | The streak is the one number that matters: consecutive trading days, all planned, no rule broken. |
| G5 | Sitting down and leaving the desk feel like starting and ending a work day. |

### 2.2 Non-goals (v1)

- Broker or platform connections, read APIs, or importing trades. **Users log their own trades.**
- Prices, entry/exit, lot size, P&L in money.
- A profit leaderboard, or showing money anywhere public.
- Trade calls, signals, copy trading or group trading (§10).
- Native iOS/Android apps. The phone experience is the web app.

### 2.3 Anti-goals: failure even if it "works"

- A trade's time, pair, direction or planned mark changes after it's saved.
- A trade logged after the fact (outside a work session) counts toward a streak.
- Deleting a bad trade restores a broken day.
- The leaderboard rewards whoever takes the most risk.

## 3. Core terms

| Term | Meaning |
|---|---|
| **Work session** | The time between **Start work** and **Stop work**. You can only log new trades during a session. |
| **Trading day** | A calendar date in the trader's own time zone (set in settings). A day with no trades doesn't exist for streak purposes. |
| **Planned trade** | The trader says it was in their plan before they entered. Chosen when the trade is logged and locked after that. |
| **Rules** | The trader's own list of rules (for example "Max 3 trades", "Stop by 11:30 ET", "No trading in the first 5 minutes"). |
| **Day check ✓** | A trading day where every trade was planned and every rule was kept. |
| **Streak** | The number of trading days in a row with a ✓. Days without trades are skipped: they don't add to it and don't break it. |

## 4. Working: start and stop

| ID | Requirement | Priority |
|---|---|---|
| WORK-1 | **Computer:** the trader walks their avatar (arrow keys) to a **free desk** on the floor and starts work there. The detailed design (how sitting down works, what the desk shows) is in the 2.5D floor doc. | P0 |
| WORK-2 | **Phone:** no floor walking (Jason 2026-11-12, `docs/deskhq/phone-floor-v2.html`, which replaced the same day's swipe version and before it the 2D seat map). The Floor tab shows the **2.5D floor** one room at a time, picked from underlined room tabs under the Floor / Today / #floor pills: **🖥 Office 1** (desks 01–05, 11–15), **🖥 Office 2** (06–10, 16–20), **☕ Tea**, **📋 Meeting** (a badge counts the people inside the two rooms). No swiping. The offices are seen from behind the chairs, turned a little, so each table runs across the screen; the rooms keep the computer's angle. It opens on the office with the trader's desk (or last desk). People sit at their desks with their screens lit, a short tag ("Alex 3/3"), headphones when wired in. Until the trader is at work, every free desk shows a green **＋ 07** and a dark bar on top of the floor says **👆 Tap a green ＋ to start work**; at work it says "You're at desk 07". Tapping a free desk opens "Desk 09 · Next to Maya" with **Start work here**; tapping a taken desk shows who sits there and their planned count. ☕ Tea shows who is in the room, then **🎙 Turn mic on and go in** (mic prompt first); 📋 Meeting shows who is in, today's topic and **Open the chat**. The office has three tabs: 🏢 Floor / 📋 Today / 💬 #floor. If all 20 desks are taken, **Start work without a desk** (WORK-3). The trader's desk shows on the 3D floor for everyone, the same as sitting down on a computer. | P0 |
| WORK-3 | The floor has **20 desks**. A desk is taken by one trader at a time. If all 20 are taken, the trader can still start work on the phone, and the floor shows them as "working, no desk". | P0 |
| WORK-4 | A session is shared across devices: start on the computer, log on the phone, stop on either. | P0 |
| WORK-5 | Stopping work runs the **stop gate** (§6). The trader can't stop until it's complete. | P0 |
| WORK-6 | A session is never closed by the clock (a trader may work 23:00–02:00). A forgotten session is ended by the check-ins (WORK-9). Replaced 2026-11-12: before, a forgotten session stayed open and blocked its desk until the trader came back (Lego GG sat at desk 16 for 14 hours). | P1 |
| WORK-7 | On the floor, a working trader's desk is lit and shows their name and today's planned count ("2 of 2 planned"). No money and no Win/Loss are shown publicly. | P0 |
| WORK-9 | **Check-ins** (Jason 2026-11-12, `docs/deskhq/stale-session-options.html`). The same for everyone: **4 hours** after Start work we ask "Still at your desk?", as a prompt in any open Trading Desk page and a notification (Web Push; on an iPhone only from the home-screen app). **Still working** moves the next ask **2 hours** later. No answer: a second nudge at **+20 min** ("stopping work in 10 minutes"), and at **+30 min** work stops for them and the desk is free. The longer the day, the more the words talk about rest and family. A session stopped this way with **no trades** is a normal day with no trades (DAY-2). With **trades**, the day stays **pending** until the trader finishes that session's check (trades complete + rules, from the Today panel); they can start work again before that. Starting work asks the browser for notification permission (browsers don't allow it on by default); "🔔 Turn on check-in alerts" in the At work card asks again. Without permission the trader only sees the in-app prompt, and work still stops after 30 minutes without an answer. Email reminders wait for a sending domain (Jason 2026-11-12: option 1). | P0 |
| WORK-8 | **A working trader can't leave their desk.** While seated, movement keys do nothing; the only way up is Stop work (the stop gate, §6). Decided by Jason 2026-11-11. | P0 |

### 4.1 The floor (decided 2026-11-11)

Design record: `docs/deskhq/floor-2.5d.html` (five open-source options ranked; option 1 chosen) and `docs/deskhq/floor-styles.html` (three looks; style A chosen). Playable prototype: `docs/deskhq/floor-demo/glass-demo.html`. The build must match the prototype.

| ID | Requirement | Priority |
|---|---|---|
| FLOOR-1 | **Tech:** three.js through React Three Fiber, with a fixed **orthographic isometric camera** showing the whole floor on one screen (no scrolling or zoom). Real 3D underneath, so occlusion, lights and sitting come from the engine. SkyOffice (Phaser, MIT) is the reference product for interactions. | P0 |
| FLOOR-2 | **Map:** 20 × 14 tiles. Tea room (top left) and meeting room (top right) behind glass, with one 2-tile door each and the room name written on the back wall ("☕ TEA ROOM", "📋 MEETING ROOM"); the trading floor below holds **4 long oak tables × 5 seats = 20 desks** (desks 01–20, numbers on dark tags), a standing Streak board display in the middle (turned to the camera, the top three printed on its screen), and the entrance at the bottom. | P0 |
| FLOOR-3 | **Look:** since 2026-12-15 the trading hall (see "Floor look" in §13 and `site/DESIGN.md` §7). Before that, style A: warm sand office carpet tiles on the trading floor and meeting room, oak planks in the tea room, light oak tables, black office chairs, warm white light. Walls between rooms are **large glass panes** (one pane spans 4–6 tiles) with a dark frame; the left outer wall is floor-to-ceiling glass. Trees in white planters. | P0 |
| FLOOR-4 | **Doors are obvious:** a 2-tile open doorway with a dark frame taller than the glass and a door mat, no sign (the room names are on the wall; Jason 2026-11-12, `docs/deskhq/floor-ui-options.html`). Name tags over people are dark too. Rooms connect only through doors. | P0 |
| FLOOR-5 | **Movement follows the screen** (Jason 2026-11-11): ↑ / W walks straight up the screen, ↓ down, ← left, → right; two keys walk diagonally. Walking is free (not tile by tile), about 3 tiles a second. Collisions still use the tile grid: walls, tables, trees, occupied chairs and the cat block, and the avatar slides along what blocks it. Movement is split into small sub-steps so a lag spike can never carry the avatar through a wall. | P0 |
| FLOOR-6 | **Sitting down:** standing on a free desk's chair tile shows "Press Enter to start work · desk 07"; Enter seats the avatar, lights the desk (screen glow + warm light), shows "name · 0/0 planned" above it and starts the work session (WORK-1). Esc starts Stop work (the stop gate, §6) and stands the avatar up when the gate completes. A taken desk shows "Desk 07 is taken: Alex". | P0 |
| FLOOR-7 | **Your desk:** the trader's last desk (or the first free one) has a bobbing marker above it until they sit. | P1 |
| FLOOR-8 | **Characters:** jointed avatars that walk (arms and legs swing), idle (breathe, look around) and type while seated. The build swaps the prototype's primitives for CC0 models (Kenney Furniture Kit / Mini Characters) or equivalents. | P0 |
| FLOOR-9 | **Office cat (Tangerine):** a cat wanders the floor and rooms on its own (walks, sits, sways its tail, sometimes comes to the trader). Next to it, **T** or clicking it opens a chat; the cat walks over, sits facing the trader, and **only ever answers in meows** ("Meow?", "Meow meow meow!!", "Purrrr~"…). No AI. The chat closes on Esc, ×, or when the trader walks away. The trader can't walk through the cat. | P1 |
| FLOOR-10 | **Phone:** the 2.5D floor is loaded on phones too, watched rather than walked (WORK-2): no avatar until the trader sits, no keys, taps pick desks, at most 30 frames a second and smaller shadows. A phone in the tea room call stands at a spot in the tea room, so everyone sees it there. **Lite floor** (option B of `docs/deskhq/phone-floor-people-options.html`): the same rooms as pictures rendered by the engine (`npm run render:floor-lite`, `public/deskhq/lite/`), with the same ＋ and tags: no WebGL, nothing moves. A phone that can't run WebGL gets it. Its on/off switch is **hidden** until users ask for it (Jason 2026-11-12); the setting (`dq-floor-lite`) still works. The Trading Desk pages are always the phone's width and can't be pinch-zoomed, and phone text fields are 16px so iPhone Safari never zooms into them (Tangerine's chat focuses itself). Tangerine is a card under the floor (and tappable on the 3D floor) that opens the same meow chat. | P0 |
| FLOOR-11 | **Small computer windows** (Jason 2026-11-12, option A + D of `docs/deskhq/small-window-options.html`): the floor's size depends on the width the side panel leaves, so the panel folds into a 64px rail (» + people at work, then the tabs and the green +). Windows under **1200px** wide open with it folded; opened there, the panel floats over the floor without shrinking it, and folds again when a page opens. At 1200px and wider it opens by default, and a folded panel (« in the green banner) is remembered in this browser. Under 760px, or on a touch screen, the phone office (FLOOR-10). | P1 |

## 5. Logging a trade

Logging follows Family Fridge Trades §4, with the differences marked **Trading Desk**.

| ID | Requirement | Priority |
|---|---|---|
| LOG-1 | The "+" button opens **Log a trade**: Screenshot (hero), Voice (hero), "Type instead". Caption: "The time is saved as now. You can add the result later." | P0 |
| LOG-2 | **Trading Desk:** "+" only works **during a work session**. Outside a session it shows "Start work to log a trade". | P0 |
| LOG-3 | **Screenshot:** the backend AI reads the pair and direction. **Voice:** the transcript fills pair, direction and planned ("Long NQ, planned"). **Type:** an empty form. The AI never guesses "planned" from a screenshot. AI-filled fields are labeled "AI read · check it" until saved, and the AI's original values are stored. | P0 |
| LOG-4 | Confirm screen: the screenshot (if any), **Pair**, **Direction** (Long / Short), the big **Planned trade** card ("It was in your plan before you entered"), **Result · fill in later** (Win / Loss, neither selected), and **R · fill in later**. | P0 |
| LOG-5 | Pair and direction are required to save. Planned defaults to **off** unless the voice transcript says "planned". Pair rules follow Family Fridge AI-T4 (uppercased, 2–12 characters, futures roots like `NQ` pass). | P0 |
| LOG-6 | **Log time = save time**, set by the server. It can't be edited, backdated or logged for another day. | P0 |
| LOG-7 | If the AI fails or the daily AI limit is reached, the form opens empty ("You can still type it in"). Logging never waits on the AI. | P0 |

### 5.1 What can change after saving

| Field | After saving |
|---|---|
| Time, pair, direction, **planned**, screenshot | **Locked.** Nobody can change them, including the trader. Enforced on the backend. |
| **Win / Loss** | Editable by the trader at any time. Tapping the selected side again clears it. |
| **R** | Editable by the trader at any time. Entered as a size (for example `2` or `0.5`). A Loss shows it as negative (−1R). |
| Delete | **Not allowed.** A logged trade stays. Otherwise a non-planned trade could be deleted to save the day. |

## 6. The stop gate

Before **Stop work** completes, the trader must finish two steps.

| ID | Requirement | Priority |
|---|---|---|
| STOP-1 | **Complete today's trades:** every trade logged today has Win/Loss and R. The gate lists the missing ones and lets the trader fill them in right there. | P0 |
| STOP-2 | **Check your rules:** each of the trader's rules is shown with **Kept** / **Broken**. Every rule needs an answer. | P0 |
| STOP-3 | The gate then shows the result for today: **✓ Day kept** (every trade planned and every rule kept) or **✗ Day broken** (with the reason: "1 trade not planned" or "Broke: Max 3 trades"), and the streak after today. | P0 |
| STOP-4 | If the trader starts and stops more than once on the same day, the rules are checked at every stop. One broken rule or one non-planned trade makes the whole day ✗. | P0 |
| STOP-5 | A session with no trades skips step 1, and its rule answers don't count (§7.1). | P0 |

## 7. Day check and streaks

### 7.1 Day check

| ID | Requirement | Priority |
|---|---|---|
| DAY-1 | A trading day with at least one trade gets **✓** when every trade that day was planned **and** no rule was marked Broken at any stop that day. Otherwise it gets **✗**. | P0 |
| DAY-2 | A day with **no trades** gets no mark: it doesn't count and doesn't break the streak, even if the trader started work. | P0 |
| DAY-3 | A day is final when its last session is stopped. A day with a session still open, or one stopped by a missed check-in that still owes its check (WORK-9), shows as **pending** until the check is done. | P1 |

### 7.2 Streak

| ID | Requirement | Priority |
|---|---|---|
| STR-1 | **Current streak** = the number of ✓ days in a row, counting back from the most recent trading day and skipping days without trades. A ✗ day resets it to 0. | P0 |
| STR-2 | **Best streak** = the longest streak ever. | P0 |
| STR-3 | Both are computed on the backend from the trades and the gate answers, never stored as a number the client can write. | P0 |

## 8. Rules

| ID | Requirement | Priority |
|---|---|---|
| RULE-1 | The trader writes their own rules: short text, up to 10. | P0 |
| RULE-2 | A new trader starts with no rules and is prompted to add at least one before their first session. With no rules, the day check is based on planned trades only. | P1 |
| RULE-3 | Rules can't be changed **during** a session. Changes apply from the next session. | P0 |
| RULE-4 | Rules are private. The leaderboard shows the streak, not the rules. | P0 |

## 9. Rooms

| ID | Requirement | Priority |
|---|---|---|
| ROOM-1 | Besides the trading floor, there are two public rooms: a **tea room** and a **meeting room**. | P0 |
| ROOM-2 | Rooms are reached on foot through their doors (FLOOR-4). On a phone they are cards: the tea room card asks for the mic the same way (ROOM-3) and shows the voice bar with Mute and Leave; the meeting room card opens #floor. | P0 |
| ROOM-3 | **Tea room = voice chat** (Jason 2026-11-11). Walking into the tea room means you came to talk: at the door the trader is asked to turn on their microphone ("Turn mic on and go in" / "Not now"). No mic, no entry: without permission the avatar stays outside. **Audio only, no camera**, like a Hangouts audio call. Everyone in the tea room hears everyone else in it. | P0 |
| ROOM-4 | Inside the tea room a voice bar shows "Tea room · N talking" with your mic level, and a ring under each avatar lights up while that person speaks. Walking out disconnects the voice automatically. | P0 |
| ROOM-5 | A **mute** button in the voice bar (as in Hangouts). | P1 |
| ROOM-7 | The tea room holds **at most 8 people** (browser-to-browser voice, ARCHITECTURE.md §1). A 9th sees "The tea room is full · 8/8" at the door. | P0 |
| ROOM-6 | **Meeting room = text chat plus a daily topic** (Jason accepted 2026-11-11). Walking in opens the room chat (last 200 messages, everyone signed in). The room's screen shows one discussion topic per day, picked from a fixed list. No voice in the meeting room. | P1 |
| ROOM-8 | **#floor + 🎧 Wired in** (Jason 2026-11-11, design A + C in `docs/deskhq/chat-designs.html`). **#floor** is one public chat for everyone, the same messages as the meeting room (ROOM-6); anyone signed in can read and post, at work or not. The side panel (and the phone office) has two tabs, **📋 Today / 💬 #floor**; #floor shows an unread count while closed. A new message pops as a **bubble over the sender's avatar** on the floor for 5 seconds. The rule line "No trade calls or signals" sits above the input (COM-1). **Wired in** is a purple call-to-action button in the At work card, only while working; starting work does **not** turn it on. Wired in: the #floor tab is muted (🔕) and can't be opened, no unread count, no bubbles over people, the meeting room chat stays closed, and the avatar wears **headphones** for everyone, with "🎧 Wired in" next to the name in "At work now". Tap again to come back. It belongs to the session, so Stop work ends it. | P1 |

## 10. Community rules

| ID | Requirement | Priority |
|---|---|---|
| COM-1 | Stated clearly in the product (rooms and sign-up): **no trade calls or signals, no copy trading, no group or coordinated trading.** Everyone trades their own account and their own plan. Trading Desk isn't investment advice. | P0 |
| COM-2 | Public surfaces never show money. | P0 |

## 11. Dashboard

Follows Family Fridge Trades §5, for the trader's own trades only.

| ID | Requirement | Priority |
|---|---|---|
| DASH-1 | **Day view:** the day's trades newest first, each with its PLANNED / NOT PLANNED stamp, pair, Long/Short, time, Win/Loss and R. The day's mark (✓ / ✗ / none) and reason at the top. ‹ › to move between days. | P0 |
| DASH-2 | **Month view:** "Planned this month: **23** of 28", a bar, and a calendar with one dot per trade (● planned, ○ not planned) and the day's ✓ / ✗. Tapping a day opens it in Day view. | P0 |
| DASH-3 | **Results:** for the day and the month: number of trades, Win/Loss count, total R. *(Trading Desk adds this; the Fridge has no results.)* | P0 |
| DASH-4 | **Streak card:** current streak and best streak. | P0 |
| DASH-5 | The dashboard is private: only the trader sees it. | P0 |

## 12. Leaderboard

| ID | Requirement | Priority |
|---|---|---|
| LB-1 | A public page ranks traders by **current streak**, with best streak shown next to it. Ties go to whoever reached the streak first. | P0 |
| LB-2 | Each row shows the trader's display name and avatar only. No money, R, Win/Loss or rules. | P0 |
| LB-3 | Every trader with at least one ✓ day appears. | P1 |

## 13. Decisions made

| Decision | Choice | Date |
|---|---|---|
| Product | Trading Desk at `/`. The old site stays under `/hidden`, with no shared code | 2026-11-11 |
| Data source | Self-logged trades only. No broker connections or read APIs | 2026-11-11 |
| Group trading | Handled by a clearly stated rule (§10), not by product mechanics | 2026-11-11 |
| Starting work | Computer: walk to a desk on the 2.5D floor. Phone: tap a free desk on the 2.5D floor (2026-11-12: was one Start work button, then a 2D seat map) | 2026-11-11 |
| Logging | The Family Fridge way (screenshot / voice / type, AI read). Only during a session. Server time, can't be edited | 2026-11-11 |
| Editable after saving | Win/Loss and R only | 2026-11-11 |
| Stop gate | All of today's trades complete, and rules checked, before stopping | 2026-11-11 |
| Day check | ✓ = every trade planned and no rule broken. One non-planned trade makes the day ✗ | 2026-11-11 |
| Streak | Counts trading days. Days without trades are skipped: they don't count and don't break it | 2026-11-11 |
| Floor | Simple 2.5D floor, 20 desks, arrow-key avatar | 2026-11-11 |
| Floor tech | Option 1 in `docs/deskhq/floor-2.5d.html`: three.js / React Three Fiber, isometric orthographic camera. SkyOffice (Phaser, MIT) is the reference product for interactions | 2026-11-11 |
| Floor look | Style A from `docs/deskhq/floor-styles.html`: warm sand office carpet tiles, light oak tables, black chairs, large glass panes with dark frames, framed doors with signs. Prototype `docs/deskhq/floor-demo/glass-demo.html` | 2026-11-11 |
| Movement | Arrow keys follow the screen (↑ = straight up the screen), free walking with tile collisions | 2026-11-11 |
| Leaving the desk | Not allowed while working; leaving goes through Stop work | 2026-11-11 |
| Tea room | Entering requires the microphone; audio only, no camera; everyone in the room hears each other | 2026-11-11 |
| Office cat | A cat (Tangerine) wanders the floor and rooms. Next to it, press T or click it to chat; it only ever answers in meows. No AI | 2026-11-11 |
| UI language and look | English. Kids Map style (white, green go color, rounded cards, pill tabs, bottom tab bar with a green +); on a computer the office is a floating panel over the floor | 2026-11-11 |
| Homepage | Version B of three mockups: headline on two problems (trading alone, not keeping your own rules; the second is the main one), the live floor in a browser frame (real engine, made-up people), room tabs, a 1→2→3 log/check/journal flow with the month journal, a green streak band. Rules and streaks are the message; the homepage doesn't talk about P&L | 2026-11-11 |
| Feedback | Two ways in, one form: a "💬 Feedback" pill on every page (next to your name), and a 📮 suggestion box on the floor by the meeting room (walk up, press F or click it; on a phone and on /me it's a card). Bug / Idea / Other, a message up to 2000 characters, an optional screenshot (pick or paste). Signed-in only, 5 a day per trader; no other bot check. Sent to pomo651.io@gmail.com with Reply-To set to the trader's Google email | 2026-11-11 |
| Journal, Rules, Streaks on a computer | Option A of three in `docs/deskhq/page-layout-options.html`: the floor's left panel stays, the page opens as a big card over the dimmed floor | 2026-11-11 |
| Home-screen app | The web app manifest is Trading Desk (name, "DQ" icon, opens `/office`). It was still Blackout Clock (opening `/hidden/clock`) until 2026-11-12; an icon added before then must be deleted and added again | 2026-11-12 |
| Roadmap | `/admin/roadmap`, option B of `docs/deskhq/roadmap-options.html` (stage bar with progress, one kanban per stage). Stages: Alpha (use it ourselves ~1 week) → Pre-beta (get ready) → Beta (20 traders, posts, feedback) → decide. Cards in the database | 2026-11-12 |
| No deleting trades | Accepted by Jason | 2026-11-11 |
| Up to 10 rules; no edits during a session | Accepted by Jason | 2026-11-11 |
| Trading day = trader's own time zone | Accepted by Jason | 2026-11-11 |
| Everyone with a ✓ day is on the leaderboard | Accepted by Jason | 2026-11-11 |
| Session left open (WORK-6), tea room mute (ROOM-5) | Accepted by Jason | 2026-11-11 |
| Forgotten sessions | Check-ins (WORK-9): ask at 4h, then every 2h after "Still working"; no answer in 30 min stops work. No clock cut-off. No trades = a normal no-trade day; trades = pending until the check is finished. In-app prompt + Web Push now, email later (needs a domain) | 2026-11-12 |
| Sign-in | Google only, through the same Supabase project as the old site | 2026-11-11 |
| Meeting room | Text chat plus a daily topic (ROOM-6) | 2026-11-11 |
| #floor + Wired in | One public chat (#floor = the meeting room chat), Today / #floor tabs in the side panel, bubbles over the sender on the floor; 🎧 Wired in is a button you press (not on at start), mutes #floor and bubbles, shows headphones (ROOM-8) | 2026-11-11 |
| Tea room voice | Browser-to-browser WebRTC, at most 8 people (ROOM-7) | 2026-11-11 |
| Phone | Floor / Today / #floor tabs, the "+" in the tab bar (option B of `docs/deskhq/mobile-options.html`). The Floor tab is the 2.5D floor watched, not walked, one room at a time: 🖥 Office 1 / 🖥 Office 2 / ☕ Tea / 📋 Meeting as underlined tabs, green ＋ on free desks (`docs/deskhq/phone-floor-v2.html`). The lite (pictures) floor exists for phones without WebGL; its switch is hidden. Replaced the same day: the 2D seat map, then a swipe between office halves. Mobile options A (one button), C (tap to walk) and D (joystick) were not chosen | 2026-11-12 |
| Small computer windows | Option A + D of `docs/deskhq/small-window-options.html`: the side panel folds into a rail (folded by default under 1200px), and under 760px the phone office. B (camera follows you, minimum size) and C (panel at the bottom) were not chosen (FLOOR-11) | 2026-11-12 |
| AI read | Optional: runs only when an API key is set, 30 per trader per day; voice is the browser's own speech to text | 2026-11-11 |
| Move into Funded Tape | Trading Desk moves into the Funded Tape site as **Trading Desk** at `/desk`, restyled to match it; same database, same rules (Jason: "let's just use trading Desk… tweak its UI and experience to sync the same as current prop-firm-newsletter"; plan `plan/trading-desk-merge-plan-2026-12-15.html`) | 2026-12-15 |
| Name and URL | "Trading Desk" at `/desk`; the leaderboard page is `/desk/streaks` (matches its tab) | 2026-12-15 |
| Go colour | Start work, Log trade and other primary buttons use the site accent (orange by default, green if the reader picks it); ✓ marks use the site's new `--ok` green | 2026-12-15 |
| Dark mode | Desk pages follow the reader's Appearance choice (replaces "light only") | 2026-12-15 |
| Floor look | The floor becomes the **trading hall** (concept B of `docs/desk/office-concepts/`, Jason's pick) in a day and a night look that follow the site theme; a Day / Night switch on the floor changes the site theme. Same layout and rules: 20 desks, the tea room is voice, the meeting room is text chat (replaces style A and "the floor keeps its daytime look"). Jason: "用交易大厅版本，根据用户在Home page或者整体site使用的theme来用，然后用户可以切换… 会议室开会的，茶水厅给大家聊天的，可以开语音" | 2026-12-15 |
| Emoji | None in buttons, tabs or headings; line icons in the tab bars. The rooms (☕ 📋), Tangerine 🐱 and 🎧 Wired in keep theirs | 2026-12-15 |

## 14. Open

Nothing is open. The items listed here before (meeting room, voice tech, live presence, phone list, engineering) were decided on 2026-11-11 and are in §13 and [ARCHITECTURE.md](ARCHITECTURE.md).

**Before launch (Jason, 2026-11-11):**

| Item | What to do | Until then |
|---|---|---|
| Feedback email | Sign up at resend.com with pomo651.io@gmail.com, create an API key, set `RESEND_API_KEY` in Vercel (all envs, sensitive) and `.env.local`, redeploy, send one real test | Feedback is only saved in `desk_feedback` (`emailed_at` empty); nothing is emailed |
