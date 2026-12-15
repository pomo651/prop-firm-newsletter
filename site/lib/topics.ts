// Topic pills on the home page. FT-grok writes one coarse `category` per item; topics add finer,
// overlapping tags read from the story text, so a story can sit under several pills.
import type { WeekStory } from "./types";

const FUTURES_FIRMS = /^(topstep|tradeify|myfundedfutures|alpha futures|take profit trader|apex|traders launch|lucid|bulenox|earn2trade|tradeday|phidias)/i;
const FX_FIRMS = /^(ftmo|fundingpips|e8|blue guardian|brightfunded|blueberry|the5ers|fundednext|alpha capital|pnl\.com|fxify|funded trading plus)/i;

const has = (re: RegExp) => (s: WeekStory, text: string) => re.test(text);
const cat = (c: WeekStory["category"]) => (s: WeekStory) => s.category === c;
const futuresText = /\bfutures\b|\bmicros?\b|\bminis?\b|nasdaq|\bcme\b/i;

export type Topic = { key: string; label: string; test: (s: WeekStory, text: string) => boolean };

export const TOPICS: Topic[] = [
  { key: "rule-change", label: "Rule change", test: cat("rule_change") },
  { key: "launch", label: "Launch", test: cat("launch") },
  { key: "instant", label: "Instant funding", test: has(/instant (funded|funding|account)|no evaluation/i) },
  { key: "promo", label: "Promo & codes", test: (s, t) => s.category === "promo" || /\bcode\b|% off|discount/i.test(t) },
  { key: "competition", label: "Competitions", test: has(/competition|contest|leaderboard|giveaway/i) },
  { key: "payout", label: "Payouts", test: (s, t) => s.category === "payout" || /payouts?\b|profit split|withdraw/i.test(t) },
  { key: "limits", label: "Drawdown & limits", test: has(/drawdown|loss limit|\bdll\b|max(imum)? loss|profit cap|consistency rule/i) },
  { key: "closure", label: "Account closures", test: has(/(may|will) be closed|permanently close|inactiv|idle days|no (simulated )?trade (has been opened )?for/i) },
  { key: "scam", label: "Scam alerts", test: has(/\bscam|phishing|impersonat/i) },
  { key: "allegation", label: "Allegations", test: cat("allegation") },
  { key: "discussion", label: "Community talk", test: cat("discussion") },
  { key: "pricing", label: "Pricing", test: (s, t) => s.category === "pricing" || /one-time fee|price (cut|increase|change)|repric/i.test(t) },
  { key: "copy", label: "Copy trading", test: has(/copy trad|trade copier|copied to|tradecopia/i) },
  { key: "new-firm", label: "New firms", test: has(/new (\S+ )?(prop )?firm|firm launches/i) },
  { key: "futures", label: "Futures", test: (s, t) => futuresText.test(t) || FUTURES_FIRMS.test(s.firm ?? "") },
  {
    key: "forex", label: "Forex & CFD",
    test: (s, t) => /\bforex\b|\bfx\b|\bcfds?\b|\bgold\b|metatrader|\bmt[45]\b|ctrader|dxtrade/i.test(t) || (FX_FIRMS.test(s.firm ?? "") && !futuresText.test(t)),
  },
];

// Headline + "why it matters" only: the body mentions payouts, limits etc. in passing.
export function topicsOf(s: WeekStory): string[] {
  const text = [s.headline, s.why].filter(Boolean).join(" ");
  return TOPICS.filter((t) => t.test(s, text)).map((t) => t.key);
}
