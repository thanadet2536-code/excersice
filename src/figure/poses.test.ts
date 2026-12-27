import assert from "node:assert/strict";
import test from "node:test";
import { EXERCISES } from "../data.ts";
import {
  PHASE_FRACTIONS, POSES, WALK_ID, cycleMsFor, easeInOut, frameFor,
  interpolatePose, phaseAt, phaseLabel, walkFrame,
} from "./poses.ts";
import type { JointName, Pt } from "./poses.ts";
import { buildScene, buildSceneDefs } from "./scene.ts";
import type { Prim } from "./scene.ts";

const VIEW_W = 320;
const VIEW_H = 240;
const GROUND_Y = 212;
const MAT_TOP = 200;
const SAMPLES = [0, 0.25, 0.5, 0.75, 1] as const;
const ALL_SCENE_IDS = [...EXERCISES.map((e) => e.id), WALK_ID];

const segLen = (a: Pt, b: Pt): number => Math.hypot(b.x - a.x, b.y - a.y);

/** Interior angle (0..180 deg) at `vertex` between segments vertex->a and vertex->c. */
function jointAngleDeg(a: Pt, vertex: Pt, c: Pt): number {
  const ux = a.x - vertex.x;
  const uy = a.y - vertex.y;
  const vx = c.x - vertex.x;
  const vy = c.y - vertex.y;
  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  assert.ok(lu > 1e-4 && lv > 1e-4, "degenerate zero-length bone segment");
  const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Parse all control/anchor points from an SVG path `d` string, validating finite numbers. */
function parseSvgPathPoints(d: string, label: string): Pt[] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  assert.ok(tokens.length > 0, `${label}: empty path data`);
  const pts: Pt[] = [];
  let i = 0;
  let cmd = "";
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;

  const nextNum = (): number => {
    assert.ok(i < tokens.length, `${label}: unexpected end of path "${d}"`);
    const n = Number(tokens[i++]);
    assert.ok(Number.isFinite(n), `${label}: non-finite number in path "${d}"`);
    return n;
  };

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
    } else {
      assert.ok(cmd !== "", `${label}: path missing initial command "${d}"`);
    }
    const rel = cmd === cmd.toLowerCase();
    const upper = cmd.toUpperCase();
    switch (upper) {
      case "M": {
        const x = nextNum() + (rel ? curX : 0);
        const y = nextNum() + (rel ? curY : 0);
        curX = x;
        curY = y;
        startX = x;
        startY = y;
        pts.push({ x, y });
        cmd = rel ? "l" : "L";
        break;
      }
      case "L":
      case "T": {
        const x = nextNum() + (rel ? curX : 0);
        const y = nextNum() + (rel ? curY : 0);
        curX = x;
        curY = y;
        pts.push({ x, y });
        break;
      }
      case "H": {
        const x = nextNum() + (rel ? curX : 0);
        curX = x;
        pts.push({ x: curX, y: curY });
        break;
      }
      case "V": {
        const y = nextNum() + (rel ? curY : 0);
        curY = y;
        pts.push({ x: curX, y: curY });
        break;
      }
      case "Q":
      case "S": {
        const cx = nextNum() + (rel ? curX : 0);
        const cy = nextNum() + (rel ? curY : 0);
        const x = nextNum() + (rel ? curX : 0);
        const y = nextNum() + (rel ? curY : 0);
        pts.push({ x: cx, y: cy }, { x, y });
        curX = x;
        curY = y;
        break;
      }
      case "C": {
        const c1x = nextNum() + (rel ? curX : 0);
        const c1y = nextNum() + (rel ? curY : 0);
        const c2x = nextNum() + (rel ? curX : 0);
        const c2y = nextNum() + (rel ? curY : 0);
        const x = nextNum() + (rel ? curX : 0);
        const y = nextNum() + (rel ? curY : 0);
        pts.push({ x: c1x, y: c1y }, { x: c2x, y: c2y }, { x, y });
        curX = x;
        curY = y;
        break;
      }
      case "A": {
        const rx = nextNum();
        const ry = nextNum();
        const rot = nextNum();
        const largeArc = nextNum();
        const sweep = nextNum();
        assert.ok(rx >= 0 && ry >= 0 && Number.isFinite(rot), `${label}: invalid arc radii`);
        assert.ok(largeArc === 0 || largeArc === 1, `${label}: invalid large-arc-flag`);
        assert.ok(sweep === 0 || sweep === 1, `${label}: invalid sweep-flag`);
        const x = nextNum() + (rel ? curX : 0);
        const y = nextNum() + (rel ? curY : 0);
        curX = x;
        curY = y;
        pts.push({ x, y });
        break;
      }
      case "Z": {
        curX = startX;
        curY = startY;
        break;
      }
      default:
        assert.fail(`${label}: unsupported SVG path command "${cmd}" in "${d}"`);
    }
  }
  return pts;
}

function primGeometryPoints(prim: Prim, label: string): Pt[] {
  switch (prim.k) {
    case "line":
      assert.ok(prim.w > 0, `${label}: line width must be positive`);
      return [{ x: prim.x1, y: prim.y1 }, { x: prim.x2, y: prim.y2 }];
    case "circle":
      assert.ok(prim.r > 0, `${label}: circle radius must be positive`);
      if (prim.fill === "url(#pc_halo)" || prim.fill === "url(#pc_glow)") {
        return [{ x: prim.cx, y: prim.cy }];
      }
      return [
        { x: prim.cx - prim.r, y: prim.cy - prim.r },
        { x: prim.cx + prim.r, y: prim.cy + prim.r },
      ];
    case "ellipse":
      assert.ok(prim.rx > 0 && prim.ry > 0, `${label}: ellipse radii must be positive`);
      if (prim.fill === "url(#pc_glow)" || prim.fill === "url(#pc_halo)") {
        return [{ x: prim.cx, y: prim.cy }];
      }
      return [
        { x: prim.cx - prim.rx, y: prim.cy - prim.ry },
        { x: prim.cx + prim.rx, y: prim.cy + prim.ry },
      ];
    case "rect":
      assert.ok(prim.w >= 0 && prim.h >= 0, `${label}: rect dimensions must be non-negative`);
      return [{ x: prim.x, y: prim.y }, { x: prim.x + prim.w, y: prim.y + prim.h }];
    case "path":
      return parseSvgPathPoints(prim.d, label);
  }
}

