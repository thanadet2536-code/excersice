// Pure pose/keyframe data + interpolation for the animated SVG exercise
// demonstrations. No react-native imports: the same data drives the app
// renderer (src/components/ExerciseFigure.tsx) and the contact-sheet
// script (scripts/contact-sheet.mjs), so what we QC is what ships.
//
// Canvas is 320x240, floor line at y=212, yoga mat top at y=200.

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
  /** optional quadratic bezier control point for curved motion guides */
  ctrl?: Pt;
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
  /** optional additional bilateral highlight ellipses */
  highlightsStart?: EllipseSpec[];
  highlightsEnd?: EllipseSpec[];
  arrows: ArrowSpec[];
}

export const WALK_ID = "walk_zone2";

const p = (x: number, y: number): Pt => ({ x, y });

/** Standing, side view, facing right. Far limbs (R) slightly offset behind. */
function side(): Joints {
  return {
    head: p(160, 46), neck: p(159, 64),
    shL: p(160, 76), elL: p(162, 108), wrL: p(164, 138),
    shR: p(154, 77), elR: p(155, 109), wrR: p(157, 138),
    pelvis: p(158, 124),
    hipL: p(160, 126), knL: p(162, 166), anL: p(160, 206), toeL: p(178, 208),
    hipR: p(153, 126), knR: p(152, 166), anR: p(148, 206), toeR: p(166, 208),
  };
}

/** Standing, front view, symmetrical. */
function front(): Joints {
  return {
    head: p(160, 45), neck: p(160, 64),
    shL: p(134, 78), elL: p(122, 110), wrL: p(116, 140),
    shR: p(186, 78), elR: p(198, 110), wrR: p(204, 140),
    pelvis: p(160, 124),
    hipL: p(148, 126), knL: p(146, 166), anL: p(145, 206), toeL: p(142, 210),
    hipR: p(172, 126), knR: p(174, 166), anR: p(175, 206), toeR: p(178, 210),
  };
}

