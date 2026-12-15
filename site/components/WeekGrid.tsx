"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_LABEL, type WeekStory } from "@/lib/types";
import { TOPICS, topicsOf } from "@/lib/topics";
import { Logo } from "./Logo";

const ROW = 1; // px; each card spans ceil(height + gap) rows so the grid packs like Substack's home
const GAP = 16;
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const weekday = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const href = (s: WeekStory) => `/daily/${s.edition_date}#s-${s.n}`;

export function WeekGrid({ stories }: { stories: WeekStory[] }) {
  const [topic, setTopic] = useState("all");
  const tagged = useMemo(() => stories.map((s) => ({ s, t: topicsOf(s) })), [stories]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    tagged.forEach(({ t }) => t.forEach((k) => (c[k] = (c[k] ?? 0) + 1)));
    return c;
  }, [tagged]);
  const shown = topic === "all" ? tagged : tagged.filter(({ t }) => t.includes(topic));
  // The newest #1 story is the big card; it sits on the second row once there are enough cards around it.
  const cards = shown.map(({ s }, i) => ({ s, big: i === 0 && shown.length >= 3 }));
  if (cards.length >= 8) cards.splice(4, 0, cards.shift()!);

  return (
    <>
      <TopicBar topic={topic} setTopic={setTopic} counts={counts} total={stories.length} />
      {cards.length === 0 && <div className="empty">No stories in the last 7 days yet.</div>}
      <Masonry key={topic}>
        {cards.map(({ s, big }) => (big ? <BigCard key={`${s.edition_date}-${s.n}`} s={s} /> : <Card key={`${s.edition_date}-${s.n}`} s={s} />))}
      </Masonry>
    </>
  );
}

function TopicBar({ topic, setTopic, counts, total }: { topic: string; setTopic: (t: string) => void; counts: Record<string, number>; total: number }) {
  const bar = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    check();
    el.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => { el.removeEventListener("scroll", check); window.removeEventListener("resize", check); };
  }, []);
  const pill = (key: string, label: string, n: number) => (
    <button key={key} type="button" className="topic" aria-pressed={topic === key} onClick={() => setTopic(key)}>
      {label}<small>{n}</small>
    </button>
  );
  return (
    <div className={`topic-wrap${more ? " more" : ""}`}>
      <div className="topic-bar" ref={bar} role="group" aria-label="Filter by topic">
        {pill("all", "All", total)}
        {TOPICS.filter((t) => counts[t.key]).map((t) => pill(t.key, t.label, counts[t.key]))}
      </div>
      {more && (
        <button type="button" className="topic-more" aria-label="More topics" onClick={() => bar.current?.scrollBy({ left: 320 })}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
        </button>
      )}
    </div>
  );
}

// Masonry: a CSS grid of 1px rows; each card spans as many rows as it is tall. Before hydration it is a plain grid.
function Masonry({ children }: { children: React.ReactNode }) {
  const grid = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el) return;
    const fit = (card: HTMLElement) => {
      const inner = card.firstElementChild as HTMLElement | null;
      const h = (inner ?? card).getBoundingClientRect().height;
      card.style.gridRowEnd = `span ${Math.ceil((h + GAP) / ROW)}`;
    };
    const cards = [...el.children] as HTMLElement[];
    const ro = new ResizeObserver(() => cards.forEach(fit));
    cards.forEach((c) => { fit(c); if (c.firstElementChild) ro.observe(c.firstElementChild); });
    setReady(true);
    return () => ro.disconnect();
  }, [children]);
  return <div ref={grid} className={`masonry${ready ? " ready" : ""}`}>{children}</div>;
}

function Foot({ s }: { s: WeekStory }) {
  return (
    <div className="wk-foot">
      {s.category ? <span className="tag">{CATEGORY_LABEL[s.category]}</span> : <span />}
      <span>#{s.n} · {day(s.edition_date)}</span>
    </div>
  );
}

function Card({ s }: { s: WeekStory }) {
  return (
    <div className="wk-cell">
      <Link className="wk" href={href(s)}>
        <div className="wk-who"><Logo name={s.firm ?? s.source ?? "?"} firm={s.firm} url={s.url} className="xs" /><b>{s.firm ?? s.source}</b></div>
        <div className="wk-title">{s.headline}</div>
        {s.why && <div className="wk-inset"><p><b>Why it matters</b> {s.why}</p></div>}
        <Foot s={s} />
      </Link>
    </div>
  );
}

function BigCard({ s }: { s: WeekStory }) {
  return (
    <div className="wk-cell big">
      <Link className="wk big" href={href(s)}>
        <div className="wk-cover">
          <Logo name={s.firm ?? s.source ?? "?"} firm={s.firm} url={s.url} className="xl" />
          <span>Top story · {weekday(s.edition_date)}</span>
        </div>
        <div className="wk-pad">
          <div className="wk-who"><Logo name={s.firm ?? s.source ?? "?"} firm={s.firm} url={s.url} className="xs" /><b>{s.firm ?? s.source}</b></div>
          <h3 className="wk-big-title">{s.headline}</h3>
          {s.body && <p className="wk-body">{s.body}</p>}
          <Foot s={s} />
        </div>
      </Link>
    </div>
  );
}
