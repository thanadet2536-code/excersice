import assert from "node:assert/strict";
import test from "node:test";
import { EXERCISES, QUICK_ROUTINES, exerciseById } from "./data.ts";
import {
  SEED_RUN_LOG, bodyLogDelta, buildCountdownSpeech, buildDetailFullNarration, buildExportJson,
  buildFinishWorkoutSpeech, buildHoldMilestoneSpeech, buildPrepSpeech, buildRestSpeech,
  buildSession, buildSwitchSpeech, buildVoiceSampleSpeech, buildWalkLockSpeech,
  buildWalkMilestoneSpeech, buildWalkNotificationPlan, buildWorkStartSpeech,
  clampWalkTargetMin, coachPersonaConfig, computeElapsedSec, dayActivityStatus, dayPlanGroups,
  defaultProfile, equipmentLabels, exerciseProgressInSession, formatPace, formatRepsTarget,
  formatRunDuration, formatSplitsInput, formatTempoSummary, formatThaiShortDate, guidedPosition,
  isValidDateKey, nextStepPreview, nextWalkTarget, parseDurationInput, parseImportJson,
  parsePaceInput, parseSplitsInput, parseTimeHHMM, pickBestThaiVoice, planExerciseIds,
  programWeek, pullExerciseIds, resolveText, runConsistencyWarnings, runPaceSecPerKm,
  runSummary, sanitizeRunLogs, setLevelWithWalkSync, shouldPromptMondayWaist, splitSpeedPercent,
  streakDays, toSpeech, validateBodyInput, weekStripStatus, weeklyRunDistance,
} from "./domain.ts";
import type { RunLog, SessionLog } from "./domain.ts";
import { withThaiFonts } from "./theme.ts";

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

test("every exercise has detailed guide text and quick routines reference valid IDs", () => {
  for (const ex of EXERCISES) {
    assert.ok(ex.details && ex.details.trim().length > 40, `missing details for ${ex.id}`);
  }
  assert.ok(QUICK_ROUTINES.length >= 3);
  for (const r of QUICK_ROUTINES) {
    assert.ok(r.exerciseIds.length > 0);
    for (const id of r.exerciseIds) assert.ok(exerciseById(id));
  }
});

test("setLevelWithWalkSync, clampWalkTargetMin, and formatRepsTarget behave cleanly", () => {
  assert.equal(clampWalkTargetMin(27), 25);
  assert.equal(clampWalkTargetMin(5), 15);
  assert.equal(clampWalkTargetMin(120), 90);

  const beg = defaultProfile();
  const upgraded = setLevelWithWalkSync(beg, "regular");
  assert.equal(upgraded.level, "regular");
  assert.equal(upgraded.walkTargetMin, 35);
  const downgraded = setLevelWithWalkSync(upgraded, "beginner");
  assert.equal(downgraded.level, "beginner");
  assert.equal(downgraded.walkTargetMin, 25);

  const deadBug = exerciseById("dead_bug");
  assert.deepEqual(formatRepsTarget(deadBug, 20), {
    mainText: "20",
    topLabel: "รวมสองข้าง (ข้างละ 10)",
    subLabel: "ครั้ง",
  });
  const bridge = exerciseById("glute_bridge");
  assert.deepEqual(formatRepsTarget(bridge, 15), {
    mainText: "15",
    topLabel: "เป้าหมายเซตนี้",
    subLabel: "ครั้ง",
  });
});

test("dayActivityStatus distinguishes partial vs full completion on walk days", () => {
  const tue = new Date("2026-12-22T10:00:00"); // Tuesday: posture + walk
  const onlyWorkout = dayActivityStatus([makeLog({ date: "2026-12-22", kind: "workout", completed: true })], tue);
  assert.equal(onlyWorkout.walkPlanned, true);
  assert.equal(onlyWorkout.workoutDone, true);
  assert.equal(onlyWorkout.walkDone, false);
  assert.equal(onlyWorkout.partialDone, true);
  assert.equal(onlyWorkout.allPlannedDone, false);

  const bothDone = dayActivityStatus([
    makeLog({ id: "a", date: "2026-12-22", kind: "workout", completed: true }),
    makeLog({ id: "b", date: "2026-12-22", kind: "walk", completed: true, walkMinutes: 25 }),
  ], tue);
  assert.equal(bothDone.allPlannedDone, true);
  assert.equal(bothDone.partialDone, false);
});

