"use client";

import { TradeHead } from "@/desk/components/TradeRow";
import { TradeResultEditor } from "@/desk/components/TradeResultEditor";
import type { Trade } from "@/desk/types";

export function TodayTrades({
  trades,
  timeZone,
  setResult,
}: {
  trades: Trade[];
  timeZone: string;
  setResult: (id: string, result: "win" | "loss" | null, r: number | null) => Promise<string | null>;
}) {
  const planned = trades.filter((t) => t.planned).length;
  return (
    <div className="dq-card">
      <div className="eyebrow">Today · {planned}/{trades.length} planned</div>
      {trades.length === 0 ? (
        <p className="muted small">No trades yet. Tap + to log one.</p>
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
    </div>
  );
}
