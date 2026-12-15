import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEdition, isPreview } from "@/lib/db";
import { OwnerPanel } from "@/components/OwnerPanel";
import { WhyRank } from "@/components/WhyRank";
import { Logo } from "@/components/Logo";
import { OpenFromHash } from "@/components/OpenFromHash";
import { SourceChip } from "@/components/SourceChip";
import { CATEGORY_LABEL, type RankedItem, type Section } from "@/lib/types";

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

// What the source link points at, for the source icon's tooltip: "Post on X", "Thread on Reddit", "Page on tradeify.co".
function kind(u: string) {
  try {
    const h = new URL(u).hostname.replace(/^www\./, "");
    if (h === "x.com" || h === "twitter.com") return "Post on X";
    if (h.endsWith("reddit.com")) return "Thread on Reddit";
    if (h.endsWith("youtube.com") || h === "youtu.be") return "Video on YouTube";
    if (h === "t.me") return "Post on Telegram";
    return `Page on ${h}`;
  } catch {
    return "Original source";
  }
}

// Top N order: by the score of the picked item each section cites (snapshot taken at publish).
// Sections with no matching pick keep the editor's order after the scored ones. #s-N anchors keep the editor's numbering.
function ranked(sections: Section[], items: RankedItem[] = []) {
  return sections
    .map((s, i) => ({ s, i, r: items.find((x) => x.status === "picked" && (s.sources ?? []).includes(x.url)) }))
    .sort((a, b) => (b.r?.score ?? -1) - (a.r?.score ?? -1) || a.i - b.i);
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
        <div className="eyebrow">{day}{e.ranking ? ` · Top ${e.sections.length} picks` : ""}</div>
        <h1>{e.subject}</h1>
        {e.intro && <p className="lede">{e.intro}</p>}
        {e.video?.video_url && (
          <p className="video-link">
            ▶ <a href={e.video.video_url} target="_blank" rel="noreferrer">{e.video.title ?? "Watch today's Short"}</a>
            {e.video.status === "draft" && <span className="badge">Short not approved</span>}
          </p>
        )}
      </header>
      {ranked(e.sections, e.ranking?.items).map(({ s, i, r }, k) => {
        const src = s.sources?.[0];
        return (
          <section className="pick" id={`s-${i + 1}`} key={i}>
            <div className="pick-n">{k + 1}</div>
            <div className="pick-main">
              {r && e.ranking && <input type="checkbox" className="why-tg" id={`why-${i + 1}`} aria-controls={`whyp-${i + 1}`} />}
              <div className="pick-meta">
                <Logo name={r?.firm ?? s.headline} firm={r?.firm} url={src} className="sm" />
                <b>{r?.firm ?? (src ? label(src) : "")}</b>
                {r?.category && <span className="tag">{CATEGORY_LABEL[r.category]}</span>}
                {r && e.ranking && (
                  <label className="pick-score" htmlFor={`why-${i + 1}`} title="How this scored">
                    <b>{r.score}</b> <span className="chev" aria-hidden>▾</span>
                  </label>
                )}
                {!!s.sources?.length && (
                  <span className="pick-src">
                    {s.sources.map((u) => <SourceChip key={u} url={u} title={`${kind(u)} · ${label(u)}`} />)}
                  </span>
                )}
              </div>
              <h2 className="pick-title">{s.headline}</h2>
              {s.why && <p className="pick-why"><b>Why it matters</b> {s.why}</p>}
              {s.body && (
                <details className="story-more">
                  <summary><span className="closed">Show details</span><span className="opened">Hide details</span> <span className="chev" aria-hidden>▾</span></summary>
                  <p className="story-body">{s.body}</p>
                </details>
              )}
              {r && e.ranking && <WhyRank ranking={e.ranking} r={r} id={`whyp-${i + 1}`} />}
            </div>
          </section>
        );
      })}
      <OpenFromHash />
      {e.outro && <p className="ed-outro">{e.outro}</p>}
      <p className="disclaimer">Not financial advice. Prop firm accounts are mostly simulated, and most traders do not receive a payout.</p>
    </div>
  );
}