test("validateBodyInput catches typos and accepts comma decimals", () => {
  assert.deepEqual(validateBodyInput("84,55", "70.2"), { ok: true, waistCm: 84.6, weightKg: 70.2 });
  assert.equal(validateBodyInput("", "").ok, false);
  assert.equal(validateBodyInput("845", "").ok, false);
  assert.equal(validateBodyInput("", "5").ok, false);
  assert.deepEqual(validateBodyInput("82", ""), { ok: true, waistCm: 82, weightKg: undefined });
});

test("parseImportJson round-trips buildExportJson and rejects invalid payloads", () => {
  const p = defaultProfile(new Date("2026-12-21T00:00:00"));
  p.equipment = { dumbbell: true, band: true };
  p.settings.themeMode = "dark";
  const exported = buildExportJson(
    p,
    [makeLog({ id: "log-1", date: "2026-12-21", kind: "workout", durationSec: 900, completed: true })],
    [{ date: "2026-12-21", waistCm: 84.2, weightKg: 69.5 }],
  );
  const res = parseImportJson(exported);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.profile.equipment.dumbbell, true);
    assert.equal(res.profile.settings.themeMode, "dark");
    assert.equal(res.logs.length, 1);
    assert.equal(res.bodyLogs.length, 1);
    assert.equal(res.bodyLogs[0].waistCm, 84.2);
  }
  assert.equal(parseImportJson("{bad json").ok, false);
  assert.equal(parseImportJson(JSON.stringify({ app: "OtherApp" })).ok, false);
  assert.equal(parseImportJson(JSON.stringify({})).ok, false);
});

test("buildWalkNotificationPlan schedules cues, halfway, 1-min left, and done", () => {
  const plan = buildWalkNotificationPlan(25 * 60, 0);
  const ids = plan.map((i) => i.id);
  assert.ok(ids.includes("walk-cue-300"));
  assert.ok(ids.includes("walk-half")); // 750s != multiple of 300s
  assert.ok(ids.includes("walk-last-min")); // 1440s
  assert.ok(ids.includes("walk-done")); // 1500s
  // When already 20 min elapsed, only remaining triggers are scheduled
  const late = buildWalkNotificationPlan(25 * 60, 20 * 60);
  assert.deepEqual(late.map((i) => i.id), ["walk-last-min", "walk-done"]);
  assert.equal(late[0].secondsFromNow, 240);
  assert.equal(late[1].secondsFromNow, 300);

  assert.deepEqual(parseTimeHHMM("18:30"), { hour: 18, minute: 30 });
  assert.equal(parseTimeHHMM("25:00"), null);
});

const makeRun = (overrides: Partial<RunLog>): RunLog => ({
  id: overrides.id ?? "run-1",
  date: overrides.date ?? "2026-12-25",
  distanceKm: overrides.distanceKm ?? 3.46,
  durationSec: overrides.durationSec ?? 2347,
  ...overrides,
});

test("run pace/duration formatting and input parsing", () => {
  assert.equal(formatPace(runPaceSecPerKm(3.46, 2347)), "11'18\"");
  assert.equal(formatPace(null), "—");
  assert.equal(runPaceSecPerKm(0, 100), null);
  assert.equal(formatRunDuration(2347), "39:07");
  assert.equal(formatRunDuration(3723), "1:02:03");
  assert.equal(formatRunDuration(65), "1:05");
  assert.equal(parseDurationInput("39:07"), 2347);
  assert.equal(parseDurationInput("1:02:03"), 3723);
  assert.equal(parseDurationInput("75:00"), 4500);
  assert.equal(parseDurationInput("39:60"), null);
  assert.equal(parseDurationInput("abc"), null);
  assert.equal(parseDurationInput(""), null);
  assert.equal(parsePaceInput("11:18"), 678);
  assert.equal(parsePaceInput("11'18\""), 678);
  assert.equal(parsePaceInput("8:52"), 532);
  assert.equal(parsePaceInput("11:75"), null);
  assert.equal(isValidDateKey("2026-12-25"), true);
  assert.equal(isValidDateKey("2026-02-30"), false);
  assert.equal(isValidDateKey("25/12/2026"), false);
});

