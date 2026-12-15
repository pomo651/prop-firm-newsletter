"use client";

import { useSyncExternalStore } from "react";
import { ShellSkeleton } from "@/desk/components/Skeletons";

const noopSubscribe = () => () => {};

// Trading Desk screens are per-trader and depend on "now" in the trader's time
// zone, so they render in the browser only; the prerendered shell is a skeleton of the page.
export function ClientOnly({ children, fallback = <ShellSkeleton /> }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return mounted ? children : fallback;
}
