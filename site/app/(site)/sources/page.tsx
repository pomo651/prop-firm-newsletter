import type { Metadata } from "next";
import Link from "next/link";
import { getPublicSources } from "@/lib/db";
import { TIER_TABS, host } from "@/lib/sources";
import { TierTag, WeightBar } from "@/components/TierTag";
import { VoteButton } from "@/components/VoteButton";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Our sources", description: "Every source Funded Tape reads, with its weight and how it was scored." };

const PER_PAGE = 100;

export default async function Sources({ searchParams }: { searchParams: Promise<{ tier?: string; page?: string }> }) {
  const { tier, page } = await searchParams;
  const data = await getPublicSources();
  const t = Number(tier);
  const active = data.sources.filter((s) => s.status === "active");
  const pending = data.sources.filter((s) => s.status === "pending");
  const filtered = TIER_TABS.some((x) => x.tier === t);
  const inTab = filtered ? active.filter((s) => s.channel_tier === t) : active;
  // 600+ sources since Dec 15, 2026: page the table so the HTML stays small
  const pages = Math.max(1, Math.ceil(inTab.length / PER_PAGE));
  const pg = Math.min(pages, Math.max(1, Number(page) || 1));
  const shown = inTab.slice((pg - 1) * PER_PAGE, pg * PER_PAGE);
  const pageHref = (n: number) => `/sources?${new URLSearchParams({ ...(filtered ? { tier: String(t) } : {}), ...(n > 1 ? { page: String(n) } : {}) })}`.replace(/\?$/, "");
  const v = data.votes;
  const count = (n: number) => active.filter((s) => s.channel_tier === n).length;

  return (
    <>
      <div className="page-head">
        <div className="eyebrow">Our sources</div>
        <h1>{data.totals.active} sources, scored in public.<span className="accent-line">Official first. Readers second. Sponsors never.</span></h1>
        <p>
          We read the firm&apos;s own pages first and treat everything else as a lead. Readers can upvote a source, but votes
          can add at most {Math.round(v.max_bonus * 100)}% to its weight and never lift it past an official source. Affiliate ties are labelled
          and cost weight. <Link href="/how-we-pick">How weights and picks work →</Link>
        </p>
      </div>

      <div className="stat-row">
        <div><b>{data.totals.active}</b>active sources</div>
        <div><b>{data.totals.by_readers}</b>added by readers</div>
        <div><b>{data.totals.votes.toLocaleString("en-US")}</b>reader votes</div>
        <div><b>{data.scoring_version}</b>scoring version</div>
      </div>

      <div className="cta" style={{ margin: "18px 0" }}>
        <Link className="btn primary" href="/sources/suggest">+ Suggest a source</Link>
        <Link className="btn" href="/sources/log">Submissions log ({data.totals.submissions})</Link>
        <a className="btn" href="/sources.json">Download JSON</a>
      </div>

      <nav className="tabs" aria-label="Channel">
        <Link className={filtered ? "" : "on"} href="/sources">All {active.length}</Link>
        {TIER_TABS.map((x) => (
          <Link key={x.tier} className={t === x.tier ? "on" : ""} href={`/sources?tier=${x.tier}`}>{x.label} {count(x.tier)}</Link>
        ))}
      </nav>

      <div className="src-table">
        <div className="src-row src-head"><span>Source</span><span>Channel</span><span>Weight</span><span>Holds up*</span><span>Votes</span></div>
        {shown.map((s) => (
          <div className="src-row" key={s.id}>
            <span className="src-who">
              <Logo name={s.name} url={s.url} />
              <span>
                <Link className="src-name" href={`/sources/${s.slug}`}>{s.name}</Link>
                <small>{host(s.url)} · {s.items_30d} items / 30d</small>
              </span>
            </span>
            <span><TierTag tier={s.channel_tier} label={data.tiers[s.channel_tier]?.label} />{s.affiliate && <span className="tier aff">affiliate</span>}</span>
            <span><WeightBar value={s.weight} />{s.breakdown && s.weight != null && s.weight >= s.breakdown.cap && <small> cap</small>}</span>
            <span className="num">{s.breakdown && s.breakdown.reviewed > 0 ? `${s.breakdown.held_up} / ${s.breakdown.reviewed}` : "—"}</span>
            <span><VoteButton id={s.id} votes={s.votes} /></span>
          </div>
        ))}
      </div>
      {pages > 1 && (
        <nav className="tabs pager" aria-label="Pages">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link key={n} className={n === pg ? "on" : ""} href={pageHref(n)}>{(n - 1) * PER_PAGE + 1}–{Math.min(n * PER_PAGE, inTab.length)}</Link>
          ))}
        </nav>
      )}
      <p className="fine">
        * Holds up = items from this source that matched the firm&apos;s own page when we checked, last 90 days. It moves the
        weight between ×0.8 and ×1.2. Votes count once a source has {v.min_voters} different voters. Weights refresh nightly.
      </p>

      {pending.length > 0 && (
        <>
          <h2 className="sub-head">Waiting for review ({pending.length})</h2>
          <p className="fine">Channels our collectors found that aren&apos;t on the list yet. Until FT-PM reviews them they count at a fixed {data.pending_weight.toFixed(2)}.</p>
          <div className="src-table">
            {pending.map((s) => (
              <div className="src-row" key={s.id}>
                <span className="src-who"><Logo name={s.name} url={s.url} /><span><Link className="src-name" href={`/sources/${s.slug}`}>{s.name}</Link><small>{host(s.url)} · {s.items_30d} items / 30d</small></span></span>
                <span><TierTag tier={s.channel_tier} label={data.tiers[s.channel_tier]?.label} /></span>
                <span><WeightBar value={s.weight} /></span>
                <span className="num">—</span>
                <span className="fine">pending</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
