## PostureCoach — Complete Implementation Plan & Exercise Guide

วิธีใช้ไฟล์นี้: สามารถส่งไฟล์นี้ให้ Coding Agent อ่านเพียงไฟล์เดียว หรือแยกส่วนที่ 1 เป็น docs/PLAN.md และส่วนที่ 2 เป็น docs/GUIDE.md ตามโครงสร้างโปรเจกต์ได้เลย

## ส่วนที่ 1: Implementation Plan (docs/PLAN.md)

### 1. เป้าหมายและขอบเขต

เป้าหมาย: แอป iOS/Android ที่พาฝึก 12 ท่าหลัก (13 รายการในคลัง) (ยืดกล้ามเนื้อ แกนกลาง คอและไหล่ เวท) และเดินเร็ว Zone 2 ตามตารางรายสัปดาห์ ระหว่างฝึกแทบไม่ต้องจับมือถือ มีตัวจับเวลา เสียงพูดภาษาไทยบอกคิว และการ์ดคิว 5 บล็อกที่อ่านจบใน 5 วินาที

MVP ต้องมี:

ตารางฝึกตามวัน จ.–ส. และ Quick mode

คลังท่า (13 รายการ) และหน้ารายละเอียดท่าแบบ 5 บล็อก (setup_cue, steps, audio_cue, target_feel, red_flag)

Live Player รองรับ ค้างเวลา / นับครั้ง / นำจังหวะ / ทำข้างละชุด / สลับข้างทีละครั้ง พร้อมเสียงพูดไทย เสียงบี๊บ และการสั่น

Walk Player Zone 2 พร้อมเช็กลิสต์ "ล็อกความสูง" และเพิ่มเวลาเดินอัตโนมัติ

ประวัติการฝึก, streak, บันทึกรอบเอวและน้ำหนัก

แจ้งเตือนวันฝึก และเตือนเช็กท่าทางระหว่างวัน

ใช้งาน offline ได้ทั้งหมด ไม่มี backend ไม่ต้องล็อกอิน

ไม่อยู่ใน MVP: บัญชีผู้ใช้หรือ sync คลาวด์, วิดีโอสาธิตจริง (ใช้ placeholder ไปก่อน), ตรวจท่าด้วยกล้อง, เชื่อม Apple Health หรือ Health Connect, ระบบจ่ายเงิน

### 2. Tech Stack

| ส่วน | ใช้ | หมายเหตุ |

| --- | --- | --- |

| Framework | Expo SDK ล่าสุด + React Native + TypeScript (strict) | เปิดทดสอบบนมือถือจริงผ่าน Expo Go ได้ทันที |

| Navigation | expo-router (tabs + stack) | routing ตามโครงสร้างไฟล์ |

| State และ Storage | zustand + persist → @react-native-async-storage/async-storage | ข้อมูลน้อย เก็บในเครื่องอย่างเดียว |

| เสียงพูด | expo-speech (th-TH) | ใช้ getAvailableVoicesAsync ตรวจว่าเครื่องมีเสียงภาษาไทยไหม |

| เสียงบี๊บ | expo-audio + ไฟล์ .wav ใน assets/sounds | สร้างไฟล์เสียงเองด้วยสคริปต์ ไม่ใช้ไฟล์ที่ติดลิขสิทธิ์ |

| สั่น / กันจอดับ | expo-haptics / expo-keep-awake |  |

| แจ้งเตือน | expo-notifications (local เท่านั้น) | หมายเหตุ: บน Expo SDK รุ่นใหม่ การทดสอบ scheduled local notification บน Android ผ่าน Expo Go อาจมีข้อจำกัด หากเจอให้ใช้ Development Build หรือ EAS preview APK แทน |

| ฟอนต์ไทย | expo-font + @expo-google-fonts (Noto Sans Thai หรือ Prompt) |  |

| กราฟ | react-native-svg (วาดกราฟเส้นและแท่งเอง) | ไม่ต้องใช้ไลบรารีกราฟขนาดใหญ่ |

| เทสต์ | jest-expo + @testing-library/react-native |  |

| Build | EAS Build | APK สำหรับทดสอบ / TestFlight |

ติดตั้ง native module ด้วย npx expo install ทุกครั้ง เพื่อให้ได้เวอร์ชันที่ตรงกับ SDK

### 3. โครงสร้างโปรเจกต์

posture-coach/



### 4. Data Model — src/domain/types.ts

export type Range = number | [min: number, max: number];

export type Category = 'release' | 'core' | 'neck_shoulder' | 'strength';

export type BlockId = 'release' | 'core' | 'neck_shoulder' | 'upper' | 'lower';

export type Equipment = 'none' | 'mat' | 'wall' | 'doorway' | 'chair' | 'dumbbell' | 'band';

export type Sides = 'both' | 'each' | 'alternate';

export interface TempoPhase { label: string; sec: number }

export interface Exercise {

id: string; nameEn: string; nameTh: string;

category: Category;

equipment: Equipment[];

variantOf?: 'pull';

mode: 'hold' | 'reps';

sides: Sides;

sideLabels?: [string, string];

sets: Range;

reps?: Range;

holdSec?: Range;

restSec: number;

tempo?: TempoPhase[];

guided?: boolean;

setup_cue: string;

steps: string[];

audio_cue: string;

prep_end_cue?: string;

target_feel: string;

red_flag: string;

details?: string;

media?: { kind: 'image' | 'video'; src: string };

}

export interface DayPlan { title: string; blocks: BlockId[]; walk?: boolean; optional?: boolean }

export type SessionStep =

| { type: 'prep'; exId: string; sec: number; blockTitle?: string }

| { type: 'hold'; exId: string; set: number; totalSets: number; side?: 0 | 1; sec: number }

| { type: 'reps'; exId: string; set: number; totalSets: number; side?: 0 | 1; reps: number; guided: boolean }

| { type: 'switch'; exId: string; sec: number }

| { type: 'rest'; exId: string; sec: number };

export interface Profile {

equipment: { dumbbell: boolean; band: boolean };

pullChoice: 'auto' | 'band' | 'row' | 'both';

level: 'beginner' | 'regular';

programStartDate: string;        // YYYY-MM-DD

walkTargetMin: number;

lastProgressedWeek: number;

disclaimerAcceptedAt?: string;

settings: {

tts: boolean; ttsRate: number; sfx: boolean; haptics: boolean;

prepSec: number; quickDefault: boolean; keepAwakeOnWalk: boolean; playInSilentMode: boolean;

trainingReminder: string | null;   // 'HH:mm'

postureReminders: string[];

};

}

export interface SessionLog {

id: string; date: string; kind: 'workout' | 'walk';

startedAt: string; endedAt: string; durationSec: number;

completed: boolean;

doneExIds: string[]; skippedExIds: string[]; painExIds: string[];

walkMinutes?: number; feeling?: 'easy' | 'ok' | 'too_hard'; note?: string;

}

