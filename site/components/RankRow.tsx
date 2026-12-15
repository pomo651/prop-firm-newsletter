import type { RankedItem } from "@/lib/types";

const GATE: Record<keyof RankedItem["gates"], string> = {
  checked: "not checked on the firm's page",
  allegation: "allegation without a firm response",
  window: "outside the 24-hour window",
  discussion: "community talk that isn't hot enough, or over the daily limit",
  one_per_firm: "same firm already ranked higher",
};

// One line of a daily ranking: rank, title, score bar, or the gate it failed.
export function RankRow({ r }: { r: RankedItem }) {
  const gate = (Object.keys(GATE) as (keyof RankedItem["gates"])[]).find((g) => r.gates[g] === false);
  const failed = r.status === "rejected" ? "dropped by our editor" : gate && GATE[gate];
  return (
    <div className={`rank${r.top ? " top" : ""}${failed ? " out" : ""}`}>
      <span className="rank-n">{r.rank ? `#${r.rank}` : "—"}</span>
      <span>
        <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
        <small>{r.source.name ?? "?"} · weight {r.source.weight.toFixed(2)}{failed && <> · <em>{failed}</em></>}</small>
      </span>
      <span className="wbar-track wide"><span style={{ width: `${Math.min(100, r.score)}%` }} /></span>
      <span className="num">{r.score}</span>
    </div>
  );
}
