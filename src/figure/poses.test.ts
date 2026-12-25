import assert from "node:assert/strict";
import test from "node:test";
import { EXERCISES } from "../data.ts";
import {
  PHASE_FRACTIONS, POSES, WALK_ID, easeInOut, frameFor, interpolatePose,
  phaseAt, phaseLabel, walkFrame,
} from "./poses.ts";
import type { Pt } from "./poses.ts";
import { buildScene, buildSceneDefs } from "./scene.ts";

const segLen = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);

test("every exercise in data.ts has a pose definition", () => {
  for (const ex of EXERCISES) {
    assert.ok(POSES[ex.id], `missing pose for ${ex.id}`);
    assert.equal(POSES[ex.id].labels.length, 4);
    assert.ok(POSES[ex.id].labels.every((l) => l.trim().length > 0));
  }
  assert.equal(Object.keys(POSES).length, EXERCISES.length);
});

test("interpolation endpoints and midpoint", () => {
  const def = POSES.romanian_deadlift;
  const start = interpolatePose(def, 0);
  const end = interpolatePose(def, 1);
  const mid = interpolatePose(def, 0.5);
  assert.deepEqual(start.joints.head, def.start.head);
  assert.deepEqual(end.joints.head, def.end.head);
  assert.equal(mid.joints.head.x, (def.start.head.x + def.end.head.x) / 2);
  assert.equal(mid.joints.head.y, (def.start.head.y + def.end.head.y) / 2);
  // clamping
  assert.deepEqual(interpolatePose(def, -1).joints.head, def.start.head);
  assert.deepEqual(interpolatePose(def, 2).joints.head, def.end.head);
});

test("extras interpolate (stomach vacuum belly draws in)", () => {
  const def = POSES.stomach_vacuum;
  assert.ok(interpolatePose(def, 0).extras.belly > interpolatePose(def, 1).extras.belly);
});

test("phase timing: hold -> move -> hold -> return with easing", () => {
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
  // wraps and is continuous at the loop point
  assert.deepEqual(phaseAt(1), phaseAt(0));
  assert.ok(phaseAt(0.999).amount < 0.01);
  // easing endpoints/monotonic
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.ok(easeInOut(0.25) < 0.25 && easeInOut(0.75) > 0.75);
});

test("phase labels are Thai and synced to phase", () => {
  const def = POSES.dead_bug;
  assert.equal(phaseLabel(def, "holdStart"), def.labels[0]);
  assert.equal(phaseLabel(def, "holdEnd"), def.labels[2]);
});

test("walking gait moves legs in opposition and loops", () => {
  const a = walkFrame(0);
  const b = walkFrame(0.5);
  // left leg forward at 0, right leg forward half a cycle later
  assert.ok(a.joints.anL.x > a.joints.anR.x);
  assert.ok(b.joints.anR.x > b.joints.anL.x);
  assert.deepEqual(walkFrame(1).joints.anL, a.joints.anL);
  // arms swing opposite to the same-side leg
  assert.ok(a.joints.wrL.x < a.joints.anL.x);
});

test("scene builder produces valid primitives and gradient defs for light and dark modes", () => {
  for (const dark of [false, true]) {
    const defs = buildSceneDefs({ dark });
    const defIds = new Set(defs.map((d) => d.id));
    assert.ok(defIds.size >= 10, "expected gradient definitions");

    for (const ex of EXERCISES) {
      for (const amount of [0, 0.5, 1]) {
        const scene = buildScene(ex.id, amount, { dark });
        assert.ok(scene.length > 25, `${ex.id} scene too small`);
        for (const prim of scene) {
          const nums = Object.values(prim).filter((v) => typeof v === "number") as number[];
          assert.ok(nums.every(Number.isFinite), `${ex.id} non-finite coordinate`);
          // SVG safety rule: lines must never use url(#...) gradients
          if (prim.k === "line") {
            assert.ok(!prim.stroke.startsWith("url("), `${ex.id} line stroke must not use gradient URL`);
          } else {
            const fill = "fill" in prim ? prim.fill : "";
            const m = /^url\(#([^)]+)\)$/.exec(fill);
            if (m) assert.ok(defIds.has(m[1]), `${ex.id} references missing gradient #${m[1]}`);
          }
        }
      }
    }
    assert.ok(buildScene(WALK_ID, 0.25, { dark }).length > 25);
  }
  assert.throws(() => frameFor("no_such_exercise", 0));
});

test("biomechanical invariants: planted feet, mat contact, non-piked plank, and consistent bone lengths", () => {
  const samples = [0, 0.25, 0.5, 0.75, 1];

  // Reverse Lunge: front foot stays planted (no foot sliding!)
  const rlStart = frameFor("reverse_lunge", 0).joints.anL;
  for (const t of samples) {
    const anL = frameFor("reverse_lunge", t).joints.anL;
    assert.ok(segLen(rlStart, anL) < 1.5, `reverse_lunge front ankle slid at t=${t}`);
  }

  // Supine exercises: head rests flush on the yoga mat (MAT_TOP = 200)
  for (const id of ["dead_bug", "glute_bridge"] as const) {
    for (const t of samples) {
      const hy = frameFor(id, t).joints.head.y;
      assert.ok(hy >= 182 && hy <= 194, `${id} head floated or sank at t=${t} (y=${hy})`);
    }
  }

  // Posterior-Tilt Plank: at peak tuck (t=1), pelvis lies along shL -> anL line (no triangle hip pike)
  const plankEnd = frameFor("posterior_tilt_plank", 1).joints;
  const lineFrac = (plankEnd.pelvis.x - plankEnd.shL.x) / (plankEnd.anL.x - plankEnd.shL.x);
  const expectedLineY = plankEnd.shL.y + (plankEnd.anL.y - plankEnd.shL.y) * lineFrac;
  assert.ok(Math.abs(plankEnd.pelvis.y - expectedLineY) <= 4.5, `plank piked: y=${plankEnd.pelvis.y}, line=${expectedLineY}`);

  // One-Arm Row: at peak pull (t=1), working elbow rises above shoulder/torso back line
  const rowEnd = frameFor("one_arm_row", 1).joints;
  assert.ok(rowEnd.elL.y <= rowEnd.shL.y + 2, `one_arm_row elbow too low at t=1 (${rowEnd.elL.y} vs ${rowEnd.shL.y})`);

  // Planar limb animations preserve bone length (no mid-motion shrinkage > 8%)
  for (const id of ["lateral_raise", "wall_angels", "dead_bug", "one_arm_row", "romanian_deadlift"] as const) {
    const f0 = frameFor(id, 0).joints;
    const baseUA = segLen(f0.shL, f0.elL);
    const baseFA = segLen(f0.elL, f0.wrL);
    for (const t of samples) {
      const ft = frameFor(id, t).joints;
      assert.ok(Math.abs(segLen(ft.shL, ft.elL) - baseUA) / baseUA < 0.08, `${id} upper arm length drifted at t=${t}`);
      assert.ok(Math.abs(segLen(ft.elL, ft.wrL) - baseFA) / baseFA < 0.08, `${id} forearm length drifted at t=${t}`);
    }
  }
});
