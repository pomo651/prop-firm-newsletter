import Link from "next/link";
import { getStats } from "@/lib/db";
import { LiveHome } from "@/components/LiveHome";
import { SiteRail } from "@/components/SiteRail";

export const dynamic = "force-dynamic";

export default async function Home() {
  const stats = await getStats();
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
      <LiveHome initial={stats} rail={<SiteRail />} />
    </div>
  );
}
