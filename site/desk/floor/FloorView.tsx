"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AccountPill, SideTabs } from "@/desk/components/Nav";
import { TodayTrades } from "@/desk/components/TodayTrades";
import { WorkingNow } from "@/desk/components/WorkingNow";
import { WiredButton } from "@/desk/components/WiredButton";
import { LogTradeSheet } from "@/desk/components/LogTradeSheet";
import { FeedbackButton, FeedbackSheet } from "@/desk/components/FeedbackSheet";
import { StopGate } from "@/desk/components/StopGate";
import { CheckInAlerts, CheckInPrompt, OwedCheck } from "@/desk/components/CheckIn";
import { enablePush } from "@/desk/push";
import { ChatLog, MeetingChat } from "@/desk/components/MeetingChat";
import { CatChat } from "@/desk/components/CatChat";
import { FloorEngine, type DeskOccupant, type Room } from "@/desk/floor/engine";
import { siteLook, watchLook } from "@/desk/floor/look";
import { LookSwitch } from "@/desk/components/LookSwitch";
import { TEA_CAP, TeaVoice } from "@/desk/voice/tea";
import { floorChannel, onMove, onPresence, sendMove, trackMe, type Presence } from "@/desk/realtime";
import { useFloorState } from "@/desk/useFloorState";
import { useRoomChat } from "@/desk/useRoomChat";
import { desk } from "@/desk/supabase";
import { avatarFor, localDay, plannedLabel, topicFor } from "@/desk/logic";
import type { useDesk } from "@/desk/useDesk";

type Desk = ReturnType<typeof useDesk>;
const MOVE_EVERY_MS = 125; // ~8 position updates a second while walking (ARCHITECTURE.md §4)
const PANEL_INSET = 432; // the floating panel (400px) and its margins
const RAIL_INSET = 96; // the folded panel (64px) and its margins
// Narrower windows start with the panel folded so the floor keeps its size
// (docs/desk/small-window-options.html, option A). Phones get the watched floor (FLOOR-10).
const WIDE = "(min-width: 1200px)";
const PANEL_KEY = "dq-panel";

// Wide windows remember a folded panel; narrow ones always start folded.
function storedOpen(): boolean {
  try {
    return localStorage.getItem(PANEL_KEY) !== "closed";
  } catch {
    return true;
  }
}