export const POSES: Record<string, PoseDef> = {
  doorway_chest_stretch: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["แนบแขนกับวงกบ ศอกระดับไหล่", "ก้าวเท้า โน้มตัวไปข้างหน้า", "ตึงหน้าอก หายใจช้า ๆ", "ถอยกลับช้า ๆ"],
    start: {
      head: p(144, 48), neck: p(143, 66),
      shL: p(146, 78), elL: p(194, 80), wrL: p(197, 48),
      shR: p(138, 79), elR: p(186, 82), wrR: p(194, 50),
      pelvis: p(140, 126),
      hipL: p(144, 128), knL: p(166, 166), anL: p(174, 206), toeL: p(192, 208),
      hipR: p(136, 128), knR: p(122, 166), anR: p(106, 206), toeR: p(124, 208),
    },
    end: {
      head: p(168, 52), neck: p(165, 69),
      shL: p(167, 81), elL: p(197, 82), wrL: p(197, 48),
      shR: p(159, 82), elR: p(190, 84), wrR: p(194, 50),
      pelvis: p(156, 128),
      hipL: p(160, 130), knL: p(180, 166), anL: p(176, 206), toeL: p(194, 208),
      hipR: p(152, 130), knR: p(130, 166), anR: p(106, 206), toeR: p(122, 208),
    },
    highlightStart: { x: 162, y: 92, rx: 14, ry: 16 },
    highlightEnd: { x: 179, y: 94, rx: 15, ry: 17 },
    arrows: [{ from: p(142, 108), ctrl: p(160, 100), to: p(178, 108), fadeIn: true }],
  },

  half_kneeling_hip_flexor: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["คุกเข่า ตัวตรง เข่าทั้งคู่ 90°", "ขมิบก้น ม้วนก้นกบ เลื่อนสะโพก", "ตึงหน้าขาข้างที่คุกเข่า", "ผ่อนกลับช้า ๆ"],
    start: {
      head: p(126, 62), neck: p(125, 80),
      shL: p(126, 92), elL: p(140, 120), wrL: p(160, 136),
      shR: p(118, 93), elR: p(132, 122), wrR: p(152, 138),
      pelvis: p(124, 142),
      hipL: p(128, 144), knL: p(184, 146), anL: p(186, 194), toeL: p(204, 196),
      hipR: p(120, 144), knR: p(120, 192), anR: p(76, 194), toeR: p(60, 190),
    },
    end: {
      head: p(146, 64), neck: p(145, 82),
      shL: p(146, 94), elL: p(158, 122), wrL: p(176, 138),
      shR: p(138, 95), elR: p(150, 124), wrR: p(168, 140),
      pelvis: p(144, 146),
      hipL: p(148, 148), knL: p(198, 148), anL: p(188, 194), toeL: p(206, 196),
      hipR: p(140, 148), knR: p(122, 192), anR: p(76, 194), toeR: p(60, 190),
    },
    highlightStart: { x: 122, y: 162, rx: 11, ry: 16 },
    highlightEnd: { x: 138, y: 164, rx: 12, ry: 17 },
    arrows: [{ from: p(96, 140), ctrl: p(114, 132), to: p(132, 142), fadeIn: true }],
  },

  stomach_vacuum: {
    view: "side", facing: 1, cycleMs: 4600,
    labels: ["ยืนหลังตรง หายใจเข้าลึก", "เป่าลมออก ดึงสะดือเข้าหากระดูกสันหลัง", "ท้องยุบเข้า ค้างไว้", "คลาย หายใจปกติ"],
    start: {
      ...side(),
      head: p(156, 46), neck: p(155, 64),
      shL: p(155, 76), elL: p(138, 102), wrL: p(148, 124),
      shR: p(149, 77), elR: p(132, 103), wrR: p(142, 125),
      pelvis: p(155, 124),
      hipL: p(157, 126), knL: p(160, 166), anL: p(158, 206), toeL: p(176, 208),
      hipR: p(150, 126), knR: p(149, 166), anR: p(146, 206), toeR: p(164, 208),
    },
    end: {
      ...side(),
      head: p(155, 44), neck: p(154, 62),
      shL: p(154, 74), elL: p(137, 100), wrL: p(147, 122),
      shR: p(148, 75), elR: p(131, 101), wrR: p(141, 123),
      pelvis: p(155, 124),
      hipL: p(157, 126), knL: p(160, 166), anL: p(158, 206), toeL: p(176, 208),
      hipR: p(150, 126), knR: p(149, 166), anR: p(146, 206), toeR: p(164, 208),
    },
    extrasStart: { belly: 18 },
    extrasEnd: { belly: 2 },
    highlightStart: { x: 170, y: 106, rx: 12, ry: 16 },
    highlightEnd: { x: 158, y: 106, rx: 9, ry: 15 },
    arrows: [{ from: p(206, 106), to: p(174, 106), fadeIn: true }],
  },

  dead_bug: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["นอนหงาย แขนชี้เพดาน เข่าตั้ง 90°", "เหยียดแขน–ขาตรงข้ามลงช้า ๆ", "หลังล่างแนบพื้นไว้", "ดึงกลับ แล้วสลับข้าง"],
    start: {
      head: p(66, 180), neck: p(84, 186),
      shL: p(96, 188), elL: p(98, 154), wrL: p(98, 122),
      shR: p(104, 186), elR: p(108, 152), wrR: p(108, 120),
      pelvis: p(158, 189),
      hipL: p(160, 187), knL: p(164, 146), anL: p(206, 146), toeL: p(214, 134),
      hipR: p(168, 189), knR: p(174, 148), anR: p(214, 150), toeR: p(222, 138),
    },
    end: {
      head: p(66, 180), neck: p(84, 186),
      shL: p(96, 188), elL: p(64, 174), wrL: p(34, 176),
      shR: p(104, 186), elR: p(108, 152), wrR: p(108, 120),
      pelvis: p(158, 189),
      hipL: p(160, 187), knL: p(164, 146), anL: p(206, 146), toeL: p(214, 134),
      hipR: p(168, 189), knR: p(216, 184), anR: p(260, 188), toeR: p(272, 178),
    },
    highlightStart: { x: 132, y: 184, rx: 20, ry: 11 },
    highlightEnd: { x: 132, y: 183, rx: 21, ry: 12 },
    arrows: [
      { from: p(88, 126), ctrl: p(60, 126), to: p(42, 158), fadeIn: true },
      { from: p(226, 150), ctrl: p(254, 152), to: p(268, 178), fadeIn: true },
    ],
  },

  glute_bridge: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["นอนชันเข่า แขนข้างลำตัว", "ดันส้นเท้า ยกสะโพกขึ้น", "ไหล่–สะโพก–เข่าเป็นเส้นตรง บีบก้น", "วางสะโพกลงช้า ๆ"],
    start: {
      head: p(66, 182), neck: p(84, 188),
      shL: p(96, 189), elL: p(122, 195), wrL: p(152, 195),
      shR: p(102, 188), elR: p(128, 194), wrR: p(158, 194),
      pelvis: p(154, 191),
      hipL: p(156, 189), knL: p(202, 138), anL: p(214, 193), toeL: p(230, 196),
      hipR: p(164, 191), knR: p(210, 142), anR: p(222, 193), toeR: p(238, 196),
    },
    end: {
      head: p(66, 182), neck: p(84, 188),
      shL: p(96, 189), elL: p(122, 195), wrL: p(152, 195),
      shR: p(102, 188), elR: p(128, 194), wrR: p(158, 194),
      pelvis: p(152, 160),
      hipL: p(154, 158), knL: p(206, 134), anL: p(214, 193), toeL: p(230, 196),
      hipR: p(162, 160), knR: p(214, 138), anR: p(222, 193), toeR: p(238, 196),
    },
    highlightStart: { x: 158, y: 186, rx: 16, ry: 12 },
    highlightEnd: { x: 162, y: 158, rx: 18, ry: 13 },
    arrows: [{ from: p(148, 186), to: p(148, 154), fadeIn: true }],
  },

  posterior_tilt_plank: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["ศอกใต้ไหล่ ตัวเป็นเส้นตรง", "ขมิบก้น ม้วนเชิงกรานเก็บ", "ท้องและก้นเกร็งทั้งแผง", "คลาย แล้วเกร็งใหม่"],
    start: {
      head: p(76, 144), neck: p(95, 146),
      shL: p(104, 150), elL: p(104, 193), wrL: p(140, 195),
      shR: p(112, 149), elR: p(114, 192), wrR: p(148, 194),
      pelvis: p(188, 180),
      hipL: p(190, 181), knL: p(234, 186), anL: p(274, 192), toeL: p(286, 196),
      hipR: p(196, 180), knR: p(240, 185), anR: p(280, 191), toeR: p(292, 196),
    },
    end: {
      head: p(74, 140), neck: p(94, 143),
      shL: p(104, 148), elL: p(104, 193), wrL: p(140, 195),
      shR: p(112, 147), elR: p(114, 192), wrR: p(148, 194),
      pelvis: p(188, 168),
      hipL: p(190, 169), knL: p(232, 180), anL: p(274, 192), toeL: p(286, 196),
      hipR: p(196, 168), knR: p(238, 179), anR: p(280, 191), toeR: p(292, 196),
    },
    highlightStart: { x: 176, y: 178, rx: 22, ry: 12 },
    highlightEnd: { x: 176, y: 165, rx: 24, ry: 12 },
    arrows: [{ from: p(188, 194), ctrl: p(178, 180), to: p(188, 166), fadeIn: true }],
  },

  chin_tucks: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["ยืนตัวตรง สายตามองตรง", "ดึงคางถอยหลังตรง ๆ ในแนวราบ", "ยืดท้ายทอยขึ้น ค้างไว้", "คลายช้า ๆ"],
    start: {
      ...side(),
      head: p(172, 50), neck: p(154, 68),
      shL: p(148, 80), elL: p(148, 112), wrL: p(152, 140),
      shR: p(142, 81), elR: p(142, 113), wrR: p(146, 140),
      pelvis: p(146, 126),
      hipL: p(148, 128), knL: p(150, 166), anL: p(148, 206), toeL: p(166, 208),
      hipR: p(142, 128), knR: p(141, 166), anR: p(138, 206), toeR: p(156, 208),
    },
    end: {
      ...side(),
      head: p(148, 46), neck: p(147, 64),
      shL: p(146, 78), elL: p(148, 110), wrL: p(150, 138),
      shR: p(140, 79), elR: p(142, 111), wrR: p(144, 138),
      pelvis: p(146, 126),
      hipL: p(148, 128), knL: p(150, 166), anL: p(148, 206), toeL: p(166, 208),
      hipR: p(142, 128), knR: p(141, 166), anR: p(138, 206), toeR: p(156, 208),
    },
    highlightStart: { x: 162, y: 66, rx: 12, ry: 13 },
    highlightEnd: { x: 147, y: 62, rx: 12, ry: 14 },
    arrows: [
      { from: p(206, 52), to: p(176, 52), fadeIn: true },
      { from: p(148, 28), to: p(148, 10), fadeIn: true },
    ],
  },

  wall_angels: {
    view: "front", facing: 0, cycleMs: 4400,
    labels: ["หลังแนบกำแพง แขนเป็นตัว W", "เลื่อนแขนขึ้นเป็นตัว Y", "หลังมือแนบกำแพง อกเปิด", "ดึงศอกลง บีบสะบัก"],
    start: {
      ...front(),
      shL: p(134, 80), elL: p(100, 102), wrL: p(94, 68),
      shR: p(186, 80), elR: p(220, 102), wrR: p(226, 68),
    },
    end: {
      ...front(),
      shL: p(134, 78), elL: p(106, 54), wrL: p(86, 28),
      shR: p(186, 78), elR: p(214, 54), wrR: p(234, 28),
    },
    highlightStart: { x: 136, y: 88, rx: 15, ry: 15 },
    highlightEnd: { x: 136, y: 84, rx: 16, ry: 15 },
    highlightsStart: [{ x: 184, y: 88, rx: 15, ry: 15 }],
    highlightsEnd: [{ x: 184, y: 84, rx: 16, ry: 15 }],
    arrows: [
      { from: p(82, 74), ctrl: p(72, 54), to: p(74, 34), fadeIn: true },
      { from: p(238, 74), ctrl: p(248, 54), to: p(246, 34), fadeIn: true },
    ],
  },

  lateral_raise: {
    view: "front", facing: 0, cycleMs: 4200,
    labels: ["ถือดัมเบลข้างตัว ศอกงอนิด", "กางแขนขึ้น นำด้วยศอก", "สูงแค่ระดับไหล่ ค้างไว้", "ลดลงช้า ๆ ไม่เหวี่ยง"],
    start: {
      ...front(),
      elL: p(120, 108), wrL: p(114, 138),
      elR: p(200, 108), wrR: p(206, 138),
    },
    end: {
      ...front(),
      shL: p(134, 78), elL: p(96, 84), wrL: p(60, 78),
      shR: p(186, 78), elR: p(224, 84), wrR: p(260, 78),
    },
    highlightStart: { x: 129, y: 80, rx: 13, ry: 12 },
    highlightEnd: { x: 126, y: 80, rx: 15, ry: 13 },
    highlightsStart: [{ x: 191, y: 80, rx: 13, ry: 12 }],
    highlightsEnd: [{ x: 194, y: 80, rx: 15, ry: 13 }],
    arrows: [
      { from: p(100, 132), ctrl: p(78, 114), to: p(66, 92), fadeIn: true },
      { from: p(220, 132), ctrl: p(242, 114), to: p(254, 92), fadeIn: true },
    ],
  },

  band_pull_apart: {
    view: "front", facing: 0, cycleMs: 4000,
    labels: ["เหยียดแขนระดับอก จับยางไว้", "กางแขนดึงยางออกจากกัน", "บีบสะบักเข้าหากัน ค้างไว้", "ผ่อนกลับช้า ๆ"],
    start: {
      ...front(),
      shL: p(134, 80), elL: p(130, 96), wrL: p(136, 92),
      shR: p(186, 80), elR: p(190, 96), wrR: p(184, 92),
    },
    end: {
      ...front(),
      shL: p(134, 80), elL: p(98, 90), wrL: p(62, 88),
      shR: p(186, 80), elR: p(222, 90), wrR: p(258, 88),
    },
    highlightStart: { x: 136, y: 86, rx: 15, ry: 13 },
    highlightEnd: { x: 136, y: 84, rx: 16, ry: 14 },
    highlightsStart: [{ x: 184, y: 86, rx: 15, ry: 13 }],
    highlightsEnd: [{ x: 184, y: 84, rx: 16, ry: 14 }],
    arrows: [
      { from: p(114, 72), to: p(72, 72), fadeIn: true },
      { from: p(206, 72), to: p(248, 72), fadeIn: true },
    ],
  },

  one_arm_row: {
    view: "side", facing: -1, cycleMs: 4000,
    labels: ["มือยันเก้าอี้ หลังตรงขนานพื้น", "ดึงดัมเบลเฉียงเข้าหาสะโพก", "บีบหลังบน ค้างไว้", "ผ่อนลงช้า ๆ"],
    start: {
      head: p(88, 78), neck: p(108, 84),
      shL: p(122, 90), elL: p(126, 132), wrL: p(128, 174),
      shR: p(114, 92), elR: p(108, 112), wrR: p(102, 128),
      pelvis: p(186, 98),
      hipL: p(190, 100), knL: p(222, 152), anL: p(244, 206), toeL: p(226, 208),
      hipR: p(182, 100), knR: p(150, 123), anR: p(188, 124), toeR: p(198, 132),
    },
    end: {
      head: p(88, 78), neck: p(108, 84),
      shL: p(122, 90), elL: p(164, 112), wrL: p(168, 152),
      shR: p(114, 92), elR: p(108, 112), wrR: p(102, 128),
      pelvis: p(186, 98),
      hipL: p(190, 100), knL: p(222, 152), anL: p(244, 206), toeL: p(226, 208),
      hipR: p(182, 100), knR: p(150, 123), anR: p(188, 124), toeR: p(198, 132),
    },
    highlightStart: { x: 152, y: 92, rx: 22, ry: 12 },
    highlightEnd: { x: 156, y: 90, rx: 24, ry: 13 },
    arrows: [{ from: p(140, 172), ctrl: p(156, 168), to: p(166, 156), fadeIn: true }],
  },

  romanian_deadlift: {
    view: "side", facing: 1, cycleMs: 4600,
    labels: ["ยืนตรง ถือดัมเบลหน้าต้นขา", "พับสะโพก ดันก้นไปข้างหลัง", "หลังตรง ดัมเบลรูดชิดขา ตึงหลังขา", "ขมิบก้น ดันสะโพกกลับยืนตรง"],
    start: {
      ...side(),
      shL: p(160, 76), elL: p(168, 108), wrL: p(172, 140),
      shR: p(154, 77), elR: p(162, 109), wrR: p(166, 140),
    },
    end: {
      head: p(218, 76), neck: p(202, 84),
      shL: p(188, 92), elL: p(188, 126), wrL: p(188, 162),
      shR: p(182, 93), elR: p(182, 127), wrR: p(182, 162),
      pelvis: p(126, 124),
      hipL: p(130, 126), knL: p(152, 166), anL: p(152, 206), toeL: p(170, 208),
      hipR: p(124, 126), knR: p(146, 166), anR: p(144, 206), toeR: p(162, 208),
    },
    highlightStart: { x: 150, y: 152, rx: 12, ry: 18 },
    highlightEnd: { x: 136, y: 150, rx: 13, ry: 20 },
    arrows: [
      { from: p(134, 114), to: p(98, 114), fadeIn: true },
      { from: p(208, 126), to: p(208, 158), fadeIn: true },
    ],
  },

  reverse_lunge: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["ยืนตรง เท้ากว้างเท่าสะโพก", "ก้าวถอยหลัง ย่อลงตรง ๆ", "เข่าหลังเกือบแตะพื้น ตัวตั้งตรง", "ดันส้นเท้าหน้า กลับยืนตรง"],
    start: {
      ...side(),
      shL: p(162, 76), elL: p(148, 102), wrL: p(158, 122),
      shR: p(156, 77), elR: p(142, 103), wrR: p(152, 123),
      pelvis: p(164, 124),
      hipL: p(166, 126), knL: p(168, 166), anL: p(166, 206), toeL: p(184, 208),
      hipR: p(158, 126), knR: p(158, 166), anR: p(154, 206), toeR: p(172, 208),
    },
    end: {
      head: p(158, 66), neck: p(157, 84),
      shL: p(156, 98), elL: p(142, 122), wrL: p(152, 142),
      shR: p(150, 99), elR: p(136, 123), wrR: p(146, 143),
      pelvis: p(154, 146),
      hipL: p(158, 148), knL: p(196, 152), anL: p(196, 206), toeL: p(214, 208),
      hipR: p(150, 148), knR: p(134, 198), anR: p(92, 194), toeR: p(100, 209),
    },
    highlightStart: { x: 162, y: 152, rx: 12, ry: 17 },
    highlightEnd: { x: 178, y: 154, rx: 14, ry: 18 },
    arrows: [{ from: p(138, 190), ctrl: p(114, 178), to: p(96, 190), fadeIn: true }],
  },
};