function pathBBox(d: string, label: string) {
  const pts = parseSvgPathPoints(d, label);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sx = 0;
  let sy = 0;
  for (const pt of pts) {
    minX = Math.min(minX, pt.x);
    maxX = Math.max(maxX, pt.x);
    minY = Math.min(minY, pt.y);
    maxY = Math.max(maxY, pt.y);
    sx += pt.x;
    sy += pt.y;
  }
  return {
    minX, maxX, minY, maxY,
    cx: sx / pts.length,
    cy: sy / pts.length,
  };
}

test("every exercise in data.ts has a complete pose definition and cycle duration", () => {
  for (const ex of EXERCISES) {
    const def = POSES[ex.id];
    assert.ok(def, `missing pose for ${ex.id}`);
    assert.equal(def.labels.length, 4);
    assert.ok(def.labels.every((l) => l.trim().length > 0));
    assert.ok(cycleMsFor(ex.id) >= 2500 && cycleMsFor(ex.id) <= 8000);
  }
  assert.equal(Object.keys(POSES).length, EXERCISES.length);
  assert.ok(cycleMsFor(WALK_ID) >= 600 && cycleMsFor(WALK_ID) <= 2500);
});

test("interpolation endpoints, clamping, and extras channels", () => {
  const def = POSES.romanian_deadlift;
  const start = interpolatePose(def, 0);
  const end = interpolatePose(def, 1);
  const mid = interpolatePose(def, 0.5);
  assert.deepEqual(start.joints.head, def.start.head);
  assert.deepEqual(end.joints.head, def.end.head);
  assert.equal(mid.joints.head.x, (def.start.head.x + def.end.head.x) / 2);
  assert.equal(mid.joints.head.y, (def.start.head.y + def.end.head.y) / 2);
  assert.deepEqual(interpolatePose(def, -1).joints.head, def.start.head);
  assert.deepEqual(interpolatePose(def, 2).joints.head, def.end.head);
});

test("phase timing: hold -> move -> hold -> return with smooth loop easing", () => {
  const total =
    PHASE_FRACTIONS.holdStart + PHASE_FRACTIONS.move +
    PHASE_FRACTIONS.holdEnd + PHASE_FRACTIONS.return;
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.deepEqual(phaseAt(0), { phase: "holdStart", amount: 0 });
  assert.equal(phaseAt(PHASE_FRACTIONS.holdStart / 2).amount, 0);
  const midMove = phaseAt(PHASE_FRACTIONS.holdStart + PHASE_FRACTIONS.move / 2);
  assert.equal(midMove.phase, "move");
  assert.ok(Math.abs(midMove.amount - 0.5) < 1e-9);
  const holdEnd = phaseAt(PHASE_FRACTIONS.holdStart + PHASE_FRACTIONS.move + 0.01);
  assert.deepEqual(holdEnd, { phase: "holdEnd", amount: 1 });
  const midReturn = phaseAt(1 - PHASE_FRACTIONS.return / 2);
  assert.equal(midReturn.phase, "return");
  assert.ok(Math.abs(midReturn.amount - 0.5) < 1e-9);
  assert.deepEqual(phaseAt(1), phaseAt(0));
  assert.ok(phaseAt(0.999).amount < 0.01);
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.ok(easeInOut(0.25) < 0.25 && easeInOut(0.75) > 0.75);
});

test("phase labels are Thai and synced to phase", () => {
  const def = POSES.dead_bug;
  assert.equal(phaseLabel(def, "holdStart"), def.labels[0]);
  assert.equal(phaseLabel(def, "move"), def.labels[1]);
  assert.equal(phaseLabel(def, "holdEnd"), def.labels[2]);
  assert.equal(phaseLabel(def, "return"), def.labels[3]);
});