function usePanel(path: string) {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  const [open, setOpen] = useState(() => wide && storedOpen());
  useEffect(() => {
    const mq = matchMedia(WIDE);
    const update = () => {
      setWide(mq.matches);
      setOpen(mq.matches && storedOpen());
    };
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  // Over the floor in a narrow window, the panel gets out of the way of the page it opened.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    if (!wide) setOpen(false);
  }
  function toggle(next: boolean) {
    setOpen(next);
    if (!wide) return;
    try {
      localStorage.setItem(PANEL_KEY, next ? "open" : "closed");
    } catch {}
  }
  return { open, toggle, over: open && !wide, inset: open && wide ? PANEL_INSET : RAIL_INSET };
}

// children: the page open over the floor (Journal, Rules, Streaks), nothing on /office.
export function FloorView({ d, children }: { d: Desk; children?: React.ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<FloorEngine | null>(null);
  const voiceRef = useRef<TeaVoice | null>(null);
  const roomRef = useRef<Room>("floor");
  const posRef = useRef({ x: 10, z: 13, facing: Math.PI });
  const presenceRef = useRef<Presence[]>([]);
  const floor = useFloorState(true);
  const path = usePathname();
  const covered = path !== "/desk/office";
  const panel = usePanel(path);

  const [hint, setHint] = useState<string | null>(null);
  const [room, setRoom] = useState<Room>("floor");
  const [toast, setToast] = useState("");
  const [logging, setLogging] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [teaGate, setTeaGate] = useState(false);
  const [voice, setVoice] = useState<{ on: boolean; count: number; muted: boolean; level: number }>({ on: false, count: 0, muted: false, level: 0 });
  const [catOpen, setCatOpen] = useState(false);
  const [boxOpen, setBoxOpen] = useState(false);
  const [fbOpen, setFbOpen] = useState(false);
  const [tab, setTab] = useState<"today" | "floor">("today");
  const [unread, setUnread] = useState(0);
  const [wiredBusy, setWiredBusy] = useState(false);

  const profile = d.profile!;
  const userId = d.userId!;
  const today = localDay(profile.time_zone);
  const wired = !!d.session?.wired;

  // #floor (ROOM-8): a new message pops over the sender on the floor and counts
  // as unread while the tab is closed. Wired in: no bubbles, no count.
  const chat = useRoomChat((m) => {
    if (wired) return;
    engineRef.current?.sayAs(m.user_id, m.body);
    if (tab !== "floor" && m.user_id !== userId) setUnread((n) => n + 1);
  });

  const say = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? "" : t)), 2800);
  }, []);

  // Latest callbacks for the engine (created once), refreshed after every render.
  type Handlers = { sit(deskNo: number): void; stop(): void; teaDoor(): void; room(r: Room): void };
  const handlers = useRef<Handlers | null>(null);

  const presencePayload = useCallback(
    (): Presence => ({ userId, name: profile.display_name, color: profile.color, avatar: avatarFor(userId, profile.avatar), ...posRef.current, room: roomRef.current }),
    [userId, profile.display_name, profile.color, profile.avatar],
  );

  // ------------------------------------------------------------ engine
  useEffect(() => {
    const stage = stageRef.current!;
    let lastSent = 0;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    const engine = new FloorEngine(stage, userId, profile.display_name, profile.color, avatarFor(userId, profile.avatar), profile.last_desk, {
      onHint: setHint,
      onSitRequest: (n) => handlers.current?.sit(n),
      onStopRequest: () => handlers.current?.stop(),
      onTeaDoor: () => handlers.current?.teaDoor(),
      onRoomChange: (r) => handlers.current?.room(r),
      onCatChat: setCatOpen,
      onSuggestionBox: () => setBoxOpen(true),
      onMove: (x, z, facing) => {
        posRef.current = { x, z, facing };
        const now = performance.now();
        if (now - lastSent >= MOVE_EVERY_MS) {
          lastSent = now;
          sendMove({ userId, x, z, facing, room: roomRef.current });
        }
        // Presence carries the resting position for people who join later.
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => trackMe(presencePayload()), 400);
      },
    }, { look: siteLook() });
    engineRef.current = engine;
    const offLook = watchLook((l) => engine.setLook(l));
    Object.assign(window, { __deskhq: () => engine.debug(), __deskhqCallCat: () => engine.callCat() });
    engine.setTopic(topicFor(today));
    desk()
      .rpc("desk_leaderboard")
      .then(({ data }) => engine.setBoard(((data ?? []) as { display_name: string; current_streak: number }[]).slice(0, 3).map((r) => `${r.display_name} ${r.current_streak}`).join(" · ")));

    floorChannel(userId).then(() => trackMe(presencePayload()));
    const offPresence = onPresence((list) => {
      presenceRef.current = list;
      engine.setWalkers(list.filter((p) => p.userId !== userId).map((p) => ({ ...p, avatar: avatarFor(p.userId, p.avatar) })));
    });
    const offMove = onMove((m) => engine.moveWalker(m.userId, m.x, m.z, m.facing, m.room));
    return () => {
      clearTimeout(idleTimer);
      offLook();
      offPresence();
      offMove();
      voiceRef.current?.leave();
      voiceRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
    // The engine lives for the page; profile edits apply on the next visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setInset(panel.inset);
  }, [panel.inset]);

  // Seat the trader if a session is open (reload while working, or after the phone started it).
  // No session: stand up (stopped on another device, or by a missed check-in, WORK-9).
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (d.session?.desk_no) engine.seatMe(d.session.desk_no);
    else if (d.session) engine.setWorkingWithoutDesk(true);
    else engine.standUp();
  }, [d.session]);

  // Desks taken right now (WORK-7).
  useEffect(() => {
    const occupants: DeskOccupant[] = floor.rows
      .filter((r) => r.desk_no)
      .map((r) => ({ deskNo: r.desk_no!, userId: r.user_id, name: r.user_id === userId ? "You" : r.display_name, color: r.color, avatar: avatarFor(r.user_id, r.avatar), label: plannedLabel(r.planned, r.trades) }));
    engineRef.current?.setOccupants(occupants);
    engineRef.current?.setWired(new Set(floor.rows.filter((r) => r.wired).map((r) => r.user_id)));
    engineRef.current?.setWalkers(presenceRef.current.filter((p) => p.userId !== userId).map((p) => ({ ...p, avatar: avatarFor(p.userId, p.avatar) })));
  }, [floor.rows, userId]);

  // Keys off while a dialog or a page over the floor owns the keyboard.
  useEffect(() => {
    engineRef.current?.setKeysEnabled(!covered && !logging && !stopping && !finishing && !teaGate && !boxOpen && !fbOpen);
  }, [covered, logging, stopping, finishing, teaGate, boxOpen, fbOpen]);

  // Voice levels -> speaking rings and the level bar (ROOM-4).
  useEffect(() => {
    if (!voice.on) {
      engineRef.current?.setVoice(false, 0, new Map());
      return;
    }
    const id = setInterval(() => {
      const v = voiceRef.current;
      if (!v) return;
      const { me, others } = v.levels();
      engineRef.current?.setVoice(true, me, others);
      setVoice((s) => (Math.abs(s.level - me) > 0.05 ? { ...s, level: me } : s));
    }, 80);
    return () => clearInterval(id);
  }, [voice.on]);

  const leaveVoice = useCallback(
    (quiet = false) => {
      if (!voiceRef.current) return;
      voiceRef.current.leave();
      voiceRef.current = null;
      setVoice({ on: false, count: 0, muted: false, level: 0 });
      if (!quiet) say("Left the tea room. Voice is off.");
    },
    [say],
  );

  useEffect(() => {
    handlers.current = {
      sit: async (deskNo) => {
        // WORK-9: ask for check-in notifications right away, while the key press still counts as a user gesture.
        enablePush(true).catch(() => {});
        const err = await d.startWork(deskNo);
        if (err) return say(err);
        engineRef.current?.seatMe(deskNo);
        floor.reload();
        say(`Sat down at desk ${String(deskNo).padStart(2, "0")} · work started`);
      },
      stop: () => setStopping(true),
      teaDoor: () => {
        if (!voiceRef.current) setTeaGate(true);
      },
      room: (r) => {
        const was = roomRef.current;
        roomRef.current = r;
        setRoom(r);
        trackMe(presencePayload());
        if (was === "tea" && r !== "tea") leaveVoice();
      },
    };
  });

  async function enterTea() {
    setTeaGate(false);
    const inTea = presenceRef.current.filter((p) => p.room === "tea" && p.userId !== userId).length;
    if (inTea >= TEA_CAP) return say(`The tea room is full · ${TEA_CAP}/${TEA_CAP}`);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const v = new TeaVoice(userId, stream, (count) => setVoice((s) => ({ ...s, count })));
      voiceRef.current = v;
      (window as unknown as { __deskhqVoice?: () => unknown }).__deskhqVoice = () => v.debug();
      await v.join();
      setVoice({ on: true, count: 1, muted: false, level: 0 });
      engineRef.current?.setVoice(true, 0, new Map());
      say("Mic is on. Walk into the tea room.");
      // Got the mic but never walked in: hang up after 15s.
      setTimeout(() => roomRef.current !== "tea" && voiceRef.current === v && leaveVoice(true), 15_000);
    } catch {
      say("No microphone access, so you can't go into the tea room.");
    }
  }

  const working = !!d.session;
  const deskNo = d.session?.desk_no;
  const planned = d.trades.filter((t) => t.planned).length;
  const dateLabel = new Intl.DateTimeFormat("en-US", { timeZone: profile.time_zone, weekday: "long", month: "long", day: "numeric" }).format(new Date());
  async function toggleWired() {
    setWiredBusy(true);
    const err = await d.setWired(!wired);
    setWiredBusy(false);
    if (err) return say(err);
    if (!wired) {
      setTab("today");
      setUnread(0);
    }
    floor.reload();
  }

  const logTrade = () => (working ? setLogging(true) : say("Sit at a desk first, then log your trades."));

  return (
    <div className="dq-floor-page" style={{ "--dq-inset": `${panel.inset}px` } as React.CSSProperties}>
      <div className="dq-floor-stage" ref={stageRef} />

      {!panel.open && (
        <aside className="dq-rail" aria-label="Your day">
          <button className="dq-fold" onClick={() => panel.toggle(true)} aria-label="Open the panel" title="Open the panel">
            »<br />{floor.rows.length}
          </button>
          <SideTabs onLog={logTrade} />
        </aside>
      )}
      <aside className={panel.over ? "dq-side over" : "dq-side"} aria-label="Your day" hidden={!panel.open}>
        <div className="dq-banner">
          <span><b>Trading Desk</b> · trading floor</span>
          <span className="dq-row" style={{ gap: 6 }}>
            <span className="pill">{floor.rows.length} at work</span>
            <button className="dq-fold" onClick={() => panel.toggle(false)} aria-label="Fold the panel" title="Fold the panel">«</button>
          </span>
        </div>
        <div className={tab === "floor" ? "dq-side-body dq-stack chat" : "dq-side-body dq-stack"}>
          <div className="dq-seg dq-side-seg" style={{ marginTop: 12 }} role="group" aria-label="Panel">
            <button aria-pressed={tab === "today"} onClick={() => setTab("today")}>Today</button>
            <button
              aria-pressed={tab === "floor"}
              disabled={wired}
              title={wired ? "You're wired in. #floor is muted." : undefined}
              onClick={() => {
                setTab("floor");
                setUnread(0);
              }}
            >
              #floor {wired ? "🔕" : unread > 0 && <span className="dq-count">{unread > 99 ? "99+" : unread}</span>}
            </button>
          </div>
          {tab === "floor" && !wired ? (
            <div className="dq-floorchat">
              <ChatLog chat={chat} empty="Nobody has said anything yet. Say good morning?" />
            </div>
          ) : (
          <>
          <div className="dq-row between" style={{ alignItems: "baseline" }}>
            <h1 style={{ margin: 0 }}>Today</h1>
            <span className="muted small">{dateLabel}</span>
          </div>
          <div className={working ? "dq-card go dq-stack" : "dq-card tint dq-stack"}>
            {working ? (
              <>
                <div className="eyebrow">At work</div>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{deskNo ? `Desk ${String(deskNo).padStart(2, "0")}` : "No free desk"}</div>
                <div className="muted">{planned}/{d.trades.length} planned so far</div>
                <WiredButton wired={wired} busy={wiredBusy} onClick={toggleWired} />
                <button className="dq-btn" onClick={() => setStopping(true)}>Stop work</button>
                <CheckInAlerts />
              </>
            ) : (
              <>
                <div className="eyebrow">Not at work</div>
                <div style={{ fontSize: 20, fontWeight: 800 }}>Walk to an empty desk</div>
                <div className="muted small">Stand on its chair and press <span className="dq-kbd">Enter</span> to start work.</div>
              </>
            )}
          </div>
          <OwedCheck due={d.due} onFinish={() => setFinishing(true)} />
          {working && <TodayTrades trades={d.trades} timeZone={profile.time_zone} setResult={d.setResult} />}
          <WorkingNow rows={floor.rows} />
          <details className="dq-card">
            <summary style={{ fontWeight: 700 }}>How the floor works</summary>
            <div className="dq-stack small" style={{ marginTop: 10 }}>
              <div><span className="dq-kbd">↑</span> <span className="dq-kbd">↓</span> <span className="dq-kbd">←</span> <span className="dq-kbd">→</span> or <span className="dq-kbd">WASD</span> to walk</div>
              <div>Stand on an empty desk&apos;s chair and press <span className="dq-kbd">Enter</span> to start work, <span className="dq-kbd">Esc</span> to stop</div>
              <div>At work, tap <strong>+ Log trade</strong> to log a trade</div>
              <div>☕ The tea room is voice only: you turn your mic on to go in. 📋 The meeting room is text chat.</div>
              <div>🐱 Walk up to Tangerine and press <span className="dq-kbd">T</span>, or click her</div>
              <div>💬 #floor is one chat for everyone (the meeting room shows it too). At work, 🎧 Wired in mutes it.</div>
            </div>
          </details>
          </>
          )}
        </div>
        <SideTabs onLog={logTrade} />
      </aside>

      <div className="dq-float tr dq-head-end">
        <LookSwitch />
        <FeedbackButton onOpenChange={setFbOpen} />
        <AccountPill me={{ name: profile.display_name, color: profile.color }} />
      </div>
      {!teaGate && !covered && (hint || !working) && (
        <div className="dq-float dq-floor-hint">
          {hint ?? (
            // Nothing nearby to do: say how to walk, until you're at work.
            <><span className="dq-kbd">↑</span> <span className="dq-kbd">↓</span> <span className="dq-kbd">←</span> <span className="dq-kbd">→</span> or <span className="dq-kbd">WASD</span> to walk · <span className="dq-kbd">Enter</span> on an empty chair to start work</>
          )}
        </div>
      )}
      {toast && <div className="dq-toast">{toast}</div>}

      {teaGate && (
        <div className="dq-float dq-voice-gate dq-stack" role="dialog" aria-label="Go into the tea room">
          <strong style={{ fontSize: 18 }}>☕ The tea room is for talking</strong>
          <p className="muted small">Going in turns your microphone on, and everyone inside can hear you (voice only, no camera). Leaving hangs up. Up to {TEA_CAP} people.</p>
          <div className="dq-row" style={{ justifyContent: "center" }}>
            <button className="dq-btn primary" onClick={enterTea}>Turn mic on and go in</button>
            <button className="dq-btn" onClick={() => { setTeaGate(false); say("Maybe later. The tea room is always open."); }}>Not now</button>
          </div>
        </div>
      )}

      {voice.on && (
        <div className="dq-float dq-voice-bar">
          🎙 <strong>Tea room</strong>
          <span className="small">· {voice.count} talking</span>
          <span className="dq-level" aria-label="Your volume"><i style={{ width: `${Math.round(voice.level * 100)}%` }} /></span>
          <button
            className="dq-btn"
            onClick={() => {
              const muted = !voice.muted;
              voiceRef.current?.setMuted(muted);
              setVoice((s) => ({ ...s, muted }));
            }}
          >
            {voice.muted ? "Unmute" : "Mute"}
          </button>
        </div>
      )}

      {room === "meeting" && !catOpen && !wired && !covered && <MeetingChat topic={topicFor(today)} chat={chat} />}
      {catOpen && !covered && <CatChat reply={(t) => engineRef.current?.catReply(t) ?? "Meow"} onClose={() => engineRef.current?.closeCatChat()} />}

      {children}

      {boxOpen && <FeedbackSheet via="box" onClose={() => setBoxOpen(false)} />}
      {logging && (
        <LogTradeSheet
          userId={userId}
          onClose={() => setLogging(false)}
          onSaved={() => {
            setLogging(false);
            d.afterLog();
            floor.reload();
            say("Logged");
          }}
        />
      )}
      {!stopping && <CheckInPrompt session={d.session} timeZone={profile.time_zone} stillWorking={d.stillWorking} refresh={d.refresh} onStop={() => setStopping(true)} />}
      {finishing && d.due && (
        <StopGate
          owed
          session={d.due.session}
          trades={d.due.trades}
          timeZone={profile.time_zone}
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
          timeZone={profile.time_zone}
          setResult={d.setResult}
          onCancel={() => setStopping(false)}
          onDone={() => {
            setStopping(false);
            engineRef.current?.standUp();
            d.refresh();
            floor.reload();
          }}
        />
      )}
    </div>
  );
}
