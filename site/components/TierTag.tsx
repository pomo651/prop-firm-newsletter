import type { Tier } from "@/lib/types";

export function TierTag({ tier, label }: { tier: Tier | null; label?: string }) {
  if (!tier) return null;
  return <span className={`tier tier-${tier}`}>T{tier}{label ? ` ${label}` : ""}</span>;
}

export function WeightBar({ value }: { value: number | null }) {
  return (
    <span className="wbar">
      <span className="wbar-track"><span style={{ width: `${Math.round((value ?? 0) * 100)}%` }} /></span>
      {value == null ? "—" : value.toFixed(2)}
    </span>
  );
}
