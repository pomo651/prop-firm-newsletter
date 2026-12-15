// The phone's camera stops on the floor (docs/deskhq/phone-floor-v2.html): four
// rooms, one tap each, no swiping. The office is two rooms of ten desks, seen from
// behind the chairs and turned a little (az) so each table runs across the screen;
// the tea and meeting rooms keep the computer's isometric angle. Shared by the 3D
// phone floor and the pre-rendered lite floor.
// x/z: the tile the view centers on; span: tiles across the screen's width;
// az: the camera's turn around the floor (π/4 is the computer's angle).

import type { Presence } from "@/desk/realtime";
import type { FloorRow } from "@/desk/types";

export const ISO = Math.PI / 4;
export const OFFICE_AZ = 0.3;
export type PhoneView = "office1" | "office2" | "tea" | "meeting";
export const VIEWS: Record<PhoneView, { x: number; z: number; span: number; az: number }> = {
  office1: { x: 4.1, z: 8.4, span: 6.8, az: OFFICE_AZ },
  office2: { x: 15.2, z: 8.4, span: 6.8, az: OFFICE_AZ },
  tea: { x: 4.2, z: 2.2, span: 8.6, az: ISO },
  meeting: { x: 14.6, z: 2.2, span: 8.6, az: ISO },
};
export const ROOMS: { view: PhoneView; icon: string; name: string }[] = [
  { view: "office1", icon: "🖥", name: "Office 1" },
  { view: "office2", icon: "🖥", name: "Office 2" },
  { view: "tea", icon: "☕", name: "Tea" },
  { view: "meeting", icon: "📋", name: "Meeting" },
];

// The four tables of five desks (FLOOR-2): desk n sits at x0 + its place at the table, chair one tile toward +z.
export const DESK_TABLES = [{ x0: 2, z: 6, first: 1 }, { x0: 13, z: 6, first: 6 }, { x0: 2, z: 10, first: 11 }, { x0: 13, z: 10, first: 16 }];
export function deskSpot(deskNo: number): { x: number; z: number } {
  const t = DESK_TABLES[Math.floor((deskNo - 1) / 5)];
  return { x: t.x0 + ((deskNo - 1) % 5), z: t.z };
}

export const pad = (n: number) => String(n).padStart(2, "0");

// The desks beside this one at the same table, for "Next to Maya".
export function neighbours(deskNo: number): number[] {
  const first = Math.floor((deskNo - 1) / 5) * 5 + 1;
  return [deskNo - 1, deskNo + 1].filter((n) => n >= first && n < first + 5);
}

/** The office room a desk is in: 01–05 and 11–15 in Office 1, 06–10 and 16–20 in Office 2. */
export const officeOf = (deskNo: number | null | undefined): PhoneView => (deskNo && (deskNo - 1) % 10 >= 5 ? "office2" : "office1");

// Where a phone stands in the tea room while it's in the call (it has no avatar to walk).
const TEA_SPOTS: [number, number][] = [[3, 2], [5, 1], [5, 3], [7, 2], [3, 3], [6, 1], [7, 4], [2, 3]];
export function teaSpot(userId: string): { x: number; z: number } {
  let h = 7;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [x, z] = TEA_SPOTS[h % TEA_SPOTS.length];
  return { x, z };
}

/** What both phone floors draw: the same desk_floor_state() rows and floor presence as the computer floor. */
export type PhoneFloorProps = {
  rows: FloorRow[];
  walkers: Presence[]; // other people on the floor (presence), seated people come from rows
  me: { userId: string; name: string; color: string; avatar: string; lastDesk: number | null; deskNo: number | null };
  view: PhoneView;
  onDesk(deskNo: number): void;
  onCat(): void;
};
