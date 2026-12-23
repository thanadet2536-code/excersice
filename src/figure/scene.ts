// Studio-grade pure vector scene builder: turns a pose frame into crisp,
// shaded anatomical drawing primitives shared by ExerciseFigure.tsx and
// scripts/contact-sheet.mjs. Zero react-native imports.

import { POSES, WALK_ID, frameFor } from "./poses.ts";
import type { EllipseSpec, Joints, PoseFrame, Pt } from "./poses.ts";

export type Prim =
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; w: number; opacity?: number; dash?: string; cap?: "round" | "butt" }
  | { k: "circle"; cx: number; cy: number; r: number; fill: string; opacity?: number; stroke?: string; sw?: number }
  | { k: "ellipse"; cx: number; cy: number; rx: number; ry: number; fill: string; opacity?: number; stroke?: string; sw?: number }
  | { k: "rect"; x: number; y: number; w: number; h: number; rx: number; fill: string; opacity?: number; stroke?: string; sw?: number }
  | { k: "path"; d: string; fill: string; stroke?: string; w?: number; opacity?: number; join?: "round" | "miter"; dash?: string };

export const FIGURE_COLORS = {
  bg: "#F8F4EC",
  halo: "#EFE8D9",
  floor: "#EBE3D3",
  floorLine: "#D7CCB6",
  prop: "#CFC2AB",
  propLight: "#E6DDCC",
  propDark: "#9F8B6D",
  propRecess: "#DED4C0",
  matTop: "#8FD1BA",
  matSide: "#4B9C84",
  skin: "#F0BA92",
  skinFar: "#D59C73",
  skinShade: "#C2845A",
  hair: "#271F19",
  hairHi: "#44362C",
  shirt: "#0E7C6B",
  shirtHi: "#239B88",
  shirtFar: "#095B4F",
  pants: "#183D32",
  pantsFar: "#0F2921",
  shoe: "#D44B27",
  shoeFar: "#A9381B",
  sole: "#FFFFFF",
  highlight: "#E0552E",
  arrow: "#D44B27",
  guide: "#0E7C6B",
  dumbbell: "#2C3A47",
  dumbbellHi: "#5B6D7E",
  band: "#D44B27",
  bandHi: "#F27D5B",
  outline: "rgba(20,43,34,0.22)",
  shadow: "rgba(18,59,47,0.14)",
};

const C = FIGURE_COLORS;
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

function line(a: Pt, b: Pt, stroke: string, w: number, opacity?: number, dash?: string): Prim {
  return { k: "line", x1: f1(a.x), y1: f1(a.y), x2: f1(b.x), y2: f1(b.y), stroke, w, opacity, dash, cap: "round" };
}

/** Smooth tapered anatomical capsule segment with circular end caps. */
function taperedLimb(
  a: Pt, b: Pt, rA: number, rB: number, fill: string, stroke?: string, sw = 1.1,
): Prim {
  const dir = unit(sub(b, a));
  const n = perp(dir);
  const p1 = add(a, mul(n, rA));
  const p2 = add(b, mul(n, rB));
  const p3 = sub(b, mul(n, rB));
  const p4 = sub(a, mul(n, rA));
  const d = [
    `M ${f1(p1.x)} ${f1(p1.y)}`,
    `L ${f1(p2.x)} ${f1(p2.y)}`,
    `A ${f1(rB)} ${f1(rB)} 0 0 0 ${f1(p3.x)} ${f1(p3.y)}`,
    `L ${f1(p4.x)} ${f1(p4.y)}`,
    `A ${f1(rA)} ${f1(rA)} 0 0 0 ${f1(p1.x)} ${f1(p1.y)}`,
    "Z",
  ].join(" ");
  return { k: "path", d, fill, stroke, w: stroke ? sw : undefined, join: "round" };
}

/** Sculpted rounded hand extending subtly along forearm vector. */
function sculptedHand(elbow: Pt, wrist: Pt, fill: string): Prim {
  const dir = unit(sub(wrist, elbow));
  const tip = add(wrist, mul(dir, 5.5));
  return taperedLimb(wrist, tip, 4.4, 3.6, fill, C.outline, 0.8);
}

