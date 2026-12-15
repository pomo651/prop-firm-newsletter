import Link from "next/link";
import { getStats, getWeekStories } from "@/lib/db";
import { WeekGrid } from "@/components/WeekGrid";

export const dynamic = "force-dynamic";

const n = (v: number) => v.toLocaleString("en-US");
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export default async function Home() {
  const [stats, stories] = await Promise.all([getStats(), getWeekStories(7)]);
  const dates = [...new Set(stories.map((s) => s.edition_date))];
  return (
    <div className="home">
      <section className="hero-card">
        <div className="eyebrow">Funded Tape · Daily</div>
        <h1>Prop firms change something every day. Only a few changes matter.</h1>
        <p>
          We watch <b>{n(stats.sources)}</b> sources, group what they say, score it and keep the few changes that matter
          for your next account. Independent and free.
        </p>
        <div className="cta">
          <Link className="btn primary" href="/daily">Read the latest newsletter →</Link>
          <Link className="btn ghost" href="/how-we-pick">How we pick</Link>
        </div>
        <div className="hero-nums">
          <span><b>{n(stats.sources)}</b> sources</span>
          <span><b>{n(stats.items)}</b> items collected</span>
          <span><b>{n(stats.picks)}</b> picks</span>
          <span><b>{n(stats.editions)}</b> editions</span>
        </div>
      </section>

      <Link href="/desk" className="desk-promo">
        <span>
          <span className="eyebrow">New · Trading Desk</span>
          <b>Trade next to other traders. Keep your own rules.</b>
          <span className="desk-promo-sub">A free online office: sit at a desk, log every trade, check your rules, build a streak.</span>
        </span>
        <span className="btn primary">Go to the desk</span>
      </Link>

      <div className="week-head">
        <h2>This week&apos;s Top 10s</h2>
        <span>
          {stories.length} stories from {dates.length} {dates.length === 1 ? "edition" : "editions"}
          {dates.length > 0 && ` · ${day(dates[dates.length - 1])} – ${day(dates[0])}`}
        </span>
      </div>
      <WeekGrid stories={stories} />
    </div>
  );
}