test("SVG rendering invariants: finite coordinates, 320x240 bounds, valid gradient refs, zero url(#...) on <line>", () => {
  for (const dark of [false, true]) {
    const modeName = dark ? "dark" : "light";
    const defs = buildSceneDefs({ dark });
    const defIds = new Set(defs.map((d) => d.id));
    assert.ok(defIds.size >= 10, `expected >= 10 gradient defs in ${modeName}`);
    for (const d of defs) {
      assert.ok(d.stops.length >= 2, `gradient #${d.id} needs >= 2 stops`);
      for (const s of d.stops) {
        if (s.opacity !== undefined) {
          assert.ok(Number.isFinite(s.opacity) && s.opacity >= 0 && s.opacity <= 1);
        }
      }
    }

    for (const id of ALL_SCENE_IDS) {
      for (const amount of SAMPLES) {
        const ctx = `${id}@${amount}(${modeName})`;
        const frame = frameFor(id, amount);

        // Unclipped joint coordinates inside 320x240 studio frame
        assert.ok(
          frame.joints.head.x >= 24 && frame.joints.head.x <= VIEW_W - 24 &&
          frame.joints.head.y >= 18 && frame.joints.head.y <= 204,
          `${ctx}: head too close to viewBox edge (${frame.joints.head.x}, ${frame.joints.head.y})`,
        );
        for (const [jn, pt] of Object.entries(frame.joints) as [JointName, Pt][]) {
          assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `${ctx}: non-finite joint ${jn}`);
          assert.ok(
            pt.x >= 18 && pt.x <= VIEW_W - 18 && pt.y >= 16 && pt.y <= GROUND_Y + 2,
            `${ctx}: joint ${jn} out of safe bounds (${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`,
          );
        }

        const scene = buildScene(id, amount, { dark });
        assert.ok(scene.length > 25, `${ctx}: scene primitive count too small (${scene.length})`);

        scene.forEach((prim, idx) => {
          const pLabel = `${ctx}#${idx}[${prim.k}]`;
          for (const [k, v] of Object.entries(prim)) {
            if (typeof v === "number") {
              assert.ok(Number.isFinite(v), `${pLabel}.${k} is not finite (${v})`);
            }
          }
          if (prim.opacity !== undefined) {
            assert.ok(prim.opacity >= 0 && prim.opacity <= 1.001, `${pLabel} invalid opacity ${prim.opacity}`);
          }

          // CRITICAL SVG gradient safety rule: NEVER use url(#...) on <line>
          if (prim.k === "line") {
            assert.ok(
              !prim.stroke.includes("url("),
              `${pLabel}: <line> stroke must NEVER use url(#...) gradient (${prim.stroke})`,
            );
          } else {
            for (const paint of [prim.fill, prim.stroke]) {
              if (!paint) continue;
              const m = /^url\(#([^)]+)\)$/.exec(paint);
              if (m) {
                assert.ok(defIds.has(m[1]), `${pLabel}: references undefined gradient #${m[1]}`);
              }
            }
          }

          // Bounds check within 320x240 viewBox
          const pts = primGeometryPoints(prim, pLabel);
          const isScrollingTrack =
            id === WALK_ID && prim.k === "line" && prim.y1 > GROUND_Y && prim.y2 > GROUND_Y;
          for (const pt of pts) {
            if (isScrollingTrack) {
              assert.ok(
                pt.x >= -24 && pt.x <= VIEW_W + 64 && pt.y >= GROUND_Y && pt.y <= VIEW_H,
                `${pLabel}: walk track line out of floor band (${pt.x}, ${pt.y})`,
              );
            } else {
              assert.ok(
                pt.x >= -4 && pt.x <= VIEW_W + 4 && pt.y >= -4 && pt.y <= VIEW_H + 4,
                `${pLabel}: primitive clipped outside 320x240 viewBox at (${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`,
              );
            }
          }
        });
      }
    }
  }
  assert.throws(() => frameFor("no_such_exercise", 0));
});

test("kinematic invariants: bone-length stability across t=0..1 and planted ankle/wrist 2-bone IK drift <= 2.5px", () => {
  const plantedKeys: JointName[] = ["anL", "anR", "wrL", "wrR", "knL", "knR"];

  for (const ex of EXERCISES) {
    const def = POSES[ex.id];
    const f0 = frameFor(ex.id, 0).joints;
    const f1 = frameFor(ex.id, 1).joints;

    // 1. Any ankle/wrist/knee planted at start & end (<= 2.5px) must NOT drift > 2.5px at any intermediate t
    for (const k of plantedKeys) {
      if (segLen(f0[k], f1[k]) <= 2.5) {
        for (const t of SAMPLES) {
          const ft = frameFor(ex.id, t).joints;
          const drift = segLen(f0[k], ft[k]);
          assert.ok(
            drift <= 2.5 + 1e-6,
            `${ex.id}: planted ${k} drifted ${drift.toFixed(2)}px > 2.5px at t=${t}`,
          );
        }
      }
    }

    // 2. Side-view limb bone-length stability across interpolation (no mid-arc shrinkage or stretching)
    const segments: [JointName, JointName][] = [
      ["shL", "elL"], ["elL", "wrL"],
      ["shR", "elR"], ["elR", "wrR"],
      ["hipL", "knL"], ["knL", "anL"],
      ["hipR", "knR"], ["knR", "anR"],
    ];
    for (const [a, b] of segments) {
      const l0 = segLen(f0[a], f0[b]);
      const l1 = segLen(f1[a], f1[b]);
      const minEnd = Math.min(l0, l1);
      const maxEnd = Math.max(l0, l1);
      for (const t of SAMPLES) {
        const ft = frameFor(ex.id, t).joints;
        const lt = segLen(ft[a], ft[b]);
        assert.ok(
          lt >= minEnd * 0.92 && lt <= maxEnd * 1.08,
          `${ex.id}: segment ${a}->${b} length ${lt.toFixed(1)} outside [${(minEnd * 0.92).toFixed(1)}, ${(maxEnd * 1.08).toFixed(1)}] at t=${t}`,
        );
        // Planar non-foreshortened side-view limbs must hold constant anatomical bone length within 8%
        if (def.view === "side" && Math.abs(l0 - l1) / maxEnd < 0.08) {
          assert.ok(
            Math.abs(lt - l0) / l0 < 0.08,
            `${ex.id}: planar bone ${a}->${b} drifted from ${l0.toFixed(1)} to ${lt.toFixed(1)} at t=${t}`,
          );
        }
      }
    }
  }

  // Front-view planar lateral arcs (wall_angels, lateral_raise) also preserve constant arm bone lengths
  for (const id of ["wall_angels", "lateral_raise"] as const) {
    const f0 = frameFor(id, 0).joints;
    const ua0 = segLen(f0.shL, f0.elL);
    const fa0 = segLen(f0.elL, f0.wrL);
    for (const t of SAMPLES) {
      const ft = frameFor(id, t).joints;
      assert.ok(Math.abs(segLen(ft.shL, ft.elL) - ua0) / ua0 < 0.08, `${id} upper arm drifted at t=${t}`);
      assert.ok(Math.abs(segLen(ft.elL, ft.wrL) - fa0) / fa0 < 0.08, `${id} forearm drifted at t=${t}`);
    }
  }
});

