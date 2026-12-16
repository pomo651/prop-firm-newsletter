"use client";

import { useEffect, useMemo, useState } from "react";
import { CatChat } from "@/desk/components/CatChat";
import { Nav } from "@/desk/components/Nav";
import { LogTradeSheet } from "@/desk/components/LogTradeSheet";
import { StopGate } from "@/desk/components/StopGate";
import { CheckInAlerts, CheckInPrompt, OwedCheck } from "@/desk/components/CheckIn";
import { enablePush } from "@/desk/push";
import { TodayTrades } from "@/desk/components/TodayTrades";
import { WorkingNow } from "@/desk/components/WorkingNow";
import { LiteFloor } from "@/desk/floor/LiteFloor";
import { PhoneFloor3D } from "@/desk/floor/PhoneFloor3D";
import { LookSwitch } from "@/desk/components/LookSwitch";
import { neighbours, officeOf, pad, ROOMS, teaSpot, type PhoneView } from "@/desk/floor/views";
import { onPresence, trackMe, untrackMe, type Presence } from "@/desk/realtime";
import { WiredButton } from "@/desk/components/WiredButton";
import { ChatLog } from "@/desk/components/MeetingChat";
import { useFloorShell } from "@/desk/components/FloorShell";
import { useRoomChat } from "@/desk/useRoomChat";
import type { useDesk } from "@/desk/useDesk";
import { useFloorState } from "@/desk/useFloorState";
import { avatarFor, localDay, meow, plannedLabel, topicFor } from "@/desk/logic";
import { TEA_CAP } from "@/desk/voice/tea";
import { useTeaVoice } from "@/desk/voice/useTeaVoice";

// On a computer the floor itself lives in the (floor) layout; this page adds nothing over it.
export function OfficeClient() {
  const { d, onFloor } = useFloorShell();
  if (onFloor) return null;
  if (!d.userId || !d.profile) return <p className="dq-wrap muted">Sign in first.</p>;
  return <PhoneOffice d={d} />;
}

// The lite floor's switch is hidden for now (Jason 2026-11-12): only a phone that
// set it before, or can't run WebGL, sees the pictures.
const LITE_KEY = "dq-floor-lite";
function storedLite(): boolean {
  try {
    return localStorage.getItem(LITE_KEY) === "on";
  } catch {
    return false;
  }
}

