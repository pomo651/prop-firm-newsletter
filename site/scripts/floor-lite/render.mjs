// npm run render:floor-lite — re-render the lite phone floor's pictures
// (public/deskhq/lite/) after the floor, the furniture or the characters change.
// Bundles scripts/floor-lite/entry.ts with bun, runs it in headless Chromium
// (software WebGL) through Playwright, and writes the images and floor.json.
// Needs bun and Playwright: PLAYWRIGHT=/path/to/playwright/index.mjs if it isn't installed here.
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");
const root = new URL("../..", import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), "floor-lite-"));
execFileSync("bun", ["build", join(root, "scripts/floor-lite/entry.ts"), "--outfile", join(tmp, "entry.js"), "--target", "browser"], { cwd: root, stdio: "inherit" });

const types = { ".js": "text/javascript", ".glb": "model/gltf-binary", ".png": "image/png", ".html": "text/html" };
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.error(e));
await page.route("http://lite.local/**", (route) => {
  const path = new URL(route.request().url()).pathname;
  const body = path === "/" ? '<!doctype html><meta charset="utf-8"><script src="/entry.js"></script>' : readFileSync(path === "/entry.js" ? join(tmp, "entry.js") : join(root, "public", path));
  route.fulfill({ body, contentType: types[extname(path)] ?? "text/html" });
});
await page.goto("http://lite.local/");
const { files, json } = await page.evaluate(() => window.renderLite());
await browser.close();

const out = join(root, "public/deskhq/lite");
mkdirSync(out, { recursive: true });
for (const [name, url] of Object.entries(files)) writeFileSync(join(out, name), Buffer.from(url.split(",")[1], "base64"));
writeFileSync(join(out, "floor.json"), JSON.stringify(json) + "\n");
console.log(`${Object.keys(files).length} images and floor.json in public/deskhq/lite`);
