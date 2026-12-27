// Anatomical vector studio scene builder: converts a kinematic PoseFrame into
// sculpted muscle-contour SVG primitives + gradient definitions shared by
// ExerciseFigure.tsx (react-native-svg) and scripts/contact-sheet.mjs (HTML SVG).
// Zero react-native imports.
//
// SVG gradient safety rule: NEVER apply `url(#...)` to `<line>` primitives
// (axis-aligned lines have a zero-width/height objectBoundingBox and vanish).
// Only use `url(#...)` on closed <path>, <rect>, <circle>, and <ellipse> fills.

import { GROUND_Y, POSES, STRIDE_SHOE, WALK_ID, frameFor, strideSoleY } from "./poses.ts";
import type { Joints, PoseFrame, Pt } from "./poses.ts";

export type Prim =
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; w: number; opacity?: number; dash?: string; cap?: "round" | "butt" }
  | { k: "circle"; cx: number; cy: number; r: number; fill: string; opacity?: number; stroke?: string; sw?: number }
  | { k: "ellipse"; cx: number; cy: number; rx: number; ry: number; fill: string; opacity?: number; stroke?: string; sw?: number }
  | { k: "rect"; x: number; y: number; w: number; h: number; rx: number; fill: string; opacity?: number; stroke?: string; sw?: number }
  | { k: "path"; d: string; fill: string; stroke?: string; w?: number; opacity?: number; join?: "round" | "miter"; dash?: string };

export interface GradStop {
  offset: string;
  color: string;
  opacity?: number;
}

export type DefSpec =
  | { k: "linear"; id: string; x1: string; y1: string; x2: string; y2: string; stops: GradStop[] }
  | { k: "radial"; id: string; cx: string; cy: string; r: string; fx?: string; fy?: string; stops: GradStop[] };

export interface SceneOptions {
  dark?: boolean;
}

interface Palette {
  floor: string;
  floorLine: string;
  prop: string;
  propLight: string;
  propDark: string;
  propRecess: string;
  matTop: string;
  matSide: string;
  matPad: string;
  skin: string;
  skinFar: string;
  skinShade: string;
  skinHi: string;
  hair: string;
  hairHi: string;
  shirt: string;
  shirtHi: string;
  shirtFar: string;
  shirtRim: string;
  shorts: string;
  shortsFar: string;
  shortsRim: string;
  shoe: string;
  shoeFar: string;
  sole: string;
  soleEdge: string;
  highlight: string;
  highlightFiber: string;
  arrow: string;
  guide: string;
  guideSoft: string;
  dumbbellBar: string;
  dumbbellHi: string;
  band: string;
  bandHi: string;
  outline: string;
  seamShade: string;
  shadow: string;
}

const LIGHT_PALETTE: Palette = {
  floor: "#E9E0CE",
  floorLine: "#D4C8B2",
  prop: "#CEC0A8",
  propLight: "#E8DFCE",
  propDark: "#968265",
  propRecess: "#DDD2BE",
  matTop: "#7FC7AE",
  matSide: "#418D76",
  matPad: "#58A990",
  skin: "url(#pc_skin)",
  skinFar: "url(#pc_skin_far)",
  skinShade: "#B8774E",
  skinHi: "#FCE0C6",
  hair: "url(#pc_hair)",
  hairHi: "#56453A",
  shirt: "url(#pc_shirt)",
  shirtHi: "#35B8A2",
  shirtFar: "url(#pc_shirt_far)",
  shirtRim: "#08493F",
  shorts: "url(#pc_shorts)",
  shortsFar: "url(#pc_shorts_far)",
  shortsRim: "#0D241D",
  shoe: "url(#pc_shoe)",
  shoeFar: "url(#pc_shoe_far)",
  sole: "#FFFFFF",
  soleEdge: "#CBD5D0",
  highlight: "#E64A23",
  highlightFiber: "#FF784E",
  arrow: "#D44B27",
  guide: "#0E7C6B",
  guideSoft: "rgba(14,124,107,0.14)",
  dumbbellBar: "#6D7F91",
  dumbbellHi: "#9FB0C0",
  band: "#D94925",
  bandHi: "#FF8A65",
  outline: "rgba(20,43,34,0.18)",
  seamShade: "rgba(18,45,35,0.20)",
  shadow: "rgba(18,59,47,0.15)",
};

const DARK_PALETTE: Palette = {
  floor: "#192F26",
  floorLine: "#29483B",
  prop: "#2D463B",
  propLight: "#21382F",
  propDark: "#456355",
  propRecess: "#13231D",
  matTop: "#2E8B72",
  matSide: "#1D5E4C",
  matPad: "#389D82",
  skin: "url(#pc_skin)",
  skinFar: "url(#pc_skin_far)",
  skinShade: "#AE6D44",
  skinHi: "#FCE0C6",
  hair: "url(#pc_hair)",
  hairHi: "#614F43",
  shirt: "url(#pc_shirt)",
  shirtHi: "#48CCB5",
  shirtFar: "url(#pc_shirt_far)",
  shirtRim: "#094037",
  shorts: "url(#pc_shorts)",
  shortsFar: "url(#pc_shorts_far)",
  shortsRim: "#091813",
  shoe: "url(#pc_shoe)",
  shoeFar: "url(#pc_shoe_far)",
  sole: "#EEF6F1",
  soleEdge: "#8FA89C",
  highlight: "#FF633B",
  highlightFiber: "#FF9B7D",
  arrow: "#FF6F47",
  guide: "#49CEB6",
  guideSoft: "rgba(73,206,182,0.18)",
  dumbbellBar: "#8DA0B2",
  dumbbellHi: "#B9CAD9",
  band: "#F0603C",
  bandHi: "#FFA185",
  outline: "rgba(230,245,238,0.15)",
  seamShade: "rgba(5,16,12,0.34)",
  shadow: "rgba(4,12,9,0.42)",
};

export const FIGURE_COLORS = LIGHT_PALETTE;

export function buildSceneDefs(opts?: SceneOptions): DefSpec[] {
  const dark = Boolean(opts?.dark);
  return [
    {
      k: "linear", id: "pc_bg", x1: "0%", y1: "0%", x2: "0%", y2: "100%",
      stops: dark
        ? [{ offset: "0%", color: "#152922" }, { offset: "100%", color: "#0E1C17" }]
        : [{ offset: "0%", color: "#FAF6EE" }, { offset: "100%", color: "#EFE7D6" }],
    },
    {
      k: "radial", id: "pc_halo", cx: "50%", cy: "46%", r: "52%",
      stops: dark
        ? [{ offset: "0%", color: "#27B29B", opacity: 0.14 }, { offset: "100%", color: "#152922", opacity: 0 }]
        : [{ offset: "0%", color: "#FFFFFF", opacity: 0.65 }, { offset: "100%", color: "#EFE7D6", opacity: 0 }],
    },
    {
      k: "linear", id: "pc_skin", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: [
        { offset: "0%", color: "#F9D0AD" },
        { offset: "55%", color: "#ECAA7E" },
        { offset: "100%", color: "#CF885C" },
      ],
    },
    {
      k: "linear", id: "pc_skin_far", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: [
        { offset: "0%", color: "#D99A70" },
        { offset: "60%", color: "#C07E54" },
        { offset: "100%", color: "#A2653E" },
      ],
    },
    {
      k: "linear", id: "pc_hair", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: [
        { offset: "0%", color: "#42342C" },
        { offset: "55%", color: "#271E19" },
        { offset: "100%", color: "#191310" },
      ],
    },
    {
      k: "linear", id: "pc_shirt", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: dark
        ? [{ offset: "0%", color: "#28BEA5" }, { offset: "55%", color: "#138C78" }, { offset: "100%", color: "#0B5D50" }]
        : [{ offset: "0%", color: "#1EA58E" }, { offset: "55%", color: "#0E7C6B" }, { offset: "100%", color: "#095448" }],
    },
    {
      k: "linear", id: "pc_shirt_far", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: [
        { offset: "0%", color: "#0E6A5B" },
        { offset: "100%", color: "#074239" },
      ],
    },
    {
      k: "linear", id: "pc_shorts", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: dark
        ? [{ offset: "0%", color: "#326656" }, { offset: "100%", color: "#1B3D32" }]
        : [{ offset: "0%", color: "#275144" }, { offset: "100%", color: "#132E25" }],
    },
    {
      k: "linear", id: "pc_shorts_far", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: [
        { offset: "0%", color: "#18362C" },
        { offset: "100%", color: "#0E211B" },
      ],
    },
    {
      k: "linear", id: "pc_shoe", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: [
        { offset: "0%", color: "#EE6039" },
        { offset: "100%", color: "#BD3A19" },
      ],
    },
    {
      k: "linear", id: "pc_shoe_far", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: [
        { offset: "0%", color: "#B84020" },
        { offset: "100%", color: "#872911" },
      ],
    },
    {
      k: "linear", id: "pc_iron", x1: "0%", y1: "0%", x2: "100%", y2: "100%",
      stops: [
        { offset: "0%", color: "#64788B" },
        { offset: "45%", color: "#364656" },
        { offset: "100%", color: "#1E2833" },
      ],
    },
    {
      k: "linear", id: "pc_mat", x1: "0%", y1: "0%", x2: "0%", y2: "100%",
      stops: dark
        ? [{ offset: "0%", color: "#349A7F" }, { offset: "100%", color: "#1F624F" }]
        : [{ offset: "0%", color: "#8AD1B8" }, { offset: "100%", color: "#4C9C84" }],
    },
    {
      k: "radial", id: "pc_glow", cx: "50%", cy: "50%", r: "50%",
      stops: [
        { offset: "0%", color: dark ? "#FF6D45" : "#E84B23", opacity: 0.72 },
        { offset: "58%", color: dark ? "#FF6D45" : "#E84B23", opacity: 0.22 },
        { offset: "100%", color: dark ? "#FF6D45" : "#E84B23", opacity: 0 },
      ],
    },
  ];
}

const MAT_TOP = 200;
const BENCH_TOP = 166;
const JAMB_X = 180;

const f1 = (n: number) => Number(n.toFixed(1));
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: Pt, s: number): Pt => ({ x: a.x * s, y: a.y * s });
const dot = (a: Pt, b: Pt): number => a.x * b.x + a.y * b.y;
const len = (a: Pt): number => Math.hypot(a.x, a.y);
const unit = (a: Pt): Pt => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l };
};
const perp = (u: Pt): Pt => ({ x: -u.y, y: u.x });
const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function line(a: Pt, b: Pt, stroke: string, w: number, opacity?: number, dash?: string): Prim {
  return { k: "line", x1: f1(a.x), y1: f1(a.y), x2: f1(b.x), y2: f1(b.y), stroke, w, opacity, dash, cap: "round" };
}

/**
 * Smooth anatomical muscle segment with asymmetric cubic-Bezier contours.
 * When lateralOutlineOnly is true, strokes only the two side muscle contours
 * (never across joint end caps), making elbows and knees 100% seamless.
 */
function sculptedSegment(
  a: Pt,
  b: Pt,
  rA: number,
  rB: number,
  bulgeLeft: number,
  bulgeRight: number,
  peakT: number,
  fill: string,
  outline?: string,
  sw = 0.85,
  lateralOutlineOnly = false,
): Prim[] {
  const v = sub(b, a);
  const d = unit(v);
  const n = perp(d);
  const segLen = Math.max(2, len(v));

  const aL = add(a, mul(n, rA));
  const bL = add(b, mul(n, rB));
  const bR = sub(b, mul(n, rB));
  const aR = sub(a, mul(n, rA));

  const c1L = add(lerpPt(a, b, peakT * 0.72), mul(n, rA + bulgeLeft));
  const c2L = add(lerpPt(a, b, Math.min(0.92, peakT + 0.34)), mul(n, rB + bulgeLeft * 0.45));
  const c1R = sub(lerpPt(a, b, Math.min(0.92, peakT + 0.34)), mul(n, rB + bulgeRight * 0.45));
  const c2R = sub(lerpPt(a, b, peakT * 0.72), mul(n, rA + bulgeRight));

  const capEnd = add(b, mul(d, Math.min(rB * 0.85, segLen * 0.25)));
  const capStart = sub(a, mul(d, Math.min(rA * 0.85, segLen * 0.25)));

  const dStr = [
    `M ${f1(aL.x)} ${f1(aL.y)}`,
    `C ${f1(c1L.x)} ${f1(c1L.y)} ${f1(c2L.x)} ${f1(c2L.y)} ${f1(bL.x)} ${f1(bL.y)}`,
    `Q ${f1(capEnd.x)} ${f1(capEnd.y)} ${f1(bR.x)} ${f1(bR.y)}`,
    `C ${f1(c1R.x)} ${f1(c1R.y)} ${f1(c2R.x)} ${f1(c2R.y)} ${f1(aR.x)} ${f1(aR.y)}`,
    `Q ${f1(capStart.x)} ${f1(capStart.y)} ${f1(aL.x)} ${f1(aL.y)}`,
    "Z",
  ].join(" ");

  if (!outline || !lateralOutlineOnly) {
    return [{ k: "path", d: dStr, fill, stroke: outline, w: outline ? sw : undefined, join: "round" }];
  }
  const edgeL = `M ${f1(aL.x)} ${f1(aL.y)} C ${f1(c1L.x)} ${f1(c1L.y)} ${f1(c2L.x)} ${f1(c2L.y)} ${f1(bL.x)} ${f1(bL.y)}`;
  const edgeR = `M ${f1(bR.x)} ${f1(bR.y)} C ${f1(c1R.x)} ${f1(c1R.y)} ${f1(c2R.x)} ${f1(c2R.y)} ${f1(aR.x)} ${f1(aR.y)}`;
  return [
    { k: "path", d: dStr, fill, join: "round" },
    { k: "path", d: edgeL, fill: "none", stroke: outline, w: sw, join: "round" },
    { k: "path", d: edgeR, fill: "none", stroke: outline, w: sw, join: "round" },
  ];
}

