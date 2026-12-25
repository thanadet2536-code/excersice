// Anatomical vector studio scene builder: converts a kinematic PoseFrame into
// sculpted muscle-contour SVG primitives + gradient definitions shared by
// ExerciseFigure.tsx (react-native-svg) and scripts/contact-sheet.mjs (HTML SVG).
// Zero react-native imports.
//
// SVG gradient safety rule: NEVER apply `url(#...)` to `<line>` primitives
// (axis-aligned lines have a zero-width/height objectBoundingBox and vanish).
// Only use `url(#...)` on closed <path>, <rect>, <circle>, and <ellipse> fills.

import { POSES, WALK_ID, frameFor } from "./poses.ts";
import type { EllipseSpec, Joints, PoseFrame, Pt } from "./poses.ts";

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

const GROUND_Y = 212;
const MAT_TOP = 200;

const f1 = (n: number) => Number(n.toFixed(1));
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: Pt, s: number): Pt => ({ x: a.x * s, y: a.y * s });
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
  if (segLen < 4) return [];
  const d = unit(seg);
  const n = perp(d);
  const end = add(a, mul(d, segLen * coverFraction));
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

type HandStyle = "open" | "grip" | "point" | "flat_mat";

/** Context-aware sculpted anatomical hand (open palm, dumbbell/band grip, chin-tuck pointer, mat press). */
function sculptedHand(
  elbow: Pt,
  wrist: Pt,
  fill: string,
  P: Palette,
  style: HandStyle,
  facing: 1 | -1 | 0,
): Prim[] {
  const d = unit(sub(wrist, elbow));
  const n = perp(d);
  if (style === "grip") {
    // Curled fist knuckles + thumb wrapping over bar/band
    const palmCenter = add(wrist, mul(d, 2.2));
    const knuckleA = add(palmCenter, add(mul(d, 2.6), mul(n, -2.5)));
    const knuckleB = add(palmCenter, add(mul(d, 2.6), mul(n, 2.5)));
    return [
      { k: "ellipse", cx: f1(palmCenter.x), cy: f1(palmCenter.y), rx: 4.8, ry: 4.2, fill, stroke: P.outline, sw: 0.85 },
      line(knuckleA, knuckleB, P.skinShade, 1.1, 0.55),
    ];
  }
  if (style === "point") {
    // Chin-tuck gentle curled hand with index finger reaching softly to chin reference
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
  if (style === "flat_mat") {
    // Flat palm + fingers extending horizontally along mat/bench
    const dirX = facing === -1 ? -1 : 1;
    const heel = { x: wrist.x - dirX * 1.5, y: wrist.y + 1.5 };
    const tip = { x: wrist.x + dirX * 9.5, y: wrist.y + 1.5 };
    const dStr = [
      `M ${f1(heel.x)} ${f1(heel.y + 2.2)}`,
      `L ${f1(heel.x)} ${f1(heel.y - 2.6)}`,
      `Q ${f1((heel.x + tip.x) / 2)} ${f1(heel.y - 3.2)} ${f1(tip.x)} ${f1(tip.y - 0.5)}`,
      `Q ${f1(tip.x + dirX * 1.2)} ${f1(tip.y + 1.8)} ${f1(tip.x - dirX * 1.5)} ${f1(heel.y + 2.2)}`,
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
 */
function drawAnatomicalArm(
  sh: Pt, el: Pt, wr: Pt,
  skinFill: string, shirtFill: string,
  P: Palette,
  handStyle: HandStyle,
  facing: 1 | -1 | 0,
  isNear: boolean,
): Prim[] {
  const out: Prim[] = [];
  // Upper arm (skin) with biceps/triceps curve (lateral edges only -> zero elbow seam)
  out.push(...sculptedSegment(sh, el, 6.2, 4.9, 1.3, 0.9, 0.44, skinFill, P.outline, 0.8, true));
  // Seamless fill-only elbow joint bridge
  out.push({ k: "circle", cx: f1(el.x), cy: f1(el.y), r: 4.8, fill: skinFill });
  // Forearm with brachioradialis muscle fullness near elbow tapering to slender wrist
  out.push(...sculptedSegment(el, wr, 4.7, 3.1, 1.2, 0.7, 0.32, skinFill, P.outline, 0.8, true));
  // Subtle forearm tone highlight on foreground arm
  if (isNear && len(sub(wr, el)) > 14) {
    const u = unit(sub(wr, el));
    const n = perp(u);
    out.push(line(
      add(lerpPt(el, wr, 0.18), mul(n, -1.6)),
      add(lerpPt(el, wr, 0.72), mul(n, -1.1)),
      P.skinHi, 1.2, 0.35,
    ));
  }
  // Fitted short-sleeve athletic T-shirt sleeve cap (covers upper 42% of humerus)
  out.push(...limbGarmentCuff(sh, el, 0.42, 7.6, 6.9, shirtFill, P.shirtRim, P.outline));
  // Sculpted hand
  out.push(...sculptedHand(el, wr, skinFill, P, handStyle, facing));
  return out;
}

/** Modern athletic running/training sneaker with collar cut, midsole foam & outsole. */
function sculptedShoe(ankle: Pt, toe: Pt, upper: string, P: Palette, isFront = false): Prim[] {
  if (isFront) {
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
  const dir = unit(sub(toe, ankle));
  const n = perp(dir);
  const down = n.y >= 0 ? n : mul(n, -1);
  const heel = sub(ankle, mul(dir, 6.0));
  const front = add(toe, mul(dir, 2.8));
  const collarBack = sub(heel, mul(down, 5.2));
  const instep = sub(add(ankle, mul(dir, 4.2)), mul(down, 6.2));
  const toeTop = sub(front, mul(down, 2.6));
  const botH = add(heel, mul(down, 3.8));
  const botM = add(mid(heel, front), mul(down, 3.5));
  const botF = add(front, mul(down, 3.6));

  const upperD = [
    `M ${f1(botH.x)} ${f1(botH.y)}`,
    `Q ${f1(heel.x - dir.x * 1.5)} ${f1(heel.y - dir.y * 1.5)} ${f1(collarBack.x)} ${f1(collarBack.y)}`,
    `Q ${f1(ankle.x)} ${f1(ankle.y - down.y * 2.5)} ${f1(instep.x)} ${f1(instep.y)}`,
    `C ${f1(instep.x + dir.x * 5)} ${f1(instep.y + down.y * 1.5)} ${f1(toeTop.x - dir.x * 4)} ${f1(toeTop.y - down.y * 1.2)} ${f1(toeTop.x)} ${f1(toeTop.y)}`,
    `Q ${f1(front.x + dir.x * 1.4)} ${f1(front.y)} ${f1(botF.x)} ${f1(botF.y)}`,
    `Q ${f1(botM.x)} ${f1(botM.y)} ${f1(botH.x)} ${f1(botH.y)}`,
    "Z",
  ].join(" ");
  const soleD = [
    `M ${f1(botH.x)} ${f1(botH.y)}`,
    `Q ${f1(botM.x)} ${f1(botM.y)} ${f1(botF.x)} ${f1(botF.y)}`,
    `L ${f1(botF.x + down.x * 2.7)} ${f1(botF.y + down.y * 2.7)}`,
    `Q ${f1(botM.x + down.x * 2.4)} ${f1(botM.y + down.y * 2.4)} ${f1(botH.x + down.x * 2.9)} ${f1(botH.y + down.y * 2.9)}`,
    "Z",
  ].join(" ");
  const stripeA = add(heel, add(mul(dir, 5.5), mul(down, 0.2)));
  const stripeB = add(heel, add(mul(dir, 14.5), mul(down, 1.4)));
  return [
    { k: "path", d: upperD, fill: upper, stroke: P.outline, w: 0.85, join: "round" },
    line(stripeA, stripeB, P.sole, 1.5, 0.72),
    { k: "path", d: soleD, fill: P.sole, stroke: P.soleEdge, w: 0.7, join: "round" },
  ];
}

/**
 * Full anatomical leg: quadriceps/hamstring thigh + seamless knee + sculpted
 * gastrocnemius calf tapering to slender ankle + fitted mid-thigh athletic
 * shorts leg + modern athletic sneaker.
 */
function drawAnatomicalLeg(
  hip: Pt, kn: Pt, an: Pt, toe: Pt,
  skinFill: string, shortsFill: string, shoeFill: string,
  P: Palette,
  view: "side" | "front",
  facing: 1 | -1 | 0,
  isNear: boolean,
  sideSign: 1 | -1, // for front view symmetry
): Prim[] {
  const out: Prim[] = [];
  const thighDir = unit(sub(kn, hip));
  const thighN = perp(thighDir);
  // Determine which normal points to the anterior (front/quad) side
  let frontIsLeft = true;
  if (view === "front") {
    frontIsLeft = sideSign > 0;
  } else {
    const faceX = facing === -1 ? -1 : 1;
    // Use foot toe direction or facing vector to find anterior side of thigh/calf
    const footDir = sub(toe, an);
    const refX = Math.abs(footDir.x) > 4 ? Math.sign(footDir.x) : faceX;
    frontIsLeft = thighN.x * refX >= 0;
  }
  const quadBulge = frontIsLeft ? 2.6 : 1.5;
  const hamBulge = frontIsLeft ? 1.5 : 2.6;

  // Bare anatomical thigh (quadriceps + hamstring curve, seamless at knee)
  out.push(...sculptedSegment(hip, kn, 9.4, 6.2, quadBulge, hamBulge, 0.42, skinFill, P.outline, 0.85, true));
  // Seamless patella / knee joint bridge
  out.push({ k: "circle", cx: f1(kn.x), cy: f1(kn.y), r: 6.1, fill: skinFill });

  // Lower leg: distinct posterior gastrocnemius calf belly tapering to slender ankle!
  const shinDir = unit(sub(an, kn));
  const shinN = perp(shinDir);
  let calfIsLeft = false;
  if (view === "front") {
    calfIsLeft = sideSign < 0;
  } else {
    const footDir = sub(toe, an);
    const refX = Math.abs(footDir.x) > 4 ? Math.sign(footDir.x) : (facing === -1 ? -1 : 1);
    // Posterior calf is opposite to anterior shin/toe direction
    calfIsLeft = shinN.x * refX < 0;
  }
  const shinL = view === "front" ? 1.6 : (calfIsLeft ? 3.2 : 0.4);
  const shinR = view === "front" ? 1.6 : (calfIsLeft ? 0.4 : 3.2);
  out.push(...sculptedSegment(kn, an, 5.9, 3.6, shinL, shinR, 0.34, skinFill, P.outline, 0.85, true));

  // Subtle calf/quad light definition on foreground leg
  if (isNear && view === "side") {
    const calfSide = calfIsLeft ? 1 : -1;
    out.push(line(
      add(lerpPt(kn, an, 0.22), mul(shinN, calfSide * 2.8)),
      add(lerpPt(kn, an, 0.56), mul(shinN, calfSide * 1.4)),
      P.skinShade, 1.15, 0.36,
    ));
  }

  // Fitted mid-thigh athletic shorts leg (covers upper 46% of thigh)
  out.push(...limbGarmentCuff(hip, kn, 0.46, 10.6, 8.9, shortsFill, P.shortsRim, P.outline));

  // Short white athletic ankle sock collar
  const sockTop = lerpPt(kn, an, 0.88);
  out.push(...sculptedSegment(sockTop, an, 3.8, 3.6, 0.2, 0.2, 0.5, P.sole, P.soleEdge, 0.5));

  // Athletic sneaker
  out.push(...sculptedShoe(an, toe, shoeFill, P, view === "front"));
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
  switch (id) {
    case "doorway_chest_stretch":
      // Architectural 3/4 doorway opening showing jamb depth clearly
      out.push({ k: "rect", x: 188, y: 18, w: 70, h: GROUND_Y - 18, rx: 2, fill: P.propRecess });
      out.push({ k: "rect", x: 180, y: 18, w: 12, h: GROUND_Y - 18, rx: 2, fill: P.prop, stroke: P.outline, sw: 0.9 });
      out.push({ k: "rect", x: 188, y: 18, w: 4, h: GROUND_Y - 18, rx: 1, fill: P.propDark, opacity: 0.45 });
      out.push({ k: "rect", x: 252, y: 18, w: 12, h: GROUND_Y - 18, rx: 2, fill: P.prop, stroke: P.outline, sw: 0.9 });
      out.push({ k: "rect", x: 172, y: 10, w: 100, h: 12, rx: 3, fill: P.propDark, stroke: P.outline, sw: 0.9 });
      break;
    case "wall_angels":
      out.push({ k: "rect", x: 68, y: 16, w: 184, h: GROUND_Y - 16, rx: 10, fill: P.propLight, stroke: P.prop, sw: 1.2 });
      out.push({ k: "rect", x: 68, y: GROUND_Y - 11, w: 184, h: 11, rx: 2, fill: P.prop });
      break;
    case "chin_tucks":
      out.push({ k: "rect", x: 102, y: 16, w: 24, h: GROUND_Y - 16, rx: 3, fill: P.propLight, stroke: P.prop, sw: 1 });
      out.push({ k: "rect", x: 122, y: 16, w: 6, h: GROUND_Y - 16, rx: 2, fill: P.prop });
      out.push({ k: "rect", x: 102, y: GROUND_Y - 11, w: 26, h: 11, rx: 2, fill: P.propDark });
      // Subtle vertical cervical alignment guide line
      out.push(line({ x: 141, y: 18 }, { x: 141, y: 100 }, P.guide, 1.3, 0.35, "3 4"));
      break;
    case "half_kneeling_hip_flexor":
      out.push(...yogaMat(P, 121));
      break;
    case "dead_bug":
      out.push(...yogaMat(P));
      // Lumbar-contact check indicator under lower back
      out.push({ k: "rect", x: 122, y: MAT_TOP - 2, w: 24, h: 3.5, rx: 1.5, fill: P.guide, opacity: 0.55 });
      break;
    case "glute_bridge":
    case "posterior_tilt_plank":
      out.push(...yogaMat(P));
      break;
    case "one_arm_row":
      // Realistic knee-height padded gym bench (top y = 167, slim pad so hanging dumbbell reads cleanly)
      out.push(line({ x: 78, y: 175 }, { x: 70, y: GROUND_Y }, P.propDark, 6.0));
      out.push(line({ x: 172, y: 175 }, { x: 180, y: GROUND_Y }, P.propDark, 6.0));
      out.push(line({ x: 74, y: 198 }, { x: 176, y: 198 }, P.prop, 3.5));
      out.push({ k: "rect", x: 66, y: 166, w: 120, h: 10, rx: 4.5, fill: P.propDark, stroke: P.outline, sw: 0.9 });
      out.push({ k: "rect", x: 68, y: 166, w: 116, h: 4.5, rx: 2.5, fill: P.prop });
      break;
    case WALK_ID: {
      const shift = (frame.extras.strideT ?? 0) * 60;
      for (let i = 0; i < 6; i++) {
        const rawX = 18 + i * 58 - shift;
        const x = rawX < -10 ? rawX + 348 : rawX;
        out.push(line({ x, y: GROUND_Y + 9 }, { x: x + 28, y: GROUND_Y + 9 }, P.propDark, 3.0, 0.45));
      }
      out.push(line({ x: 160, y: 18 }, { x: 160, y: 196 }, P.guide, 1.4, 0.28, "4 5"));
      out.push(line({ x: 108, y: 66 }, { x: 128, y: 66 }, P.guide, 2.0, 0.28));
      out.push(line({ x: 98, y: 82 }, { x: 124, y: 82 }, P.guide, 1.8, 0.22));
      out.push(line({ x: 112, y: 98 }, { x: 128, y: 98 }, P.guide, 1.6, 0.18));
      break;
    }
    default:
      break;
  }
  return out;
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

    // Anatomical neck + trapezius slope extending cleanly up behind chin/jaw
    const neckTopY = j.head.y + 4;
    const neckD = [
      `M ${f1(shMid.x - 13)} ${f1(yTop + 2)}`,
      `Q ${f1(shMid.x - 6.2)} ${f1(j.neck.y + 3)} ${f1(j.neck.x - 5.2)} ${f1(neckTopY)}`,
      `L ${f1(j.neck.x + 5.2)} ${f1(neckTopY)}`,
      `Q ${f1(shMid.x + 6.2)} ${f1(j.neck.y + 3)} ${f1(shMid.x + 13)} ${f1(yTop + 2)}`,
      "Z",
    ].join(" ");
    out.push({ k: "path", d: neckD, fill: P.skin, stroke: P.outline, w: 0.75, join: "round" });

    // Tailored athletic shorts pelvis base with subtle split seam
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
    // Shorts waistband stripe
    out.push(line({ x: hipMid.x - hipHalf + 1, y: yHem + 0.5 }, { x: hipMid.x + hipHalf - 1, y: yHem + 0.5 }, P.shortsRim, 2.2, 0.5));

    // Athletic V-taper performance T-shirt torso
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

    // Crew-neck collar trim + subtle pectoral contour shading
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
  const spine = unit(sub(shMid, hipMid));
  let frontNormal = perp(spine);
  if (id === "dead_bug" || id === "glute_bridge") {
    if (frontNormal.y > 0) frontNormal = mul(frontNormal, -1);
  } else if (id === "posterior_tilt_plank" || id === "one_arm_row") {
    if (frontNormal.y < 0) frontNormal = mul(frontNormal, -1);
  } else if (facing !== 0) {
    if (frontNormal.x * facing < 0) frontNormal = mul(frontNormal, -1);
  }

  // Anatomical neck extending from shoulder/collar seamlessly up into skull base (zero gap!)
  const neckIntoHead = lerpPt(j.neck, j.head, 0.58);
  out.push(...sculptedSegment(shMid, neckIntoHead, 6.2, 5.2, 0.5, 0.5, 0.45, P.skin, P.outline, 0.75, true));

  // Responsive anatomical torso landmarks
  const lumbarSag = id === "posterior_tilt_plank" ? (extras.lumbarSag ?? 0) * 3.8 : 0;
  const upperChest = add(lerpPt(hipMid, shMid, 0.78), mul(frontNormal, 11.4));
  const upperBack = sub(lerpPt(hipMid, shMid, 0.80), mul(frontNormal, 9.8));
  const bellyDepth = id === "stomach_vacuum"
    ? 1.5 + (extras.belly ?? 10) * 0.65
    : 8.6 + lumbarSag * 0.7;
  const waistFront = add(lerpPt(hipMid, shMid, 0.36), mul(frontNormal, bellyDepth));
  const lowerBack = sub(lerpPt(hipMid, shMid, 0.42), mul(frontNormal, 7.6 - lumbarSag));
  const hemCenter = add(hipMid, mul(spine, 6.5));
  const hemFront = add(hemCenter, mul(frontNormal, id === "stomach_vacuum" ? Math.max(7.2, bellyDepth + 1.2) : 9.2));
  const hemBack = sub(hemCenter, mul(frontNormal, 9.6));
  const hipFront = add(hipMid, mul(frontNormal, 8.8));
  const glutePeak = sub(sub(hipMid, mul(spine, 3.5)), mul(frontNormal, 12.2));
  const hipBase = sub(hipMid, mul(spine, 9.5));
  const shoulderCap = add(shMid, mul(spine, 6.8));

  // Tailored athletic shorts pelvis wrap (with sculpted glute curve)
  const hipD = [
    `M ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    `L ${f1(hemFront.x)} ${f1(hemFront.y)}`,
    `Q ${f1(hipFront.x)} ${f1(hipFront.y)} ${f1(add(hipBase, mul(frontNormal, 4.5)).x)} ${f1(add(hipBase, mul(frontNormal, 4.5)).y)}`,
    `Q ${f1(sub(hipBase, mul(frontNormal, 5.5)).x)} ${f1(sub(hipBase, mul(frontNormal, 5.5)).y)} ${f1(glutePeak.x)} ${f1(glutePeak.y)}`,
    `Q ${f1(sub(hipMid, mul(frontNormal, 10.8)).x)} ${f1(sub(hipMid, mul(frontNormal, 10.8)).y)} ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    "Z",
  ].join(" ");
  out.push({ k: "path", d: hipD, fill: P.shorts, stroke: P.outline, w: 0.9, join: "round" });

  // Fitted athletic T-shirt torso with anatomical chest & spinal curve
  const torsoD = [
    `M ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    `C ${f1(lowerBack.x)} ${f1(lowerBack.y)} ${f1(sub(lerpPt(hipMid, shMid, 0.65), mul(frontNormal, 10.2)).x)} ${f1(sub(lerpPt(hipMid, shMid, 0.65), mul(frontNormal, 10.2)).y)} ${f1(upperBack.x)} ${f1(upperBack.y)}`,
    `Q ${f1(shoulderCap.x)} ${f1(shoulderCap.y)} ${f1(add(shMid, add(mul(spine, 4.2), mul(frontNormal, 7.5))).x)} ${f1(add(shMid, add(mul(spine, 4.2), mul(frontNormal, 7.5))).y)}`,
    `C ${f1(upperChest.x)} ${f1(upperChest.y)} ${f1(waistFront.x)} ${f1(waistFront.y)} ${f1(hemFront.x)} ${f1(hemFront.y)}`,
    "Z",
  ].join(" ");
  out.push({ k: "path", d: torsoD, fill: P.shirt, stroke: P.outline, w: 0.95, join: "round" });

  // Subtle athletic chest/ribcage highlight seam
  const hiA = add(lerpPt(hipMid, shMid, 0.80), mul(frontNormal, 7.8));
  const hiB = add(lerpPt(hipMid, shMid, 0.36), mul(frontNormal, Math.max(2.0, bellyDepth - 3.2)));
  out.push({
    k: "path",
    d: `M ${f1(hiA.x)} ${f1(hiA.y)} Q ${f1(add(mid(hiA, hiB), mul(frontNormal, 1.5)).x)} ${f1(add(mid(hiA, hiB), mul(frontNormal, 1.5)).y)} ${f1(hiB.x)} ${f1(hiB.y)}`,
    fill: "none", stroke: P.shirtHi, w: 1.8, opacity: 0.34,
  });
  return out;
}

/** Realistic human head with sculpted profile/jawline, nose, brow, ear, and layered athletic hair. */
function sculptedHead(
  id: string, head: Pt, neck: Pt, view: "side" | "front", facing: 1 | -1 | 0, P: Palette,
): Prim[] {
  const out: Prim[] = [];
  if (view === "front") {
    // Symmetric ears
    out.push({ k: "ellipse", cx: f1(head.x - 11.4), cy: f1(head.y + 1.0), rx: 2.3, ry: 3.8, fill: P.skinFar, stroke: P.outline, sw: 0.7 });
    out.push({ k: "ellipse", cx: f1(head.x + 11.4), cy: f1(head.y + 1.0), rx: 2.3, ry: 3.8, fill: P.skinFar, stroke: P.outline, sw: 0.7 });
    // Sculpted jaw & cheekbone silhouette (not an egg!)
    const faceD = [
      `M ${f1(head.x)} ${f1(head.y - 14.2)}`,
      `C ${f1(head.x + 9.2)} ${f1(head.y - 14.2)} ${f1(head.x + 11.5)} ${f1(head.y - 7.5)} ${f1(head.x + 10.8)} ${f1(head.y + 0.8)}`,
      `C ${f1(head.x + 10.2)} ${f1(head.y + 7.2)} ${f1(head.x + 5.6)} ${f1(head.y + 12.6)} ${f1(head.x)} ${f1(head.y + 13.6)}`,
      `C ${f1(head.x - 5.6)} ${f1(head.y + 12.6)} ${f1(head.x - 10.2)} ${f1(head.y + 7.2)} ${f1(head.x - 10.8)} ${f1(head.y + 0.8)}`,
      `C ${f1(head.x - 11.5)} ${f1(head.y - 7.5)} ${f1(head.x - 9.2)} ${f1(head.y - 14.2)} ${f1(head.x)} ${f1(head.y - 14.2)}`,
      "Z",
    ].join(" ");
    out.push({ k: "path", d: faceD, fill: P.skin, stroke: P.outline, w: 0.85, join: "round" });
    // Layered athletic short hair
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
    // Subtle anatomical facial features (brows, eyes, nose bridge shadow, calm mouth)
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

  // Side view: oriented head frame with true anatomical facial profile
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

  const pt = (fAmt: number, uAmt: number): Pt => add(head, add(mul(face, fAmt), mul(up, uAmt)));
  // Cranial + facial profile landmarks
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
    `C ${f1(occiput.x - face.x * 0.5 + up.x * 5)} ${f1(occiput.y - face.y * 0.5 + up.y * 5)} ${f1(backCrown.x)} ${f1(backCrown.y)} ${f1(crown.x)} ${f1(crown.y)}`,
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
    `C ${f1(pt(-13.4, -0.5).x)} ${f1(pt(-13.4, -0.5).y)} ${f1(pt(-12.2, 9.8).x)} ${f1(pt(-12.2, 9.8).y)} ${f1(pt(-1.5, 15.2).x)} ${f1(pt(-1.5, 15.2).y)}`,
    `C ${f1(pt(7.2, 15.6).x)} ${f1(pt(7.2, 15.6).y)} ${f1(pt(11.4, 11.4).x)} ${f1(pt(11.4, 11.4).y)} ${f1(pt(9.2, 7.6).x)} ${f1(pt(9.2, 7.6).y)}`,
    `Q ${f1(pt(4.5, 9.0).x)} ${f1(pt(4.5, 9.0).y)} ${f1(pt(-0.6, 6.2).x)} ${f1(pt(-0.6, 6.2).y)}`,
    `Q ${f1(pt(-3.5, 3.0).x)} ${f1(pt(-3.5, 3.0).y)} ${f1(pt(-4.2, -1.8).x)} ${f1(pt(-4.2, -1.8).y)}`,
    `Q ${f1(pt(-6.6, -2.5).x)} ${f1(pt(-6.6, -2.5).y)} ${f1(pt(-9.2, -5.0).x)} ${f1(pt(-9.2, -5.0).y)}`,
    "Z",
  ].join(" ");

  out.push({ k: "path", d: headD, fill: P.skin, stroke: P.outline, w: 0.85, join: "round" });
  out.push({ k: "path", d: hairD, fill: P.hair, join: "round" });
  // Subtle hair highlight strand
  out.push({
    k: "path",
    d: `M ${f1(pt(-6.8, 10.6).x)} ${f1(pt(-6.8, 10.6).y)} Q ${f1(pt(-0.5, 13.0).x)} ${f1(pt(-0.5, 13.0).y)} ${f1(pt(5.8, 11.4).x)} ${f1(pt(5.8, 11.4).y)}`,
    fill: "none", stroke: P.hairHi, w: 1.5, opacity: 0.52,
  });
  // Detailed anatomical ear
  const ear = pt(-2.2, -1.5);
  out.push({ k: "ellipse", cx: f1(ear.x), cy: f1(ear.y), rx: 2.3, ry: 3.1, fill: P.skin, stroke: P.skinShade, sw: 0.75 });
  // Brow & realistic profile eye (not a giant dot)
  out.push(line(pt(5.6, 3.6), pt(9.2, 3.8), "#261D18", 1.2, 0.78));
  out.push({ k: "ellipse", cx: f1(pt(7.2, 1.6).x), cy: f1(pt(7.2, 1.6).y), rx: 1.4, ry: 0.9, fill: "#231B16", opacity: 0.86 });
  // Subtle jaw shadow line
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
    return { k: "ellipse", cx: 146, cy: GROUND_Y + 2, rx: 78, ry: 5.5, fill: P.shadow };
  }
  const cx = (j.anL.x + j.anR.x) / 2;
  const rx = Math.max(34, Math.abs(j.anL.x - j.anR.x) / 2 + 22);
  return { k: "ellipse", cx: f1(cx), cy: GROUND_Y + 2, rx: f1(rx), ry: 5.5, fill: P.shadow };
}

/**
 * Target-muscle radial aura + anatomically aligned muscle-belly fiber ribbon
 * anchored to the live pose skeleton.
 */
function targetMuscleOverlay(id: string, frame: PoseFrame, amount: number, P: Palette): Prim[] {
  const out: Prim[] = [];
  const j = frame.joints;
  const glowOp = id === WALK_ID ? 0.25 : 0.24 + amount * 0.42;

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
      add(lerpPt(a, b, 0.22), mul(n, rA * 0.45)),
      add(lerpPt(a, b, 0.78), mul(n, rB * 0.45)),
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
      out.push(...band(add(j.shL, { x: 4, y: 12 }), add(j.shL, { x: 14, y: 3 }), 5.2, 3.6, 1.8));
      break;
    case "half_kneeling_hip_flexor":
      out.push(...band(add(j.hipR, { x: 5, y: 4 }), lerpPt(j.hipR, j.knR, 0.72), 4.6, 3.8, 1.5));
      break;
    case "stomach_vacuum":
      out.push(...band(add(lerpPt(j.pelvis, j.shL, 0.62), { x: 6, y: 0 }), add(lerpPt(j.pelvis, j.shL, 0.14), { x: 6, y: 0 }), 4.5, 4.2, 1.2));
      break;
    case "dead_bug":
      out.push(...band(add(lerpPt(j.shL, j.pelvis, 0.26), { x: 0, y: -5 }), add(lerpPt(j.shL, j.pelvis, 0.84), { x: 0, y: -5 }), 4.4, 4.4, 1.0));
      break;
    case "glute_bridge":
      out.push(...band(add(j.pelvis, { x: -3, y: 3 }), lerpPt(j.hipL, j.knL, 0.52), 6.2, 4.2, 2.0));
      break;
    case "posterior_tilt_plank":
      // Core + glute band + neutral spine alignment guide at peak tuck
      out.push(...band(lerpPt(j.shL, j.pelvis, 0.35), lerpPt(j.pelvis, j.knL, 0.25), 5.0, 4.5, 1.2));
      if (amount > 0.35) {
        out.push(line(
          { x: j.shL.x, y: j.shL.y - 11 },
          { x: j.anL.x, y: j.anL.y - 8 },
          P.guide, 1.5, (amount - 0.35) * 0.75, "4 4",
        ));
      }
      break;
    case "chin_tucks":
      out.push(...band(add(j.neck, { x: 2, y: -5 }), add(j.shL, { x: 2, y: -2 }), 3.6, 3.6, 1.0));
      break;
    case "wall_angels":
    case "band_pull_apart":
      out.push(...band(add(j.shL, { x: 8, y: 2 }), add(j.shL, { x: 17, y: 15 }), 4.6, 3.4, 1.2));
      out.push(...band(add(j.shR, { x: -8, y: 2 }), add(j.shR, { x: -17, y: 15 }), 4.6, 3.4, 1.2));
      break;
    case "lateral_raise":
      out.push(...band(add(j.shL, { x: -2, y: -2 }), lerpPt(j.shL, j.elL, 0.44), 5.0, 3.8, 1.4));
      out.push(...band(add(j.shR, { x: 2, y: -2 }), lerpPt(j.shR, j.elR, 0.44), 5.0, 3.8, 1.4));
      break;
    case "one_arm_row":
      out.push(...band(add(j.shL, { x: 10, y: 0 }), add(j.pelvis, { x: -6, y: -2 }), 5.4, 4.2, 1.8));
      break;
    case "romanian_deadlift":
      out.push(...band(add(j.hipL, { x: -5, y: 4 }), add(lerpPt(j.hipL, j.knL, 0.78), { x: -5, y: 0 }), 5.6, 3.8, 1.8));
      break;
    case "reverse_lunge":
      out.push(...band(add(j.hipL, { x: 2, y: -2 }), lerpPt(j.hipL, j.knL, 0.80), 5.6, 4.0, 1.8));
      break;
    default:
      break;
  }
  return out;
}

function handStyleFor(id: string, isNear: boolean): HandStyle {
  if (id === "lateral_raise" || id === "band_pull_apart" || id === "romanian_deadlift") return "grip";
  if (id === "one_arm_row") return isNear ? "grip" : "flat_mat";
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
    // Symmetric front view: legs under shorts -> torso -> head -> arms -> equipment
    out.push(...drawAnatomicalLeg(j.hipR, j.knR, j.anR, j.toeR, P.skin, P.shorts, P.shoe, P, "front", facing, true, -1));
    out.push(...drawAnatomicalLeg(j.hipL, j.knL, j.anL, j.toeL, P.skin, P.shorts, P.shoe, P, "front", facing, true, 1));
    out.push(...sculptedTorso(id, j, view, facing, frame.extras, P));
    out.push(...sculptedHead(id, j.head, j.neck, view, facing, P));
    out.push(...drawAnatomicalArm(j.shR, j.elR, j.wrR, P.skin, P.shirt, P, handStyleFor(id, true), facing, true));
    out.push(...drawAnatomicalArm(j.shL, j.elL, j.wrL, P.skin, P.shirt, P, handStyleFor(id, true), facing, true));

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
      const sag = (1 - amount) * 10;
      const ctrl = { x: (j.wrL.x + j.wrR.x) / 2, y: Math.max(j.wrL.y, j.wrR.y) + sag };
      const bandD = `M ${f1(j.wrL.x)} ${f1(j.wrL.y)} Q ${f1(ctrl.x)} ${f1(ctrl.y)} ${f1(j.wrR.x)} ${f1(j.wrR.y)}`;
      out.push(
        { k: "path", d: bandD, fill: "none", stroke: P.band, w: 6.0, join: "round" },
        { k: "path", d: bandD, fill: "none", stroke: P.bandHi, w: 1.8, join: "round", opacity: 0.72 },
        ...sculptedHand(j.elR, j.wrR, P.skin, P, "grip", facing),
        ...sculptedHand(j.elL, j.wrL, P.skin, P, "grip", facing),
      );
    }
    return out;
  }

  // Side view Layer 1: far side limbs (richer shaded depth separation)
  out.push(...drawAnatomicalLeg(j.hipR, j.knR, j.anR, j.toeR, P.skinFar, P.shortsFar, P.shoeFar, P, "side", facing, false, -1));
  out.push(...drawAnatomicalArm(j.shR, j.elR, j.wrR, P.skinFar, P.shirtFar, P, handStyleFor(id, false), facing, false));

  if (id === "romanian_deadlift") {
    out.push(...dumbbell(j.wrR, 0, P));
  }

  // Layer 2: sculpted torso + neck + shorts
  out.push(...sculptedTorso(id, j, view, facing, frame.extras, P));

  // Layer 3: sculpted head + facial profile + hair
  out.push(...sculptedHead(id, j.head, j.neck, view, facing, P));

  // Layer 4: near side limbs (foreground)
  out.push(...drawAnatomicalLeg(j.hipL, j.knL, j.anL, j.toeL, P.skin, P.shorts, P.shoe, P, "side", facing, true, 1));
  out.push(...drawAnatomicalArm(j.shL, j.elL, j.wrL, P.skin, P.shirt, P, handStyleFor(id, true), facing, true));

  // Layer 5: foreground handheld equipment + curled gripping fingers on top
  if (id === "romanian_deadlift") {
    out.push(...dumbbell(j.wrL, 0, P), ...sculptedHand(j.elL, j.wrL, P.skin, P, "grip", facing));
  } else if (id === "one_arm_row") {
    out.push(...dumbbell(j.wrL, 0.14, P), ...sculptedHand(j.elL, j.wrL, P.skin, P, "grip", facing));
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
    // Studio backdrop gradient + soft radial key-light halo + floor plane
    { k: "rect", x: 0, y: 0, w: 320, h: 240, rx: 0, fill: "url(#pc_bg)" },
    { k: "circle", cx: 160, cy: 110, r: 102, fill: "url(#pc_halo)" },
    { k: "rect", x: 0, y: GROUND_Y, w: 320, h: 28, rx: 0, fill: P.floor },
    line({ x: 0, y: GROUND_Y }, { x: 320, y: GROUND_Y }, P.floorLine, 1.4),
    ...props(id, frame, P),
    ...figure(id, frame, amount, P),
    ...targetMuscleOverlay(id, frame, amount, P),
  ];

  // Sleek curved dashed motion arrows
  if (def) {
    for (const a of def.arrows) {
      out.push(...motionArrow(a.from, a.to, a.fadeIn ? 0.35 + amount * 0.65 : 1, P, a.ctrl));
    }
  }
  return out;
}
