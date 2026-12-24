// Pure-Node anti-aliased icon & splash generator for PostureCoach.
// Generates assets/icon.png, assets/adaptive-icon.png, assets/splash-icon.png,
// and Android launcher mipmap + splashscreen_logo resources with zero native deps.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { deflateSync } from "node:zlib";

// ---------- minimal PNG encoder (RGBA 8-bit) ----------
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOff = y * (stride + 1);
    raw[rowOff] = 0; // filter None
    rgba.copy(raw, rowOff + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- SDF primitives & color blending ----------
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}
function sdSegment(px, py, ax, ay, bx, by, r) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = clamp01((pax * bax + pay * bay) / (bax * bax + bay * bay || 1));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}
function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

const COL = {
  deep: [18, 59, 47],       // #123B2F
  deepLight: [24, 78, 63],  // #184E3F
  teal: [14, 124, 107],     // #0E7C6B
  lime: [210, 236, 115],    // #D2EC73
  coral: [212, 75, 39],     // #D44B27
  cream: [248, 245, 239],   // #F8F5EF
  mint: [220, 242, 232],    // #DCF2E8
};

function blendOver(dst, rgb, alpha) {
  const a = clamp01(alpha);
  if (a <= 0) return;
  const outA = a + dst[3] * (1 - a);
  if (outA <= 0) return;
  dst[0] = (rgb[0] * a + dst[0] * dst[3] * (1 - a)) / outA;
  dst[1] = (rgb[1] * a + dst[1] * dst[3] * (1 - a)) / outA;
  dst[2] = (rgb[2] * a + dst[2] * dst[3] * (1 - a)) / outA;
  dst[3] = outA;
}

/**
 * Sample normalized coordinate (u, v) in [-1, 1] x [-1, 1].
 * mode:
 *   "square"   - full bleed background (App Store / icon.png)
 *   "rounded"  - rounded-square icon (Android ic_launcher)
 *   "circle"   - circular icon (Android ic_launcher_round)
 *   "adaptive" - transparent background, scaled into safe zone (adaptive-icon.png)
 *   "splash"   - transparent background, clean emblem for dark splash screen
 */
function samplePixel(u, v, pxSize, mode) {
  const aa = pxSize * 1.35;
  const out = [0, 0, 0, 0];

  const hasBg = mode === "square" || mode === "rounded" || mode === "circle";
  let maskA = 1;
  if (mode === "rounded") {
    const d = sdRoundedBox(u, v, 0, 0, 0.96, 0.96, 0.24);
    maskA = 1 - smoothstep(-aa, aa, d);
    if (maskA <= 0) return [0, 0, 0, 0];
  } else if (mode === "circle") {
    const d = sdCircle(u, v, 0, 0, 0.96);
    maskA = 1 - smoothstep(-aa, aa, d);
    if (maskA <= 0) return [0, 0, 0, 0];
  }

  if (hasBg) {
    // Rich deep forest gradient background
    const rad = clamp01(1 - Math.hypot(u * 0.85, (v + 0.15) * 0.85));
    const bgR = COL.deep[0] + (COL.deepLight[0] - COL.deep[0]) * rad;
    const bgG = COL.deep[1] + (COL.deepLight[1] - COL.deep[1]) * rad;
    const bgB = COL.deep[2] + (COL.deepLight[2] - COL.deep[2]) * rad;
    blendOver(out, [bgR, bgG, bgB], 1);

    // Subtle editorial studio blobs matching Hero card design
    const b1 = clamp01(1 - Math.hypot(u - 0.62, v + 0.62) / 0.78);
    blendOver(out, COL.lime, b1 * b1 * 0.14);
    const b2 = clamp01(1 - Math.hypot(u + 0.65, v - 0.68) / 0.82);
    blendOver(out, COL.coral, b2 * b2 * 0.18);

    // Subtle alignment halo ring
    const ringD = Math.abs(sdCircle(u, v, 0, 0.02, 0.69)) - 0.012;
    blendOver(out, COL.mint, (1 - smoothstep(-aa, aa, ringD)) * 0.16);
  }

  // Scale emblem into safe zone for adaptive/splash
  const scale = mode === "adaptive" ? 1.38 : mode === "splash" ? 1.12 : 1.04;
  const x = u * scale;
  const y = v * scale;
  const eaa = aa * scale;

  // 1) Subtle Lime vertical alignment axis ("ยืดกระหม่อม" height lock)
  const axisTopD = sdSegment(x, y, 0, -0.68, 0, -0.45, 0.022);
  const chevL = sdSegment(x, y, 0, -0.71, -0.10, -0.59, 0.024);
  const chevR = sdSegment(x, y, 0, -0.71, 0.10, -0.59, 0.024);
  blendOver(out, COL.lime, 1 - smoothstep(-eaa, eaa, Math.min(axisTopD, chevL, chevR)));

  // Soft vertical plumb line behind spine
  const axisMidD = sdSegment(x, y, 0, -0.18, 0, 0.62, 0.014);
  blendOver(out, COL.lime, (1 - smoothstep(-eaa, eaa, axisMidD)) * 0.45);

  // 2) Graceful open-Y posture arms (Wall Angel / open chest & V-shape vitality)
  const armL1 = sdSegment(x, y, -0.16, 0.02, -0.34, -0.08, 0.062);
  const armL2 = sdSegment(x, y, -0.34, -0.08, -0.46, -0.25, 0.056);
  const armR1 = sdSegment(x, y, 0.16, 0.02, 0.34, -0.08, 0.062);
  const armR2 = sdSegment(x, y, 0.34, -0.08, 0.46, -0.25, 0.056);
  // Sculpted V-shape upper torso + upright core column
  const chestBar = sdSegment(x, y, -0.16, 0.02, 0.16, 0.02, 0.072);
  const torsoCol = sdSegment(x, y, 0, 0.02, 0, 0.48, 0.095);
  const bodyD = Math.min(armL1, armL2, armR1, armR2, chestBar, torsoCol);
  blendOver(out, COL.cream, 1 - smoothstep(-eaa, eaa, bodyD));

  // 3) Balanced head circle (tucked chin, centered cleanly on vertical axis)
  const headD = sdCircle(x, y, 0, -0.26, 0.142);
  blendOver(out, COL.cream, 1 - smoothstep(-eaa, eaa, headD));

  // 4) Spine alignment markers (teal spine bar, coral chest open point, lime core dot)
  const spineCoreD = sdSegment(x, y, 0, 0.06, 0, 0.40, 0.024);
  blendOver(out, COL.teal, 1 - smoothstep(-eaa, eaa, spineCoreD));
  const dotChest = sdCircle(x, y, 0, 0.06, 0.052);
  blendOver(out, COL.coral, 1 - smoothstep(-eaa, eaa, dotChest));
  const dotPelvis = sdCircle(x, y, 0, 0.40, 0.044);
  blendOver(out, COL.lime, 1 - smoothstep(-eaa, eaa, dotPelvis));

  // 5) Clean subtle ground horizon dot/arc below posture figure
  const groundBar = sdSegment(x, y, -0.24, 0.64, 0.24, 0.64, 0.020);
  blendOver(out, COL.mint, (1 - smoothstep(-eaa, eaa, groundBar)) * 0.65);

  out[3] *= maskA;
  return out;
}

