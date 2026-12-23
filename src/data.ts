export type Range = number | [min: number, max: number];
export type Category = "release" | "core" | "neck_shoulder" | "strength";
export type BlockId = "release" | "core" | "neck_shoulder" | "upper" | "lower";
export type Equipment = "none" | "mat" | "wall" | "doorway" | "chair" | "dumbbell" | "band";
export type Sides = "both" | "each" | "alternate";

export interface TempoPhase { label: string; sec: number }
export interface Exercise {
  id: string; nameEn: string; nameTh: string; category: Category;
  equipment: Equipment[]; variantOf?: "pull"; mode: "hold" | "reps"; sides: Sides;
  sideLabels?: [string, string]; sets: Range; reps?: Range; holdSec?: Range;
  restSec: number; tempo?: TempoPhase[]; guided?: boolean;
  setup_cue: string; steps: string[]; audio_cue: string; prep_end_cue?: string;
  target_feel: string; red_flag: string;
}
export interface DayPlan { title: string; blocks: BlockId[]; walk?: boolean; optional?: boolean }

export const CATEGORIES: Record<Category, string> = {
  release: "คลายกล้ามเนื้อที่ตึง",
  core: "ปรับเชิงกรานและกระชับพุงชั้นใน",
  neck_shoulder: "ดึงคอเข้าแนวและเปิดไหล่",
  strength: "เวท V-Shape และช่วงล่าง",
};
export const EQUIP_LABEL: Record<Equipment, string> = {
  none: "ไม่ต้องใช้อุปกรณ์", mat: "เสื่อ", wall: "กำแพง", doorway: "วงกบประตู",
  chair: "เก้าอี้", dumbbell: "ดัมเบล", band: "ยางยืด",
};