/** Tailored fabric sleeve or shorts cuff hugging the upper portion of a limb. */
function limbGarmentCuff(
  a: Pt,
  b: Pt,
  coverFraction: number,
  rA: number,
  rCuff: number,
  fill: string,
  rimColor: string,
  outline: string,
): Prim[] {
  const seg = sub(b, a);
  const segLen = len(seg);
  if (segLen < 6) return [];
  const d = unit(seg);
  const n = perp(d);
  const end = add(a, mul(d, Math.max(6.5, segLen * coverFraction)));
  const aL = add(a, mul(n, rA));
  const aR = sub(a, mul(n, rA));
  const eL = add(end, mul(n, rCuff));
  const eR = sub(end, mul(n, rCuff));
  const dome = sub(a, mul(d, rA * 0.72));
  const hemMid = add(end, mul(d, 1.8));
  const cuffD = [
    `M ${f1(aL.x)} ${f1(aL.y)}`,
    `Q ${f1(dome.x)} ${f1(dome.y)} ${f1(aR.x)} ${f1(aR.y)}`,
    `L ${f1(eR.x)} ${f1(eR.y)}`,
    `Q ${f1(hemMid.x)} ${f1(hemMid.y)} ${f1(eL.x)} ${f1(eL.y)}`,
    "Z",
  ].join(" ");
  const hemD = `M ${f1(eL.x)} ${f1(eL.y)} Q ${f1(hemMid.x)} ${f1(hemMid.y)} ${f1(eR.x)} ${f1(eR.y)}`;
  return [
    { k: "path", d: cuffD, fill, stroke: outline, w: 0.8, join: "round" },
    { k: "path", d: hemD, fill: "none", stroke: rimColor, w: 1.4, opacity: 0.45 },
  ];
}

type HandStyle = "open" | "grip" | "grip_front" | "point" | "flat_mat" | "flat_bench" | "jamb_press";

/** Context-aware sculpted anatomical hand. */
function sculptedHand(
  elbow: Pt,
  wrist: Pt,
  fill: string,
  P: Palette,
  style: HandStyle,
  facing: 1 | -1 | 0,
): Prim[] {
  const raw = sub(wrist, elbow);
  const d = len(raw) > 1.5 ? unit(raw) : { x: 0, y: 1 };
  const n = perp(d);

  if (style === "grip_front") {
    // Forward-facing fist gripping horizontal band (knuckles visible toward viewer)
    return [
      { k: "rect", x: f1(wrist.x - 4.8), y: f1(wrist.y - 4.2), w: 9.6, h: 8.2, rx: 3.4, fill, stroke: P.outline, sw: 0.85 },
      line({ x: wrist.x - 2.0, y: wrist.y - 2.8 }, { x: wrist.x - 2.0, y: wrist.y + 2.6 }, P.skinShade, 0.85, 0.45),
      line({ x: wrist.x + 0.2, y: wrist.y - 3.0 }, { x: wrist.x + 0.2, y: wrist.y + 2.6 }, P.skinShade, 0.85, 0.45),
      line({ x: wrist.x + 2.3, y: wrist.y - 2.8 }, { x: wrist.x + 2.3, y: wrist.y + 2.5 }, P.skinShade, 0.85, 0.45),
    ];
  }
  if (style === "grip") {
    const palmCenter = add(wrist, mul(d, 2.0));
    const knuckleA = add(palmCenter, add(mul(d, 2.4), mul(n, -2.5)));
    const knuckleB = add(palmCenter, add(mul(d, 2.4), mul(n, 2.5)));
    return [
      { k: "ellipse", cx: f1(palmCenter.x), cy: f1(palmCenter.y), rx: 4.7, ry: 4.1, fill, stroke: P.outline, sw: 0.85 },
      line(knuckleA, knuckleB, P.skinShade, 1.1, 0.55),
    ];
  }
  if (style === "jamb_press") {
    // Vertical open palm & extended fingers pressed flush against doorway jamb face (x = JAMB_X)
    const contactX = Math.max(wrist.x + 2.2, JAMB_X - 0.3);
    const heelY = wrist.y + 2.2;
    const tipY = wrist.y - 10.2;
    const backX = contactX - 5.2;
    const dStr = [
      `M ${f1(contactX)} ${f1(heelY)}`,
      `L ${f1(contactX)} ${f1(tipY)}`,
      `Q ${f1(contactX - 2.2)} ${f1(tipY - 0.8)} ${f1(contactX - 3.0)} ${f1(tipY + 2.2)}`,
      `Q ${f1(backX)} ${f1((tipY + heelY) / 2)} ${f1(backX + 0.5)} ${f1(heelY)}`,
      "Z",
    ].join(" ");
    return [
      { k: "path", d: dStr, fill, stroke: P.outline, w: 0.8, join: "round" },
      { k: "circle", cx: f1(backX - 0.3), cy: f1(wrist.y - 2.2), r: 1.9, fill },
    ];
  }
  if (style === "point") {
    // Chin-tuck gentle curled hand with index finger reaching softly to initial chin point
    const dirSign = facing === -1 ? 1 : -1;
    const palm = add(wrist, mul(d, 2.2));
    const tip = { x: wrist.x + dirSign * 9.5, y: wrist.y - 9.2 };
    const fingerD = [
      `M ${f1(palm.x + dirSign * 2)} ${f1(palm.y - 2.6)}`,
      `Q ${f1((palm.x + tip.x) / 2)} ${f1((palm.y + tip.y) / 2 - 1.2)} ${f1(tip.x)} ${f1(tip.y - 1.0)}`,
      `Q ${f1(tip.x + dirSign * 1.4)} ${f1(tip.y + 0.5)} ${f1(tip.x - dirSign * 0.5)} ${f1(tip.y + 1.5)}`,
      `Q ${f1((palm.x + tip.x) / 2)} ${f1((palm.y + tip.y) / 2 + 1.6)} ${f1(palm.x - dirSign * 1)} ${f1(palm.y + 1.8)}`,
      "Z",
    ].join(" ");
    return [
      { k: "ellipse", cx: f1(palm.x), cy: f1(palm.y), rx: 4.1, ry: 3.6, fill, stroke: P.outline, sw: 0.75 },
      { k: "path", d: fingerD, fill, stroke: P.outline, w: 0.7, join: "round" },
    ];
  }
  if (style === "flat_mat" || style === "flat_bench") {
    // Flat palm + fingers planted flush on horizontal mat or bench pad
    const surfaceY = style === "flat_bench" ? BENCH_TOP : MAT_TOP;
    const dirX = facing === -1 ? -1 : 1;
    const baseY = Math.min(surfaceY - 0.2, wrist.y + 5.2);
    const heelX = wrist.x - dirX * 2.2;
    const tipX = wrist.x + dirX * 9.8;
    const dStr = [
      `M ${f1(heelX)} ${f1(baseY)}`,
      `Q ${f1(heelX - dirX * 0.6)} ${f1(baseY - 4.4)} ${f1(wrist.x + dirX * 1.5)} ${f1(baseY - 4.2)}`,
      `Q ${f1((wrist.x + tipX) / 2)} ${f1(baseY - 3.6)} ${f1(tipX)} ${f1(baseY - 1.6)}`,
      `Q ${f1(tipX + dirX * 1.0)} ${f1(baseY - 0.2)} ${f1(tipX - dirX * 1.0)} ${f1(baseY)}`,
      "Z",
    ].join(" ");
    return [{ k: "path", d: dStr, fill, stroke: P.outline, w: 0.8, join: "round" }];
  }
  // Open anatomical hand with thumb contour + tapered fingers
  const palm = add(wrist, mul(d, 3.8));
  const tip = add(wrist, mul(d, 9.2));
  const thumbDir = n.y <= 0 ? n : mul(n, -1);
  const thumb = add(palm, mul(thumbDir, 4.0));
  const p1 = add(wrist, mul(n, 3.0));
  const p2 = add(palm, mul(n, 3.8));
  const p3 = add(tip, mul(n, 1.4));
  const p4 = sub(tip, mul(n, 1.8));
  const p5 = sub(palm, mul(n, 3.4));
  const p6 = sub(wrist, mul(n, 2.8));
  const handD = [
    `M ${f1(p1.x)} ${f1(p1.y)}`,
    `Q ${f1(p2.x)} ${f1(p2.y)} ${f1(p3.x)} ${f1(p3.y)}`,
    `Q ${f1(tip.x + d.x * 1.4)} ${f1(tip.y + d.y * 1.4)} ${f1(p4.x)} ${f1(p4.y)}`,
    `Q ${f1(p5.x)} ${f1(p5.y)} ${f1(p6.x)} ${f1(p6.y)}`,
    "Z",
  ].join(" ");
  return [
    { k: "path", d: handD, fill, stroke: P.outline, w: 0.8, join: "round" },
    { k: "circle", cx: f1(thumb.x), cy: f1(thumb.y), r: 1.9, fill },
  ];
}

/**
 * Full anatomical arm: deltoid/biceps/triceps + seamless elbow + forearm taper
 * + short-sleeve athletic T-shirt cap + sculpted hand.
 * Handles front-view foreshortening (e.g. band_pull_apart arms reaching toward viewer).
 */
function drawAnatomicalArm(
  sh: Pt, el: Pt, wr: Pt,
  skinFill: string, shirtFill: string,
  P: Palette,
  handStyle: HandStyle,
  facing: 1 | -1 | 0,
  isNear: boolean,
  view: "side" | "front" = "side",
): Prim[] {
  const out: Prim[] = [];
  const uaLen = len(sub(el, sh));
  const faLen = len(sub(wr, el));
  const reachLen = len(sub(wr, sh));

  // Foreshortened front-view arm reaching forward toward the viewer (e.g. band_pull_apart start)
  if (view === "front" && (uaLen < 18 || faLen < 16 || reachLen < 28)) {
    const outSign = sh.x < 160 ? -1 : 1;
    // Perspective-smoothed elbow so upper arm -> forearm never folds into a jagged Z-kink
    const perspEl: Pt = {
      x: (sh.x + wr.x) / 2 + outSign * 3.2,
      y: Math.max(sh.y + 4.5, (sh.y + wr.y) / 2 + 2.5),
    };
    // Rounded 3D foreshortened T-shirt sleeve cap over deltoid
    out.push({
      k: "ellipse",
      cx: f1(sh.x + outSign * 1.6),
      cy: f1(sh.y + 2.2),
      rx: 7.4,
      ry: 7.8,
      fill: shirtFill,
      stroke: P.outline,
      sw: 0.85,
    });
    // Foreshortened upper arm + elbow bridge + tapering forearm pointing toward viewer
    out.push(...sculptedSegment(sh, perspEl, 5.8, 5.0, 0.8, 0.8, 0.45, skinFill, P.outline, 0.8, true));
    out.push({ k: "circle", cx: f1(perspEl.x), cy: f1(perspEl.y), r: 4.9, fill: skinFill });
    out.push(...sculptedSegment(perspEl, wr, 4.9, 3.8, 0.9, 0.9, 0.38, skinFill, P.outline, 0.8, true));
    // Sleeve opening rim arc framing the emerging foreshortened arm
    const rimY = sh.y + 6.5;
    out.push({
      k: "path",
      d: `M ${f1(sh.x - 5.8)} ${f1(rimY)} Q ${f1(sh.x + outSign * 1.5)} ${f1(rimY + 2.8)} ${f1(sh.x + 5.8)} ${f1(rimY)}`,
      fill: "none",
      stroke: P.shirtRim,
      w: 1.35,
      opacity: 0.45,
    });
    out.push(...sculptedHand(perspEl, wr, skinFill, P, handStyle === "grip" ? "grip_front" : handStyle, facing));
    return out;
  }

  // Standard planar anatomical arm
  out.push(...sculptedSegment(sh, el, 6.2, 4.9, 1.3, 0.9, 0.44, skinFill, P.outline, 0.8, true));
  out.push({ k: "circle", cx: f1(el.x), cy: f1(el.y), r: 4.8, fill: skinFill });
  out.push(...sculptedSegment(el, wr, 4.7, 3.1, 1.2, 0.7, 0.32, skinFill, P.outline, 0.8, true));
  if (isNear && faLen > 14) {
    const u = unit(sub(wr, el));
    const n = perp(u);
    out.push(line(
      add(lerpPt(el, wr, 0.18), mul(n, -1.6)),
      add(lerpPt(el, wr, 0.72), mul(n, -1.1)),
      P.skinHi, 1.2, 0.35,
    ));
  }
  out.push(...limbGarmentCuff(sh, el, 0.42, 7.6, 6.9, shirtFill, P.shirtRim, P.outline));
  out.push(...sculptedHand(el, wr, skinFill, P, handStyle, facing));
  return out;
}

type FootStyle =
  | { kind: "front" }
  | { kind: "planted"; surfaceY: number }
  | { kind: "stride"; surfaceY: number }
  | { kind: "toe_tuck"; surfaceY: number }
  | { kind: "dorsum_down"; surfaceY: number }
  | { kind: "supine" };

/**
 * Context-aware athletic training sneaker:
 * - "front": symmetrical front-view sneaker on GROUND_Y
 * - "planted": flat horizontal outsole flush on GROUND_Y or MAT_TOP
 * - "stride": dynamic heel/toe pitch (walk_zone2, doorway rear heel lift) clamped to GROUND_Y
 * - "toe_tuck": flexed forefoot & toes planted flat on surface, heel/sole angled back (plank, lunge rear foot)
 * - "dorsum_down": relaxed kneeling/resting foot with instep/laces down on mat/bench and white sole facing up
 * - "supine": shin-aligned sneaker orientation for dead_bug tabletop & extended legs
 */
