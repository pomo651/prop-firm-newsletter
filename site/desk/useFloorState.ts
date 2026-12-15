"use client";

import { useCallback, useEffect, useState } from "react";
import { desk } from "@/desk/supabase";
import { onFloorChanged } from "@/desk/realtime";
import type { FloorRow } from "@/desk/types";

async function fetchRows(): Promise<FloorRow[]> {
  const { data } = await desk().rpc("desk_floor_state");
  return (data ?? []) as FloorRow[];
}

// Who is working and at which desk (desk_floor_state, WORK-7). Refetched when
// anyone announces a change on the floor channel, and every 30s as a backstop.
export function useFloorState(enabled: boolean) {
  const [rows, setRows] = useState<FloorRow[]>([]);
  const load = useCallback(() => fetchRows().then(setRows), []);
  useEffect(() => {
    if (!enabled) return;
    fetchRows().then(setRows);
    const off = onFloorChanged(load);
    const timer = setInterval(load, 30_000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [enabled, load]);
  return { rows, reload: load };
}
