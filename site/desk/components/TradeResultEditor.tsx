"use client";

import { useState } from "react";
import { signedR } from "@/desk/logic";
import type { Trade } from "@/desk/types";

// Win/Loss and R: the only fields that change after saving (PRD §5.1).
// Tapping the selected side again clears it.
export function TradeResultEditor({ trade, onSave }: { trade: Trade; onSave: (result: "win" | "loss" | null, r: number | null) => Promise<string | null> }) {
  const [r, setR] = useState(trade.r == null ? "" : String(trade.r));
  const [error, setError] = useState("");

  async function commit(result: "win" | "loss" | null, rText: string) {
    const n = rText.trim() ? Number(rText) : null;
    if (n !== null && !(n > 0 && n <= 100)) return setError("R must be a positive number");
    setError("");
    const err = await onSave(result, n);
    if (err) setError(err);
  }

  return (
    <div className="dq-row" style={{ flexWrap: "wrap" }}>
      <div className="dq-seg" role="group" aria-label={`${trade.pair} result`}>
        {(["win", "loss"] as const).map((v) => (
          <button key={v} aria-pressed={trade.result === v} onClick={() => commit(trade.result === v ? null : v, r)}>
            {v === "win" ? "Win" : "Loss"}
          </button>
        ))}
      </div>
      <input
        className="dq-input dq-num-in"
        inputMode="decimal"
        value={r}
        placeholder="R"
        aria-label={`${trade.pair} R`}
        onChange={(e) => setR(e.target.value)}
        onBlur={() => r !== (trade.r == null ? "" : String(trade.r)) && commit(trade.result, r)}
      />
      <span className="muted small">{signedR(trade.result, trade.r)}</span>
      {error && <span className="dq-error">{error}</span>}
    </div>
  );
}
