import Link from "next/link";
import { getPublicSources } from "@/lib/db";
import { host } from "@/lib/sources";
import { BrandMark } from "./Sidebar";
import { Logo } from "./Logo";

// Right rail shared by Home, Daily and each edition: the "Read the daily" card and the Top 5 sources by weight.
export async function SiteRail({ cta = { href: "/daily", label: "Read today's edition" } }: { cta?: { href: string; label: string } }) {
  const reg = await getPublicSources();
  const top = reg.sources
    .filter((s) => s.status === "active")
    .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0))
    .slice(0, 5);
  return (
    <div className="rail-sticky">
      <div className="card rail-intro">
        <BrandMark />
        <h3>Read the daily</h3>
        <p>The few prop firm changes that matter, each checked against the firm&apos;s own page. Free.</p>
        <Link className="btn primary block" href={cta.href}>{cta.label}</Link>
        <Link className="btn block" href="/sources/suggest">Suggest a source</Link>
      </div>
      <div className="card">
        <div className="rail-head">
          <h3>Top sources</h3>
          <Link href="/sources">See all</Link>
        </div>
        {top.length === 0 && <div className="empty">No sources yet.</div>}
        {top.map((s, i) => (
          <div className="top-src" key={s.id}>
            <span className="n">{i + 1}</span>
            <Logo name={s.name} url={s.url} />
            <span className="top-src-name">
              <Link className="name" href={`/sources/${s.slug}`}>{s.name}</Link>
              <small>{host(s.url)} · weight {(s.weight ?? 0).toFixed(2)}</small>
            </span>
            <Link className="pill-soft" href={`/sources/${s.slug}`}>View</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
