import type { Metadata } from "next";
import Link from "next/link";
import { getDailyRanking, getEdition, getRegistry, getStats, getWeeklyRanking, lastSunday, nyToday } from "@/lib/db";
import { CATEGORY_LABEL, type Category } from "@/lib/types";
import { RankRow } from "@/components/RankRow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "How we pick", description: "How Funded Tape scores sources and picks the daily Top 10 and weekly Top 5." };

const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export default async function HowWePick() {
  const [reg, stats] = await Promise.all([getRegistry(), getStats()]);
  const c = reg.scoring;
  const date = stats.latestEdition ?? nyToday();
  const edition = stats.latestEdition ? await getEdition(stats.latestEdition, false) : null;
  const ranking = edition?.ranking ?? (await getDailyRanking(date));
  const weekEnd = lastSunday(nyToday());
  const week = await getWeeklyRanking(weekEnd);
  const wt = c.item.weights;
  const shown = ranking.items.filter((r) => r.top || r.score >= c.item.min_score).slice(0, c.item.daily_top + 5);

  return (
    <>
      <div className="page-head">
        <div className="eyebrow">How we pick</div>
        <h1>Checked first.<span className="accent-line">Scored second.</span></h1>
        <p>Every number below comes from the same formula the newsletter uses. Scoring {reg.scoring_version}; the whole config is in <a href="/sources.json">sources.json</a>.</p>
      </div>

      <div className="steps">
        <div className="step"><h3><small>01</small>Collect</h3><p>Every source on <Link href="/sources">our list</Link>, for the 24 hours up to 6:00 AM ET.</p></div>
        <div className="step"><h3><small>02</small>Check</h3><p>Confirm it on the firm&apos;s own page or official account. No check, no score. Allegations also need a firm response.</p></div>
        <div className="step"><h3><small>03</small>Score</h3><p>{wt.source}% source · {wt.impact}% impact · {wt.corroboration}% confirmations · {wt.buzz ? `${wt.buzz}% buzz · ` : ""}{wt.reach}% reach · {wt.freshness}% freshness.</p></div>
        <div className="step"><h3><small>04</small>Pick</h3><p>Top {c.item.daily_top}, one per firm. Under {c.item.min_score} points? We print fewer.</p></div>
      </div>

      <section className="hw">
        <h2>Today&apos;s ranking · {fmt(ranking.date)}</h2>
        {shown.length === 0 && <div className="empty">Nothing scored yet for this date.</div>}
        {shown.map((r) => <RankRow key={r.id} r={r} />)}
        <p className="fine">Items that failed a check are shown with the reason. {edition?.ranking ? "Snapshot taken when the edition was published." : "Live: updates as items arrive."}</p>
      </section>

      <section className="hw">
        <h2>The score</h2>
        <table className="tbl">
          <thead><tr><th>Part</th><th>Points</th><th>How it&apos;s measured</th></tr></thead>
          <tbody>
            <tr><td>Source</td><td>{wt.source}</td><td>The highest weight among the sources reporting it (see the tiers below).</td></tr>
            <tr><td>Impact</td><td>{wt.impact}</td><td>{Object.entries(c.item.impact).filter(([k]) => k !== "unknown").map(([k, v]) => `${CATEGORY_LABEL[k as Category]} ${v}`).join(" · ")}. Our editor can adjust ±{c.item.impact_adj_max} with a written reason.</td></tr>
            <tr><td>Confirmations</td><td>{wt.corroboration}</td><td>Independent sources reporting it: one = 0, two = half, three or more = full.</td></tr>
            {wt.buzz !== undefined && c.buzz && (
              <tr><td>Buzz</td><td>{wt.buzz}</td><td>How hot the post is: likes + 2 × reposts + 3 × replies + upvotes, on a log scale (full at {Object.entries(c.buzz.hot).map(([k, v]) => `${v.toLocaleString("en-US")} ${k === "community" ? "on Reddit" : k === "x" ? "on X" : k === "youtube" ? "on YouTube" : "elsewhere"}`).join(", ")}), or how many community and creator accounts discuss it (full at {c.buzz.discussion_full}), whichever is higher. A hot thread can run as Community talk (at most {c.buzz.max_discussion} a day, buzz at least {c.buzz.discussion_min}) once we&apos;ve checked the thread itself.</td></tr>
            )}
            <tr><td>Reach</td><td>{wt.reach}</td><td>One of the {c.top_firms.length} largest firms {c.item.reach.top_firm} · other firms {c.item.reach.other_firm} · unknown {c.item.reach.unknown}.</td></tr>
            <tr><td>Freshness</td><td>{wt.freshness}</td><td>1.0 at the cutoff, down to {c.item.freshness_floor} for something posted 24 hours earlier.</td></tr>
          </tbody>
        </table>
      </section>

      <section className="hw">
        <h2>Source weights</h2>
        <table className="tbl">
          <thead><tr><th>Tier</th><th>Base</th><th>Ceiling</th></tr></thead>
          <tbody>
            {Object.entries(c.tiers).map(([t, v]) => (
              <tr key={t}><td>T{t} {v.label}</td><td>{v.base.toFixed(2)}</td><td>{v.cap.toFixed(2)}</td></tr>
            ))}
          </tbody>
        </table>
        <p>
          weight = base × holds-up (×{c.trust.floor} to ×{(c.trust.floor + c.trust.span).toFixed(1)}) × (1 + votes, at most +{Math.round(c.votes.max_bonus * 100)}%)
          − {c.affiliate_penalty.toFixed(2)} for affiliate ties, never above the tier&apos;s ceiling. Each ceiling sits below the next tier&apos;s base,
          so no amount of votes lifts a source past an official one. Votes count from {c.votes.min_voters} different voters and grow slowly
          (+{Math.round(c.votes.per_doubling * 100)}% per doubling).
        </p>
      </section>

      <section className="hw">
        <h2>Weekly Top {c.weekly.top} · {fmt(week.week_start)}–{fmt(week.week_end)}</h2>
        <p className="fine">
          From that week&apos;s daily picks: the day&apos;s score, +{c.weekly.follow_up_points} for each later day the story developed
          (max {c.weekly.follow_up_max_days}), +{c.weekly.still_live_points} if the offer or rule is still live on Sunday. One per firm,
          at least {c.weekly.min_categories} categories, at most {c.weekly.max_promos} promo.
        </p>
        {week.top.length === 0 && <div className="empty">No picks that week.</div>}
        {week.top.map((p) => (
          <div className="rank top" key={p.id}>
            <span className="rank-n">#{p.rank}</span>
            <span><a href={p.url} target="_blank" rel="noreferrer">{p.title}</a>
              <small>{fmt(p.day)} · day {p.day_score} · follow-ups {p.follow_ups}{p.still_live ? " · still live" : ""}</small></span>
            <span className="wbar-track wide"><span style={{ width: `${Math.min(100, p.week_score)}%` }} /></span>
            <span className="num">{p.week_score}</span>
          </div>
        ))}
      </section>

      <p className="fine">Readers&apos; votes change source weights only, never a story&apos;s score directly. View and like counts are never part of the score.</p>
    </>
  );
}
