import { BLOCKS, EQUIP_LABEL, WEEK_PLAN, WALK, exerciseById } from "./data.ts";
import type { BlockId, Exercise, Range, TempoPhase } from "./data.ts";

export type CoachPersona = "warm_male" | "warm_female" | "concise";
export type ThemeMode = "system" | "light" | "dark";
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
    coachPersona?: CoachPersona; voiceId?: string | null;
    voiceCountdown?: boolean; playInSilentMode?: boolean;
    themeMode?: ThemeMode;
    trainingReminderEnabled?: boolean;
    trainingReminderTime?: string;
    postureReminderEnabled?: boolean;
    postureReminderTimes?: string[];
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
      coachPersona: "warm_male", voiceId: null,
      voiceCountdown: true, playInSilentMode: true,
      themeMode: "system",
      trainingReminderEnabled: false,
      trainingReminderTime: "18:00",
      postureReminderEnabled: false,
      postureReminderTimes: ["10:00", "13:00", "16:00"],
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
    .replace(/·/g, ", ")
    .replace(/(\d+)\s*%/g, "$1 เปอร์เซ็นต์")
    .replace(/\bZone\s*2\b/gi, "โซน 2")
    .replace(/\bAPT\b/g, "เอพีที")
    .replace(/(\d+)\s*[–-]\s*(\d+)/g, "$1 ถึง $2")
    .replace(/–/g, " ")
    .replace(/°/g, " องศา")
    .replace(/~/g, "ประมาณ ")
    .replace(/\+/g, " กับ ")
    .replace(/\//g, " หรือ ")
    .replace(/ซม\./g, "เซนติเมตร")
    .replace(/(\d+)\s*วิ(?![ก-ฮ])/g, "$1 วินาที")
    .replace(/\s+([,])/g, "$1")
    .replace(/,\s*,+/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

export function coachPersonaConfig(persona?: CoachPersona): {
  id: CoachPersona;
  label: string;
  suffix: string;
  naSuffix: string;
  pitch: number;
  description: string;
} {
  switch (persona) {
    case "warm_female":
      return {
        id: "warm_female",
        label: "โค้ชหญิง (ค่ะ)",
        suffix: "ค่ะ",
        naSuffix: "นะคะ",
        pitch: 1.04,
        description: "น้ำเสียงสดใส ชัดเจน เป็นธรรมชาติ",
      };
    case "concise":
      return {
        id: "concise",
        label: "กระชับ",
        suffix: "",
        naSuffix: "",
        pitch: 1.0,
        description: "พูดสั้น ชัด เน้นคิวสำคัญ ไม่เยิ่นเย้อ",
      };
    default:
      return {
        id: "warm_male",
        label: "โค้ชชาย (ครับ)",
        suffix: "ครับ",
        naSuffix: "นะครับ",
        pitch: 0.94,
        description: "น้ำเสียงอบอุ่น เป็นกันเอง คอยให้กำลังใจ",
      };
  }
}

export function pickBestThaiVoice<T extends { identifier: string; language: string; quality?: string }>(
  voices: T[],
  preferredId?: string | null,
): T | null {
  const thai = voices.filter((v) => /^th/i.test(v.language));
  if (thai.length === 0) return null;
  if (preferredId) {
    const match = thai.find((v) => v.identifier === preferredId);
    if (match) return match;
  }
  const enhanced = thai.find((v) => v.quality === "Enhanced");
  return enhanced ?? thai[0];
}

export function buildPrepSpeech(opts: {
  ex: Exercise;
  profile: Profile;
  blockTitle?: string;
  isFirst: boolean;
  totalSets: number;
  targetValue: number;
}): string {
  const cfg = coachPersonaConfig(opts.profile.settings.coachPersona);
  const setup = resolveText(opts.ex.setup_cue, opts.profile);
  const blockPart = opts.blockTitle ? `เข้าสู่หมวด${opts.blockTitle}, ` : "";
  if (cfg.id === "concise") {
    return `${blockPart}ท่าต่อไป ${opts.ex.nameTh}, ${setup}`;
  }
  const lead = opts.isFirst
    ? `พร้อม${cfg.naSuffix}, เริ่ม${opts.blockTitle ? `หมวด${opts.blockTitle} ` : ""}ท่าแรก ${opts.ex.nameTh}`
    : `${blockPart}ท่าต่อไป ${opts.ex.nameTh}`;
  const targetPart = opts.isFirst
    ? opts.ex.mode === "hold"
      ? `, ทำ ${opts.totalSets} เซต ${opts.ex.sides === "each" ? "ข้างละ " : "ค้าง "}${opts.targetValue} วินาที`
      : `, ทำ ${opts.totalSets} เซต เซตละ ${opts.targetValue} ครั้ง`
    : "";
  return `${lead}${targetPart}, ${setup}`;
}

export function buildWorkStartSpeech(opts: {
  ex: Exercise;
  profile: Profile;
  set: number;
  totalSets: number;
  sideLabel?: string;
  mode: "hold" | "reps";
  targetValue: number;
  guided: boolean;
}): string {
  const cfg = coachPersonaConfig(opts.profile.settings.coachPersona);
  const audioCue = resolveText(opts.ex.audio_cue, opts.profile);
  const sidePart = opts.sideLabel ? ` ${opts.sideLabel}` : "";
  if (cfg.id === "concise") {
    return `เซต ${opts.set} จาก ${opts.totalSets}${sidePart}, ${audioCue}`;
  }
  const modePhrase =
    opts.mode === "hold"
      ? `ค้างไว้ ${opts.targetValue} วินาที`
      : opts.guided
        ? `ทำตามจังหวะ ${opts.targetValue} ครั้ง`
        : `ทำ ${opts.targetValue} ครั้ง`;
  return `เริ่มเลย${cfg.suffix} เซตที่ ${opts.set} จาก ${opts.totalSets}${sidePart} ${modePhrase}, ${audioCue}`;
}

export function buildHoldMilestoneSpeech(opts: {
  ex: Exercise;
  profile: Profile;
  kind: "half" | "ten_sec";
}): string {
  const cfg = coachPersonaConfig(opts.profile.settings.coachPersona);
  if (opts.kind === "half") {
    return cfg.id === "concise"
      ? `ครึ่งทางแล้ว ${opts.ex.target_feel}`
      : `ครึ่งทางแล้ว ดีมาก${cfg.suffix} โฟกัสที่ ${opts.ex.target_feel}`;
  }
  return cfg.id === "concise"
    ? "อีก 10 วินาที"
    : `อีก 10 วินาที สู้ต่ออีกนิด${cfg.suffix}`;
}

export function buildSwitchSpeech(opts: { nextSideLabel?: string; profile: Profile }): string {
  const cfg = coachPersonaConfig(opts.profile.settings.coachPersona);
  const sidePart = opts.nextSideLabel ? ` เตรียม${opts.nextSideLabel}` : "";
  if (cfg.id === "concise") {
    return `สลับข้าง${sidePart}`;
  }
  return `สลับข้าง${cfg.suffix}${sidePart}`;
}

export function buildRestSpeech(opts: { sec: number; nextLabel?: string; profile: Profile }): string {
  const cfg = coachPersonaConfig(opts.profile.settings.coachPersona);
  const nextPart = opts.nextLabel ? `, ต่อไป ${opts.nextLabel}` : "";
  if (cfg.id === "concise") {
    return `พัก ${opts.sec} วินาที${nextPart}`;
  }
  return `พักหายใจ ${opts.sec} วินาที${cfg.suffix}${nextPart}`;
}

export function buildCountdownSpeech(sec: number): string | null {
  if (sec === 3) return "สาม";
  if (sec === 2) return "สอง";
  if (sec === 1) return "หนึ่ง";
  return null;
}

export function buildFinishWorkoutSpeech(profile: Profile): string {
  const cfg = coachPersonaConfig(profile.settings.coachPersona);
  if (cfg.id === "concise") return "จบการฝึกแล้ว เยี่ยมมาก";
  return `เยี่ยมมากเลย${cfg.suffix} จบการฝึกวันนี้เรียบร้อยแล้ว อย่าลืมจิบน้ำและกดบันทึกผลด้วย${cfg.naSuffix}`;
}

export function buildDetailFullNarration(ex: Exercise, profile: Profile, week: number): string {
  const cfg = coachPersonaConfig(profile.settings.coachPersona);
  const sets = resolveRange(ex.sets, profile, week);
  const sidePrefix = ex.sides === "each" ? "ข้างละ " : "";
  const target = ex.mode === "hold"
    ? `ทำ ${sets} เซต ${sidePrefix}ค้าง ${resolveRange(ex.holdSec ?? 30, profile, week)} วินาที`
    : `ทำ ${sets} เซต ${sidePrefix}เซตละ ${resolveRange(ex.reps ?? 10, profile, week)} ครั้ง`;
  const setup = resolveText(ex.setup_cue, profile);
  const stepsText = ex.steps
    .map((st, i) => `ขั้นที่ ${i + 1}, ${resolveText(st, profile)}`)
    .join(", ");
  const closing = cfg.id === "concise" ? "" : ` พร้อมแล้วกดลองท่านี้ได้เลย${cfg.suffix}`;
  return [
    `ท่า ${ex.nameTh}`,
    target,
    `ท่าเริ่มต้น, ${setup}`,
    `วิธีทำ, ${stepsText}`,
    `จุดที่ควรรู้สึก, ${ex.target_feel}`,
    `ข้อควรระวัง, ${ex.red_flag}${closing}`,
  ].join(", ");
}

export function buildWalkLockSpeech(index: number, total: number, text: string, profile: Profile): string {
  const cfg = coachPersonaConfig(profile.settings.coachPersona);
  if (cfg.id === "concise") return `ข้อที่ ${index + 1}, ${text}`;
  const intro = index === 0 ? `ก่อนออกเดิน มาจัดท่าล็อกความสูงกัน${cfg.naSuffix}, ` : "";
  return `${intro}ข้อที่ ${index + 1} จาก ${total}, ${text}`;
}

export function buildWalkMilestoneSpeech(
  kind: "start" | "half" | "five_min" | "one_min" | "done",
  opts: { targetMin: number; cue?: string; profile: Profile },
): string {
  const cfg = coachPersonaConfig(opts.profile.settings.coachPersona);
  const cuePart = opts.cue ? `, ${opts.cue}` : "";
  switch (kind) {
    case "start":
      return cfg.id === "concise"
        ? `เริ่มเดิน ${opts.targetMin} นาที${cuePart}`
        : `เริ่มเดินเร็วโซน 2 เป้าหมาย ${opts.targetMin} นาที${cfg.suffix}${cuePart}`;
    case "half":
      return cfg.id === "concise"
        ? "ครึ่งทางแล้ว"
        : `ครึ่งทางแล้ว เก่งมาก${cfg.suffix} รักษาจังหวะไว้${cfg.naSuffix}`;
    case "five_min":
      return cfg.id === "concise"
        ? "เหลืออีก 5 นาที"
        : `เหลืออีก 5 นาที สู้ต่ออีกนิด${cfg.suffix}`;
    case "one_min":
      return cfg.id === "concise"
        ? "อีก 1 นาที"
        : `อีก 1 นาทีสุดท้ายแล้ว${cfg.suffix}`;
    case "done":
      return cfg.id === "concise"
        ? "ครบเวลาแล้ว เดินช้าลง 2 ถึง 3 นาทีเพื่อคูลดาวน์"
        : `ครบเวลาแล้ว เก่งมากเลย${cfg.suffix} เดินช้าลง 2 ถึง 3 นาทีเพื่อคูลดาวน์${cfg.naSuffix}`;
  }
}

export function buildVoiceSampleSpeech(profile: Profile): string {
  const cfg = coachPersonaConfig(profile.settings.coachPersona);
  if (cfg.id === "concise") {
    return "ทดสอบเสียงโค้ช ยืดกระหม่อม เก็บคาง กดไหล่ สาม สอง หนึ่ง เริ่ม";
  }
  return `สวัสดี${cfg.suffix} พร้อมพาคุณฝึกท่าทางแล้ว${cfg.naSuffix} ยืดกระหม่อม เก็บคาง กดไหล่ แขม่วพุงเบา ๆ 20% สาม สอง หนึ่ง เริ่มเลย`;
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
export function clampWalkTargetMin(min: number): number {
  if (!Number.isFinite(min)) return WALK.startMin.beginner;
  const rounded = Math.round(min / 5) * 5;
  return Math.max(15, Math.min(90, rounded));
}
export function setLevelWithWalkSync(profile: Profile, nextLevel: "beginner" | "regular"): Profile {
  if (profile.level === nextLevel) return profile;
  let nextWalk = profile.walkTargetMin;
  if (nextLevel === "regular" && nextWalk < WALK.startMin.regular) {
    nextWalk = WALK.startMin.regular;
  } else if (nextLevel === "beginner" && nextWalk === WALK.startMin.regular) {
    nextWalk = WALK.startMin.beginner;
  }
  return { ...profile, level: nextLevel, walkTargetMin: nextWalk };
}
export function dayActivityStatus(logs: SessionLog[], date: Date): {
  dateKey: string;
  workoutDone: boolean;
  walkPlanned: boolean;
  walkDone: boolean;
  optional: boolean;
  allPlannedDone: boolean;
  partialDone: boolean;
} {
  const key = todayKey(date);
  const plan = WEEK_PLAN[date.getDay()];
  const dayLogs = logs.filter((l) => l.date === key && l.completed);
  const workoutDone = dayLogs.some((l) => l.kind === "workout");
  const walkDone = dayLogs.some((l) => l.kind === "walk");
  const walkPlanned = Boolean(plan.walk);
  const optional = Boolean(plan.optional);
  const allPlannedDone = optional
    ? (workoutDone || walkDone)
    : walkPlanned
      ? (workoutDone && walkDone)
      : workoutDone;
  const partialDone = (workoutDone || walkDone) && !allPlannedDone;
  return { dateKey: key, workoutDone, walkPlanned, walkDone, optional, allPlannedDone, partialDone };
}
export function formatRepsTarget(
  ex: Exercise,
  stepReps: number,
): { mainText: string; topLabel: string; subLabel: string } {
  if (ex.sides === "alternate") {
    const perSide = Math.max(1, Math.round(stepReps / 2));
    return {
      mainText: String(stepReps),
      topLabel: `รวมสองข้าง (ข้างละ ${perSide})`,
      subLabel: "ครั้ง",
    };
  }
  return {
    mainText: String(stepReps),
    topLabel: "เป้าหมายเซตนี้",
    subLabel: "ครั้ง",
  };
}
export function weekStripStatus(logs: SessionLog[], now = new Date()): {
  dayOfWeek: number; dateKey: string; date: Date; isToday: boolean;
  hasWorkout: boolean; hasWalk: boolean; completed: boolean;
  walkPlanned: boolean; allPlannedDone: boolean; partialDone: boolean;
}[] {
  const todayStr = todayKey(now);
  const offsetFromMonday = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offsetFromMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const st = dayActivityStatus(logs, date);
    return {
      dayOfWeek: date.getDay(),
      dateKey: st.dateKey,
      date,
      isToday: st.dateKey === todayStr,
      hasWorkout: st.workoutDone,
      hasWalk: st.walkDone,
      completed: st.workoutDone || st.walkDone,
      walkPlanned: st.walkPlanned,
      allPlannedDone: st.allPlannedDone,
      partialDone: st.partialDone,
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
export function validateBodyInput(
  waistRaw: string,
  weightRaw: string,
): { ok: true; waistCm?: number; weightKg?: number } | { ok: false; error: string } {
  const wStr = waistRaw.trim().replace(",", ".");
  const kgStr = weightRaw.trim().replace(",", ".");
  if (!wStr && !kgStr) {
    return { ok: false, error: "กรุณากรอกรอบเอวหรือน้ำหนักอย่างน้อย 1 ช่อง" };
  }
  let waistCm: number | undefined;
  let weightKg: number | undefined;
  if (wStr) {
    const n = Number(wStr);
    if (!Number.isFinite(n) || n < 35 || n > 220) {
      return { ok: false, error: "รอบเอวควรอยู่ระหว่าง 35–220 ซม. (กรุณาตรวจจุดทศนิยมอีกครั้ง)" };
    }
    waistCm = round1(n);
  }
  if (kgStr) {
    const n = Number(kgStr);
    if (!Number.isFinite(n) || n < 20 || n > 300) {
      return { ok: false, error: "น้ำหนักควรอยู่ระหว่าง 20–300 กก. (กรุณาตรวจจุดทศนิยมอีกครั้ง)" };
    }
    weightKg = round1(n);
  }
  return { ok: true, waistCm, weightKg };
}
export function parseTimeHHMM(value: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const hour = parseInt(m[1], 10);
  const minute = parseInt(m[2], 10);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}
export interface WalkNotificationItem {
  id: string;
  secondsFromNow: number;
  title: string;
  body: string;
}
export function buildWalkNotificationPlan(
  targetSec: number,
  elapsedSec: number,
  cues: readonly string[] = WALK.cues,
): WalkNotificationItem[] {
  if (!Number.isFinite(targetSec) || targetSec <= 0) return [];
  const safeElapsed = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  const items: WalkNotificationItem[] = [];
  const cueMarks: number[] = [];

  for (let at = 300; at < targetSec; at += 300) {
    cueMarks.push(at);
    const secondsFromNow = Math.round(at - safeElapsed);
    if (secondsFromNow >= 2) {
      const idx = Math.floor(at / 300) % Math.max(1, cues.length);
      const minsDone = Math.round(at / 60);
      items.push({
        id: `walk-cue-${at}`,
        secondsFromNow,
        title: `เดินเร็ว Zone 2 · ผ่านไป ${minsDone} นาที`,
        body: cues[idx] ?? "รักษาจังหวะเดินเร็วและท่าล็อกความสูง",
      });
    }
  }

  const halfAt = Math.round(targetSec / 2);
  const nearCue = cueMarks.some((m) => Math.abs(m - halfAt) <= 15);
  if (!nearCue && halfAt - safeElapsed >= 2) {
    items.push({
      id: "walk-half",
      secondsFromNow: Math.round(halfAt - safeElapsed),
      title: "เดินเร็ว Zone 2 · ครึ่งทางแล้ว",
      body: "เก่งมาก รักษาจังหวะซอยเท้าและท่าล็อกความสูงไว้",
    });
  }

  const oneMinAt = targetSec - 60;
  if (targetSec > 120 && oneMinAt - safeElapsed >= 2) {
    items.push({
      id: "walk-last-min",
      secondsFromNow: Math.round(oneMinAt - safeElapsed),
      title: "เดินเร็ว Zone 2 · เหลืออีก 1 นาที",
      body: "อีก 1 นาทีสุดท้ายแล้ว เตรียมเดินช้าลงคูลดาวน์",
    });
  }

  if (targetSec - safeElapsed >= 2) {
    items.push({
      id: "walk-done",
      secondsFromNow: Math.round(targetSec - safeElapsed),
      title: "เดินเร็ว Zone 2 ครบเป้าหมายแล้ว!",
      body: "เดินช้าลง 2–3 นาทีเพื่อคูลดาวน์ แล้วเปิดแอปบันทึกผล",
    });
  }

  return items.sort((a, b) => a.secondsFromNow - b.secondsFromNow);
}
export function parseImportJson(raw: string):
  | { ok: true; profile: Profile; logs: SessionLog[]; bodyLogs: BodyLog[]; summaryTh: string }
  | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "กรุณาวางข้อความ JSON สำรองก่อน" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: "รูปแบบ JSON ไม่ถูกต้อง กรุณาคัดลอกข้อความสำรองมาให้ครบ" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "ข้อมูลสำรองต้องเป็นออบเจกต์ JSON ของ PostureCoach" };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== undefined && obj.app !== "PostureCoach") {
    return { ok: false, error: "ไฟล์นี้ไม่ใช่ข้อมูลสำรองของแอป PostureCoach" };
  }
  if (!obj.profile && !Array.isArray(obj.logs) && !Array.isArray(obj.bodyLogs)) {
    return { ok: false, error: "ไม่พบข้อมูลโปรแกรมหรือประวัติการฝึกใน JSON นี้" };
  }

  const def = defaultProfile();
  const rawProf = (obj.profile && typeof obj.profile === "object" && !Array.isArray(obj.profile))
    ? (obj.profile as Record<string, unknown>)
    : {};
  const rawEquip = (rawProf.equipment && typeof rawProf.equipment === "object")
    ? (rawProf.equipment as Record<string, unknown>)
    : {};
  const rawSet = (rawProf.settings && typeof rawProf.settings === "object")
    ? (rawProf.settings as Record<string, unknown>)
    : {};

  const pullChoice =
    rawProf.pullChoice === "auto" || rawProf.pullChoice === "band" || rawProf.pullChoice === "row" || rawProf.pullChoice === "both"
      ? rawProf.pullChoice
      : def.pullChoice;
  const level = rawProf.level === "regular" || rawProf.level === "beginner" ? rawProf.level : def.level;
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  const programStartDate =
    typeof rawProf.programStartDate === "string" && dateRe.test(rawProf.programStartDate)
      ? rawProf.programStartDate
      : def.programStartDate;
  const themeMode =
    rawSet.themeMode === "system" || rawSet.themeMode === "light" || rawSet.themeMode === "dark"
      ? rawSet.themeMode
      : def.settings.themeMode;
  const coachPersona =
    rawSet.coachPersona === "warm_male" || rawSet.coachPersona === "warm_female" || rawSet.coachPersona === "concise"
      ? rawSet.coachPersona
      : def.settings.coachPersona;

  const profile: Profile = {
    equipment: {
      dumbbell: typeof rawEquip.dumbbell === "boolean" ? rawEquip.dumbbell : def.equipment.dumbbell,
      band: typeof rawEquip.band === "boolean" ? rawEquip.band : def.equipment.band,
    },
    pullChoice,
    level,
    programStartDate,
    walkTargetMin: typeof rawProf.walkTargetMin === "number" ? clampWalkTargetMin(rawProf.walkTargetMin) : def.walkTargetMin,
    lastProgressedWeek:
      typeof rawProf.lastProgressedWeek === "number" && Number.isFinite(rawProf.lastProgressedWeek)
        ? Math.max(1, Math.floor(rawProf.lastProgressedWeek))
        : def.lastProgressedWeek,
    disclaimerAcceptedAt:
      typeof rawProf.disclaimerAcceptedAt === "string" && rawProf.disclaimerAcceptedAt.length > 0
        ? rawProf.disclaimerAcceptedAt
        : new Date().toISOString(),
    settings: {
      ...def.settings,
      tts: typeof rawSet.tts === "boolean" ? rawSet.tts : def.settings.tts,
      ttsRate:
        typeof rawSet.ttsRate === "number" && Number.isFinite(rawSet.ttsRate) && rawSet.ttsRate >= 0.5 && rawSet.ttsRate <= 2
          ? rawSet.ttsRate
          : def.settings.ttsRate,
      sfx: typeof rawSet.sfx === "boolean" ? rawSet.sfx : def.settings.sfx,
      haptics: typeof rawSet.haptics === "boolean" ? rawSet.haptics : def.settings.haptics,
      prepSec:
        typeof rawSet.prepSec === "number" && Number.isFinite(rawSet.prepSec) && rawSet.prepSec >= 3 && rawSet.prepSec <= 60
          ? Math.round(rawSet.prepSec)
          : def.settings.prepSec,
      quickDefault: typeof rawSet.quickDefault === "boolean" ? rawSet.quickDefault : def.settings.quickDefault,
      keepAwakeOnWalk:
        typeof rawSet.keepAwakeOnWalk === "boolean" ? rawSet.keepAwakeOnWalk : def.settings.keepAwakeOnWalk,
      coachPersona,
      voiceId: typeof rawSet.voiceId === "string" ? rawSet.voiceId : null,
      voiceCountdown:
        typeof rawSet.voiceCountdown === "boolean" ? rawSet.voiceCountdown : def.settings.voiceCountdown,
      playInSilentMode:
        typeof rawSet.playInSilentMode === "boolean" ? rawSet.playInSilentMode : def.settings.playInSilentMode,
      themeMode,
      trainingReminderEnabled:
        typeof rawSet.trainingReminderEnabled === "boolean"
          ? rawSet.trainingReminderEnabled
          : def.settings.trainingReminderEnabled,
      trainingReminderTime:
        typeof rawSet.trainingReminderTime === "string" && parseTimeHHMM(rawSet.trainingReminderTime)
          ? rawSet.trainingReminderTime
          : def.settings.trainingReminderTime,
      postureReminderEnabled:
        typeof rawSet.postureReminderEnabled === "boolean"
          ? rawSet.postureReminderEnabled
          : def.settings.postureReminderEnabled,
      postureReminderTimes:
        Array.isArray(rawSet.postureReminderTimes) && rawSet.postureReminderTimes.every((t) => typeof t === "string" && parseTimeHHMM(t))
          ? (rawSet.postureReminderTimes as string[])
          : def.settings.postureReminderTimes,
    },
  };

  const seenLogIds = new Set<string>();
  const logs: SessionLog[] = [];
  if (Array.isArray(obj.logs)) {
    for (const item of obj.logs) {
      if (!item || typeof item !== "object") continue;
      const l = item as Record<string, unknown>;
      if (
        typeof l.id !== "string" || !l.id || seenLogIds.has(l.id) ||
        typeof l.date !== "string" || !dateRe.test(l.date) ||
        (l.kind !== "workout" && l.kind !== "walk")
      ) {
        continue;
      }
      seenLogIds.add(l.id);
      const feeling = l.feeling === "easy" || l.feeling === "ok" || l.feeling === "too_hard" ? l.feeling : undefined;
      logs.push({
        id: l.id,
        date: l.date,
        kind: l.kind,
        startedAt: typeof l.startedAt === "string" ? l.startedAt : `${l.date}T00:00:00.000Z`,
        endedAt: typeof l.endedAt === "string" ? l.endedAt : `${l.date}T00:00:00.000Z`,
        durationSec: typeof l.durationSec === "number" && Number.isFinite(l.durationSec) ? Math.max(0, Math.round(l.durationSec)) : 0,
        completed: Boolean(l.completed),
        doneExIds: Array.isArray(l.doneExIds) ? l.doneExIds.filter((x): x is string => typeof x === "string") : [],
        skippedExIds: Array.isArray(l.skippedExIds) ? l.skippedExIds.filter((x): x is string => typeof x === "string") : [],
        painExIds: Array.isArray(l.painExIds) ? l.painExIds.filter((x): x is string => typeof x === "string") : [],
        walkMinutes: typeof l.walkMinutes === "number" && Number.isFinite(l.walkMinutes) ? Math.max(0, Math.round(l.walkMinutes)) : undefined,
        feeling,
        note: typeof l.note === "string" && l.note.trim() ? l.note.trim() : undefined,
      });
    }
  }
  logs.sort((a, b) => (b.startedAt || b.date).localeCompare(a.startedAt || a.date));

  const bodyByDate = new Map<string, BodyLog>();
  if (Array.isArray(obj.bodyLogs)) {
    for (const item of obj.bodyLogs) {
      if (!item || typeof item !== "object") continue;
      const b = item as Record<string, unknown>;
      if (typeof b.date !== "string" || !dateRe.test(b.date)) continue;
      const waistCm = typeof b.waistCm === "number" && Number.isFinite(b.waistCm) && b.waistCm >= 35 && b.waistCm <= 220 ? round1(b.waistCm) : undefined;
      const weightKg = typeof b.weightKg === "number" && Number.isFinite(b.weightKg) && b.weightKg >= 20 && b.weightKg <= 300 ? round1(b.weightKg) : undefined;
      if (waistCm === undefined && weightKg === undefined) continue;
      if (!bodyByDate.has(b.date)) bodyByDate.set(b.date, { date: b.date, waistCm, weightKg });
    }
  }
  const bodyLogs = [...bodyByDate.values()].sort((a, b) => b.date.localeCompare(a.date));

  return {
    ok: true,
    profile,
    logs,
    bodyLogs,
    summaryTh: `พบประวัติการฝึก ${logs.length} ครั้ง และบันทึกร่างกาย ${bodyLogs.length} รายการ`,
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