test("doorway_chest_stretch biomechanics: ~90° elbow at shoulder height on jamb, forward chest/pelvis lean", () => {
  const s = frameFor("doorway_chest_stretch", 0).joints;
  const e = frameFor("doorway_chest_stretch", 1).joints;
  const elbowDeg = jointAngleDeg(s.shL, s.elL, s.wrL);
  assert.ok(elbowDeg >= 75 && elbowDeg <= 108, `expected ~90° elbow at start, got ${elbowDeg.toFixed(1)}°`);
  assert.ok(Math.abs(s.elL.y - s.shL.y) <= 10, `elbow should be at shoulder level (el=${s.elL.y}, sh=${s.shL.y})`);
  // Forearm upright & positioned against doorway jamb (x ≈ 172..192)
  assert.ok(s.wrL.y < s.elL.y - 16, "forearm should point upward along doorway jamb");
  assert.ok(Math.abs(s.wrL.x - s.elL.x) <= 8, "forearm should align vertically with jamb");
  assert.ok(s.wrL.x >= 170 && s.wrL.x <= 194, `wrist should press doorway jamb, got x=${s.wrL.x}`);
  assert.ok(segLen(s.wrL, e.wrL) <= 3.5, "hand/forearm stays anchored on doorway jamb");
  // Chest & pelvis translate forward without shrugging shoulders
  assert.ok(e.pelvis.x > s.pelvis.x + 8, "pelvis translates forward in stretch");
  assert.ok(e.shL.x > s.shL.x + 8, "chest/shoulders translate forward in stretch");
  assert.ok(e.shL.y >= s.shL.y - 3, "shoulders must not shrug upward toward ears");
});

test("half_kneeling_hip_flexor biomechanics: front & rear knees ~90°, rear knee on pad, upright pelvis glide, non-inverted rear shoe", () => {
  const s = frameFor("half_kneeling_hip_flexor", 0).joints;
  const e = frameFor("half_kneeling_hip_flexor", 1).joints;
  const frontKneeStart = jointAngleDeg(s.hipL, s.knL, s.anL);
  const rearKneeStart = jointAngleDeg(s.hipR, s.knR, s.anR);
  assert.ok(frontKneeStart >= 75 && frontKneeStart <= 106, `front knee ~90° at start, got ${frontKneeStart.toFixed(1)}°`);
  assert.ok(rearKneeStart >= 75 && rearKneeStart <= 108, `rear knee ~90° at start, got ${rearKneeStart.toFixed(1)}°`);
  // Kneeling knee rests cleanly on mat knee pad (MAT_TOP = 200)
  assert.ok(s.knR.x >= 105 && s.knR.x <= 140, `kneeling knee near pad x, got ${s.knR.x}`);
  assert.ok(s.knR.y >= 188 && s.knR.y <= MAT_TOP - 1, `kneeling knee on mat pad y, got ${s.knR.y}`);
  assert.ok(segLen(s.knR, e.knR) <= 2.5, "kneeling knee stays anchored on pad");
  assert.ok(segLen(s.anL, e.anL) <= 2.5, "front ankle stays planted");
  // Pelvis shifts forward while torso stays upright (no lumbar hyperextension)
  assert.ok(e.pelvis.x > s.pelvis.x + 8, "pelvis shifts forward into hip flexor stretch");
  assert.ok(Math.abs(s.shL.x - s.pelvis.x) <= 8, "torso upright at start");
  assert.ok(Math.abs(e.shL.x - e.pelvis.x) <= 8, "torso stays upright at end");

  // Rear shoe must NOT render upside-down (sole flat on mat while shin points backward)
  const sceneEnd = buildScene("half_kneeling_hip_flexor", 1, { dark: false });
  const farUpperIdx = sceneEnd.findIndex((p) => p.k === "path" && p.fill === "url(#pc_shoe_far)");
  assert.ok(farUpperIdx >= 0, "expected far kneeling shoe path");
  const farUpper = sceneEnd[farUpperIdx];
  const farSole = sceneEnd.slice(farUpperIdx + 1, farUpperIdx + 4).find(
    (p) => p.k === "path" && p.fill !== "none" && p.fill !== "url(#pc_shoe_far)",
  );
  if (farUpper.k === "path" && farSole && farSole.k === "path") {
    const ub = pathBBox(farUpper.d, "hk_far_upper");
    const sb = pathBBox(farSole.d, "hk_far_sole");
    const isUpsideDownFlatShoe =
      e.toeR.x < e.anR.x - 6 &&
      Math.abs(e.toeR.y - e.anR.y) <= 5 &&
      sb.cy > ub.cy + 1.5;
    assert.ok(
      !isUpsideDownFlatShoe,
      `half_kneeling_hip_flexor rear shoe is inverted (sole below upper at y=${sb.cy.toFixed(1)} vs ${ub.cy.toFixed(1)} while kneeling)`,
    );
  }
});

test("stomach_vacuum biomechanics: belly channel draws in sharply while spine stays tall and unobstructed", () => {
  const f0 = frameFor("stomach_vacuum", 0);
  const fMid = frameFor("stomach_vacuum", 0.5);
  const f1 = frameFor("stomach_vacuum", 1);
  assert.ok(f0.extras.belly > fMid.extras.belly && fMid.extras.belly > f1.extras.belly, "belly draws in monotonically");
  assert.ok(f0.extras.belly - f1.extras.belly >= 10, `expected sharp belly draw-in >= 10, got ${f0.extras.belly - f1.extras.belly}`);
  for (const t of SAMPLES) {
    const j = frameFor("stomach_vacuum", t).joints;
    assert.ok(Math.abs(j.shL.x - j.pelvis.x) <= 6, `spine stays upright at t=${t}`);
    assert.ok(j.shL.y < j.pelvis.y - 40, `tall torso at t=${t}`);
  }
  assert.ok(Math.abs(f1.joints.shL.y - f0.joints.shL.y) <= 4, "no rib-flair shoulder shrug");
});

