"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CATEGORY_LABEL, type Category, type Stats } from "@/lib/types";
import { FlowField } from "./FlowField";
import { Logo } from "./Logo";

const POLL_MS = 30_000;
const ROTATE_MS = 5_000;
const KIND_LABEL: Record<string, string> = {
  official: "Official", x: "X", press: "Press", community: "Community",
  youtube: "YouTube", review: "Review", other: "Other",
};

const n = (v: number) => v.toLocaleString("en-US");
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${Math.max(m, 1)}m`;
  if (m < 60 * 24) return `${Math.round(m / 60)}h`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export function LiveHome({ initial, rail }: { initial: Stats; rail: React.ReactNode }) {
  const [stats, setStats] = useState(initial);
  const [pulse, setPulse] = useState(0);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [slot, setSlot] = useState(0);
  const [cat, setCat] = useState<Category | "all">("all");
  const seen = useRef(new Set(initial.latest.map((p) => p.id)));

  // poll for new counts and picks
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const res = await fetch("/api/stats", { cache: "no-store" });
        if (!res.ok) return;
        const next: Stats = await res.json();
        const added = next.latest.filter((p) => !seen.current.has(p.id)).map((p) => p.id);
        added.forEach((i) => seen.current.add(i));
        if (added.length) {
          setFresh(new Set(added));
          setPulse((v) => v + 1);
          setSlot(0);
        }
        setStats(next);
      } catch {
        /* offline: keep last numbers */
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, []);

  // rotate the caption through the latest picks
  useEffect(() => {
    if (stats.latest.length < 2) return;
    const id = setInterval(() => setSlot((s) => (s + 1) % stats.latest.length), ROTATE_MS);
    return () => clearInterval(id);
  }, [stats.latest.length]);

  const current = stats.latest[slot % Math.max(stats.latest.length, 1)];
  const kinds = Object.entries(stats.sourceKinds).sort((a, b) => b[1] - a[1]);
  const cats = (Object.keys(CATEGORY_LABEL) as Category[]).filter((c) => stats.latest.some((p) => p.category === c));
  const shown = cat === "all" ? stats.latest : stats.latest.filter((p) => p.category === cat);

  return (
    <>
      <div className="flow">
        <FlowField sources={stats.sources} pulse={pulse} />
        <div className="flow-caption" style={{ top: "calc(50% + 52px)" }}>
          <div className="k">Latest pick</div>
          {current ? (
            <>
              <a href={current.url} target="_blank" rel="noreferrer">{current.title}</a>
              <div className="src">{current.source}</div>
            </>
          ) : (
            <div className="src">No picks yet. They appear here the moment a bot picks one.</div>
          )}
        </div>
      </div>
      <p className="flow-note">
        Each line is a source. Lines that tell the same story gather into a bundle; the gate lets only a few
        bundles through, and those become the newsletter.
      </p>

      <div className="home-grid">
        <div>
          <div className="stats">
            <div className="stat">
              <div className="lbl"><small>01</small>Watch</div>
              <b>{n(stats.sources)}</b>
              <div className="meta" title={kinds.map(([k, v]) => `${KIND_LABEL[k] ?? k} ${v}`).join(" · ")}>sources</div>
            </div>
            <div className="stat">
              <div className="lbl"><small>02</small>Collect</div>
              <b>{n(stats.items)}</b>
              <div className="meta">items · {n(stats.items24h)} today</div>
            </div>
            <div className="stat">
              <div className="lbl"><small>03</small>Pick</div>
              <b>{n(stats.picks)}</b>
              <div className="meta">picks · {n(stats.picks24h)} today</div>
            </div>
            <div className="stat">
              <div className="lbl"><small>04</small>Publish</div>
              <b>{n(stats.editions)}</b>
              <div className="meta">{stats.latestEdition ? `latest ${stats.latestEdition}` : "editions"}</div>
            </div>
          </div>

          <div className="chips-bar" role="group" aria-label="Filter by category">
            <button type="button" className="chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>All</button>
            {cats.map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
                {CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>

          <div className="feed-head">
            <h2>Latest picks</h2>
            <span className="live">Live · updates every 30s</span>
          </div>
          {shown.length === 0 && <div className="empty">Nothing picked yet.</div>}
          {shown.map((p, i) => (
            <div key={p.id}>
              <article className={`post${fresh.has(p.id) ? " fresh" : ""}`}>
                <Logo name={p.firm ?? p.source} firm={p.firm} url={p.url} />
                <div>
                  <div className="post-meta">
                    <b>{p.firm ?? p.source}</b>
                    <time dateTime={p.picked_at}>{ago(p.picked_at)}</time>
                  </div>
                  <a className="post-title" href={p.url} target="_blank" rel="noreferrer">{p.title}</a>
                  <div className="post-foot">
                    {p.category && <span className={`cat cat-${p.category}`}>{CATEGORY_LABEL[p.category]}</span>}
                    <span>via {p.source}</span>
                  </div>
                </div>
              </article>
              {i === 1 && <Promo />}
            </div>
          ))}
          {shown.length < 2 && <Promo />}
          <Banner />
        </div>
        <aside className="rail">{rail}</aside>
      </div>
    </>
  );
}

function Promo() {
  return (
    <div className="card promo">
      <div>
        <h3>Every pick, scored in public</h3>
        <p>
          Official pages first, readers second, sponsors never. Each source has a weight you can inspect, and each pick
          shows the formula that put it in the Top 10.
        </p>
        <div className="cta">
          <Link className="btn primary" href="/how-we-pick">How we pick</Link>
          <Link className="btn ghost" href="/sources">Our sources</Link>
        </div>
      </div>
      <svg className="promo-art" viewBox="0 0 120 96" fill="none" aria-hidden>
        {[14, 26, 38, 50, 62, 74, 86].map((y, k) => (
          <path key={y} d={`M4 ${y} C 40 ${y}, 50 48, 76 48`} stroke="currentColor" strokeOpacity={k % 3 === 1 ? 0.9 : 0.25} strokeWidth="1.5" />
        ))}
        <path d="M76 12v72" stroke="currentColor" strokeOpacity=".35" />
        <rect x="90" y="30" width="24" height="34" rx="3" fill="currentColor" />
        <path d="M95 39h14M95 45h14M95 51h9" stroke="var(--on-accent)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function Banner() {
  return (
    <div className="banner">
      <div>
        <h3>One edition a day.<br />Only what changed.</h3>
        <p>Rule changes, payouts, pricing and launches from the prop firms you trade, with why it matters and the source.</p>
        <Link className="btn" href="/daily">Read the daily →</Link>
      </div>
      <svg className="banner-art" viewBox="0 0 160 110" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden>
        <path d="M4 100 L24 80 L38 88 L56 60 L70 70 L88 38 L104 52 L122 20 L138 34 L156 6" strokeOpacity=".95" />
        <path d="M4 104 L28 90 L44 96 L62 76 L78 84 L96 58 L112 68 L130 44 L156 30" strokeOpacity=".5" />
        <path d="M4 108 L30 100 L50 104 L70 92 L90 98 L110 82 L132 86 L156 64" strokeOpacity=".3" />
      </svg>
    </div>
  );
}