function renderIcon(size, mode, outPath) {
  const rgba = Buffer.alloc(size * size * 4);
  const pxSize = 2 / size;
  const sub = size <= 192 ? 2 : 1; // 2x2 SSAA on small launcher icons for razor-sharp edges
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const u = ((x + (sx + 0.5) / sub) / size) * 2 - 1;
          const v = ((y + (sy + 0.5) / sub) / size) * 2 - 1;
          const p = samplePixel(u, v, pxSize, mode);
          r += p[0] * p[3];
          g += p[1] * p[3];
          b += p[2] * p[3];
          a += p[3];
        }
      }
      const n = sub * sub;
      const outA = a / n;
      const idx = (y * size + x) * 4;
      if (outA > 0.0001) {
        rgba[idx] = Math.round(clamp01(r / a / 255) * 255);
        rgba[idx + 1] = Math.round(clamp01(g / a / 255) * 255);
        rgba[idx + 2] = Math.round(clamp01(b / a / 255) * 255);
        rgba[idx + 3] = Math.round(clamp01(outA) * 255);
      }
    }
  }
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, encodePng(size, size, rgba));
  console.log(`wrote ${outPath} (${size}x${size})`);
}

// 1) Expo assets
renderIcon(1024, "square", "assets/icon.png");
renderIcon(1024, "adaptive", "assets/adaptive-icon.png");
renderIcon(512, "splash", "assets/splash-icon.png");

// 2) Android prebuild launcher mipmaps (remove old template .webp files to avoid duplicate resource names)
const mipmaps = [
  ["mipmap-mdpi", 48],
  ["mipmap-hdpi", 72],
  ["mipmap-xhdpi", 96],
  ["mipmap-xxhdpi", 144],
  ["mipmap-xxxhdpi", 192],
];
for (const [dir, sz] of mipmaps) {
  const base = join("android", "app", "src", "main", "res", dir);
  rmSync(join(base, "ic_launcher.webp"), { force: true });
  rmSync(join(base, "ic_launcher_round.webp"), { force: true });
  renderIcon(sz, "rounded", join(base, "ic_launcher.png"));
  renderIcon(sz, "circle", join(base, "ic_launcher_round.png"));
}

// 3) Android prebuild splash logos
const splashes = [
  ["drawable-mdpi", 192],
  ["drawable-hdpi", 288],
  ["drawable-xhdpi", 384],
  ["drawable-xxhdpi", 576],
  ["drawable-xxxhdpi", 768],
];
for (const [dir, sz] of splashes) {
  const base = join("android", "app", "src", "main", "res", dir);
  renderIcon(sz, "splash", join(base, "splashscreen_logo.png"));
}

console.log("PostureCoach icons & splash resources generated successfully.");