test("dead_bug biomechanics: horizontal grounded spine, stationary 90° tabletop knee, contralateral extension above floor", () => {
  const s = frameFor("dead_bug", 0).joints;
  const e = frameFor("dead_bug", 1).joints;

  for (const t of SAMPLES) {
    const j = frameFor("dead_bug", t).joints;
    assert.ok(j.head.y >= 180 && j.head.y <= 196, `head grounded on mat at t=${t} (y=${j.head.y})`);
    assert.ok(j.shL.y >= 184 && j.shL.y <= 198, `shoulders grounded on mat at t=${t}`);
    assert.ok(j.pelvis.y >= 184 && j.pelvis.y <= 198, `pelvis grounded on mat at t=${t}`);
    assert.ok(Math.abs(j.shL.y - j.pelvis.y) <= 5, `spine horizontal on mat at t=${t}`);
  }
  // Zero lumbar arch / pelvis lift between start and end
  assert.ok(Math.abs(e.pelvis.y - s.pelvis.y) <= 2, "pelvis must not lift off mat");
  assert.ok(Math.abs(e.shL.y - s.shL.y) <= 2, "ribcage/shoulders must not lift off mat");

  // Start: arms vertical to ceiling, knees at ~90° tabletop
  assert.ok(Math.abs(s.wrL.x - s.shL.x) <= 8 && s.wrL.y < s.shL.y - 45, "start left arm vertical to ceiling");
  assert.ok(Math.abs(s.wrR.x - s.shR.x) <= 8 && s.wrR.y < s.shR.y - 45, "start right arm vertical to ceiling");
  const startKneeL = jointAngleDeg(s.hipL, s.knL, s.anL);
  const startKneeR = jointAngleDeg(s.hipR, s.knR, s.anR);
  assert.ok(startKneeL >= 78 && startKneeL <= 105, `start left knee ~90°, got ${startKneeL.toFixed(1)}°`);
  assert.ok(startKneeR >= 78 && startKneeR <= 105, `start right knee ~90°, got ${startKneeR.toFixed(1)}°`);

  // End: contralateral opposite arm + leg extend above floor while stationary pair holds ~90°
  const leftArmExtended = e.wrL.x < e.shL.x - 40;
  const rightArmExtended = e.wrR.x < e.shR.x - 40;
  assert.notEqual(leftArmExtended, rightArmExtended, "exactly one arm extends overhead");

  const extWr = leftArmExtended ? e.wrL : e.wrR;
  const statWr = leftArmExtended ? e.wrR : e.wrL;
  const statSh = leftArmExtended ? e.shR : e.shL;
  const extHip = leftArmExtended ? e.hipR : e.hipL;
  const extKn = leftArmExtended ? e.knR : e.knL;
  const extAn = leftArmExtended ? e.anR : e.anL;
  const statHip = leftArmExtended ? e.hipL : e.hipR;
  const statKn = leftArmExtended ? e.knL : e.knR;
  const statAn = leftArmExtended ? e.anL : e.anR;

  assert.ok(extWr.y >= 162 && extWr.y <= MAT_TOP - 3, `extended wrist hovers above mat (y=${extWr.y})`);
  assert.ok(Math.abs(statWr.x - statSh.x) <= 8 && statWr.y < statSh.y - 45, "stationary arm stays vertical");
  assert.ok(jointAngleDeg(extHip, extKn, extAn) >= 152, "extended opposite leg straightens");
  assert.ok(extAn.x > extHip.x + 60 && extAn.y >= 165 && extAn.y <= MAT_TOP - 3, `extended ankle hovers above mat (y=${extAn.y})`);
  const statKneeDeg = jointAngleDeg(statHip, statKn, statAn);
  assert.ok(statKneeDeg >= 78 && statKneeDeg <= 105, `stationary knee stays ~90°, got ${statKneeDeg.toFixed(1)}°`);
});

test("glute_bridge biomechanics: grounded shoulders & heels, collinear shoulder–hip–knee at top", () => {
  const s = frameFor("glute_bridge", 0).joints;
  const e = frameFor("glute_bridge", 1).joints;

  for (const t of SAMPLES) {
    const j = frameFor("glute_bridge", t).joints;
    assert.ok(j.head.y >= 180 && j.head.y <= 196, `head grounded at t=${t}`);
    assert.ok(j.shL.y >= 184 && j.shL.y <= 198, `shoulders grounded on mat at t=${t}`);
    assert.ok(j.anL.y >= 188 && j.anL.y <= 199, `heels planted on mat at t=${t}`);
  }
  assert.ok(segLen(s.shL, e.shL) <= 3, "shoulders stay anchored on mat");
  assert.ok(e.pelvis.y < s.pelvis.y - 12, "hips drive upward into bridge");
  const bridgeLineDeg = jointAngleDeg(e.shL, e.hipL, e.knL);
  assert.ok(
    bridgeLineDeg >= 170,
    `glute_bridge end shoulder–hip–knee must be collinear (>=170°, no sag or hyperextension), got ${bridgeLineDeg.toFixed(1)}°`,
  );
});

