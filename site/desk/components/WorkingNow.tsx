"use client";

import { plannedLabel } from "@/desk/logic";
import type { FloorRow } from "@/desk/types";

// Phone "Working now" list (ARCHITECTURE.md §5): name, desk, planned count. No money, no Win/Loss.
export function WorkingNow({ rows }: { rows: FloorRow[] }) {
  return (
    <div className="dq-card">
      <div className="eyebrow">At work now · {rows.length}</div>
      {rows.length === 0 ? (
        <p className="muted small">Nobody is at work right now.</p>
      ) : (
        <ul className="dq-list">
          {rows.map((r) => (
            <li key={r.user_id} className="dq-row between">
              <span className="dq-row">
                <span className="dq-dot" style={{ background: r.color }} aria-hidden />
                <strong>{r.display_name}</strong>
                <span className="muted small">{r.desk_no ? `Desk ${String(r.desk_no).padStart(2, "0")}` : "No desk"}</span>
                {r.wired && <span className="dq-wired-tag">🎧 Wired in</span>}
              </span>
              <span className="small">{plannedLabel(r.planned, r.trades)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