export const EXERCISES: Exercise[] = [
  { id: "doorway_chest_stretch", nameEn: "Doorway Chest Stretch", nameTh: "ยืดหน้าอก แก้ไหล่ห่อ", category: "release", equipment: ["doorway"], mode: "hold", sides: "both", sets: 2, holdSec: 30, restSec: 10, setup_cue: "ยืนที่วงกบประตู งอศอก 90° ศอกสูงระดับไหล่", steps: ["แนบฝ่ามือและแขนท่อนล่างกับวงกบ", "ก้าวเท้าไปหน้าเบา ๆ 1 ก้าว", "โน้มตัวไปหน้าจนตึงอก ค้าง 30 วิ"], audio_cue: "หายใจลึก ๆ ช้า ๆ โน้มตัวจนตึงหน้าอก ไหล่ไม่ยกขึ้น", target_feel: "ตึงสบาย ๆ ที่หน้าอกและหน้าไหล่", red_flag: "ห้ามแอ่นหลังล่าง ห้ามยักไหล่ · เจ็บแปลบที่ข้อไหล่ให้หยุด" },
  { id: "half_kneeling_hip_flexor", nameEn: "Half-Kneeling Hip Flexor Stretch", nameTh: "ยืดหน้าขา แก้เชิงกรานคว่ำ (APT)", category: "release", equipment: ["mat"], mode: "hold", sides: "each", sideLabels: ["เข่าขวาลงพื้น", "เข่าซ้ายลงพื้น"], sets: 2, holdSec: 30, restSec: 10, setup_cue: "คุกเข่าข้างหนึ่ง (รองเข่า) อีกขาตั้งหน้า เข่าทั้งคู่ 90° ตัวตรง", steps: ["ขมิบก้นข้างที่คุกเข่าให้แน่น", "ม้วนก้นกบเก็บ เหมือนดึงซิปขึ้นหาสะดือ", "เลื่อนสะโพกไปหน้า 2–5 ซม. ค้าง 30 วิ"], audio_cue: "ขมิบก้น ม้วนก้นกบก่อน แล้วค่อยเลื่อนสะโพกไปหน้านิดเดียว", target_feel: "ตึงขาหนีบและหน้าขาข้างที่คุกเข่า", red_flag: "ห้ามดันตัวไปหน้าโดยไม่ขมิบก้น หลังล่างจะแอ่นแทน" },
  { id: "stomach_vacuum", nameEn: "Stomach Vacuum", nameTh: "กระชับหน้าท้องชั้นใน ดึงพุงเข้า", category: "core", equipment: ["none"], mode: "hold", sides: "both", sets: 3, holdSec: [15, 20], restSec: 20, setup_cue: "ยืนหรือนั่งหลังตรง (มือใหม่ใช้ท่าตั้งสี่ขา) ไหล่ผ่อนคลาย", steps: ["หายใจเข้าลึกทางจมูก", "เป่าลมออกทางปากจนหมดปอด", "ดึงสะดือเข้าหากระดูกสันหลัง ค้างไว้"], prep_end_cue: "หายใจเข้าลึก แล้วเป่าลมออกให้สุด", audio_cue: "แขม่วสะดือเข้าหากระดูกสันหลัง ค้างไว้ หายใจตื้น ๆ ได้", target_feel: "กระชับรอบเอว เหมือนรัดเข็มขัด", red_flag: "ห้ามห่อไหล่ ห้ามเบ่งซี่โครงยกอก · หน้ามืดให้หยุดพัก" },
  { id: "dead_bug", nameEn: "Dead Bug", nameTh: "ล็อกหลังตรง สร้างแกนกลาง", category: "core", equipment: ["mat"], mode: "reps", sides: "alternate", sideLabels: ["แขนขวา + ขาซ้าย", "แขนซ้าย + ขาขวา"], sets: 3, reps: 10, restSec: 30, tempo: [{ label: "เหยียด", sec: 3 }, { label: "ดึงกลับ", sec: 2 }], setup_cue: "นอนหงาย แขนชี้เพดาน เข่าตั้ง 90°", steps: ["เกร็งท้อง กดหลังล่างแนบพื้น", "หายใจออก เหยียดแขนขวา + ขาซ้ายลงเกือบแตะพื้น", "หายใจเข้า ดึงกลับ แล้วสลับข้าง"], audio_cue: "หายใจออก เหยียดแขนขาช้า ๆ กดหลังติดพื้นไว้", target_feel: "ตึงหน้าท้องลึก หลังล่างแนบสนิท", red_flag: "ห้ามหลังล่างลอยจากพื้น ถ้าเริ่มลอยให้หยุดขาไว้สูงขึ้น" },
  { id: "glute_bridge", nameEn: "Glute Bridge", nameTh: "สร้างก้น ดึงเชิงกรานกลับแนวตรง", category: "core", equipment: ["mat"], mode: "reps", sides: "both", sets: 3, reps: 15, restSec: 30, tempo: [{ label: "ยก", sec: 1 }, { label: "บีบค้าง", sec: 2 }, { label: "ลง", sec: 2 }], setup_cue: "นอนหงาย ชันเข่า เท้ากว้างเท่าสะโพก ส้นห่างก้น 1 ฝ่ามือ", steps: ["กดหลังล่างติดพื้น ขมิบก้นก่อนยก", "ดันส้นเท้า ยกสะโพกจนไหล่–สะโพก–เข่าเป็นเส้นตรง", "บีบก้นค้าง 2 วิ แล้ววางลงช้า ๆ"], audio_cue: "ดันส้นเท้า บีบก้นค้างไว้ แล้วค่อย ๆ วางลง", target_feel: "เมื่อยที่ก้นและหลังต้นขา", red_flag: "ห้ามยกสูงจนหลังแอ่น · ปวดหลังล่างให้ลดความสูงและม้วนก้นกบ" },
  { id: "posterior_tilt_plank", nameEn: "Posterior-Tilt Plank", nameTh: "แพลงก์ม้วนเชิงกราน", category: "core", equipment: ["mat"], mode: "hold", sides: "both", sets: 3, holdSec: [30, 45], restSec: 30, setup_cue: "ศอกอยู่ใต้ไหล่ เหยียดขา ตั้งปลายเท้า ลำตัวตรง", steps: ["ขมิบก้น ม้วนเชิงกราน ดึงหัวหน่าวเข้าหาสะดือ", "ดันศอกกดพื้นเบา ๆ ไม่ให้ตัวจมระหว่างไหล่", "เกร็งท้อง หายใจสม่ำเสมอ"], audio_cue: "ขมิบก้น ม้วนเชิงกราน ดันพื้นออก หายใจสม่ำเสมอ", target_feel: "หน้าท้องและก้นเกร็งทั้งแผง หลังล่างไม่ตึง", red_flag: "ห้ามเอวห้อยแอ่น ห้ามเงยหน้า · มองพื้นระหว่างมือ" },
  { id: "chin_tucks", nameEn: "Chin Tucks", nameTh: "เก็บคาง แก้คอยื่น", category: "neck_shoulder", equipment: ["none"], mode: "reps", sides: "both", sets: 2, reps: [12, 15], restSec: 20, tempo: [{ label: "เก็บคาง", sec: 5 }, { label: "คลาย", sec: 2 }], guided: true, setup_cue: "ยืนพิงกำแพงหรือนั่งหลังตรง สายตามองตรง", steps: ["ใช้นิ้วชี้แตะคางเบา ๆ", "ดึงคางถอยหลังตรง ๆ ในแนวราบ (เหมือนทำเหนียง)", "ยืดท้ายทอยขึ้น ค้าง 5 วิ แล้วคลาย"], audio_cue: "ถอยคางตรง ๆ ยืดท้ายทอยขึ้น สายตามองตรง", target_feel: "ตึงยืดที่ท้ายทอย คอด้านหน้าเกร็งลึก ๆ", red_flag: "ห้ามก้มหน้าหรือเงยคาง สายตาขนานพื้นตลอด" },
  { id: "wall_angels", nameEn: "Wall Angels", nameTh: "เปิดไหล่ เสริมหลังบน", category: "neck_shoulder", equipment: ["wall"], mode: "reps", sides: "both", sets: 3, reps: 12, restSec: 30, tempo: [{ label: "ขึ้นเป็นตัว Y", sec: 3 }, { label: "ลงเป็นตัว W", sec: 3 }], setup_cue: "หันหลังพิงกำแพง ส้นห่าง 1 ฝ่าเท้า งอเข่านิด ก้น–หลัง–ท้ายทอยแนบกำแพง", steps: ["แขนเป็นตัว W ศอกและหลังมือแนบกำแพง", "หายใจออก เลื่อนแขนขึ้นเป็นตัว Y", "หายใจเข้า ดึงศอกลงเป็นตัว W บีบสะบักลง"], audio_cue: "หายใจออก เลื่อนขึ้นเป็นตัว Y หายใจเข้า ดึงลง บีบสะบัก", target_feel: "หลังบนและสะบักทำงาน หน้าอกเปิด", red_flag: "หลังล่างหลุดจากกำแพงหรือหลังมือลอย ให้ยกแค่จุดที่ยังแนบได้" },
  { id: "lateral_raise", nameEn: "Dumbbell Lateral Raise", nameTh: "ยกไหล่ข้าง สร้างทรง V", category: "strength", equipment: ["dumbbell"], mode: "reps", sides: "both", sets: [3, 4], reps: [12, 15], restSec: 45, tempo: [{ label: "ยก", sec: 2 }, { label: "ค้าง", sec: 1 }, { label: "ลง", sec: 3 }], setup_cue: "ถือ{weight}ข้างตัว โน้มตัวหน้า 5–10° ศอกงอนิด", steps: ["กางแขนขึ้นข้าง เฉียงหน้า 30° นำด้วยศอก", "สูงไม่เกินไหล่ ค้าง 1 วิ", "ลดลงช้า ๆ 2–3 วิ"], audio_cue: "นำด้วยศอก ยกแค่ระดับไหล่ ค้าง แล้วลงช้า ๆ", target_feel: "ล้าที่ไหล่ด้านข้าง ไม่ใช่ที่คอ", red_flag: "ห้ามยักบ่า ห้ามเหวี่ยงเอว · ตึงคอแปลว่าน้ำหนักเกิน" },
  { id: "band_pull_apart", nameEn: "Band Pull-Apart", nameTh: "ดึงหลังบนด้วยยางยืด", category: "strength", equipment: ["band"], variantOf: "pull", mode: "reps", sides: "both", sets: [3, 4], reps: 15, restSec: 45, tempo: [{ label: "กาง", sec: 1 }, { label: "บีบค้าง", sec: 1 }, { label: "ผ่อน", sec: 2 }], setup_cue: "ยืนตรง จับยางเหยียดแขนระดับอก กดไหล่ลง", steps: ["กางแขนดึงยางเข้าหาอก", "บีบสะบักเข้าหากัน ค้าง 1 วิ", "ผ่อนกลับช้า ๆ"], audio_cue: "กดไหล่ลง กางแขน บีบสะบัก แล้วผ่อนช้า ๆ", target_feel: "หลังบนช่วงกลางสะบักทำงาน", red_flag: "ห้ามยักบ่า ห้ามแอ่นหลังช่วยดึง" },
  { id: "one_arm_row", nameEn: "One-Arm Dumbbell Row", nameTh: "ดึงหลังบนด้วยดัมเบล", category: "strength", equipment: ["dumbbell", "chair"], variantOf: "pull", mode: "reps", sides: "each", sideLabels: ["ดึงแขนขวา", "ดึงแขนซ้าย"], sets: 3, reps: 12, restSec: 45, tempo: [{ label: "ดึง", sec: 1 }, { label: "บีบค้าง", sec: 1 }, { label: "ลง", sec: 2 }], setup_cue: "มือและเข่าข้างหนึ่งยันเก้าอี้ หลังตรงขนานพื้น อีกมือถือ{weight}", steps: ["ดึง{weight}เฉียงเข้าหาสะโพก นำด้วยศอก", "บีบหลังบนค้าง 1 วิ", "ผ่อนลงช้า ๆ"], audio_cue: "นำด้วยศอก ดึงเข้าหาสะโพก บีบหลัง แล้วผ่อนลงช้า ๆ", target_feel: "หลังบนและปีกข้างที่ดึง", red_flag: "ห้ามดึงตรงเข้าอก ห้ามบิดลำตัวช่วย" },
  { id: "romanian_deadlift", nameEn: "Romanian Deadlift (RDL)", nameTh: "สร้างหลังขาและก้น แก้ APT", category: "strength", equipment: ["dumbbell"], mode: "reps", sides: "both", sets: 3, reps: 12, restSec: 60, tempo: [{ label: "พับสะโพกลง", sec: 3 }, { label: "ขมิบก้นขึ้น", sec: 2 }], setup_cue: "เท้ากว้างเท่าสะโพก ถือ{weight}หน้าต้นขา บีบสะบัก เข่างอ ~15°", steps: ["หายใจเข้า เกร็งท้อง พับสะโพกดันก้นไปหลัง", "รูด{weight}ชิดขาลงถึงกลางหน้าแข้งหรือจุดที่ตึง", "หายใจออก ขมิบก้นดันสะโพกกลับยืนตรง"], audio_cue: "ดันก้นไปข้างหลัง หลังตรง รูดลงชิดขา แล้วขมิบก้นขึ้น", target_feel: "ตึงหลังต้นขาและก้น", red_flag: "หลังเริ่มโก่งให้หยุดระยะลงทันที · ไม่ย่อเข่าแบบสควอท" },
  { id: "reverse_lunge", nameEn: "Reverse Lunge", nameTh: "ก้าวถอยหลัง สร้างก้นและต้นขา", category: "strength", equipment: ["none"], mode: "reps", sides: "each", sideLabels: ["ถอยขาขวา", "ถอยขาซ้าย"], sets: 3, reps: [10, 12], restSec: 45, tempo: [{ label: "ถอยลง", sec: 2 }, { label: "ดันขึ้น", sec: 2 }], setup_cue: "ยืนตรง เท้ากว้างเท่าสะโพก (ตัวเปล่าหรือถือ{weight}ข้างตัว)", steps: ["ก้าวขาถอยหลัง 1 ก้าวใหญ่", "ย่อตรง ๆ จนเข่าหลังเกือบแตะพื้น", "ดันส้นเท้าหน้า ถีบกลับยืนตรง"], audio_cue: "ถอยก้าวใหญ่ ย่อลงตรง ๆ น้ำหนักอยู่ที่ส้นเท้าหน้า", target_feel: "ก้นและต้นขาของขาหน้า", red_flag: "เข่าหน้าห้ามบิดเข้าด้านใน ลำตัวตั้งตรง" },
];

