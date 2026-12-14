import type { DailyRanking } from "@/lib/types";

// "Why this is #N": the score breakdown of the picked item a section cites.
export function WhyRank({ ranking, sources }: { ranking: DailyRanking; sources: string[] }) {
  const r = ranking.items.find((x) => x.status === "picked" && sources.includes(x.url));
  if (!r) return null;
  const p = r.parts;
  return (
    <details className="whyrank">
      <summary>{r.rank ? `Why this is #${r.rank}` : "How this scored"} · {r.score} / 100</summary>
      <div className="brk"><span>Source: {r.source.name} (weight {r.source.weight.toFixed(2)})</span><b>{p.source}</b></div>
      <div className="brk"><span>Impact{r.category ? `: ${r.category.replace("_", " ")}` : ""}{r.impact_reason ? ` (${r.impact_reason})` : ""}</span><b>{p.impact}</b></div>
      <div className="brk"><span>Confirmed by {r.confirmations} source{r.confirmations === 1 ? "" : "s"}</span><b>{p.corroboration}</b></div>
      <div className="brk"><span>Reach{r.firm ? `: ${r.firm}` : ""}</span><b>{p.reach}</b></div>
      <div className="brk"><span>Freshness</span><b>{p.freshness}</b></div>
      <p className="fine">Scoring {ranking.scoring_version}. <a href="/how-we-pick">How we pick →</a></p>
    </details>
  );
}
