import type { Trade } from "@/desk/types";

export function PlannedStamp({ planned }: { planned: boolean }) {
  return planned ? <span className="dq-stamp planned">◉ Planned</span> : <span className="dq-stamp unplanned">○ Unplanned</span>;
}

export function tradeTime(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export function TradeHead({ trade, timeZone }: { trade: Trade; timeZone: string }) {
  return (
    <div className="dq-row" style={{ flexWrap: "wrap" }}>
      <PlannedStamp planned={trade.planned} />
      <strong>{trade.pair}</strong>
      <span className="dq-chip">{trade.direction === "long" ? "Long ↑" : "Short ↓"}</span>
      <span className="muted small">{tradeTime(trade.created_at, timeZone)}</span>
    </div>
  );
}
