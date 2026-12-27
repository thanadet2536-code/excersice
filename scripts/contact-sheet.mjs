// Renders a contact sheet (start / mid / end pose for every exercise +
// walking) from the SAME pure pose/scene data the app uses, then screenshots
// it with headless Chrome/Edge. Cross-platform (Windows & Linux) and
// concurrency-safe (per-output/per-PID temp HTML cleaned up after render).
// Usage:
//   node --experimental-strip-types scripts/contact-sheet.mjs [out.png] [--dark] [--category=<cat>] [--only=<id1,id2>] [--scale=<1..4>]
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { EXERCISES } from "../src/data.ts";
import { POSES, WALK_ID, phaseAt } from "../src/figure/poses.ts";
import { buildScene, buildSceneDefs } from "../src/figure/scene.ts";

const rawArgs = process.argv.slice(2);
let dark = false;
let category = null;
let onlyIds = null;
let scale = 1;
const positional = [];

for (let i = 0; i < rawArgs.length; i++) {
  const arg = rawArgs[i];
  if (arg === "--dark") {
    dark = true;
  } else if (arg.startsWith("--category=")) {
    category = arg.slice("--category=".length).trim();
  } else if (arg === "--category" && i + 1 < rawArgs.length) {
    category = rawArgs[++i].trim();
  } else if (arg.startsWith("--only=")) {
    onlyIds = arg.slice("--only=".length).split(",").map((s) => s.trim()).filter(Boolean);
  } else if (arg === "--only" && i + 1 < rawArgs.length) {
    onlyIds = rawArgs[++i].split(",").map((s) => s.trim()).filter(Boolean);
  } else if (arg.startsWith("--scale=")) {
    scale = Math.max(1, Math.min(4, Number(arg.slice("--scale=".length)) || 1));
  } else if (arg === "--scale" && i + 1 < rawArgs.length) {
    scale = Math.max(1, Math.min(4, Number(rawArgs[++i]) || 1));
  } else if (!arg.startsWith("--")) {
    positional.push(arg);
  }
}

const outPng = resolve(
  positional[0] ?? join(tmpdir(), dark ? "posturecoach-svg-dark.png" : "posturecoach-svg-contact-sheet.png"),
);

const candidates = [
  process.env.CHROME_BIN,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  process.env.HOME ? `${process.env.HOME}/workspace/.tools/chrome-linux64/chrome` : null,
].filter(Boolean);
const chrome = candidates.find((c) => existsSync(c));
if (!chrome) {
  throw new Error(`No Chrome/Chromium/Edge binary found (checked: ${candidates.join(", ")})`);
}

function defToSvg(d) {
  const stops = d.stops
    .map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"${s.opacity !== undefined ? ` stop-opacity="${s.opacity}"` : ""}/>`)
    .join("");
  if (d.k === "linear") {
    return `<linearGradient id="${d.id}" x1="${d.x1}" y1="${d.y1}" x2="${d.x2}" y2="${d.y2}">${stops}</linearGradient>`;
  }
  return `<radialGradient id="${d.id}" cx="${d.cx}" cy="${d.cy}" r="${d.r}" fx="${d.fx ?? d.cx}" fy="${d.fy ?? d.cy}">${stops}</radialGradient>`;
}

function primToSvg(p) {
  const op = p.opacity !== undefined ? ` opacity="${p.opacity.toFixed(3)}"` : "";
  switch (p.k) {
    case "line":
      return `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${p.stroke}" stroke-width="${p.w}" stroke-linecap="${p.cap ?? "round"}"${p.dash ? ` stroke-dasharray="${p.dash}"` : ""}${op}/>`;
    case "circle":
      return `<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="${p.fill}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.sw ?? 1}"` : ""}${op}/>`;
    case "ellipse":
      return `<ellipse cx="${p.cx}" cy="${p.cy}" rx="${p.rx}" ry="${p.ry}" fill="${p.fill}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.sw ?? 1}"` : ""}${op}/>`;
    case "rect":
      return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="${p.rx}" fill="${p.fill}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.sw ?? 1}"` : ""}${op}/>`;
    case "path":
      return `<path d="${p.d}" fill="${p.fill}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.w ?? 1}" stroke-linecap="round" stroke-linejoin="${p.join ?? "round"}"` : ""}${p.dash ? ` stroke-dasharray="${p.dash}"` : ""}${op}/>`;
    default:
      return "";
  }
}

const defsSvg = `<defs>${buildSceneDefs({ dark }).map(defToSvg).join("")}</defs>`;

function cell(id, title, amount, caption) {
  const svg = buildScene(id, amount, { dark }).map(primToSvg).join("");
  return `<figure>
    <svg viewBox="0 0 320 240" width="320" height="240">${defsSvg}${svg}</svg>
    <figcaption><b>${title}</b><br/>${caption}</figcaption>
  </figure>`;
}

const onlySet = onlyIds ? new Set(onlyIds) : null;
const selectedExercises = EXERCISES.filter((ex) => {
  if (onlySet && !onlySet.has(ex.id)) return false;
  if (category && category !== "walk" && ex.category !== category) return false;
  if (category === "walk") return false;
  return true;
});
const includeWalk = onlySet
  ? onlySet.has(WALK_ID)
  : !category || category === "walk";

const rows = [];
for (const ex of selectedExercises) {
  const def = POSES[ex.id];
  rows.push(
    cell(ex.id, ex.nameEn, 0, `เริ่ม: ${def.labels[0]}`) +
      cell(ex.id, ex.nameEn, 0.5, `กลาง: ${def.labels[1]}`) +
      cell(ex.id, ex.nameEn, 1, `ปลาย: ${def.labels[2]}`),
  );
}
if (includeWalk) {
  rows.push(
    cell(WALK_ID, "Brisk Walk Zone 2", 0, "ก้าวขาซ้าย") +
      cell(WALK_ID, "Brisk Walk Zone 2", 0.25, "ผ่านกลาง") +
      cell(WALK_ID, "Brisk Walk Zone 2", 0.5, "ก้าวขาขวา"),
  );
}
if (rows.length === 0) {
  throw new Error(`No exercises matched filter (category=${category ?? "all"}, only=${onlyIds?.join(",") ?? "all"})`);
}

const bg = dark ? "#0D1A15" : "#FFFFFF";
const ink = dark ? "#EEF6F1" : "#142B22";
const border = dark ? "#274438" : "#E4DDD0";
const filterTag = onlyIds ? ` · ${onlyIds.join(", ")}` : category ? ` · ${category}` : "";
const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"/>
<style>
  body{font-family:"Noto Sans Thai",sans-serif;background:${bg};margin:16px;color:${ink}}
  h1{font-size:22px}
  .grid{display:grid;grid-template-columns:repeat(3,320px);gap:14px}
  figure{margin:0;border:1px solid ${border};border-radius:12px;overflow:hidden}
  figcaption{font-size:13px;padding:7px 10px;line-height:1.45}
</style></head><body>
<h1>PostureCoach — SVG ท่าออกกำลังกาย (${dark ? "Dark" : "Light"}${filterTag} · เริ่ม / กลาง / ปลาย)</h1>
<div class="grid">${rows.join("")}</div>
</body></html>`;

