"use client";

import { useEffect, useRef, useState } from "react";
import { deskSpot, ISO, pad, VIEWS, type PhoneFloorProps } from "@/desk/floor/views";
import { avatarFor, plannedLabel } from "@/desk/logic";
import { useLook } from "@/desk/floor/look";

// The lite phone floor: the same floor as pictures, for phones without WebGL (and
// the hidden "Lite floor" switch). The empty floor, the lit desks and every
// character seated, wired in and standing were rendered by the real engine at both
// camera angles, the room and desks in both looks (npm run render:floor-lite,
// public/deskhq/lite; people are lit by day in both); this stacks them
// by desk_floor_state() rows and floor presence. Nothing moves, no three.js.

const DIR = "/deskhq/lite/";
type Angle = {
  w: number; h: number;
  map: { o: number[]; ex: number[]; ey: number[]; ez: number[] }; // tile -> image pixel (affine)
};
type Lite = {
  ppu: number;
  sprite: { w: number; h: number; ax: number; ay: number }; // a person's feet at (ax, ay)
  angles: { iso: Angle; office: Angle };
};
let liteJson: Promise<Lite> | null = null;
const loadLite = () => (liteJson ??= fetch(DIR + "floor.json").then((r) => r.json()));

export function LiteFloor({ rows, walkers, me, view, onDesk }: PhoneFloorProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [lite, setLite] = useState<Lite | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const look = useLook();

  useEffect(() => {
    loadLite().then(setLite).catch(() => {});
    const el = stageRef.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!lite || !size.w) return <div className="dq-phone-stage" ref={stageRef} />;

  const v = VIEWS[view];
  const angle = v.az === ISO ? "iso" : "office";
  const { map, w: imgW, h: imgH } = lite.angles[angle];
  const { sprite } = lite;
  const at = (x: number, y: number, z: number) => [0, 1].map((i) => map.o[i] + x * map.ex[i] + y * map.ey[i] + z * map.ez[i]) as [number, number];
  const box = (pts: [number, number, number][]) => {
    const p = pts.map(([x, y, z]) => at(x, y, z));
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const left = Math.min(...xs), top = Math.min(...ys);
    return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
  };
  const corners = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z] as [number, number, number])));

  const s = size.w / (v.span * lite.ppu);
  const [cx, cy] = at(v.x, 0, v.z);
  const style = { width: imgW, height: imgH, transform: `translate(${size.w / 2 - cx * s}px, ${size.h / 2 - cy * s}px) scale(${s})`, "--s": s } as React.CSSProperties;

  const seated = rows.filter((r) => r.desk_no);
  const person = (key: string, file: string, x: number, z: number) => {
    const [px, py] = at(x, 0, z);
    // eslint-disable-next-line @next/next/no-img-element -- placed pictures, not page images
    return <img key={key} className="dq-lite-person" src={DIR + file} alt="" style={{ left: px - sprite.ax, top: py - sprite.ay, width: sprite.w, height: sprite.h, zIndex: Math.round((x + z) * 10) }} />;
  };
  const tag = (key: string, text: string, x: number, y: number, z: number, cls = "") => {
    const [px, py] = at(x, y, z);
    return <span key={key} className={`dq-lite-tag ${cls}`} style={{ left: px, top: py }}>{text}</span>;
  };

  return (
    <div className="dq-phone-stage" ref={stageRef}>
      <div className="dq-lite" style={style} key={angle}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="dq-lite-base" src={`${DIR}base-${angle}-${look}.webp`} alt="" width={imgW} height={imgH} />
        {seated.map((r) => {
          const { x, z } = deskSpot(r.desk_no!);
          const b = box(corners(x - 0.5, x + 0.5, 0.75, 1.4, z - 0.35, z + 0.35));
          return <span key={`lit${r.desk_no}`} className="dq-lite-lit" style={{ ...b, backgroundImage: `url(${DIR}lit-${angle}-${look}.webp)`, backgroundSize: `${imgW}px ${imgH}px`, backgroundPosition: `${-b.left}px ${-b.top}px` }} />;
        })}
        {seated.map((r) => {
          const { x, z } = deskSpot(r.desk_no!);
          return person(`p${r.user_id}`, `${r.wired ? "wired" : "sit"}-${angle}-${avatarFor(r.user_id, r.avatar)}.webp`, x, z + 1.02);
        })}
        {walkers
          .filter((w) => !seated.some((r) => r.user_id === w.userId))
          .map((w) => person(`w${w.userId}`, `stand-${angle}-${avatarFor(w.userId, w.avatar)}.webp`, w.x, w.z))}
        {seated.map((r) => {
          const { x, z } = deskSpot(r.desk_no!);
          return tag(`t${r.user_id}`, `${r.user_id === me.userId ? "You" : r.display_name} ${plannedLabel(r.planned, r.trades).replace(" planned", "")}`, x, 2.15, z + 1.05, r.user_id === me.userId ? "me" : "");
        })}
        {walkers
          .filter((w) => !seated.some((r) => r.user_id === w.userId))
          .map((w) => tag(`n${w.userId}`, w.userId === me.userId ? "You" : w.name, w.x, 1.75, w.z))}
        {/* A green "+ 07" over every free desk until the trader is at work, as on the 3D floor. */}
        {!me.deskNo &&
          Array.from({ length: 20 }, (_, i) => i + 1)
            .filter((n) => !seated.some((r) => r.desk_no === n))
            .map((n) => tag(`f${n}`, `＋ ${pad(n)}`, deskSpot(n).x, 1.6, deskSpot(n).z + 1, "free"))}
        {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => {
          const { x, z } = deskSpot(n);
          const r = seated.find((q) => q.desk_no === n);
          const label = r ? `Desk ${n}: ${r.user_id === me.userId ? "you" : r.display_name}, ${plannedLabel(r.planned, r.trades)}${r.wired ? ", wired in" : ""}` : `Desk ${n}: free`;
          // Neighbours sit ex (~64px) apart, so a 60px-wide target never overlaps the next desk's.
          const [hx, hy] = at(x, 0.8, z + 0.5);
          return <button key={`d${n}`} className="dq-lite-hit" style={{ left: hx - 30, top: hy - 55, width: 60, height: 110 }} aria-label={label} onClick={() => onDesk(n)} />;
        })}
      </div>
    </div>
  );
}
