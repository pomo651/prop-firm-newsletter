"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { desk } from "@/desk/supabase";

// One `desk:floor` channel per tab (ARCHITECTURE.md §4): presence (who is on
// the floor and where), `move` (positions while walking) and `changed`
// (someone started, stopped or logged: refetch desk_floor_state()). Every
// listener is bound before subscribe, which is what turns presence on.

export type Room = "floor" | "tea" | "meeting";
export type Presence = { userId: string; name: string; color: string; avatar: string; x: number; z: number; facing: number; room: Room };
export type Move = { userId: string; x: number; z: number; facing: number; room: Room };

let ready: Promise<RealtimeChannel> | null = null;
const changed = new Set<() => void>();
const moves = new Set<(m: Move) => void>();
const presences = new Set<(list: Presence[]) => void>();
let lastPresence: Presence[] = [];

export function floorChannel(userId: string): Promise<RealtimeChannel> {
  if (ready) return ready;
  const ch = desk().channel("desk:floor", { config: { presence: { key: userId }, broadcast: { self: false } } });
  ch.on("broadcast", { event: "changed" }, () => changed.forEach((fn) => fn()));
  ch.on("broadcast", { event: "move" }, ({ payload }) => moves.forEach((fn) => fn(payload as Move)));
  ch.on("presence", { event: "sync" }, () => {
    lastPresence = Object.values(ch.presenceState<Presence>()).map((metas) => metas[metas.length - 1]);
    presences.forEach((fn) => fn(lastPresence));
  });
  ready = new Promise((resolve) => {
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") resolve(ch);
    });
  });
  return ready;
}

function listen<T>(set: Set<T>, fn: T): () => void {
  set.add(fn);
  return () => set.delete(fn);
}

export const onFloorChanged = (fn: () => void) => listen(changed, fn);
export const onMove = (fn: (m: Move) => void) => listen(moves, fn);
export function onPresence(fn: (list: Presence[]) => void) {
  fn(lastPresence);
  return listen(presences, fn);
}

export async function announceFloorChanged() {
  if (!ready) return;
  (await ready).send({ type: "broadcast", event: "changed", payload: {} });
}

export async function sendMove(m: Move) {
  if (!ready) return;
  (await ready).send({ type: "broadcast", event: "move", payload: m });
}

export async function trackMe(p: Presence) {
  if (!ready) return;
  await (await ready).track(p);
}

export async function untrackMe() {
  if (!ready) return;
  await (await ready).untrack();
}
