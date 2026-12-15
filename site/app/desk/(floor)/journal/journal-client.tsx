"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PageFrame, useFloorShell } from "@/desk/components/FloorShell";
import { TradeHead } from "@/desk/components/TradeRow";
import { TradeResultEditor } from "@/desk/components/TradeResultEditor";
import { desk } from "@/desk/supabase";
import { localDay, signedR } from "@/desk/logic";
import type { DayMark, Streak, Trade } from "@/desk/types";

// Dashboard (PRD §11): Day and Month views, results, streak card. Private.

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function monthStart(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}
function addMonths(iso: string, n: number) {
  const d = new Date(`${monthStart(iso)}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}
function monthEnd(iso: string) {
  return addDays(addMonths(iso, 1), -1);
}
function dayTitle(iso: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", weekday: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

function Mark({ m }: { m: DayMark | undefined }) {
  if (!m) return <span className="muted small">No trades · doesn&apos;t count</span>;
  if (m.mark === "kept") return <span className="dq-mark kept">✓ Kept</span>;
  if (m.mark === "broken") return <span className="dq-mark broken">✗ Broken</span>;
  return <span className="dq-mark pending">… Still at work</span>;
}

function Results({ trades }: { trades: Trade[] }) {
  const wins = trades.filter((t) => t.result === "win").length;
  const losses = trades.filter((t) => t.result === "loss").length;
  const total = trades.reduce((s, t) => s + (t.r == null ? 0 : t.result === "loss" ? -t.r : t.result === "win" ? t.r : 0), 0);
  return (
    <div className="dq-row" style={{ gap: 20, flexWrap: "wrap" }}>
      <div><div className="eyebrow">Trades</div><strong>{trades.length}</strong></div>
      <div><div className="eyebrow">Win / Loss</div><strong>{wins} / {losses}</strong></div>
      <div><div className="eyebrow">Total R</div><strong>{trades.length ? signedR(total < 0 ? "loss" : "win", Math.abs(Math.round(total * 100) / 100)) : "–"}</strong></div>
    </div>
  );
}

type Loaded = { trades: Trade[]; marks: DayMark[]; streak: Streak | null };

async function fetchRange(from: string, to: string): Promise<Loaded> {
  const sb = desk();
  const [t, m, s] = await Promise.all([
    sb.from("desk_trade").select("*").gte("trading_day", from).lte("trading_day", to).order("created_at", { ascending: false }),
    sb.rpc("desk_my_days", { p_from: from, p_to: to }),
    sb.rpc("desk_my_streak").single(),
  ]);
  return { trades: (t.data ?? []) as Trade[], marks: (m.data ?? []) as DayMark[], streak: (s.data ?? null) as Streak | null };
}

export function JournalClient() {
  const { d } = useFloorShell();
  const tz = d.profile?.time_zone ?? "America/New_York";
  const today = localDay(tz);
  const [view, setView] = useState<"day" | "month">("day");
  const [day, setDay] = useState<string | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [marks, setMarks] = useState<DayMark[]>([]);
  const [streak, setStreak] = useState<Streak | null>(null);
  const current = day ?? today;

  const ready = !!d.profile;
  const from = view === "day" ? current : monthStart(current);
  const to = view === "day" ? current : monthEnd(current);
  const apply = useCallback((r: Loaded) => {
    setTrades(r.trades);
    setMarks(r.marks);
    setStreak(r.streak);
  }, []);
  const load = useCallback(() => fetchRange(from, to).then(apply), [from, to, apply]);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    fetchRange(from, to).then((r) => alive && apply(r));
    return () => {
      alive = false;
    };
  }, [ready, from, to, apply]);

  const byDay = useMemo(() => {
    const map = new Map<string, Trade[]>();
    for (const t of trades) map.set(t.trading_day, [...(map.get(t.trading_day) ?? []), t]);
    return map;
  }, [trades]);

  const planned = trades.filter((t) => t.planned).length;

  return (
    <PageFrame
      title="Journal"
      actions={
        <div className="dq-seg" role="group" aria-label="View">
          <button aria-pressed={view === "day"} onClick={() => setView("day")}>Day</button>
          <button aria-pressed={view === "month"} onClick={() => setView("month")}>Month</button>
        </div>
      }
    >

      {streak && (
        <div className="dq-card go dq-row" style={{ gap: 32 }}>
          <div><div className="eyebrow">🔥 Current streak</div><div className="dq-big">{streak.current_streak}</div></div>
          <div><div className="eyebrow">Best streak</div><div className="dq-big">{streak.best_streak}</div></div>
        </div>
      )}

      {view === "day" ? (
        <>
          <div className="dq-row between">
            <button className="dq-btn icon" onClick={() => setDay(addDays(current, -1))} aria-label="Previous day">‹</button>
            <strong>{current === today ? `Today · ${planned}/${trades.length} planned` : `${dayTitle(current)} · ${planned}/${trades.length} planned`}</strong>
            <button className="dq-btn icon" onClick={() => setDay(addDays(current, 1))} disabled={current >= today} aria-label="Next day">›</button>
          </div>
          <div className="dq-card dq-stack">
            <div className="dq-row between" style={{ flexWrap: "wrap" }}>
              <Mark m={marks[0]} />
              {marks[0]?.reason && <span className="muted small">{marks[0].reason}</span>}
            </div>
            <Results trades={trades} />
          </div>
          <div className="dq-card">
            {trades.length === 0 ? (
              <p className="muted">No trades this day.</p>
            ) : (
              <ul className="dq-list">
                {trades.map((t) => (
                  <li key={t.id} className="dq-stack">
                    <TradeHead trade={t} timeZone={tz} />
                    <TradeResultEditor
                      trade={t}
                      onSave={async (res, r) => {
                        const e = await d.setResult(t.id, res, r);
                        await load();
                        return e;
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="dq-row between">
            <button className="dq-btn icon" onClick={() => setDay(addMonths(current, -1))} aria-label="Previous month">‹</button>
            <strong>{new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${monthStart(current)}T12:00:00Z`))}</strong>
            <button className="dq-btn icon" onClick={() => setDay(addMonths(current, 1))} disabled={monthStart(current) >= monthStart(today)} aria-label="Next month">›</button>
          </div>
          <div className="dq-card dq-stack">
            <div className="eyebrow">Planned this month</div>
            <div><span className="dq-big">{planned}</span> <span className="muted">/ {trades.length}</span></div>
            <div className="dq-bar" aria-hidden><i style={{ width: `${trades.length ? (planned / trades.length) * 100 : 0}%` }} /></div>
            <Results trades={trades} />
            <MonthGrid month={current} today={today} byDay={byDay} marks={marks} onPick={(iso) => { setDay(iso); setView("day"); }} />
            <p className="muted small">● planned · ○ unplanned · one dot per trade. Tap a day for details.</p>
          </div>
        </>
      )}
    </PageFrame>
  );
}

function MonthGrid({ month, today, byDay, marks, onPick }: { month: string; today: string; byDay: Map<string, Trade[]>; marks: DayMark[]; onPick: (iso: string) => void }) {
  const first = monthStart(month);
  const last = monthEnd(month);
  const lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday first
  const days: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let iso = first; iso <= last; iso = addDays(iso, 1)) days.push(iso);
  const markOf = new Map(marks.map((m) => [m.trading_day, m]));
  return (
    <div className="dq-cal">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => <div key={w} className="dow">{w}</div>)}
      {days.map((iso, i) =>
        iso ? (
          <button key={iso} className={iso === today ? "today" : iso > today ? "future" : undefined} onClick={() => onPick(iso)} disabled={iso > today}>
            <span className="small">
              {Number(iso.slice(8))}{" "}
              {markOf.get(iso)?.mark === "kept" ? "✓" : markOf.get(iso)?.mark === "broken" ? "✗" : ""}
            </span>
            <span className="dots">
              {(byDay.get(iso) ?? []).map((t) => <i key={t.id} className={t.planned ? "p" : "u"} />)}
            </span>
          </button>
        ) : (
          <span key={`x${i}`} />
        ),
      )}
    </div>
  );
}
