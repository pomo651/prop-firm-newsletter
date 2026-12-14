import type { Tier } from "./types";

// Display helpers for the public source pages.
export const TIER_TABS: { tier: Tier; label: string }[] = [
  { tier: 1, label: "Official" }, { tier: 2, label: "Firm accounts" }, { tier: 3, label: "Press" },
  { tier: 4, label: "Reviews" }, { tier: 5, label: "Community" }, { tier: 6, label: "Creators" },
];

export const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const w = (n: number | null | undefined) => (n == null ? "—" : n.toFixed(2));
