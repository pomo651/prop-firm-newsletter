// Which website's icon to show as a firm's or source's logo. Pure, so both server and client pages use it.
// The icon itself comes through /api/logo (cached favicon); unknown or missing → the letter avatar.

// Firm name → official site. Add a line when FT-grok starts covering a new firm; until then it shows a letter.
const FIRM_DOMAINS: Record<string, string> = {
  "Alpha Capital": "alphacapitalgroup.uk",
  "Alpha Futures": "alpha-futures.com",
  "Apex Trader Funding": "apextraderfunding.com",
  "Blue Guardian": "blueguardian.com",
  "Blueberry Funded": "blueberryfunded.com",
  "BrightFunded": "brightfunded.com",
  "Bulenox": "bulenox.com",
  "E8 Markets": "e8markets.com",
  "Earn2Trade": "earn2trade.com",
  "FTMO": "ftmo.com",
  "Fund Your Edge": "fundyouredge.com",
  "Funded Trading Plus": "fundedtradingplus.com",
  "FundedNext": "fundednext.com",
  "Funding Traders": "fundingtraders.com",
  "FundingPips": "fundingpips.com",
  "FXIFY": "fxify.com",
  "Goat Funded Trader": "goatfundedtrader.com",
  "Lucid Trading": "lucidtrading.com",
  "Maven Trading": "maventrading.com",
  "MyFundedFutures": "myfundedfutures.com",
  "Phidias": "phidiaspropfirm.com",
  "Prop Firm Match": "propfirmmatch.com",
  "Take Profit Trader": "takeprofittrader.com",
  "The5ers": "the5ers.com",
  "Topstep": "topstep.com",
  "Tradeify": "tradeify.co",
  "Traders Launch": "traderslaunch.com",
};

// Account names that don't start with the firm's name (x.com/AskTopstep, r/..., t.me/...).
const HANDLE_ALIASES: Record<string, string> = {
  asktopstep: "topstep.com",
  apextradefund: "apextraderfunding.com",
  takeprofitllc: "takeprofittrader.com",
  goatfunded: "goatfundedtrader.com",
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Lookup keys: normalised firm names and domain stems ("ftmo", "alphafutures", "goatfundedtrader"...).
const KEYS: [string, string][] = Object.entries(FIRM_DOMAINS)
  .flatMap(([name, d]): [string, string][] => [[norm(name), d], [norm(d.split(".")[0]), d]])
  .filter(([k]) => k.length >= 4)
  .sort((a, b) => b[0].length - a[0].length);

function byName(s: string): string | null {
  const n = norm(s);
  if (!n) return null;
  const alias = Object.entries(HANDLE_ALIASES).find(([k]) => n.startsWith(k));
  return alias?.[1] ?? KEYS.find(([k]) => n.startsWith(k))?.[1] ?? null;
}

// Platforms where the account name, not the site, says whose logo it is.
const PLATFORMS: Record<string, string | null> = {
  "x.com": null, "twitter.com": null, "reddit.com": "reddit.com", "youtube.com": "youtube.com", "t.me": "telegram.org",
};

function hostOf(url: string): string | null {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; }
}

// help.topstep.com → topstep.com, foo.co.uk → foo.co.uk
function siteOf(h: string): string {
  const p = h.split(".");
  const n = /^(co|com|org|net)\.[a-z]{2}$/.test(p.slice(-2).join(".")) ? 3 : 2;
  return p.slice(-n).join(".");
}

export function logoDomain({ firm, url }: { firm?: string | null; url?: string | null }): string | null {
  if (firm) {
    const exact = Object.entries(FIRM_DOMAINS).find(([k]) => norm(k) === norm(firm))?.[1];
    if (exact) return exact;
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(firm.trim())) return siteOf(firm.trim().toLowerCase()); // "PnL.com"
    return byName(firm);
  }
  const h = url && hostOf(url);
  if (!h) return null;
  const site = siteOf(h);
  if (site in PLATFORMS) {
    const account = new URL(url!).pathname.split("/").filter(Boolean).find((s) => s !== "r" && s !== "c" && s !== "user");
    return (account && byName(account.replace(/^@/, ""))) || PLATFORMS[site];
  }
  return site;
}