export const WALK_LABELS: [string, string] = [
  "ก้าวถี่พอดี แกว่งแขน 90° สลับขา",
  "ล็อกความสูง หลังตรง เก็บคาง กดไหล่",
];

export const WALK_CYCLE_MS = 1100;

// ---------- timing / interpolation (pure) ----------

export type Phase = "holdStart" | "move" | "holdEnd" | "return";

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
  highlights: EllipseSpec[];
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
  const lerpEll = (a: EllipseSpec, b: EllipseSpec): EllipseSpec => ({
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    rx: lerp(a.rx, b.rx, t),
    ry: lerp(a.ry, b.ry, t),
  });
  const highlight = lerpEll(def.highlightStart, def.highlightEnd);
  const extraH = (def.highlightsStart ?? []).map((a, i) =>
    lerpEll(a, (def.highlightsEnd ?? [])[i] ?? a),
  );
  return {
    joints,
    extras,
    highlight,
    highlights: [highlight, ...extraH],
  };
}

/** Procedural brisk-walking gait. cycleT 0..1 = one full stride cycle. */
export function walkFrame(cycleT: number): PoseFrame {
  const t = ((cycleT % 1) + 1) % 1;
  const w = (t + 0.25) * Math.PI * 2;
  const swingL = Math.sin(w);
  const swingR = Math.sin(w + Math.PI);
  const bob = Math.abs(Math.cos(w)) * 3.2;
  const pelvis = p(160, 124 - bob);
  const leg = (swing: number, hipX: number, phaseOffset: number) => {
    const lift = Math.max(0, Math.cos(w + phaseOffset)) * 12;
    const knee = p(hipX + swing * 22 + 5, 164 - lift * 0.5);
    const ankle = p(hipX + swing * 38, 205 - lift);
    const toePitch = swing < 0 ? 5 : 2;
    return { knee, ankle, toe: p(ankle.x + 17, ankle.y + toePitch) };
  };
  const legL = leg(swingL, 162, 0);
  const legR = leg(swingR, 155, Math.PI);
  const arm = (swing: number, shX: number) => {
    // 90-degree bent elbow brisk-walk swing opposite to same-side leg
    const elbow = p(shX - swing * 18, 106 - bob);
    const wrist = p(elbow.x + 21 - swing * 6, 98 - bob - swing * 5);
    return { elbow, wrist };
  };
  const armL = arm(swingL, 162);
  const armR = arm(swingR, 155);
  const highlight: EllipseSpec = { x: 160, y: 100 - bob, rx: 16, ry: 26 };
  return {
    joints: {
      head: p(164, 45 - bob), neck: p(163, 63 - bob),
      shL: p(162, 76 - bob), elL: armL.elbow, wrL: armL.wrist,
      shR: p(155, 77 - bob), elR: armR.elbow, wrR: armR.wrist,
      pelvis,
      hipL: p(162, 126 - bob), knL: legL.knee, anL: legL.ankle, toeL: legL.toe,
      hipR: p(155, 126 - bob), knR: legR.knee, anR: legR.ankle, toeR: legR.toe,
    },
    extras: { strideT: t },
    highlight,
    highlights: [highlight],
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