export const BLOCKS: Record<BlockId, { title: string; items: string[] }> = {
  release: { title: "คลายกล้ามเนื้อที่ตึง", items: ["doorway_chest_stretch", "half_kneeling_hip_flexor"] },
  core: { title: "ปรับเชิงกรานและกระชับพุงชั้นใน", items: ["stomach_vacuum", "dead_bug", "glute_bridge", "posterior_tilt_plank"] },
  neck_shoulder: { title: "ดึงคอเข้าแนวและเปิดไหล่", items: ["chin_tucks", "wall_angels"] },
  upper: { title: "เวทช่วงบน V-Shape", items: ["lateral_raise", "pull"] },
  lower: { title: "เวทช่วงล่าง", items: ["romanian_deadlift", "reverse_lunge"] },
};
const POSTURE: BlockId[] = ["release", "core", "neck_shoulder"];
export const WEEK_PLAN: Record<number, DayPlan> = {
  1: { title: "ท่าทาง + เวทช่วงบน", blocks: [...POSTURE, "upper"] },
  2: { title: "ท่าทาง + เดินเร็ว Zone 2", blocks: POSTURE, walk: true },
  3: { title: "ท่าทาง + เวทช่วงล่าง", blocks: [...POSTURE, "lower"] },
  4: { title: "ท่าทาง + เดินเร็ว Zone 2", blocks: POSTURE, walk: true },
  5: { title: "ท่าทาง + เวทช่วงบน", blocks: [...POSTURE, "upper"] },
  6: { title: "ท่าทาง + เดินเร็ว Zone 2", blocks: POSTURE, walk: true },
  0: { title: "วันพัก (ยืดเบา ๆ ได้)", blocks: ["release"], optional: true },
};
export const WALK = {
  startMin: { beginner: 25, regular: 35 }, stepMin: 5, maxMin: 45, cueEveryMin: 5,
  postureLock: [
    "ยืดกระหม่อม นึกว่ามีเชือกดึงกลางศีรษะขึ้นฟ้า",
    "เก็บคางเล็กน้อย ไม่ให้คอยื่น",
    "หมุนไหล่ไปหลังแล้วปล่อยตก ไม่เชิดอกจนหลังแอ่น",
    "แขม่วพุงเบา ๆ 20% ให้เชิงกรานตั้งตรง",
  ],
  cues: [
    "ซอยเท้าถี่และสม่ำเสมอ อย่าก้าวยาวเกิน",
    "งอศอก 90 องศา แกว่งไปหน้าและหลัง ไม่แกว่งตัดหน้าอก",
    "ความเร็วพอพูดเป็นประโยคสั้นได้ แต่ร้องเพลงไม่ไหว",
    "เช็กท่า ยืดกระหม่อม เก็บคาง กดไหล่ แขม่วพุง",
  ],
} as const;
export const DISCLAIMER =
  "แอปนี้ให้ข้อมูลการออกกำลังกายทั่วไป ไม่ใช่การวินิจฉัยหรือรักษาทางการแพทย์ หยุดทันทีถ้ารู้สึกเจ็บแปลบ ชา ปวดร้าวลงขา หรือเวียนศีรษะ ผู้มีโรคประจำตัว เช่น หมอนรองกระดูก ความดันสูง โรคหัวใจ ผู้ตั้งครรภ์ หรือผู้ที่เพิ่งผ่าตัด ควรปรึกษาแพทย์หรือนักกายภาพบำบัดก่อน";
export const exerciseById = (id: string): Exercise => {
  const ex = EXERCISES.find((e) => e.id === id);
  if (!ex) throw new Error(`Unknown exercise: ${id}`);
  return ex;
};