const isFiltered = Boolean(category || onlyIds);
const windowHeight = isFiltered ? Math.max(380, 108 + rows.length * 320) : 4560;

// Derive unique temp HTML + atomic temp PNG from outPng + PID so concurrent renders never collide
const outStem = basename(outPng, extname(outPng)).replace(/[^a-zA-Z0-9_-]/g, "_") || "sheet";
const outHash = createHash("sha1").update(outPng).digest("hex").slice(0, 10);
const runTag = `posturecoach-${outStem}-${outHash}-${process.pid}-${Date.now().toString(36)}`;
const htmlPath = join(tmpdir(), `${runTag}.html`);
const profileDir = join(tmpdir(), `${runTag}-profile`);
const tmpPng = join(dirname(outPng), `.${outStem}-${process.pid}-${Date.now().toString(36)}.tmp.png`);

const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_IEND = Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

function isCompletePng(filePath) {
  if (!existsSync(filePath)) return false;
  try {
    const st = statSync(filePath);
    if (st.size < 256) return false;
    const buf = readFileSync(filePath);
    return (
      buf.length >= 256 &&
      buf.subarray(0, 8).equals(PNG_HEAD) &&
      buf.subarray(buf.length - 8).equals(PNG_IEND)
    );
  } catch {
    return false;
  }
}

function killBrowserTree(proc) {
  if (!proc.pid) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {
      // already exited
    }
  } else {
    try {
      proc.kill("SIGKILL");
    } catch {
      // already exited
    }
  }
}

writeFileSync(htmlPath, html);
try {
  mkdirSync(dirname(outPng), { recursive: true });
  mkdirSync(profileDir, { recursive: true });

  await new Promise((resolveRun, rejectRun) => {
    const proc = spawn(chrome, [
      "--headless=new",
      `--user-data-dir=${profileDir}`,
      "--no-proxy-server",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--disable-crash-reporter",
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      `--force-device-scale-factor=${scale}`,
      `--window-size=1040,${windowHeight}`,
      `--screenshot=${tmpPng}`,
      pathToFileURL(htmlPath).href,
    ], { stdio: "ignore", windowsHide: true });

    let settled = false;
    let pngReadyAt = 0;
    const startedAt = Date.now();

    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      if (err) rejectRun(err);
      else resolveRun();
    };

    proc.on("error", (err) => finish(err));
    proc.on("exit", () => {
      if (isCompletePng(tmpPng)) finish();
      else finish(new Error(`Headless browser exited before writing valid PNG ${tmpPng}`));
    });

    const timer = setInterval(() => {
      if (isCompletePng(tmpPng)) {
        if (pngReadyAt === 0) pngReadyAt = Date.now();
        if (Date.now() - pngReadyAt >= 200) {
          killBrowserTree(proc);
          finish();
        }
        return;
      }
      if (Date.now() - startedAt > 45000) {
        killBrowserTree(proc);
        finish(new Error(`Timed out after 45s waiting for headless screenshot ${outPng}`));
      }
    }, 80);
  });

  rmSync(outPng, { force: true });
  renameSync(tmpPng, outPng);
} finally {
  rmSync(tmpPng, { force: true });
  rmSync(htmlPath, { force: true });
  try {
    rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
  } catch {
    // Ignore transient Windows file-handle release race on temp profile cleanup
  }
}
console.log(`contact sheet: ${outPng} (rows=${rows.length}, scale=${scale}, phase check move amount=${phaseAt(0.33).amount.toFixed(3)})`);