/** Oriented athletic sneaker with white midsole stripe (supports front view cleanly). */
function sculptedShoe(ankle: Pt, toe: Pt, upper: string, isFront = false): Prim[] {
  if (isFront) {
    const cx = ankle.x;
    const baseY = GROUND_Y;
    const upperD = [
      `M ${f1(cx - 8.5)} ${f1(baseY - 2.5)}`,
      `Q ${f1(cx - 8)} ${f1(baseY - 10.5)} ${f1(cx)} ${f1(baseY - 11.2)}`,
      `Q ${f1(cx + 8)} ${f1(baseY - 10.5)} ${f1(cx + 8.5)} ${f1(baseY - 2.5)}`,
      "Z",
    ].join(" ");
    const soleD = [
      `M ${f1(cx - 9)} ${f1(baseY - 2.8)}`,
      `L ${f1(cx + 9)} ${f1(baseY - 2.8)}`,
      `L ${f1(cx + 8.5)} ${f1(baseY)}`,
      `L ${f1(cx - 8.5)} ${f1(baseY)}`,
      "Z",
    ].join(" ");
    return [
      { k: "path", d: upperD, fill: upper, stroke: C.outline, w: 0.9, join: "round" },
      { k: "path", d: soleD, fill: C.sole, stroke: C.outline, w: 0.7, join: "round" },
    ];
  }
  const dir = unit(sub(toe, ankle));
  const n = perp(dir);
  const down = n.y >= 0 ? n : mul(n, -1);
  const heel = sub(ankle, mul(dir, 5.5));
  const front = add(toe, mul(dir, 2.5));
  const topH = sub(heel, mul(down, 5.5));
  const topA = sub(add(ankle, mul(dir, 3)), mul(down, 7));
  const topF = sub(front, mul(down, 2.5));
  const botH = add(heel, mul(down, 4.0));
  const botF = add(front, mul(down, 4.0));

  const upperD = [
    `M ${f1(botH.x)} ${f1(botH.y)}`,
    `L ${f1(topH.x)} ${f1(topH.y)}`,
    `Q ${f1(topA.x)} ${f1(topA.y)} ${f1(topF.x)} ${f1(topF.y)}`,
    `Q ${f1(front.x)} ${f1(front.y)} ${f1(botF.x)} ${f1(botF.y)}`,
    "Z",
  ].join(" ");
  const soleD = [
    `M ${f1(botH.x)} ${f1(botH.y)}`,
    `L ${f1(botF.x)} ${f1(botF.y)}`,
    `L ${f1(botF.x + down.x * 2.2)} ${f1(botF.y + down.y * 2.2)}`,
    `L ${f1(botH.x + down.x * 2.2)} ${f1(botH.y + down.y * 2.2)}`,
    "Z",
  ].join(" ");
  return [
    { k: "path", d: upperD, fill: upper, stroke: C.outline, w: 0.9, join: "round" },
    { k: "path", d: soleD, fill: C.sole, stroke: C.outline, w: 0.7, join: "round" },
  ];
}

/** Realistic beveled dumbbell centered at wrist. */
function dumbbell(at: Pt, angle = 0): Prim[] {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const nx = -uy;
  const ny = ux;
  const barA = { x: at.x - ux * 11, y: at.y - uy * 11 };
  const barB = { x: at.x + ux * 11, y: at.y + uy * 11 };
  const plate = (offset: number): Prim[] => {
    const cx = at.x + ux * offset;
    const cy = at.y + uy * offset;
    const p1 = { x: cx - ux * 3.5 - nx * 8.5, y: cy - uy * 3.5 - ny * 8.5 };
    const p2 = { x: cx + ux * 3.5 - nx * 8.5, y: cy + uy * 3.5 - ny * 8.5 };
    const p3 = { x: cx + ux * 3.5 + nx * 8.5, y: cy + uy * 3.5 + ny * 8.5 };
    const p4 = { x: cx - ux * 3.5 + nx * 8.5, y: cy - uy * 3.5 + ny * 8.5 };
    const d = `M ${f1(p1.x)} ${f1(p1.y)} L ${f1(p2.x)} ${f1(p2.y)} L ${f1(p3.x)} ${f1(p3.y)} L ${f1(p4.x)} ${f1(p4.y)} Z`;
    const hiA = { x: cx - nx * 5.2, y: cy - ny * 5.2 };
    const hiB = { x: cx + nx * 2.5, y: cy + ny * 2.5 };
    return [
      { k: "path", d, fill: C.dumbbell, stroke: C.outline, w: 1, join: "round" },
      line(hiA, hiB, C.dumbbellHi, 1.5, 0.7),
    ];
  };
  return [
    line(barA, barB, C.dumbbellHi, 4.4),
    ...plate(-9.5),
    ...plate(9.5),
  ];
}

