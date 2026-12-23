// Pure scene builder: turns a pose frame into a flat list of drawing
// primitives. The React Native renderer and the contact-sheet script both
// consume this list, so the QC image shows exactly what the app draws.
// No react-native imports.

import { POSES, WALK_ID, frameFor } from "./poses.ts";
import type { Joints, PoseFrame, Pt } from "./poses.ts";

export type Prim =
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; w: number; opacity?: number; dash?: string }
  | { k: "circle"; cx: number; cy: number; r: number; fill: string; opacity?: number }
  | { k: "ellipse"; cx: number; cy: number; rx: number; ry: number; fill: string; opacity?: number }
  | { k: "rect"; x: number; y: number; w: number; h: number; rx: number; fill: string; opacity?: number; stroke?: string; sw?: number }
  | { k: "path"; d: string; fill: string; stroke?: string; w?: number; opacity?: number };

export const FIGURE_COLORS = {
  bg: "#F2EFE8",
  panel: "#E9E2D2",
  prop: "#C9BBA0",
  propDark: "#A89474",
  mat: "#BFE3D4",
  skin: "#E9B48C",
  skinFar: "#CD9668",
  hair: "#2B2118",
  shirt: "#0E7C6B",
  shirtFar: "#0A5F53",
  pants: "#173F33",
  pantsFar: "#102E25",
  shoe: "#D44B27",
  highlight: "#D44B27",
  arrow: "#D44B27",
  dumbbell: "#334155",
  band: "#D44B27",
  shadow: "rgba(18,59,47,0.16)",
};

const C = FIGURE_COLORS;
const GROUND_Y = 212;

function line(a: Pt, b: Pt, stroke: string, w: number, opacity?: number, dash?: string): Prim {
  return { k: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke, w, opacity, dash };
}

function arrow(from: Pt, to: Pt, opacity: number): Prim[] {
  if (opacity <= 0.02) return [];
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  const head = 9;
  const p1 = { x: to.x - head * Math.cos(ang - 0.45), y: to.y - head * Math.sin(ang - 0.45) };
  const p2 = { x: to.x - head * Math.cos(ang + 0.45), y: to.y - head * Math.sin(ang + 0.45) };
  return [
    line(from, to, C.arrow, 3.5, opacity),
    { k: "path", d: `M ${to.x} ${to.y} L ${p1.x} ${p1.y} L ${p2.x} ${p2.y} Z`, fill: C.arrow, opacity },
  ];
}

function dumbbell(at: Pt): Prim[] {
  return [
    line({ x: at.x - 11, y: at.y }, { x: at.x + 11, y: at.y }, C.dumbbell, 5),
    { k: "rect", x: at.x - 15, y: at.y - 9, w: 7, h: 18, rx: 2.5, fill: C.dumbbell },
    { k: "rect", x: at.x + 8, y: at.y - 9, w: 7, h: 18, rx: 2.5, fill: C.dumbbell },
  ];
}

function props(id: string, j: Joints, frame: PoseFrame): Prim[] {
  const out: Prim[] = [];
  switch (id) {
    case "doorway_chest_stretch":
      // door frame the forearms press against + lintel
      out.push({ k: "rect", x: 204, y: 22, w: 13, h: 190, rx: 3, fill: C.prop });
      out.push({ k: "rect", x: 232, y: 22, w: 13, h: 190, rx: 3, fill: C.prop, opacity: 0.55 });
      out.push({ k: "rect", x: 196, y: 14, w: 58, h: 13, rx: 3, fill: C.propDark });
      break;
    case "wall_angels":
    case "chin_tucks":
      out.push({ k: "rect", x: id === "wall_angels" ? 78 : 122, y: 16, w: id === "wall_angels" ? 164 : 12, h: 196, rx: 8, fill: C.panel });
      break;
    case "half_kneeling_hip_flexor":
    case "dead_bug":
    case "glute_bridge":
    case "posterior_tilt_plank":
      out.push({ k: "rect", x: 26, y: 196, w: 268, h: 14, rx: 7, fill: C.mat });
      break;
    case "one_arm_row":
      // chair: seat, back, legs
      out.push({ k: "rect", x: 52, y: 128, w: 74, h: 10, rx: 3, fill: C.propDark });
      out.push({ k: "rect", x: 52, y: 66, w: 10, h: 70, rx: 3, fill: C.prop });
      out.push(line({ x: 62, y: 138 }, { x: 58, y: 210 }, C.propDark, 6));
      out.push(line({ x: 116, y: 138 }, { x: 120, y: 210 }, C.propDark, 6));
      break;
    case WALK_ID:
      // ground dashes to imply forward motion
      for (let i = 0; i < 5; i++) {
        const x = 34 + i * 62;
        out.push(line({ x, y: GROUND_Y + 8 }, { x: x + 30, y: GROUND_Y + 8 }, C.prop, 4, 0.8));
      }
      break;
    default:
      break;
  }
  void frame;
  void j;
  return out;
}

