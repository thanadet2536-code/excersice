import assert from "node:assert/strict";
import test from "node:test";
import { EXERCISES, exerciseById } from "./data.ts";
import {
  bodyLogDelta, buildCountdownSpeech, buildDetailFullNarration, buildExportJson,
  buildFinishWorkoutSpeech, buildHoldMilestoneSpeech, buildPrepSpeech, buildRestSpeech,
  buildSession, buildSwitchSpeech, buildVoiceSampleSpeech, buildWalkLockSpeech,
  buildWalkMilestoneSpeech, buildWorkStartSpeech, coachPersonaConfig, dayPlanGroups,
  defaultProfile, equipmentLabels, exerciseProgressInSession, formatTempoSummary,
  formatThaiShortDate, guidedPosition, nextStepPreview, nextWalkTarget,
  pickBestThaiVoice, planExerciseIds, programWeek, pullExerciseIds, resolveText,
  shouldPromptMondayWaist, streakDays, toSpeech, weekStripStatus,
} from "./domain.ts";
import type { SessionLog } from "./domain.ts";

const makeLog = (overrides: Partial<SessionLog>): SessionLog => ({
  id: overrides.id ?? "1",
  date: overrides.date ?? "2026-12-21",
  kind: overrides.kind ?? "workout",
  startedAt: "2026-12-21T07:00:00.000Z",
  endedAt: "2026-12-21T07:20:00.000Z",
  durationSec: 1200,
  completed: true,
  doneExIds: [],
  skippedExIds: [],
  painExIds: [],
  ...overrides,
});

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