/** Sleek curved or straight motion arrow with crisp triangular arrowhead. */
function motionArrow(from: Pt, to: Pt, opacity: number, ctrl?: Pt): Prim[] {
  if (opacity <= 0.04) return [];
  const d = ctrl
    ? `M ${f1(from.x)} ${f1(from.y)} Q ${f1(ctrl.x)} ${f1(ctrl.y)} ${f1(to.x)} ${f1(to.y)}`
    : `M ${f1(from.x)} ${f1(from.y)} L ${f1(to.x)} ${f1(to.y)}`;
  const tangentRef = ctrl ?? from;
  const ang = Math.atan2(to.y - tangentRef.y, to.x - tangentRef.x);
  const headLen = 9.5;
  const p1 = { x: to.x - headLen * Math.cos(ang - 0.52), y: to.y - headLen * Math.sin(ang - 0.52) };
  const p2 = { x: to.x - headLen * Math.cos(ang + 0.52), y: to.y - headLen * Math.sin(ang + 0.52) };
  return [
    {
      k: "path", d, fill: "none", stroke: C.arrow, w: 3.0,
      opacity, dash: "5 4", join: "round",
    },
    {
      k: "path",
      d: `M ${f1(to.x)} ${f1(to.y)} L ${f1(p1.x)} ${f1(p1.y)} L ${f1(p2.x)} ${f1(p2.y)} Z`,
      fill: C.arrow, opacity, join: "round",
    },
  ];
}

function yogaMat(): Prim[] {
  return [
    { k: "rect", x: 24, y: MAT_TOP, w: 272, h: 12, rx: 6, fill: C.matSide, stroke: C.outline, sw: 0.8 },
    { k: "rect", x: 24, y: MAT_TOP, w: 272, h: 6.5, rx: 4, fill: C.matTop },
    { k: "circle", cx: 29, cy: MAT_TOP + 6, r: 5.8, fill: C.matTop, stroke: C.matSide, sw: 1.5 },
    { k: "circle", cx: 29, cy: MAT_TOP + 6, r: 2.2, fill: C.matSide },
  ];
}

function props(id: string, frame: PoseFrame): Prim[] {
  const out: Prim[] = [];
  switch (id) {
    case "doorway_chest_stretch":
      out.push({ k: "rect", x: 204, y: 18, w: 68, h: GROUND_Y - 18, rx: 2, fill: C.propRecess });
      out.push({ k: "rect", x: 198, y: 18, w: 12, h: GROUND_Y - 18, rx: 2, fill: C.prop, stroke: C.outline, sw: 0.9 });
      out.push({ k: "rect", x: 260, y: 18, w: 12, h: GROUND_Y - 18, rx: 2, fill: C.prop, stroke: C.outline, sw: 0.9 });
      out.push({ k: "rect", x: 190, y: 10, w: 90, h: 12, rx: 3, fill: C.propDark, stroke: C.outline, sw: 0.9 });
      break;
    case "wall_angels":
      out.push({ k: "rect", x: 74, y: 16, w: 172, h: GROUND_Y - 16, rx: 10, fill: C.propLight, stroke: C.prop, sw: 1.2 });
      out.push({ k: "rect", x: 74, y: GROUND_Y - 12, w: 172, h: 12, rx: 2, fill: C.prop });
      break;
    case "chin_tucks":
      out.push({ k: "rect", x: 106, y: 16, w: 22, h: GROUND_Y - 16, rx: 3, fill: C.propLight, stroke: C.prop, sw: 1 });
      out.push({ k: "rect", x: 124, y: 16, w: 6, h: GROUND_Y - 16, rx: 2, fill: C.prop });
      out.push({ k: "rect", x: 106, y: GROUND_Y - 12, w: 24, h: 12, rx: 2, fill: C.propDark });
      break;
    case "half_kneeling_hip_flexor":
    case "dead_bug":
    case "glute_bridge":
    case "posterior_tilt_plank":
      out.push(...yogaMat());
      break;
    case "one_arm_row":
      // Wide sturdy flat bench with angled outward legs leaving center dumbbell space wide open!
      out.push(line({ x: 76, y: 138 }, { x: 64, y: GROUND_Y }, C.propDark, 7));
      out.push(line({ x: 184, y: 138 }, { x: 198, y: GROUND_Y }, C.propDark, 7));
      out.push(line({ x: 71, y: 184 }, { x: 191, y: 184 }, C.prop, 4));
      out.push({ k: "rect", x: 60, y: 127, w: 138, h: 13, rx: 5, fill: C.propDark, stroke: C.outline, sw: 0.9 });
      out.push({ k: "rect", x: 62, y: 127, w: 134, h: 5.5, rx: 3, fill: C.prop });
      break;
    case WALK_ID: {
      const shift = (frame.extras.strideT ?? 0) * 60;
      for (let i = 0; i < 6; i++) {
        const rawX = 18 + i * 58 - shift;
        const x = rawX < -10 ? rawX + 348 : rawX;
        out.push(line({ x, y: GROUND_Y + 9 }, { x: x + 28, y: GROUND_Y + 9 }, C.propDark, 3.2, 0.45));
      }
      out.push(line({ x: 162, y: 18 }, { x: 162, y: 196 }, C.guide, 1.5, 0.25, "4 5"));
      out.push(line({ x: 112, y: 66 }, { x: 132, y: 66 }, C.guide, 2.2, 0.28));
      out.push(line({ x: 102, y: 82 }, { x: 128, y: 82 }, C.guide, 2.0, 0.22));
      out.push(line({ x: 116, y: 98 }, { x: 132, y: 98 }, C.guide, 1.8, 0.18));
      break;
    }
    default:
      break;
  }
  return out;
}

