import type { Metadata } from "next";
import Link from "next/link";
import { getEditions, isPreview } from "@/lib/db";
import { SiteRail } from "@/components/SiteRail";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Daily newsletter" };

const at = (d: string) => new Date(`${d}T12:00:00Z`);
const weekday = (d: string) => at(d).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
const month = (d: string) => at(d).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
const dayNum = (d: string) => at(d).getUTCDate();

export default async function Daily({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const { preview } = await searchParams;
  const drafts = isPreview(preview);
  const editions = await getEditions(drafts);
  const q = drafts ? `?preview=${encodeURIComponent(preview!)}` : "";
  const latest = editions.find((e) => e.status === "published") ?? editions[0];
  return (
    <>
      <div className="page-head">
        <div className="eyebrow">Daily newsletter</div>
        <h1>The prop firm news you can&apos;t miss</h1>
        <p>What changed, why it matters for your next account, and the source. Every fact is checked against the firm&apos;s own page.</p>
      </div>
      {drafts && <div className="draft-banner">Preview mode: drafts are shown. Only published editions are public.</div>}
      <div className="home-grid flush">
        <div>
          <div className="feed-head">
            <h2>All editions</h2>
            <span className="live-off">{editions.length} so far · one a day</span>
          </div>
          {editions.length === 0 && <div className="empty">The first edition is on its way.</div>}
          {editions.map((e) => {
            const href = `/daily/${e.edition_date}${q}`;
            return (
              <article className="post" key={e.edition_date}>
                <span className="date-tile" aria-hidden><small>{month(e.edition_date)}</small>{dayNum(e.edition_date)}</span>
                <div>
                  <div className="post-meta">
                    <b>Funded Tape</b>
                    <time dateTime={e.edition_date}>{weekday(e.edition_date)}</time>
                    {e.status === "draft" && <span className="badge">Draft</span>}
                  </div>
                  <Link className="post-title" href={href}>{e.subject}</Link>
                  {e.preview && <p className="post-sub">{e.preview}</p>}
                  {e.headlines.length > 0 && (
                    <ol className="post-list">{e.headlines.map((h) => <li key={h}>{h}</li>)}</ol>
                  )}
                  <div className="post-foot">
                    <span className="cat">{e.headlines.length} {e.headlines.length === 1 ? "story" : "stories"}</span>
                    <Link className="read-link" href={href}>Read →</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <aside className="rail">
          <SiteRail cta={latest ? { href: `/daily/${latest.edition_date}${q}`, label: "Read the latest edition" } : undefined} />
        </aside>
      </div>
    </>
  );
}
