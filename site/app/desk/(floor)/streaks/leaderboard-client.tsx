"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/desk/components/FloorShell";
import { RowsSkeleton } from "@/desk/components/Skeletons";
import { desk } from "@/desk/supabase";

// Public streak leaderboard (PRD §12). Names and colors only: no money, R, Win/Loss or rules.
type Row = { display_name: string; color: string; current_streak: number; best_streak: number };

export function LeaderboardClient() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    desk().rpc("desk_leaderboard").then(({ data }) => setRows((data ?? []) as Row[]));
  }, []);
  return (
    <PageFrame title="🏆 Streaks">
      <p className="muted">Ranked by current streak: trading days in a row where every trade was planned and no rule broke. On a tie, whoever got there first ranks higher. This rewards discipline, not profit.</p>
      <div className="dq-card">
        {rows === null ? (
          <RowsSkeleton rows={5} />
        ) : rows.length === 0 ? (
          <p className="muted">Nobody has kept a day yet. Will you be first?</p>
        ) : (
          <table className="dq-table">
            <thead>
              <tr><th>#</th><th>Trader</th><th>Current</th><th>Best</th></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</td>
                  <td><span className="dq-row"><span className="dq-dot" style={{ background: r.color }} aria-hidden />{r.display_name}</span></td>
                  <td><strong>{r.current_streak}</strong></td>
                  <td className="muted">{r.best_streak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </PageFrame>
  );
}