/** Smooth fitted athletic T-shirt torso + tailored shorts for front or side views. */
function sculptedTorso(
  id: string, j: Joints, view: "side" | "front", facing: 1 | -1 | 0, extras: Record<string, number>,
): Prim[] {
  const out: Prim[] = [];
  const shMid = mid(j.shL, j.shR);
  const hipMid = j.pelvis;

  if (view === "front") {
    const shHalf = Math.abs(j.shR.x - j.shL.x) / 2 + 4;
    const waistHalf = 20.5;
    const hipHalf = 21.5;
    const yTop = shMid.y - 6;
    const yBot = hipMid.y + 1;
    const shirtD = [
      `M ${f1(shMid.x - shHalf)} ${f1(yTop + 8)}`,
      `Q ${f1(shMid.x - shHalf + 5)} ${f1(yTop - 3)} ${f1(shMid.x - 10)} ${f1(yTop - 2)}`,
      `Q ${f1(shMid.x)} ${f1(yTop + 6)} ${f1(shMid.x + 10)} ${f1(yTop - 2)}`,
      `Q ${f1(shMid.x + shHalf - 5)} ${f1(yTop - 3)} ${f1(shMid.x + shHalf)} ${f1(yTop + 8)}`,
      `Q ${f1(shMid.x + waistHalf + 2)} ${f1((yTop + yBot) / 2)} ${f1(hipMid.x + waistHalf)} ${f1(yBot)}`,
      `L ${f1(hipMid.x - waistHalf)} ${f1(yBot)}`,
      `Q ${f1(shMid.x - waistHalf - 2)} ${f1((yTop + yBot) / 2)} ${f1(shMid.x - shHalf)} ${f1(yTop + 8)}`,
      "Z",
    ].join(" ");
    const shortsD = [
      `M ${f1(hipMid.x - hipHalf)} ${f1(yBot - 2)}`,
      `L ${f1(hipMid.x + hipHalf)} ${f1(yBot - 2)}`,
      `L ${f1(hipMid.x + hipHalf + 1)} ${f1(hipMid.y + 18)}`,
      `L ${f1(hipMid.x - hipHalf - 1)} ${f1(hipMid.y + 18)}`,
      "Z",
    ].join(" ");
    out.push(taperedLimb(shMid, j.neck, 7.2, 6.2, C.skin, C.outline, 0.8));
    out.push({ k: "path", d: shortsD, fill: C.pants, stroke: C.outline, w: 1, join: "round" });
    out.push({ k: "path", d: shirtD, fill: C.shirt, stroke: C.outline, w: 1.05, join: "round" });
    // Clean crew-neck seam
    out.push({
      k: "path",
      d: `M ${f1(shMid.x - 9.5)} ${f1(yTop - 0.5)} Q ${f1(shMid.x)} ${f1(yTop + 7)} ${f1(shMid.x + 9.5)} ${f1(yTop - 0.5)}`,
      fill: "none", stroke: C.shirtFar, w: 1.8, opacity: 0.45,
    });
    return out;
  }

  // Side view (upright, hinged, supine, prone, and bent-over row)
  const spine = unit(sub(shMid, hipMid));
  let frontNormal = perp(spine);
  if (id === "dead_bug" || id === "glute_bridge") {
    if (frontNormal.y > 0) frontNormal = mul(frontNormal, -1);
  } else if (id === "posterior_tilt_plank" || id === "one_arm_row") {
    if (frontNormal.y < 0) frontNormal = mul(frontNormal, -1);
  } else if (facing !== 0) {
    if (frontNormal.x * facing < 0) frontNormal = mul(frontNormal, -1);
  }

  const chest = add(shMid, mul(frontNormal, 11.2));
  const upperBack = sub(shMid, mul(frontNormal, 10.2));
  const bellyOut = id === "stomach_vacuum" ? 2.5 + (extras.belly ?? 10) * 0.78 : 10.0;
  const waistPt = add(mid(shMid, hipMid), mul(frontNormal, bellyOut));
  const lowerBack = sub(mid(shMid, hipMid), mul(frontNormal, id === "posterior_tilt_plank" ? 8.2 : 8.0));
  const hipFront = add(hipMid, mul(frontNormal, 9.2));
  const gluteBack = sub(hipMid, mul(frontNormal, 11.5));
  const hemFront = add(add(hipMid, mul(spine, 6)), mul(frontNormal, 9.6));
  const hemBack = sub(add(hipMid, mul(spine, 6)), mul(frontNormal, 10.2));

  const torsoD = [
    `M ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    `Q ${f1(lowerBack.x)} ${f1(lowerBack.y)} ${f1(upperBack.x)} ${f1(upperBack.y)}`,
    `Q ${f1(shMid.x + spine.x * 7)} ${f1(shMid.y + spine.y * 7)} ${f1(chest.x)} ${f1(chest.y)}`,
    `Q ${f1(waistPt.x)} ${f1(waistPt.y)} ${f1(hemFront.x)} ${f1(hemFront.y)}`,
    "Z",
  ].join(" ");
  const hipD = [
    `M ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    `L ${f1(hemFront.x)} ${f1(hemFront.y)}`,
    `Q ${f1(hipFront.x)} ${f1(hipFront.y)} ${f1(hipMid.x - spine.x * 8 + frontNormal.x * 5)} ${f1(hipMid.y - spine.y * 8 + frontNormal.y * 5)}`,
    `Q ${f1(gluteBack.x)} ${f1(gluteBack.y)} ${f1(hemBack.x)} ${f1(hemBack.y)}`,
    "Z",
  ].join(" ");

  out.push(taperedLimb(shMid, j.neck, 6.4, 5.6, C.skin, C.outline, 0.8));
  out.push({ k: "path", d: hipD, fill: C.pants, stroke: C.outline, w: 1, join: "round" });
  out.push({ k: "path", d: torsoD, fill: C.shirt, stroke: C.outline, w: 1.05, join: "round" });
  // Subtle front chest highlight curve (only for non-vacuum poses or gentle highlight)
  const chestHiStart = add(shMid, add(mul(frontNormal, 8.2), mul(spine, -2)));
  const chestHiEnd = add(mid(shMid, hipMid), mul(frontNormal, id === "stomach_vacuum" ? bellyOut - 2.8 : 7.4));
  out.push(line(chestHiStart, chestHiEnd, C.shirtHi, 2.2, 0.30));
  return out;
}

