import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { meow } from "@/desk/logic";
import { DESK_TABLES, ISO, VIEWS, type PhoneView } from "@/desk/floor/views";
import type { Look } from "@/desk/floor/look";

// The 2.5D floor (PRD §4.1). Started as a port of docs/desk/floor-demo/glass-demo.html;
// since 2026-12-15 it wears the trading hall look (docs/desk/office-concepts, concept B)
// in a day and a night version that follow the site theme (setLook). Wired to real data: React owns sessions, voice and chat and
// drives this engine through its methods; the engine reports what the
// trader does through callbacks. Coordinates are tiles: x 0..19, z 0..13.

export type Room = "floor" | "tea" | "meeting";

export type FloorCallbacks = {
  onHint(text: string | null): void;
  onSitRequest(deskNo: number): void; // Enter on a free desk's chair (FLOOR-6)
  onStopRequest(): void; // Esc while seated -> the stop gate (WORK-5)
  onTeaDoor(): void; // tried to walk into the tea room without voice (ROOM-3)
  onRoomChange(room: Room): void;
  onMove(x: number, z: number, facing: number): void; // throttled by the caller
  onCatChat(open: boolean): void;
  onSuggestionBox?(): void; // F next to the suggestion box, or a click on it
  onDeskTap?(deskNo: number): void; // phone: a tap on a desk, its chair or whoever sits there
  onCatTap?(): void; // phone: a tap on Tangerine
};

// phone: no walking, no keys; the camera stops on VIEWS and taps pick desks.
// still: nothing moves and nothing renders by itself (scripts/floor-lite renders the lite floor's images).
export type FloorOptions = { phone?: boolean; still?: boolean; look?: Look };

export type DeskOccupant = { deskNo: number; userId: string; name: string; color: string; avatar: string; label: string };
export type Walker = { userId: string; name: string; color: string; avatar: string; x: number; z: number; facing: number; room: Room };

// FLOOR-8: Kenney Mini Characters and Furniture Kit (CC0, public/deskhq/LICENSE.txt).
// Each model loads once per page; until it arrives the primitive stand-in shows.
const loader = new GLTFLoader();
const models = new Map<string, Promise<GLTF>>();
function loadModel(url: string): Promise<GLTF> {
  if (!models.has(url)) models.set(url, loader.loadAsync(url));
  return models.get(url)!;
}
/** Every model asked for so far has arrived (or failed). */
export const modelsReady = () => Promise.allSettled([...models.values()]);
const CHAR_SCALE = 1.85; // Kenney characters are 0.67 tall; the floor's people are about 1.25
const CHAIR_SCALE = 1.35;
const SIT_Y = 0.12;
const SIT_Z = 0;

const W = 20;
const H = 14;
const SPEED = 3.2; // tiles per second
const BODY_R = 0.28;
const S = { mat: 0x3d3229 };
// The trading hall's two looks. Only colours and lights change; the screens show
// dark charts in both, like a real desk (white charts wash out in a bright room).
export const LOOKS = {
  day: {
    bg: 0xe9ecef, wall: 0xe4e2dc, stone: 0xf0eee9, wood: 0xc79a62, desk: 0xf3f2ee, chair: 0x3a3f48, chairBase: 0x9aa0a8, frame: 0x8d96a1, alu: 0xc8ccd0,
    floor: [0xc9a77c, 0xbf9c70, 0xd1b088], tea: [0xc9955c, 0xbf8a52, 0xd4a46a], meet: [0xb9bfc7, 0xb0b6bf] as const,
    sky: 0xffffff, ground: 0x9a8f80, hemi: 0.85, sun: 0xfff1dc, sunI: 2.1, exposure: 0.95,
    deskLight: 0xffe2b0, deskLightI: 2.2, lamps: 0, teaInk: "#7a4b1e", meetInk: "#1d2433",
  },
  night: {
    bg: 0x0d1119, wall: 0x1a1f2a, stone: 0x2a3040, wood: 0x5a4330, desk: 0x2a2f3a, chair: 0x15171c, chairBase: 0x3b3f47, frame: 0x0a0c10, alu: 0x50555f,
    floor: [0x252b38, 0x1c212c], tea: [0x5a4330, 0x4f3a29, 0x634a35], meet: [0x262d3b, 0x222836] as const,
    sky: 0x5d7aa8, ground: 0x10131a, hemi: 0.55, sun: 0x9fb6e0, sunI: 0.9, exposure: 1.15,
    deskLight: 0x5f8cff, deskLightI: 1.8, lamps: 3, teaInk: "#e9c89b", meetInk: "#dfe6f2",
  },
};
// The market wall's clocks: local opening hours on weekdays (public information only).
const SESSIONS = [
  { name: "TOKYO", tz: "Asia/Tokyo", open: 9, close: 15 },
  { name: "LONDON", tz: "Europe/London", open: 8, close: 16.5 },
  { name: "NEW YORK", tz: "America/New_York", open: 9.5, close: 16 },
];
const CHARTS = 8;
const SKIN = [0xf1c9a5, 0xe0ac84, 0xc68863, 0x8d5a3b, 0xf6d7bd];
const HAIR = [0x1a1a1a, 0x3b2a1e, 0x5a3825, 0x8a5a2b, 0xd8b26e, 0x111111];
const PANTS = [0x1f2937, 0x3d3d3d, 0x2b3a55, 0x55606e, 0x2f2f2f, 0xbfb6a3];
// "Up the screen" on this isometric floor is (-x, -z) (FLOOR-5).
const DIRS: Record<string, [number, number]> = {
  ArrowUp: [-1, -1], KeyW: [-1, -1], ArrowDown: [1, 1], KeyS: [1, 1],
  ArrowLeft: [-1, 1], KeyA: [-1, 1], ArrowRight: [1, -1], KeyD: [1, -1],
};

// The suggestion box stands on the floor by the meeting room's glass.
const BOX = { x: 12, z: 5 };
// The streak board stands in the middle of the floor, turned to face the camera.
const BOARD = { x: 9.5, z: 8.5 };

const key = (x: number, z: number) => `${x},${z}`;
// Name tags and desk numbers: dark pills that stand out on the light floor and desks.
const TAG = { bg: "rgba(29,36,51,0.95)", fg: "#ffffff" };
const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
const pad = (n: number) => String(n).padStart(2, "0");
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export const roomAt = (x: number, z: number): Room => (z <= 4 ? (x <= 8 ? "tea" : x >= 10 ? "meeting" : "floor") : "floor");

type Model = { mixer: THREE.AnimationMixer; actions: Map<string, THREE.AnimationAction>; playing: string | null; body: THREE.Object3D };
type Person = {
  model: Model | null;
  root: THREE.Group; hips: THREE.Group; torso: THREE.Mesh; neck: THREE.Group;
  arms: THREE.Group[]; legs: THREE.Group[]; phase: number; state: "idle" | "walk" | "sit"; walkT: number;
  phones: THREE.Group[]; wired: boolean; // headphones while wired in (ROOM-8)
};
type Desk = {
  id: number; x: number; z: number; chairX: number; chairZ: number;
  screens: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]; light: THREE.PointLight;
  owner: DeskOccupant | null; tag: THREE.Sprite | null; person: Person | null;
};
type Remote = { person: Person; tag: THREE.Sprite; ring: THREE.Mesh; target: THREE.Vector2; facing: number; room: Room; level: number; name: string };