test("posterior_tilt_plank biomechanics: elbows directly under shoulders (<=2px) and straight body line at end", () => {
  const s = frameFor("posterior_tilt_plank", 0).joints;
  const e = frameFor("posterior_tilt_plank", 1).joints;

  for (const t of SAMPLES) {
    const j = frameFor("posterior_tilt_plank", t).joints;
    assert.ok(
      Math.abs(j.elL.x - j.shL.x) <= 2,
      `elbow must sit directly under shoulder at t=${t} (|${j.elL.x} - ${j.shL.x}| > 2)`,
    );
    assert.ok(j.elL.y >= 188 && j.elL.y <= 199, `elbow rests on mat at t=${t}`);
    assert.ok(j.wrL.y >= 188 && j.wrL.y <= 199 && j.wrL.x > j.elL.x + 15, `forearm flat on mat at t=${t}`);
    assert.ok(j.toeL.y >= 190 && j.toeL.y <= MAT_TOP + 1, `toes planted on mat at t=${t}`);
  }

  assert.ok(e.pelvis.y <= s.pelvis.y, "posterior pelvic tilt tucks pelvis out of sag");
  const lineFrac = (e.pelvis.x - e.shL.x) / (e.anL.x - e.shL.x);
  const expectedLineY = e.shL.y + (e.anL.y - e.shL.y) * lineFrac;
  assert.ok(
    Math.abs(e.pelvis.y - expectedLineY) <= 4.5,
    `plank body straight line at end: pelvis.y=${e.pelvis.y}, sh->an line=${expectedLineY.toFixed(1)}`,
  );
  const bodyAngle = jointAngleDeg(e.shL, e.pelvis, e.anL);
  assert.ok(bodyAngle >= 168, `plank shoulder–pelvis–ankle collinearity >=168°, got ${bodyAngle.toFixed(1)}°`);
});

test("chin_tucks biomechanics: horizontal head retraction with level gaze and stationary torso", () => {
  const s = frameFor("chin_tucks", 0).joints;
  const e = frameFor("chin_tucks", 1).joints;

  assert.ok(e.head.x < s.head.x - 8, `head retracts horizontally backward (${s.head.x} -> ${e.head.x})`);
  // Level gaze + slight crown elongation: head does not nod down or crane upward
  assert.ok(e.head.y <= s.head.y + 1 && s.head.y - e.head.y <= 6, `level gaze during retraction (dy=${e.head.y - s.head.y})`);
  assert.ok(segLen(s.pelvis, e.pelvis) <= 2 && segLen(s.anL, e.anL) <= 2, "standing posture stays stationary");
});

test("wall_angels biomechanics: symmetric front view sliding from W to Y without shoulder shrug", () => {
  assert.equal(POSES.wall_angels.view, "front");
  const s = frameFor("wall_angels", 0).joints;
  const e = frameFor("wall_angels", 1).joints;

  for (const t of SAMPLES) {
    const j = frameFor("wall_angels", t).joints;
    assert.ok(Math.abs((j.shL.x + j.shR.x) / 2 - 160) <= 1.5, `shoulders symmetric at t=${t}`);
    assert.ok(Math.abs((j.elL.x + j.elR.x) / 2 - 160) <= 1.5, `elbows symmetric at t=${t}`);
    assert.ok(Math.abs((j.wrL.x + j.wrR.x) / 2 - 160) <= 1.5, `wrists symmetric at t=${t}`);
    assert.ok(Math.abs(j.elL.y - j.elR.y) <= 1.5 && Math.abs(j.wrL.y - j.wrR.y) <= 1.5, `bilateral height match at t=${t}`);
  }

  // Start = W position (wrists above elbows, elbows below shoulders)
  assert.ok(s.wrL.y < s.elL.y - 12, "start W: wrists above elbows");
  assert.ok(s.elL.y > s.shL.y + 5, "start W: elbows tucked below shoulder line");
  // End = Y position (wrists higher than start, elbows above shoulders, arms flared outward)
  assert.ok(e.wrL.y < s.wrL.y - 15, "end Y: wrists slide higher overhead");
  assert.ok(e.elL.y < e.shL.y - 8, "end Y: elbows rise above shoulders");
  assert.ok(e.wrL.x < e.elL.x && e.wrR.x > e.elR.x, "end Y: arms open outward in Y");
  assert.ok(e.shL.y >= s.shL.y - 3, "shoulders stay depressed (no shrugging into ears)");
});

test("lateral_raise biomechanics: symmetric front view lifting to ~shoulder height, never overhead", () => {
  assert.equal(POSES.lateral_raise.view, "front");
  const s = frameFor("lateral_raise", 0).joints;
  const e = frameFor("lateral_raise", 1).joints;

  for (const t of SAMPLES) {
    const j = frameFor("lateral_raise", t).joints;
    assert.ok(Math.abs((j.wrL.x + j.wrR.x) / 2 - 160) <= 1.5, `wrists symmetric at t=${t}`);
    assert.ok(Math.abs(j.wrL.y - j.wrR.y) <= 1.5 && Math.abs(j.elL.y - j.elR.y) <= 1.5, `level bilateral lift at t=${t}`);
  }

  assert.ok(s.wrL.y > s.pelvis.y - 6, "start hands beside thighs");
  assert.ok(Math.abs(e.wrL.y - e.shL.y) <= 8, `end left wrist at ~shoulder height (wr=${e.wrL.y}, sh=${e.shL.y})`);
  assert.ok(Math.abs(e.wrR.y - e.shR.y) <= 8, `end right wrist at ~shoulder height (wr=${e.wrR.y}, sh=${e.shR.y})`);
  assert.ok(Math.abs(e.elL.y - e.shL.y) <= 10, "elbows lead near shoulder level, not overhead");
  assert.ok(e.wrR.x - e.wrL.x >= 130, "arms spread wide laterally at peak");
  assert.ok(Math.abs(e.shL.y - s.shL.y) <= 3, "no trap shrug");
});

