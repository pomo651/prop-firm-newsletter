import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSource } from "@/lib/db";
import { CATEGORY_LABEL } from "@/lib/types";
import { host, w } from "@/lib/sources";
import { TierTag } from "@/components/TierTag";
import { VoteButton } from "@/components/VoteButton";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await getSource((await params).slug);
  return { title: s ? `${s.name} · Sources` : "Source" };
}

const day = (d: string) => new Date(d).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });

export default async function SourcePage({ params }: Props) {
  const s = await getSource((await params).slug);
  if (!s) notFound();
  const b = s.breakdown;
  return (
    <article className="article wide">
      <Link className="back" href="/sources">← All sources</Link>
      <h1 className="src-h1"><Logo name={s.name} firm={s.firm} url={s.url} className="lg" />{s.name} <TierTag tier={s.channel_tier} label={s.tier_label} />{s.affiliate && <span className="tier aff">affiliate</span>}{s.status === "pending" && <span className="badge">Pending review</span>}</h1>
      <p className="lede small">
        <a href={s.url} target="_blank" rel="noreferrer">{host(s.url)}</a>
        {s.firm && <> · {s.firm}</>} · tracked since {day(s.created_at)} · added by {s.added_by === "seed" ? "FT-PM (launch list)" : s.added_by ?? "FT-PM"}
      </p>
      {s.description && <p>{s.description}</p>}

      <div className="split">
        <div>
          <div className="k">Weight {w(s.weight)}</div>
          {b && (b.pending ? (
            <div className="brk"><span>Waiting for FT-PM review: fixed weight</span><b>{w(s.weight)}</b></div>
          ) : (
            <>
              <div className="brk"><span>Tier base ({b.tier_label.toLowerCase()})</span><b>{w(b.base)}</b></div>
              <div className="brk"><span>Holds up {b.held_up}/{b.reviewed} → ×{b.trust.toFixed(2)}</span><b>{w(b.base * b.trust)}</b></div>
              <div className="brk"><span>Reader votes: {b.voters} voters → +{Math.round(b.vote_bonus * 100)}%</span><b>{w(b.base * b.trust * (1 + b.vote_bonus))}</b></div>
              <div className="brk"><span>Affiliate / sponsor</span><b>{b.affiliate_penalty ? `−${w(b.affiliate_penalty)}` : "none"}</b></div>
              <div className="brk cap"><span>Tier cap (can&apos;t pass the tier above)</span><b>{w(b.cap)}</b></div>
            </>
          ))}
          {s.status === "active" && <div className="form-row"><VoteButton id={s.id} votes={s.votes} /></div>}
          <p className="fine">Scoring {b?.version} · updated {s.weight_updated_at ? day(s.weight_updated_at) : "—"}</p>
        </div>
        <div>
          <div className="k">What we collected from this channel (30 days)</div>
          {s.items.length === 0 && <div className="empty">Nothing collected in the last 30 days.</div>}
          {s.items.map((i) => (
            <div className="src-item" key={i.id}>
              <time>{day(i.collected_at)}</time>
              <span>
                <a href={i.url} target="_blank" rel="noreferrer">{i.title}</a>
                <small>
                  {i.category ? CATEGORY_LABEL[i.category] : "Uncategorised"} ·{" "}
                  {i.status === "picked" ? <span className="tag pk">picked</span> : i.status === "rejected" ? <span className="tag rj">dropped</span> : "collected, not picked"}
                </small>
              </span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