/** Oriented head with smooth curved hair mass and natural minimalist profile. */
function sculptedHead(
  id: string, head: Pt, neck: Pt, view: "side" | "front", facing: 1 | -1 | 0,
): Prim[] {
  const out: Prim[] = [];
  if (view === "front") {
    out.push({ k: "ellipse", cx: f1(head.x), cy: f1(head.y), rx: 13.5, ry: 15.5, fill: C.skin, stroke: C.outline, sw: 1 });
    const hairD = [
      `M ${f1(head.x - 13.8)} ${f1(head.y + 1)}`,
      `Q ${f1(head.x - 15.2)} ${f1(head.y - 16)} ${f1(head.x)} ${f1(head.y - 17.5)}`,
      `Q ${f1(head.x + 15.2)} ${f1(head.y - 16)} ${f1(head.x + 13.8)} ${f1(head.y + 1)}`,
      `Q ${f1(head.x + 11.5)} ${f1(head.y - 5.5)} ${f1(head.x + 9)} ${f1(head.y - 7.5)}`,
      `Q ${f1(head.x)} ${f1(head.y - 9.5)} ${f1(head.x - 9)} ${f1(head.y - 7.5)}`,
      `Q ${f1(head.x - 11.5)} ${f1(head.y - 5.5)} ${f1(head.x - 13.8)} ${f1(head.y + 1)}`,
      "Z",
    ].join(" ");
    out.push({ k: "path", d: hairD, fill: C.hair, join: "round" });
    out.push(line({ x: head.x - 5.5, y: head.y - 13 }, { x: head.x + 4.5, y: head.y - 14 }, C.hairHi, 1.8, 0.55));
    out.push(line({ x: head.x - 6.5, y: head.y - 0.5 }, { x: head.x - 3, y: head.y - 0.5 }, C.hair, 1.6, 0.72));
    out.push(line({ x: head.x + 3, y: head.y - 0.5 }, { x: head.x + 6.5, y: head.y - 0.5 }, C.hair, 1.6, 0.72));
    out.push({ k: "path", d: `M ${f1(head.x - 3)} ${f1(head.y + 6.5)} Q ${f1(head.x)} ${f1(head.y + 8.5)} ${f1(head.x + 3)} ${f1(head.y + 6.5)}`, fill: "none", stroke: C.skinShade, w: 1.4 });
    return out;
  }

  // Side view: smooth anatomical oval rotated with neck->head axis + crisp curved hair cap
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

  const backTop = sub(add(head, mul(up, 8)), mul(face, 12.5));
  const crown = add(head, mul(up, 15.2));
  const forehead = add(add(head, mul(up, 9.5)), mul(face, 11.5));
  const nose = add(add(head, mul(up, -0.5)), mul(face, 13.8));
  const chin = add(sub(head, mul(up, 11.5)), mul(face, 8.2));
  const jaw = sub(sub(head, mul(up, 10.5)), mul(face, 4.5));
  const nape = sub(sub(head, mul(up, 5.5)), mul(face, 11.5));

  const headD = [
    `M ${f1(jaw.x)} ${f1(jaw.y)}`,
    `Q ${f1(nape.x)} ${f1(nape.y)} ${f1(backTop.x)} ${f1(backTop.y)}`,
    `Q ${f1(crown.x - face.x * 3)} ${f1(crown.y - face.y * 3)} ${f1(forehead.x)} ${f1(forehead.y)}`,
    `Q ${f1(nose.x + face.x * 1.2)} ${f1(nose.y + face.y * 1.2)} ${f1(chin.x)} ${f1(chin.y)}`,
    `Q ${f1(add(jaw, mul(face, 3)).x)} ${f1(add(jaw, mul(face, 3)).y)} ${f1(jaw.x)} ${f1(jaw.y)}`,
    "Z",
  ].join(" ");
  const hairD = [
    `M ${f1(sub(add(nape, mul(up, 2)), mul(face, 0.5)).x)} ${f1(sub(add(nape, mul(up, 2)), mul(face, 0.5)).y)}`,
    `Q ${f1(sub(backTop, mul(face, 2.5)).x)} ${f1(sub(backTop, mul(face, 2.5)).y)} ${f1(add(crown, mul(up, 1.5)).x)} ${f1(add(crown, mul(up, 1.5)).y)}`,
    `Q ${f1(add(forehead, mul(up, 3.5)).x)} ${f1(add(forehead, mul(up, 3.5)).y)} ${f1(add(forehead, mul(up, -1)).x)} ${f1(add(forehead, mul(up, -1)).y)}`,
    `Q ${f1(add(head, mul(up, 6.2)).x)} ${f1(add(head, mul(up, 6.2)).y)} ${f1(sub(add(head, mul(up, 2.2)), mul(face, 4.5)).x)} ${f1(sub(add(head, mul(up, 2.2)), mul(face, 4.5)).y)}`,
    `Q ${f1(sub(add(head, mul(up, -2)), mul(face, 7)).x)} ${f1(sub(add(head, mul(up, -2)), mul(face, 7)).y)} ${f1(sub(add(nape, mul(up, 2)), mul(face, 0.5)).x)} ${f1(sub(add(nape, mul(up, 2)), mul(face, 0.5)).y)}`,
    "Z",
  ].join(" ");

  out.push({ k: "path", d: headD, fill: C.skin, stroke: C.outline, w: 1, join: "round" });
  out.push({ k: "path", d: hairD, fill: C.hair, join: "round" });
  const ear = sub(sub(head, mul(up, 1.5)), mul(face, 3.5));
  out.push({ k: "circle", cx: f1(ear.x), cy: f1(ear.y), r: 3.0, fill: C.skin, stroke: C.skinShade, sw: 0.8 });
  const eye = add(add(head, mul(up, 1.5)), mul(face, 8.2));
  out.push({ k: "circle", cx: f1(eye.x), cy: f1(eye.y), r: 1.5, fill: C.hair, opacity: 0.85 });
  return out;
}

