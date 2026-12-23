import assert from "node:assert/strict";
import test from "node:test";
import { EXERCISES, exerciseById } from "./data.ts";
import {
  buildSession, defaultProfile, equipmentLabels, guidedPosition,
  planExerciseIds, pullExerciseIds, resolveText, toSpeech,
} from "./domain.ts";

test("library has 13 exercises", () => assert.equal(EXERCISES.length, 13));

test("Monday with band only uses band pull and water bottle label", () => {
  const profile = defaultProfile(new Date("2026-12-21T00:00:00"));
  profile.equipment = { dumbbell: false, band: true };
  const ids = planExerciseIds(new Date("2026-12-21T00:00:00"), profile); // Monday
  assert.ok(ids.includes("band_pull_apart"));
  assert.ok(!ids.includes("one_arm_row"));
  const lateral = exerciseById("lateral_raise");
  assert.deepEqual(equipmentLabels(lateral, profile), ["ขวดน้ำ 1.5 ลิตร"]);
  assert.match(resolveText(lateral.setup_cue, profile), /ขวดน้ำ 1\.5 ลิตร/);
});

test("pull choice covers equipment cases", () => {
  const p = defaultProfile();
  p.equipment = { dumbbell: true, band: true };
  assert.deepEqual(pullExerciseIds(p), ["band_pull_apart", "one_arm_row"]);
  p.equipment = { dumbbell: false, band: true };
  assert.deepEqual(pullExerciseIds(p), ["band_pull_apart"]);
  p.equipment = { dumbbell: false, band: false };
  assert.deepEqual(pullExerciseIds(p), ["one_arm_row"]);
});

test("hip flexor switches sides and rests between sets", () => {
  const { steps } = buildSession({ exerciseIds: ["half_kneeling_hip_flexor"], profile: defaultProfile(), week: 1 });
  assert.deepEqual(steps.map((s) => s.type), ["prep", "hold", "switch", "hold", "rest", "hold", "switch", "hold"]);
});

test("quick mode makes every exercise one set and shorter", () => {
  const profile = defaultProfile();
  const ids = planExerciseIds(new Date("2026-12-21T00:00:00"), profile);
  const normal = buildSession({ exerciseIds: ids, profile, week: 1 });
  const quick = buildSession({ exerciseIds: ids, profile, week: 1, quick: true });
  assert.ok(quick.estSec < normal.estSec);
  assert.ok(quick.steps.every((s) => !("totalSets" in s) || s.totalSets === 1));
});

test("alternate reps are doubled and guided chin tucks finish", () => {
  const { steps } = buildSession({ exerciseIds: ["dead_bug"], profile: defaultProfile(), week: 1 });
  const reps = steps.find((s) => s.type === "reps");
  assert.equal(reps?.type === "reps" ? reps.reps : 0, 20);
  const pos = guidedPosition(84000, exerciseById("chin_tucks").tempo ?? [], 12);
  assert.equal(pos.done, true);
});

test("speech text expands symbols", () => {
  assert.equal(toSpeech("งอศอก 90° ค้าง 5 วิ"), "งอศอก 90 องศา ค้าง 5 วินาที");
});
