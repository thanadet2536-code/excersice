import { BLOCKS, EQUIP_LABEL, WEEK_PLAN, WALK, exerciseById } from "./data.ts";
import type { BlockId, Exercise, Range, TempoPhase } from "./data.ts";

export interface Profile {
  equipment: { dumbbell: boolean; band: boolean };
  pullChoice: "auto" | "band" | "row" | "both";
  level: "beginner" | "regular";
  programStartDate: string;
  walkTargetMin: number;
  lastProgressedWeek: number;
  disclaimerAcceptedAt?: string;
  settings: {
    tts: boolean; ttsRate: number; sfx: boolean; haptics: boolean;
    prepSec: number; quickDefault: boolean; keepAwakeOnWalk?: boolean;
  };
}
export interface SessionLog {
  id: string; date: string; kind: "workout" | "walk";
  startedAt: string; endedAt: string; durationSec: number;
  completed: boolean; doneExIds: string[]; skippedExIds: string[]; painExIds: string[];
  walkMinutes?: number; feeling?: "easy" | "ok" | "too_hard"; note?: string;
}
export interface BodyLog { date: string; waistCm?: number; weightKg?: number }
export type SessionStep =
  | { type: "prep"; exId: string; sec: number; blockTitle?: string }
  | { type: "hold"; exId: string; set: number; totalSets: number; side?: 0 | 1; sec: number }
  | { type: "reps"; exId: string; set: number; totalSets: number; side?: 0 | 1; reps: number; guided: boolean }
  | { type: "switch"; exId: string; sec: number }
  | { type: "rest"; exId: string; sec: number };

const THAI_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

