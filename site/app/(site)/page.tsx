import Link from "next/link";
import { getPublicSources, getStats } from "@/lib/db";
import { host } from "@/lib/sources";
import { LiveHome } from "@/components/LiveHome";
import { BrandMark } from "@/components/Sidebar";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [stats, reg] = await Promise.all([getStats(), getPublicSources()]);
  const top = reg.sources
    .filter((s) => s.status === "active")
    .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0))
    .slice(0, 5);

  const rail = (
    <div className="rail-sticky">
      <div className="card rail-intro">
        <BrandMark />
        <h3>Read the daily</h3>
        <p>The few prop firm changes that matter, each checked against the firm&apos;s own page. Free.</p>
        <Link className="btn primary block" href="/daily">Read today&apos;s edition</Link>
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
            <span className="avatar" aria-hidden>{s.name.slice(0, 1).toUpperCase()}</span>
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

  return (
    <div className="home">
      <section className="hero-band">
        <div className="hero-inner">
          <div className="eyebrow">Funded Tape · Daily</div>
          <h1>
            Prop firms change something every day. <span>Only a few changes matter.</span>
          </h1>
          <p>
            We watch <b>{stats.sources.toLocaleString("en-US")}</b> sources, group what they say, score it and keep the few
            changes that matter for your next account. Independent and free.
          </p>
          <div className="cta">
            <Link className="btn primary" href="/daily">Read the latest newsletter →</Link>
            <Link className="btn ghost" href="/how-we-pick">How we pick</Link>
          </div>
        </div>
      </section>
      <LiveHome initial={stats} rail={rail} />
    </div>
  );
}
