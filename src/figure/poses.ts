// Pure pose/keyframe data + interpolation for the animated SVG exercise
// demonstrations. No react-native imports: the same data drives the app
// renderer (src/components/ExerciseFigure.tsx) and the contact-sheet
// script (scripts/contact-sheet.mjs), so what we QC is what ships.
//
// Canvas is 320x240. Each exercise has a start pose and an end pose made of
// joint coordinates; the animation interpolates every joint with easing and
// hold phases (hold start -> move -> hold end -> return) so the motion reads
// as a slow demonstration, not a two-frame swap.

export interface Pt {
  x: number;
  y: number;
}

export type JointName =
  | "head" | "neck"
  | "shL" | "shR" | "elL" | "elR" | "wrL" | "wrR"
  | "pelvis" | "hipL" | "hipR" | "knL" | "knR" | "anL" | "anR" | "toeL" | "toeR";

export type Joints = Record<JointName, Pt>;

export interface EllipseSpec {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface ArrowSpec {
  from: Pt;
  to: Pt;
  /** fade the arrow in as the pose moves toward the end pose */
  fadeIn?: boolean;
}

export interface PoseDef {
  view: "side" | "front";
  /** 1 = facing right, -1 = facing left, 0 = facing viewer */
  facing: 1 | -1 | 0;
  cycleMs: number;
  /** Thai phase labels: [hold start, move, hold end, return] */
  labels: [string, string, string, string];
  start: Joints;
  end: Joints;
  /** extra numeric channels interpolated with the pose (e.g. belly size) */
  extrasStart?: Record<string, number>;
  extrasEnd?: Record<string, number>;
  highlightStart: EllipseSpec;
  highlightEnd: EllipseSpec;
  arrows: ArrowSpec[];
}

export const WALK_ID = "walk_zone2";

const p = (x: number, y: number): Pt => ({ x, y });

/** Standing, side view, facing right. Far limbs (R) offset slightly back. */
function side(): Joints {
  return {
    head: p(160, 52), neck: p(160, 70),
    shL: p(162, 78), elL: p(166, 110), wrL: p(168, 140),
    shR: p(154, 78), elR: p(156, 110), wrR: p(158, 140),
    pelvis: p(160, 128),
    hipL: p(162, 130), knL: p(164, 168), anL: p(162, 204), toeL: p(178, 208),
    hipR: p(154, 130), knR: p(152, 168), anR: p(148, 204), toeR: p(164, 208),
  };
}

/** Standing, front view. */
function front(): Joints {
  return {
    head: p(160, 50), neck: p(160, 68),
    shL: p(137, 78), elL: p(126, 112), wrL: p(122, 144),
    shR: p(183, 78), elR: p(194, 112), wrR: p(198, 144),
    pelvis: p(160, 126),
    hipL: p(148, 128), knL: p(146, 166), anL: p(145, 204), toeL: p(145, 211),
    hipR: p(172, 128), knR: p(174, 166), anR: p(175, 204), toeR: p(175, 211),
  };
}

export const POSES: Record<string, PoseDef> = {
  doorway_chest_stretch: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["แนบแขนกับวงกบ ศอกระดับไหล่", "ก้าวเท้า โน้มตัวไปข้างหน้า", "ตึงหน้าอก หายใจช้า ๆ", "ถอยกลับช้า ๆ"],
    start: {
      ...side(),
      head: p(148, 54), neck: p(148, 72),
      shL: p(150, 80), elL: p(194, 84), wrL: p(206, 56),
      shR: p(142, 80), elR: p(186, 88), wrR: p(198, 60),
      pelvis: p(146, 130),
      hipL: p(148, 132), knL: p(172, 166), anL: p(180, 204), toeL: p(196, 208),
      hipR: p(140, 132), knR: p(128, 166), anR: p(110, 204), toeR: p(126, 208),
    },
    end: {
      ...side(),
      head: p(166, 58), neck: p(164, 76),
      shL: p(168, 84), elL: p(198, 86), wrL: p(206, 56),
      shR: p(160, 84), elR: p(190, 90), wrR: p(198, 60),
      pelvis: p(158, 132),
      hipL: p(160, 134), knL: p(180, 166), anL: p(182, 204), toeL: p(198, 208),
      hipR: p(152, 134), knR: p(132, 166), anR: p(110, 204), toeR: p(126, 208),
    },
    highlightStart: { x: 162, y: 96, rx: 13, ry: 17 },
    highlightEnd: { x: 182, y: 100, rx: 14, ry: 18 },
    arrows: [{ from: p(176, 108), to: p(202, 108), fadeIn: true }],
  },