export class FloorEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera();
  private clock = new THREE.Clock();
  private blocked = new Set<string>();
  private wallEdges = new Set<number>();
  private desks: Desk[] = [];
  private held = new Set<string>();
  private me: Person;
  private meTag: THREE.Sprite;
  private meRing: THREE.Mesh;
  private marker: THREE.Mesh;
  private pos: THREE.Vector2;
  private tile: { x: number; z: number };
  private seated: Desk | null = null;
  private working = false;
  private voiceOn = false;
  private myLevel = 0;
  private keysEnabled = true;
  private inset = 0;
  private hint: string | null = null;
  private room: Room = "floor";
  private myDeskNo: number | null;
  private remotes = new Map<string, Remote>();
  private wiredIds = new Set<string>();
  private bubbles = 0;
  private boardLabel: THREE.Mesh | null = null;
  private topicLabel: THREE.Mesh | null = null;
  private cat: ReturnType<FloorEngine["makeCat"]>;
  private disposed = false;
  private box: THREE.Group | null = null;
  private resizeObserver: ResizeObserver;
  private M: Record<string, THREE.Material>;
  private phone: boolean;
  private look = { x: 0, z: 0, span: 0, az: ISO };
  private lookTo = { x: 0, z: 0, span: 0, az: ISO };
  private hits = new Map<THREE.Object3D, number>();
  private freeTags = new Map<number, THREE.Sprite>();
  private downAt: { x: number; y: number } | null = null;
  private lastDraw = 0;
  private shade: Look = "day";
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private lamps: THREE.PointLight[] = [];
  private floors!: { main: THREE.MeshStandardMaterial; tea: THREE.MeshStandardMaterial; meet: THREE.MeshStandardMaterial };
  private names: THREE.Mesh[] = [];
  private charts: Chart[] = [];
  private chartT = 0;
  private wall: { ticker: ReturnType<typeof canvasTex>; clocks: { cv: ReturnType<typeof canvasTex>; lamp: THREE.MeshStandardMaterial; s: (typeof SESSIONS)[number] }[]; tickerX: number; clockAt: number } | null = null;
  private still: boolean;

  constructor(
    private container: HTMLElement,
    private myUserId: string,
    myName: string,
    myColor: string,
    myAvatar: string,
    lastDesk: number | null,
    private cb: FloorCallbacks,
    opts: FloorOptions = {},
  ) {
    this.myDeskNo = lastDesk;
    this.phone = !!opts.phone;
    this.still = !!opts.still;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: !!opts.still, preserveDrawingBuffer: !!opts.still }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);

    this.scene.background = new THREE.Color(LOOKS.day.bg);
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const center = new THREE.Vector3(W / 2 - 0.5, 0, H / 2 - 0.5);
    this.camera.position.copy(center).add(new THREE.Vector3(18, 17, 18));
    this.camera.lookAt(center);
    if (this.phone) {
      Object.assign(this.look, VIEWS.office1);
      Object.assign(this.lookTo, VIEWS.office1);
    }
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.hemi = new THREE.HemisphereLight();
    this.scene.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight());
    sun.position.set(center.x - 10, 22, center.z + 8);
    sun.target.position.copy(center);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.phone ? 1024 : 2048, this.phone ? 1024 : 2048);
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0004;
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 });
    this.scene.add(sun, sun.target);

    this.M = {
      stone: new THREE.MeshStandardMaterial({ color: 0xf0eee9, roughness: 0.38 }),
      // Colours that change with the look are set by setLook().
      oak: new THREE.MeshStandardMaterial({ roughness: 0.45 }),
      desk: new THREE.MeshStandardMaterial({ roughness: 0.4 }),
      chair: new THREE.MeshStandardMaterial({ roughness: 0.7 }),
      chairBase: new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.4 }),
      frame: new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.4 }),
      wall: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
      alu: new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.28 }),
      white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }),
      black: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.25 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x5f8f5a, roughness: 0.8, flatShading: true }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x7a5c3e, roughness: 0.9 }),
      phones: new THREE.MeshStandardMaterial({ color: 0x1d2433, roughness: 0.4 }),
      phoneCup: new THREE.MeshStandardMaterial({ color: 0x6a4fd1, roughness: 0.45 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0.04, thickness: 0.04, ior: 1.5, transparent: true, opacity: 1, envMapIntensity: 1.2 }),
    };

    this.charts = Array.from({ length: CHARTS }, (_, k) => makeChart(k));
    this.buildRoom(center);
    this.buildDesks();
    this.setLook(opts.look ?? "day");

    this.me = this.person(this.lookFor(myUserId, myColor), myAvatar, true);
    this.meTag = this.label(myName, { size: 0.36, bg: "rgba(31,26,22,0.92)", fg: "#ffffff" });
    this.scene.add(this.meTag);
    this.meRing = this.ring(0x16a34a);
    this.tile = { x: 10, z: 13 };
    this.pos = new THREE.Vector2(this.tile.x, this.tile.z);
    this.me.root.position.set(this.tile.x, 0, this.tile.z);
    this.me.root.rotation.y = Math.PI;
    this.marker = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.4, 4),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.5 }),
    );
    this.marker.rotation.x = Math.PI;
    this.scene.add(this.marker);

    this.cat = this.makeCat();

    if (this.phone || opts.still) {
      // Nobody walks here: the trader shows up only once seated.
      this.me.root.visible = this.meTag.visible = false;
    }
    if (opts.still) {
      this.marker.visible = false;
      this.cat.root.visible = this.cat.tag.visible = false;
      return;
    }
    if (this.phone) {
      r.domElement.addEventListener("pointerdown", this.onTapDown);
      r.domElement.addEventListener("pointerup", this.onTapUp);
    } else {
      addEventListener("keydown", this.onKeyDown);
      addEventListener("keyup", this.onKeyUp);
      addEventListener("blur", this.onBlur);
      r.domElement.addEventListener("pointerdown", this.onPointer);
    }
    r.setAnimationLoop(this.frame);
    this.updateHint();
  }

  // ------------------------------------------------------------ public API

  /** Desks taken right now, from desk_floor_state() (the database is the referee). */
  setOccupants(list: DeskOccupant[]) {
    for (const d of this.desks) {
      const o = list.find((x) => x.deskNo === d.id) ?? null;
      const same = d.owner && o && d.owner.userId === o.userId && d.owner.label === o.label && d.owner.avatar === o.avatar;
      if (same) continue;
      if (d.person && d.person !== this.me) {
        this.removePerson(d.person);
        this.hits.delete(d.person.root);
      }
      d.person = null;
      d.owner = o;
      this.setDeskOn(d, o);
      if (o && o.userId !== this.myUserId) {
        const p = this.person(this.lookFor(o.userId, o.color), o.avatar);
        this.seat(p, d);
        d.person = p;
        this.hits.set(p.root, d.id);
      }
      if (o && o.userId === this.myUserId) d.person = this.me;
    }
    this.applyWired();
    this.updateFreeTags();
    this.updateHint();
  }

  // phone: a green "+ 07" over every free desk until the trader is at work, so a first tap is obvious.
  private updateFreeTags() {
    for (const d of this.desks) {
      const want = this.phone && !this.working && !d.owner;
      const tag = this.freeTags.get(d.id);
      if (want && !tag) {
        const t = this.label(`＋ ${pad(d.id)}`, { size: 0.3, bg: "rgba(11,122,94,0.95)", fg: "#ffffff" });
        t.position.set(d.x, 1.6, d.z + 1);
        this.scene.add(t);
        this.hits.set(t, d.id);
        this.freeTags.set(d.id, t);
      } else if (!want && tag) {
        this.scene.remove(tag);
        this.hits.delete(tag);
        this.freeTags.delete(d.id);
      }
    }
  }

  /** Seat the trader (after desk_start_work succeeded, or on load while working). */
  seatMe(deskNo: number) {
    const d = this.desks[deskNo - 1];
    if (!d) return;
    this.held.clear();
    this.seated = d;
    this.working = true;
    this.myDeskNo = deskNo;
    this.seat(this.me, d);
    this.hits.set(this.me.root, deskNo);
    this.me.root.visible = true;
    this.meTag.visible = !this.phone; // a phone's desk tag already says "You"
    this.pos.set(d.chairX, d.chairZ);
    this.tile = { x: d.chairX, z: d.chairZ };
    this.updateFreeTags();
    this.updateHint();
  }

  /** Working with no desk (all 20 taken, WORK-3): can walk, Esc still stops. */
  setWorkingWithoutDesk(on: boolean) {
    this.working = on;
    this.updateFreeTags();
    this.updateHint();
  }

  /** After the stop gate completes: stand up beside the chair. */
  standUp() {
    const d = this.seated;
    this.working = false;
    this.seated = null;
    this.hits.delete(this.me.root);
    if (this.phone) this.me.root.visible = this.meTag.visible = false;
    if (d) {
      this.me.state = "idle";
      this.pos.set(d.chairX, d.chairZ);
      this.me.root.position.set(d.chairX, 0, d.chairZ);
      this.me.root.rotation.y = 0;
    }
    this.updateFreeTags();
    this.updateHint();
  }

  /** Other people walking around (presence + move broadcasts). Seated people come from setOccupants. */
  setWalkers(list: Walker[]) {
    const seen = new Set<string>();
    for (const w of list) {
      if (w.userId === this.myUserId) continue;
      if (this.desks.some((d) => d.owner?.userId === w.userId)) continue;
      seen.add(w.userId);
      let r = this.remotes.get(w.userId);
      if (!r) {
        const person = this.person(this.lookFor(w.userId, w.color), w.avatar);
        person.root.position.set(w.x, 0, w.z);
        const tag = this.label(w.name, { size: 0.3, ...TAG });
        this.scene.add(tag);
        r = { person, tag, ring: this.ring(0x16a34a), target: new THREE.Vector2(w.x, w.z), facing: w.facing, room: w.room, level: 0, name: w.name };
        this.remotes.set(w.userId, r);
      }
      r.target.set(w.x, w.z);
      r.facing = w.facing;
      r.room = w.room;
    }
    for (const [id, r] of this.remotes) {
      if (seen.has(id)) continue;
      this.removePerson(r.person);
      this.scene.remove(r.tag, r.ring);
      this.remotes.delete(id);
    }
    this.applyWired();
  }

  /** Who is wired in right now (desk_floor_state): they wear headphones (ROOM-8). */
  setWired(userIds: Set<string>) {
    this.wiredIds = userIds;
    this.applyWired();
  }

  /** A #floor message as a bubble over the sender for a few seconds (ROOM-8). */
  sayAs(userId: string, text: string, ms = 5000) {
    const desk = this.desks.find((d) => d.owner?.userId === userId);
    const p = userId === this.myUserId ? this.me : desk?.person ?? this.remotes.get(userId)?.person;
    if (!p) return;
    const seated = p.state === "sit";
    const short = text.length > 40 ? text.slice(0, 39) + "…" : text;
    const s = this.label(short, { size: 0.3, bg: "rgba(241,237,252,0.97)", fg: "#4b32b0" });
    s.position.set(p.root.position.x, seated ? 2.6 : 2.2, p.root.position.z);
    this.scene.add(s);
    this.bubbles++;
    setTimeout(() => {
      this.scene.remove(s);
      this.bubbles--;
    }, ms);
  }

  moveWalker(userId: string, x: number, z: number, facing: number, room: Room) {
    const r = this.remotes.get(userId);
    if (!r) return;
    r.target.set(x, z);
    r.facing = facing;
    r.room = room;
  }

  /** Tea room voice levels (0..1) for the speaking rings (ROOM-4). */
  setVoice(on: boolean, myLevel: number, others: Map<string, number>) {
    this.voiceOn = on;
    this.myLevel = myLevel;
    for (const [id, r] of this.remotes) r.level = others.get(id) ?? 0;
  }

  /** phone: glide the camera to one of the phone's stops. */
  setView(v: PhoneView, jump = false) {
    Object.assign(this.lookTo, VIEWS[v]);
    if (!jump) return;
    Object.assign(this.look, VIEWS[v]);
    this.resize();
  }

  setKeysEnabled(on: boolean) {
    this.keysEnabled = on;
    if (!on) this.held.clear();
  }

  setBoard(text: string) {
    if (this.boardLabel) this.scene.remove(this.boardLabel);
    // Printed on the board's screen, which faces the camera (BOARD).
    const rows = text ? text.split(" · ").map((r, i) => ({ text: `${i + 1}. ${r} days`, px: 56, weight: 700, fg: "#ffffff" })) : [{ text: "Nobody on the board yet", px: 52, weight: 600, fg: "#ffffff" }];
    this.boardLabel = this.plate([{ text: "🏆 STREAKS", px: 64, fg: "#f5c542" }, ...rows], 2.2, 1.45, "#111827");
    this.boardLabel.position.set(BOARD.x + 0.045 * Math.SQRT1_2, 1.25, BOARD.z + 0.045 * Math.SQRT1_2);
    this.boardLabel.rotation.y = Math.PI / 4;
    this.scene.add(this.boardLabel);
  }

  setTopic(text: string) {
    if (this.topicLabel) this.scene.remove(this.topicLabel);
    // On the meeting room's screen.
    this.topicLabel = this.plate([{ text: "TODAY'S TOPIC", px: 46, weight: 700, fg: "#93c5fd" }, { text, px: 64, fg: "#ffffff", wrap: true }], 3.1, 1.2, "#1d3557");
    this.topicLabel.position.set(14.5, 1.35, -0.42);
    this.scene.add(this.topicLabel);
  }

  /** Day or night: the site's light or dark theme (desk/floor/look.ts). */
  setLook(look: Look) {
    const first = !this.floors.main.map;
    if (look === this.shade && !first) return;
    this.shade = look;
    const L = LOOKS[look];
    (this.scene.background as THREE.Color).setHex(L.bg);
    this.renderer.toneMappingExposure = L.exposure;
    this.hemi.color.setHex(L.sky);
    this.hemi.groundColor.setHex(L.ground);
    this.hemi.intensity = L.hemi;
    this.sun.color.setHex(L.sun);
    this.sun.intensity = L.sunI;
    const colors: [string, number][] = [["wall", L.wall], ["stone", L.stone], ["oak", L.wood], ["desk", L.desk], ["chair", L.chair], ["chairBase", L.chairBase], ["frame", L.frame], ["alu", L.alu]];
    for (const [k, c] of colors) (this.M[k] as THREE.MeshStandardMaterial).color.setHex(c);
    const night = look === "night";
    setMap(this.floors.main, night ? tileTexture(L.floor) : plankTexture(L.floor), W, H - 5);
    this.floors.main.roughness = night ? 0.5 : 0.55;
    this.floors.main.metalness = night ? 0.15 : 0;
    setMap(this.floors.tea, plankTexture(L.tea), 9, 5);
    setMap(this.floors.meet, carpetTexture(L.meet), 10, 5);
    this.lamps.forEach((l) => (l.intensity = L.lamps));
    for (const d of this.desks) this.setDeskOn(d, d.owner);
    this.drawNames();
  }

  /** The trader said something to the cat; it answers in meows (FLOOR-9). */
  catReply(msg: string): string {
    const reply = meow(msg);
    this.catSay(reply);
    return reply;
  }

  closeCatChat() {
    if (!this.cat.chatting) return;
    this.cat.chatting = false;
    this.cat.wait = 3;
    this.cb.onCatChat(false);
    this.updateHint();
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.renderer.domElement.removeEventListener("pointerdown", this.onTapDown);
    this.renderer.domElement.removeEventListener("pointerup", this.onTapUp);
    removeEventListener("keydown", this.onKeyDown);
    removeEventListener("keyup", this.onKeyUp);
    removeEventListener("blur", this.onBlur);
    this.resizeObserver.disconnect();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
        (x as THREE.MeshStandardMaterial).map?.dispose();
        x.dispose();
      });
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /** A speech bubble over a spot for a few seconds (the homepage demo). */
  say(x: number, z: number, text: string, social = false, ms = 2600) {
    const s = this.label(text, { size: 0.3, bg: social ? "rgba(241,237,252,0.97)" : "rgba(255,255,255,0.97)", fg: social ? "#4b32b0" : "#1d2433" });
    s.position.set(x, 2.15, z);
    this.scene.add(s);
    setTimeout(() => this.scene.remove(s), ms);
  }

  /** Same as pressing T next to the cat (used by automated checks). */
  callCat() {
    this.openCatChat();
  }

  /** Read-only state for automated checks. */
  debug() {
    return { x: this.tile.x, z: this.tile.z, px: +this.pos.x.toFixed(2), pz: +this.pos.y.toFixed(2), seated: this.seated?.id ?? null, taken: this.desks.filter((d) => d.owner).map((d) => d.id), room: this.room, walkers: [...this.remotes.values()].map((r) => r.name), bubbles: this.bubbles, wired: [...this.wiredIds], cat: { ...this.cat.tile, chatting: this.cat.chatting } };
  }

  // ------------------------------------------------------------ input

  private isTyping(e: KeyboardEvent) {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.keysEnabled || this.isTyping(e)) return;
    if (e.code === "KeyT" && this.catNear()) {
      e.preventDefault();
      this.openCatChat();
      return;
    }
    if (e.code === "KeyF" && this.boxNear() && this.cb.onSuggestionBox) {
      e.preventDefault();
      this.held.clear();
      this.cb.onSuggestionBox();
      return;
    }
    if (DIRS[e.code]) {
      e.preventDefault();
      this.held.add(e.code);
    }
    if (e.code === "Enter" && !this.working) {
      const d = this.deskAtChair(this.tile.x, this.tile.z);
      if (d && !d.owner) this.cb.onSitRequest(d.id);
    }
    if (e.code === "Escape" && this.working) this.cb.onStopRequest();
    this.updateHint();
  };

  private onKeyUp = (e: KeyboardEvent) => this.held.delete(e.code);
  private onBlur = () => this.held.clear();

  private onPointer = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    if (ray.intersectObject(this.cat.root, true).length) this.openCatChat();
    else if (this.box && this.cb.onSuggestionBox && ray.intersectObject(this.box, true).length) this.cb.onSuggestionBox();
  };

  // phone: a tap (not a swipe) on a desk, its chair, its screen, its tag or the person in it.
  private onTapDown = (e: PointerEvent) => {
    this.downAt = { x: e.clientX, y: e.clientY };
  };

  private onTapUp = (e: PointerEvent) => {
    const at = this.downAt;
    this.downAt = null;
    if (!at || Math.hypot(e.clientX - at.x, e.clientY - at.y) > 10) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    for (const hit of ray.intersectObjects(this.scene.children, true)) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        if (o === this.cat.root) return this.cb.onCatTap?.();
        const deskNo = this.hits.get(o);
        if (deskNo) return this.cb.onDeskTap?.(deskNo);
      }
    }
  };

  private boxNear() {
    return !this.seated && Math.abs(BOX.x - this.tile.x) + Math.abs(BOX.z - this.tile.z) <= 1;
  }

  // ------------------------------------------------------------ loop

  private frame = (now: number) => {
    if (this.disposed) return;
    // A phone draws at most 30 times a second to save battery.
    if (this.phone) {
      if (now - this.lastDraw < 32) return;
      this.lastDraw = now;
      this.glide();
    }
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05);
    const t = this.clock.elapsedTime;
    this.walk(raw);
    this.pose(this.me, t, dt);
    for (const d of this.desks) if (d.person && d.person !== this.me) this.pose(d.person, t, dt);
    for (const r of this.remotes.values()) this.updateRemote(r, t, raw, dt);
    this.updateCat(t, raw);
    this.updateWall(raw);
    this.meTag.position.set(this.me.root.position.x, 1.75, this.me.root.position.z);
    this.meRing.position.set(this.pos.x, 0.02, this.pos.y);
    (this.meRing.material as THREE.MeshBasicMaterial).opacity = this.voiceOn ? 0.25 + this.myLevel * 0.75 : 0;
    this.meRing.scale.setScalar(1 + this.myLevel * 0.4);
    const myDesk = this.myDeskNo ? this.desks[this.myDeskNo - 1] : this.desks.find((d) => !d.owner);
    this.marker.visible = !!myDesk && !myDesk.owner && !this.working; // FLOOR-7
    if (myDesk) {
      this.marker.position.set(myDesk.x, 1.95 + Math.sin(t * 3) * 0.1, myDesk.z);
      this.marker.rotation.y = t;
    }
    this.renderer.render(this.scene, this.camera);
  };

  // Pixels on the left covered by the floating panel: the room centers in the rest.
  setInset(px: number) {
    this.inset = px;
    this.resize();
  }

  private glide() {
    const { look, lookTo } = this;
    const dx = lookTo.x - look.x;
    const dz = lookTo.z - look.z;
    const ds = lookTo.span - look.span;
    const da = lookTo.az - look.az;
    const far = Math.abs(dx) + Math.abs(dz) + Math.abs(ds) + Math.abs(da) * 4;
    if (far < 0.01) return;
    const k = far < 0.05 ? 1 : 0.2;
    look.x += dx * k;
    look.z += dz * k;
    look.span += ds * k;
    look.az += da * k;
    this.resize();
  }

  private resize() {
    const w = this.container.clientWidth || innerWidth;
    const h = this.container.clientHeight || innerHeight;
    if (this.phone) {
      const c = new THREE.Vector3(this.look.x, 0, this.look.z);
      const r = Math.hypot(18, 18);
      this.camera.position.copy(c).add(new THREE.Vector3(Math.sin(this.look.az) * r, 17, Math.cos(this.look.az) * r));
      this.camera.lookAt(c);
      const half = this.look.span / 2;
      const view = (half * h) / w;
      Object.assign(this.camera, { left: -half, right: half, top: view, bottom: -view, near: -100, far: 200 });
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      return;
    }
    const free = Math.max(w - this.inset, w * 0.4);
    // Zoom out when the free area is narrower than the room needs (about 26 units across).
    const view = Math.max(9.6, (13 * h) / free);
    const perPx = (2 * view) / h;
    const shift = ((w - free) / 2) * perPx;
    const half = (view * w) / h;
    Object.assign(this.camera, { left: -half - shift, right: half - shift, top: view, bottom: -view, near: -100, far: 200 });
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ------------------------------------------------------------ movement (FLOOR-5)

  private canStep(x: number, z: number, nx: number, nz: number) {
    if (nx < 0 || nz < 0 || nx >= W || nz >= H) return false;
    if (this.blocked.has(key(nx, nz))) return false;
    if (this.desks.some((d) => d.owner && d.owner.userId !== this.myUserId && d.chairX === nx && d.chairZ === nz)) return false;
    if (((z === 4 && nz === 5) || (z === 5 && nz === 4)) && this.wallEdges.has(x)) return false;
    return true;
  }

  private bumped = -9;
  private canEnter(nx: number, nz: number) {
    const { tile } = this;
    if (nx === tile.x && nz === tile.z) return true;
    if (Math.abs(nx - tile.x) + Math.abs(nz - tile.z) !== 1) return false;
    if (!this.canStep(tile.x, tile.z, nx, nz)) return false;
    if (nx === this.cat.tile.x && nz === this.cat.tile.z) {
      if (this.clock.elapsedTime - this.bumped > 1.5) {
        this.catSay("Meow!");
        this.cat.wait = 0;
        this.bumped = this.clock.elapsedTime;
      }
      return false;
    }
    // Tea room = voice on (ROOM-3): the door asks first.
    if (roomAt(nx, nz) === "tea" && roomAt(tile.x, tile.z) !== "tea" && !this.voiceOn) {
      this.held.clear();
      this.cb.onTeaDoor();
      return false;
    }
    return true;
  }

  private walk(raw: number) {
    let dx = 0;
    let dz = 0;
    // WORK-8: seated means no walking; the only way up is Stop work.
    if (!this.seated && this.keysEnabled) for (const k of this.held) if (DIRS[k]) { dx += DIRS[k][0]; dz += DIRS[k][1]; }
    const len = Math.hypot(dx, dz);
    if (!len) {
      if (this.me.state === "walk") this.me.state = "idle";
      return;
    }
    const dist = SPEED * Math.min(raw, 0.25);
    const steps = Math.ceil(dist / 0.2); // a lag spike can't skip a wall
    dx = (dx / len) * (dist / steps);
    dz = (dz / len) * (dist / steps);
    this.me.root.rotation.y = Math.atan2(dx, dz);
    this.me.state = "walk";
    const axis = (isX: boolean, d: number) => {
      if (!d) return;
      const n = (isX ? this.pos.x : this.pos.y) + d;
      const lead = Math.round(n + Math.sign(d) * BODY_R);
      if (!this.canEnter(isX ? lead : this.tile.x, isX ? this.tile.z : lead)) return;
      if (isX) this.pos.x = n;
      else this.pos.y = n;
      const tx = Math.round(this.pos.x);
      const tz = Math.round(this.pos.y);
      if (tx !== this.tile.x || tz !== this.tile.z) {
        this.tile = { x: tx, z: tz };
        const room = roomAt(tx, tz);
        if (room !== this.room) {
          this.room = room;
          this.cb.onRoomChange(room);
        }
        this.updateHint();
      }
    };
    for (let i = 0; i < steps && this.keysEnabled; i++) {
      axis(true, dx);
      axis(false, dz);
    }
    this.me.root.position.set(this.pos.x, 0, this.pos.y);
    this.cb.onMove(this.pos.x, this.pos.y, this.me.root.rotation.y);
  }

  private updateRemote(r: Remote, t: number, raw: number, dt: number) {
    const p = r.person.root.position;
    const dx = r.target.x - p.x;
    const dz = r.target.y - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 4) p.set(r.target.x, 0, r.target.y); // teleport after a long gap
    else if (d > 0.02) {
      const step = Math.min(d, SPEED * 1.15 * raw);
      p.x += (dx / d) * step;
      p.z += (dz / d) * step;
      r.person.root.rotation.y = Math.atan2(dx, dz);
      r.person.state = "walk";
    } else {
      r.person.state = "idle";
      r.person.root.rotation.y = r.facing;
    }
    this.pose(r.person, t, dt);
    r.tag.position.set(p.x, 1.75, p.z);
    r.ring.position.set(p.x, 0.02, p.z);
    (r.ring.material as THREE.MeshBasicMaterial).opacity = r.room === "tea" && this.voiceOn ? 0.2 + r.level * 0.7 : 0;
    r.ring.scale.setScalar(1 + r.level * 0.3);
  }

  private deskAtChair(x: number, z: number) {
    return this.desks.find((d) => d.chairX === x && d.chairZ === z);
  }

  private updateHint() {
    let text: string | null = null;
    const d = this.deskAtChair(this.tile.x, this.tile.z);
    if (this.seated) text = `At work · desk ${pad(this.seated.id)} · Esc to stop work`;
    else if (this.working) text = "At work · no free desk · Esc to stop work";
    else if (d)
      text = d.owner
        ? d.owner.userId === this.myUserId
          ? null
          : `Desk ${pad(d.id)} is taken: ${d.owner.name}`
        : `Press Enter to start work · desk ${pad(d.id)}${d.id === this.myDeskNo ? " (your desk)" : ""}`;
    else if (!this.cat.chatting && this.catNear()) text = "Press T to talk to Tangerine";
    else if (this.cb.onSuggestionBox && this.boxNear()) text = "Press F to write a note for the suggestion box";
    if (text !== this.hint) {
      this.hint = text;
      this.cb.onHint(text);
    }
  }

  // ------------------------------------------------------------ building

  private add(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    this.scene.add(m);
    return m;
  }

  private rbox(w: number, h: number, d: number, r = 0.03) {
    return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
  }

  private label(text: string, { size = 0.5, bg = "rgba(255,255,255,0.94)", fg = "#1a1a1a" } = {}) {
    const c = document.createElement("canvas");
    const g = c.getContext("2d")!;
    const px = 48;
    const font = `600 ${px}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
    g.font = font;
    c.width = Math.ceil(g.measureText(text).width) + 44;
    c.height = px + 28;
    g.font = font;
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(0, 0, c.width, c.height, c.height / 2);
    g.fill();
    g.fillStyle = fg;
    g.textBaseline = "middle";
    g.fillText(text, 22, c.height / 2 + 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    s.scale.set((size * c.width) / c.height, size, 1);
    s.renderOrder = 10;
    return s;
  }

  // Text printed on a flat surface (a wall, a screen, the board) rather than a
  // label that turns to the camera. A `wrap` line breaks at spaces; others shrink to fit.
  private plate(lines: { text: string; px: number; weight?: number; fg: string; wrap?: boolean }[], w: number, h: number, bg: string) {
    const PPU = 256;
    const c = document.createElement("canvas");
    c.width = Math.round(w * PPU);
    c.height = Math.round(h * PPU);
    const g = c.getContext("2d")!;
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    const maxW = c.width * 0.92;
    const rows: { text: string; px: number; font: string; fg: string }[] = [];
    for (const l of lines) {
      const font = `${l.weight ?? 800} ${l.px}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
      g.font = font;
      let row = "";
      for (const word of l.text.split(" ")) {
        const next = row ? `${row} ${word}` : word;
        if (l.wrap && row && g.measureText(next).width > maxW) {
          rows.push({ text: row, px: l.px, font, fg: l.fg });
          row = word;
        } else row = next;
      }
      rows.push({ text: row, px: l.px, font, fg: l.fg });
    }
    let y = (c.height - rows.reduce((a, r) => a + r.px * 1.25, 0)) / 2;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const r of rows) {
      g.font = r.font;
      g.fillStyle = r.fg;
      g.fillText(r.text, c.width / 2, y + (r.px * 1.25) / 2, maxW);
      y += r.px * 1.25;
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  }

  private ring(color: number) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.34, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    r.rotation.x = -Math.PI / 2;
    this.scene.add(r);
    return r;
  }

  private buildRoom(center: THREE.Vector3) {
    const { M } = this;
    const floor = (x0: number, z0: number, x1: number, z1: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 1, z1 - z0 + 1), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      m.receiveShadow = true;
      this.scene.add(m);
    };
    this.floors = {
      main: new THREE.MeshStandardMaterial({ roughness: 0.55 }),
      tea: new THREE.MeshStandardMaterial({ roughness: 0.55 }),
      meet: new THREE.MeshStandardMaterial({ roughness: 1 }),
    };
    floor(0, 0, 8, 4, this.floors.tea);
    floor(10, 0, 19, 4, this.floors.meet);
    floor(0, 5, 19, 13, this.floors.main);
    floor(9, 0, 9, 4, M.stone);
    this.add(new THREE.BoxGeometry(W, 0.02, H), M.stone, center.x, -0.012, center.z, { cast: false });

    const WALL_H = 2.4;
    this.add(new THREE.BoxGeometry(W + 0.2, WALL_H, 0.2), M.wall, center.x, WALL_H / 2, -0.6);
    this.add(new THREE.BoxGeometry(W, 0.03, 0.03), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 1.4 }), center.x, 2.2, -0.48, { cast: false });
    const glassRun = (alongX: boolean, fixed: number, from: number, to: number, height: number) => {
      const len = to - from;
      const mid = (from + to) / 2;
      const at = (a: number, y: number): [number, number, number] => (alongX ? [a, y, fixed] : [fixed, y, a]);
      const box = (lx: number, ly: number, lz: number) => (alongX ? new THREE.BoxGeometry(lx, ly, lz) : new THREE.BoxGeometry(lz, ly, lx));
      this.add(box(len, height, 0.03), M.glass, ...at(mid, height / 2), { cast: false });
      [from, to].forEach((a) => this.add(box(0.06, height, 0.07), M.frame, ...at(a, height / 2)));
      this.add(box(len, 0.05, 0.07), M.frame, ...at(mid, height), { cast: false });
      this.add(box(len, 0.06, 0.07), M.frame, ...at(mid, 0.03), { cast: false });
    };
    glassRun(false, -0.6, -0.5, 4.17, WALL_H);
    this.buildMarketWall();

    const PART_H = 1.9;
    const PZ = 4.55;
    // Doors are 2 tiles wide: tiles 4-5 (tea room) and 15-16 (meeting room).
    glassRun(true, PZ, -0.5, 3.5, PART_H);
    glassRun(true, PZ, 5.5, 9, PART_H);
    glassRun(true, PZ, 9, 14.5, PART_H);
    glassRun(true, PZ, 16.5, 19.5, PART_H);
    glassRun(false, 9, -0.5, PZ, PART_H);
    for (let x = 0; x < W; x++) if (![4, 5, 15, 16].includes(x)) this.wallEdges.add(x);
    for (let z = 0; z <= 4; z++) this.blocked.add(key(9, z));

    // Doors (FLOOR-4): a 2-tile open portal, taller than the glass, with a mat.
    // The room names are on the back wall, so the doors carry no sign.
    const door = (x0: number) => {
      const x = x0 + 0.5;
      const top = PART_H + 0.35;
      [x - 1, x + 1].forEach((px) => this.add(new THREE.BoxGeometry(0.12, top, 0.16), M.frame, px, top / 2, PZ));
      this.add(new THREE.BoxGeometry(2.12, 0.14, 0.16), M.frame, x, top - 0.07, PZ);
      this.add(this.rbox(1.9, 0.012, 0.7, 0.01), new THREE.MeshStandardMaterial({ color: S.mat, roughness: 1 }), x, 0.006, PZ + 0.5, { cast: false });
    };
    door(4);
    door(15);

    const tree = (x: number, z: number, s = 1) => {
      this.add(new THREE.CylinderGeometry(0.32 * s, 0.28 * s, 0.42 * s, 24), M.white, x, 0.21 * s, z);
      this.add(new THREE.CylinderGeometry(0.04 * s, 0.06 * s, 1.1 * s, 8), M.trunk, x, 0.9 * s, z);
      [[0, 1.65, 0, 0.5], [0.22, 1.45, 0.1, 0.36], [-0.2, 1.5, -0.12, 0.38], [0.05, 1.9, -0.05, 0.34]].forEach(([dx, y, dz, r]) =>
        this.add(new THREE.IcosahedronGeometry(r * s, 1), M.leaf, x + dx * s, y * s, z + dz * s),
      );
      this.blocked.add(key(x, z));
    };
    // The market wall needs the left side clear: one small tree at its end, server racks on the right.
    tree(0, 13, 0.75); tree(19, 5, 0.9); tree(8, 0, 0.85);
    this.serverRack(19, 12);

    // Tea room
    this.add(this.rbox(3, 0.95, 0.8, 0.05), M.oak, 1, 0.475, 0);
    this.add(this.rbox(3.04, 0.05, 0.84, 0.02), M.white, 1, 0.97, 0);
    for (let x = 0; x <= 2; x++) this.blocked.add(key(x, 0));
    this.add(this.rbox(0.42, 0.42, 0.36, 0.04), M.alu, 0.4, 1.2, -0.05);
    this.add(this.rbox(0.3, 0.3, 0.3, 0.04), M.black, 1.3, 1.15, -0.05);
    [[4, 2], [6, 3]].forEach(([x, z]) => {
      this.add(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 32), M.white, x, 0.72, z);
      this.add(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 12), M.alu, x, 0.36, z);
      this.add(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 24), M.alu, x, 0.01, z);
      this.blocked.add(key(x, z));
    });
    [[3.4, 2.3], [4.6, 1.7], [6.6, 3.3]].forEach(([x, z]) => {
      this.add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20), M.oak, x, 0.62, z);
      this.add(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), M.alu, x, 0.3, z);
    });
    // Tea room lamps: lit at night (setLook).
    for (const [lx, lz] of [[4, 2], [6, 3], [1, 1]]) this.lamp(lx, 2.1, lz, 0xffcf94, 4.5);

    // Meeting room
    this.add(this.rbox(6, 0.06, 1.3, 0.03), M.oak, 14.5, 0.74, 2);
    this.add(this.rbox(0.1, 0.7, 1.0, 0.02), M.alu, 11.8, 0.37, 2);
    this.add(this.rbox(0.1, 0.7, 1.0, 0.02), M.alu, 17.2, 0.37, 2);
    for (let x = 12; x <= 17; x++) this.blocked.add(key(x, 2));
    for (let x = 12; x <= 17; x++) {
      this.chairMesh(x, 1.05, Math.PI);
      this.chairMesh(x, 2.95, 0);
    }
    this.add(this.rbox(3.2, 1.3, 0.06, 0.03), new THREE.MeshStandardMaterial({ color: 0x0b0b0b, emissive: 0x1d3557, emissiveIntensity: 0.6, roughness: 0.2 }), 14.5, 1.35, -0.46);
    for (const lx of [13, 16]) this.lamp(lx, 2.2, 2, 0xffe0b0, 4.5);

    // Streak board: setBoard() prints the top three on its screen.
    this.add(this.rbox(2.3, 1.55, 0.08, 0.04), M.black, BOARD.x, 1.25, BOARD.z).rotation.y = Math.PI / 4;
    this.add(new THREE.BoxGeometry(0.08, 0.5, 0.08), M.alu, BOARD.x, 0.25, BOARD.z);
    this.add(new THREE.CylinderGeometry(0.35, 0.35, 0.03, 24), M.alu, BOARD.x, 0.015, BOARD.z);
    for (const [bx, bz] of [[9, 8], [10, 8], [9, 9], [10, 9]]) this.blocked.add(key(bx, bz));

    // Suggestion box: a red post box on a stand. Feedback goes to the Trading Desk team.
    const red = new THREE.MeshStandardMaterial({ color: 0xd64541, roughness: 0.45 });
    const box = new THREE.Group();
    box.position.set(BOX.x, 0, BOX.z);
    const parts: [THREE.BufferGeometry, THREE.Material, number][] = [
      [new THREE.CylinderGeometry(0.06, 0.06, 0.7, 10), M.frame, 0.35],
      [new THREE.CylinderGeometry(0.22, 0.22, 0.03, 20), M.frame, 0.015],
      [this.rbox(0.56, 0.5, 0.42, 0.06), red, 0.95],
      [new THREE.BoxGeometry(0.32, 0.035, 0.44), M.black, 1.08],
    ];
    for (const [geo, mat, y] of parts) {
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      m.castShadow = true;
      box.add(m);
    }
    this.scene.add(box);
    this.box = box;
    const boxLbl = this.label("📮 Suggestion box", { size: 0.28, bg: "rgba(31,26,22,0.92)", fg: "#ffffff" });
    boxLbl.position.set(BOX.x, 1.65, BOX.z);
    this.scene.add(boxLbl);
    this.blocked.add(key(BOX.x, BOX.z));
  }

  // The room names on the back wall, in the look's ink.
  private drawNames() {
    const L = LOOKS[this.shade];
    this.names.forEach((n) => this.scene.remove(n));
    const tea = this.plate([{ text: "☕ TEA ROOM", px: 130, fg: L.teaInk }], 3.6, 0.7, "rgba(0,0,0,0)");
    tea.position.set(5.6, 1.75, -0.49);
    const meet = this.plate([{ text: "📋 MEETING", px: 120, fg: L.meetInk }, { text: "ROOM", px: 120, fg: L.meetInk }], 2.6, 1.3, "rgba(0,0,0,0)");
    meet.position.set(11.25, 1.4, -0.49);
    this.names = [tea, meet];
    this.scene.add(tea, meet);
  }

  private lamp(x: number, y: number, z: number, color: number, dist: number) {
    const l = new THREE.PointLight(color, 0, dist, 1.6);
    l.position.set(x, y, z);
    this.scene.add(l);
    this.lamps.push(l);
  }

  private serverRack(x: number, z: number) {
    const body = new THREE.MeshStandardMaterial({ color: 0x1c2029, metalness: 0.5, roughness: 0.5 });
    this.add(this.rbox(0.75, 2.1, 0.8, 0.02), body, x, 1.05, z);
    for (let k = 0; k < 9; k++) {
      const led = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: k % 3 ? 0x2fe08d : 0x4f8dff, emissiveIntensity: 2 });
      this.add(new THREE.BoxGeometry(0.5, 0.025, 0.02), led, x, 0.3 + k * 0.2, z + 0.41, { cast: false });
      this.add(new THREE.BoxGeometry(0.02, 0.025, 0.55), led, x + 0.385, 0.3 + k * 0.2, z, { cast: false });
    }
    this.blocked.add(key(x, z));
  }

  // The left wall of the trading floor: eight chart screens, a ticker with the
  // market sessions and three session clocks. No market data: the charts are made-up
  // decoration without prices, and the ticker only says which markets are open.
  private buildMarketWall() {
    const { M } = this;
    const X = -0.6;
    const WALL_HT = 3.2;
    this.add(new THREE.BoxGeometry(0.2, WALL_HT, 9.33), M.wall, X, WALL_HT / 2, 8.835);
    const face = X + 0.1;
    const onWall = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, z: number, out = 0.01) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(face + out, y, z);
      m.rotation.y = Math.PI / 2;
      this.scene.add(m);
      return m;
    };
    const bezel = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.4 });
    for (let col = 0; col < 4; col++)
      for (let row = 0; row < 2; row++) {
        const z = 5.6 + col * 2.1;
        const y = 1.3 + row * 0.75;
        onWall(new THREE.PlaneGeometry(2.04, 0.74), bezel, y, z, 0.005);
        const chart = this.charts[(col + row * 4) % CHARTS];
        onWall(new THREE.PlaneGeometry(1.96, 0.66), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: chart.tex, emissiveIntensity: 0.95, roughness: 0.3 }), y, z, 0.012);
      }
    const ticker = canvasTex(2048, 64);
    onWall(new THREE.PlaneGeometry(8.3, 0.26), new THREE.MeshBasicMaterial({ map: ticker.tex }), 0.72, 8.75, 0.01);
    const clocks = SESSIONS.map((s, i) => {
      const z = 6.65 + i * 2.1;
      const cv = canvasTex(256, 300);
      onWall(new THREE.PlaneGeometry(0.62, 0.72), new THREE.MeshBasicMaterial({ map: cv.tex, transparent: true }), 2.72, z, 0.01);
      const lamp = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x5a2a2f, emissiveIntensity: 0.8 });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), lamp);
      dot.position.set(face + 0.06, 2.85, z + 0.45);
      this.scene.add(dot);
      return { cv, lamp, s };
    });
    this.wall = { ticker, clocks, tickerX: 0, clockAt: -1 };
    this.updateWall(0);
  }

  private updateWall(raw: number) {
    const w = this.wall;
    if (!w) return;
    // One chart takes a new candle about every second.
    this.chartT += raw;
    if (this.chartT > 0.9 && !this.still) {
      this.chartT = 0;
      this.charts[Math.floor(Math.random() * CHARTS)].tick();
    }
    const now = Date.now();
    const sec = Math.floor(now / 1000);
    const open = w.clocks.map(({ s }) => sessionOpen(s, new Date(now)));
    if (sec !== w.clockAt) {
      w.clockAt = sec;
      w.clocks.forEach(({ cv, lamp, s }, i) => {
        drawClock(cv, s.name, zoneTime(s.tz, new Date(now)));
        lamp.emissive.setHex(open[i] ? 0x2fe08d : 0x5a2a2f);
        lamp.emissiveIntensity = open[i] ? 2.2 : 0.8;
      });
    }
    if (this.still && raw) return;
    // The ticker scrolls: which markets are open, and the house rules.
    w.tickerX = (w.tickerX + raw * 120) % 1600;
    const g = w.ticker.g;
    g.fillStyle = "#05070b";
    g.fillRect(0, 0, 2048, 64);
    g.font = "700 38px ui-monospace, Menlo, monospace";
    g.textBaseline = "middle";
    const items: [string, string][] = [
      ...w.clocks.map(({ s }, i): [string, string] => [`${s.name} ${open[i] ? "OPEN ▲" : "CLOSED"}`, open[i] ? "#47f0a0" : "#8a97ab"]),
      ["TRADE YOUR PLAN", "#ffb547"],
      ["STOP WHEN YOUR RULES SAY STOP", "#ffb547"],
    ];
    let x = -w.tickerX;
    while (x < 2048)
      for (const [text, color] of items) {
        g.fillStyle = color;
        g.fillText(text, x, 34);
        x += g.measureText(text).width + 90;
      }
    w.ticker.tex.needsUpdate = true;
  }

  private chairMesh(x: number, z: number, rotY: number) {
    const { M } = this;
    const g = new THREE.Group();
    const seat = new THREE.Mesh(this.rbox(0.48, 0.08, 0.46, 0.035), M.chair);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(this.rbox(0.48, 0.46, 0.06, 0.035), M.chair);
    back.position.set(0, 0.7, 0.21);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), M.chairBase);
    post.position.y = 0.22;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 5), M.chairBase);
    base.position.y = 0.02;
    [seat, back, post, base].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.scene.add(g);
    loadModel("/deskhq/furniture/chairDesk.glb").then((gltf) => {
      if (this.disposed) return;
      const chair = gltf.scene.clone(true);
      chair.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        // Style A: black seat, dark metal base.
        m.material = (m.material as THREE.Material).name === "carpet" ? M.chair : M.chairBase;
        m.castShadow = m.receiveShadow = true;
      });
      chair.scale.setScalar(CHAIR_SCALE);
      // The model's origin is at a corner and its back faces -z: centre it and turn the back away from the table.
      chair.rotation.y = Math.PI;
      chair.position.set(0.072 * CHAIR_SCALE, 0, -0.06 * CHAIR_SCALE);
      g.clear();
      g.add(chair);
    }).catch(() => {});
    return g;
  }

  private buildDesks() {
    const { M } = this;
    DESK_TABLES.forEach(({ x0, z, first }) => {
      const cx = x0 + 2;
      this.add(this.rbox(5.4, 0.06, 0.95, 0.03), M.desk, cx, 0.75, z);
      [-2.55, 2.55].forEach((dx) => this.add(this.rbox(0.08, 0.72, 0.85, 0.02), M.alu, cx + dx, 0.36, z));
      for (let i = 0; i < 5; i++) {
        const x = x0 + i;
        const id = first + i;
        this.add(new THREE.BoxGeometry(0.05, 0.28, 0.05), M.alu, x, 0.92, z - 0.22);
        this.add(new THREE.BoxGeometry(0.22, 0.012, 0.16), M.alu, x, 0.785, z - 0.22);
        // Two screens, turned in a little; charts show while someone is at the desk.
        const screens = [-1, 1].map((sd) => {
          const s = this.add(this.rbox(0.44, 0.28, 0.025, 0.01), new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.25, emissive: 0x000000 }), x + sd * 0.225, 1.1, z - 0.19) as Desk["screens"][number];
          s.rotation.y = -sd * 0.2;
          this.hits.set(s, id);
          return s;
        });
        this.add(this.rbox(0.36, 0.012, 0.12, 0.006), M.white, x, 0.79, z + 0.12);
        this.hits.set(this.chairMesh(x, z + 1.0, 0), id);
        const light = new THREE.PointLight(0xffe2b0, 0, 2.6, 1.6);
        light.position.set(x, 1.6, z + 0.35);
        this.scene.add(light);
        const num = this.label(pad(id), { size: 0.34, ...TAG });
        num.position.set(x, 0.84, z + 0.4);
        this.scene.add(num);
        this.blocked.add(key(x, z));
        this.desks.push({ id, x, z, chairX: x, chairZ: z + 1, screens, light, owner: null, tag: null, person: null });
      }
    });
    this.desks.sort((a, b) => a.id - b.id);
  }

  private setDeskOn(d: Desk, o: DeskOccupant | null) {
    const L = LOOKS[this.shade];
    d.light.color.setHex(L.deskLight);
    d.light.intensity = o ? L.deskLightI : 0;
    d.screens.forEach((s, i) => {
      const map = o ? this.charts[(d.id * 2 + i) % CHARTS].tex : null;
      if (s.material.emissiveMap !== map) {
        s.material.emissiveMap = map;
        s.material.needsUpdate = true;
      }
      s.material.emissive.setHex(o ? 0xffffff : 0x000000);
      s.material.emissiveIntensity = o ? 0.95 : 0;
    });
    if (d.tag) {
      this.scene.remove(d.tag);
      this.hits.delete(d.tag);
      d.tag = null;
    }
    if (o) {
      // A phone's desks sit closer on screen: "Alex 3/3" instead of "Alex · 3/3 planned".
      d.tag = this.label(this.phone ? `${o.name} ${o.label.replace(" planned", "")}` : `${o.name} · ${o.label}`, { size: this.phone ? 0.28 : 0.32, ...TAG });
      this.hits.set(d.tag, d.id);
      d.tag.position.set(d.x, 2.15, d.z + 1.05);
      this.scene.add(d.tag);
    }
  }

  // ------------------------------------------------------------ people (FLOOR-8)

  private lookFor(userId: string, color: string) {
    const h = hash(userId);
    return { shirt: parseInt(color.slice(1), 16) || 0x2563eb, pants: PANTS[h % PANTS.length], skin: SKIN[(h >>> 3) % SKIN.length], hair: HAIR[(h >>> 6) % HAIR.length] };
  }

  private person({ shirt, pants, skin, hair }: { shirt: number; pants: number; skin: number; hair: number }, avatar: string, isMe = false): Person {
    const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
    const part = (geo: THREE.BufferGeometry, c: number, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat(c));
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const root = new THREE.Group();
    const hips = new THREE.Group();
    hips.position.y = 0.52;
    root.add(hips);
    const torso = part(this.rbox(0.34, 0.44, 0.2, 0.08), shirt, hips, 0, 0.25, 0);
    const neck = new THREE.Group();
    neck.position.set(0, 0.5, 0);
    hips.add(neck);
    part(new THREE.SphereGeometry(0.15, 24, 18), skin, neck, 0, 0.12, 0);
    const hairM = part(new THREE.SphereGeometry(0.158, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, neck, 0, 0.13, -0.01);
    hairM.rotation.x = -0.25;
    [-0.055, 0.055].forEach((x) => part(new THREE.SphereGeometry(0.018, 10, 8), 0x1a1a1a, neck, x, 0.13, 0.138));
    const limb = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 12);
    const arms = [-1, 1].map((s) => {
      const sh = new THREE.Group();
      sh.position.set(s * 0.215, 0.42, 0);
      hips.add(sh);
      part(limb(0.052, 0.26), shirt, sh, 0, -0.16, 0);
      part(limb(0.045, 0.1), skin, sh, 0, -0.36, 0);
      return sh;
    });
    const legs = [-1, 1].map((s) => {
      const hip = new THREE.Group();
      hip.position.set(s * 0.085, 0, 0);
      hips.add(hip);
      part(limb(0.065, 0.33), pants, hip, 0, -0.24, 0);
      part(this.rbox(0.11, 0.07, 0.2, 0.03), isMe ? 0xffffff : 0x2b2b2b, hip, 0, -0.48, 0.04);
      return hip;
    });
    this.scene.add(root);
    const phones = this.headset(0.17);
    phones.position.set(0, 0.12, 0);
    neck.add(phones);
    const person: Person = { model: null, root, hips, torso, neck, arms, legs, phase: Math.random() * 10, state: "idle", walkT: 0, phones: [phones], wired: false };
    loadModel(`/deskhq/characters/${avatar}.glb`).then((gltf) => {
      if (this.disposed || !root.parent) return;
      const body = cloneSkinned(gltf.scene);
      body.scale.setScalar(CHAR_SCALE);
      body.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });
      const mixer = new THREE.AnimationMixer(body);
      const actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
      hips.visible = false;
      root.add(body);
      // Kenney heads: the "head" bone sits at the head's base; the head is ~0.45 wide.
      const head = body.getObjectByName("head");
      if (head) {
        const hp = this.headset(0.25);
        hp.position.set(0, 0.216, -0.05);
        hp.visible = person.wired;
        head.add(hp);
        person.phones.push(hp);
      }
      person.model = { mixer, actions, playing: null, body };
    }).catch(() => {});
    return person;
  }

  private applyWired() {
    const on = (p: Person | null | undefined, wired: boolean) => {
      if (!p) return;
      p.wired = wired;
      p.phones.forEach((g) => (g.visible = wired));
    };
    on(this.me, this.wiredIds.has(this.myUserId));
    for (const d of this.desks) if (d.owner && d.person !== this.me) on(d.person, this.wiredIds.has(d.owner.userId));
    for (const [id, r] of this.remotes) on(r.person, this.wiredIds.has(id));
  }

  /** Over-ear headphones around a head of radius r, centered on the head. */
  private headset(r: number) {
    const g = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 8, 24, Math.PI), this.M.phones);
    g.add(band);
    [-1, 1].forEach((s) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.38, r * 0.38, r * 0.3, 18), this.M.phoneCup);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * r, 0, 0);
      g.add(cup);
    });
    g.visible = false;
    return g;
  }

  private removePerson(p: Person) {
    this.scene.remove(p.root);
  }

  private seat(p: Person, d: Desk) {
    p.state = "sit";
    p.root.position.set(d.chairX, 0, d.chairZ + 0.02);
    p.root.rotation.y = Math.PI;
  }

  private pose(p: Person, t: number, dt: number) {
    if (p.model) {
      const m = p.model;
      const want = p.state === "walk" ? "walk" : p.state === "sit" ? "sit" : "idle";
      if (m.playing !== want) {
        const next = m.actions.get(want);
        const prev = m.playing ? m.actions.get(m.playing) : undefined;
        if (next) {
          next.reset().fadeIn(0.2).play();
          prev?.fadeOut(0.2);
        }
        m.playing = want;
      }
      // Seated: lift onto the seat and pull in toward the desk.
      m.body.position.set(0, p.state === "sit" ? SIT_Y : 0, p.state === "sit" ? SIT_Z : 0);
      m.mixer.update(dt);
      return;
    }
    const ph = p.phase;
    if (p.state === "walk") {
      p.walkT += dt * 11;
      const s = Math.sin(p.walkT);
      p.legs[0].rotation.x = s * 0.65;
      p.legs[1].rotation.x = -s * 0.65;
      p.arms[0].rotation.x = -s * 0.55;
      p.arms[1].rotation.x = s * 0.55;
      p.arms[0].rotation.z = p.arms[1].rotation.z = 0;
      p.hips.position.y = 0.52 + Math.abs(Math.cos(p.walkT)) * 0.035;
      p.hips.rotation.y = s * 0.08;
      p.neck.rotation.set(0, 0, 0);
      p.torso.scale.y = 1;
    } else if (p.state === "sit") {
      p.hips.position.y = 0.5;
      p.hips.rotation.y = 0;
      p.legs.forEach((l) => (l.rotation.x = -Math.PI / 2 + 0.12));
      p.arms[0].rotation.x = -1.05 + Math.sin(t * 14 + ph) * 0.07;
      p.arms[1].rotation.x = -1.05 + Math.sin(t * 13 + ph + 1.7) * 0.07;
      p.arms[0].rotation.z = 0.12;
      p.arms[1].rotation.z = -0.12;
      p.neck.rotation.x = 0.12 + Math.sin(t * 0.7 + ph) * 0.04;
      p.neck.rotation.y = Math.sin(t * 0.31 + ph) * 0.18;
      p.torso.scale.y = 1 + Math.sin(t * 1.8 + ph) * 0.012;
    } else {
      p.hips.position.y = 0.52;
      p.hips.rotation.y = 0;
      p.legs.forEach((l) => (l.rotation.x *= 0.8));
      p.arms[0].rotation.x = Math.sin(t * 1.1 + ph) * 0.04;
      p.arms[1].rotation.x = -Math.sin(t * 1.1 + ph) * 0.04;
      p.arms[0].rotation.z = 0.06;
      p.arms[1].rotation.z = -0.06;
      p.neck.rotation.x = 0;
      p.neck.rotation.y = Math.sin(t * 0.45 + ph) * 0.45 * (Math.sin(t * 0.13 + ph) > 0.3 ? 1 : 0.15);
      p.torso.scale.y = 1 + Math.sin(t * 2 + ph) * 0.015;
    }
  }

  // ------------------------------------------------------------ the office cat (FLOOR-9)

  private makeCat() {
    const mat = (c: number, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const fur = mat(0xe08a3c), cream = mat(0xfaf1e4), dark = mat(0x1a1a1a, 0.3), pink = mat(0xf0a49c, 0.6), stripe = mat(0xc06c25);
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.scale.setScalar(1.6);
    root.add(body);
    this.scene.add(root);
    const m = (geo: THREE.BufferGeometry, mt: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const o = new THREE.Mesh(geo, mt);
      o.position.set(x, y, z);
      o.castShadow = true;
      parent.add(o);
      return o;
    };
    const torso = m(new THREE.CapsuleGeometry(0.085, 0.2, 6, 12), fur, body, 0, 0.17, 0);
    torso.rotation.x = Math.PI / 2;
    [-0.06, 0, 0.06].forEach((z) => {
      const st = m(new THREE.TorusGeometry(0.083, 0.008, 6, 16, Math.PI), stripe, body, 0, 0.17, z);
      st.rotation.y = Math.PI / 2;
    });
    m(new THREE.SphereGeometry(0.065, 12, 10), cream, body, 0, 0.14, 0.11);
    const head = new THREE.Group();
    head.position.set(0, 0.27, 0.16);
    body.add(head);
    m(new THREE.SphereGeometry(0.085, 18, 14), fur, head, 0, 0, 0);
    m(new THREE.SphereGeometry(0.045, 12, 10), cream, head, 0, -0.03, 0.055);
    m(new THREE.SphereGeometry(0.011, 8, 6), pink, head, 0, -0.008, 0.098);
    [-1, 1].forEach((sd) => {
      const ear = m(new THREE.ConeGeometry(0.032, 0.07, 4), fur, head, sd * 0.05, 0.08, -0.01);
      ear.rotation.z = -sd * 0.3;
      m(new THREE.SphereGeometry(0.013, 8, 6), dark, head, sd * 0.033, 0.018, 0.074);
    });
    const legs = [[-0.045, 0.1], [0.045, 0.1], [-0.045, -0.1], [0.045, -0.1]].map(([x, z]) => {
      const g = new THREE.Group();
      g.position.set(x, 0.12, z);
      body.add(g);
      m(new THREE.CylinderGeometry(0.017, 0.015, 0.12, 6), fur, g, 0, -0.06, 0);
      m(new THREE.SphereGeometry(0.019, 8, 6), cream, g, 0, -0.115, 0.006);
      return g;
    });
    const tail: THREE.Group[] = [];
    let parent: THREE.Object3D = body;
    let p: [number, number, number] = [0, 0.19, -0.16];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      g.position.set(...p);
      parent.add(g);
      m(new THREE.CapsuleGeometry(0.017, 0.05, 4, 8), i === 3 ? stripe : fur, g, 0, 0.035, 0);
      tail.push(g);
      parent = g;
      p = [0, 0.07, 0];
    }
    const tag = this.label("🐱 Tangerine", { size: 0.26, ...TAG });
    this.scene.add(tag);
    const start = { x: 6, z: 1 };
    root.position.set(start.x, 0, start.z);
    return {
      root, body, head, legs, tail, tag, tile: start,
      move: null as null | { from: THREE.Vector3; to: THREE.Vector3; t: number },
      path: [] as { x: number; z: number }[], wait: 2, state: "sit" as "sit" | "idle" | "walk",
      chatting: false, bubble: null as THREE.Sprite | null, bubbleUntil: 0, meowT: -9,
    };
  }

  private catNear() {
    return Math.abs(this.cat.tile.x - this.tile.x) + Math.abs(this.cat.tile.z - this.tile.z) <= 2;
  }

  private catStep(x: number, z: number, nx: number, nz: number) {
    // The cat never walks through the tea room door uninvited, people or chairs in use.
    return this.canStep(x, z, nx, nz) && !(nx === this.tile.x && nz === this.tile.z) && !this.desks.some((d) => d.owner && d.chairX === nx && d.chairZ === nz);
  }

  private catPath(a: { x: number; z: number }, b: { x: number; z: number }) {
    const prev = new Map<string, { x: number; z: number } | null>([[key(a.x, a.z), null]]);
    const q = [a];
    while (q.length) {
      const c = q.shift()!;
      if (c.x === b.x && c.z === b.z) {
        const out: { x: number; z: number }[] = [];
        for (let n: { x: number; z: number } | null | undefined = c; n; n = prev.get(key(n.x, n.z))) out.unshift(n);
        return out;
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = { x: c.x + dx, z: c.z + dz };
        const k = key(n.x, n.z);
        if (prev.has(k) || !this.catStep(c.x, c.z, n.x, n.z)) continue;
        prev.set(k, c);
        q.push(n);
      }
    }
    return null;
  }

  private catWander() {
    for (let i = 0; i < 40; i++) {
      const nearMe = Math.random() < 0.25; // now and then it comes to see you
      const x = nearMe ? this.tile.x + Math.round(Math.random() * 4 - 2) : Math.floor(Math.random() * W);
      const z = nearMe ? this.tile.z + Math.round(Math.random() * 4 - 2) : Math.floor(Math.random() * H);
      if (x < 0 || z < 0 || x >= W || z >= H || this.blocked.has(key(x, z))) continue;
      const p = this.catPath(this.cat.tile, { x, z });
      if (p && p.length > 1 && p.length < 22) {
        p.shift();
        return p;
      }
    }
    return [];
  }

  private catSay(text: string) {
    const c = this.cat;
    if (c.bubble) this.scene.remove(c.bubble);
    c.bubble = this.label(text, { size: 0.32, bg: "rgba(255,255,255,0.97)", fg: "#6b4a1f" });
    this.scene.add(c.bubble);
    c.bubbleUntil = this.clock.elapsedTime + 2.8;
    c.meowT = this.clock.elapsedTime;
  }

  private openCatChat() {
    const c = this.cat;
    if (!c.chatting) this.cb.onCatChat(true);
    c.chatting = true;
    this.updateHint();
    // Walk over to a free tile next to the trader, then sit facing them.
    const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dz]) => ({ x: this.tile.x + dx, z: this.tile.z + dz }))
      .filter((p) => p.x >= 0 && p.z >= 0 && p.x < W && p.z < H && !this.blocked.has(key(p.x, p.z)));
    if (!spots.some((p) => p.x === c.tile.x && p.z === c.tile.z)) {
      for (const p of spots) {
        const path = this.catPath(c.tile, p);
        if (path) {
          path.shift();
          c.path = path;
          break;
        }
      }
    } else c.path = [];
  }

  private updateCat(t: number, raw: number) {
    const c = this.cat;
    if (c.move) {
      c.move.t = Math.min(1, c.move.t + raw / 0.3);
      c.root.position.lerpVectors(c.move.from, c.move.to, c.move.t);
      if (c.move.t === 1) c.move = null;
    }
    if (!c.move) {
      if (c.path.length) {
        const n = c.path[0];
        if (!this.catStep(c.tile.x, c.tile.z, n.x, n.z)) c.path = [];
        else {
          c.path.shift();
          c.root.rotation.y = Math.atan2(n.x - c.tile.x, n.z - c.tile.z);
          c.move = { from: new THREE.Vector3(c.tile.x, 0, c.tile.z), to: new THREE.Vector3(n.x, 0, n.z), t: 0 };
          c.tile = n;
          c.state = "walk";
        }
      } else if (c.chatting) {
        c.state = "sit";
        c.root.rotation.y = Math.atan2(this.me.root.position.x - c.root.position.x, this.me.root.position.z - c.root.position.z);
        if (!this.catNear()) this.closeCatChat();
      } else {
        if (c.state === "walk") {
          c.state = Math.random() < 0.6 ? "sit" : "idle";
          c.wait = 2 + Math.random() * 6;
          if (Math.random() < 0.3) this.catSay("Meow~");
        }
        c.wait -= raw;
        if (c.wait <= 0) {
          c.path = this.catWander();
          c.wait = 1.5;
        }
      }
    }
    const walking = c.state === "walk";
    const sitting = c.state === "sit";
    const w = t * 16;
    c.legs.forEach((l, i) => (l.rotation.x = walking ? Math.sin(w + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6 : 0));
    c.body.rotation.x = sitting ? -0.5 : 0;
    c.body.position.set(0, walking ? Math.abs(Math.sin(w)) * 0.012 : sitting ? -0.035 : 0, sitting ? -0.06 : 0);
    if (sitting) {
      c.legs[2].rotation.x = c.legs[3].rotation.x = 1.1;
      c.legs[0].rotation.x = c.legs[1].rotation.x = 0.5;
    }
    const speaking = t - c.meowT < 0.4;
    c.head.rotation.x = (sitting ? 0.45 : 0) + (speaking ? -0.25 : 0);
    c.head.rotation.y = walking || c.chatting ? 0 : Math.sin(t * 0.6) * 0.5;
    c.tail.forEach((g, i) => {
      g.rotation.z = Math.sin(t * (walking ? 5 : 1.8) + i * 0.7) * (walking ? 0.18 : 0.32);
      g.rotation.x = i === 0 ? -0.7 : 0.25;
    });
    c.tag.position.set(c.root.position.x, 0.85, c.root.position.z);
    if (c.bubble) {
      c.bubble.position.set(c.root.position.x, 1.3, c.root.position.z);
      if (t > c.bubbleUntil) {
        this.scene.remove(c.bubble);
        c.bubble = null;
      }
    }
  }
}