function groundShadow(id: string, j: Joints): Prim {
  if (id === "dead_bug" || id === "glute_bridge" || id === "posterior_tilt_plank") {
    return { k: "ellipse", cx: 162, cy: MAT_TOP + 1, rx: 98, ry: 4.5, fill: C.shadow };
  }
  if (id === "half_kneeling_hip_flexor") {
    return { k: "ellipse", cx: f1((j.knR.x + j.anL.x) / 2), cy: MAT_TOP + 1, rx: 78, ry: 4.5, fill: C.shadow };
  }
  if (id === "one_arm_row") {
    return { k: "ellipse", cx: 158, cy: GROUND_Y + 2, rx: 88, ry: 6, fill: C.shadow };
  }
  const cx = (j.anL.x + j.anR.x) / 2;
  const rx = Math.max(36, Math.abs(j.anL.x - j.anR.x) / 2 + 24);
  return { k: "ellipse", cx: f1(cx), cy: GROUND_Y + 2, rx: f1(rx), ry: 6, fill: C.shadow };
}

function targetGlow(hl: EllipseSpec, opacity: number): Prim[] {
  return [
    {
      k: "ellipse",
      cx: f1(hl.x), cy: f1(hl.y), rx: f1(hl.rx + 5), ry: f1(hl.ry + 5),
      fill: C.highlight, opacity: opacity * 0.48,
    },
    {
      k: "ellipse",
      cx: f1(hl.x), cy: f1(hl.y), rx: f1(hl.rx), ry: f1(hl.ry),
      fill: C.highlight, opacity,
      stroke: C.highlight, sw: 1.2,
    },
  ];
}