  half_kneeling_hip_flexor: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["คุกเข่า ตัวตรง เข่าทั้งคู่ 90°", "ขมิบก้น ม้วนก้นกบ เลื่อนสะโพก", "ตึงหน้าขาข้างที่คุกเข่า", "ผ่อนกลับช้า ๆ"],
    start: {
      ...side(),
      head: p(150, 52), neck: p(150, 70),
      shL: p(152, 78), elL: p(174, 104), wrL: p(188, 128),
      shR: p(144, 78), elR: p(164, 106), wrR: p(180, 130),
      pelvis: p(146, 128),
      hipL: p(150, 130), knL: p(188, 132), anL: p(190, 204), toeL: p(206, 208),
      hipR: p(142, 130), knR: p(138, 202), anR: p(110, 206), toeR: p(96, 202),
    },
    end: {
      ...side(),
      head: p(160, 52), neck: p(160, 70),
      shL: p(162, 78), elL: p(182, 104), wrL: p(190, 128),
      shR: p(154, 78), elR: p(172, 106), wrR: p(182, 130),
      pelvis: p(158, 126),
      hipL: p(162, 128), knL: p(190, 132), anL: p(190, 204), toeL: p(206, 208),
      hipR: p(154, 128), knR: p(140, 202), anR: p(110, 206), toeR: p(96, 202),
    },
    highlightStart: { x: 148, y: 140, rx: 9, ry: 14 },
    highlightEnd: { x: 160, y: 138, rx: 10, ry: 15 },
    arrows: [
      { from: p(128, 118), to: p(150, 118), fadeIn: true },
      { from: p(138, 138), to: p(152, 128), fadeIn: true },
    ],
  },

  stomach_vacuum: {
    view: "side", facing: 1, cycleMs: 4600,
    labels: ["ยืนหลังตรง หายใจเข้าลึก", "เป่าลมออก ดึงสะดือเข้าหากระดูกสันหลัง", "ท้องยุบเข้า ค้างไว้", "คลาย หายใจปกติ"],
    start: {
      ...side(),
      head: p(156, 52), neck: p(156, 70),
      shL: p(158, 78), elL: p(150, 110), wrL: p(160, 138),
      shR: p(150, 78), elR: p(142, 110), wrR: p(152, 138),
      pelvis: p(156, 128),
      hipL: p(158, 130), knL: p(160, 168), anL: p(158, 204), toeL: p(174, 208),
      hipR: p(150, 130), knR: p(148, 168), anR: p(144, 204), toeR: p(160, 208),
    },
    end: {
      ...side(),
      head: p(154, 50), neck: p(154, 68),
      shL: p(155, 76), elL: p(147, 108), wrL: p(158, 136),
      shR: p(147, 76), elR: p(139, 108), wrR: p(150, 136),
      pelvis: p(156, 128),
      hipL: p(158, 130), knL: p(160, 168), anL: p(158, 204), toeL: p(174, 208),
      hipR: p(150, 130), knR: p(148, 168), anR: p(144, 204), toeR: p(160, 208),
    },
    extrasStart: { belly: 17 },
    extrasEnd: { belly: 5 },
    highlightStart: { x: 166, y: 106, rx: 11, ry: 15 },
    highlightEnd: { x: 160, y: 106, rx: 7, ry: 14 },
    arrows: [{ from: p(196, 106), to: p(172, 106), fadeIn: true }],
  },

  dead_bug: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["นอนหงาย แขนชี้เพดาน เข่าตั้ง 90°", "เหยียดแขน–ขาตรงข้ามลงช้า ๆ", "หลังล่างแนบพื้นไว้", "ดึงกลับ แล้วสลับข้าง"],
    start: {
      head: p(66, 170), neck: p(86, 174),
      shL: p(94, 176), elL: p(96, 138), wrL: p(96, 102),
      shR: p(104, 178), elR: p(108, 142), wrR: p(108, 108),
      pelvis: p(158, 178),
      hipL: p(164, 176), knL: p(200, 136), anL: p(238, 138), toeL: p(250, 132),
      hipR: p(172, 180), knR: p(208, 144), anR: p(244, 148), toeR: p(256, 142),
    },
    end: {
      head: p(66, 170), neck: p(86, 174),
      shL: p(94, 176), elL: p(62, 146), wrL: p(34, 164),
      shR: p(104, 178), elR: p(108, 142), wrR: p(108, 108),
      pelvis: p(158, 178),
      hipL: p(164, 176), knL: p(200, 136), anL: p(238, 138), toeL: p(250, 132),
      hipR: p(172, 180), knR: p(220, 172), anR: p(266, 188), toeR: p(280, 184),
    },
    highlightStart: { x: 134, y: 172, rx: 18, ry: 11 },
    highlightEnd: { x: 134, y: 170, rx: 19, ry: 12 },
    arrows: [
      { from: p(84, 112), to: p(52, 140), fadeIn: true },
      { from: p(244, 160), to: p(264, 180), fadeIn: true },
    ],
  },

  glute_bridge: {
    view: "side", facing: 1, cycleMs: 4000,
    labels: ["นอนชันเข่า แขนข้างลำตัว", "ดันส้นเท้า ยกสะโพกขึ้น", "ไหล่–สะโพก–เข่าเป็นเส้นตรง บีบก้น", "วางสะโพกลงช้า ๆ"],
    start: {
      head: p(62, 188), neck: p(84, 192),
      shL: p(94, 194), elL: p(118, 200), wrL: p(146, 202),
      shR: p(102, 196), elR: p(126, 202), wrR: p(152, 204),
      pelvis: p(152, 196),
      hipL: p(158, 194), knL: p(198, 148), anL: p(206, 204), toeL: p(222, 208),
      hipR: p(166, 198), knR: p(206, 156), anR: p(214, 204), toeR: p(230, 208),
    },
    end: {
      head: p(62, 188), neck: p(84, 192),
      shL: p(94, 194), elL: p(118, 200), wrL: p(146, 202),
      shR: p(102, 196), elR: p(126, 202), wrR: p(152, 204),
      pelvis: p(154, 156),
      hipL: p(160, 154), knL: p(200, 146), anL: p(206, 204), toeL: p(222, 208),
      hipR: p(168, 158), knR: p(208, 154), anR: p(214, 204), toeR: p(230, 208),
    },
    highlightStart: { x: 150, y: 190, rx: 15, ry: 12 },
    highlightEnd: { x: 150, y: 156, rx: 16, ry: 13 },
    arrows: [{ from: p(138, 186), to: p(138, 162), fadeIn: true }],
  },

  posterior_tilt_plank: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["ศอกใต้ไหล่ ตัวเป็นเส้นตรง", "ขมิบก้น ม้วนเชิงกรานเก็บ", "ท้องและก้นเกร็งทั้งแผง", "คลาย แล้วเกร็งใหม่"],
    start: {
      head: p(80, 124), neck: p(98, 134),
      shL: p(106, 140), elL: p(106, 196), wrL: p(142, 198),
      shR: p(114, 144), elR: p(116, 198), wrR: p(150, 200),
      pelvis: p(190, 154),
      hipL: p(194, 156), knL: p(240, 178), anL: p(284, 200), toeL: p(294, 208),
      hipR: p(200, 160), knR: p(246, 184), anR: p(288, 204), toeR: p(298, 210),
    },
    end: {
      head: p(80, 122), neck: p(98, 132),
      shL: p(106, 138), elL: p(106, 196), wrL: p(142, 198),
      shR: p(114, 142), elR: p(116, 198), wrR: p(150, 200),
      pelvis: p(190, 142),
      hipL: p(194, 144), knL: p(240, 170), anL: p(284, 200), toeL: p(294, 208),
      hipR: p(200, 148), knR: p(246, 176), anR: p(288, 204), toeR: p(298, 210),
    },
    highlightStart: { x: 188, y: 150, rx: 17, ry: 12 },
    highlightEnd: { x: 188, y: 140, rx: 18, ry: 12 },
    arrows: [{ from: p(176, 172), to: p(196, 158), fadeIn: true }],
  },

  chin_tucks: {
    view: "side", facing: 1, cycleMs: 4000,
    labels: ["ยืนตัวตรง สายตามองตรง", "ดึงคางถอยหลังตรง ๆ ในแนวราบ", "ยืดท้ายทอยขึ้น ค้างไว้", "คลายช้า ๆ"],
    start: {
      ...side(),
      head: p(182, 58), neck: p(162, 76),
      shL: p(156, 84), elL: p(182, 124), wrL: p(194, 74),
      shR: p(148, 84), elR: p(156, 118), wrR: p(160, 146),
      pelvis: p(152, 132),
      hipL: p(154, 134), knL: p(156, 170), anL: p(154, 204), toeL: p(170, 208),
      hipR: p(146, 134), knR: p(144, 170), anR: p(140, 204), toeR: p(156, 208),
    },
    end: {
      ...side(),
      head: p(162, 52), neck: p(156, 72),
      shL: p(154, 82), elL: p(174, 122), wrL: p(176, 66),
      shR: p(146, 82), elR: p(154, 116), wrR: p(158, 144),
      pelvis: p(152, 132),
      hipL: p(154, 134), knL: p(156, 170), anL: p(154, 204), toeL: p(170, 208),
      hipR: p(146, 134), knR: p(144, 170), anR: p(140, 204), toeR: p(156, 208),
    },
    highlightStart: { x: 170, y: 66, rx: 12, ry: 14 },
    highlightEnd: { x: 156, y: 62, rx: 12, ry: 15 },
    arrows: [
      { from: p(206, 52), to: p(182, 52), fadeIn: true },
      { from: p(150, 40), to: p(150, 22), fadeIn: true },
    ],
  },

  wall_angels: {
    view: "front", facing: 0, cycleMs: 4400,
    labels: ["หลังแนบกำแพง แขนเป็นตัว W", "เลื่อนแขนขึ้นเป็นตัว Y", "หลังมือแนบกำแพง อกเปิด", "ดึงศอกลง บีบสะบัก"],
    start: {
      ...front(),
      shL: p(137, 82), elL: p(104, 106), wrL: p(100, 72),
      shR: p(183, 82), elR: p(216, 106), wrR: p(220, 72),
    },
    end: {
      ...front(),
      shL: p(137, 80), elL: p(110, 56), wrL: p(94, 26),
      shR: p(183, 80), elR: p(210, 56), wrR: p(226, 26),
    },
    highlightStart: { x: 160, y: 92, rx: 26, ry: 16 },
    highlightEnd: { x: 160, y: 88, rx: 27, ry: 17 },
    arrows: [
      { from: p(96, 66), to: p(92, 38), fadeIn: true },
      { from: p(224, 66), to: p(228, 38), fadeIn: true },
    ],
  },

  lateral_raise: {
    view: "front", facing: 0, cycleMs: 4200,
    labels: ["ถือดัมเบลข้างตัว ศอกงอนิด", "กางแขนขึ้น นำด้วยศอก", "สูงแค่ระดับไหล่ ค้างไว้", "ลดลงช้า ๆ ไม่เหวี่ยง"],
    start: front(),
    end: {
      ...front(),
      head: p(160, 52), neck: p(160, 70),
      shL: p(137, 80), elL: p(102, 88), wrL: p(68, 80),
      shR: p(183, 80), elR: p(218, 88), wrR: p(252, 80),
    },
    highlightStart: { x: 132, y: 82, rx: 13, ry: 13 },
    highlightEnd: { x: 128, y: 84, rx: 15, ry: 14 },
    arrows: [
      { from: p(96, 116), to: p(74, 92), fadeIn: true },
      { from: p(224, 116), to: p(246, 92), fadeIn: true },
    ],
  },

  band_pull_apart: {
    view: "front", facing: 0, cycleMs: 4000,
    labels: ["เหยียดแขนระดับอก จับยางไว้", "กางแขนดึงยางออกจากกัน", "บีบสะบักเข้าหากัน ค้างไว้", "ผ่อนกลับช้า ๆ"],
    start: {
      ...front(),
      shL: p(137, 80), elL: p(130, 98), wrL: p(144, 94),
      shR: p(183, 80), elR: p(190, 98), wrR: p(176, 94),
    },
    end: {
      ...front(),
      shL: p(137, 80), elL: p(102, 94), wrL: p(64, 88),
      shR: p(183, 80), elR: p(218, 94), wrR: p(256, 88),
    },
    highlightStart: { x: 160, y: 94, rx: 24, ry: 14 },
    highlightEnd: { x: 160, y: 92, rx: 26, ry: 15 },
    arrows: [
      { from: p(104, 76), to: p(76, 76), fadeIn: true },
      { from: p(216, 76), to: p(244, 76), fadeIn: true },
    ],
  },

  one_arm_row: {
    view: "side", facing: -1, cycleMs: 4000,
    labels: ["มือยันเก้าอี้ หลังตรงขนานพื้น", "ดึงดัมเบลเฉียงเข้าหาสะโพก", "บีบหลังบน ค้างไว้", "ผ่อนลงช้า ๆ"],
    start: {
      head: p(92, 86), neck: p(112, 94),
      shL: p(124, 98), elL: p(112, 122), wrL: p(102, 132),
      shR: p(132, 102), elR: p(134, 140), wrR: p(136, 178),
      pelvis: p(198, 108),
      hipL: p(202, 112), knL: p(206, 156), anL: p(196, 204), toeL: p(182, 208),
      hipR: p(210, 110), knR: p(240, 150), anR: p(262, 204), toeR: p(248, 208),
    },
    end: {
      head: p(92, 86), neck: p(112, 94),
      shL: p(124, 98), elL: p(112, 122), wrL: p(102, 132),
      shR: p(132, 102), elR: p(172, 116), wrR: p(182, 144),
      pelvis: p(198, 108),
      hipL: p(202, 112), knL: p(206, 156), anL: p(196, 204), toeL: p(182, 208),
      hipR: p(210, 110), knR: p(240, 150), anR: p(262, 204), toeR: p(248, 208),
    },
    highlightStart: { x: 158, y: 100, rx: 20, ry: 12 },
    highlightEnd: { x: 162, y: 98, rx: 21, ry: 13 },
    arrows: [{ from: p(148, 168), to: p(174, 146), fadeIn: true }],
  },

  romanian_deadlift: {
    view: "side", facing: 1, cycleMs: 4600,
    labels: ["ยืนตรง ถือดัมเบลหน้าต้นขา", "พับสะโพก ดันก้นไปข้างหลัง", "หลังตรง ดัมเบลรูดชิดขา ตึงหลังขา", "ขมิบก้น ดันสะโพกกลับยืนตรง"],
    start: {
      ...side(),
      shL: p(162, 78), elL: p(168, 110), wrL: p(172, 140),
      shR: p(154, 78), elR: p(158, 110), wrR: p(162, 140),
    },
    end: {
      head: p(220, 84), neck: p(204, 92),
      shL: p(198, 98), elL: p(200, 130), wrL: p(200, 162),
      shR: p(190, 100), elR: p(190, 132), wrR: p(190, 164),
      pelvis: p(138, 122),
      hipL: p(142, 126), knL: p(162, 166), anL: p(160, 204), toeL: p(176, 208),
      hipR: p(134, 126), knR: p(152, 166), anR: p(148, 204), toeR: p(164, 208),
    },
    highlightStart: { x: 154, y: 148, rx: 10, ry: 16 },
    highlightEnd: { x: 148, y: 146, rx: 11, ry: 17 },
    arrows: [{ from: p(150, 108), to: p(122, 108), fadeIn: true }],
  },

  reverse_lunge: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["ยืนตรง เท้ากว้างเท่าสะโพก", "ก้าวถอยหลัง ย่อลงตรง ๆ", "เข่าหลังเกือบแตะพื้น ตัวตั้งตรง", "ดันส้นเท้าหน้า กลับยืนตรง"],
    start: {
      ...side(),
      shL: p(162, 78), elL: p(148, 106), wrL: p(150, 128),
      shR: p(154, 78), elR: p(142, 106), wrR: p(144, 128),
    },
    end: {
      head: p(164, 56), neck: p(162, 74),
      shL: p(164, 82), elL: p(150, 108), wrL: p(152, 130),
      shR: p(156, 82), elR: p(144, 108), wrR: p(146, 130),
      pelvis: p(152, 140),
      hipL: p(156, 142), knL: p(188, 166), anL: p(188, 204), toeL: p(204, 208),
      hipR: p(146, 142), knR: p(120, 182), anR: p(84, 202), toeR: p(72, 208),
    },
    highlightStart: { x: 156, y: 146, rx: 11, ry: 16 },
    highlightEnd: { x: 168, y: 152, rx: 12, ry: 17 },
    arrows: [{ from: p(112, 196), to: p(84, 196), fadeIn: true }],
  },
};