test("parseSplitsInput handles bare 1km splits and distance@pace", () => {
  assert.deepEqual(parseSplitsInput("13:32, 8:52, 10:35, 0.46@13:18"), SEED_RUN_LOG.splits);
  assert.deepEqual(parseSplitsInput(""), []);
  assert.equal(parseSplitsInput("13:32, fast"), null);
  assert.equal(parseSplitsInput("0@13:18"), null);
  assert.equal(formatSplitsInput(SEED_RUN_LOG.splits), "13:32, 8:52, 10:35, 0.46@13:18");
  assert.deepEqual(parseSplitsInput(formatSplitsInput(SEED_RUN_LOG.splits)), SEED_RUN_LOG.splits);
});

test("seed Mi Fitness run triggers cadence warning but not stride/split warnings", () => {
  const warnings = runConsistencyWarnings(SEED_RUN_LOG);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /จังหวะก้าวเฉลี่ย 88 SPM/);
  assert.match(warnings[0], /130 SPM/);
  // A self-consistent run warns about nothing.
  assert.deepEqual(runConsistencyWarnings(makeRun({
    steps: 5096, cadenceAvgSpm: 130, cadenceMaxSpm: 150,
    strideAvgCm: 68, strideMaxCm: 80, splits: SEED_RUN_LOG.splits,
  })), []);
  // Split distance/time mismatches warn.
  const splitWarnings = runConsistencyWarnings(makeRun({
    splits: [{ distanceKm: 1, paceSecPerKm: 600 }],
  }));
  assert.equal(splitWarnings.length, 2);
  // Max below average warns.
  assert.ok(runConsistencyWarnings(makeRun({ cadenceAvgSpm: 150, cadenceMaxSpm: 120 })).length >= 1);
});

test("runSummary aggregates week (Mon-Sun), month, total, and bests", () => {
  const now = new Date("2026-12-25T18:00:00"); // Friday; week = Mon 21 - Sun 27 Dec
  const runs: RunLog[] = [
    makeRun({ id: "a", date: "2026-12-25", distanceKm: 3.46, durationSec: 2347 }),
    makeRun({ id: "b", date: "2026-12-21", distanceKm: 5, durationSec: 1800 }), // Monday, pace 6:00
    makeRun({ id: "c", date: "2026-12-20", distanceKm: 10, durationSec: 3600 }), // Sunday before, longest
    makeRun({ id: "d", date: "2026-11-30", distanceKm: 2, durationSec: 600 }), // last month
    makeRun({ id: "e", date: "2026-12-24", distanceKm: 0.5, durationSec: 120 }), // <1km, excluded from best pace
  ];
  const s = runSummary(runs, now);
  assert.equal(s.week.count, 3);
  assert.equal(s.week.distanceKm, 8.96);
  assert.equal(s.month.count, 4);
  assert.equal(s.total.count, 5);
  assert.equal(s.total.distanceKm, 20.96);
  // Weighted average pace = total duration / total distance.
  assert.equal(Math.round(s.total.avgPaceSecPerKm ?? 0), Math.round((2347 + 1800 + 3600 + 600 + 120) / 20.96));
  assert.equal(s.bestLongest?.id, "c");
  assert.equal(s.bestPace?.run.id, "d"); // 5:00/km beats 6:00/km; 0.5km run excluded
  assert.equal(formatPace(s.bestPace?.paceSecPerKm), "5'00\"");
  const empty = runSummary([], now);
  assert.equal(empty.total.count, 0);
  assert.equal(empty.total.avgPaceSecPerKm, null);
  assert.equal(empty.bestLongest, null);
});

test("weeklyRunDistance returns last 8 weeks oldest first", () => {
  const now = new Date("2026-12-25T18:00:00");
  const weeks = weeklyRunDistance([
    makeRun({ id: "a", date: "2026-12-25", distanceKm: 3.46 }),
    makeRun({ id: "b", date: "2026-12-22", distanceKm: 5 }),
    makeRun({ id: "c", date: "2026-12-14", distanceKm: 4 }), // Monday of previous week
  ], now);
  assert.equal(weeks.length, 8);
  assert.equal(weeks[7].weekStartKey, "2026-12-21");
  assert.equal(weeks[7].distanceKm, 8.46);
  assert.equal(weeks[7].count, 2);
  assert.equal(weeks[6].weekStartKey, "2026-12-14");
  assert.equal(weeks[6].distanceKm, 4);
  assert.equal(weeks[0].distanceKm, 0);
});

