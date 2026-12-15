import type { DailyRanking, RankedItem } from "@/lib/types";

const n = (v?: number) => (v ? v.toLocaleString("en-US") : null);
function buzzNote(r: RankedItem) {
  const e = r.buzz?.engagement;
  const bits = [n(e?.likes) && `${n(e?.likes)} likes`, n(e?.reposts) && `${n(e?.reposts)} reposts`,
    n((e?.replies ?? 0) + (e?.comments ?? 0)) && `${n((e?.replies ?? 0) + (e?.comments ?? 0))} replies`, n(e?.upvotes) && `${n(e?.upvotes)} upvotes`].filter(Boolean);
  if (r.buzz?.community_sources) bits.push(`${r.buzz.community_sources} community source${r.buzz.community_sources === 1 ? "" : "s"}`);
  return bits.length ? `: ${bits.join(", ")}` : "";
}

// "Why this is #N": the score breakdown of a picked item. On the edition page it opens from the score in the pick's top line.
export function WhyRank({ ranking, r, id }: { ranking: DailyRanking; r: RankedItem; id: string }) {
  const p = r.parts;
  return (
    <div className="whyrank" id={id}>
      <p className="whyrank-h">{r.rank ? `Why this is #${r.rank}` : "How this scored"} · {r.score} / 100</p>
      <div className="brk"><span>Source: {r.source.name} (weight {r.source.weight.toFixed(2)})</span><b>{p.source}</b></div>
      <div className="brk"><span>Impact{r.category ? `: ${r.category.replace("_", " ")}` : ""}{r.impact_reason ? ` (${r.impact_reason})` : ""}</span><b>{p.impact}</b></div>
      <div className="brk"><span>Confirmed by {r.confirmations} source{r.confirmations === 1 ? "" : "s"}</span><b>{p.corroboration}</b></div>
      {p.buzz !== undefined && <div className="brk"><span>Buzz{buzzNote(r)}</span><b>{p.buzz}</b></div>}
      <div className="brk"><span>Reach{r.firm ? `: ${r.firm}` : ""}</span><b>{p.reach}</b></div>
      <div className="brk"><span>Freshness</span><b>{p.freshness}</b></div>
      <p className="fine">Scoring {ranking.scoring_version}. <a href="/how-we-pick">How we pick →</a></p>
    </div>
  );
}