export const WALK_LABELS: [string, string] = [
  "ก้าวยาว แกว่งแขนสลับขา",
  "หลังตรง เก็บคาง กดไหล่ลง",
];

export const WALK_CYCLE_MS = 1150;

// ---------- timing / interpolation (pure) ----------

export type Phase = "holdStart" | "move" | "holdEnd" | "return";

/** Fraction of one cycle spent in each phase. */
export const PHASE_FRACTIONS: Record<Phase, number> = {
  holdStart: 0.16,
  move: 0.34,
  holdEnd: 0.2,
  return: 0.3,
};

export function easeInOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

/**
 * Map a cycle position (0..1, wraps) to the current phase and the eased
 * pose amount (0 = start pose, 1 = end pose).
 */
export function phaseAt(cycleT: number): { phase: Phase; amount: number } {
  const t = ((cycleT % 1) + 1) % 1;
  const a = PHASE_FRACTIONS.holdStart;
  const b = a + PHASE_FRACTIONS.move;
  const c = b + PHASE_FRACTIONS.holdEnd;
  if (t < a) return { phase: "holdStart", amount: 0 };
  if (t < b) return { phase: "move", amount: easeInOut((t - a) / PHASE_FRACTIONS.move) };
  if (t < c) return { phase: "holdEnd", amount: 1 };
  return { phase: "return", amount: 1 - easeInOut((t - c) / PHASE_FRACTIONS.return) };
}

