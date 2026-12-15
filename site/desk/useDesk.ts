"use client";

import { useCallback, useEffect, useState } from "react";
import { desk } from "@/desk/supabase";
import { announceFloorChanged, floorChannel } from "@/desk/realtime";
import { friendlyError } from "@/desk/logic";
import type { Profile, Session, Trade } from "@/desk/types";

export type DeskState = {
  userId: string | null;
  profile: Profile | null;
  session: Session | null;
  trades: Trade[]; // trades of the open session's trading day (STOP-1)
  // WORK-9: the oldest session stopped for the trader that still owes its check, with that day's trades.
  due: { session: Session; trades: Trade[] } | null;
  loading: boolean;
};

async function fetchDeskState(): Promise<DeskState> {
  const sb = desk();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) return { userId: null, profile: null, session: null, trades: [], due: null, loading: false };
  let { data: profile } = await sb.from("desk_profile").select("*").eq("user_id", user.id).maybeSingle();
  if (!profile) {
    // First sign-in: name from Google, time zone from the browser (PRD §3).
    const name = (user.user_metadata?.full_name as string | undefined) ?? user.email?.split("@")[0] ?? "Trader";
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    ({ data: profile } = await sb.rpc("desk_ensure_profile", { p_display_name: name, p_time_zone: tz }).single());
  }
  const { data: session } = await sb.from("desk_session").select("*").is("stopped_at", null).maybeSingle();
  const { data: trades } = session
    ? await sb.from("desk_trade").select("*").eq("trading_day", session.trading_day).order("created_at", { ascending: false })
    : { data: [] };
  const { data: dueSession } = await sb.from("desk_session").select("*").eq("gate_due", true).order("started_at").limit(1).maybeSingle();
  const { data: dueTrades } = dueSession
    ? await sb.from("desk_trade").select("*").eq("trading_day", dueSession.trading_day).order("created_at", { ascending: false })
    : { data: [] };
  floorChannel(user.id);
  return {
    userId: user.id,
    profile: profile as Profile,
    session: session as Session | null,
    trades: (trades ?? []) as Trade[],
    due: dueSession ? { session: dueSession as Session, trades: (dueTrades ?? []) as Trade[] } : null,
    loading: false,
  };
}

// The signed-in trader's live state. Every write goes through a desk_* RPC;
// the database enforces the rules (ARCHITECTURE.md §3.2).
export function useDesk() {
  const [state, setState] = useState<DeskState>({ userId: null, profile: null, session: null, trades: [], due: null, loading: true });

  const refresh = useCallback(async () => setState(await fetchDeskState()), []);

  useEffect(() => {
    let alive = true;
    fetchDeskState().then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, []);


  const startWork = useCallback(
    async (deskNo: number | null): Promise<string | null> => {
      const { error } = await desk().rpc("desk_start_work", { p_desk_no: deskNo });
      if (error) return friendlyError(error);
      await refresh();
      announceFloorChanged();
      return null;
    },
    [refresh],
  );

  const setResult = useCallback(
    async (tradeId: string, result: "win" | "loss" | null, r: number | null): Promise<string | null> => {
      const { error } = await desk().rpc("desk_set_result", { p_trade_id: tradeId, p_result: result, p_r: r });
      if (error) return friendlyError(error);
      await refresh();
      return null;
    },
    [refresh],
  );

  // 🎧 Wired in (ROOM-8): on the open session, so stopping work ends it.
  const setWired = useCallback(
    async (on: boolean): Promise<string | null> => {
      const { error } = await desk().rpc("desk_set_wired", { p_on: on });
      if (error) return friendlyError(error);
      await refresh();
      announceFloorChanged();
      return null;
    },
    [refresh],
  );

  // WORK-9: "Still working" moves the next check-in 2 hours out.
  const stillWorking = useCallback(async (): Promise<string | null> => {
    const { error } = await desk().rpc("desk_still_working");
    await refresh();
    return error ? friendlyError(error) : null;
  }, [refresh]);

  const afterLog = useCallback(async () => {
    await refresh();
    announceFloorChanged();
  }, [refresh]);

  return { ...state, refresh, startWork, setResult, setWired, stillWorking, afterLog };
}

export type StopResult = { trading_day: string; mark: "kept" | "broken" | "pending" | null; reason: string | null; current_streak: number; best_streak: number };

export async function stopWork(answers: Record<string, boolean>): Promise<{ result?: StopResult; error?: string }> {
  const { data, error } = await desk().rpc("desk_stop_work", { p_answers: answers }).single();
  if (error) return { error: friendlyError(error) };
  announceFloorChanged();
  return { result: data as StopResult };
}

// WORK-9: the check owed by a session that was stopped for the trader.
export async function finishCheck(sessionId: string, answers: Record<string, boolean>): Promise<{ result?: StopResult; error?: string }> {
  const { data, error } = await desk().rpc("desk_finish_check", { p_session_id: sessionId, p_answers: answers }).single();
  if (error) return { error: friendlyError(error) };
  return { result: data as StopResult };
}