test("band_pull_apart biomechanics: symmetric horizontal chest-level spread (> +70px)", () => {
  assert.equal(POSES.band_pull_apart.view, "front");
  const s = frameFor("band_pull_apart", 0).joints;
  const e = frameFor("band_pull_apart", 1).joints;

  for (const t of SAMPLES) {
    const j = frameFor("band_pull_apart", t).joints;
    assert.ok(Math.abs((j.wrL.x + j.wrR.x) / 2 - 160) <= 1.5, `wrists symmetric at t=${t}`);
    assert.ok(Math.abs(j.wrL.y - j.wrR.y) <= 1.5, `wrists level at t=${t}`);
    assert.ok(Math.abs(j.wrL.y - j.shL.y) <= 16, `wrists stay at chest/shoulder height at t=${t} (wr=${j.wrL.y}, sh=${j.shL.y})`);
  }

  const startSpan = s.wrR.x - s.wrL.x;
  const endSpan = e.wrR.x - e.wrL.x;
  assert.ok(
    endSpan > startSpan + 70,
    `expected horizontal wrist spread increase > 70px (${startSpan.toFixed(1)} -> ${endSpan.toFixed(1)})`,
  );
});

test("one_arm_row biomechanics: flat horizontal torso, bench support contact, diagonal row toward hip", () => {
  const s = frameFor("one_arm_row", 0).joints;
  const e = frameFor("one_arm_row", 1).joints;

  assert.equal(POSES.one_arm_row.facing, -1);
  // Flat torso nearly parallel to floor
  assert.ok(e.pelvis.x - e.shL.x >= 38, "torso spans horizontally over bench");
  assert.ok(Math.abs(e.shL.y - e.pelvis.y) <= 18, `flat torso near horizontal (sh=${e.shL.y}, pelvis=${e.pelvis.y})`);
  // Support wrist & knee planted on bench surface (y ≈ 160..168)
  assert.ok(s.wrR.y >= 160 && s.wrR.y <= 169, `support wrist on bench (y=${s.wrR.y})`);
  assert.ok(s.knR.y >= 159 && s.knR.y <= 168, `support knee on bench (y=${s.knR.y})`);
  // Standing foot planted on floor
  assert.ok(s.anL.y >= 200 && s.anL.y <= 207, `standing foot planted on floor (y=${s.anL.y})`);
  // Rowing elbow drives up & back toward hip (not straight up into chest)
  assert.ok(e.elL.y < s.elL.y - 20, "rowing elbow pulls upward");
  assert.ok(e.elL.y <= e.shL.y + 4, "rowing elbow rises to/past torso line");
  assert.ok(e.wrL.x > s.wrL.x + 15, "dumbbell rows diagonally back toward hip");
  assert.ok(e.elL.x > e.shL.x + 15, "elbow leads backward toward hip");
});

test("romanian_deadlift biomechanics: deep backward hip hinge, vertical shins, straight spine, close dumbbells", () => {
  const s = frameFor("romanian_deadlift", 0).joints;
  const e = frameFor("romanian_deadlift", 1).joints;

  assert.ok(e.pelvis.x < s.pelvis.x - 20, `hip hinge pushes pelvis backward (${s.pelvis.x} -> ${e.pelvis.x})`);
  assert.ok(Math.abs(e.knL.x - e.anL.x) <= 10, `shins stay nearly vertical (|${e.knL.x} - ${e.anL.x}| > 10)`);
  assert.ok(e.pelvis.y < e.knL.y - 18, "hips stay high in RDL hinge (not a squat)");
  assert.ok(jointAngleDeg(e.pelvis, e.shL, e.head) >= 155, "neutral flat spine without rounding");
  assert.ok(Math.abs(e.wrL.x - e.knL.x) <= 18, `dumbbells shave close to legs (wr.x=${e.wrL.x}, kn.x=${e.knL.x})`);
  assert.ok(e.wrL.y >= e.knL.y - 6, "dumbbells descend to mid-shin/below-knee height");
});

