// Renders a contact sheet (start / mid / end pose for every exercise +
// walking) from the SAME pure pose/scene data the app uses, then screenshots
// it with headless Chrome/Edge. Cross-platform (Windows & Linux). Usage:
//   node --experimental-strip-types scripts/contact-sheet.mjs [out.png] [--dark]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { EXERCISES } from "../src/data.ts";
import { POSES, WALK_ID, phaseAt } from "../src/figure/poses.ts";
import { buildScene, buildSceneDefs } from "../src/figure/scene.ts";

const rawArgs = process.argv.slice(2);
const dark = rawArgs.includes("--dark");
const positional = rawArgs.filter((a) => !a.startsWith("--"));
const outPng = resolve(positional[0] ?? join(tmpdir(), dark ? "posturecoach-svg-dark.png" : "posturecoach-svg-contact-sheet.png"));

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

const rows = [];
for (const ex of EXERCISES) {
  const def = POSES[ex.id];
  rows.push(
    cell(ex.id, ex.nameEn, 0, `เริ่ม: ${def.labels[0]}`) +
      cell(ex.id, ex.nameEn, 0.5, `กลาง: ${def.labels[1]}`) +
      cell(ex.id, ex.nameEn, 1, `ปลาย: ${def.labels[2]}`),
  );
}
rows.push(
  cell(WALK_ID, "Brisk Walk Zone 2", 0, "ก้าวขาซ้าย") +
    cell(WALK_ID, "Brisk Walk Zone 2", 0.25, "ผ่านกลาง") +
    cell(WALK_ID, "Brisk Walk Zone 2", 0.5, "ก้าวขาขวา"),
);

const bg = dark ? "#0D1A15" : "#FFFFFF";
const ink = dark ? "#EEF6F1" : "#142B22";
const border = dark ? "#274438" : "#E4DDD0";
const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"/>
<style>
  body{font-family:"Noto Sans Thai",sans-serif;background:${bg};margin:16px;color:${ink}}
  h1{font-size:22px}
  .grid{display:grid;grid-template-columns:repeat(3,320px);gap:14px}
  figure{margin:0;border:1px solid ${border};border-radius:12px;overflow:hidden}
  figcaption{font-size:13px;padding:7px 10px;line-height:1.45}
</style></head><body>
<h1>PostureCoach — SVG ท่าออกกำลังกาย (${dark ? "Dark" : "Light"} · เริ่ม / กลาง / ปลาย)</h1>
<div class="grid">${rows.join("")}</div>
</body></html>`;

const htmlPath = join(tmpdir(), dark ? "posturecoach-svg-dark.html" : "posturecoach-svg-contact-sheet.html");
writeFileSync(htmlPath, html);
mkdirSync(dirname(outPng), { recursive: true });
execFileSync(chrome, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1040,4560",
  `--screenshot=${outPng}`,
  pathToFileURL(htmlPath).href,
]);
console.log(`contact sheet: ${outPng} (phase check move amount=${phaseAt(0.33).amount.toFixed(3)})`);