function sculptedShoe(
  knee: Pt,
  ankle: Pt,
  toe: Pt,
  upper: string,
  P: Palette,
  style: FootStyle,
  facing: 1 | -1 | 0,
): Prim[] {
  if (style.kind === "front") {
    const cx = ankle.x;
    const baseY = GROUND_Y;
    const upperD = [
      `M ${f1(cx - 7.8)} ${f1(baseY - 3.0)}`,
      `C ${f1(cx - 8.2)} ${f1(baseY - 9.5)} ${f1(cx - 4.2)} ${f1(baseY - 12.2)} ${f1(cx)} ${f1(baseY - 12.2)}`,
      `C ${f1(cx + 4.2)} ${f1(baseY - 12.2)} ${f1(cx + 8.2)} ${f1(baseY - 9.5)} ${f1(cx + 7.8)} ${f1(baseY - 3.0)}`,
      "Z",
    ].join(" ");
    const soleD = [
      `M ${f1(cx - 8.4)} ${f1(baseY - 3.4)}`,
      `Q ${f1(cx)} ${f1(baseY - 2.6)} ${f1(cx + 8.4)} ${f1(baseY - 3.4)}`,
      `L ${f1(cx + 8.0)} ${f1(baseY)}`,
      `L ${f1(cx - 8.0)} ${f1(baseY)}`,
      "Z",
    ].join(" ");
    return [
      { k: "path", d: upperD, fill: upper, stroke: P.outline, w: 0.85, join: "round" },
      line({ x: cx - 3.0, y: baseY - 8.2 }, { x: cx + 3.0, y: baseY - 8.2 }, P.sole, 1.3, 0.8),
      line({ x: cx - 2.6, y: baseY - 6.0 }, { x: cx + 2.6, y: baseY - 6.0 }, P.sole, 1.2, 0.7),
      { k: "path", d: soleD, fill: P.sole, stroke: P.soleEdge, w: 0.7, join: "round" },
    ];
  }

  if (style.kind === "planted") {
    const baseY = style.surfaceY;
    const s = Math.abs(toe.x - ankle.x) > 1.5
      ? (toe.x >= ankle.x ? 1 : -1)
      : (facing === -1 ? -1 : 1);
    const footLen = Math.max(17.5, Math.min(22.0, Math.abs(toe.x - ankle.x) + 2.4));
    const heelX = ankle.x - s * 6.0;
    const frontX = ankle.x + s * footLen;
    const soleTopY = baseY - 2.8;
    const collarY = Math.min(ankle.y - 0.8, baseY - 8.6);
    const instepX = ankle.x + s * 4.8;
    const instepY = Math.min(collarY + 0.4, baseY - 8.2);
    const toeTopY = baseY - 5.4;

    const upperD = [
      `M ${f1(heelX)} ${f1(soleTopY)}`,
      `Q ${f1(heelX - s * 1.4)} ${f1((soleTopY + collarY) / 2)} ${f1(ankle.x - s * 4.8)} ${f1(collarY)}`,
      `Q ${f1(ankle.x)} ${f1(collarY + 1.4)} ${f1(instepX)} ${f1(instepY)}`,
      `C ${f1(instepX + s * 5.2)} ${f1(instepY + 1.4)} ${f1(frontX - s * 4.5)} ${f1(toeTopY - 0.8)} ${f1(frontX - s * 0.8)} ${f1(toeTopY)}`,
      `Q ${f1(frontX + s * 1.4)} ${f1(toeTopY + 1.2)} ${f1(frontX)} ${f1(soleTopY)}`,
      "Z",
    ].join(" ");
    const soleD = [
      `M ${f1(heelX - s * 0.5)} ${f1(soleTopY)}`,
      `L ${f1(frontX + s * 0.4)} ${f1(soleTopY)}`,
      `Q ${f1(frontX + s * 0.8)} ${f1(baseY)} ${f1(frontX - s * 0.8)} ${f1(baseY)}`,
      `L ${f1(heelX - s * 0.2)} ${f1(baseY)}`,
      `Q ${f1(heelX - s * 1.0)} ${f1(baseY - 1.2)} ${f1(heelX - s * 0.5)} ${f1(soleTopY)}`,
      "Z",
    ].join(" ");
    return [
      { k: "path", d: upperD, fill: upper, stroke: P.outline, w: 0.85, join: "round" },
      line(
        { x: ankle.x - s * 0.5, y: soleTopY - 3.4 },
        { x: ankle.x + s * 8.5, y: soleTopY - 1.8 },
        P.sole, 1.45, 0.72,
      ),
      { k: "path", d: soleD, fill: P.sole, stroke: P.soleEdge, w: 0.7, join: "round" },
    ];
  }

  if (style.kind === "toe_tuck") {
    // Flexed forefoot + toes planted flat on surfaceY; heel & main outsole angled up-back.
    // s = direction the flexed toes point along surfaceY (always under the shin toward knee.x).
    const baseY = style.surfaceY;
    const s = knee.x < ankle.x ? -1 : 1;
    const ankY = Math.min(ankle.y, baseY - 10.5);
    const ballX = ankle.x + s * 1.4;
    const tipX = ballX + s * 10.2;
    const heelX = ankle.x - s * 5.8;
    const heelY = Math.min(ankY - 2.6, baseY - 14.5);
    const collarFrontX = ankle.x + s * 3.8;
    const collarFrontY = ankY + 1.0;
    const creaseX = ballX + s * 3.2;
    const creaseY = baseY - 5.8;

    const upperD = [
      // Start at heel sole corner -> go up around ankle collar -> down instep -> forefoot crease -> flexed toe cap -> ball sole
      `M ${f1(heelX)} ${f1(heelY + 2.2)}`,
      `Q ${f1(heelX + s * 1.6)} ${f1(heelY - 1.2)} ${f1(ankle.x - s * 1.2)} ${f1(ankY - 2.4)}`,
      `Q ${f1(ankle.x + s * 2.0)} ${f1(ankY - 1.0)} ${f1(collarFrontX)} ${f1(collarFrontY)}`,
      `Q ${f1(collarFrontX + s * 0.4)} ${f1((collarFrontY + creaseY) / 2)} ${f1(creaseX)} ${f1(creaseY)}`,
      `Q ${f1(tipX - s * 1.6)} ${f1(baseY - 5.8)} ${f1(tipX)} ${f1(baseY - 2.4)}`,
      `L ${f1(ballX - s * 1.6)} ${f1(baseY - 2.4)}`,
      `Q ${f1((heelX + ballX) / 2 - s * 1.0)} ${f1((heelY + baseY) / 2)} ${f1(heelX)} ${f1(heelY + 2.2)}`,
      "Z",
    ].join(" ");

    // Continuous L-flexed rubber outsole wrapping heel -> midfoot -> planted toe box on surfaceY
    const soleD = [
      `M ${f1(heelX)} ${f1(heelY + 2.2)}`,
      `Q ${f1((heelX + ballX) / 2 - s * 1.0)} ${f1((heelY + baseY) / 2)} ${f1(ballX - s * 1.6)} ${f1(baseY - 2.4)}`,
      `L ${f1(tipX)} ${f1(baseY - 2.4)}`,
      `Q ${f1(tipX + s * 0.8)} ${f1(baseY)} ${f1(tipX - s * 1.0)} ${f1(baseY)}`,
      `L ${f1(ballX - s * 2.8)} ${f1(baseY)}`,
      `Q ${f1((heelX + ballX) / 2 - s * 3.6)} ${f1((heelY + baseY) / 2 + 1.2)} ${f1(heelX - s * 2.5)} ${f1(heelY + 3.0)}`,
      "Z",
    ].join(" ");

    return [
      { k: "path", d: upperD, fill: upper, stroke: P.outline, w: 0.85, join: "round" },
      line(
        { x: ankle.x - s * 1.6, y: ankY + 1.8 },
        { x: ballX + s * 0.8, y: baseY - 5.0 },
        P.sole, 1.35, 0.72,
      ),
      { k: "path", d: soleD, fill: P.sole, stroke: P.soleEdge, w: 0.7, join: "round" },
    ];
  }

  if (style.kind === "dorsum_down") {
    // Relaxed kneeling / bench-resting foot: instep/laces rest along surfaceY (+y),
    // while heel cup & white rubber outsole face UPWARD (-y).
    const baseY = style.surfaceY;
    const s = ankle.x <= knee.x ? -1 : 1;
    const ankX = ankle.x;
    const collarX = ankX - s * 2.8;
    const heelX = ankX - s * 1.0;
    const heelSoleY = baseY - 10.6;
    const tipX = ankX + s * 18.0;
    const dorsumY = baseY - 0.3;

    const upperD = [
      // Collar at shin side -> dorsum/laces resting along surfaceY -> pointed toe -> upper sole seam -> heel
      `M ${f1(collarX)} ${f1(baseY - 7.8)}`,
      `Q ${f1(ankX + s * 1.0)} ${f1(dorsumY - 0.4)} ${f1(ankX + s * 5.2)} ${f1(dorsumY)}`,
      `L ${f1(tipX - s * 2.2)} ${f1(dorsumY)}`,
      `Q ${f1(tipX + s * 0.8)} ${f1(dorsumY - 0.6)} ${f1(tipX)} ${f1(baseY - 2.8)}`,
      `Q ${f1(ankX + s * 8.5)} ${f1(baseY - 6.8)} ${f1(heelX)} ${f1(heelSoleY + 2.4)}`,
      `Q ${f1(collarX - s * 0.6)} ${f1(baseY - 8.8)} ${f1(collarX)} ${f1(baseY - 7.8)}`,
      "Z",
    ].join(" ");

    // White rubber outsole facing UPWARD along top-posterior contour
    const soleD = [
      `M ${f1(heelX)} ${f1(heelSoleY + 2.4)}`,
      `Q ${f1(ankX + s * 8.5)} ${f1(baseY - 6.8)} ${f1(tipX)} ${f1(baseY - 2.8)}`,
      `Q ${f1(tipX + s * 0.4)} ${f1(baseY - 4.8)} ${f1(tipX - s * 1.4)} ${f1(baseY - 5.2)}`,
      `Q ${f1(ankX + s * 8.0)} ${f1(baseY - 9.4)} ${f1(heelX - s * 0.6)} ${f1(heelSoleY)}`,
      "Z",
    ].join(" ");

    return [
      { k: "path", d: upperD, fill: upper, stroke: P.outline, w: 0.85, join: "round" },
      line(
        { x: ankX + s * 2.4, y: baseY - 4.6 },
        { x: ankX + s * 10.6, y: baseY - 3.6 },
        P.sole, 1.35, 0.72,
      ),
      { k: "path", d: soleD, fill: P.sole, stroke: P.soleEdge, w: 0.7, join: "round" },
    ];
  }

  // "stride" or "supine": oriented along ankle -> toe with anatomically true plantar normal
  const rawDir = sub(toe, ankle);
  const dir = len(rawDir) > 1 ? unit(rawDir) : { x: facing === -1 ? -1 : 1, y: 0 };
  const n = perp(dir);
  let down: Pt;
  if (style.kind === "supine") {
    // Plantar sole always faces along +shinDir (away from knee), laces face toward knee!
    const shinDir = unit(sub(ankle, knee));
    down = dot(n, shinDir) >= 0 ? n : mul(n, -1);
  } else {
    down = n.y >= 0 ? n : mul(n, -1);
  }

  let heel = style.kind === "supine"
    ? sub(sub(ankle, mul(dir, 3.8)), mul(down, 1.4))
    : sub(ankle, mul(dir, STRIDE_SHOE.heelOverhang));
  let front = add(toe, mul(dir, STRIDE_SHOE.toeOverhang));

  if (style.kind === "stride") {
    // Prevent pitched outsole from penetrating below surfaceY
    const lowest = strideSoleY(heel.y, front.y, down.y);
    if (lowest > style.surfaceY) {
      const lift = lowest - style.surfaceY;
      heel = { x: heel.x, y: heel.y - lift };
      front = { x: front.x, y: front.y - lift };
    }
  }

  const collarBack = sub(heel, mul(down, 5.0));
  const instep = sub(add(heel, mul(dir, 9.8)), mul(down, 6.0));
  const toeTop = sub(front, mul(down, 2.5));
  const botH = add(heel, mul(down, 3.6));
  const botM = add(mid(heel, front), mul(down, 3.4));
  const botF = add(front, mul(down, 3.4));
  const soleHeel = add(heel, mul(down, STRIDE_SHOE.heelSoleDepth));
  const soleToe = add(front, mul(down, STRIDE_SHOE.toeSoleDepth));

  const upperD = [
    `M ${f1(botH.x)} ${f1(botH.y)}`,
    `Q ${f1(heel.x - dir.x * 1.4)} ${f1(heel.y - dir.y * 1.4)} ${f1(collarBack.x)} ${f1(collarBack.y)}`,
    `Q ${f1(lerpPt(collarBack, instep, 0.48).x + down.x * 1.2)} ${f1(lerpPt(collarBack, instep, 0.48).y + down.y * 1.2)} ${f1(instep.x)} ${f1(instep.y)}`,
    `C ${f1(instep.x + dir.x * 5)} ${f1(instep.y + dir.y * 5 + down.y * 1.2)} ${f1(toeTop.x - dir.x * 4)} ${f1(toeTop.y - dir.y * 4 - down.y * 1.0)} ${f1(toeTop.x)} ${f1(toeTop.y)}`,
    `Q ${f1(front.x + dir.x * 1.3)} ${f1(front.y + dir.y * 1.3)} ${f1(botF.x)} ${f1(botF.y)}`,
    `Q ${f1(botM.x)} ${f1(botM.y)} ${f1(botH.x)} ${f1(botH.y)}`,
    "Z",
  ].join(" ");
  const soleD = [
    `M ${f1(botH.x)} ${f1(botH.y)}`,
    `Q ${f1(botM.x)} ${f1(botM.y)} ${f1(botF.x)} ${f1(botF.y)}`,
    `L ${f1(soleToe.x)} ${f1(soleToe.y)}`,
    `Q ${f1(botM.x + down.x * 2.4)} ${f1(botM.y + down.y * 2.4)} ${f1(soleHeel.x)} ${f1(soleHeel.y)}`,
    "Z",
  ].join(" ");
  const stripeA = add(heel, add(mul(dir, 5.2), mul(down, 0.2)));
  const stripeB = add(heel, add(mul(dir, 13.8), mul(down, 1.3)));
  return [
    { k: "path", d: upperD, fill: upper, stroke: P.outline, w: 0.85, join: "round" },
    line(stripeA, stripeB, P.sole, 1.45, 0.72),
    { k: "path", d: soleD, fill: P.sole, stroke: P.soleEdge, w: 0.7, join: "round" },
  ];
}

function footStyleFor(id: string, isNear: boolean, kn: Pt, an: Pt, toe: Pt, view: "side" | "front"): FootStyle {
  if (view === "front") return { kind: "front" };
  if (id === WALK_ID) return { kind: "stride", surfaceY: GROUND_Y };
  if (id === "dead_bug") return { kind: "supine" };
  if (id === "glute_bridge") return { kind: "planted", surfaceY: MAT_TOP };
  if (id === "posterior_tilt_plank") return { kind: "toe_tuck", surfaceY: MAT_TOP };
  if (id === "half_kneeling_hip_flexor") {
    if (isNear) return { kind: "planted", surfaceY: MAT_TOP };
    // Auto-support both dorsum-down horizontal foot AND tucked-toe rear foot
    const tucked = an.y < 188.5 && toe.y >= 194.5;
    return tucked ? { kind: "toe_tuck", surfaceY: MAT_TOP } : { kind: "dorsum_down", surfaceY: MAT_TOP };
  }
  if (id === "one_arm_row") {
    return isNear
      ? { kind: "planted", surfaceY: GROUND_Y }
      : { kind: "dorsum_down", surfaceY: BENCH_TOP };
  }
  if (id === "reverse_lunge") {
    if (isNear) return { kind: "planted", surfaceY: GROUND_Y };
    // Smoothly transition rear foot from standing planted -> flexed toe-tuck as leg steps behind knee
    return kn.x - an.x >= 9
      ? { kind: "toe_tuck", surfaceY: GROUND_Y }
      : { kind: "planted", surfaceY: GROUND_Y };
  }
  if (id === "doorway_chest_stretch" && !isNear && an.y < 203.2) {
    return { kind: "stride", surfaceY: GROUND_Y };
  }
  return { kind: "planted", surfaceY: GROUND_Y };
}