test("reverse_lunge biomechanics: upright torso, ~90° front & rear knees, rear toes planted without inverted foot geometry", () => {
  const s = frameFor("reverse_lunge", 0).joints;
  const e = frameFor("reverse_lunge", 1).joints;

  // Front foot stays planted throughout
  for (const t of SAMPLES) {
    const anL = frameFor("reverse_lunge", t).joints.anL;
    assert.ok(segLen(s.anL, anL) < 1.5, `front ankle slid at t=${t}`);
  }

  // Upright torso at bottom of lunge
  assert.ok(Math.abs(e.shL.x - e.pelvis.x) <= 8, `upright torso at lunge bottom (sh=${e.shL.x}, pelvis=${e.pelvis.x})`);
  assert.ok(e.shL.y < e.pelvis.y - 40, "tall spine in lunge");

  // Front & rear knees ~90°
  const frontKneeDeg = jointAngleDeg(e.hipL, e.knL, e.anL);
  const rearKneeDeg = jointAngleDeg(e.hipR, e.knR, e.anR);
  assert.ok(frontKneeDeg >= 75 && frontKneeDeg <= 108, `front knee ~90° at end, got ${frontKneeDeg.toFixed(1)}°`);
  assert.ok(rearKneeDeg >= 72 && rearKneeDeg <= 112, `rear knee ~90° at end, got ${rearKneeDeg.toFixed(1)}°`);
  assert.ok(e.knR.y >= 192 && e.knR.y <= 207, `rear knee hovers just above floor (y=${e.knR.y})`);

  // Rear ankle behind rear knee, rear toes planted on floor in natural dorsiflexion
  assert.ok(e.anR.x < e.knR.x - 15, `rear ankle must be behind rear knee (anR.x=${e.anR.x}, knR.x=${e.knR.x})`);
  assert.ok(e.toeR.y >= 204 && e.toeR.y <= GROUND_Y, `rear toes planted on floor (toeR.y=${e.toeR.y})`);
  assert.ok(e.anR.y < e.toeR.y - 4, `rear heel/ankle elevated above planted toes (anR.y=${e.anR.y}, toeR.y=${e.toeR.y})`);
  assert.ok(e.toeR.x >= e.anR.x - 4 && e.toeR.x < e.knR.x, "rear toes tucked cleanly beneath/ahead of rear ankle");

  // Rendered rear shoe SVG geometry must NOT penetrate floor or invert sole onto instep
  for (const t of [0.5, 1] as const) {
    const scene = buildScene("reverse_lunge", t, { dark: false });
    const farUpperIdx = scene.findIndex((p) => p.k === "path" && p.fill === "url(#pc_shoe_far)");
    assert.ok(farUpperIdx >= 0, `reverse_lunge missing far shoe at t=${t}`);
    const farUpper = scene[farUpperIdx];
    const farSole = scene.slice(farUpperIdx + 1, farUpperIdx + 4).find(
      (p) => p.k === "path" && p.fill !== "none" && p.fill !== "url(#pc_shoe_far)",
    );
    assert.ok(farUpper.k === "path" && farSole && farSole.k === "path", "expected far shoe upper + sole paths");
    const ub = pathBBox(farUpper.d, `rl_upper_${t}`);
    const sb = pathBBox(farSole.d, `rl_sole_${t}`);
    assert.ok(
      ub.maxY <= GROUND_Y + 1.5 && sb.maxY <= GROUND_Y + 1.5,
      `reverse_lunge rear shoe penetrates below GROUND_Y=${GROUND_Y} at t=${t} (upperMaxY=${ub.maxY.toFixed(1)}, soleMaxY=${sb.maxY.toFixed(1)})`,
    );
    // Plantar outsole must stay on the bottom/back side of the foot, never flipped onto dorsal instep (+x, -y)
    const dx = sb.cx - ub.cx;
    const dy = sb.cy - ub.cy;
    assert.ok(
      dy >= dx - 2.0,
      `reverse_lunge rear shoe outsole inverted onto dorsal instep at t=${t} (sole=(${sb.cx.toFixed(1)},${sb.cy.toFixed(1)}), upper=(${ub.cx.toFixed(1)},${ub.cy.toFixed(1)}))`,
    );
  }
});

test("walk_zone2 biomechanics: contralateral arm/leg swing, ~90° elbow bend, tall posture, zero floor penetration", () => {
  const walkSamples = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1] as const;
  const a = walkFrame(0);
  const b = walkFrame(0.5);
  const loop = walkFrame(1);

  assert.ok(segLen(loop.joints.anL, a.joints.anL) < 1e-6, "walk cycle loops cleanly at t=1");
  // Contralateral opposition: left leg forward -> right arm forward; half cycle later reversed
  assert.ok(a.joints.anL.x > a.joints.anR.x + 15, "t=0 left foot leads right foot");
  assert.ok(a.joints.wrR.x > a.joints.wrL.x + 15, "t=0 right hand swings forward opposite left leg");
  assert.ok(b.joints.anR.x > b.joints.anL.x + 15, "t=0.5 right foot leads left foot");
  assert.ok(b.joints.wrL.x > b.joints.wrR.x + 15, "t=0.5 left hand swings forward opposite right leg");

  for (const t of walkSamples) {
    const j = walkFrame(t).joints;
    const elDegL = jointAngleDeg(j.shL, j.elL, j.wrL);
    const elDegR = jointAngleDeg(j.shR, j.elR, j.wrR);
    assert.ok(elDegL >= 72 && elDegL <= 115, `walk left elbow ~90° at t=${t}, got ${elDegL.toFixed(1)}°`);
    assert.ok(elDegR >= 72 && elDegR <= 115, `walk right elbow ~90° at t=${t}, got ${elDegR.toFixed(1)}°`);
    assert.ok(Math.abs(j.shL.x - j.pelvis.x) <= 8, `walk upright posture at t=${t}`);
    assert.ok(j.anL.y <= GROUND_Y - 4 && j.anR.y <= GROUND_Y - 4, `walk ankles above floor at t=${t}`);
    assert.ok(j.toeL.y <= GROUND_Y && j.toeR.y <= GROUND_Y, `walk toes never penetrate GROUND_Y at t=${t}`);
  }
});

test("walk_zone2 keeps an outsole on the floor through the stride", () => {
  for (let sample = 0; sample <= 64; sample += 1) {
    const t = sample / 64;
    const scene = buildScene(WALK_ID, t);
    const shoeBottoms = scene.flatMap((primitive, index) => {
      if (primitive.k !== "path" || !["url(#pc_shoe)", "url(#pc_shoe_far)"].includes(primitive.fill)) return [];
      const sole = scene.slice(index + 1).find((part) => part.k === "path");
      assert.ok(sole, `expected an outsole at t=${t}`);
      return [pathBBox(sole.d, `walk outsole at t=${t}`).maxY];
    });

    assert.equal(shoeBottoms.length, 2, `expected both shoes at t=${t}`);
    const lowestSole = Math.max(...shoeBottoms);
    assert.ok(
      Math.abs(lowestSole - GROUND_Y) <= 0.1,
      `lowest outsole must touch the floor without crossing it at t=${t} (y=${lowestSole})`,
    );

    const j = walkFrame(t).joints;
    assert.ok(Math.abs(segLen(j.knL, j.anL) - 38) < 1e-6, `stable left shin length at t=${t}`);
    assert.ok(Math.abs(segLen(j.knR, j.anR) - 38) < 1e-6, `stable right shin length at t=${t}`);
  }
});
