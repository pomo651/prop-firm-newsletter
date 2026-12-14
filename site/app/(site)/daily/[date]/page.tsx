import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEdition, isPreview } from "@/lib/db";
import { OwnerPanel } from "@/components/OwnerPanel";
import { WhyRank } from "@/components/WhyRank";
import { Logo } from "@/components/Logo";
import { SiteRail } from "@/components/SiteRail";

// "x.com/Tradeify/status/1" → "@Tradeify", "https://help.topstep.com/en/x" → "help.topstep.com"
function label(u: string) {
  try {
    const url = new URL(u);
    const h = url.hostname.replace(/^www\./, "");
    const first = url.pathname.split("/").filter(Boolean)[0];
    return (h === "x.com" || h === "twitter.com") && first ? `@${first}` : h;
  } catch {
    return u;
  }
}

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ date: string }>; searchParams: Promise<{ preview?: string }> };

const valid = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { date } = await params;
  const { preview } = await searchParams;
  const e = valid(date) ? await getEdition(date, isPreview(preview)) : null;
  return { title: e ? e.subject : "Newsletter", description: e?.preview ?? undefined };
}

export default async function EditionPage({ params, searchParams }: Props) {
  const { date } = await params;
  const { preview } = await searchParams;
  if (!valid(date)) notFound();
  const drafts = isPreview(preview);
  const e = await getEdition(date, drafts);
  if (!e) notFound();
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return (
    <div className="ed">
      <Link className="back" href={drafts ? `/daily?preview=${encodeURIComponent(preview!)}` : "/daily"}>← All editions</Link>
      {e.status === "draft" && <div className="draft-banner" style={{ marginTop: 14 }}>Draft, not approved or sent. Visible only with the preview key.</div>}
      {drafts && <OwnerPanel date={date} status={e.status} video={e.video} review={e.review} />}
      <header className="ed-head">
        <div className="eyebrow">{day}</div>
        <h1>{e.subject}</h1>
        {e.intro && <p className="lede">{e.intro}</p>}
        {e.video?.video_url && (
          <p className="video-link">
            ▶ <a href={e.video.video_url} target="_blank" rel="noreferrer">{e.video.title ?? "Watch today's Short"}</a>
            {e.video.status === "draft" && <span className="badge">Short not approved</span>}
          </p>
        )}
      </header>
      <div className="home-grid flush">
        <div>
          <div className="feed-head">
            <h2>Today&apos;s {e.sections.length === 1 ? "story" : `${e.sections.length} stories`}</h2>
          </div>
          {e.sections.map((s, i) => {
            const src = s.sources?.[0];
            return (
              <section className="post story" id={`s-${i + 1}`} key={i}>
                <Logo name={s.headline} url={src} />
                <div>
                  <div className="post-meta">
                    <span className="story-n">{String(i + 1).padStart(2, "0")}</span>
                    {src && <b>{label(src)}</b>}
                  </div>
                  <h2 className="post-title">{s.headline}</h2>
                  <p className="story-body">{s.body}</p>
                  {s.why && <p className="why"><b>Why it matters: </b>{s.why}</p>}
                  {e.ranking && <WhyRank ranking={e.ranking} sources={s.sources ?? []} />}
                  {s.sources && s.sources.length > 0 && (
                    <div className="post-foot">
                      {s.sources.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer">via {label(u)} ↗</a>)}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
          {e.outro && <p className="ed-outro">{e.outro}</p>}
          <p className="disclaimer">Not financial advice. Prop firm accounts are mostly simulated, and most traders do not receive a payout.</p>
        </div>
        <aside className="rail"><SiteRail /></aside>
      </div>
    </div>
  );
}
