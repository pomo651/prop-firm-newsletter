// Pure helpers shared by the Trading Desk screens. Unit-tested in tests/unit/deskhq.

// Family Fridge AI-T4, same as desk_normalize_pair() in the database.
export function normalizePair(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/^[A-Z0-9_]+:/, "")
    .replace(/[0-9]+!$/, "")
    .replace(/[\s._-]/g, "");
}

export function isValidPair(pair: string): boolean {
  return /^[A-Z0-9/]{2,12}$/.test(pair);
}

// Voice: "Long NQ, planned" -> pair, direction, planned (LOG-3). Planned stays
// off unless the words say so (LOG-5); "unplanned"/"not planned"/计划外 is off.
export function parseSpokenTrade(text: string): { pair: string | null; direction: "long" | "short" | null; planned: boolean } {
  const t = text.toLowerCase();
  const notPlanned = /(unplanned|not planned|no plan|计划外|不在计划|没计划)/.test(t);
  const planned = !notPlanned && /(planned|计划内|按计划|有计划)/.test(t);
  const direction = /(long|buy|做多|多单|买入)/.test(t) ? "long" : /(short|sell|做空|空单|卖出)/.test(t) ? "short" : null;
  const stop = new Set(["LONG", "SHORT", "BUY", "SELL", "PLANNED", "UNPLANNED", "NOT", "NO", "PLAN", "THE", "A", "AN", "ON", "IN", "AND", "TRADE", "I", "WENT", "TOOK"]);
  const words = text.toUpperCase().match(/[A-Z][A-Z0-9/]{1,11}/g) ?? [];
  const pairWord = words.find((w) => !stop.has(w) && isValidPair(normalizePair(w)));
  return { pair: pairWord ? normalizePair(pairWord) : null, direction, planned };
}

// "2 of 3 planned"-style label used on the floor and the phone list (WORK-7).
export function plannedLabel(planned: number, trades: number): string {
  return `${planned}/${trades} planned`;
}

export function signedR(result: "win" | "loss" | null, r: number | null): string {
  if (r == null) return "–";
  const v = result === "loss" ? -r : r;
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}R`;
}

// One topic per day on the meeting room screen (ROOM-6), the same for everyone.
export const MEETING_TOPICS = [
  "How do you handle a losing streak?",
  "How many lines is your trading plan?",
  "When do you decide not to trade today?",
  "Which of your rules do you break most?",
  "Where do you put your stop, and why?",
  "Do you size up after a win?",
  "How do you review an unplanned trade?",
  "What do you do around the news?",
  "What's your max trades a day, and why that number?",
  "What did your best trade look like?",
  "How do you keep from revenge trading?",
  "When does your trading day start and end?",
];

export function topicFor(isoDate: string): string {
  const days = Math.floor(Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000);
  return MEETING_TOPICS[((days % MEETING_TOPICS.length) + MEETING_TOPICS.length) % MEETING_TOPICS.length];
}

// The database speaks in error codes (raise exception 'code'); the UI in words.
const MESSAGES: Record<string, string> = {
  not_working: "Start work first, then log your trades.",
  already_working: "You still have an open session. Finish the stop-work check first.",
  desk_taken: "Someone just took that desk. Pick another one.",
  no_such_desk: "That desk doesn't exist.",
  bad_pair: "The pair should be 2–12 letters or digits, like NQ or EURUSD.",
  trades_incomplete: "Some of today's trades still need Win/Loss and R.",
  rules_unanswered: "Mark every rule as kept or broken.",
  rules_locked_while_working: "Rules are locked while you work. Change them after you stop.",
  too_many_rules: "You can have up to 10 rules.",
  trade_locked: "After saving, only Win/Loss and R can change.",
  no_profile: "Your account isn't ready yet. Reload the page.",
  nothing_to_check: "That check is already done.",
  bad_endpoint: "This browser can't take notifications.",
};

export function friendlyError(err: { message?: string } | null | undefined): string {
  const code = err?.message ?? "";
  return MESSAGES[code] ?? "Something went wrong. Try again.";
}

export function localDay(timeZone: string, at: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

// FLOOR-8: the 13 Kenney Mini Characters a trader can be. Same list as the
// desk_profile.avatar check; null picks one from the user id.
export const AVATARS = ["male-a", "male-b", "male-c", "male-d", "male-e", "male-f", "male-g", "female-a", "female-b", "female-c", "female-d", "female-e", "female-f"];

export function avatarFor(userId: string, avatar: string | null | undefined): string {
  if (avatar && AVATARS.includes(avatar)) return avatar;
  let h = 7;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATARS[h % AVATARS.length];
}

// Tangerine the office cat understands nothing and answers everything (FLOOR-9). No AI.
export function meow(msg: string): string {
  const q = /[?？]/.test(msg);
  const loud = /[!！]/.test(msg);
  const n = Math.min(4, 1 + Math.floor(msg.length / 8));
  if (/(hungry|food|fish|eat|treat|snack)/i.test(msg)) return "Meow meow meow!!";
  if (/(pet|cute|good (cat|kitty)|sweet|love)/i.test(msg)) return "Purrrr~";
  if (q) return ["Meow?", "Mew mew?", "Mrrp?"][Math.floor(Math.random() * 3)];
  if (loud) return "MROW!";
  const pool = ["Meow~", "Meow.", "Meow…", "Mew mew~", "Purr~", "Mrrp", "Mrow~"];
  return Array.from({ length: n }, () => pool[Math.floor(Math.random() * pool.length)]).join(" ");
}

// WORK-9 check-ins: asked 4h after starting, then 2h after each "Still working".
// No answer: a nudge at +20 min and work stops at +30 min. The timing lives in
// desk_check_tick (migration 20261112030000); the UI only needs the reply window.
export const CHECK_REPLY_MIN = 30;

export type CheckKind = "ask" | "remind" | "stopped";
export type CheckNotice = { title: string; body: string };

// The words of a check-in, for the notification and the in-app prompt alike.
// The longer the day, the more it talks about rest and family (Jason 2026-11-12).
export function checkInNotice(kind: CheckKind, startedAt: Date, stopAt: Date, timeZone: string, gateDue = false): CheckNotice {
  const at = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(stopAt);
  if (kind === "stopped") {
    return {
      title: "We stopped work for you",
      body: gateDue ? "Your desk is free. You traded today, so finish the day's check when you're back." : "Your desk is free. No trades, so there's nothing to finish. See you next time.",
    };
  }
  if (kind === "remind") return { title: "Stopping work in 10 minutes", body: `No answer yet, so we'll stop work for you at ${at}.` };
  const hours = Math.max(1, Math.round((stopAt.getTime() - CHECK_REPLY_MIN * 60_000 - startedAt.getTime()) / 3_600_000));
  const tail = ` Answer by ${at} or we'll stop work for you.`;
  if (hours < 6) return { title: "Still at your desk?", body: `${hours} hours in. Stand up, stretch, drink some water.${tail}` };
  if (hours < 8) return { title: `${hours} hours today`, body: `Take a few minutes away from the screen. The chart will still be there.${tail}` };
  return { title: "That's a long day", body: `${hours} hours today. The market opens again tomorrow, and your family would like to see you.${tail}` };
}