export const todayKey = (d = new Date()): string => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};
export function defaultProfile(now = new Date()): Profile {
  return {
    equipment: { dumbbell: false, band: false }, pullChoice: "auto", level: "beginner",
    programStartDate: todayKey(now), walkTargetMin: WALK.startMin.beginner, lastProgressedWeek: 1,
    settings: {
      tts: true, ttsRate: 1, sfx: true, haptics: true,
      prepSec: 10, quickDefault: false, keepAwakeOnWalk: true,
    },
  };
}
export function programWeek(startDate: string, now = new Date()): number {
  const start = new Date(`${startDate}T00:00:00`);
  const current = new Date(`${todayKey(now)}T00:00:00`);
  const days = Math.floor((current.getTime() - start.getTime()) / 86400000);
  return Math.max(1, Math.floor(Math.max(0, days) / 7) + 1);
}
export function resolveRange(value: Range, profile: Profile, week: number): number {
  if (!Array.isArray(value)) return value;
  return profile.level === "regular" || week >= 3 ? value[1] : value[0];
}
export function resolveText(text: string, profile: Profile): string {
  return text.replaceAll("{weight}", profile.equipment.dumbbell ? "ดัมเบล" : "ขวดน้ำ 1.5 ลิตร");
}
export function equipmentLabels(ex: Exercise, profile: Profile): string[] {
  return ex.equipment.map((e) =>
    e === "dumbbell" && !profile.equipment.dumbbell ? "ขวดน้ำ 1.5 ลิตร" : EQUIP_LABEL[e],
  );
}
export function pullExerciseIds(profile: Profile): string[] {
  if (profile.pullChoice === "band") return ["band_pull_apart"];
  if (profile.pullChoice === "row") return ["one_arm_row"];
  if (profile.pullChoice === "both") return ["band_pull_apart", "one_arm_row"];
  if (profile.equipment.band && profile.equipment.dumbbell) return ["band_pull_apart", "one_arm_row"];
  if (profile.equipment.band) return ["band_pull_apart"];
  return ["one_arm_row"];
}
export function dayPlanGroups(date: Date, profile: Profile): { blockId: BlockId; title: string; exerciseIds: string[] }[] {
  const plan = WEEK_PLAN[date.getDay()];
  return plan.blocks.map((blockId) => {
    const block = BLOCKS[blockId];
    const exerciseIds: string[] = [];
    for (const item of block.items) {
      if (item === "pull") exerciseIds.push(...pullExerciseIds(profile));
      else exerciseIds.push(item);
    }
    return { blockId, title: block.title, exerciseIds };
  });
}
export function planExerciseIds(date: Date, profile: Profile): string[] {
  return dayPlanGroups(date, profile).flatMap((g) => g.exerciseIds);
}
function workSteps(ex: Exercise, set: number, totalSets: number, profile: Profile, week: number): SessionStep[] {
  const make = (side?: 0 | 1): SessionStep =>
    ex.mode === "hold"
      ? { type: "hold", exId: ex.id, set, totalSets, side, sec: resolveRange(ex.holdSec ?? 30, profile, week) }
      : {
          type: "reps", exId: ex.id, set, totalSets, side,
          reps: resolveRange(ex.reps ?? 10, profile, week) * (ex.sides === "alternate" ? 2 : 1),
          guided: ex.guided ?? false,
        };
  if (ex.sides === "each") return [make(0), { type: "switch", exId: ex.id, sec: 5 }, make(1)];
  return [make(undefined)];
}
export function buildSession(opts: {
  exerciseIds: string[]; profile: Profile; week: number; quick?: boolean;
}): { steps: SessionStep[]; estSec: number } {
  const steps: SessionStep[] = [];
  let lastBlock = "";
  opts.exerciseIds.forEach((id, exIndex) => {
    const ex = exerciseById(id);
    const blockTitle = BLOCKS[ex.category === "strength" ? (id === "romanian_deadlift" || id === "reverse_lunge" ? "lower" : "upper") : ex.category].title;
    steps.push({
      type: "prep", exId: id,
      sec: exIndex === 0 ? 15 : opts.profile.settings.prepSec,
      blockTitle: blockTitle !== lastBlock ? blockTitle : undefined,
    });
    lastBlock = blockTitle;
    const totalSets = opts.quick ? 1 : resolveRange(ex.sets, opts.profile, opts.week);
    for (let set = 1; set <= totalSets; set++) {
      steps.push(...workSteps(ex, set, totalSets, opts.profile, opts.week));
      if (set < totalSets) steps.push({ type: "rest", exId: id, sec: ex.restSec });
    }
  });
  const estSec = steps.reduce((sum, step) => {
    if (step.type === "reps") {
      const ex = exerciseById(step.exId);
      const perRep = ex.tempo?.reduce((a, p) => a + p.sec, 0) ?? 3;
      return sum + step.reps * perRep;
    }
    return sum + step.sec;
  }, 0);
  return { steps, estSec };
}
export function exerciseProgressInSession(steps: SessionStep[], currentIndex: number): { current: number; total: number } {
  if (steps.length === 0) return { current: 0, total: 0 };
  const prepIndices: number[] = [];
  steps.forEach((st, idx) => { if (st.type === "prep") prepIndices.push(idx); });
  if (prepIndices.length > 0) {
    const safeIdx = Math.max(0, Math.min(currentIndex, steps.length - 1));
    const current = Math.max(1, prepIndices.filter((idx) => idx <= safeIdx).length);
    return { current, total: prepIndices.length };
  }
  const safeIdx = Math.max(0, Math.min(currentIndex, steps.length - 1));
  let total = 0;
  let current = 0;
  let prevId = "";
  steps.forEach((st, idx) => {
    if (st.exId !== prevId) { total++; prevId = st.exId; }
    if (idx === safeIdx) current = total;
  });
  return { current, total };
}
export function nextStepPreview(
  steps: SessionStep[], currentIndex: number,
): { kind: "same_exercise" | "next_exercise"; exId: string; set?: number; totalSets?: number; side?: 0 | 1 } | null {
  const currentExId = steps[currentIndex]?.exId;
  for (let i = currentIndex + 1; i < steps.length; i++) {
    const st = steps[i];
    if (st.type === "hold" || st.type === "reps") {
      return {
        kind: st.exId === currentExId ? "same_exercise" : "next_exercise",
        exId: st.exId,
        set: st.set,
        totalSets: st.totalSets,
        side: st.side,
      };
    }
  }
  return null;
}
export function guidedPosition(elapsedMs: number, tempo: TempoPhase[], reps: number) {
  const perRepMs = tempo.reduce((a, p) => a + p.sec, 0) * 1000;
  if (perRepMs <= 0 || reps <= 0) return { rep: reps, phase: "", phaseLeftMs: 0, done: true };
  if (elapsedMs >= perRepMs * reps) return { rep: reps, phase: "", phaseLeftMs: 0, done: true };
  const rep = Math.floor(elapsedMs / perRepMs) + 1;
  let within = elapsedMs % perRepMs;
  for (const phase of tempo) {
    const phaseMs = phase.sec * 1000;
    if (within < phaseMs) return { rep, phase: phase.label, phaseLeftMs: phaseMs - within, done: false };
    within -= phaseMs;
  }
  return { rep, phase: tempo[tempo.length - 1]?.label ?? "", phaseLeftMs: 0, done: false };
}
export function formatTempoSummary(tempo?: TempoPhase[]): string | null {
  if (!tempo || tempo.length === 0) return null;
  return tempo.map((p) => `${p.label} ${p.sec} วิ`).join(" · ");
}
export function toSpeech(text: string): string {
  return text
    .replace(/\([^)]*\)/g, "")
    .replace(/(\d+)\s*[–-]\s*(\d+)/g, "$1 ถึง $2")
    .replace(/°/g, " องศา")
    .replace(/~/g, "ประมาณ ")
    .replace(/\+/g, " กับ ")
    .replace(/\//g, " หรือ ")
    .replace(/ซม\./g, "เซนติเมตร")
    .replace(/(\d+)\s*วิ(?![ก-ฮ])/g, "$1 วินาที")
    .replace(/\s+/g, " ")
    .trim();
}
export function nextWalkTarget(profile: Profile, logs: SessionLog[], week: number): Profile {
  if (week <= profile.lastProgressedWeek) return profile;
  const prevWeekWalks = logs.filter(
    (l) => l.kind === "walk" && programWeek(profile.programStartDate, new Date(`${l.date}T00:00:00`)) === week - 1,
  );
  const canProgress = prevWeekWalks.length >= 2 && !prevWeekWalks.some((l) => l.feeling === "too_hard");
  return {
    ...profile,
    walkTargetMin: canProgress ? Math.min(WALK.maxMin, profile.walkTargetMin + WALK.stepMin) : profile.walkTargetMin,
    lastProgressedWeek: week,
  };
}
export function streakDays(logs: SessionLog[], now = new Date()): number {
  const done = new Set(logs.filter((l) => l.completed).map((l) => l.date));
  let streak = 0;
  const cursor = new Date(now);
  if (!done.has(todayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  for (let i = 0; i < 370; i++) {
    if (cursor.getDay() === 0) { cursor.setDate(cursor.getDate() - 1); continue; }
    if (!done.has(todayKey(cursor))) break;
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
export function weekStripStatus(logs: SessionLog[], now = new Date()): {
  dayOfWeek: number; dateKey: string; date: Date; isToday: boolean;
  hasWorkout: boolean; hasWalk: boolean; completed: boolean;
}[] {
  const todayStr = todayKey(now);
  const offsetFromMonday = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offsetFromMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const key = todayKey(date);
    const dayLogs = logs.filter((l) => l.date === key && l.completed);
    const hasWorkout = dayLogs.some((l) => l.kind === "workout");
    const hasWalk = dayLogs.some((l) => l.kind === "walk");
    return {
      dayOfWeek: date.getDay(),
      dateKey: key,
      date,
      isToday: key === todayStr,
      hasWorkout,
      hasWalk,
      completed: hasWorkout || hasWalk,
    };
  });
}
export function formatThaiShortDate(dateKey: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey);
  if (!m) return dateKey;
  const monthIdx = parseInt(m[2], 10) - 1;
  const day = parseInt(m[3], 10);
  if (monthIdx < 0 || monthIdx > 11 || !day) return dateKey;
  return `${day} ${THAI_MONTHS_SHORT[monthIdx]}`;
}
export function shouldPromptMondayWaist(bodyLogs: BodyLog[], now = new Date()): boolean {
  return now.getDay() === 1 && !bodyLogs.some((b) => b.date === todayKey(now));
}
const round1 = (n: number) => Math.round(n * 10) / 10;
export function bodyLogDelta(bodyLogs: BodyLog[]): { latest?: BodyLog; waistDiff?: number; weightDiff?: number } {
  const latest = bodyLogs[0];
  if (!latest) return {};
  const waistEntries = bodyLogs.filter((b): b is BodyLog & { waistCm: number } => typeof b.waistCm === "number");
  const weightEntries = bodyLogs.filter((b): b is BodyLog & { weightKg: number } => typeof b.weightKg === "number");
  return {
    latest,
    waistDiff: waistEntries.length >= 2 ? round1(waistEntries[0].waistCm - waistEntries[1].waistCm) : undefined,
    weightDiff: weightEntries.length >= 2 ? round1(weightEntries[0].weightKg - weightEntries[1].weightKg) : undefined,
  };
}
export function buildExportJson(profile: Profile, logs: SessionLog[], bodyLogs: BodyLog[]): string {
  return JSON.stringify({
    app: "PostureCoach",
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    logs,
    bodyLogs,
  }, null, 2);
}
export const formatClock = (sec: number): string => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const formatDuration = (sec: number): string => `~${Math.max(1, Math.round(sec / 60))} นาที`;