// A floor texture covers 2×2 tiles.
function setMap(m: THREE.MeshStandardMaterial, canvas: HTMLCanvasElement, w: number, h: number) {
  m.map?.dispose();
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w / 2, h / 2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  m.map = t;
  m.needsUpdate = true;
}

function canvasTex(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { c, g: c.getContext("2d")!, tex };
}

// A screen's chart: made-up candles (no prices) that take a new candle on tick().
type Chart = { tex: THREE.CanvasTexture; tick(): void };
const SYMBOLS = ["NQ", "ES", "GC", "CL", "6E", "BTC", "YM", "RTY"];
function makeChart(k: number): Chart {
  const { g, tex } = canvasTex(256, 160);
  const bars: [number, number, number, number][] = [];
  let p = 100;
  const push = () => {
    const o = p;
    p += (Math.random() - 0.48) * 3;
    bars.push([o, p, Math.max(o, p) + Math.random() * 1.5, Math.min(o, p) - Math.random() * 1.5]);
  };
  for (let i = 0; i < 40; i++) push();
  const line = k % 3 === 2;
  const draw = () => {
    g.fillStyle = "#05070b";
    g.fillRect(0, 0, 256, 160);
    g.strokeStyle = "#121826";
    g.lineWidth = 1;
    for (let y = 20; y < 160; y += 28) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    const hi = Math.max(...bars.map((b) => b[2]));
    const lo = Math.min(...bars.map((b) => b[3]));
    const Y = (v: number) => 150 - ((v - lo) / (hi - lo + 0.01)) * 125;
    if (line) {
      g.strokeStyle = "#ffb547";
      g.lineWidth = 3;
      g.beginPath();
      bars.forEach((b, i) => g.lineTo(6 + i * 6.2, Y(b[1])));
      g.stroke();
    } else
      bars.forEach((b, i) => {
        const x = 6 + i * 6.2;
        g.fillStyle = g.strokeStyle = b[1] >= b[0] ? "#2fe08d" : "#ff4d5e";
        g.beginPath();
        g.moveTo(x, Y(b[2]));
        g.lineTo(x, Y(b[3]));
        g.stroke();
        g.fillRect(x - 2, Math.min(Y(b[0]), Y(b[1])), 4, Math.max(2, Math.abs(Y(b[0]) - Y(b[1]))));
      });
    g.fillStyle = "#c8d6ea";
    g.font = "600 16px ui-monospace, Menlo, monospace";
    g.fillText(SYMBOLS[k % SYMBOLS.length], 8, 18);
    tex.needsUpdate = true;
  };
  draw();
  return {
    tex,
    tick() {
      push();
      bars.shift();
      draw();
    },
  };
}

