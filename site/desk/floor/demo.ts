// Homepage hero: the real floor engine, driven by made-up people (nothing is read
// from or written to the database). Returns a cleanup function.
import { FloorEngine, type DeskOccupant, type Walker } from "@/desk/floor/engine";
import { siteLook, watchLook } from "@/desk/floor/look";

const noop = () => {};
const TRADERS: [number, string, string, string, string][] = [
  [2, "Alex", "#3d7ea6", "male-b", "3/3 planned"],
  [4, "Priya", "#8a5a9e", "female-a", "2/2 planned"],
  [8, "Sam", "#5b8c5a", "male-d", "1/1 planned"],
  [11, "Mei", "#b5534a", "female-d", "2/3 planned"],
  [13, "Jordan", "#2f8f88", "male-f", "4/4 planned"],
  [17, "Lena", "#a07a2c", "female-e", "1/1 planned"],
  [19, "Omar", "#5d6b8a", "male-g", "0/0 planned"],
];
const TEA: Walker[] = [
  { userId: "t1", name: "Chris", color: "#c8743c", avatar: "male-c", x: 3, z: 2, facing: Math.PI / 2, room: "tea" },
  { userId: "t2", name: "Nina", color: "#3d7ea6", avatar: "female-b", x: 5, z: 2, facing: -Math.PI / 2, room: "tea" },
  { userId: "t3", name: "Ben", color: "#5b8c5a", avatar: "male-e", x: 4, z: 3, facing: Math.PI, room: "tea" },
];
const MEET: Walker[] = [
  { userId: "m1", name: "Dana", color: "#8a5a9e", avatar: "female-c", x: 13, z: 1, facing: 0, room: "meeting" },
  { userId: "m2", name: "Leo", color: "#b5534a", avatar: "male-a", x: 15, z: 1, facing: 0, room: "meeting" },
  { userId: "m3", name: "Ivy", color: "#2f8f88", avatar: "female-f", x: 14, z: 3, facing: Math.PI, room: "meeting" },
];
// Someone done for the day: walks from the desks to the tea room and back.
const ROAMER: Walker = { userId: "r1", name: "Kai", color: "#a07a2c", avatar: "male-b", x: 8, z: 11, facing: 0, room: "floor" };
const ROUTE: [number, number, "floor" | "tea"][] = [[8, 11, "floor"], [8, 7, "floor"], [5, 6, "floor"], [4, 5, "floor"], [4, 4, "tea"], [6, 2, "tea"], [6, 2, "tea"], [4, 4, "tea"], [4, 5, "floor"], [5, 6, "floor"], [8, 7, "floor"], [8, 11, "floor"]];

const TEA_LINES: [string, string][] = [
  ["t1", "NQ was wild this morning ☕"],
  ["t2", "I stopped after 2 trades 🙌"],
  ["t3", "Same. Plan said max 3"],
  ["t1", "Coffee then the afternoon session?"],
];
const MEET_LINES: [string, string][] = [
  ["m1", "Where do you put your stop?"],
  ["m2", "Below the last swing low"],
  ["m3", "I size down after 2 losses"],
  ["m1", "Same rule here. It saved my week"],
];

export function mountDemo(el: HTMLElement, opts: { inset?: number } = {}) {
  const engine = new FloorEngine(el, "me", "You", "#0b7a5e", "female-a", 6, {
    onHint: noop, onSitRequest: noop, onStopRequest: noop, onTeaDoor: noop, onRoomChange: noop, onMove: noop, onCatChat: noop,
  }, { look: siteLook() });
  const offLook = watchLook((l) => engine.setLook(l));
  engine.setKeysEnabled(false);
  engine.setInset(opts.inset ?? 0);
  engine.setTopic("Where do you put your stop, and why?");
  engine.setBoard("Alex 12 · Priya 9 · Jordan 7");
  const occ: DeskOccupant[] = TRADERS.map(([deskNo, name, color, avatar, label]) => ({ deskNo, userId: `d${deskNo}`, name, color, avatar, label }));
  occ.push({ deskNo: 6, userId: "me", name: "You", color: "#0b7a5e", avatar: "female-a", label: "2/2 planned" });
  engine.setOccupants(occ);
  engine.seatMe(6);
  let roamer = { ...ROAMER };
  engine.setWalkers([...TEA, ...MEET, roamer]);

  // Tea room voice rings: whoever is speaking lights up.
  let speaker = "t1";
  const voice = setInterval(() => {
    const lv = new Map<string, number>();
    for (const w of TEA) lv.set(w.userId, w.userId === speaker ? 0.5 + Math.random() * 0.5 : 0.05);
    if (roamer.room === "tea") lv.set("r1", 0.05);
    engine.setVoice(true, 0, lv);
  }, 120);

  const say = (id: string, text: string, social: boolean) => {
    const w = [...TEA, ...MEET].find((x) => x.userId === id)!;
    engine.say(w.x, w.z, text, social);
  };
  let ti = 0, mi = 0;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const talk = setInterval(() => {
    const [tid, tt] = TEA_LINES[ti++ % TEA_LINES.length];
    speaker = tid;
    say(tid, tt, false);
    timers.push(setTimeout(() => {
      const [mid, mt] = MEET_LINES[mi++ % MEET_LINES.length];
      say(mid, mt, true);
    }, 1400));
  }, 3000);

  let ri = 0;
  const roam = setInterval(() => {
    ri = (ri + 1) % ROUTE.length;
    const [x, z, room] = ROUTE[ri];
    const prev = ROUTE[(ri - 1 + ROUTE.length) % ROUTE.length];
    roamer = { ...roamer, x, z, room };
    engine.moveWalker("r1", x, z, Math.atan2(x - prev[0], z - prev[1]) || 0, room);
  }, 1600);

  // Every so often the cat comes over to say hi.
  const cat = setInterval(() => engine.callCat(), 14000);

  return () => {
    [voice, talk, roam, cat].forEach(clearInterval);
    timers.forEach(clearTimeout);
    offLook();
    engine.dispose();
  };
}
