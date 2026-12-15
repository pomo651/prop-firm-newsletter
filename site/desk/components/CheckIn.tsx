"use client";

import { useEffect, useState } from "react";
import { CHECK_REPLY_MIN, checkInNotice } from "@/desk/logic";
import { enablePush, pushState, type PushState } from "@/desk/push";
import type { Session, Trade } from "@/desk/types";

// WORK-9 check-ins, in the app. The server sends the same words as a notification
// (/api/desk/check-ins) and stops the session when nobody answers in time.

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

// "Still at your desk?" once the session's check-in time has come.
export function CheckInPrompt({
  session,
  timeZone,
  stillWorking,
  refresh,
  onStop,
}: {
  session: Session | null;
  timeZone: string;
  stillWorking: () => Promise<string | null>;
  refresh: () => Promise<void>;
  onStop: () => void;
}) {
  const now = useNow(10_000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const askAt = session ? new Date(session.next_check_at).getTime() : Infinity;
  const stopAt = askAt + CHECK_REPLY_MIN * 60_000;
  const late = now >= stopAt;

  // Past the reply window the server stops the session within a minute: refetch until it has.
  useEffect(() => {
    if (!late) return;
    refresh();
    const id = setInterval(refresh, 20_000);
    return () => clearInterval(id);
  }, [late, refresh]);

  if (!session || now < askAt || late) return null;
  const kind = now >= askAt + 20 * 60_000 ? "remind" : "ask";
  const n = checkInNotice(kind, new Date(session.started_at), new Date(stopAt), timeZone);

  async function still() {
    setBusy(true);
    const err = await stillWorking();
    setBusy(false);
    setError(err ?? "");
  }

  return (
    <div className="dq-sheet-bg">
      <div className="dq-sheet dq-stack" role="alertdialog" aria-label={n.title}>
        <div className="dq-sheet-title">⏰ {n.title}</div>
        <p>{n.body}</p>
        {error && <p className="dq-error" role="alert">{error}</p>}
        <button className="dq-btn primary big" disabled={busy} onClick={still}>Still working</button>
        <button className="dq-btn big" disabled={busy} onClick={onStop}>Stop work</button>
      </div>
    </div>
  );
}

// In the At work card: what check-ins do, and the switch for notifications.
export function CheckInAlerts() {
  // Only rendered after the client has loaded the session (FloorShell), so no server render.
  const [state, setState] = useState<PushState>(pushState);
  useEffect(() => {
    // Already allowed on this browser: make sure it's saved for this account.
    if (pushState() === "on") enablePush(false).then(setState).catch(() => setState("off"));
    // Start work asks for permission; follow the answer when it comes.
    let status: PermissionStatus | undefined;
    const update = () => setState(pushState());
    navigator.permissions?.query({ name: "notifications" }).then((s) => {
      status = s;
      s.addEventListener("change", update);
    }).catch(() => {});
    return () => status?.removeEventListener("change", update);
  }, []);

  const what = "After 4 hours at work we check you're still here. No answer in 30 minutes and we stop work for you, alerts or not.";
  return (
    <div className="dq-stack" style={{ gap: 4 }}>
      {state === "off" && (
        <button className="dq-btn" onClick={() => enablePush(true).then(setState).catch(() => setState("off"))}>
          Turn on check-in alerts
        </button>
      )}
      <p className="muted small" style={{ margin: 0 }}>
        {state === "on" && "Check-in alerts are on. "}
        {state === "denied" && "Notifications are blocked for this site, so check-ins only show here. "}
        {state === "unsupported" && "This browser can't show notifications (on an iPhone, add Trading Desk to your Home Screen). Check-ins only show here. "}
        {what}
      </p>
    </div>
  );
}

// A session we stopped for the trader still owes its check (the day stays pending until then).
export function OwedCheck({ due, onFinish }: { due: { session: Session; trades: Trade[] } | null; onFinish: () => void }) {
  if (!due) return null;
  return (
    <div className="dq-card tint dq-stack">
      <div className="eyebrow">Check owed · {due.session.trading_day}</div>
      <div>We stopped work for you because nobody answered the check-in. That day stays pending until you finish its check.</div>
      <button className="dq-btn primary" onClick={onFinish}>Finish the check</button>
    </div>
  );
}