// Hours and minutes in a time zone, as a decimal hour, plus the weekday.
function zoneTime(tz: string, d: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "numeric", weekday: "short", hourCycle: "h23" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  return { h: +get("hour") + +get("minute") / 60, day: get("weekday") };
}

function sessionOpen(s: (typeof SESSIONS)[number], d: Date) {
  const { h, day } = zoneTime(s.tz, d);
  return day !== "Sat" && day !== "Sun" && h >= s.open && h < s.close;
}

function drawClock({ g, tex }: ReturnType<typeof canvasTex>, name: string, { h }: { h: number }) {
  g.clearRect(0, 0, 256, 300);
  g.fillStyle = "#f7f8fa";
  g.beginPath();
  g.arc(128, 128, 120, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#1d2433";
  g.lineWidth = 10;
  g.stroke();
  const hand = (a: number, len: number, w: number) => {
    g.strokeStyle = "#1d2433";
    g.lineWidth = w;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len);
    g.stroke();
  };
  hand(((h % 12) / 12) * Math.PI * 2, 58, 11);
  hand((h % 1) * Math.PI * 2, 90, 7);
  g.fillStyle = "rgba(29,36,51,0.95)";
  g.beginPath();
  g.roundRect(28, 254, 200, 44, 22);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = '700 26px -apple-system, "Segoe UI", sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, 128, 277);
  tex.needsUpdate = true;
}

