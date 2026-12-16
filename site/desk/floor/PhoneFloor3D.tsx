"use client";

import { useEffect, useRef } from "react";
import type { FloorEngine } from "@/desk/floor/engine";
import type { PhoneFloorProps } from "@/desk/floor/views";
import { avatarFor, plannedLabel } from "@/desk/logic";
import { onMove } from "@/desk/realtime";
import { siteLook, watchLook } from "@/desk/floor/look";

// Option A on a phone: the computer's 2.5D floor, watched rather than walked.
// three.js loads only when this mounts (the lite floor never pulls it in).
// No WebGL: onFail, and the office shows the lite floor instead.
export function PhoneFloor3D({ rows, walkers, me, view, onDesk, onCat, onFail }: PhoneFloorProps & { onFail(): void }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<FloorEngine | null>(null);
  const cbs = useRef({ onDesk, onCat, onFail });
  const latest = useRef({ rows, walkers, me, view });
  // Latest props for the engine (created once, after three.js loads), refreshed after every render.
  useEffect(() => {
    cbs.current = { onDesk, onCat, onFail };
    latest.current = { rows, walkers, me, view };
  });

  useEffect(() => {
    let engine: FloorEngine | null = null;
    let gone = false;
    const offMove = onMove((m) => engine?.moveWalker(m.userId, m.x, m.z, m.facing, m.room));
    const offLook = watchLook((l) => engine?.setLook(l));
    import("@/desk/floor/engine").then(({ FloorEngine }) => {
      if (gone || !stageRef.current) return;
      const m = latest.current.me;
      try {
        engine = new FloorEngine(stageRef.current, m.userId, m.name, m.color, m.avatar, m.lastDesk, {
          onHint: () => {},
          onSitRequest: () => {},
          onStopRequest: () => {},
          onTeaDoor: () => {},
          onRoomChange: () => {},
          onMove: () => {},
          onCatChat: () => {},
          onDeskTap: (n) => cbs.current.onDesk(n),
          onCatTap: () => cbs.current.onCat(),
        }, { phone: true, look: siteLook() });
      } catch {
        return cbs.current.onFail();
      }
      engineRef.current = engine;
      sync(engine, latest.current);
      engine.setView(latest.current.view, true);
    }, () => cbs.current.onFail());
    return () => {
      gone = true;
      offMove();
      offLook();
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (engineRef.current) sync(engineRef.current, { rows, walkers, me });
  }, [rows, walkers, me]);

  useEffect(() => {
    engineRef.current?.setView(view);
  }, [view]);

  return <div className="dq-phone-stage" ref={stageRef} />;
}

function sync(engine: FloorEngine, { rows, walkers, me }: Pick<PhoneFloorProps, "rows" | "walkers" | "me">) {
  engine.setOccupants(
    rows
      .filter((r) => r.desk_no)
      .map((r) => ({ deskNo: r.desk_no!, userId: r.user_id, name: r.user_id === me.userId ? "You" : r.display_name, color: r.color, avatar: avatarFor(r.user_id, r.avatar), label: plannedLabel(r.planned, r.trades) })),
  );
  engine.setWired(new Set(rows.filter((r) => r.wired).map((r) => r.user_id)));
  engine.setWalkers(walkers.filter((p) => p.userId !== me.userId).map((p) => ({ ...p, avatar: avatarFor(p.userId, p.avatar) })));
  if (me.deskNo) engine.seatMe(me.deskNo);
  else engine.standUp();
}