/**
 * Full anatomical leg: quadriceps/hamstring thigh + seamless knee + sculpted
 * gastrocnemius calf tapering to slender ankle + fitted mid-thigh athletic
 * shorts leg + context-aware athletic sneaker.
 */
function drawAnatomicalLeg(
  id: string,
  hip: Pt, kn: Pt, an: Pt, toe: Pt,
  skinFill: string, shortsFill: string, shoeFill: string,
  P: Palette,
  view: "side" | "front",
  facing: 1 | -1 | 0,
  isNear: boolean,
  sideSign: 1 | -1,
): Prim[] {
  const out: Prim[] = [];
  const thighDir = unit(sub(kn, hip));
  const thighN = perp(thighDir);
  const shinDir = unit(sub(an, kn));
  const shinN = perp(shinDir);

  // Determine true anatomical anterior (quad/tibia) vs posterior (hamstring/calf) side
  // using the knee-flexion bisector (hamstring & calf always lie on the concave inside of knee flexion).
  let frontIsLeft = true;
  let calfIsLeft = false;
  if (view === "front") {
    frontIsLeft = sideSign > 0;
    calfIsLeft = sideSign < 0;
  } else {
    const toHip = unit(sub(hip, kn));
    const kneeInside = add(toHip, shinDir); // points into concave popliteal/calf side when knee is bent
    const crossKnee = Math.abs(thighDir.x * shinDir.y - thighDir.y * shinDir.x);
    if (crossKnee > 0.18 && len(kneeInside) > 0.25) {
      frontIsLeft = dot(thighN, kneeInside) < 0;
      calfIsLeft = dot(shinN, kneeInside) > 0;
    } else {
      const antVec: Pt =
        id === "dead_bug" || id === "glute_bridge"
          ? { x: 0, y: -1 }
          : id === "posterior_tilt_plank"
            ? { x: 0, y: 1 }
            : { x: facing === -1 ? -1 : 1, y: 0 };
      frontIsLeft = dot(thighN, antVec) >= 0;
      calfIsLeft = dot(shinN, antVec) < 0;
    }
  }

  const quadBulge = frontIsLeft ? 2.6 : 1.5;
  const hamBulge = frontIsLeft ? 1.5 : 2.6;

  out.push(...sculptedSegment(hip, kn, 9.4, 6.2, quadBulge, hamBulge, 0.42, skinFill, P.outline, 0.85, true));
  out.push({ k: "circle", cx: f1(kn.x), cy: f1(kn.y), r: 6.1, fill: skinFill });

  const shinL = view === "front" ? 1.6 : (calfIsLeft ? 3.2 : 0.4);
  const shinR = view === "front" ? 1.6 : (calfIsLeft ? 0.4 : 3.2);
  out.push(...sculptedSegment(kn, an, 5.9, 3.6, shinL, shinR, 0.34, skinFill, P.outline, 0.85, true));

  if (isNear && view === "side") {
    const calfSide = calfIsLeft ? 1 : -1;
    out.push(line(
      add(lerpPt(kn, an, 0.22), mul(shinN, calfSide * 2.8)),
      add(lerpPt(kn, an, 0.56), mul(shinN, calfSide * 1.4)),
      P.skinShade, 1.15, 0.36,
    ));
  }

  out.push(...limbGarmentCuff(hip, kn, 0.46, 10.6, 8.9, shortsFill, P.shortsRim, P.outline));

  const sockTop = lerpPt(kn, an, 0.86);
  out.push(...sculptedSegment(sockTop, an, 3.8, 3.6, 0.2, 0.2, 0.5, P.sole, P.soleEdge, 0.5));

  const fStyle = footStyleFor(id, isNear, kn, an, toe, view);
  out.push(...sculptedShoe(kn, an, toe, shoeFill, P, fStyle, facing));
  return out;
}

/** Realistic knurled metallic dumbbell centered at wrist. */
function dumbbell(at: Pt, angle: number, P: Palette): Prim[] {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const nx = -uy;
  const ny = ux;
  const barA = { x: at.x - ux * 11, y: at.y - uy * 11 };
  const barB = { x: at.x + ux * 11, y: at.y + uy * 11 };
  const plate = (offset: number): Prim[] => {
    const cx = at.x + ux * offset;
    const cy = at.y + uy * offset;
    const p1 = { x: cx - ux * 3.8 - nx * 8.2, y: cy - uy * 3.8 - ny * 8.2 };
    const p2 = { x: cx + ux * 3.8 - nx * 8.2, y: cy + uy * 3.8 - ny * 8.2 };
    const p3 = { x: cx + ux * 3.8 + nx * 8.2, y: cy + uy * 3.8 + ny * 8.2 };
    const p4 = { x: cx - ux * 3.8 + nx * 8.2, y: cy - uy * 3.8 + ny * 8.2 };
    const d = `M ${f1(p1.x)} ${f1(p1.y)} L ${f1(p2.x)} ${f1(p2.y)} L ${f1(p3.x)} ${f1(p3.y)} L ${f1(p4.x)} ${f1(p4.y)} Z`;
    const hiA = { x: cx - nx * 5.2, y: cy - ny * 5.2 };
    const hiB = { x: cx + nx * 2.5, y: cy + ny * 2.5 };
    return [
      { k: "path", d, fill: "url(#pc_iron)", stroke: P.outline, w: 0.9, join: "round" },
      line(hiA, hiB, P.dumbbellHi, 1.4, 0.7),
    ];
  };
  return [
    line(barA, barB, P.dumbbellBar, 4.2),
    ...plate(-9.2),
    ...plate(9.2),
  ];
}

/** Sleek curved or straight dashed motion guide arrow. */
function motionArrow(from: Pt, to: Pt, opacity: number, P: Palette, ctrl?: Pt): Prim[] {
  if (opacity <= 0.04) return [];
  const d = ctrl
    ? `M ${f1(from.x)} ${f1(from.y)} Q ${f1(ctrl.x)} ${f1(ctrl.y)} ${f1(to.x)} ${f1(to.y)}`
    : `M ${f1(from.x)} ${f1(from.y)} L ${f1(to.x)} ${f1(to.y)}`;
  const tangentRef = ctrl ?? from;
  const ang = Math.atan2(to.y - tangentRef.y, to.x - tangentRef.x);
  const headLen = 9.0;
  const p1 = { x: to.x - headLen * Math.cos(ang - 0.50), y: to.y - headLen * Math.sin(ang - 0.50) };
  const p2 = { x: to.x - headLen * Math.cos(ang + 0.50), y: to.y - headLen * Math.sin(ang + 0.50) };
  return [
    {
      k: "path", d, fill: "none", stroke: P.arrow, w: 2.8,
      opacity, dash: "5 4", join: "round",
    },
    {
      k: "path",
      d: `M ${f1(to.x)} ${f1(to.y)} L ${f1(p1.x)} ${f1(p1.y)} L ${f1(p2.x)} ${f1(p2.y)} Z`,
      fill: P.arrow, opacity, join: "round",
    },
  ];
}

/** Crisp 90-degree joint angle coaching bracket (`∟`) between segments vertex->ptA and vertex->ptB. */
function rightAngleMarker(
  vertex: Pt,
  ptA: Pt,
  ptB: Pt,
  size: number,
  P: Palette,
  opacity = 0.76,
): Prim[] {
  if (opacity <= 0.04) return [];
  const uA = unit(sub(ptA, vertex));
  const uB = unit(sub(ptB, vertex));
  const a = add(vertex, mul(uA, size));
  const b = add(vertex, mul(uB, size));
  const c = add(vertex, add(mul(uA, size), mul(uB, size)));
  const fillD = `M ${f1(vertex.x)} ${f1(vertex.y)} L ${f1(a.x)} ${f1(a.y)} L ${f1(c.x)} ${f1(c.y)} L ${f1(b.x)} ${f1(b.y)} Z`;
  const strokeD = `M ${f1(a.x)} ${f1(a.y)} L ${f1(c.x)} ${f1(c.y)} L ${f1(b.x)} ${f1(b.y)}`;
  return [
    { k: "path", d: fillD, fill: P.guideSoft, opacity: opacity * 0.9, join: "miter" },
    { k: "path", d: strokeD, fill: "none", stroke: P.guide, w: 1.55, opacity, join: "miter" },
  ];
}

/** Curved coaching cue arc with miniature arrowhead (e.g. posterior pelvic tilt / tuck). */
function guideArcArrow(from: Pt, ctrl: Pt, to: Pt, P: Palette, opacity = 0.78): Prim[] {
  if (opacity <= 0.04) return [];
  const d = `M ${f1(from.x)} ${f1(from.y)} Q ${f1(ctrl.x)} ${f1(ctrl.y)} ${f1(to.x)} ${f1(to.y)}`;
  const ang = Math.atan2(to.y - ctrl.y, to.x - ctrl.x);
  const hl = 5.8;
  const p1 = { x: to.x - hl * Math.cos(ang - 0.52), y: to.y - hl * Math.sin(ang - 0.52) };
  const p2 = { x: to.x - hl * Math.cos(ang + 0.52), y: to.y - hl * Math.sin(ang + 0.52) };
  return [
    { k: "path", d, fill: "none", stroke: P.guide, w: 1.7, opacity, join: "round" },
    { k: "path", d: `M ${f1(to.x)} ${f1(to.y)} L ${f1(p1.x)} ${f1(p1.y)} L ${f1(p2.x)} ${f1(p2.y)} Z`, fill: P.guide, opacity, join: "round" },
  ];
}

function yogaMat(P: Palette, kneePadX?: number): Prim[] {
  const out: Prim[] = [
    { k: "rect", x: 26, y: MAT_TOP, w: 268, h: 12, rx: 6, fill: P.matSide, stroke: P.outline, sw: 0.8 },
    { k: "rect", x: 26, y: MAT_TOP, w: 268, h: 7, rx: 4, fill: "url(#pc_mat)" },
    { k: "circle", cx: 31, cy: MAT_TOP + 6, r: 5.8, fill: P.matTop, stroke: P.matSide, sw: 1.5 },
    { k: "circle", cx: 31, cy: MAT_TOP + 6, r: 2.2, fill: P.matSide },
  ];
  if (kneePadX !== undefined) {
    out.push({
      k: "rect", x: f1(kneePadX - 13), y: MAT_TOP - 4, w: 26, h: 6, rx: 3,
      fill: P.matPad, stroke: P.matSide, sw: 0.8,
    });
  }
  return out;
}

function props(id: string, frame: PoseFrame, P: Palette): Prim[] {
  const out: Prim[] = [];
  const j = frame.joints;
  switch (id) {
    case "doorway_chest_stretch":
      // 3/4 doorway architecture: recess + far jamb + lintel + near jamb post at x=JAMB_X
      out.push({ k: "rect", x: JAMB_X + 8, y: 18, w: 70, h: GROUND_Y - 18, rx: 2, fill: P.propRecess });
      out.push({ k: "rect", x: JAMB_X + 72, y: 18, w: 12, h: GROUND_Y - 18, rx: 2, fill: P.prop, stroke: P.outline, sw: 0.9 });
      out.push({ k: "rect", x: JAMB_X, y: 18, w: 12, h: GROUND_Y - 18, rx: 2, fill: P.prop, stroke: P.outline, sw: 0.9 });
      out.push({ k: "rect", x: JAMB_X + 8, y: 18, w: 4, h: GROUND_Y - 18, rx: 1, fill: P.propDark, opacity: 0.45 });
      out.push({ k: "rect", x: JAMB_X - 8, y: 10, w: 100, h: 12, rx: 3, fill: P.propDark, stroke: P.outline, sw: 0.9 });
      break;
    case "wall_angels":
      out.push({ k: "rect", x: 68, y: 16, w: 184, h: GROUND_Y - 16, rx: 10, fill: P.propLight, stroke: P.prop, sw: 1.2 });
      out.push({ k: "rect", x: 68, y: GROUND_Y - 11, w: 184, h: 11, rx: 2, fill: P.prop });
      break;
    case "chin_tucks":
      out.push({ k: "rect", x: 102, y: 16, w: 24, h: GROUND_Y - 16, rx: 3, fill: P.propLight, stroke: P.prop, sw: 1 });
      out.push({ k: "rect", x: 122, y: 16, w: 6, h: GROUND_Y - 16, rx: 2, fill: P.prop });
      out.push({ k: "rect", x: 102, y: GROUND_Y - 11, w: 26, h: 11, rx: 2, fill: P.propDark });
      break;
    case "half_kneeling_hip_flexor":
      out.push(...yogaMat(P, j.knR.x));
      break;
    case "dead_bug":
    case "glute_bridge":
    case "posterior_tilt_plank":
      out.push(...yogaMat(P));
      break;
    case "one_arm_row":
      // Padded gym bench (top y = 166, wide enough to cleanly support hand + resting knee/shin/instep)
      out.push(line({ x: 78, y: 175 }, { x: 70, y: GROUND_Y }, P.propDark, 6.0));
      out.push(line({ x: 186, y: 175 }, { x: 194, y: GROUND_Y }, P.propDark, 6.0));
      out.push(line({ x: 74, y: 198 }, { x: 190, y: 198 }, P.prop, 3.5));
      out.push({ k: "rect", x: 64, y: BENCH_TOP, w: 138, h: 10, rx: 4.5, fill: P.propDark, stroke: P.outline, sw: 0.9 });
      out.push({ k: "rect", x: 66, y: BENCH_TOP, w: 134, h: 4.5, rx: 2.5, fill: P.prop });
      break;
    case WALK_ID: {
      const shift = (frame.extras.strideT ?? 0) * 60;
      for (let i = 0; i < 6; i++) {
        const rawX = 18 + i * 58 - shift;
        const x = rawX < -10 ? rawX + 348 : rawX;
        out.push(line({ x, y: GROUND_Y + 9 }, { x: x + 28, y: GROUND_Y + 9 }, P.propDark, 3.0, 0.45));
      }
      out.push(line({ x: 108, y: 66 }, { x: 128, y: 66 }, P.guide, 2.0, 0.26));
      out.push(line({ x: 98, y: 82 }, { x: 124, y: 82 }, P.guide, 1.8, 0.20));
      out.push(line({ x: 112, y: 98 }, { x: 128, y: 98 }, P.guide, 1.6, 0.16));
      break;
    }
    default:
      break;
  }
  return out;
}