export interface BodyLog { date: string; waistCm?: number; weightKg?: number }



### 5. ข้อมูลท่าฝึก — src/data/exercises.ts

มี 13 รายการ (จาก 12 ท่าหลัก เพราะข้อ 10 ในคู่มือมีให้เลือก 2 แบบ)

ค่าที่คู่มือไม่ได้ระบุ ใส่ค่าที่เหมาะสมไว้ก่อน แก้ได้ที่ไฟล์นี้ไฟล์เดียว ได้แก่ เวลาพัก, จังหวะบางช่วง, target_feel ของบางท่า และ red_flag ของ Reverse Lunge

ข้อความที่มี {weight} ให้แทนด้วย "ดัมเบล" หรือ "ขวดน้ำ 1.5 ลิตร" ตามอุปกรณ์ที่ผู้ใช้มี และใน resolve.ts ต้องแปลงป้ายชิป equipment: ['dumbbell'] เป็น "ขวดน้ำ 1.5 ลิตร" ด้วยเมื่อ dumbbell: false

ไม่ต้องใส่อีโมจิในข้อมูล ให้ UI ใส่ไอคอนและสีเอง

import type { Exercise } from '@/domain/types';

export const EXERCISES: Exercise[] = [

{

id: 'doorway_chest_stretch', nameEn: 'Doorway Chest Stretch', nameTh: ,

category: 'release', equipment: ['doorway'],

mode: 'hold', sides: 'both', sets: 2, holdSec: 30, restSec: 10,

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'half_kneeling_hip_flexor', nameEn: 'Half-Kneeling Hip Flexor Stretch', nameTh: ,

category: 'release', equipment: ['mat'],

mode: 'hold', sides: 'each', sideLabels: [, ],

sets: 2, holdSec: 30, restSec: 10,

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'stomach_vacuum', nameEn: 'Stomach Vacuum', nameTh: ,

category: 'core', equipment: ['none'],

mode: 'hold', sides: 'both', sets: 3, holdSec: [15, 20], restSec: 20,

setup_cue: ,

steps: [, , ],

prep_end_cue: ,

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'dead_bug', nameEn: 'Dead Bug', nameTh: ,

category: 'core', equipment: ['mat'],

mode: 'reps', sides: 'alternate', sideLabels: [, ],

sets: 3, reps: 10, restSec: 30,

tempo: [{ label: , sec: 3 }, { label: , sec: 2 }],

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'glute_bridge', nameEn: 'Glute Bridge', nameTh: ,

category: 'core', equipment: ['mat'],

mode: 'reps', sides: 'both', sets: 3, reps: 15, restSec: 30,

tempo: [{ label: , sec: 1 }, { label: , sec: 2 }, { label: , sec: 2 }],

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'posterior_tilt_plank', nameEn: 'Posterior-Tilt Plank', nameTh: ,

category: 'core', equipment: ['mat'],

mode: 'hold', sides: 'both', sets: 3, holdSec: [30, 45], restSec: 30,

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'chin_tucks', nameEn: 'Chin Tucks', nameTh: ,

category: 'neck_shoulder', equipment: ['none'],

mode: 'reps', sides: 'both', sets: 2, reps: [12, 15], restSec: 20,

tempo: [{ label: , sec: 5 }, { label: , sec: 2 }], guided: true,

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'wall_angels', nameEn: 'Wall Angels', nameTh: ,

category: 'neck_shoulder', equipment: ['wall'],

mode: 'reps', sides: 'both', sets: 3, reps: 12, restSec: 30,

tempo: [{ label: , sec: 3 }, { label: , sec: 3 }],

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'lateral_raise', nameEn: 'Dumbbell Lateral Raise', nameTh: ,

category: 'strength', equipment: ['dumbbell'],

mode: 'reps', sides: 'both', sets: [3, 4], reps: [12, 15], restSec: 45,

tempo: [{ label: , sec: 2 }, { label: , sec: 1 }, { label: , sec: 3 }],

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'band_pull_apart', nameEn: 'Band Pull-Apart', nameTh: ,

category: 'strength', equipment: ['band'], variantOf: 'pull',

mode: 'reps', sides: 'both', sets: [3, 4], reps: 15, restSec: 45,

tempo: [{ label: , sec: 1 }, { label: , sec: 1 }, { label: , sec: 2 }],

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'one_arm_row', nameEn: 'One-Arm Dumbbell Row', nameTh: ,

category: 'strength', equipment: ['dumbbell', 'chair'], variantOf: 'pull',

mode: 'reps', sides: 'each', sideLabels: [, ],

sets: 3, reps: 12, restSec: 45,

tempo: [{ label: , sec: 1 }, { label: , sec: 1 }, { label: , sec: 2 }],

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'romanian_deadlift', nameEn: 'Romanian Deadlift (RDL)', nameTh: ,

category: 'strength', equipment: ['dumbbell'],

mode: 'reps', sides: 'both', sets: 3, reps: 12, restSec: 60,

tempo: [{ label: , sec: 3 }, { label: , sec: 2 }],

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

{

id: 'reverse_lunge', nameEn: 'Reverse Lunge', nameTh: ,

category: 'strength', equipment: ['none'],

mode: 'reps', sides: 'each', sideLabels: [, ],

sets: 3, reps: [10, 12], restSec: 45,

tempo: [{ label: , sec: 2 }, { label: , sec: 2 }],

setup_cue: ,

steps: [, , ],

audio_cue: ,

target_feel: ,

red_flag: ,

},

];



### 6. ตารางฝึกและ Progression — src/data/program.ts

import type { BlockId, DayPlan } from '@/domain/types';

export const BLOCKS: Record<BlockId, { title: string; items: string[] }> = {

release:       { title: ,          items: ['doorway_chest_stretch', 'half_kneeling_hip_flexor'] },

core:          { title: , items: ['stomach_vacuum', 'dead_bug', 'glute_bridge', 'posterior_tilt_plank'] },

neck_shoulder: { title: ,       items: ['chin_tucks', 'wall_angels'] },

upper:         { title: ,             items: ['lateral_raise', 'pull'] },

lower:         { title: ,                   items: ['romanian_deadlift', 'reverse_lunge'] },

};

const POSTURE: BlockId[] = ['release', 'core', 'neck_shoulder'];

export const WEEK_PLAN: Record<number, DayPlan> = {

1: { title: , blocks: [...POSTURE, 'upper'] },

2: { title: , blocks: POSTURE, walk: true },

3: { title: , blocks: [...POSTURE, 'lower'] },

4: { title: , blocks: POSTURE, walk: true },

5: { title: , blocks: [...POSTURE, 'upper'] },

6: { title: , blocks: POSTURE, walk: true },

0: { title: , blocks: ['release'], optional: true },

};

export const WALK = {

startMin: { beginner: 25, regular: 35 }, stepMin: 5, maxMin: 45, cueEveryMin: 5,

postureLock: [

,

,

,

,

],

cues: [

,

,

,

,

],

} as const;

กฎ progression:

programWeek นับจาก programStartDate เริ่มที่สัปดาห์ 1

ค่าที่เป็นช่วง [min, max] (sets/reps/holdSec) ใช้ค่า max ถ้า level = 'regular' หรือเข้าสัปดาห์ 3 ขึ้นไป กรณีอื่นใช้ค่า min

เวลาเดินเริ่ม 25 นาที (มือใหม่) หรือ 35 นาที (เดินเป็นประจำ) เมื่อขึ้นสัปดาห์ใหม่ให้เพิ่ม 5 นาที สูงสุด 45 นาที โดยเพิ่มเฉพาะเมื่อสัปดาห์ก่อนเดิน ≥ 2 ครั้ง และไม่มีครั้งไหนได้คะแนน "เหนื่อยเกิน" ใช้ lastProgressedWeek กันการเพิ่มซ้ำ

Quick mode ให้ทุกท่าเหลือ 1 เซต หมวด 1–3 จะใช้เวลาราว 10 นาที

หมายเหตุเรื่องเวลา: หน้า "วันนี้" ต้องคำนวณเวลาจากข้อมูลจริง (estSec) ห้าม hardcode

### 7. Session Builder และ Live Player

Session builder: buildSession({ date, profile, week, quick?, onlyExerciseId? }) → { steps: SessionStep[]; estSec }

เลือกท่าในช่อง pull: ถ้า pullChoice เป็น auto ใช้กฎนี้

มีทั้งยางยืดและดัมเบล: ทำทั้ง 2 ท่า

มียางยืดอย่างเดียว: band_pull_apart

กรณีอื่น: one_arm_row

{weight} และชิปอุปกรณ์ (resolve.ts):

แทน {weight} ด้วย "ดัมเบล" ถ้ามีดัมเบล ถ้าไม่มีใช้ "ขวดน้ำ 1.5 ลิตร"

ป้ายชิปอุปกรณ์ (equipment): ถ้ามี 'dumbbell' แต่ profile.equipment.dumbbell === false ให้แสดงป้ายว่า "ขวดน้ำ 1.5 ลิตร" แทน "ดัมเบล"

ไม่ตัดท่าไหนออกเพราะไม่มีอุปกรณ์ ยกเว้นช่อง pull

ลำดับในแต่ละท่า:

เริ่มด้วย prep ท่าแรก 15 วิ ท่าอื่นใช้ settings.prepSec (ค่าเริ่มต้น 10 วิ) และใส่ blockTitle เมื่อขึ้นหมวดใหม่

แต่ละเซตเป็นช่วงฝึก (work) คั่นด้วย rest ระหว่างเซต

หลังเซตสุดท้ายไม่มี rest เพราะ prep ของท่าถัดไปเป็นช่วงเปลี่ยนท่าอยู่แล้ว

sides: 'each': ในแต่ละเซต ฝึกข้าง 0 → switch 5 วิ → ฝึกข้าง 1

sides: 'alternate': ใช้ step ฝึกเดียว ตั้ง reps = reps × 2 และแสดง sideLabels สลับไปตามแต่ละครั้ง

ประเภท step: mode hold สร้าง step hold ส่วน mode reps สร้าง step reps โดย guided = exercise.guided ?? false

estSec: ผลรวมเวลาของ step ที่จับเวลา + จำนวนครั้ง × ผลรวมเวลาใน tempo ถ้าท่าไม่มี tempo คิด 3 วิต่อครั้ง

Player reducer: เป็น pure function และรับ now เข้ามาทุกครั้ง

export interface PlayerState {

steps: SessionStep[]; index: number;

status: 'idle' | 'running' | 'paused' | 'finished';

stepStartedAt: number | null;

pausedAt: number | null;

pausedMs: number;

extraMs: number;

doneExIds: string[]; skippedExIds: string[]; painExIds: string[];

}

export type PlayerEvent =

| { t: 'START' | 'PAUSE' | 'RESUME' | 'TICK' | 'DONE' | 'NEXT' | 'PREV' | 'SKIP_EXERCISE' | 'PAIN' | 'FINISH'; now: number }

| { t: 'EXTEND'; sec: number };

// elapsed   = (pausedAt ?? now) - stepStartedAt - pausedMs

// remaining = sec * 1000 + extraMs - elapsed

นาฬิกา: ใช้ setInterval ทุก 250ms ส่ง TICK(Date.now()) เวลาทุกค่าคำนวณจาก timestamp ห้ามนับ tick สะสม

TICK: เลื่อนไป step ถัดไปเองเมื่อ prep/hold/switch/rest หมดเวลา หรือเมื่อ reps แบบ guided ครบจำนวน

reps แบบ manual: แสดงนาฬิกานับขึ้น และบอกจังหวะเป็นข้อความ รอผู้ใช้กด "เสร็จเซต" (DONE) มีสวิตช์ "นำจังหวะ" ให้เปลี่ยนเป็น guided

guidedPosition(elapsedMs, tempo, reps): คืนค่า { rep, phase, phaseLeftMs, done } เป็น pure function และต้องมีเทสต์

PREV และ EXTEND: PREV ถ้า step ปัจจุบันเกิน 3 วิให้เริ่ม step นี้ใหม่ ถ้าไม่เกินให้ถอยไป step ก่อนหน้า · EXTEND (+15 วิ) ใช้ได้เฉพาะ prep/rest

PAIN: สั่ง pause แล้วเปิด modal แสดง red_flag ของท่านั้น ให้เลือก "ทำต่อ / ข้ามท่านี้ / จบการฝึก" และบันทึกลง painExIds

แอปถูกพับไปทำงานเบื้องหลัง: ส่ง PAUSE อัตโนมัติ และเปิด keep-awake ตลอด session

side effect: TTS/บี๊บ/สั่น อยู่ใน hook usePlayerCues แยกจาก reducer และใช้ key ${index}:${cue} กันการเล่นซ้ำ

ตารางคิวเสียง

| เหตุการณ์ | เสียงพูด (TTS) | เอฟเฟกต์ |

| --- | --- | --- |

| เริ่ม prep | "ท่าต่อไป {nameTh}" + setup_cue | — |

| 5 วิสุดท้ายของ prep (เฉพาะท่าที่มี prep_end_cue) | prep_end_cue (เช่น Stomach Vacuum) | — |

| 3 วิสุดท้ายของ prep / rest / hold | — | บี๊บสั้น ×3 |

| เริ่มช่วงฝึก | "เซต {n} จาก {N}" + sideLabel (ถ้ามี) + audio_cue | บี๊บยาว + สั่น |

| ครึ่งทางของ hold (เฉพาะ ≥ 20 วิ) | "ครึ่งทางแล้ว" + target_feel | — |

| reps แบบ guided | 2 ครั้งแรกพูดชื่อจังหวะ หลังจากนั้นใช้บี๊บบอกเปลี่ยนจังหวะ + พูดเลขครั้ง | tick สั้น |

| switch | "สลับข้าง" + sideLabel ถัดไป | สั่น |

| rest | "พัก {sec} วินาที" | — |

| จบ session | "เยี่ยมมาก จบการฝึกวันนี้" | สั่นแบบ success |

กฎ TTS และ Audio Session

แปลงข้อความด้วย toSpeech() ก่อนพูด (ต้องมี unit test): ° → "องศา", – ระหว่างตัวเลข → "ถึง", ~ → "ประมาณ", + → "กับ", / → "หรือ",  → "เซนติเมตร", ตัวเลขตามด้วย "วิ" → "วินาที", ตัดวงเล็บออก

ห้ามพูดทับกัน: ใช้คิว และให้คำสั่ง "เริ่ม / สลับข้าง / พัก" มี priority สูง คือเรียก Speech.stop() แล้วพูดทันที

เครื่องไม่มีเสียงภาษาไทย: แสดงแบนเนอร์บอกวิธีติดตั้ง และให้ฝึกต่อได้ด้วยข้อความบนจอและเสียงบี๊บ

Audio Session (expo-audio + expo-speech): ตั้งค่า audio mode ให้ mix/duck กับเพลงพื้นหลังของผู้ใช้ ไม่ทำให้เพลงหยุด และเล่นได้แม้ iOS เปิดโหมดเงียบ (เปิด/ปิดได้ในหน้าตั้งค่า) ต้องทดสอบจริงว่าเสียงบี๊บไม่ตัดเสียงพูด TTS และเพลงพื้นหลังไม่หยุด

### 8. Walk Player (Zone 2)

ล็อกท่า (~25 วิ): อ่าน WALK.postureLock ทีละข้อ และติ๊กถูกบนจอทีละข้อ ผู้ใช้กดข้ามได้

เดิน: เวลาเป้าหมายคือ walkTargetMin แสดงเวลาที่เหลือ เวลาที่เดินไปแล้ว และ cue ปัจจุบัน เปลี่ยน cue ทุก 5 นาที แจ้ง "ครึ่งทางแล้ว" และ "อีก 1 นาที"

จบ: พูด "ครบเวลาแล้ว เดินช้าลง 2–3 นาทีเพื่อคูลดาวน์" แล้วให้ผู้ใช้เลือก ง่าย / พอดี / เหนื่อยเกิน และบันทึกผล

กฎตอนล็อกจอ:

คำนวณเวลาจาก startedAt และเวลาที่ pause เท่านั้น กลับเข้าแอปเมื่อไหร่เวลาต้องถูกต้อง และไม่ auto-pause แบบ Live Player

ตอนเริ่มหรือ resume ให้ตั้ง local notification ล่วงหน้าทุกจุด (ทุก 5 นาที ครึ่งทาง และตอนจบ) ใช้ข้อความ cue เป็นเนื้อหา ตอน pause หรือจบให้ยกเลิกทั้งหมด (id ขึ้นต้นด้วย walk-)

TTS ทำงานเฉพาะตอนแอปเปิดอยู่บนจอ ไม่บังคับจอค้าง แต่เปิดได้ในหน้าตั้งค่า

### 9. หน้าจอ

| หน้าจอ | แสดงอะไร | การกระทำหลัก |

| --- | --- | --- |

| Onboarding | Disclaimer → อุปกรณ์ (ดัมเบล/ยางยืด) → ระดับ (มือใหม่/เดินเป็นประจำ) → เวลาเตือน | ยอมรับเงื่อนไข, ขออนุญาตแจ้งเตือน |

| วันนี้ | ชื่อแผนวันนี้, การ์ด "ท่าทาง (+เวท)" และ "เดิน Zone 2" พร้อมเวลาโดยประมาณ, แถบวัน จ.–อา., streak, การ์ดวัดรอบเอวทุกวันจันทร์ | เริ่มฝึก, สวิตช์ Quick mode |

| คลังท่า | 13 รายการแยก 4 หมวด + การ์ดเดิน, ชิปสรุป เช่น "3×15", "ข้างละ 30 วิ", "ต้องใช้: ประตู" | เปิดหน้ารายละเอียด |

| รายละเอียดท่า | สื่อ (placeholder) → การ์ด 5 บล็อก → "อ่านวิธีละเอียด" (details) | ฟังเสียงคิว, ลองท่านี้ |

| Live Player | แถบความคืบหน้า, ชื่อท่า, "เซต 2/3 · ข้างซ้าย", ตัวเลขขนาดใหญ่, การ์ดคิวตามช่วง, แถบ red_flag ตลอดเวลา | หยุด/เล่น, ย้อน, ถัดไป, ข้ามท่า, +15 วิ, เสร็จเซต, นำจังหวะ, เจ็บ |

| Walk Player | เช็กลิสต์ล็อกท่า → เวลาที่เหลือ/เวลาที่เดินไป, cue ปัจจุบัน | หยุด/เล่น, จบก่อนเวลา |

| สรุป | เวลาที่ใช้, ท่าที่ทำ/ข้าม/เจ็บ, คะแนนความรู้สึก 3 ระดับ, โน้ต | บันทึก |

| ความคืบหน้า | streak, ตารางรายสัปดาห์, กราฟนาทีเดิน 8 สัปดาห์, กราฟรอบเอวและน้ำหนัก | เพิ่มค่ารอบเอว/น้ำหนัก |

| ตั้งค่า | อุปกรณ์, ท่าดึง, เสียงพูดและความเร็ว, บี๊บ, สั่น, เวลาเตรียมท่า, แจ้งเตือน, จอค้างตอนเดิน, เล่นเสียงในโหมดเงียบ | ส่งออก JSON, รีเซ็ตโปรแกรม, (dev) จำลองวันที่ |

ขนาดใน Player: ตัวเลขเวลา ≥ 80pt ปุ่มหลักสูง ≥ 56dp

สีและไอคอนของการ์ดคิว: target_feel สีเขียว, red_flag สีแดง, audio_cue สีน้ำเงินพร้อมไอคอนลำโพง (ใช้ @expo/vector-icons)

ข้อความ: ข้อความ UI ทั้งหมดเป็นภาษาไทยและเก็บใน src/i18n/th.ts เนื้อหาท่าฝึกดึงจาก src/data เท่านั้น ห้าม hardcode ใน component

ธีม: รองรับ dark mode ตามการตั้งค่าของเครื่อง

### 10. Storage · Notifications · Safety

Storage: zustand persist (มี version + migrate) — profileStore และ logStore

Streak: นับวันฝึกต่อเนื่องที่ทำครบทุกการ์ดของวันนั้น ทำได้ ≥ 80% ของท่าถือว่าครบ วันอาทิตย์ไม่ทำให้ streak ขาด

เตือนเรื่องอาการเจ็บ: ถ้าท่าไหนถูกกด "เจ็บ" ≥ 2 ครั้ง ให้แสดงคำเตือนสีแดงในหน้ารายละเอียดท่า แนะนำให้ปรึกษาผู้เชี่ยวชาญ

แจ้งเตือน:

วันฝึก จ.–ส. ตามเวลาที่ตั้ง ข้อความ "วันนี้: {title} ~{นาที} นาที"

เช็กท่าทางระหว่างวัน (ค่าเริ่มต้น 10:00 / 13:00 / 16:00) ข้อความ "เช็กท่า: ยืดกระหม่อม · เก็บคาง · กดไหล่ · แขม่วพุง 20%"

Disclaimer (ต้องกดยอมรับก่อนใช้งาน): "แอปนี้ให้ข้อมูลการออกกำลังกายทั่วไป ไม่ใช่การวินิจฉัยหรือรักษาทางการแพทย์ หยุดทันทีถ้ารู้สึกเจ็บแปลบ ชา ปวดร้าวลงขา หรือเวียนศีรษะ ผู้มีโรคประจำตัว เช่น หมอนรองกระดูก ความดันสูง โรคหัวใจ ผู้ตั้งครรภ์ หรือผู้ที่เพิ่งผ่าตัด ควรปรึกษาแพทย์หรือนักกายภาพบำบัดก่อน"

### 11. แผนงานทีละ Phase

Phase 0 — Setup

สร้างโปรเจกต์ด้วย npx create-expo-app@latest posture-coach (TypeScript + expo-router) เปิด strict mode และตั้ง alias @/ → src/

ติดตั้ง dependency ตามข้อ 2 แล้วตั้งค่า ESLint, Prettier และ jest-expo

ทำ tabs 4 หน้า, theme tokens, โหลดฟอนต์ไทย

เขียน scripts/gen-beeps.js สร้างไฟล์ .wav 3 ไฟล์

DoD: เปิดบนมือถือผ่าน Expo Go ได้ และ npx tsc --noEmit, lint, test ผ่านทั้งหมด

Phase 1 — Data และ Domain (ยังไม่มี UI)

สร้าง types, exercises (13 รายการ), program ตามข้อ 4–6 และใส่ details ของแต่ละท่าโดยคัดลอกจากส่วนที่ 2 (GUIDE.md) ตรงตัว

เขียน resolve.ts (รวมการแปลงป้ายชิป dumbbell → "ขวดน้ำ 1.5 ลิตร" เมื่อไม่มีดัมเบล), sessionBuilder.ts, playerReducer.ts, guided.ts, walkProgression.ts, speechText.ts, profileStore, logStore

Unit test ขั้นต่ำ:

แต่ละวันในสัปดาห์ได้ลำดับท่าถูกต้อง

ช่อง pull ถูกต้องครบ 4 กรณีอุปกรณ์, {weight} และป้ายชิปอุปกรณ์แสดงถูก

Quick mode, step switch ของท่า each, reps × 2 ของท่า alternate, ไม่มี rest ท้ายท่า

pause/resume แล้วเวลาไม่เพี้ยน, TICK/DONE/PREV/SKIP_EXERCISE ทำงานถูกต้อง

guidedPosition และ toSpeech

เวลาเดินเพิ่มเป็น 25 → 30 → … → 45 และไม่เพิ่มเมื่อมีคะแนน "เหนื่อยเกิน"

DoD: เทสต์ผ่านทั้งหมด และ src/domain ไม่ import react-native

Phase 2 — คลังท่าและหน้ารายละเอียด

ทำคลังท่าแยกหมวดพร้อมชิปสรุป และหน้ารายละเอียดแบบ 5 บล็อก มีปุ่มฟังเสียงคิวและปุ่ม "อ่านวิธีละเอียด"

DoD: แสดงครบ 13 รายการ ทุกข้อความมาจาก data และ {weight} + ป้ายชิปอุปกรณ์เปลี่ยนตามอุปกรณ์จริง

Phase 3 — Live Player

เชื่อม reducer, timer, ระบบคิว (TTS/บี๊บ/สั่น + prep_end_cue), keep-awake, auto-pause

ทำหน้าพักที่แสดง "ถัดไป", modal "เจ็บ", หน้าสรุป และบันทึก log

เพิ่มปุ่ม "ลองท่านี้" ในหน้ารายละเอียด และหน้า dev (เฉพาะ __DEV__) สำหรับจำลองวันที่และล้างข้อมูล

DoD: ผ่าน QA ข้อ 1–8 และข้อ 13 บนเครื่องจริง

Phase 4 — Walk Player

ทำ flow ล็อกท่า → เดิน → ให้คะแนน, ตั้งและยกเลิก notification ล่วงหน้า, อัปเดต walkTargetMin

DoD: ผ่าน QA ข้อ 9–10 (หาก Expo Go มีข้อจำกัดเรื่อง notification ให้ทดสอบผ่าน Development Build / preview APK)

Phase 5 — หน้าวันนี้และความคืบหน้า

หน้า "วันนี้" แสดงการ์ดแผนตามวันพร้อมเวลาโดยประมาณ, Quick mode, แถบสัปดาห์, สถานะทำแล้ว และการ์ดวัดรอบเอว

หน้า "ความคืบหน้า" แสดง streak, ตารางสัปดาห์, กราฟ และฟอร์มบันทึกรอบเอว/น้ำหนัก

DoD: ผ่าน QA ข้อ 11–12

Phase 6 — Onboarding, ตั้งค่า, แจ้งเตือน

ทำ onboarding 4 ขั้น, หน้าตั้งค่าตามข้อ 9, ส่งออกข้อมูลเป็น JSON ผ่าน Share, แจ้งเตือนวันฝึกและเช็กท่าทาง

DoD: onboarding ขึ้นครั้งเดียว เปลี่ยนอุปกรณ์แล้ว session ถัดไปเปลี่ยนตาม และแจ้งเตือนเด้งตรงเวลา

Phase 7 — เก็บงานและปล่อยแอป

ทำไอคอนและ splash, accessibility label, หน้าว่าง (empty state), error boundary

Build ด้วย EAS: Android (preview → apk), iOS (TestFlight)

DoD: ติดตั้งบนเครื่องจริงได้ และใช้งานครบ 1 สัปดาห์ (ใช้การจำลองวันที่) โดยไม่ crash

### 12. QA บนเครื่องจริง

วันจันทร์ + มียางยืดอย่างเดียว: ต้องมี Band Pull-Apart และ Lateral Raise แสดงคำว่า "ขวดน้ำ 1.5 ลิตร" ทั้งในข้อความและป้ายชิปอุปกรณ์

Hip Flexor: ข้างขวา 30 วิ → สลับข้าง → ข้างซ้าย 30 วิ → พัก → เซต 2

Glute Bridge แบบ manual: ไม่ไปต่อเองจนกว่าจะกด "เสร็จเซต"

Chin Tucks แบบ guided: นับครบ 12 ครั้งด้วยจังหวะ 5/2 วิ แล้วไปท่าถัดไปเอง

Pause ระหว่าง Plank 10 วิ: เวลาที่เหลือไม่ลดลงระหว่าง pause

สลับไปแอปอื่นระหว่าง hold: กลับมาแล้วต้องอยู่ในสถานะ paused

กด "เจ็บ": แอปหยุด แสดง red_flag ข้ามท่าได้ และบันทึกไว้

เครื่องไม่มีเสียงภาษาไทย: มีแบนเนอร์แจ้ง และยังฝึกต่อได้ด้วยข้อความและเสียงบี๊บ

Walk แล้วล็อกจอ 10 นาที: ได้แจ้งเตือนนาทีที่ 5 และ 10 และเมื่อปลดล็อกเวลาต้องถูกต้อง

Walk สัปดาห์ 1 = 25 นาที → สัปดาห์ 2 = 30 นาที (เมื่อเดิน ≥ 2 ครั้งและไม่มีคะแนน "เหนื่อยเกิน")

ปิดแล้วเปิดแอปใหม่: ประวัติ, streak และกราฟยังอยู่ครบ

เปิด Quick mode: ทุกท่าเหลือ 1 เซต และเวลาโดยประมาณลดลง

เปิดเพลงพื้นหลัง (Spotify/YouTube Music) ระหว่างฝึก Live Player: เสียง TTS และเสียงบี๊บต้องเล่นได้ครบโดยไม่ตัดกันเอง และเพลงพื้นหลังไม่ถูกหยุด (mix/duck ได้ปกติ)

### 13. Backlog หลัง MVP

วิดีโอสาธิตแบบลูปสั้นของแต่ละท่า (ถ่ายเอง ไม่ดึงจากเว็บ)

เสียงคิวตอนล็อกจอ (ต้องใช้ development build และ background audio)

เชื่อม Apple Health / Health Connect เพื่อดูชีพจร Zone 2 จริง

บันทึกน้ำหนักดัมเบล และแนะนำให้เพิ่มน้ำหนักเมื่อทำครบ max reps ทุกเซต

ถ่ายรูปท่ายืนด้านข้างไว้เทียบก่อน/หลัง (เก็บในเครื่องเท่านั้น)

เมโทรนอมช่วยคุมจังหวะก้าวเดิน, ตรวจท่าด้วยกล้อง (pose detection)

## ส่วนที่ 2: คู่มือวิธีฝึกฉบับเต็ม (docs/GUIDE.md)

เอกสารส่วนนี้ใช้เป็นแหล่งข้อมูลอ้างอิงหลักสำหรับฟิลด์ details ของแต่ละท่าใน src/data/exercises.ts

### 1. หมวดคลายกล้ามเนื้อที่ตึง (ทำก่อนฝึกทุกครั้ง 3 นาที)

#### 1. Doorway Chest Stretch (ยืดหน้าอกแก้ไหล่ห่อ)

ท่าเริ่มต้น: ยืนที่ขอบประตู ยกแขนทั้งสองข้างงอศอกเป็นมุม 90 องศา (หรือทำทีละข้าง) วางฝ่ามือและแขนท่อนล่างแนบกับวงกบประตู โดยให้ศอกอยู่ระดับเดียวกับหัวไหล่

วิธีฝึก: ก้าวเท้าข้างหนึ่งไปข้างหน้าเบา ๆ แล้วค่อย ๆ โน้มน้ำหนักตัวไปข้างหน้าจนรู้สึกตึงบริเวณหน้าอกและหน้าหัวไหล่ ค้างไว้ 30 วินาที (ทำ 2 เซต)

การหายใจและจุดโฟกัส: หายใจเข้า-ออกลึกช้า ๆ ต้องรู้สึกยืดตึงสบาย ๆ ที่หน้าอก ไม่ใช่รู้สึกเจ็บแปลบที่ข้อไหล่

ข้อควรระวัง: ห้ามแอ่นหลังล่างตามตอนโน้มตัว และอย่ายกไหล่ห่อขึ้นชิดหู

#### 2. Half-Kneeling Hip Flexor Stretch (ยืดหน้าขาแก้เชิงกรานคว่ำ APT)

ท่าเริ่มต้น: คุกเข่าขวาลงบนพื้น (หาเบาะหรือผ้าขนหนูรองเข่า) ตั้งขาซ้ายไปด้านหน้าให้เข่าทั้งสองข้างทำมุม 90 องศา ลำตัวตั้งตรง

วิธีฝึก:

ขมิบก้นขวาให้แน่น พร้อมม้วนก้นกบเก็บเข้าด้านใน (เหมือนดึงซิปกางเกงขึ้นหาสะดือ) แค่นี้จะเริ่มรู้สึกตึงหน้าขาขวาแล้ว

ค่อย ๆ เลื่อนสะโพกไปข้างหน้าเพียงเล็กน้อย (2–5 ซม.) โดยยังเกร็งก้นขวาไว้ตลอด ค้างไว้ข้างละ 30 วินาที (ทำ 2 เซต)

จุดโฟกัส: ตึงช่วงขาหนีบและต้นขาด้านหน้าของข้างที่คุกเข่า

ข้อควรระวัง: ถ้าไม่ขมิบก้นม้วนเชิงกรานก่อนแล้วดันตัวไปข้างหน้าเลย หลังส่วนล่างจะแอ่นแทน ซึ่งจะไม่โดนกล้ามเนื้อที่ต้องการยืด

### 2. หมวดปรับเชิงกรานและกระชับพุงชั้นใน (แก้ APT + พุงป่อง 5 นาที)

#### 3. Stomach Vacuum (กระชับหน้าท้องชั้นในดึงพุงเข้า)

ท่าเริ่มต้น: ยืนหลังตรง (หรือนั่งหลังตรง / คุกเข่าตั้งสี่ขาสำหรับมือใหม่จะจับความรู้สึกง่ายกว่า) ปล่อยไหล่ผ่อนคลาย

วิธีฝึก:

หายใจเข้าทางจมูกลึก ๆ

เป่าลมหายใจออกทางปากให้หมดปอด

แขม่วดึงสะดือลึกเข้าไปหาแนวกระดูกสันหลัง (นึกภาพเหมือนพยายามติดกระดุมกางเกงตัวที่คับมาก)

เกร็งค้างไว้ 15–20 วินาที โดยสามารถหายใจเข้า-ออกตื้น ๆ ช้า ๆ ได้เพื่อไม่ให้หน้ามืด ทำ 3 เซต พักเซตละ 20 วินาที

จุดโฟกัส: รู้สึกตึงกระชับรอบเอวเหมือนใส่เข็มขัดรัดหน้าท้อง

ข้อควรระวัง: ห้ามห่อไหล่หรือเบ่งซี่โครง/ยกหน้าอกขึ้นช่วย

#### 4. Dead Bug (ล็อกหลังตรงและสร้างแกนกลาง)

ท่าเริ่มต้น: นอนหงาย เหยียดแขนทั้งสองข้างชี้ตรงขึ้นเพดาน ยกขาขึ้นงอเข่าเป็นมุม 90 องศา (หน้าแข้งขนานพื้น)

วิธีฝึก:

เกร็งท้องแล้วกดหลังส่วนล่างให้แนบสนิทกับพื้น จนไม่มีช่องว่างสอดมือได้

หายใจออกช้า ๆ พร้อมเหยียดแขนขวาไปเหนือศีรษะ และเหยียดขาซ้ายลงเกือบแตะพื้นพร้อมกัน

หายใจเข้าแล้วดึงแขนและขากลับมาท่าตั้งต้น สลับทำแขนซ้าย+ขาขวา นับสลับข้างละ 10 ครั้ง (ทำ 3 เซต)

ข้อควรระวัง: กฎเหล็กคือห้ามหลังล่างลอยแอ่นจากพื้นเด็ดขาด หากเหยียดขาลงต่ำแล้วหลังเริ่มลอย ให้หยุดระดับขาไว้สูงขึ้นอีกนิดแล้วค่อยดึงกลับ

#### 5. Glute Bridge (สร้างก้นดึงเชิงกรานกลับแนวตรง)

ท่าเริ่มต้น: นอนหงาย ชันเข่าทั้งสองข้าง เท้ากว้างเท่าสะโพก ส้นเท้าอยู่ห่างจากก้นประมาณ 1 ฝ่ามือ วางแขนข้างลำตัว

วิธีฝึก:

กดหลังล่างติดพื้นและขมิบก้นก่อนเริ่มยก

ออกแรงกดผ่านส้นเท้า แล้วยกสะโพกขึ้นจนหัวไหล่–สะโพก–หัวเข่าเรียงเป็นเส้นตรงเฉียง

บีบก้นค้างไว้ด้านบน 2 วินาที แล้วค่อย ๆ วางสะโพกลงช้า ๆ ทำ 15 ครั้ง (ทำ 3 เซต)

จุดโฟกัส: ตึงและเมื่อยที่กล้ามเนื้อก้นและหลังต้นขา

ข้อควรระวัง: ห้ามดันสะโพกสูงเกินแนวตรงจนหลังล่างแอ่น หากรู้สึกปวดหลังล่างแสดงว่าใช้หลังยกแทนก้น ให้ลดระดับความสูงลงและม้วนก้นกบช่วย

#### 6. Posterior-Tilt Plank (แพลงก์ม้วนเชิงกราน)

ท่าเริ่มต้น: คว่ำหน้า ตั้งข้อศอกลงพื้นให้อยู่ใต้หัวไหล่พอดี เหยียดขาตรงตั้งปลายเท้า ลำตัวเป็นเส้นตรง

วิธีฝึก:

ขมิบก้นให้แน่น แล้วม้วนเชิงกรานเก็บเข้าด้านใน (ดึงกระดูกหัวหน่าวเข้าหาสะดือ)

ออกแรงกดข้อศอกดันพื้นเบา ๆ เพื่อให้สะบักเต็ม ไม่ปล่อยตัวจมลงระหว่างหัวไหล่

เกร็งท้องค้างไว้ 30–45 วินาที พร้อมหายใจสม่ำเสมอ (ทำ 3 เซต)

ข้อควรระวัง: อย่าปล่อยเอวห้อยแอ่น และอย่าเงยหน้ามองไปข้างหน้า ให้มองลงพื้นระหว่างมือทั้งสองข้างเพื่อให้คอตรงแนว

### 3. หมวดดึงคอเข้าแนวและเปิดไหล่ (แก้คอยื่น หลังค่อม 5 นาที)

#### 7. Chin Tucks (เก็บคางแก้คอยื่น)

ท่าเริ่มต้น: ยืนพิงกำแพงหรือนั่งหลังตรง มองตรงไปข้างหน้าระดับสายตา

วิธีฝึก: ใช้นิ้วชี้แตะคางเบา ๆ แล้วออกแรงกล้ามเนื้อคอด้านใน ดึงคางถอยหลังตรง ๆ ในแนวราบ เหมือนทำคางสองชั้น (เหนียง) พร้อมรู้สึกเหมือนมีคนดึงท้ายทอยยืดขึ้นด้านบน ค้างไว้ 5 วินาที แล้วคลาย ทำ 12–15 ครั้ง (ทำ 2 เซต)

จุดโฟกัส: รู้สึกตึงยืดเบา ๆ ที่ท้ายทอย และเกร็งกล้ามเนื้อคอด้านหน้าลึก ๆ

ข้อควรระวัง: ห้ามก้มหน้าลงมองพื้นหรือเงยคางขึ้น สายตาต้องขนานกับพื้นตลอดเวลา

#### 8. Wall Angels (เปิดไหล่และเสริมหลังบน)

ท่าเริ่มต้น: ยืนหันหลังพิงกำแพง ส้นเท้าห่างจากกำแพงประมาณ 1 ฝ่าเท้า งอเข่าเล็กน้อยเพื่อดันก้น หลังส่วนล่าง หลังส่วนบน และท้ายทอย ให้แนบชิดกำแพงมากที่สุด

วิธีฝึก:

ยกแขนงอศอก 90 องศา แนบข้อศอกและหลังมือติดกำแพงเป็นรูปตัว W

หายใจออกพร้อมค่อย ๆ เลื่อนแขนขึ้นด้านบนตามแนวกำแพงให้เป็นรูปตัว Y

หายใจเข้าแล้วดึงศอกลงมาเป็นตัว W พร้อมบีบสะบักลงด้านล่าง ทำ 12 ครั้งช้า ๆ (ทำ 3 เซต)

ข้อควรระวัง: ช่วงแรกถ้ายืดขึ้นสุดแล้วหลังล่างแอ่นหลุดจากกำแพงหรือหลังมือลอย ให้เลื่อนแขนขึ้นแค่จุดที่ยังแนบกำแพงได้สนิทก่อน

### 4. หมวดเวทสร้างทรง V-Shape และช่วงล่าง (จ. / พ. / ศ.)

#### 9. Dumbbell Lateral Raise (ยกไหล่ข้าง — วันจันทร์ / ศุกร์)

ท่าเริ่มต้น: ยืนตรงถือดัมเบล (หรือขวดน้ำ 1.5 ลิตร) ไว้ข้างลำตัว โน้มตัวไปข้างหน้าเล็กน้อยประมาณ 5–10 องศา งอข้อศอกนิด ๆ ไม่เหยียดตึงล็อก

วิธีฝึก: กางแขนยกดัมเบลขึ้นด้านข้างโดยเฉียงมาด้านหน้าประมาณ 30 องศา สูงไม่เกินระดับหัวไหล่ (นึกภาพเหมือนนำด้วยข้อศอกและเอียงขวดเทน้ำออกเบา ๆ) ค้าง 1 วินาที แล้วค่อย ๆ ลดลงช้า ๆ 2–3 วินาที ทำ 12–15 ครั้ง (ทำ 3–4 เซต)

ข้อควรระวัง: ห้ามยักบ่าขึ้นชิดหู และห้ามใช้แรงเหวี่ยงจากเอวช่วยยก ถ้ายกแล้วตึงคอแปลว่าน้ำหนักหนักเกินไป

#### 10. Band Pull-Apart หรือ One-Arm Dumbbell Row (ดึงหลังบน — วันจันทร์ / ศุกร์)

เลือกทำอย่างใดอย่างหนึ่งหรือทำทั้งคู่ตามอุปกรณ์ที่มี:

แบบยางยืด (Band Pull-Apart): ยืนตรง จับยางยืดเหยียดแขนไปข้างหน้าระดับอก กดไหล่ลงไม่ยักบ่า แล้วกางแขนดึงยางเข้าหาหน้าอกพร้อมบีบสะบักสองข้างเข้าหากัน ค้าง 1 วินาทีแล้วผ่อนกลับช้า ๆ ทำ 15 ครั้ง (3–4 เซต)

แบบดัมเบล (One-Arm Dumbbell Row): วางมือซ้ายและเข่าซ้ายยันบนเก้าอี้หรือเตียง แผ่นหลังตรงขนานพื้น มือขวาถือดัมเบลปล่อยห้อยลง ดึงดัมเบลขึ้นมาเฉียงเข้าหาสะโพก (ไม่ดึงขึ้นตรง ๆ เข้าอก) โดยนำด้วยข้อศอก บีบหลังบนค้าง 1 วิ แล้วผ่อนลงช้า ๆ ข้างละ 12 ครั้ง (3 เซต)

#### 11. Romanian Deadlift / RDL (สร้างหลังขาและก้นแก้ APT — วันพุธ)

ท่าเริ่มต้น: ยืนเท้ากว้างเท่าสะโพก ถือดัมเบล 2 ข้างไว้หน้าต้นขา บีบสะบักให้หลังตรง ปลดล็อกเข่างอเล็กน้อยประมาณ 15 องศา

วิธีฝึก:

หายใจเข้า เกร็งท้อง แล้วพับข้อสะโพกดันก้นไปด้านหลังตรง ๆ (ไม่ใช่ย่อเข่าลงแบบสควอท)

รูดดัมเบลชิดหน้าขาลงไปจนถึงระดับกลางหน้าแข้งหรือจุดที่รู้สึกตึงหลังต้นขาเต็มที่

หายใจออกพร้อมขมิบก้นดันสะโพกกลับมาท่ายืนตรง ทำ 12 ครั้ง (ทำ 3 เซต)

ข้อควรระวัง: แผ่นหลังต้องตรงเป็นเส้นตรงตลอดท่า หากหลังเริ่มงอโก่งให้หยุดระยะลงแค่นั้นทันที

#### 12. Reverse Lunge (ก้าวถอยหลัง — วันพุธ)

ท่าเริ่มต้น: ยืนตัวตรง แยกเท้ากว้างเท่าสะโพก (ทำตัวเปล่าหรือถือดัมเบลข้างลำตัวก็ได้)

วิธีฝึก: ก้าวขาขวาถอยหลังไป 1 ก้าวใหญ่ แล้วย่อตัวลงตรง ๆ จนเข่าขวาเกือบแตะพื้น (เข่าหน้าและเข่าหลังทำมุมประมาณ 90 องศา) น้ำหนักเน้นที่ส้นเท้าซ้าย จากนั้นออกแรงดันส้นเท้าซ้ายถีบตัวกลับมายืนตรง ทำข้างละ 10–12 ครั้ง (ทำ 3 เซต)

จุดโฟกัส: กล้ามเนื้อก้นและต้นขาของขาหลักด้านหน้า ช่วยสร้างความมั่นคงให้เชิงกรานดีมาก

### 5. วิธีจัดระเบียบท่ายืนและเดินเร็ว Zone 2 (อ. / พฤ. / ส.)

#### เทคนิคจัดท่ายืน "ล็อกความสูง" (ทำก่อนเดินและเช็กระหว่างวัน)

ยืดกระหม่อม: นึกภาพมีเชือกดึงกลางศีรษะขึ้นฟ้าตรง ๆ

เก็บคางเล็กน้อย: ถอยคางเข้าเบา ๆ ไม่ให้คอยื่นนำหน้าลำตัว

เปิดอกกดไหล่: หมุนหัวไหล่ไปด้านหลังแล้วปล่อยไหล่ตกลงสบาย ๆ (ไม่เกร็งเชิดอกจนหลังแอ่น)

แขม่วพุง 20%: เกร็งหน้าท้องเบา ๆ พอให้เชิงกรานตั้งตรงเป็นกลาง

#### วิธีเดินเร็ว Zone 2 ให้เผาผลาญไขมันสูงสุด

จังหวะก้าว: เน้นซอยเท้าให้ถี่และสม่ำเสมอ มากกว่าก้าวยาวเกินไป (การก้าวยาวเกินจะทำให้ส้นเท้ากระแทกและหลังแอ่น)

การแกว่งแขน: งอข้อศอกประมาณ 90 องศา แกว่งแขนไปหน้า–หลังตามแนวลำตัว (ไม่แกว่งตัดขวางหน้าอก) จะช่วยดันชีพจรให้เข้าโซนเผาผลาญได้เร็วขึ้นโดยไม่ต้องวิ่ง

ความต่อเนื่อง: เดินต่อเนื่อง 35–45 นาทีที่ความเร็วระดับพูดเป็นประโยคสั้น ๆ ได้แต่ร้องเพลงไม่ไหว หากเพิ่งเริ่มสามารถแบ่งเป็น 25 นาทีในสัปดาห์แรกแล้วค่อยขยับเพิ่มสัปดาห์ละ 5 นาที

## ส่วนที่ 3: Prompt สำหรับสั่ง Coding Agent