function tileTexture([a, line]: number[]) {
  const n = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const g = cv.getContext("2d")!;
  g.fillStyle = hex(a);
  g.fillRect(0, 0, n, n);
  for (let k = 0; k < 4000; k++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.025)";
    g.fillRect(Math.random() * n, Math.random() * n, 1.4, 1.4);
  }
  g.strokeStyle = hex(line);
  g.lineWidth = 4;
  g.strokeRect(0, 0, n, n);
  g.beginPath();
  g.moveTo(n / 2, 0);
  g.lineTo(n / 2, n);
  g.moveTo(0, n / 2);
  g.lineTo(n, n / 2);
  g.stroke();
  return cv;
}

function carpetTexture([c1, c2]: readonly [number, number]) {
  const n = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const g = cv.getContext("2d")!;
  ([[0, 0, c1, 0], [1, 0, c2, 1], [0, 1, c2, 1], [1, 1, c1, 0]] as const).forEach(([i, j, c, dir]) => {
    g.fillStyle = hex(c);
    g.fillRect((i * n) / 2, (j * n) / 2, n / 2, n / 2);
    g.strokeStyle = "rgba(0,0,0,0.05)";
    g.lineWidth = 1;
    for (let k = 2; k < n / 2; k += 4) {
      g.beginPath();
      if (dir) {
        g.moveTo((i * n) / 2 + k, (j * n) / 2);
        g.lineTo((i * n) / 2 + k, (j * n) / 2 + n / 2);
      } else {
        g.moveTo((i * n) / 2, (j * n) / 2 + k);
        g.lineTo((i * n) / 2 + n / 2, (j * n) / 2 + k);
      }
      g.stroke();
    }
  });
  for (let k = 0; k < 9000; k++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.06)";
    g.fillRect(Math.random() * n, Math.random() * n, 1.4, 1.4);
  }
  g.strokeStyle = "rgba(0,0,0,0.13)";
  g.lineWidth = 1.5;
  g.strokeRect(0, 0, n, n);
  g.beginPath();
  g.moveTo(n / 2, 0);
  g.lineTo(n / 2, n);
  g.moveTo(0, n / 2);
  g.lineTo(n, n / 2);
  g.stroke();
  return cv;
}

function plankTexture(cols: number[]) {
  const n = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const g = cv.getContext("2d")!;
  const rows = 8;
  const h = n / rows;
  for (let r = 0; r < rows; r++) {
    let x = (-Math.random() * n) / 2;
    while (x < n) {
      const w = n / 2 + (Math.random() * n) / 2;
      g.fillStyle = hex(cols[Math.floor(Math.random() * cols.length)]);
      g.fillRect(x, r * h, w, h);
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = "rgba(80,45,20,0.08)";
        g.beginPath();
        const yy = r * h + Math.random() * h;
        g.moveTo(x, yy);
        g.bezierCurveTo(x + w / 3, yy + 2, x + (2 * w) / 3, yy - 2, x + w, yy);
        g.stroke();
      }
      g.fillStyle = "rgba(60,35,15,0.35)";
      g.fillRect(x, r * h, 1.5, h);
      x += w;
    }
    g.fillStyle = "rgba(60,35,15,0.3)";
    g.fillRect(0, r * h, n, 1.5);
  }
  return cv;
}
