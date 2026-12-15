"use client";

import { useState } from "react";
import { finishCheck, stopWork, type StopResult } from "@/desk/useDesk";
import { TradeHead } from "@/desk/components/TradeRow";
import { TradeResultEditor } from "@/desk/components/TradeResultEditor";
import type { Session, Trade } from "@/desk/types";

// Stop work (PRD §6): 1) complete today's trades, 2) check every rule, 3) the day's result.
// `owed`: the same check for a session we stopped for the trader (WORK-9), done later.
export function StopGate({
  session,
  trades,
  timeZone,
  setResult,
  onCancel,
  onDone,
  owed = false,
}: {
  session: Session;
  trades: Trade[];
  timeZone: string;
  setResult: (id: string, result: "win" | "loss" | null, r: number | null) => Promise<string | null>;
  onCancel: () => void;
  onDone: () => void;
  owed?: boolean;
}) {
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<StopResult | null>(null);

  const missing = trades.filter((t) => t.result == null || t.r == null);
  const unanswered = session.rules.filter((r) => answers[r.id] === undefined);

  async function submit() {
    setBusy(true);
    setError("");
    const res = owed ? await finishCheck(session.id, answers) : await stopWork(answers);
    setBusy(false);
    if (res.error) return setError(res.error);
    setDone(res.result!);
  }

  return (
    <div className="dq-sheet-bg">
      <div className="dq-sheet dq-stack" role="dialog" aria-label={owed ? "Finish the day's check" : "Stop work"}>
        {done ? (
          <>
            <p className="eyebrow">{owed ? "Day" : "Today"} · {done.trading_day}</p>
            {done.mark === "kept" && <p className="dq-mark kept" style={{ fontSize: 22 }}>✓ Kept</p>}
            {done.mark === "broken" && <p className="dq-mark broken" style={{ fontSize: 22 }}>✗ Broken</p>}
            {done.mark == null && <p className="dq-mark pending">No trades today · doesn&apos;t count for your streak</p>}
            {done.reason && <p className="muted">{done.reason}</p>}
            <div className="dq-row" style={{ gap: 24 }}>
              <div><div className="eyebrow">Current streak</div><div className="dq-big">{done.current_streak}</div></div>
              <div><div className="eyebrow">Best</div><div className="dq-big">{done.best_streak}</div></div>
            </div>
            <button className="dq-btn primary big" onClick={onDone}>{owed ? "Done" : "Done for today"}</button>
          </>
        ) : (
          <>
            <div className="dq-row between">
              <span className="dq-sheet-title">{owed ? `Finish ${session.trading_day}` : "Stop work"}</span>
              <button className="dq-btn quiet" onClick={onCancel} disabled={busy}>{owed ? "Later" : "Keep working"}</button>
            </div>
            {owed && <p className="muted small">We stopped work for you because nobody answered the check-in. Finish the check and that day gets its ✓ or ✗.</p>}

            <h2>1 · {owed ? "That day's" : "Today's"} trades{missing.length ? ` · ${missing.length} to finish` : " · all done ✓"}</h2>
            {trades.length === 0 ? (
              <p className="muted small">No trades today, so nothing to do here.</p>
            ) : (
              <ul className="dq-list">
                {trades.map((t) => (
                  <li key={t.id} className="dq-stack">
                    <TradeHead trade={t} timeZone={timeZone} />
                    <TradeResultEditor trade={t} onSave={(res, r) => setResult(t.id, res, r)} />
                  </li>
                ))}
              </ul>
            )}

            <h2>2 · Check your rules</h2>
            {session.rules.length === 0 ? (
              <p className="muted small">You have no rules yet. Today counts only whether every trade was planned.</p>
            ) : (
              <ul className="dq-list">
                {session.rules.map((rule) => (
                  <li key={rule.id} className="dq-rule-ans">
                    <span>{rule.text}</span>
                    <div className="dq-seg" role="group" aria-label={rule.text}>
                      <button aria-pressed={answers[rule.id] === true} onClick={() => setAnswers((a) => ({ ...a, [rule.id]: true }))}>✓ Kept</button>
                      <button aria-pressed={answers[rule.id] === false} onClick={() => setAnswers((a) => ({ ...a, [rule.id]: false }))}>✗ Broke</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {error && <p className="dq-error" role="alert">{error}</p>}
            <button className="dq-btn primary big" onClick={submit} disabled={busy || missing.length > 0 || unanswered.length > 0}>
              {missing.length > 0 ? `${missing.length} trade${missing.length > 1 ? "s" : ""} still need${missing.length > 1 ? "" : "s"} a result` : unanswered.length > 0 ? `${unanswered.length} rule${unanswered.length > 1 ? "s" : ""} left to check` : busy ? "Checking…" : "See today's result"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