export function phaseLabel(def: PoseDef, phase: Phase): string {
  switch (phase) {
    case "holdStart": return def.labels[0];
    case "move": return def.labels[1];
    case "holdEnd": return def.labels[2];
    case "return": return def.labels[3];
  }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

export interface PoseFrame {
  joints: Joints;
  extras: Record<string, number>;
  highlight: EllipseSpec;
}

export function interpolatePose(def: PoseDef, amount: number): PoseFrame {
  const t = Math.min(1, Math.max(0, amount));
  const joints = {} as Joints;
  (Object.keys(def.start) as JointName[]).forEach((k) => {
    joints[k] = lerpPt(def.start[k], def.end[k], t);
  });
  const extras: Record<string, number> = {};
  const keys = new Set([
    ...Object.keys(def.extrasStart ?? {}),
    ...Object.keys(def.extrasEnd ?? {}),
  ]);
  keys.forEach((k) => {
    extras[k] = lerp(def.extrasStart?.[k] ?? 0, def.extrasEnd?.[k] ?? 0, t);
  });
  return {
    joints,
    extras,
    highlight: {
      x: lerp(def.highlightStart.x, def.highlightEnd.x, t),
      y: lerp(def.highlightStart.y, def.highlightEnd.y, t),
      rx: lerp(def.highlightStart.rx, def.highlightEnd.rx, t),
      ry: lerp(def.highlightStart.ry, def.highlightEnd.ry, t),
    },
  };
}

/** Procedural brisk-walking gait. cycleT 0..1 = one full stride cycle. */
export function walkFrame(cycleT: number): PoseFrame {
  const t = ((cycleT % 1) + 1) % 1;
  const w = (t + 0.25) * Math.PI * 2;
  const swingL = Math.sin(w);
  const swingR = Math.sin(w + Math.PI);
  const bob = Math.abs(Math.cos(w)) * 3;
  const pelvis = p(158, 126 - bob);
  const leg = (swing: number, hipX: number) => {
    const lift = Math.max(0, Math.cos(w + (swing === swingL ? 0 : Math.PI))) * 14;
    const knee = p(hipX + swing * 26 + 6, 166 - lift * 0.5);
    const ankle = p(hipX + swing * 40, 204 - lift);
    return { knee, ankle, toe: p(ankle.x + 15, ankle.y + 4) };
  };
  const legL = leg(swingL, 160);
  const legR = leg(swingR, 152);
  const arm = (swing: number, shX: number) => {
    const elbow = p(shX - swing * 16 + 4, 108 - bob);
    const wrist = p(elbow.x - swing * 14 + 8, 134 - bob);
    return { elbow, wrist };
  };
  const armL = arm(swingL, 164);
  const armR = arm(swingR, 156);
  return {
    joints: {
      head: p(166, 50 - bob), neck: p(164, 68 - bob),
      shL: p(164, 76 - bob), elL: armL.elbow, wrL: armL.wrist,
      shR: p(156, 76 - bob), elR: armR.elbow, wrR: armR.wrist,
      pelvis,
      hipL: p(160, 128 - bob), knL: legL.knee, anL: legL.ankle, toeL: legL.toe,
      hipR: p(152, 128 - bob), knR: legR.knee, anR: legR.ankle, toeR: legR.toe,
    },
    extras: {},
    highlight: { x: 158, y: 104 - bob, rx: 17, ry: 24 },
  };
}

export function frameFor(id: string, amount: number): PoseFrame {
  if (id === WALK_ID) return walkFrame(amount);
  const def = POSES[id];
  if (!def) throw new Error(`no pose definition for ${id}`);
  return interpolatePose(def, amount);
}

export function cycleMsFor(id: string): number {
  if (id === WALK_ID) return WALK_CYCLE_MS;
  return POSES[id]?.cycleMs ?? 4000;
}
