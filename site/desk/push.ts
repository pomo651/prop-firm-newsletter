"use client";

import { desk } from "@/desk/supabase";

// WORK-9: check-in notifications through Web Push. /sw.js shows them, even with
// no tab open. On an iPhone this only works from the home-screen app.

export type PushState = "unsupported" | "off" | "denied" | "on";

export function pushState(): PushState {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" ? "on" : "off";
}

function urlB64ToUint8Array(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Subscribes this browser and saves it for the signed-in trader. Asks for
// permission first when `ask` (needs a tap); otherwise only refreshes a grant
// that already exists, so a second account on the same browser gets the alerts.
export async function enablePush(ask: boolean): Promise<PushState> {
  const state = pushState();
  if (state === "unsupported" || state === "denied") return state;
  if (state === "off") {
    if (!ask) return "off";
    if ((await Notification.requestPermission()) !== "granted") return pushState();
  }
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) return "unsupported";
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(key) }));
  const json = sub.toJSON();
  const { error } = await desk().rpc("desk_save_push", { p_endpoint: json.endpoint, p_p256dh: json.keys?.p256dh, p_auth: json.keys?.auth });
  return error ? "off" : "on";
}
