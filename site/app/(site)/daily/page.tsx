import type { Metadata } from "next";
import Link from "next/link";
import { getEditions, isPreview } from "@/lib/db";
import type { EditionSummary } from "@/lib/types";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Daily newsletter" };

const COLS = 21; // editions shown in the tracker
const ROWS = 10; // firms shown in the tracker
const COVER = 5; // stories listed on the cover before "+N more"

const at = (d: string) => new Date(`${d}T12:00:00Z`);
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => at(d).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const slug = (f: string) => f.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const short = (s: string) => s.replace(/^Funded Tape:\s*/, "");

type Story = EditionSummary["stories"][number] & { date: string; n: number };

export default async function Daily({ searchParams }: { searchParams: Promise<{ preview?: string; firm?: string }> }) {
  const { preview, firm: firmParam } = await searchParams;
  const drafts = isPreview(preview);
  const editions = await getEditions(drafts);
  const q = drafts ? `?preview=${encodeURIComponent(preview!)}` : "";
  const href = (d: string, n?: number) => `/daily/${d}${q}${n ? `#s-${n}` : ""}`;
  const firmHref = (f: string | null) => {
    const p = new URLSearchParams(drafts ? { preview: preview! } : {});
    if (f) p.set("firm", slug(f));
    const s = p.toString();
    return `/daily${s ? `?${s}` : ""}`;
  };

  const stories: Story[] = editions.flatMap((e) =>
    (e.stories ?? []).map((s, i) => ({ ...s, date: e.edition_date, n: i + 1 })),
  );
  const names = new Map<string, string>(); // slug → display name
  const count = new Map<string, number>();
  for (const s of stories) {
    if (!s.firm) continue;
    const k = slug(s.firm);
    names.set(k, names.get(k) ?? s.firm);
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const cols = editions.slice(0, COLS).reverse(); // oldest → newest
  const rowsAll = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a.localeCompare(b));
  const selected = firmParam && names.has(firmParam) ? firmParam : null;
  const rows = rowsAll.slice(0, ROWS);
  if (selected && !rows.includes(selected)) rows.push(selected);
  const max = Math.max(1, ...rows.map((r) => count.get(r)!));
  const firmStories = selected ? stories.filter((s) => s.firm && slug(s.firm) === selected) : [];

  const cover = editions[0];
  const rest = editions.slice(1);

  return (
    <div className="daily">
      <div className="page-head">
        <div className="eyebrow">Daily newsletter</div>
        <h1>The prop firm news you can&apos;t miss</h1>
      </div>
      {drafts && <div className="draft-banner">Preview mode: drafts are shown. Only published editions are public.</div>}
      {!cover && <div className="empty">The first edition is on its way.</div>}

      {cover && (
        <section className="cover">
          <div>
            <div className="eyebrow">
              {fmt(cover.edition_date, { weekday: "long", month: "long", day: "numeric" })}
              {cover.status === "draft" && <span className="badge">Draft</span>}
            </div>
            <h2>{short(cover.subject)}</h2>
            {cover.preview && <p>{cover.preview}</p>}
            <Link className="btn primary" href={href(cover.edition_date)}>Read this edition →</Link>
          </div>
          <ol className="cover-list">
            {(cover.stories ?? []).slice(0, COVER).map((s, i) => (
              <li key={i}>
                <Logo name={s.firm ?? s.headline} firm={s.firm} url={s.url} />
                <Link href={href(cover.edition_date, i + 1)}>{s.headline}</Link>
              </li>
            ))}
            {cover.stories.length > COVER && (
              <li className="more"><Link href={href(cover.edition_date, COVER + 1)}>+{cover.stories.length - COVER} more stories</Link></li>
            )}
          </ol>
        </section>
      )}

      {rows.length > 0 && (
        <section>
          <div className="sec-head">
            <h2>Who made the news</h2>
            <span>Last {cols.length} editions · tap a logo to open that day, a firm to see only its stories</span>
          </div>
          <div className="tracker" role="table" aria-label="Firms by edition">
            <div className="tr-row tr-head" role="row" style={{ gridTemplateColumns: `var(--tr-firm) repeat(${cols.length}, var(--tr-cell)) var(--tr-count)` }}>
              <span className="tr-firm" role="columnheader">Firm</span>
              {cols.map((e) => (
                <Link key={e.edition_date} href={href(e.edition_date)} role="columnheader"
                      className={`tr-day${at(e.edition_date).getUTCDay() === 1 ? " mon" : ""}`}
                      title={fmt(e.edition_date, { weekday: "short", month: "short", day: "numeric" })}>
                  {at(e.edition_date).getUTCDate()}
                </Link>
              ))}
              <span className="tr-count" role="columnheader">Stories</span>
            </div>
            {rows.map((k) => {
              const name = names.get(k)!;
              return (
                <div key={k} role="row" className={`tr-row${selected === k ? " on" : ""}`}
                     style={{ gridTemplateColumns: `var(--tr-firm) repeat(${cols.length}, var(--tr-cell)) var(--tr-count)` }}>
                  <Link className="tr-firm" href={selected === k ? firmHref(null) : firmHref(name)} role="rowheader">
                    <Logo name={name} firm={name} className="sm" />
                    <span>{name}</span>
                  </Link>
                  {cols.map((e) => {
                    const i = (e.stories ?? []).findIndex((s) => s.firm && slug(s.firm) === k);
                    return i < 0 ? (
                      <span key={e.edition_date} className="tr-cell" role="cell"><i /></span>
                    ) : (
                      <Link key={e.edition_date} className="tr-cell hit" role="cell" href={href(e.edition_date, i + 1)}
                            title={`${fmt(e.edition_date, { month: "short", day: "numeric" })}: ${e.stories[i].headline}`}>
                        <Logo name={name} firm={name} className="xs" />
                      </Link>
                    );
                  })}
                  <span className="tr-count" role="cell"><b style={{ width: `${(count.get(k)! / max) * 100}%` }} />{count.get(k)}</span>
                </div>
              );
            })}
          </div>
          <p className="fine">
            {cols.length > 0 && <>{fmt(cols[0].edition_date, { month: "short", day: "numeric" })} → {fmt(cols[cols.length - 1].edition_date, { month: "short", day: "numeric" })}. </>}
            {rowsAll.length > rows.length && <>Showing the {rows.length} firms with the most stories of {rowsAll.length}. </>}
            One story per firm per day, so a busy firm can&apos;t fill an edition.
          </p>
        </section>
      )}

      {selected && (
        <section>
          <div className="sec-head">
            <h2>{names.get(selected)} in the news</h2>
            <Link href={firmHref(null)}>Show all firms ×</Link>
          </div>
          {firmStories.map((s) => (
            <article className="post" key={`${s.date}-${s.n}`}>
              <Logo name={s.firm ?? s.headline} firm={s.firm} url={s.url} />
              <div>
                <div className="post-meta">
                  <b>{s.firm}</b>
                  <time dateTime={s.date}>{fmt(s.date, { weekday: "short", month: "short", day: "numeric" })}</time>
                </div>
                <Link className="post-title" href={href(s.date, s.n)}>{s.headline}</Link>
              </div>
            </article>
          ))}
        </section>
      )}

      {rest.length > 0 && (
        <section>
          <div className="sec-head">
            <h2>Earlier editions</h2>
            <span>{editions.length} editions so far · one a day</span>
          </div>
          <div className="ed-grid">
            {rest.map((e) => {
              const firms = [...new Map((e.stories ?? []).map((s) => [s.firm ?? s.url ?? s.headline, s])).values()];
              return (
                <Link key={e.edition_date} className="ed-card" href={href(e.edition_date)}>
                  <span className="stack">
                    {firms.slice(0, 6).map((s, i) => <Logo key={i} name={s.firm ?? s.headline} firm={s.firm} url={s.url} className="xs" />)}
                    {firms.length > 6 && <span className="more">+{firms.length - 6}</span>}
                  </span>
                  <span className="ed-date">
                    {fmt(e.edition_date, { weekday: "short", month: "short", day: "numeric" })} · {e.section_count} {e.section_count === 1 ? "story" : "stories"}
                    {e.status === "draft" && <span className="badge">Draft</span>}
                  </span>
                  <span className="ed-title">{short(e.subject)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
