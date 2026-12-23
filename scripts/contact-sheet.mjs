// Renders a contact sheet (start / mid / end pose for every exercise +
// walking) from the SAME pure pose/scene data the app uses, then screenshots
// it with headless Chrome. Usage:
//   node --experimental-strip-types scripts/contact-sheet.mjs [out.png]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { EXERCISES } from "../src/data.ts";
import { POSES, WALK_ID, phaseAt } from "../src/figure/poses.ts";
import { buildScene } from "../src/figure/scene.ts";

const outPng = resolve(process.argv[2] ?? "/tmp/posturecoach-svg-contact-sheet.png");
const candidates = [
  process.env.CHROME_BIN,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  `${process.env.HOME}/workspace/.tools/chrome-linux64/chrome`,
].filter(Boolean);
const chrome = candidates.find((c) => existsSync(c));
if (!chrome) {
  throw new Error(`No Chrome/Chromium binary found (checked: ${candidates.join(", ")})`);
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

function cell(id, title, amount, caption) {
  const svg = buildScene(id, amount).map(primToSvg).join("");
  return `<figure>
    <svg viewBox="0 0 320 240" width="320" height="240">${svg}</svg>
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

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"/>
<style>
  body{font-family:"Noto Sans Thai",sans-serif;background:#fff;margin:16px;color:#142B22}
  h1{font-size:22px}
  .grid{display:grid;grid-template-columns:repeat(3,320px);gap:14px}
  figure{margin:0;border:1px solid #E4DDD0;border-radius:12px;overflow:hidden}
  figcaption{font-size:13px;padding:7px 10px;line-height:1.45}
</style></head><body>
<h1>PostureCoach — SVG ท่าออกกำลังกาย (เริ่ม / กลาง / ปลาย)</h1>
<div class="grid">${rows.join("")}</div>
</body></html>`;

const htmlPath = "/tmp/posturecoach-svg-contact-sheet.html";
writeFileSync(htmlPath, html);
mkdirSync(dirname(outPng), { recursive: true });
execFileSync(chrome, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1040,4520",
  `--screenshot=${outPng}`,
  `file://${htmlPath}`,
]);
console.log(`contact sheet: ${outPng} (phase check move amount=${phaseAt(0.33).amount.toFixed(3)})`);
