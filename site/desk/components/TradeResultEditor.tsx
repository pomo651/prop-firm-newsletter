"use client";

import { useState } from "react";
import { signedR } from "@/desk/logic";
import type { Trade } from "@/desk/types";

// Win/Loss and R: the only fields that change after saving (PRD §5.1).
// Tapping the selected side again clears it. The tapped side is kept locally, so an R typed
// before that save comes back is saved with it instead of clearing it.
export function TradeResultEditor({ trade, onSave }: { trade: Trade; onSave: (result: "win" | "loss" | null, r: number | null) => Promise<string | null> }) {
  const [r, setR] = useState(trade.r == null ? "" : String(trade.r));
  const [result, setResult] = useState(trade.result);
  // A newer saved value from the server wins (React's "adjust state when a prop changes" pattern).
  const [saved, setSaved] = useState(trade.result);
  if (trade.result !== saved) {
    setSaved(trade.result);
    setResult(trade.result);
  }
  const [error, setError] = useState("");

  async function commit(next: "win" | "loss" | null, rText: string) {
    const n = rText.trim() ? Number(rText) : null;
    if (n !== null && !(n > 0 && n <= 100)) return setError("R must be a positive number");
    setError("");
    setResult(next);
    const err = await onSave(next, n);
    if (err) setError(err);
  }

  return (
    <div className="dq-row" style={{ flexWrap: "wrap" }}>
      <div className="dq-seg" role="group" aria-label={`${trade.pair} result`}>
        {(["win", "loss"] as const).map((v) => (
          <button key={v} aria-pressed={result === v} onClick={() => commit(result === v ? null : v, r)}>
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
        onBlur={() => r !== (trade.r == null ? "" : String(trade.r)) && commit(result, r)}
      />
      <span className="muted small">{signedR(result, trade.r)}</span>
      {error && <span className="dq-error">{error}</span>}
    </div>
  );
}