test("sanitizeRunLogs dedupes, drops invalid, sorts newest first", () => {
  const clean = sanitizeRunLogs([
    { id: "x", date: "2026-12-20", distanceKm: 5, durationSec: 1800, steps: 6000.4, source: " Mi Fitness " },
    { id: "x", date: "2026-12-21", distanceKm: 9, durationSec: 3000 }, // duplicate id dropped
    { id: "bad-date", date: "2026-13-01", distanceKm: 5, durationSec: 1800 },
    { id: "bad-dist", date: "2026-12-22", distanceKm: -1, durationSec: 1800 },
    { id: "y", date: "2026-12-25", startedAt: "2026-12-25T17:13:00", distanceKm: 3.46, durationSec: 2347,
      splits: [{ distanceKm: 1, paceSecPerKm: 812 }, { distanceKm: 0, paceSecPerKm: 500 }] },
    "not-an-object",
  ]);
  assert.deepEqual(clean.map((r) => r.id), ["y", "x"]);
  assert.equal(clean[1].steps, 6000);
  assert.equal(clean[1].source, "Mi Fitness");
  assert.equal(clean[0].splits?.length, 1);
  assert.deepEqual(sanitizeRunLogs(undefined), []);
  assert.deepEqual(sanitizeRunLogs("nope"), []);
});

test("export/import round-trips runLogs; old backup without runLogs still imports", () => {
  const p = defaultProfile(new Date("2026-12-25T00:00:00"));
  const exported = buildExportJson(p, [], [], [SEED_RUN_LOG]);
  const res = parseImportJson(exported);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.runLogs.length, 1);
    assert.deepEqual(res.runLogs[0], SEED_RUN_LOG);
    assert.match(res.summaryTh, /ผลการวิ่ง 1 ครั้ง/);
  }
  // v0.3.0 backup shape: no runLogs field at all.
  const oldBackup = JSON.stringify({
    app: "PostureCoach", version: 1, profile: p,
    logs: [makeLog({ id: "log-1" })], bodyLogs: [{ date: "2026-12-21", waistCm: 84.2 }],
  });
  const old = parseImportJson(oldBackup);
  assert.equal(old.ok, true);
  if (old.ok) {
    assert.deepEqual(old.runLogs, []);
    assert.equal(old.logs.length, 1);
    assert.match(old.summaryTh, /ผลการวิ่ง 0 ครั้ง/);
  }
});

test("splitSpeedPercent gives fastest split 100% and slower splits shorter bars", () => {
  const fastest = 8 * 60 + 52; // 532s (8'52")
  const slowest = 13 * 60 + 32; // 812s (13'32")
  const mid = 10 * 60 + 35; // 635s (10'35")
  assert.equal(splitSpeedPercent(fastest, fastest), 100);
  assert.ok(splitSpeedPercent(mid, fastest) > splitSpeedPercent(slowest, fastest));
  assert.equal(splitSpeedPercent(slowest, fastest), 66);
  assert.equal(splitSpeedPercent(99999, fastest), 18); // minimum floor
  assert.equal(splitSpeedPercent(0, fastest), 18);
});

test("computeElapsedSec freezes cleanly while paused and resets at zero when paused", () => {
  assert.equal(computeElapsedSec({ now: 15000, startedAt: 10000, pausedAt: null, pausedMs: 0 }), 5);
  assert.equal(computeElapsedSec({ now: 25000, startedAt: 10000, pausedAt: 14000, pausedMs: 1000 }), 3);
  // Reset while paused: startedAt === pausedAt stays frozen at 0 even as now advances
  assert.equal(computeElapsedSec({ now: 50000, startedAt: 20000, pausedAt: 20000, pausedMs: 0 }), 0);
});

test("withThaiFonts maps fontWeight to NotoSansThai fontFamily and strips fontWeight", () => {
  const mapped = withThaiFonts({
    title: { fontSize: 20, fontWeight: "800" },
    body: { fontSize: 15 },
    box: { padding: 12 },
  }, true);
  assert.equal((mapped.title as Record<string, unknown>).fontFamily, "NotoSansThai_800ExtraBold");
  assert.equal((mapped.title as Record<string, unknown>).fontWeight, undefined);
  assert.equal((mapped.body as Record<string, unknown>).fontFamily, "NotoSansThai_400Regular");
  assert.equal((mapped.box as Record<string, unknown>).fontFamily, undefined);
});