function figure(id: string, frame: PoseFrame, amount: number): Prim[] {
  const j = frame.joints;
  const def = id === WALK_ID ? null : POSES[id];
  const view = id === WALK_ID ? "side" : def?.view ?? "side";
  const facing = id === WALK_ID ? 1 : def?.facing ?? 0;
  const out: Prim[] = [groundShadow(id, j)];

  const drawArm = (sh: Pt, el: Pt, wr: Pt, skin: string, shirt: string) => [
    taperedLimb(sh, el, 7.6, 6.2, shirt, C.outline, 0.9),
    taperedLimb(el, wr, 5.6, 4.1, skin, C.outline, 0.9),
    sculptedHand(el, wr, skin),
  ];
  const drawLeg = (hip: Pt, kn: Pt, an: Pt, toe: Pt, pants: string, shoe: string) => [
    taperedLimb(hip, kn, 10.2, 7.2, pants, C.outline, 1.0),
    taperedLimb(kn, an, 6.8, 4.6, pants, C.outline, 0.9),
    ...sculptedShoe(an, toe, shoe, view === "front"),
  ];

  if (view === "front") {
    // Symmetric front view: both legs under the shorts hem, both arms in front
    out.push(...drawLeg(j.hipR, j.knR, j.anR, j.toeR, C.pants, C.shoe));
    out.push(...drawLeg(j.hipL, j.knL, j.anL, j.toeL, C.pants, C.shoe));
    out.push(...sculptedTorso(id, j, view, facing, frame.extras));
    out.push(...sculptedHead(id, j.head, j.neck, view, facing));
    out.push(...drawArm(j.shR, j.elR, j.wrR, C.skin, C.shirt));
    out.push(...drawArm(j.shL, j.elL, j.wrL, C.skin, C.shirt));

    if (id === "lateral_raise") {
      const angR = Math.atan2(j.wrR.y - j.elR.y, j.wrR.x - j.elR.x);
      const angL = Math.atan2(j.wrL.y - j.elL.y, j.wrL.x - j.elL.x);
      out.push(
        ...dumbbell(j.wrR, angR),
        ...dumbbell(j.wrL, angL),
        sculptedHand(j.elR, j.wrR, C.skin),
        sculptedHand(j.elL, j.wrL, C.skin),
      );
    } else if (id === "band_pull_apart") {
      const sag = (1 - amount) * 14;
      const ctrl = { x: (j.wrL.x + j.wrR.x) / 2, y: Math.max(j.wrL.y, j.wrR.y) + sag };
      const bandD = `M ${f1(j.wrL.x)} ${f1(j.wrL.y)} Q ${f1(ctrl.x)} ${f1(ctrl.y)} ${f1(j.wrR.x)} ${f1(j.wrR.y)}`;
      out.push(
        { k: "path", d: bandD, fill: "none", stroke: C.band, w: 6.5, join: "round" },
        { k: "path", d: bandD, fill: "none", stroke: C.bandHi, w: 2.0, join: "round", opacity: 0.7 },
        sculptedHand(j.elR, j.wrR, C.skin),
        sculptedHand(j.elL, j.wrL, C.skin),
      );
    }
    return out;
  }

  // Side view Layer 1: far side limbs (darker for clean 3D depth separation)
  out.push(...drawLeg(j.hipR, j.knR, j.anR, j.toeR, C.pantsFar, C.shoeFar));
  out.push(...drawArm(j.shR, j.elR, j.wrR, C.skinFar, C.shirtFar));

  if (id === "romanian_deadlift") {
    out.push(...dumbbell(j.wrR, 0));
  }

  // Layer 2: sculpted torso + neck + shorts
  out.push(...sculptedTorso(id, j, view, facing, frame.extras));

  // Layer 3: head + hair
  out.push(...sculptedHead(id, j.head, j.neck, view, facing));

  // Layer 4: near side limbs (brighter foreground)
  out.push(...drawLeg(j.hipL, j.knL, j.anL, j.toeL, C.pants, C.shoe));
  out.push(...drawArm(j.shL, j.elL, j.wrL, C.skin, C.shirt));

  // Layer 5: foreground equipment in hands
  if (id === "romanian_deadlift") {
    out.push(...dumbbell(j.wrL, 0), sculptedHand(j.elL, j.wrL, C.skin));
  } else if (id === "one_arm_row") {
    out.push(...dumbbell(j.wrL, 0.12), sculptedHand(j.elL, j.wrL, C.skin));
  }

  return out;
}