test("dayPlanGroups groups Monday with both equipment and Sunday rest day", () => {
  const p = defaultProfile();
  p.equipment = { dumbbell: true, band: true };
  const mon = dayPlanGroups(new Date("2026-12-21T00:00:00"), p);
  assert.deepEqual(mon.map((g) => g.blockId), ["release", "core", "neck_shoulder", "upper"]);
  assert.deepEqual(mon[3].exerciseIds, ["lateral_raise", "band_pull_apart", "one_arm_row"]);
  const sun = dayPlanGroups(new Date("2026-12-20T00:00:00"), p);
  assert.deepEqual(sun.map((g) => g.blockId), ["release"]);
  assert.equal(sun[0].exerciseIds.length, 2);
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

test("exerciseProgressInSession and nextStepPreview track session flow", () => {
  const { steps } = buildSession({
    exerciseIds: ["doorway_chest_stretch", "stomach_vacuum"],
    profile: defaultProfile(),
    week: 1,
  });
  assert.deepEqual(exerciseProgressInSession(steps, 0), { current: 1, total: 2 });
  const restIdx = steps.findIndex((s) => s.type === "rest");
  assert.deepEqual(nextStepPreview(steps, restIdx), {
    kind: "same_exercise",
    exId: "doorway_chest_stretch",
    set: 2,
    totalSets: 2,
    side: undefined,
  });
  const secondPrepIdx = steps.findIndex((s, i) => i > 0 && s.type === "prep");
  assert.deepEqual(exerciseProgressInSession(steps, secondPrepIdx), { current: 2, total: 2 });
  assert.deepEqual(nextStepPreview(steps, secondPrepIdx - 1), {
    kind: "next_exercise",
    exId: "stomach_vacuum",
    set: 1,
    totalSets: 3,
    side: undefined,
  });
  assert.equal(nextStepPreview(steps, steps.length - 1), null);
});

test("alternate reps are doubled and guided chin tucks finish", () => {
  const { steps } = buildSession({ exerciseIds: ["dead_bug"], profile: defaultProfile(), week: 1 });
  const reps = steps.find((s) => s.type === "reps");
  assert.equal(reps?.type === "reps" ? reps.reps : 0, 20);
  const pos = guidedPosition(84000, exerciseById("chin_tucks").tempo ?? [], 12);
  assert.equal(pos.done, true);
});

test("speech text expands symbols and Thai workout terms", () => {
  assert.equal(toSpeech("งอศอก 90° ค้าง 5 วิ"), "งอศอก 90 องศา ค้าง 5 วินาที");
  assert.equal(toSpeech("เดิน Zone 2 · แขม่ว 20% แก้ APT ไหล่–สะโพก"), "เดิน โซน 2, แขม่ว 20 เปอร์เซ็นต์ แก้ เอพีที ไหล่ สะโพก");
});

test("coachPersonaConfig and pickBestThaiVoice handle preferences and fallbacks", () => {
  assert.equal(coachPersonaConfig("warm_male").suffix, "ครับ");
  assert.equal(coachPersonaConfig("warm_female").naSuffix, "นะคะ");
  assert.equal(coachPersonaConfig("concise").suffix, "");
  assert.equal(coachPersonaConfig(undefined).id, "warm_male");

  const voices = [
    { identifier: "en-us-1", language: "en-US", quality: "Enhanced" },
    { identifier: "th-std", language: "th-TH", quality: "Default" },
    { identifier: "th-enh", language: "th-TH", quality: "Enhanced" },
  ];
  assert.equal(pickBestThaiVoice(voices)?.identifier, "th-enh");
  assert.equal(pickBestThaiVoice(voices, "th-std")?.identifier, "th-std");
  assert.equal(pickBestThaiVoice(voices, "missing")?.identifier, "th-enh");
  assert.equal(pickBestThaiVoice([{ identifier: "en", language: "en-US" }]), null);
});

test("voice coach script builders produce natural Thai narration for every persona", () => {
  const ex = exerciseById("doorway_chest_stretch");
  const male = defaultProfile();
  const female = { ...male, settings: { ...male.settings, coachPersona: "warm_female" as const } };
  const concise = { ...male, settings: { ...male.settings, coachPersona: "concise" as const } };

  const prepMale = buildPrepSpeech({ ex, profile: male, blockTitle: "คลายกล้ามเนื้อที่ตึง", isFirst: true, totalSets: 2, targetValue: 30 });
  assert.match(prepMale, /นะครับ/);
  assert.match(prepMale, /ทำ 2 เซต ค้าง 30 วินาที/);

  const prepFemale = buildPrepSpeech({ ex, profile: female, isFirst: true, totalSets: 2, targetValue: 30 });
  assert.match(prepFemale, /นะคะ/);
  assert.doesNotMatch(prepFemale, /นะค่ะ/);

  assert.doesNotMatch(
    buildPrepSpeech({ ex, profile: concise, isFirst: true, totalSets: 2, targetValue: 30 }),
    /ครับ|ค่ะ/,
  );

  assert.match(
    buildWorkStartSpeech({ ex, profile: male, set: 1, totalSets: 2, mode: "hold", targetValue: 30, guided: false }),
    /เซตที่ 1 จาก 2 ค้างไว้ 30 วินาที/,
  );
  assert.match(buildHoldMilestoneSpeech({ ex, profile: female, kind: "half" }), /ครึ่งทางแล้ว ดีมากค่ะ/);
  assert.match(buildHoldMilestoneSpeech({ ex, profile: concise, kind: "ten_sec" }), /อีก 10 วินาที/);
  assert.match(buildSwitchSpeech({ nextSideLabel: "เข่าซ้ายลงพื้น", profile: male }), /สลับข้างครับ/);
  assert.match(buildRestSpeech({ sec: 20, nextLabel: "เซต 2", profile: female }), /พักหายใจ 20 วินาทีค่ะ, ต่อไป เซต 2/);
  assert.equal(buildCountdownSpeech(3), "สาม");
  assert.equal(buildCountdownSpeech(2), "สอง");
  assert.equal(buildCountdownSpeech(1), "หนึ่ง");
  assert.equal(buildCountdownSpeech(4), null);
  assert.match(buildFinishWorkoutSpeech(female), /ด้วยนะคะ/);
  assert.doesNotMatch(buildFinishWorkoutSpeech(female), /นะค่ะ/);

  const detail = buildDetailFullNarration(ex, male, 1);
  assert.match(detail, /ท่าเริ่มต้น/);
  assert.match(detail, /ขั้นที่ 1/);
  assert.match(detail, /ข้อควรระวัง/);

  assert.match(buildWalkLockSpeech(0, 4, "ยืดกระหม่อม", female), /นะคะ/);
  assert.match(buildWalkMilestoneSpeech("start", { targetMin: 25, cue: "ซอยเท้า", profile: male }), /โซน 2 เป้าหมาย 25 นาทีครับ/);
  assert.match(buildWalkMilestoneSpeech("done", { targetMin: 25, profile: female }), /คูลดาวน์นะคะ/);
  assert.match(buildVoiceSampleSpeech(female), /สวัสดีค่ะ.*นะคะ/);
  assert.doesNotMatch(buildVoiceSampleSpeech(female), /นะค่ะ|ผม/);
});

test("weekStripStatus returns Mon-Sun with workout and walk flags", () => {
  const wed = new Date("2026-12-23T12:00:00");
  const logs: SessionLog[] = [
    makeLog({ id: "w1", date: "2026-12-21", kind: "workout", completed: true }),
    makeLog({ id: "wk1", date: "2026-12-22", kind: "walk", completed: true, walkMinutes: 25 }),
    makeLog({ id: "inc", date: "2026-12-23", kind: "workout", completed: false }),
  ];
  const strip = weekStripStatus(logs, wed);
  assert.equal(strip.length, 7);
  assert.deepEqual(strip.map((d) => d.dayOfWeek), [1, 2, 3, 4, 5, 6, 0]);
  assert.equal(strip[0].hasWorkout, true);
  assert.equal(strip[0].completed, true);
  assert.equal(strip[1].hasWalk, true);
  assert.equal(strip[2].isToday, true);
  assert.equal(strip[2].completed, false);
});

test("date formatting, tempo summary, Monday waist prompt, bodyLogDelta, and export JSON", () => {
  assert.equal(formatThaiShortDate("2026-12-22"), "22 ธ.ค.");
  assert.equal(formatThaiShortDate("2026-01-05"), "5 ม.ค.");
  assert.equal(formatTempoSummary(exerciseById("glute_bridge").tempo), "ยก 1 วิ · บีบค้าง 2 วิ · ลง 2 วิ");
  assert.equal(formatTempoSummary(undefined), null);

  const monday = new Date("2026-12-21T09:00:00");
  const tuesday = new Date("2026-12-22T09:00:00");
  assert.equal(shouldPromptMondayWaist([], monday), true);
  assert.equal(shouldPromptMondayWaist([{ date: "2026-12-21", waistCm: 84 }], monday), false);
  assert.equal(shouldPromptMondayWaist([], tuesday), false);

  const delta = bodyLogDelta([
    { date: "2026-12-21", waistCm: 83.2, weightKg: 70.4 },
    { date: "2026-12-14", waistCm: 84.0, weightKg: 71.0 },
  ]);
  assert.equal(delta.waistDiff, -0.8);
  assert.equal(delta.weightDiff, -0.6);

  const p = defaultProfile(monday);
  const json = JSON.parse(buildExportJson(p, [makeLog({})], [{ date: "2026-12-21", waistCm: 83.2 }]));
  assert.equal(json.app, "PostureCoach");
  assert.equal(json.version, 1);
  assert.equal(json.logs.length, 1);
  assert.equal(json.bodyLogs.length, 1);
});

test("programWeek and nextWalkTarget handle progression rules cleanly", () => {
  assert.equal(programWeek("2026-12-07", new Date("2026-12-21T00:00:00")), 3);
  const base = defaultProfile(new Date("2026-12-07T00:00:00"));
  const goodWalks: SessionLog[] = [
    makeLog({ id: "1", date: "2026-12-08", kind: "walk", walkMinutes: 25, feeling: "ok" }),
    makeLog({ id: "2", date: "2026-12-10", kind: "walk", walkMinutes: 25, feeling: "easy" }),
  ];
  const progressed = nextWalkTarget(base, goodWalks, 2);
  assert.equal(progressed.walkTargetMin, 30);
  assert.equal(progressed.lastProgressedWeek, 2);
  // Idempotent in same week
  assert.equal(nextWalkTarget(progressed, goodWalks, 2).walkTargetMin, 30);

  // Too hard prevents progression
  const hardWalks: SessionLog[] = [
    makeLog({ id: "1", date: "2026-12-08", kind: "walk", walkMinutes: 25, feeling: "ok" }),
    makeLog({ id: "2", date: "2026-12-10", kind: "walk", walkMinutes: 25, feeling: "too_hard" }),
  ];
  assert.equal(nextWalkTarget(base, hardWalks, 2).walkTargetMin, 25);

  // Fewer than 2 walks prevents progression
  assert.equal(nextWalkTarget(base, [goodWalks[0]], 2).walkTargetMin, 25);

  // Caps at 45
  const nearMax = { ...base, walkTargetMin: 45, lastProgressedWeek: 1 };
  assert.equal(nextWalkTarget(nearMax, goodWalks, 2).walkTargetMin, 45);
});

test("streakDays counts consecutive days and Sunday does not break streak", () => {
  // 2026-12-21 is Monday; 2026-12-20 is Sunday; 2026-12-19 is Saturday; 2026-12-18 is Friday
  const logs: SessionLog[] = [
    makeLog({ id: "1", date: "2026-12-21", completed: true }),
    makeLog({ id: "2", date: "2026-12-19", completed: true }),
    makeLog({ id: "3", date: "2026-12-18", completed: true }),
  ];
  assert.equal(streakDays(logs, new Date("2026-12-21T10:00:00")), 3);
  assert.equal(streakDays(logs, new Date("2026-12-22T10:00:00")), 3);
});
