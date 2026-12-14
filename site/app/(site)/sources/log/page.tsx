import type { Metadata } from "next";
import Link from "next/link";
import { getSubmissionsLog } from "@/lib/db";
import { host } from "@/lib/sources";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Submissions log" };

const LABEL = { pending: "Waiting", accepted: "Added", rejected: "Not added", duplicate: "Already tracked" } as const;
const day = (d: string) => new Date(d).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });

export default async function Log() {
  const rows = await getSubmissionsLog(200);
  return (
    <article className="article wide">
      <Link className="back" href="/sources">← All sources</Link>
      <h1>Submissions log</h1>
      <p className="lede">Every source readers suggested, and what we decided. Nothing is removed from this list.</p>
      {rows.length === 0 && <div className="empty">No suggestions yet. <Link href="/sources/suggest">Be the first →</Link></div>}
      <div className="src-table">
        {rows.map((r) => (
          <div className="log-row" key={r.id}>
            <time>{day(r.created_at)}</time>
            <span>
              {r.source_slug ? <Link href={`/sources/${r.source_slug}`}>{host(r.url)}</Link> : host(r.url)}
              {r.reason && <small>{r.reason}</small>}
            </span>
            <span className={`tag st-${r.status}`}>{LABEL[r.status]}</span>
          </div>
        ))}
      </div>
    </article>
  );
}