/**
 * Build the full studio scene for an exercise at pose amount 0..1
 * (for walking, amount is the gait-cycle fraction).
 */
export function buildScene(id: string, amount: number): Prim[] {
  const frame = frameFor(id, amount);
  const def = id === WALK_ID ? null : POSES[id];

  const out: Prim[] = [
    // Editorial warm studio canvas + soft circular spotlight + floor plane
    { k: "rect", x: 0, y: 0, w: 320, h: 240, rx: 0, fill: C.bg },
    { k: "circle", cx: 160, cy: 112, r: 96, fill: C.halo },
    { k: "rect", x: 0, y: GROUND_Y, w: 320, h: 28, rx: 0, fill: C.floor },
    line({ x: 0, y: GROUND_Y }, { x: 320, y: GROUND_Y }, C.floorLine, 1.5),
    ...props(id, frame),
    ...figure(id, frame, amount),
  ];

  // Target-muscle dual-layer soft glow (bilateral supported)
  const glowOpacity = id === WALK_ID ? 0.14 : 0.12 + amount * 0.16;
  for (const hl of frame.highlights) {
    out.push(...targetGlow(hl, glowOpacity));
  }

  // Sleek curved dashed motion arrows
  if (def) {
    for (const a of def.arrows) {
      out.push(...motionArrow(a.from, a.to, a.fadeIn ? 0.35 + amount * 0.65 : 1, a.ctrl));
    }
  }
  return out;
}