function figure(id: string, frame: PoseFrame): Prim[] {
  const j = frame.joints;
  const def = id === WALK_ID ? null : POSES[id];
  const facing = id === WALK_ID ? 1 : def?.facing ?? 0;
  const out: Prim[] = [];

  // soft ground shadow under the pelvis
  out.push({ k: "ellipse", cx: j.pelvis.x, cy: GROUND_Y + 2, rx: 52, ry: 7, fill: C.shadow });

  const limb = (
    sh: Pt, el: Pt, wr: Pt, hip: Pt, kn: Pt, an: Pt, toe: Pt,
    skin: string, shirt: string, pants: string,
  ): Prim[] => [
    line(hip, kn, pants, 16),
    line(kn, an, pants, 13),
    line(an, toe, C.shoe, 9),
    line(sh, el, shirt, 14),
    line(el, wr, skin, 11),
    { k: "circle", cx: wr.x, cy: wr.y, r: 6.5, fill: skin },
  ];

  // far side first (slightly darker), then torso, then near side
  out.push(...limb(j.shR, j.elR, j.wrR, j.hipR, j.knR, j.anR, j.toeR, C.skinFar, C.shirtFar, C.pantsFar));

  // torso: thick shirt line from shoulder midpoint to pelvis; vacuum gets a
  // belly bulge that visibly draws in with the pose amount.
  const shMid = { x: (j.shL.x + j.shR.x) / 2, y: (j.shL.y + j.shR.y) / 2 };
  out.push(line(shMid, j.pelvis, C.shirt, 27));
  if (id === "stomach_vacuum") {
    const belly = frame.extras.belly ?? 10;
    out.push({
      k: "ellipse",
      cx: j.pelvis.x + 5 + belly * 0.32,
      cy: (shMid.y + j.pelvis.y) / 2 + 8,
      rx: 7 + belly * 0.38,
      ry: 16,
      fill: C.shirt,
    });
  }
  // shorts/pelvis band
  out.push(line(j.hipL, j.hipR, C.pants, 19));
  // neck
  out.push(line(j.neck, shMid, C.skin, 11));

  out.push(...limb(j.shL, j.elL, j.wrL, j.hipL, j.knL, j.anL, j.toeL, C.skin, C.shirt, C.pants));

  // head + hair + simple face direction
  out.push({ k: "circle", cx: j.head.x, cy: j.head.y, r: 15.5, fill: C.skin });
  const hairSweep = facing === 0 ? 0 : -facing * 4;
  out.push({
    k: "path",
    d: `M ${j.head.x - 15.5} ${j.head.y + 1} A 15.5 15.5 0 0 1 ${j.head.x + 15.5} ${j.head.y + 1} L ${j.head.x + 11 + hairSweep} ${j.head.y - 6} A 13 11 0 0 0 ${j.head.x - 11 + hairSweep} ${j.head.y - 6} Z`,
    fill: C.hair,
  });
  if (facing === 0) {
    out.push({ k: "circle", cx: j.head.x - 5.5, cy: j.head.y + 2, r: 1.8, fill: C.hair });
    out.push({ k: "circle", cx: j.head.x + 5.5, cy: j.head.y + 2, r: 1.8, fill: C.hair });
  } else {
    out.push({ k: "circle", cx: j.head.x + facing * 7, cy: j.head.y + 1, r: 1.9, fill: C.hair });
  }

  // equipment in hands (drawn over hands)
  if (id === "lateral_raise" || id === "romanian_deadlift") {
    out.push(...dumbbell(j.wrR), ...dumbbell(j.wrL));
  }
  if (id === "one_arm_row") {
    out.push(...dumbbell(j.wrR));
  }
  if (id === "band_pull_apart") {
    const sag = 7;
    out.push({
      k: "path",
      d: `M ${j.wrL.x} ${j.wrL.y} Q 160 ${Math.max(j.wrL.y, j.wrR.y) + sag} ${j.wrR.x} ${j.wrR.y}`,
      fill: "none",
      stroke: C.band,
      w: 6,
    });
    out.push({ k: "circle", cx: j.wrL.x, cy: j.wrL.y, r: 6.5, fill: C.skin });
    out.push({ k: "circle", cx: j.wrR.x, cy: j.wrR.y, r: 6.5, fill: C.skin });
  }
  return out;
}

/**
 * Build the full scene for an exercise at pose amount 0..1
 * (for walking, amount is the gait-cycle fraction).
 */
export function buildScene(id: string, amount: number): Prim[] {
  const frame = frameFor(id, amount);
  const def = id === WALK_ID ? null : POSES[id];
  const out: Prim[] = [
    { k: "rect", x: 0, y: 0, w: 320, h: 240, rx: 0, fill: C.bg },
    ...props(id, frame.joints, frame),
    line({ x: 18, y: GROUND_Y }, { x: 302, y: GROUND_Y }, C.prop, 3, 0.9),
    ...figure(id, frame),
  ];
  // target-muscle highlight, stronger toward the end pose
  const hl = frame.highlight;
  out.push({
    k: "ellipse", cx: hl.x, cy: hl.y, rx: hl.rx, ry: hl.ry,
    fill: C.highlight, opacity: id === WALK_ID ? 0.12 : 0.10 + amount * 0.17,
  });
  if (def) {
    for (const a of def.arrows) {
      out.push(...arrow(a.from, a.to, a.fadeIn ? 0.25 + amount * 0.75 : 1));
    }
  }
  return out;
}