// WORK-2 on a phone: no walking. Floor is the 2.5D floor stopped on one room at a
// time: Office 1, Office 2, Tea, Meeting (docs/desk/phone-floor-v2.html); tap a
// green + over a free desk to start work there. Today is the work card and the
// day's trades; #floor is the chat.
function PhoneOffice({ d }: { d: ReturnType<typeof useDesk> }) {
  const floor = useFloorState(true);
  const tea = useTeaVoice(d.userId!);
  const [logging, setLogging] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [tab, setTab] = useState<"floor" | "today" | "chat">(d.session ? "today" : "floor");
  const [pick, setPick] = useState<number | null>(null);
  const [teaGate, setTeaGate] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [wiredBusy, setWiredBusy] = useState(false);
  const [view, setView] = useState<PhoneView>(() => officeOf(d.session?.desk_no ?? d.profile!.last_desk));
  const [lite] = useState(storedLite);
  const [noGL, setNoGL] = useState(false);
  const [walkers, setWalkers] = useState<Presence[]>([]);
  const working = !!d.session;
  const wired = !!d.session?.wired;
  // #floor (ROOM-8): unread while the tab is closed; nothing while wired in.
  const chat = useRoomChat((m) => {
    if (!wired && tab !== "chat" && m.user_id !== d.userId) setUnread((n) => n + 1);
  });

  async function toggleWired() {
    setWiredBusy(true);
    const err = await d.setWired(!wired);
    setWiredBusy(false);
    if (err) return setError(err);
    if (!wired) {
      if (tab === "chat") setTab("today");
      setUnread(0);
    }
    floor.reload();
  }

  async function start(deskNo: number | null) {
    // WORK-9: ask for check-in notifications right away, while the tap still counts as a user gesture.
    enablePush(true).catch(() => {});
    setError("");
    const err = await d.startWork(deskNo);
    floor.reload();
    setPick(null);
    if (err) return setNote(err);
    setNote("");
    setTab("today");
  }

  function onSeat(n: number) {
    const r = floor.rows.find((x) => x.desk_no === n);
    if (r?.user_id === d.userId) return setTab("today");
    if (r) return setNote(`Desk ${pad(n)} · ${r.display_name} · ${plannedLabel(r.planned, r.trades)}${r.wired ? " · 🎧 Wired in" : ""}`);
    if (working) return setNote(`You're at ${d.session?.desk_no ? `desk ${pad(d.session.desk_no)}` : "work without a desk"}. Stop work to change desks.`);
    setNote("");
    setPick(n);
  }

  // Everyone on the floor (presence), for the people standing in the rooms.
  useEffect(() => onPresence(setWalkers), []);

  // In the tea room call, the phone stands at a spot in the room so everyone sees it there.
  const inTea = tea.voice.on;
  useEffect(() => {
    if (!inTea) return;
    const p = d.profile!;
    trackMe({ userId: d.userId!, name: p.display_name, color: p.color, avatar: avatarFor(d.userId!, p.avatar), ...teaSpot(d.userId!), facing: Math.PI / 4, room: "tea" });
    return () => void untrackMe();
  }, [inTea, d.userId, d.profile]);

  const me = useMemo(
    () => ({ userId: d.userId!, name: d.profile!.display_name, color: d.profile!.color, avatar: avatarFor(d.userId!, d.profile!.avatar), lastDesk: d.profile!.last_desk, deskNo: d.session?.desk_no ?? null }),
    [d.userId, d.profile, d.session?.desk_no],
  );
  const inRoom = (room: "tea" | "meeting") => new Set(walkers.filter((w) => w.room === room).map((w) => w.userId)).size;
  const atWorkIn = (v: PhoneView) => floor.rows.filter((r) => r.desk_no && officeOf(r.desk_no) === v).length;
  const room = ROOMS.find((r) => r.view === view)!;

  function openChat() {
    setTab("chat");
    setUnread(0);
  }

  const planned = d.trades.filter((t) => t.planned).length;
  const deskLabel = d.session?.desk_no ? `Desk ${pad(d.session.desk_no)}` : "No free desk";
  const allTaken = floor.rows.filter((r) => r.desk_no).length >= 20;
  const pickNext = pick
    ? neighbours(pick)
        .map((n) => floor.rows.find((r) => r.desk_no === n))
        .filter((r) => r && r.user_id !== d.userId)
        .map((r) => `${r!.display_name} (desk ${pad(r!.desk_no!)})`)
    : [];

  return (
    <>
      <Nav me={{ name: d.profile!.display_name, color: d.profile!.color }} onLog={() => (working ? setLogging(true) : setError("Start work first, then log your trades."))} />
      <main className="dq-wrap dq-stack">
        {tea.voice.on && (
          <div className="dq-float dq-voice-bar phone">
            🎙 <strong>Tea room</strong>
            <span className="small">· {tea.voice.count} talking</span>
            <span className="dq-level" aria-label="Your volume"><i style={{ width: `${Math.round(tea.voice.level * 100)}%` }} /></span>
            <button className="dq-btn" onClick={tea.toggleMute}>{tea.voice.muted ? "Unmute" : "Mute"}</button>
            <button className="dq-btn" onClick={tea.leave}>Leave</button>
          </div>
        )}
        <div className="dq-seg dq-side-seg" role="group" aria-label="Office">
          <button aria-pressed={tab === "floor"} onClick={() => setTab("floor")}>Floor</button>
          <button aria-pressed={tab === "today"} onClick={() => setTab("today")}>Today</button>
          <button aria-pressed={tab === "chat"} disabled={wired} onClick={openChat}>
            #floor {wired ? "🔕" : unread > 0 && <span className="dq-count">{unread > 99 ? "99+" : unread}</span>}
          </button>
        </div>

        {tab === "chat" && !wired ? (
          <div className="dq-floorchat phone">
            <ChatLog chat={chat} empty="Nobody has said anything yet. Say good morning?" />
          </div>
        ) : tab === "floor" ? (
          <>
            <div className="dq-rooms" role="tablist" aria-label="Rooms">
              {ROOMS.map((r) => {
                const n = r.view === "tea" || r.view === "meeting" ? inRoom(r.view) : 0;
                return (
                  <button key={r.view} role="tab" aria-selected={view === r.view} onClick={() => setView(r.view)}>
                    <span className="ico" aria-hidden>{r.icon}</span>
                    {r.name}
                    {n > 0 && <span className="count" aria-label={`${n} inside`}>{n}</span>}
                  </button>
                );
              })}
            </div>
            <div className="dq-phone-floor">
              {lite || noGL ? (
                <LiteFloor rows={floor.rows} walkers={walkers} me={me} view={view} onDesk={onSeat} onCat={() => setCatOpen(true)} />
              ) : (
                <PhoneFloor3D rows={floor.rows} walkers={walkers} me={me} view={view} onDesk={onSeat} onCat={() => setCatOpen(true)} onFail={() => setNoGL(true)} />
              )}
              <LookSwitch className="phone" />
              {(view === "office1" || view === "office2") && (
                <div className={working ? "dq-phone-hint calm" : "dq-phone-hint"} role="status">
                  {working ? (d.session?.desk_no ? `You're at desk ${pad(d.session.desk_no)}` : "You're at work, no desk") : "Tap a ＋ to start work"}
                </div>
              )}
            </div>
            {view === "office1" || view === "office2" ? (
              <p className="muted small">{atWorkIn(view)} at work in {room.name}</p>
            ) : view === "tea" ? (
              <div className="dq-card dq-stack">
                <div className="muted small">Voice chat, up to {TEA_CAP} people. Going in turns your microphone on.</div>
                <button className="dq-btn big social" onClick={() => (tea.voice.on ? tea.leave() : setTeaGate(true))}>
                  {tea.voice.on ? "Leave the tea room" : "Turn mic on and go in"}
                </button>
                {tea.error && <p className="dq-error" role="alert">{tea.error}</p>}
              </div>
            ) : (
              <div className="dq-card dq-stack">
                <div className="muted small">Today&apos;s topic: {topicFor(localDay(d.profile!.time_zone))}</div>
                <button className="dq-btn big" disabled={wired} onClick={openChat}>{wired ? "Muted while wired in" : "Open the chat"}</button>
              </div>
            )}
            {note && <p className="dq-note-line" role="status">{note}</p>}
            {!working && allTaken && (
              <div className="dq-card tint dq-stack">
                <div>All 20 desks are taken. You can still work without a desk.</div>
                <button className="dq-btn primary big" onClick={() => start(null)}>Start work without a desk</button>
              </div>
            )}
            <button className="dq-card dq-phone-cat" onClick={() => setCatOpen(true)}>
              <span className="ico" aria-hidden>🐱</span>
              <span><strong>Tangerine</strong><br /><span className="muted small">The office cat. Say hi (she only speaks meow).</span></span>
            </button>
            <WorkingNow rows={floor.rows} />
          </>
        ) : (
          <>
            <h1>Today</h1>
            <div className={working ? "dq-card go dq-stack" : "dq-card tint dq-stack"}>
              <div className="eyebrow">{working ? "At work" : "Not at work"}</div>
              {working ? (
                <>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>{deskLabel}</div>
                  <div className="muted">{planned}/{d.trades.length} planned so far</div>
                  <WiredButton wired={wired} busy={wiredBusy} onClick={toggleWired} />
                  <button className="dq-btn big" onClick={() => setStopping(true)}>Stop work</button>
                  <CheckInAlerts />
                </>
              ) : (
                <>
                  <div className="muted">Pick a free desk on the floor to start work.</div>
                  <button className="dq-btn primary big" onClick={() => setTab("floor")}>Pick a desk</button>
                </>
              )}
              {error && <p className="dq-error" role="alert">{error}</p>}
            </div>
            <OwedCheck due={d.due} onFinish={() => setFinishing(true)} />
            {working && <TodayTrades trades={d.trades} timeZone={d.profile!.time_zone} setResult={d.setResult} />}
          </>
        )}
      </main>
      {pick && (
        <div className="dq-sheet-bg" onClick={(e) => e.target === e.currentTarget && setPick(null)}>
          <div className="dq-sheet dq-stack" role="dialog" aria-label={`Desk ${pad(pick)}`}>
            <div className="dq-sheet-title">Desk {pad(pick)}</div>
            <p className="muted">{pickNext.length ? `Next to ${pickNext.join(" and ")}` : "Free"}</p>
            <button className="dq-btn primary big" onClick={() => start(pick)}>Start work here</button>
            <button className="dq-btn big" onClick={() => setPick(null)}>Cancel</button>
          </div>
        </div>
      )}
      {teaGate && (
        <div className="dq-sheet-bg" onClick={(e) => e.target === e.currentTarget && setTeaGate(false)}>
          <div className="dq-sheet dq-stack" role="dialog" aria-label="Go into the tea room">
            <div className="dq-sheet-title">☕ The tea room is for talking</div>
            <p className="muted small">Going in turns your microphone on, and everyone inside can hear you (voice only, no camera). Leaving hangs up. Up to {TEA_CAP} people.</p>
            <button className="dq-btn primary big" onClick={() => { setTeaGate(false); tea.join(); }}>Turn mic on and go in</button>
            <button className="dq-btn big" onClick={() => setTeaGate(false)}>Not now</button>
          </div>
        </div>
      )}
      {catOpen && <CatChat phone reply={meow} onClose={() => setCatOpen(false)} />}
      {logging && (
        <LogTradeSheet
          userId={d.userId!}
          onClose={() => setLogging(false)}
          onSaved={() => {
            setLogging(false);
            d.afterLog();
            floor.reload();
          }}
        />
      )}
      {!stopping && <CheckInPrompt session={d.session} timeZone={d.profile!.time_zone} stillWorking={d.stillWorking} refresh={d.refresh} onStop={() => setStopping(true)} />}
      {finishing && d.due && (
        <StopGate
          owed
          session={d.due.session}
          trades={d.due.trades}
          timeZone={d.profile!.time_zone}
          setResult={d.setResult}
          onCancel={() => setFinishing(false)}
          onDone={() => {
            setFinishing(false);
            d.refresh();
          }}
        />
      )}
      {stopping && d.session && (
        <StopGate
          session={d.session}
          trades={d.trades}
          timeZone={d.profile!.time_zone}
          setResult={d.setResult}
          onCancel={() => setStopping(false)}
          onDone={() => {
            setStopping(false);
            d.refresh();
            floor.reload();
          }}
        />
      )}
    </>
  );
}
