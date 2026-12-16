// Browser half of `npm run render:floor-lite`: renders the lite phone floor
// (docs/desk/phone-floor-v2.html) with the real engine, so the pictures match
// the 2.5D floor. Two camera angles: the computer's isometric one (tea and meeting
// rooms) and the office rooms' one; the room in both looks (day, night), the people
// once, lit by day. Not part of the app bundle.
import * as THREE from "three";
import { FloorEngine, LOOKS, modelsReady } from "@/desk/floor/engine";
import { ISO, OFFICE_AZ } from "@/desk/floor/views";
import { AVATARS } from "@/desk/logic";

const PPU = 90; // image pixels per tile (the phone shows them at about half size, 2x for retina)
const SPRITE = { left: -1.1, right: 1.1, top: 2.6, bottom: -0.6 }; // tiles around a person's feet
const R = Math.hypot(18, 18);
const noop = () => {};

async function renderLite() {
  const box = document.createElement("div");
  box.style.cssText = "width:800px;height:600px";
  document.body.append(box);
  const cb = { onHint: noop, onSitRequest: noop, onStopRequest: noop, onTeaDoor: noop, onRoomChange: noop, onMove: noop, onCatChat: noop };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const e = new FloorEngine(box, "lite-render", "", "#000000", "male-a", null, cb, { still: true }) as any;
  e.resizeObserver.disconnect();
  const renderer: THREE.WebGLRenderer = e.renderer;
  const scene: THREE.Scene = e.scene;
  const camera: THREE.OrthographicCamera = e.camera;
  renderer.setPixelRatio(1);
  await modelsReady();

  const shot = (w: number, h: number) => {
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/webp", 0.9);
  };
  const aim = (x: number, z: number, az: number) => {
    camera.position.set(x + Math.sin(az) * R, 17, z + Math.cos(az) * R);
    camera.lookAt(x, 0, z);
    camera.updateMatrixWorld();
  };

  const files: Record<string, string> = {};
  const angles: Record<string, unknown> = {};
  const people = new Set<THREE.Object3D>();
  const desk = e.desks[0];
  const chair = [...e.hits.entries()].find(([obj, id]: [THREE.Object3D, number]) => id === 1 && obj.type === "Group")[0];
  const keep = new Set<THREE.Object3D>(scene.children.filter((c) => (c as THREE.Light).isLight));
  const hidden = new Set<THREE.Object3D>(scene.children.filter((c) => !c.visible)); // the cat, the trader, the marker

  for (const [name, az] of [["iso", ISO], ["office", OFFICE_AZ]] as const) {
    // 1. The whole floor, empty, framed to its corners; then with every desk lit. Both looks.
    scene.children.forEach((c) => (c.visible = !people.has(c) && !hidden.has(c)));
    aim(9.5, 6.5, az);
    const pts: THREE.Vector3[] = [];
    for (const x of [-1, 20]) for (const y of [0, 3.3]) for (const z of [-1.2, 14]) pts.push(new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse));
    const left = Math.min(...pts.map((p) => p.x)), right = Math.max(...pts.map((p) => p.x));
    const bottom = Math.min(...pts.map((p) => p.y)), top = Math.max(...pts.map((p) => p.y));
    Object.assign(camera, { left, right, top, bottom, near: -100, far: 200 });
    camera.updateProjectionMatrix();
    const W = Math.round((right - left) * PPU), H = Math.round((top - bottom) * PPU);
    // World tile -> image pixel is affine for an orthographic camera: px = o + x*ex + y*ey + z*ez.
    const px = (x: number, y: number, z: number) => {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      return [(v.x - left) * PPU, (top - v.y) * PPU];
    };
    const o = px(0, 0, 0);
    const d = (x: number, y: number, z: number) => px(x, y, z).map((n, i) => +(n - o[i]).toFixed(4));
    angles[name] = { az, w: W, h: H, map: { o: o.map((n) => +n.toFixed(2)), ex: d(1, 0, 0), ey: d(0, 1, 0), ez: d(0, 0, 1) } };
    for (const look of ["day", "night"] as const) {
      e.setLook(look);
      scene.background = new THREE.Color(LOOKS[look].bg);
      renderer.setClearColor(LOOKS[look].bg, 1);
      for (const dk of e.desks) e.setDeskOn(dk, null);
      files[`base-${name}-${look}.webp`] = shot(W, H);
      for (const dk of e.desks) {
        e.setDeskOn(dk, { name: "", label: "" });
        scene.remove(dk.tag);
      }
      files[`lit-${name}-${look}.webp`] = shot(W, H);
    }
    e.setLook("day");

    // 2. People, one at a time on a transparent background: seated (with the chair), wired in, standing.
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    const sw = Math.round((SPRITE.right - SPRITE.left) * PPU), sh = Math.round((SPRITE.top - SPRITE.bottom) * PPU);
    const frame = (x: number, z: number) => {
      aim(x, z, az);
      Object.assign(camera, SPRITE);
      camera.updateProjectionMatrix();
    };
    const only = (...objs: THREE.Object3D[]) => scene.children.forEach((c) => (c.visible = keep.has(c) || objs.includes(c)));
    for (const avatar of AVATARS) {
      const p = e.person(e.lookFor(avatar, "#2563eb"), avatar);
      await modelsReady();
      people.add(p.root);
      e.seat(p, desk);
      for (let i = 0; i < 4; i++) e.pose(p, 0, 0.3);
      only(p.root, chair);
      frame(desk.chairX, desk.chairZ);
      files[`sit-${name}-${avatar}.webp`] = shot(sw, sh);
      p.phones.forEach((g: THREE.Object3D) => (g.visible = true));
      files[`wired-${name}-${avatar}.webp`] = shot(sw, sh);
      scene.remove(p.root);
      // Standing in an open spot, turned toward the camera (a new person: one that sat keeps a stiff pose).
      const s = e.person(e.lookFor(avatar, "#2563eb"), avatar);
      await modelsReady();
      people.add(s.root);
      s.root.position.set(10, 0, 3);
      s.root.rotation.y = az;
      for (let i = 0; i < 4; i++) e.pose(s, 0.8, 0.3);
      only(s.root);
      frame(10, 3);
      files[`stand-${name}-${avatar}.webp`] = shot(sw, sh);
      scene.remove(s.root);
    }
  }

  const json = { ppu: PPU, sprite: { w: Math.round((SPRITE.right - SPRITE.left) * PPU), h: Math.round((SPRITE.top - SPRITE.bottom) * PPU), ax: Math.round(-SPRITE.left * PPU), ay: Math.round(SPRITE.top * PPU) }, angles, avatars: AVATARS };
  return { files, json };
}

Object.assign(window, { renderLite });