function sideTorsoNormals(id: string, shMid: Pt, hipMid: Pt, facing: 1 | -1 | 0): { spine: Pt; frontNormal: Pt } {
  const spine = unit(sub(shMid, hipMid));
  let frontNormal = perp(spine);
  if (id === "dead_bug" || id === "glute_bridge") {
    if (frontNormal.y > 0) frontNormal = mul(frontNormal, -1);
  } else if (id === "posterior_tilt_plank" || id === "one_arm_row") {
    if (frontNormal.y < 0) frontNormal = mul(frontNormal, -1);
  } else if (facing !== 0) {
    if (frontNormal.x * facing < 0) frontNormal = mul(frontNormal, -1);
  }
  return { spine, frontNormal };
}

/** Sculpted athletic torso (pectoral/waist taper, fitted tee, tailored shorts, anatomical neck). */
function sculptedTorso(
  id: string, j: Joints, view: "side" | "front", facing: 1 | -1 | 0, extras: Record<string, number>, P: Palette,
): Prim[] {
  const out: Prim[] = [];
  const shMid = mid(j.shL, j.shR);
  const hipMid = j.pelvis;

  if (view === "front") {
    const shHalf = Math.abs(j.shR.x - j.shL.x) / 2 + 2.5;
    const chestHalf = shHalf - 1.5;
    const waistHalf = 16.5;
    const hipHalf = 19.5;
    const yTop = shMid.y - 6;
    const yChest = lerpPt(shMid, hipMid, 0.32).y;
    const yWaist = lerpPt(shMid, hipMid, 0.72).y;
    const yHem = hipMid.y + 1.5;

    const neckTopY = j.head.y + 4;
    const neckD = [
      `M ${f1(shMid.x - 13)} ${f1(yTop + 2)}`,
      `Q ${f1(shMid.x - 6.2)} ${f1(j.neck.y + 3)} ${f1(j.neck.x - 5.2)} ${f1(neckTopY)}`,
      `L ${f1(j.neck.x + 5.2)} ${f1(neckTopY)}`,
      `Q ${f1(shMid.x + 6.2)} ${f1(j.neck.y + 3)} ${f1(shMid.x + 13)} ${f1(yTop + 2)}`,
      "Z",
    ].join(" ");
    out.push({ k: "path", d: neckD, fill: P.skin, stroke: P.outline, w: 0.75, join: "round" });

    const shortsD = [
      `M ${f1(hipMid.x - hipHalf)} ${f1(yHem - 2)}`,
      `L ${f1(hipMid.x + hipHalf)} ${f1(yHem - 2)}`,
      `L ${f1(hipMid.x + hipHalf + 1.5)} ${f1(hipMid.y + 16)}`,
      `L ${f1(hipMid.x + 2.2)} ${f1(hipMid.y + 16)}`,
      `L ${f1(hipMid.x)} ${f1(hipMid.y + 11.5)}`,
      `L ${f1(hipMid.x - 2.2)} ${f1(hipMid.y + 16)}`,
      `L ${f1(hipMid.x - hipHalf - 1.5)} ${f1(hipMid.y + 16)}`,
      "Z",
    ].join(" ");
    out.push({ k: "path", d: shortsD, fill: P.shorts, stroke: P.outline, w: 0.9, join: "round" });
    out.push(line({ x: hipMid.x - hipHalf + 1, y: yHem + 0.5 }, { x: hipMid.x + hipHalf - 1, y: yHem + 0.5 }, P.shortsRim, 2.2, 0.5));

    const shirtD = [
      `M ${f1(shMid.x - shHalf)} ${f1(yTop + 8)}`,
      `C ${f1(shMid.x - shHalf + 3)} ${f1(yTop - 2)} ${f1(shMid.x - 13)} ${f1(yTop - 3)} ${f1(shMid.x - 9)} ${f1(yTop - 1.5)}`,
      `Q ${f1(shMid.x)} ${f1(yTop + 6.5)} ${f1(shMid.x + 9)} ${f1(yTop - 1.5)}`,
      `C ${f1(shMid.x + 13)} ${f1(yTop - 3)} ${f1(shMid.x + shHalf - 3)} ${f1(yTop - 2)} ${f1(shMid.x + shHalf)} ${f1(yTop + 8)}`,
      `C ${f1(shMid.x + chestHalf)} ${f1(yChest)} ${f1(shMid.x + waistHalf + 2)} ${f1(yWaist)} ${f1(hipMid.x + waistHalf + 1.2)} ${f1(yHem)}`,
      `Q ${f1(hipMid.x)} ${f1(yHem + 2.4)} ${f1(hipMid.x - waistHalf - 1.2)} ${f1(yHem)}`,
      `C ${f1(shMid.x - waistHalf - 2)} ${f1(yWaist)} ${f1(shMid.x - chestHalf)} ${f1(yChest)} ${f1(shMid.x - shHalf)} ${f1(yTop + 8)}`,
      "Z",
    ].join(" ");
    out.push({ k: "path", d: shirtD, fill: P.shirt, stroke: P.outline, w: 0.95, join: "round" });

    out.push({
      k: "path",
      d: `M ${f1(shMid.x - 8.8)} ${f1(yTop - 0.5)} Q ${f1(shMid.x)} ${f1(yTop + 7.2)} ${f1(shMid.x + 8.8)} ${f1(yTop - 0.5)}`,
      fill: "none", stroke: P.shirtRim, w: 2.0, opacity: 0.52,
    });
    out.push({
      k: "path",
      d: `M ${f1(shMid.x - 14)} ${f1(yChest + 2)} Q ${f1(shMid.x - 6)} ${f1(yChest + 6)} ${f1(shMid.x - 1.5)} ${f1(yChest + 2)}`,
      fill: "none", stroke: P.shirtRim, w: 1.2, opacity: 0.28,
    });
    out.push({
      k: "path",
      d: `M ${f1(shMid.x + 14)} ${f1(yChest + 2)} Q ${f1(shMid.x + 6)} ${f1(yChest + 6)} ${f1(shMid.x + 1.5)} ${f1(yChest + 2)}`,
      fill: "none", stroke: P.shirtRim, w: 1.2, opacity: 0.28,
    });
    return out;
  }

  // Side view (standing, hinged, supine, prone, bench row)
  const { spine, frontNormal } = sideTorsoNormals(id, shMid, hipMid, facing);
  const isSupine = id === "dead_bug" || id === "glute_bridge";
  const clampMat = (pt: Pt): Pt => (isSupine ? { x: pt.x, y: Math.min(MAT_TOP - 0.2, pt.y) } : pt);

  const neckIntoHead = lerpPt(j.neck, j.head, 0.58);
  out.push(...sculptedSegment(shMid, neckIntoHead, 6.2, 5.2, 0.5, 0.5, 0.45, P.skin, P.outline, 0.75, true));

  const lumbarSag = id === "posterior_tilt_plank" ? (extras.lumbarSag ?? 0) * 3.8 : 0;
  const upperChest = add(lerpPt(hipMid, shMid, 0.78), mul(frontNormal, 11.4));
  const upperBack = clampMat(sub(lerpPt(hipMid, shMid, 0.80), mul(frontNormal, 9.8)));
  const bellyDepth = id === "stomach_vacuum"
    ? 1.5 + (extras.belly ?? 10) * 0.65
    : 8.6 + lumbarSag * 0.7;
  const waistFront = add(lerpPt(hipMid, shMid, 0.36), mul(frontNormal, bellyDepth));
  // For dead_bug, lumbar spine presses flush against MAT_TOP (zero gap under lower back!)
  const rawLowerBack = sub(lerpPt(hipMid, shMid, 0.42), mul(frontNormal, id === "dead_bug" ? 9.6 : 7.6 - lumbarSag));
  const lowerBack = clampMat(rawLowerBack);
  const midBack = clampMat(sub(lerpPt(hipMid, shMid, 0.65), mul(frontNormal, 10.0)));
  const hemCenter = add(hipMid, mul(spine, 6.5));
  const hemFront = add(hemCenter, mul(frontNormal, id === "stomach_vacuum" ? Math.max(7.2, bellyDepth + 1.2) : 9.2));
  const hemBack = clampMat(sub(hemCenter, mul(frontNormal, 9.6)));
  const hipFront = add(hipMid, mul(frontNormal, 8.8));
  const glutePeak = clampMat(sub(sub(hipMid, mul(spine, 3.5)), mul(frontNormal, 11.8)));
  const gluteUpper = clampMat(sub(hipMid, mul(frontNormal, 10.4)));
  const hipBase = sub(hipMid, mul(spine, 9.5));
  const hipUnder = clampMat(sub(hipBase, mul(frontNormal, 5.5)));
  const shoulderCap = add(shMid, mul(spine, 6.8));

  const hipD = [
    `M ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    `L ${f1(hemFront.x)} ${f1(hemFront.y)}`,
    `Q ${f1(hipFront.x)} ${f1(hipFront.y)} ${f1(add(hipBase, mul(frontNormal, 4.5)).x)} ${f1(add(hipBase, mul(frontNormal, 4.5)).y)}`,
    `Q ${f1(hipUnder.x)} ${f1(hipUnder.y)} ${f1(glutePeak.x)} ${f1(glutePeak.y)}`,
    `Q ${f1(gluteUpper.x)} ${f1(gluteUpper.y)} ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    "Z",
  ].join(" ");
  out.push({ k: "path", d: hipD, fill: P.shorts, stroke: P.outline, w: 0.9, join: "round" });

  const collarFront = add(shMid, add(mul(spine, 4.2), mul(frontNormal, 7.5)));
  const torsoD = [
    `M ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    `C ${f1(lowerBack.x)} ${f1(lowerBack.y)} ${f1(midBack.x)} ${f1(midBack.y)} ${f1(upperBack.x)} ${f1(upperBack.y)}`,
    `Q ${f1(shoulderCap.x)} ${f1(shoulderCap.y)} ${f1(collarFront.x)} ${f1(collarFront.y)}`,
    `C ${f1(upperChest.x)} ${f1(upperChest.y)} ${f1(waistFront.x)} ${f1(waistFront.y)} ${f1(hemFront.x)} ${f1(hemFront.y)}`,
    "Z",
  ].join(" ");
  out.push({ k: "path", d: torsoD, fill: P.shirt, stroke: P.outline, w: 0.95, join: "round" });

  const hiA = add(lerpPt(hipMid, shMid, 0.80), mul(frontNormal, 7.8));
  const hiB = add(lerpPt(hipMid, shMid, 0.36), mul(frontNormal, Math.max(2.0, bellyDepth - 3.2)));
  out.push({
    k: "path",
    d: `M ${f1(hiA.x)} ${f1(hiA.y)} Q ${f1(add(mid(hiA, hiB), mul(frontNormal, 1.5)).x)} ${f1(add(mid(hiA, hiB), mul(frontNormal, 1.5)).y)} ${f1(hiB.x)} ${f1(hiB.y)}`,
    fill: "none", stroke: P.shirtHi, w: 1.8, opacity: 0.34,
  });
  return out;
}

function sideHeadBasis(id: string, head: Pt, neck: Pt, facing: 1 | -1 | 0): { up: Pt; face: Pt } {
  const up = unit(sub(head, neck));
  let face = perp(up);
  if (id === "dead_bug" || id === "glute_bridge") {
    if (face.y > 0) face = mul(face, -1);
  } else if (id === "posterior_tilt_plank" || id === "one_arm_row") {
    if (face.y < 0) face = mul(face, -1);
  } else {
    const dirSign = facing === -1 ? -1 : 1;
    if (face.x * dirSign < 0) face = mul(face, -1);
  }
  return { up, face };
}

/** Realistic human head with sculpted profile/jawline, nose, brow, ear, and layered athletic hair. */
function sculptedHead(
  id: string, head: Pt, neck: Pt, view: "side" | "front", facing: 1 | -1 | 0, P: Palette,
): Prim[] {
  const out: Prim[] = [];
  if (view === "front") {
    out.push({ k: "ellipse", cx: f1(head.x - 11.4), cy: f1(head.y + 1.0), rx: 2.3, ry: 3.8, fill: P.skinFar, stroke: P.outline, sw: 0.7 });
    out.push({ k: "ellipse", cx: f1(head.x + 11.4), cy: f1(head.y + 1.0), rx: 2.3, ry: 3.8, fill: P.skinFar, stroke: P.outline, sw: 0.7 });
    const faceD = [
      `M ${f1(head.x)} ${f1(head.y - 14.2)}`,
      `C ${f1(head.x + 9.2)} ${f1(head.y - 14.2)} ${f1(head.x + 11.5)} ${f1(head.y - 7.5)} ${f1(head.x + 10.8)} ${f1(head.y + 0.8)}`,
      `C ${f1(head.x + 10.2)} ${f1(head.y + 7.2)} ${f1(head.x + 5.6)} ${f1(head.y + 12.6)} ${f1(head.x)} ${f1(head.y + 13.6)}`,
      `C ${f1(head.x - 5.6)} ${f1(head.y + 12.6)} ${f1(head.x - 10.2)} ${f1(head.y + 7.2)} ${f1(head.x - 10.8)} ${f1(head.y + 0.8)}`,
      `C ${f1(head.x - 11.5)} ${f1(head.y - 7.5)} ${f1(head.x - 9.2)} ${f1(head.y - 14.2)} ${f1(head.x)} ${f1(head.y - 14.2)}`,
      "Z",
    ].join(" ");
    out.push({ k: "path", d: faceD, fill: P.skin, stroke: P.outline, w: 0.85, join: "round" });
    const hairD = [
      `M ${f1(head.x - 11.0)} ${f1(head.y - 0.8)}`,
      `C ${f1(head.x - 12.6)} ${f1(head.y - 10.5)} ${f1(head.x - 7.5)} ${f1(head.y - 16.4)} ${f1(head.x + 0.5)} ${f1(head.y - 16.4)}`,
      `C ${f1(head.x + 8.5)} ${f1(head.y - 16.4)} ${f1(head.x + 12.6)} ${f1(head.y - 10.5)} ${f1(head.x + 11.0)} ${f1(head.y - 0.8)}`,
      `Q ${f1(head.x + 9.2)} ${f1(head.y - 6.8)} ${f1(head.x + 6.2)} ${f1(head.y - 8.2)}`,
      `Q ${f1(head.x)} ${f1(head.y - 10.4)} ${f1(head.x - 6.8)} ${f1(head.y - 7.8)}`,
      `Q ${f1(head.x - 9.4)} ${f1(head.y - 6.2)} ${f1(head.x - 11.0)} ${f1(head.y - 0.8)}`,
      "Z",
    ].join(" ");
    out.push({ k: "path", d: hairD, fill: P.hair, join: "round" });
    out.push({
      k: "path",
      d: `M ${f1(head.x - 4.8)} ${f1(head.y - 12.5)} Q ${f1(head.x + 0.5)} ${f1(head.y - 14.0)} ${f1(head.x + 5.2)} ${f1(head.y - 11.8)}`,
      fill: "none", stroke: P.hairHi, w: 1.5, opacity: 0.55,
    });
    out.push(line({ x: head.x - 6.2, y: head.y - 2.6 }, { x: head.x - 2.4, y: head.y - 3.0 }, "#2A201B", 1.2, 0.78));
    out.push(line({ x: head.x + 2.4, y: head.y - 3.0 }, { x: head.x + 6.2, y: head.y - 2.6 }, "#2A201B", 1.2, 0.78));
    out.push({ k: "ellipse", cx: f1(head.x - 4.2), cy: f1(head.y - 0.4), rx: 1.4, ry: 1.0, fill: "#231B16", opacity: 0.82 });
    out.push({ k: "ellipse", cx: f1(head.x + 4.2), cy: f1(head.y - 0.4), rx: 1.4, ry: 1.0, fill: "#231B16", opacity: 0.82 });
    out.push(line({ x: head.x, y: head.y - 0.2 }, { x: head.x - 0.5, y: head.y + 3.4 }, P.skinShade, 1.0, 0.55));
    out.push({
      k: "path",
      d: `M ${f1(head.x - 2.8)} ${f1(head.y + 7.2)} Q ${f1(head.x)} ${f1(head.y + 8.3)} ${f1(head.x + 2.8)} ${f1(head.y + 7.2)}`,
      fill: "none", stroke: P.skinShade, w: 1.2, opacity: 0.75,
    });
    return out;
  }

  const { up, face } = sideHeadBasis(id, head, neck, facing);
  const isSupine = id === "dead_bug" || id === "glute_bridge";
  const pt = (fAmt: number, uAmt: number): Pt => {
    const raw = add(head, add(mul(face, fAmt), mul(up, uAmt)));
    return isSupine ? { x: raw.x, y: Math.min(MAT_TOP - 0.1, raw.y) } : raw;
  };

  const occiput = pt(-11.2, 1.5);
  const backCrown = pt(-8.8, 10.5);
  const crown = pt(-0.8, 13.6);
  const forehead = pt(8.8, 8.6);
  const brow = pt(9.9, 3.6);
  const noseTip = pt(12.2, -0.4);
  const upperLip = pt(9.8, -3.4);
  const lowerLip = pt(9.6, -6.0);
  const chin = pt(8.6, -9.8);
  const jawAngle = pt(-2.0, -9.8);
  const nape = pt(-9.6, -6.2);

  const headD = [
    `M ${f1(jawAngle.x)} ${f1(jawAngle.y)}`,
    `Q ${f1(nape.x)} ${f1(nape.y)} ${f1(occiput.x)} ${f1(occiput.y)}`,
    `C ${f1(pt(-11.7, 6.5).x)} ${f1(pt(-11.7, 6.5).y)} ${f1(backCrown.x)} ${f1(backCrown.y)} ${f1(crown.x)} ${f1(crown.y)}`,
    `C ${f1(pt(5.5, 13.2).x)} ${f1(pt(5.5, 13.2).y)} ${f1(pt(9.6, 10.6).x)} ${f1(pt(9.6, 10.6).y)} ${f1(forehead.x)} ${f1(forehead.y)}`,
    `L ${f1(brow.x)} ${f1(brow.y)}`,
    `Q ${f1(pt(11.6, 1.4).x)} ${f1(pt(11.6, 1.4).y)} ${f1(noseTip.x)} ${f1(noseTip.y)}`,
    `Q ${f1(pt(11.0, -2.0).x)} ${f1(pt(11.0, -2.0).y)} ${f1(upperLip.x)} ${f1(upperLip.y)}`,
    `L ${f1(lowerLip.x)} ${f1(lowerLip.y)}`,
    `Q ${f1(pt(9.8, -8.2).x)} ${f1(pt(9.8, -8.2).y)} ${f1(chin.x)} ${f1(chin.y)}`,
    `Q ${f1(pt(3.5, -10.6).x)} ${f1(pt(3.5, -10.6).y)} ${f1(jawAngle.x)} ${f1(jawAngle.y)}`,
    "Z",
  ].join(" ");

  const hairD = [
    `M ${f1(pt(-9.2, -5.0).x)} ${f1(pt(-9.2, -5.0).y)}`,
    `C ${f1(pt(-13.2, -0.5).x)} ${f1(pt(-13.2, -0.5).y)} ${f1(pt(-12.0, 9.8).x)} ${f1(pt(-12.0, 9.8).y)} ${f1(pt(-1.5, 15.2).x)} ${f1(pt(-1.5, 15.2).y)}`,
    `C ${f1(pt(7.2, 15.6).x)} ${f1(pt(7.2, 15.6).y)} ${f1(pt(11.4, 11.4).x)} ${f1(pt(11.4, 11.4).y)} ${f1(pt(9.2, 7.6).x)} ${f1(pt(9.2, 7.6).y)}`,
    `Q ${f1(pt(4.5, 9.0).x)} ${f1(pt(4.5, 9.0).y)} ${f1(pt(-0.6, 6.2).x)} ${f1(pt(-0.6, 6.2).y)}`,
    `Q ${f1(pt(-3.5, 3.0).x)} ${f1(pt(-3.5, 3.0).y)} ${f1(pt(-4.2, -1.8).x)} ${f1(pt(-4.2, -1.8).y)}`,
    `Q ${f1(pt(-6.6, -2.5).x)} ${f1(pt(-6.6, -2.5).y)} ${f1(pt(-9.2, -5.0).x)} ${f1(pt(-9.2, -5.0).y)}`,
    "Z",
  ].join(" ");

  out.push({ k: "path", d: headD, fill: P.skin, stroke: P.outline, w: 0.85, join: "round" });
  out.push({ k: "path", d: hairD, fill: P.hair, join: "round" });
  out.push({
    k: "path",
    d: `M ${f1(pt(-6.8, 10.6).x)} ${f1(pt(-6.8, 10.6).y)} Q ${f1(pt(-0.5, 13.0).x)} ${f1(pt(-0.5, 13.0).y)} ${f1(pt(5.8, 11.4).x)} ${f1(pt(5.8, 11.4).y)}`,
    fill: "none", stroke: P.hairHi, w: 1.5, opacity: 0.52,
  });
  const ear = pt(-2.2, -1.5);
  out.push({ k: "ellipse", cx: f1(ear.x), cy: f1(ear.y), rx: 2.3, ry: 3.1, fill: P.skin, stroke: P.skinShade, sw: 0.75 });
  out.push(line(pt(5.6, 3.6), pt(9.2, 3.8), "#261D18", 1.2, 0.78));
  out.push({ k: "ellipse", cx: f1(pt(7.2, 1.6).x), cy: f1(pt(7.2, 1.6).y), rx: 1.4, ry: 0.9, fill: "#231B16", opacity: 0.86 });
  out.push(line(pt(0.5, -9.2), pt(6.5, -9.4), P.skinShade, 0.9, 0.42));
  return out;
}

function groundShadow(id: string, j: Joints, P: Palette): Prim {
  if (id === "dead_bug" || id === "glute_bridge" || id === "posterior_tilt_plank") {
    return { k: "ellipse", cx: 158, cy: MAT_TOP + 1, rx: 94, ry: 4.2, fill: P.shadow };
  }
  if (id === "half_kneeling_hip_flexor") {
    return { k: "ellipse", cx: f1((j.knR.x + j.anL.x) / 2), cy: MAT_TOP + 1, rx: 68, ry: 4.2, fill: P.shadow };
  }
  if (id === "one_arm_row") {
    return { k: "ellipse", cx: 146, cy: GROUND_Y + 2, rx: 82, ry: 5.5, fill: P.shadow };
  }
  const cx = (j.anL.x + j.anR.x) / 2;
  const rx = Math.max(34, Math.abs(j.anL.x - j.anR.x) / 2 + 22);
  return { k: "ellipse", cx: f1(cx), cy: GROUND_Y + 2, rx: f1(rx), ry: 5.5, fill: P.shadow };
}

/**
 * Target-muscle radial aura + anatomically aligned muscle-belly fiber ribbons
 * anchored precisely to each exercise's true target anatomy in docs/SPEC.md.
 */
function targetMuscleOverlay(id: string, frame: PoseFrame, amount: number, P: Palette): Prim[] {
  const out: Prim[] = [];
  const j = frame.joints;
  const shMid = mid(j.shL, j.shR);
  const glowOp = id === WALK_ID ? 0.24 : 0.24 + amount * 0.42;

  for (const hl of frame.highlights) {
    out.push({
      k: "ellipse",
      cx: f1(hl.x), cy: f1(hl.y), rx: f1(hl.rx + 8), ry: f1(hl.ry + 8),
      fill: "url(#pc_glow)", opacity: glowOp,
    });
  }

  const fiberOp = id === WALK_ID ? 0.28 : 0.34 + amount * 0.44;
  const band = (a: Pt, b: Pt, rA: number, rB: number, bulge: number): Prim[] => {
    const segs = sculptedSegment(a, b, rA, rB, bulge, bulge * 0.6, 0.5, P.highlight);
    const fiber1 = line(lerpPt(a, b, 0.14), lerpPt(a, b, 0.86), P.highlightFiber, 1.3, fiberOp * 0.9);
    const u = unit(sub(b, a));
    const n = perp(u);
    const fiber2 = line(
      add(lerpPt(a, b, 0.22), mul(n, rA * 0.42)),
      add(lerpPt(a, b, 0.78), mul(n, rB * 0.42)),
      P.highlightFiber, 1.0, fiberOp * 0.7,
    );
    return [
      ...segs.map((seg) => ({ ...seg, opacity: fiberOp * 0.52 })),
      fiber1,
      fiber2,
    ];
  };

  switch (id) {
    case "doorway_chest_stretch":
      // Pectoralis major fan + anterior deltoid stretch
      out.push(...band(add(j.shL, { x: 8.5, y: 15.5 }), add(j.shL, { x: 1.5, y: 1.5 }), 5.2, 3.8, 1.6));
      out.push(...band(add(j.shL, { x: 1.0, y: 1.0 }), lerpPt(j.shL, j.elL, 0.45), 3.8, 3.0, 1.0));
      break;
    case "half_kneeling_hip_flexor":
      // Kneeling-side iliopsoas / hip flexor crossing anterior pelvis into upper rectus femoris
      out.push(...band(add(j.pelvis, { x: 3.5, y: -4.0 }), lerpPt(j.hipR, j.knR, 0.68), 4.6, 3.6, 1.5));
      break;
    case "stomach_vacuum": {
      // Deep transverse abdominis (TVA) corset band hugging INSIDE the live drawn-in abdomen
      const { frontNormal } = sideTorsoNormals(id, shMid, j.pelvis, 1);
      const bellyOffset = Math.max(2.2, (frame.extras.belly ?? 10) * 0.42);
      const topAb = add(lerpPt(j.pelvis, shMid, 0.62), mul(frontNormal, bellyOffset));
      const botAb = add(lerpPt(j.pelvis, shMid, 0.16), mul(frontNormal, bellyOffset));
      out.push(...band(topAb, botAb, 4.0, 3.8, 0.9));
      break;
    }
    case "dead_bug": {
      // Deep core / rectus & transverse abdominis along anterior abdominal wall
      const { frontNormal } = sideTorsoNormals(id, shMid, j.pelvis, 1);
      const a = add(lerpPt(shMid, j.pelvis, 0.28), mul(frontNormal, 4.2));
      const b = add(lerpPt(shMid, j.pelvis, 0.84), mul(frontNormal, 4.0));
      out.push(...band(a, b, 4.0, 4.0, 0.9));
      break;
    }
    case "glute_bridge": {
      // Gluteus maximus + posterior hamstring belly
      const thighU = unit(sub(j.knL, j.hipL));
      const postN = perp(thighU).y > 0 ? perp(thighU) : mul(perp(thighU), -1);
      const gluteA = add(j.pelvis, mul(postN, 4.8));
      const gluteB = add(lerpPt(j.hipL, j.knL, 0.26), mul(postN, 4.0));
      const hamB = add(lerpPt(j.hipL, j.knL, 0.72), mul(postN, 3.2));
      out.push(...band(gluteA, gluteB, 5.8, 4.6, 1.8));
      out.push(...band(gluteB, hamB, 4.2, 3.2, 1.2));
      break;
    }
    case "posterior_tilt_plank": {
      // Anterior abdominal wall (ventral) + gluteus maximus squeeze (dorsal)
      const { frontNormal } = sideTorsoNormals(id, shMid, j.pelvis, 1);
      const coreA = add(lerpPt(shMid, j.pelvis, 0.34), mul(frontNormal, 4.4));
      const coreB = add(lerpPt(shMid, j.pelvis, 0.92), mul(frontNormal, 4.2));
      const gluteA = sub(j.pelvis, mul(frontNormal, 4.6));
      const gluteB = sub(lerpPt(j.pelvis, j.knL, 0.38), mul(frontNormal, 3.6));
      out.push(...band(coreA, coreB, 4.0, 3.8, 1.0));
      out.push(...band(gluteA, gluteB, 4.8, 3.6, 1.4));
      break;
    }
    case "chin_tucks":
      // Deep cervical flexors (anterior neck) + suboccipital elongation (upper nape)
      out.push(...band(add(j.neck, { x: 2.5, y: -6.5 }), add(j.shL, { x: 3.0, y: -3.5 }), 3.0, 3.0, 0.8));
      out.push(...band(add(j.head, { x: -8.5, y: 5.5 }), add(j.neck, { x: -4.2, y: 3.0 }), 2.5, 2.4, 0.7));
      break;
    case "wall_angels":
    case "band_pull_apart":
      // Upper-back mid/lower trapezius + posterior deltoid / scapular stabilizers
      out.push(...band(add(j.shL, { x: -2.0, y: -2.5 }), add(j.shL, { x: 11.5, y: 5.5 }), 4.0, 3.4, 1.1));
      out.push(...band(add(j.shR, { x: 2.0, y: -2.5 }), add(j.shR, { x: -11.5, y: 5.5 }), 4.0, 3.4, 1.1));
      break;
    case "lateral_raise":
      // Bilateral lateral deltoid caps
      out.push(...band(add(j.shL, { x: -1.5, y: -2.5 }), lerpPt(j.shL, j.elL, 0.44), 5.0, 3.8, 1.5));
      out.push(...band(add(j.shR, { x: 1.5, y: -2.5 }), lerpPt(j.shR, j.elR, 0.44), 5.0, 3.8, 1.5));
      break;
    case "one_arm_row":
      // Latissimus dorsi sweep + mid-back rhomboid/posterior deltoid
      out.push(...band(add(j.shL, { x: 7.0, y: -1.5 }), add(j.pelvis, { x: -6.0, y: -3.0 }), 5.4, 4.0, 1.8));
      break;
    case "romanian_deadlift": {
      // Posterior chain: gluteus maximus + biceps femoris / hamstrings
      const thighU = unit(sub(j.knL, j.hipL));
      const postN = perp(thighU).x < 0 ? perp(thighU) : mul(perp(thighU), -1);
      const gluteTop = add(lerpPt(j.pelvis, j.shL, 0.10), mul(postN, 6.2));
      const hipPost = add(j.hipL, mul(postN, 5.4));
      const hamBot = add(lerpPt(j.hipL, j.knL, 0.80), mul(postN, 3.8));
      out.push(...band(gluteTop, hipPost, 5.4, 5.0, 1.6));
      out.push(...band(hipPost, hamBot, 5.2, 3.6, 1.8));
      break;
    }
    case "reverse_lunge": {
      // Front-leg quadriceps + gluteus maximus drive
      const thighU = unit(sub(j.knL, j.hipL));
      const antN = perp(thighU).y < 0 || perp(thighU).x > 0 ? perp(thighU) : mul(perp(thighU), -1);
      const quadA = add(lerpPt(j.hipL, j.knL, 0.16), mul(antN, 2.6));
      const quadB = add(lerpPt(j.hipL, j.knL, 0.82), mul(antN, 2.2));
      const gluteA = add(j.pelvis, { x: -5.5, y: -1.0 });
      const gluteB = add(j.hipL, { x: 2.5, y: 4.5 });
      out.push(...band(gluteA, gluteB, 5.0, 4.4, 1.4));
      out.push(...band(quadA, quadB, 5.0, 3.8, 1.6));
      break;
    }
    default:
      break;
  }
  return out;
}

/**
 * Instant-Comprehension Coaching Cues ("ดูแล้วเข้าใจทันที"):
 * Crisp, minimalist geometric right-angle markers, alignment plumb/spine lines,
 * lumbar/wall contact seals, and ghost reference contours.
 */
function coachingCues(id: string, frame: PoseFrame, amount: number, P: Palette): Prim[] {
  const out: Prim[] = [];
  const j = frame.joints;
  const shMid = mid(j.shL, j.shR);

  switch (id) {
    case "doorway_chest_stretch": {
      // 90° elbow at shoulder level + forearm-to-jamb pressure contact seal
      out.push(...rightAngleMarker(j.elL, j.shL, j.wrL, 7.5, P, 0.78));
      out.push(line({ x: j.shL.x - 10, y: j.shL.y }, { x: j.elL.x, y: j.elL.y }, P.guide, 1.15, 0.35, "3 3"));
      const sealTop = Math.min(j.wrL.y - 8, j.elL.y - 18);
      const sealBot = j.elL.y + 3;
      out.push({
        k: "rect",
        x: JAMB_X - 1.4,
        y: f1(sealTop),
        w: 2.8,
        h: f1(Math.max(12, sealBot - sealTop)),
        rx: 1.4,
        fill: P.guide,
        opacity: 0.45 + amount * 0.3,
      });
      break;
    }

    case "half_kneeling_hip_flexor": {
      // 90° front knee + 90° rear knee + upright spine plumb line + posterior pelvic tuck arc
      out.push(...rightAngleMarker(j.knL, j.hipL, j.anL, 8.0, P, 0.78));
      out.push(...rightAngleMarker(j.knR, j.hipR, j.anR, 8.0, P, 0.72));
      out.push(line({ x: j.pelvis.x, y: j.head.y - 18 }, { x: j.pelvis.x, y: j.pelvis.y + 10 }, P.guide, 1.25, 0.32, "3 4"));
      // Posterior pelvic tilt (PPT) curved cue: zip pubic bone up toward navel ("ดึงซิปขึ้นหาสะดือ")
      const p = j.pelvis;
      out.push(...guideArcArrow(
        { x: p.x + 4, y: p.y + 13 },
        { x: p.x + 17, y: p.y + 8 },
        { x: p.x + 14, y: p.y - 7 },
        P,
        0.52 + amount * 0.40,
      ));
      break;
    }

    case "stomach_vacuum": {
      // Upright posture plumb line + dashed ghost contour of the relaxed outer abdomen
      out.push(line({ x: j.pelvis.x - 10, y: j.shL.y - 6 }, { x: j.pelvis.x - 10, y: j.pelvis.y + 6 }, P.guide, 1.2, 0.28, "3 4"));
      if (amount > 0.10) {
        const startBelly = POSES.stomach_vacuum?.extrasStart?.belly ?? 17;
        const { spine, frontNormal } = sideTorsoNormals(id, shMid, j.pelvis, 1);
        const collarFront = add(shMid, add(mul(spine, 4.2), mul(frontNormal, 7.5)));
        const upperChest = add(lerpPt(j.pelvis, shMid, 0.78), mul(frontNormal, 11.4));
        const ghostDepth = 1.5 + startBelly * 0.65;
        const curDepth = 1.5 + (frame.extras.belly ?? 10) * 0.65;
        const ghostWaist = add(lerpPt(j.pelvis, shMid, 0.36), mul(frontNormal, ghostDepth));
        const curWaist = add(lerpPt(j.pelvis, shMid, 0.36), mul(frontNormal, curDepth));
        const hemCenter = add(j.pelvis, mul(spine, 6.5));
        const ghostHem = add(hemCenter, mul(frontNormal, Math.max(7.2, ghostDepth + 1.2)));
        const curHem = add(hemCenter, mul(frontNormal, Math.max(7.2, curDepth + 1.2)));

        const zoneD = [
          `M ${f1(collarFront.x)} ${f1(collarFront.y)}`,
          `C ${f1(upperChest.x)} ${f1(upperChest.y)} ${f1(ghostWaist.x)} ${f1(ghostWaist.y)} ${f1(ghostHem.x)} ${f1(ghostHem.y)}`,
          `L ${f1(curHem.x)} ${f1(curHem.y)}`,
          `C ${f1(curWaist.x)} ${f1(curWaist.y)} ${f1(upperChest.x)} ${f1(upperChest.y)} ${f1(collarFront.x)} ${f1(collarFront.y)}`,
          "Z",
        ].join(" ");
        const ghostCurveD = `M ${f1(collarFront.x)} ${f1(collarFront.y)} C ${f1(upperChest.x)} ${f1(upperChest.y)} ${f1(ghostWaist.x)} ${f1(ghostWaist.y)} ${f1(ghostHem.x)} ${f1(ghostHem.y)}`;
        const op = Math.min(0.88, 0.22 + amount * 0.66);
        out.push({ k: "path", d: zoneD, fill: P.guideSoft, opacity: op * 0.85, join: "round" });
        out.push({ k: "path", d: ghostCurveD, fill: "none", stroke: P.guide, w: 1.55, opacity: op, dash: "3.5 3", join: "round" });
      }
      break;
    }

    case "dead_bug": {
      // 90° tabletop knee & hip markers on stationary tabletop leg + lumbar-pressed-to-mat seal
      out.push(...rightAngleMarker(j.knL, j.hipL, j.anL, 8.0, P, 0.80));
      out.push(...rightAngleMarker(j.hipL, j.shL, j.knL, 8.0, P, 0.72));
      const sealX1 = Math.min(j.shL.x, j.pelvis.x) + 12;
      const sealX2 = Math.max(j.shL.x, j.pelvis.x) - 8;
      out.push({
        k: "rect",
        x: f1(sealX1),
        y: MAT_TOP - 2.4,
        w: f1(Math.max(22, sealX2 - sealX1)),
        h: 3.4,
        rx: 1.7,
        fill: P.guide,
        opacity: 0.72,
      });
      // Two crisp downward lumbar-press chevrons onto mat
      for (const cx of [(sealX1 + sealX2) / 2 - 7, (sealX1 + sealX2) / 2 + 7]) {
        out.push({
          k: "path",
          d: `M ${f1(cx - 2.6)} ${f1(MAT_TOP - 6.6)} L ${f1(cx)} ${f1(MAT_TOP - 3.4)} L ${f1(cx + 2.6)} ${f1(MAT_TOP - 6.6)}`,
          fill: "none",
          stroke: P.guide,
          w: 1.4,
          opacity: 0.75,
          join: "round",
        });
      }
      break;
    }

    case "glute_bridge": {
      // Straight diagonal shoulder–hip–knee alignment guide at peak bridge + heel-drive marker
      if (amount > 0.25) {
        const op = Math.min(0.88, (amount - 0.25) * 1.15);
        out.push(line(j.shL, j.knL, P.guide, 1.65, op, "4 3.5"));
        for (const pt of [j.shL, j.hipL, j.knL]) {
          out.push({ k: "circle", cx: f1(pt.x), cy: f1(pt.y), r: 2.6, fill: P.sole, stroke: P.guide, sw: 1.3, opacity: op });
        }
      }
      // Heel-drive ground contact bar under planted heel
      out.push({
        k: "rect",
        x: f1(j.anL.x - 6.5),
        y: MAT_TOP - 2.0,
        w: 11,
        h: 2.8,
        rx: 1.4,
        fill: P.guide,
        opacity: 0.42 + amount * 0.4,
      });
      break;
    }

    case "posterior_tilt_plank": {
      // 90° elbow-under-shoulder plumb + straight shoulder–pelvis–ankle dorsal alignment line
      out.push(...rightAngleMarker(j.elL, j.shL, j.wrL, 7.2, P, 0.76));
      out.push(line(j.shL, j.elL, P.guide, 1.2, 0.38, "2.5 3"));
      if (amount > 0.22) {
        const op = Math.min(0.86, (amount - 0.22) * 1.1);
        out.push(line(
          { x: j.shL.x, y: j.shL.y - 11.5 },
          { x: j.anL.x, y: j.anL.y - 9.5 },
          P.guide, 1.6, op, "4 3.5",
        ));
      }
      break;
    }

    case "chin_tucks": {
      // Vertical occiput/cervical alignment line + horizontal eye-level gaze guide + forward-head ghost profile
      const endHead = POSES.chin_tucks?.end.head ?? j.head;
      const wallAlignX = endHead.x - 11.5;
      out.push(line({ x: wallAlignX, y: 18 }, { x: wallAlignX, y: 98 }, P.guide, 1.35, 0.45, "3.5 3.5"));
      // Horizontal eye-level gaze line ("สายตาขนานพื้น ห้ามก้ม/เงย")
      const { up, face } = sideHeadBasis(id, j.head, j.neck, 1);
      const eyePt = add(j.head, add(mul(face, 11.0), mul(up, 1.6)));
      out.push(line(eyePt, { x: eyePt.x + 26, y: eyePt.y }, P.guide, 1.15, 0.40, "2.5 3"));

      if (amount > 0.16 && POSES.chin_tucks) {
        const sH = POSES.chin_tucks.start.head;
        const sN = POSES.chin_tucks.start.neck;
        const sBasis = sideHeadBasis(id, sH, sN, 1);
        const sPt = (fAmt: number, uAmt: number): Pt =>
          add(sH, add(mul(sBasis.face, fAmt), mul(sBasis.up, uAmt)));
        const ghostProfileD = [
          `M ${f1(sPt(1.0, 13.4).x)} ${f1(sPt(1.0, 13.4).y)}`,
          `C ${f1(sPt(6.5, 13.0).x)} ${f1(sPt(6.5, 13.0).y)} ${f1(sPt(9.6, 10.6).x)} ${f1(sPt(9.6, 10.6).y)} ${f1(sPt(8.8, 8.6).x)} ${f1(sPt(8.8, 8.6).y)}`,
          `L ${f1(sPt(9.9, 3.6).x)} ${f1(sPt(9.9, 3.6).y)}`,
          `Q ${f1(sPt(11.6, 1.4).x)} ${f1(sPt(11.6, 1.4).y)} ${f1(sPt(12.2, -0.4).x)} ${f1(sPt(12.2, -0.4).y)}`,
          `Q ${f1(sPt(10.8, -2.5).x)} ${f1(sPt(10.8, -2.5).y)} ${f1(sPt(9.6, -6.0).x)} ${f1(sPt(9.6, -6.0).y)}`,
          `Q ${f1(sPt(9.8, -8.2).x)} ${f1(sPt(9.8, -8.2).y)} ${f1(sPt(8.6, -9.8).x)} ${f1(sPt(8.6, -9.8).y)}`,
          `Q ${f1(sPt(3.5, -10.6).x)} ${f1(sPt(3.5, -10.6).y)} ${f1(sPt(-1.0, -9.8).x)} ${f1(sPt(-1.0, -9.8).y)}`,
        ].join(" ");
        out.push({
          k: "path",
          d: ghostProfileD,
          fill: "none",
          stroke: P.guide,
          w: 1.45,
          opacity: Math.min(0.75, 0.18 + amount * 0.56),
          dash: "3 3",
          join: "round",
        });
      }
      break;
    }

    case "wall_angels":
      break;

    case "lateral_raise": {
      // Horizontal shoulder-level ceiling guide ("ยกสูงไม่เกินระดับหัวไหล่")
      const limitY = j.shL.y - 2.0;
      const op = 0.28 + amount * 0.52;
      out.push(line({ x: 74, y: limitY }, { x: j.shL.x - 10, y: limitY }, P.guide, 1.35, op, "3.5 3.5"));
      out.push(line({ x: j.shR.x + 10, y: limitY }, { x: 246, y: limitY }, P.guide, 1.35, op, "3.5 3.5"));
      break;
    }

    case "band_pull_apart": {
      // Chest-level horizontal pull plane + depressed-shoulder anti-shrug ticks
      const planeY = j.shL.y + 3.5;
      out.push(line({ x: 76, y: planeY }, { x: 244, y: planeY }, P.guide, 1.2, 0.28 + amount * 0.3, "3 4"));
      break;
    }

    case "one_arm_row": {
      // Flat-spine alignment guide + diagonal J-curve row trajectory toward hip
      const { frontNormal } = sideTorsoNormals(id, shMid, j.pelvis, -1);
      const backA = sub(j.shL, mul(frontNormal, 12.5));
      const backB = sub(j.pelvis, mul(frontNormal, 13.0));
      out.push(line(backA, backB, P.guide, 1.45, 0.62, "4 3.5"));
      if (POSES.one_arm_row) {
        const sW = POSES.one_arm_row.start.wrL;
        const eW = POSES.one_arm_row.end.wrL;
        const jTrack = `M ${f1(sW.x)} ${f1(sW.y)} Q ${f1(eW.x - 6)} ${f1(sW.y - 4)} ${f1(eW.x)} ${f1(eW.y)}`;
        out.push({ k: "path", d: jTrack, fill: "none", stroke: P.guide, w: 1.4, opacity: 0.45, dash: "3 3", join: "round" });
      }
      break;
    }

    case "romanian_deadlift": {
      // Crisp straight-spine alignment guide + vertical shin reference + starting hip plumb reference
      // (instantly distinguishing RDL pure hip-hinge from a knee-forward squat!)
      const startPelvisX = POSES.romanian_deadlift?.start.pelvis.x ?? 154;
      if (amount > 0.16) {
        const op = Math.min(0.84, 0.2 + amount * 0.65);
        const { frontNormal } = sideTorsoNormals(id, shMid, j.pelvis, 1);
        const spineA = sub(j.pelvis, mul(frontNormal, 13.0));
        const spineB = sub(j.neck, mul(frontNormal, 11.5));
        out.push(line(spineA, spineB, P.guide, 1.6, op, "4 3.5"));
        // Ghost vertical plumb at starting hip X showing backward hip displacement
        out.push(line(
          { x: startPelvisX, y: j.pelvis.y - 16 },
          { x: startPelvisX, y: j.pelvis.y + 16 },
          P.guide, 1.25, op * 0.65, "2.5 3",
        ));
      }
      // Vertical shin guide right alongside anterior shin
      const shinX = j.anL.x + 8.5;
      out.push(line(
        { x: shinX, y: j.knL.y + 2 },
        { x: shinX, y: GROUND_Y - 3 },
        P.guide, 1.55, 0.45 + amount * 0.38, "3 2.5",
      ));
      break;
    }

    case "reverse_lunge": {
      // Vertical upright torso guide + 90° front & rear knee markers at lunge depth
      out.push(line({ x: j.pelvis.x, y: j.head.y - 18 }, { x: j.pelvis.x, y: j.pelvis.y + 8 }, P.guide, 1.3, 0.34, "3 4"));
      if (amount > 0.32) {
        const op = Math.min(0.84, (amount - 0.32) * 1.2);
        out.push(...rightAngleMarker(j.knL, j.hipL, j.anL, 8.0, P, op));
        out.push(...rightAngleMarker(j.knR, j.hipR, j.anR, 7.5, P, op * 0.92));
        // Front-heel weight drive bar
        out.push({
          k: "rect",
          x: f1(j.anL.x - 6.5),
          y: GROUND_Y - 2.4,
          w: 11.5,
          h: 2.6,
          rx: 1.3,
          fill: P.guide,
          opacity: op * 0.85,
        });
      }
      break;
    }

    case WALK_ID: {
      // Tall posture-lock plumb line + crown elongation chevron + ~90° elbow swing marker
      const plumbX = j.pelvis.x + 1.5;
      out.push(line({ x: plumbX, y: 14 }, { x: plumbX, y: 196 }, P.guide, 1.35, 0.30, "4 5"));
      const crownY = j.head.y - 19;
      out.push({
        k: "path",
        d: `M ${f1(j.head.x - 3.6)} ${f1(crownY + 4.2)} L ${f1(j.head.x)} ${f1(crownY)} L ${f1(j.head.x + 3.6)} ${f1(crownY + 4.2)}`,
        fill: "none",
        stroke: P.guide,
        w: 1.6,
        opacity: 0.62,
        join: "round",
      });
      out.push(...rightAngleMarker(j.elL, j.shL, j.wrL, 6.5, P, 0.55));
      break;
    }

    default:
      break;
  }
  return out;
}

/** Background coaching tracks drawn on props behind the athlete (e.g. Wall Angels W -> Y wall tracks). */
function backgroundCoachingTracks(id: string, amount: number, P: Palette): Prim[] {
  if (id !== "wall_angels" || !POSES.wall_angels) return [];
  const s = POSES.wall_angels.start;
  const e = POSES.wall_angels.end;
  const out: Prim[] = [];
  // Subtle W-position and Y-position guide tracks etched onto the wall behind the arms
  const trackL = `M ${f1(s.wrL.x)} ${f1(s.wrL.y)} Q ${f1(s.wrL.x - 6)} ${f1((s.wrL.y + e.wrL.y) / 2)} ${f1(e.wrL.x)} ${f1(e.wrL.y)}`;
  const trackR = `M ${f1(s.wrR.x)} ${f1(s.wrR.y)} Q ${f1(s.wrR.x + 6)} ${f1((s.wrR.y + e.wrR.y) / 2)} ${f1(e.wrR.x)} ${f1(e.wrR.y)}`;
  out.push(
    { k: "path", d: trackL, fill: "none", stroke: P.guide, w: 1.5, opacity: 0.36, dash: "3.5 3.5", join: "round" },
    { k: "path", d: trackR, fill: "none", stroke: P.guide, w: 1.5, opacity: 0.36, dash: "3.5 3.5", join: "round" },
    // Ghost W / Y target arm lines on wall
    line(s.shL, s.elL, P.guide, 1.3, 0.22 * amount, "2.5 3"),
    line(s.elL, s.wrL, P.guide, 1.3, 0.22 * amount, "2.5 3"),
    line(s.shR, s.elR, P.guide, 1.3, 0.22 * amount, "2.5 3"),
    line(s.elR, s.wrR, P.guide, 1.3, 0.22 * amount, "2.5 3"),
    line(e.shL, e.elL, P.guide, 1.3, 0.22 * (1 - amount), "2.5 3"),
    line(e.elL, e.wrL, P.guide, 1.3, 0.22 * (1 - amount), "2.5 3"),
    line(e.shR, e.elR, P.guide, 1.3, 0.22 * (1 - amount), "2.5 3"),
    line(e.elR, e.wrR, P.guide, 1.3, 0.22 * (1 - amount), "2.5 3"),
    // Subtle wall-contact anchor dots at W and Y wrist targets on the wall behind the hands
    { k: "circle", cx: f1(s.wrL.x), cy: f1(s.wrL.y), r: 3.0, fill: P.guideSoft, stroke: P.guide, sw: 1.1, opacity: 0.45 },
    { k: "circle", cx: f1(s.wrR.x), cy: f1(s.wrR.y), r: 3.0, fill: P.guideSoft, stroke: P.guide, sw: 1.1, opacity: 0.45 },
    { k: "circle", cx: f1(e.wrL.x), cy: f1(e.wrL.y), r: 3.0, fill: P.guideSoft, stroke: P.guide, sw: 1.1, opacity: 0.45 },
    { k: "circle", cx: f1(e.wrR.x), cy: f1(e.wrR.y), r: 3.0, fill: P.guideSoft, stroke: P.guide, sw: 1.1, opacity: 0.45 },
  );
  return out;
}

function handStyleFor(id: string, isNear: boolean): HandStyle {
  if (id === "doorway_chest_stretch") return "jamb_press";
  if (id === "lateral_raise" || id === "band_pull_apart" || id === "romanian_deadlift") return "grip";
  if (id === "one_arm_row") return isNear ? "grip" : "flat_bench";
  if (id === "chin_tucks") return isNear ? "point" : "open";
  if (id === "glute_bridge" || id === "posterior_tilt_plank") return "flat_mat";
  return "open";
}

function figure(id: string, frame: PoseFrame, amount: number, P: Palette): Prim[] {
  const j = frame.joints;
  const def = id === WALK_ID ? null : POSES[id];
  const view = id === WALK_ID ? "side" : def?.view ?? "side";
  const facing = id === WALK_ID ? 1 : def?.facing ?? 0;
  const out: Prim[] = [groundShadow(id, j, P)];

  if (view === "front") {
    out.push(...drawAnatomicalLeg(id, j.hipR, j.knR, j.anR, j.toeR, P.skin, P.shorts, P.shoe, P, "front", facing, true, -1));
    out.push(...drawAnatomicalLeg(id, j.hipL, j.knL, j.anL, j.toeL, P.skin, P.shorts, P.shoe, P, "front", facing, true, 1));
    out.push(...sculptedTorso(id, j, view, facing, frame.extras, P));
    out.push(...sculptedHead(id, j.head, j.neck, view, facing, P));
    out.push(...drawAnatomicalArm(j.shR, j.elR, j.wrR, P.skin, P.shirt, P, handStyleFor(id, true), facing, true, "front"));
    out.push(...drawAnatomicalArm(j.shL, j.elL, j.wrL, P.skin, P.shirt, P, handStyleFor(id, true), facing, true, "front"));

    if (id === "lateral_raise") {
      const angR = Math.atan2(j.wrR.y - j.elR.y, j.wrR.x - j.elR.x);
      const angL = Math.atan2(j.wrL.y - j.elL.y, j.wrL.x - j.elL.x);
      out.push(
        ...dumbbell(j.wrR, angR, P),
        ...dumbbell(j.wrL, angL, P),
        ...sculptedHand(j.elR, j.wrR, P.skin, P, "grip", facing),
        ...sculptedHand(j.elL, j.wrL, P.skin, P, "grip", facing),
      );
    } else if (id === "band_pull_apart") {
      // Taut chest-level flat resistance band with outer grip tails + forward-facing fists on top
      const sag = (1 - amount) * 2.2;
      const ctrl = { x: (j.wrL.x + j.wrR.x) / 2, y: Math.max(j.wrL.y, j.wrR.y) + sag };
      const bandD = `M ${f1(j.wrL.x)} ${f1(j.wrL.y)} Q ${f1(ctrl.x)} ${f1(ctrl.y)} ${f1(j.wrR.x)} ${f1(j.wrR.y)}`;
      const tailL = `M ${f1(j.wrL.x - 7.5)} ${f1(j.wrL.y + 3.2)} Q ${f1(j.wrL.x - 4.0)} ${f1(j.wrL.y + 1.0)} ${f1(j.wrL.x)} ${f1(j.wrL.y)}`;
      const tailR = `M ${f1(j.wrR.x)} ${f1(j.wrR.y)} Q ${f1(j.wrR.x + 4.0)} ${f1(j.wrR.y + 1.0)} ${f1(j.wrR.x + 7.5)} ${f1(j.wrR.y + 3.2)}`;
      const fistStyle: HandStyle = len(sub(j.wrL, j.shL)) < 30 ? "grip_front" : "grip";
      out.push(
        { k: "path", d: tailL, fill: "none", stroke: P.band, w: 4.2, join: "round", opacity: 0.88 },
        { k: "path", d: tailR, fill: "none", stroke: P.band, w: 4.2, join: "round", opacity: 0.88 },
        { k: "path", d: bandD, fill: "none", stroke: P.band, w: 5.4, join: "round" },
        { k: "path", d: bandD, fill: "none", stroke: P.bandHi, w: 1.6, join: "round", opacity: 0.76 },
        ...sculptedHand(j.elR, j.wrR, P.skin, P, fistStyle, facing),
        ...sculptedHand(j.elL, j.wrL, P.skin, P, fistStyle, facing),
      );
    }
    return out;
  }

  // Side view Layer 1: far side limbs (richer shaded depth separation)
  out.push(...drawAnatomicalLeg(id, j.hipR, j.knR, j.anR, j.toeR, P.skinFar, P.shortsFar, P.shoeFar, P, "side", facing, false, -1));
  out.push(...drawAnatomicalArm(j.shR, j.elR, j.wrR, P.skinFar, P.shirtFar, P, handStyleFor(id, false), facing, false, "side"));

  if (id === "romanian_deadlift") {
    out.push(...dumbbell(j.wrR, 0, P));
  }

  // For glute_bridge, keep resting mat forearm behind/under the elevated hip-glute silhouette
  if (id === "glute_bridge") {
    out.push(...drawAnatomicalArm(j.shL, j.elL, j.wrL, P.skin, P.shirt, P, handStyleFor(id, true), facing, true, "side"));
  }

  // Layer 2: sculpted torso + neck + shorts
  out.push(...sculptedTorso(id, j, view, facing, frame.extras, P));

  // Layer 3: sculpted head + facial profile + hair
  out.push(...sculptedHead(id, j.head, j.neck, view, facing, P));

  // Layer 4: near side limbs (foreground)
  out.push(...drawAnatomicalLeg(id, j.hipL, j.knL, j.anL, j.toeL, P.skin, P.shorts, P.shoe, P, "side", facing, true, 1));
  if (id !== "glute_bridge") {
    out.push(...drawAnatomicalArm(j.shL, j.elL, j.wrL, P.skin, P.shirt, P, handStyleFor(id, true), facing, true, "side"));
  }

  // Layer 5: foreground handheld equipment + curled gripping fingers on top
  if (id === "romanian_deadlift") {
    out.push(...dumbbell(j.wrL, 0, P), ...sculptedHand(j.elL, j.wrL, P.skin, P, "grip", facing));
  } else if (id === "one_arm_row") {
    out.push(...dumbbell(j.wrL, 0.14, P), ...sculptedHand(j.elL, j.wrL, P.skin, P, "grip", facing));
  } else if (id === "doorway_chest_stretch") {
    // Foreground doorway jamb edge crisp trim overlapping palm contact slightly for 3D depth
    out.push(line({ x: JAMB_X, y: 22 }, { x: JAMB_X, y: GROUND_Y }, P.propDark, 1.3, 0.55));
  }

  return out;
}

/**
 * Build the full studio scene for an exercise at pose amount 0..1
 * (for walking, amount is the gait-cycle fraction).
 */
export function buildScene(id: string, amount: number, opts?: SceneOptions): Prim[] {
  const P = opts?.dark ? DARK_PALETTE : LIGHT_PALETTE;
  const frame = frameFor(id, amount);
  const def = id === WALK_ID ? null : POSES[id];

  const out: Prim[] = [
    { k: "rect", x: 0, y: 0, w: 320, h: 240, rx: 0, fill: "url(#pc_bg)" },
    { k: "circle", cx: 160, cy: 110, r: 102, fill: "url(#pc_halo)" },
    { k: "rect", x: 0, y: GROUND_Y, w: 320, h: 28, rx: 0, fill: P.floor },
    line({ x: 0, y: GROUND_Y }, { x: 320, y: GROUND_Y }, P.floorLine, 1.4),
    ...props(id, frame, P),
    ...backgroundCoachingTracks(id, amount, P),
    ...figure(id, frame, amount, P),
    ...targetMuscleOverlay(id, frame, amount, P),
    ...coachingCues(id, frame, amount, P),
  ];

  if (def) {
    for (const a of def.arrows) {
      out.push(...motionArrow(a.from, a.to, a.fadeIn ? 0.35 + amount * 0.65 : 1, P, a.ctrl));
    }
  }
  return out;
}
