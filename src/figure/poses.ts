// Pure pose/keyframe data + kinematics (polar limb arcs + 2-bone planted IK)
// for the animated SVG exercise demonstrations. Zero react-native imports:
// the same data drives ExerciseFigure.tsx and scripts/contact-sheet.mjs.
//
// Canvas is 320x240, floor line at y=212, yoga mat top at y=200.
// Standardized 7.5-head athletic proportions:
//   torso ~49px, upper arm ~30px, forearm ~25px, thigh ~40px, shin ~38px.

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
  /** extra numeric channels interpolated with the pose (e.g. belly, lumbarSag) */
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
const dist = (a: Pt, b: Pt): number => Math.hypot(b.x - a.x, b.y - a.y);

/** Standing, side view, facing right. Far limbs (R) subtly offset behind. */
function side(): Joints {
  return {
    head: p(156, 47), neck: p(155, 65),
    shL: p(155, 77), elL: p(156, 107), wrL: p(158, 132),
    shR: p(150, 78), elR: p(151, 108), wrR: p(153, 132),
    pelvis: p(154, 126),
    hipL: p(155, 127), knL: p(157, 167), anL: p(154, 205), toeL: p(173, 208),
    hipR: p(149, 127), knR: p(150, 167), anR: p(146, 205), toeR: p(165, 208),
  };
}

/** Standing, front view, athletic V-taper proportions. */
function front(): Joints {
  return {
    head: p(160, 47), neck: p(160, 65),
    shL: p(137, 77), elL: p(126, 104), wrL: p(122, 129),
    shR: p(183, 77), elR: p(194, 104), wrR: p(198, 129),
    pelvis: p(160, 126),
    hipL: p(148, 128), knL: p(147, 167), anL: p(146, 205), toeL: p(142, 209),
    hipR: p(172, 128), knR: p(173, 167), anR: p(174, 205), toeR: p(178, 209),
  };
}

export const POSES: Record<string, PoseDef> = {
  doorway_chest_stretch: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["แนบแขนกับวงกบ ศอกระดับไหล่", "ก้าวเท้า โน้มตัวไปข้างหน้า", "ตึงหน้าอก หายใจช้า ๆ", "ถอยกลับช้า ๆ"],
    start: {
      head: p(145, 49), neck: p(144, 67),
      shL: p(146, 79), elL: p(176, 80), wrL: p(178, 55),
      shR: p(140, 80), elR: p(171, 81), wrR: p(174, 56),
      pelvis: p(142, 128),
      hipL: p(145, 130), knL: p(163, 166), anL: p(166, 204), toeL: p(185, 208),
      hipR: p(138, 130), knR: p(124, 167), anR: p(110, 203), toeR: p(128, 208),
    },
    end: {
      head: p(163, 52), neck: p(160, 69),
      shL: p(161, 81), elL: p(176, 81), wrL: p(178, 56),
      shR: p(155, 82), elR: p(171, 82), wrR: p(174, 57),
      pelvis: p(155, 130),
      hipL: p(158, 132), knL: p(177, 167), anL: p(166, 204), toeL: p(185, 208),
      hipR: p(151, 132), knR: p(131, 166), anR: p(110, 201), toeR: p(126, 208),
    },
    highlightStart: { x: 158, y: 92, rx: 14, ry: 15 },
    highlightEnd: { x: 170, y: 93, rx: 16, ry: 16 },
    arrows: [{ from: p(128, 108), ctrl: p(146, 101), to: p(164, 108), fadeIn: true }],
  },

  half_kneeling_hip_flexor: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["คุกเข่า ตัวตรง เข่าทั้งคู่ 90°", "ขมิบก้น ม้วนก้นกบ เลื่อนสะโพก", "ตึงหน้าขาข้างที่คุกเข่า", "ผ่อนกลับช้า ๆ"],
    start: {
      head: p(128, 69), neck: p(127, 87),
      shL: p(128, 99), elL: p(142, 126), wrL: p(162, 140),
      shR: p(122, 100), elR: p(136, 127), wrR: p(156, 141),
      pelvis: p(126, 148),
      hipL: p(129, 150), knL: p(169, 151), anL: p(170, 190), toeL: p(189, 195),
      hipR: p(122, 150), knR: p(121, 190), anR: p(83, 192), toeR: p(69, 190),
    },
    end: {
      head: p(146, 72), neck: p(145, 90),
      shL: p(146, 102), elL: p(159, 129), wrL: p(178, 143),
      shR: p(140, 103), elR: p(153, 130), wrR: p(172, 144),
      pelvis: p(144, 152),
      hipL: p(147, 154), knL: p(187, 156), anL: p(170, 190), toeL: p(189, 195),
      hipR: p(140, 154), knR: p(121, 190), anR: p(83, 192), toeR: p(69, 190),
    },
    highlightStart: { x: 124, y: 165, rx: 12, ry: 16 },
    highlightEnd: { x: 136, y: 168, rx: 13, ry: 17 },
    arrows: [{ from: p(96, 145), ctrl: p(114, 138), to: p(132, 147), fadeIn: true }],
  },

  stomach_vacuum: {
    view: "side", facing: 1, cycleMs: 4600,
    labels: ["ยืนหลังตรง หายใจเข้าลึก", "เป่าลมออก ดึงสะดือเข้าหากระดูกสันหลัง", "ท้องยุบเข้า ค้างไว้", "คลาย หายใจปกติ"],
    start: {
      ...side(),
      elL: p(141, 103), wrL: p(148, 126),
      elR: p(136, 104), wrR: p(143, 127),
    },
    end: {
      ...side(),
      head: p(155, 45), neck: p(154, 63),
      shL: p(154, 76), elL: p(140, 102), wrL: p(147, 125),
      shR: p(149, 77), elR: p(135, 103), wrR: p(142, 126),
    },
    extrasStart: { belly: 17 },
    extrasEnd: { belly: 1 },
    highlightStart: { x: 168, y: 106, rx: 13, ry: 16 },
    highlightEnd: { x: 158, y: 106, rx: 10, ry: 15 },
    arrows: [{ from: p(204, 106), to: p(172, 106), fadeIn: true }],
  },

  dead_bug: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["นอนหงาย แขนชี้เพดาน เข่าตั้ง 90°", "เหยียดแขน–ขาตรงข้ามลงช้า ๆ", "หลังล่างแนบพื้นไว้", "ดึงกลับ แล้วสลับข้าง"],
    start: {
      head: p(74, 187), neck: p(91, 190),
      shL: p(103, 191), elL: p(103, 161), wrL: p(103, 136),
      shR: p(108, 190), elR: p(108, 160), wrR: p(108, 135),
      pelvis: p(153, 191),
      hipL: p(153, 190), knL: p(154, 150), anL: p(192, 150), toeL: p(198, 135),
      hipR: p(158, 191), knR: p(160, 151), anR: p(198, 151), toeR: p(204, 136),
    },
    end: {
      head: p(74, 187), neck: p(91, 190),
      shL: p(103, 191), elL: p(74, 184), wrL: p(49, 184),
      shR: p(108, 190), elR: p(108, 160), wrR: p(108, 135),
      pelvis: p(153, 191),
      hipL: p(153, 190), knL: p(154, 150), anL: p(192, 150), toeL: p(198, 135),
      hipR: p(158, 191), knR: p(198, 188), anR: p(236, 187), toeR: p(245, 174),
    },
    highlightStart: { x: 132, y: 186, rx: 20, ry: 10 },
    highlightEnd: { x: 132, y: 185, rx: 22, ry: 11 },
    arrows: [
      { from: p(92, 134), ctrl: p(64, 136), to: p(46, 168), fadeIn: true },
      { from: p(214, 152), ctrl: p(238, 156), to: p(252, 180), fadeIn: true },
    ],
  },

  glute_bridge: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["นอนชันเข่า แขนข้างลำตัว", "ดันส้นเท้า ยกสะโพกขึ้น", "ไหล่–สะโพก–เข่าเป็นเส้นตรง บีบก้น", "วางสะโพกลงช้า ๆ"],
    start: {
      head: p(74, 187), neck: p(91, 190),
      shL: p(103, 191), elL: p(129, 194), wrL: p(154, 195),
      shR: p(107, 190), elR: p(133, 193), wrR: p(158, 194),
      pelvis: p(152, 191),
      hipL: p(152, 190), knL: p(177, 159), anL: p(198, 193), toeL: p(216, 196),
      hipR: p(157, 191), knR: p(182, 160), anR: p(203, 193), toeR: p(221, 196),
    },
    end: {
      head: p(74, 187), neck: p(91, 190),
      shL: p(103, 191), elL: p(129, 194), wrL: p(154, 195),
      shR: p(107, 190), elR: p(133, 193), wrR: p(158, 194),
      pelvis: p(148, 172),
      hipL: p(148, 172), knL: p(185, 156), anL: p(198, 193), toeL: p(216, 196),
      hipR: p(153, 173), knR: p(190, 157), anR: p(203, 193), toeR: p(221, 196),
    },
    highlightStart: { x: 155, y: 187, rx: 16, ry: 11 },
    highlightEnd: { x: 158, y: 169, rx: 19, ry: 12 },
    arrows: [{ from: p(148, 190), to: p(148, 158), fadeIn: true }],
  },

  posterior_tilt_plank: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["ศอกใต้ไหล่ ตัวเป็นเส้นตรง", "ขมิบก้น ม้วนเชิงกรานเก็บ", "ท้องและก้นเกร็งทั้งแผง", "คลาย แล้วเกร็งใหม่"],
    start: {
      head: p(77, 160), neck: p(93, 163),
      shL: p(104, 165), elL: p(104, 194), wrL: p(131, 195),
      shR: p(110, 164), elR: p(110, 193), wrR: p(137, 194),
      pelvis: p(153, 179),
      hipL: p(153, 179), knL: p(192, 184), anL: p(230, 189), toeL: p(238, 196),
      hipR: p(158, 178), knR: p(197, 183), anR: p(235, 188), toeR: p(243, 196),
    },
    end: {
      head: p(75, 157), neck: p(92, 160),
      shL: p(104, 162), elL: p(104, 194), wrL: p(131, 195),
      shR: p(110, 161), elR: p(110, 193), wrR: p(137, 194),
      pelvis: p(153, 172),
      hipL: p(153, 172), knL: p(192, 181), anL: p(230, 189), toeL: p(238, 196),
      hipR: p(158, 171), knR: p(197, 180), anR: p(235, 188), toeR: p(243, 196),
    },
    extrasStart: { lumbarSag: 1 },
    extrasEnd: { lumbarSag: 0 },
    highlightStart: { x: 146, y: 178, rx: 22, ry: 11 },
    highlightEnd: { x: 146, y: 171, rx: 24, ry: 12 },
    arrows: [{ from: p(154, 192), ctrl: p(145, 182), to: p(154, 170), fadeIn: true }],
  },

  chin_tucks: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["ยืนตัวตรง สายตามองตรง", "ดึงคางถอยหลังตรง ๆ ในแนวราบ", "ยืดท้ายทอยขึ้น ค้างไว้", "คลายช้า ๆ"],
    start: {
      head: p(156, 48), neck: p(145, 65),
      shL: p(141, 77), elL: p(165, 92), wrL: p(174, 68),
      shR: p(136, 78), elR: p(136, 108), wrR: p(138, 133),
      pelvis: p(141, 126),
      hipL: p(142, 127), knL: p(143, 167), anL: p(141, 205), toeL: p(160, 208),
      hipR: p(136, 127), knR: p(137, 167), anR: p(135, 205), toeR: p(154, 208),
    },
    end: {
      head: p(142, 45), neck: p(141, 64),
      shL: p(140, 77), elL: p(165, 92), wrL: p(174, 68),
      shR: p(135, 78), elR: p(136, 108), wrR: p(138, 133),
      pelvis: p(141, 126),
      hipL: p(142, 127), knL: p(143, 167), anL: p(141, 205), toeL: p(160, 208),
      hipR: p(136, 127), knR: p(137, 167), anR: p(135, 205), toeR: p(154, 208),
    },
    highlightStart: { x: 150, y: 65, rx: 11, ry: 12 },
    highlightEnd: { x: 141, y: 62, rx: 11, ry: 13 },
    arrows: [
      { from: p(198, 50), to: p(172, 50), fadeIn: true },
      { from: p(142, 28), to: p(142, 11), fadeIn: true },
    ],
  },

  wall_angels: {
    view: "front", facing: 0, cycleMs: 4400,
    labels: ["หลังแนบกำแพง แขนเป็นตัว W", "เลื่อนแขนขึ้นเป็นตัว Y", "หลังมือแนบกำแพง อกเปิด", "ดึงศอกลง บีบสะบัก"],
    start: {
      ...front(),
      shL: p(137, 78), elL: p(111, 90), wrL: p(105, 66),
      shR: p(183, 78), elR: p(209, 90), wrR: p(215, 66),
    },
    end: {
      ...front(),
      shL: p(137, 77), elL: p(114, 59), wrL: p(97, 41),
      shR: p(183, 77), elR: p(206, 59), wrR: p(223, 41),
    },
    highlightStart: { x: 137, y: 86, rx: 15, ry: 14 },
    highlightEnd: { x: 137, y: 82, rx: 16, ry: 15 },
    highlightsStart: [{ x: 183, y: 86, rx: 15, ry: 14 }],
    highlightsEnd: [{ x: 183, y: 82, rx: 16, ry: 15 }],
    arrows: [
      { from: p(90, 74), ctrl: p(80, 56), to: p(84, 36), fadeIn: true },
      { from: p(230, 74), ctrl: p(240, 56), to: p(236, 36), fadeIn: true },
    ],
  },

  lateral_raise: {
    view: "front", facing: 0, cycleMs: 4200,
    labels: ["ถือดัมเบลข้างตัว ศอกงอนิด", "กางแขนขึ้น นำด้วยศอก", "สูงแค่ระดับไหล่ ค้างไว้", "ลดลงช้า ๆ ไม่เหวี่ยง"],
    start: {
      ...front(),
      shL: p(137, 77), elL: p(126, 104), wrL: p(122, 129),
      shR: p(183, 77), elR: p(194, 104), wrR: p(198, 129),
    },
    end: {
      ...front(),
      shL: p(137, 77), elL: p(108, 81), wrL: p(83, 79),
      shR: p(183, 77), elR: p(212, 81), wrR: p(237, 79),
    },
    highlightStart: { x: 133, y: 78, rx: 13, ry: 12 },
    highlightEnd: { x: 130, y: 78, rx: 15, ry: 13 },
    highlightsStart: [{ x: 187, y: 78, rx: 13, ry: 12 }],
    highlightsEnd: [{ x: 190, y: 78, rx: 15, ry: 13 }],
    arrows: [
      { from: p(106, 126), ctrl: p(86, 110), to: p(76, 90), fadeIn: true },
      { from: p(214, 126), ctrl: p(234, 110), to: p(244, 90), fadeIn: true },
    ],
  },

  band_pull_apart: {
    view: "front", facing: 0, cycleMs: 4000,
    labels: ["เหยียดแขนระดับอก จับยางไว้", "กางแขนดึงยางออกจากกัน", "บีบสะบักเข้าหากัน ค้างไว้", "ผ่อนกลับช้า ๆ"],
    start: {
      ...front(),
      shL: p(137, 78), elL: p(128, 86), wrL: p(134, 83),
      shR: p(183, 78), elR: p(192, 86), wrR: p(186, 83),
    },
    end: {
      ...front(),
      shL: p(137, 78), elL: p(108, 81), wrL: p(83, 81),
      shR: p(183, 78), elR: p(212, 81), wrR: p(237, 81),
    },
    highlightStart: { x: 137, y: 84, rx: 15, ry: 13 },
    highlightEnd: { x: 137, y: 82, rx: 16, ry: 14 },
    highlightsStart: [{ x: 183, y: 84, rx: 15, ry: 13 }],
    highlightsEnd: [{ x: 183, y: 82, rx: 16, ry: 14 }],
    arrows: [
      { from: p(118, 69), to: p(78, 69), fadeIn: true },
      { from: p(202, 69), to: p(242, 69), fadeIn: true },
    ],
  },

  one_arm_row: {
    view: "side", facing: -1, cycleMs: 4000,
    labels: ["มือยันเก้าอี้ หลังตรงขนานพื้น", "ดึงดัมเบลเฉียงเข้าหาสะโพก", "บีบหลังบน ค้างไว้", "ผ่อนลงช้า ๆ"],
    start: {
      head: p(82, 106), neck: p(98, 113),
      shL: p(112, 117), elL: p(113, 147), wrL: p(114, 172),
      shR: p(107, 117), elR: p(103, 143), wrR: p(100, 165),
      pelvis: p(160, 129),
      hipL: p(162, 130), knL: p(178, 167), anL: p(191, 204), toeL: p(173, 208),
      hipR: p(157, 130), knR: p(149, 161), anR: p(185, 162), toeR: p(191, 173),
    },
    end: {
      head: p(82, 106), neck: p(98, 113),
      shL: p(112, 117), elL: p(141, 108), wrL: p(146, 133),
      shR: p(107, 117), elR: p(103, 143), wrR: p(100, 165),
      pelvis: p(160, 129),
      hipL: p(162, 130), knL: p(178, 167), anL: p(191, 204), toeL: p(173, 208),
      hipR: p(157, 130), knR: p(149, 161), anR: p(185, 162), toeR: p(191, 173),
    },
    highlightStart: { x: 138, y: 121, rx: 20, ry: 11 },
    highlightEnd: { x: 141, y: 119, rx: 22, ry: 12 },
    arrows: [{ from: p(122, 170), ctrl: p(138, 160), to: p(146, 142), fadeIn: true }],
  },

  romanian_deadlift: {
    view: "side", facing: 1, cycleMs: 4600,
    labels: ["ยืนตรง ถือดัมเบลหน้าต้นขา", "พับสะโพก ดันก้นไปข้างหลัง", "หลังตรง ดัมเบลรูดชิดขา ตึงหลังขา", "ขมิบก้น ดันสะโพกกลับยืนตรง"],
    start: {
      ...side(),
      shL: p(155, 77), elL: p(161, 106), wrL: p(164, 131),
      shR: p(150, 78), elR: p(156, 107), wrR: p(159, 131),
    },
    end: {
      head: p(194, 92), neck: p(179, 102),
      shL: p(164, 110), elL: p(164, 140), wrL: p(164, 165),
      shR: p(159, 111), elR: p(159, 141), wrR: p(159, 165),
      pelvis: p(123, 138),
      hipL: p(124, 139), knL: p(152, 167), anL: p(154, 205), toeL: p(173, 208),
      hipR: p(119, 139), knR: p(147, 167), anR: p(146, 205), toeR: p(165, 208),
    },
    highlightStart: { x: 148, y: 150, rx: 12, ry: 17 },
    highlightEnd: { x: 132, y: 155, rx: 15, ry: 19 },
    arrows: [
      { from: p(126, 128), to: p(94, 128), fadeIn: true },
      { from: p(184, 134), to: p(184, 164), fadeIn: true },
    ],
  },

  reverse_lunge: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["ยืนตรง เท้ากว้างเท่าสะโพก", "ก้าวถอยหลัง ย่อลงตรง ๆ", "เข่าหลังเกือบแตะพื้น ตัวตั้งตรง", "ดันส้นเท้าหน้า กลับยืนตรง"],
    start: {
      head: p(176, 47), neck: p(175, 65),
      shL: p(175, 77), elL: p(163, 104), wrL: p(173, 125),
      shR: p(170, 78), elR: p(158, 105), wrR: p(168, 126),
      pelvis: p(174, 126),
      hipL: p(176, 127), knL: p(179, 167), anL: p(178, 205), toeL: p(197, 208),
      hipR: p(170, 127), knR: p(172, 167), anR: p(170, 205), toeR: p(189, 208),
    },
    end: {
      head: p(142, 85), neck: p(141, 103),
      shL: p(141, 115), elL: p(130, 142), wrL: p(142, 160),
      shR: p(136, 116), elR: p(125, 143), wrR: p(137, 161),
      pelvis: p(139, 164),
      hipL: p(140, 165), knL: p(180, 167), anL: p(178, 205), toeL: p(197, 208),
      hipR: p(135, 165), knR: p(132, 200), anR: p(95, 196), toeR: p(111, 208),
    },
    highlightStart: { x: 174, y: 150, rx: 12, ry: 16 },
    highlightEnd: { x: 156, y: 167, rx: 16, ry: 14 },
    arrows: [{ from: p(148, 194), ctrl: p(126, 182), to: p(104, 194), fadeIn: true }],
  },
};

export const WALK_LABELS: [string, string] = [
  "ก้าวถี่พอดี แกว่งแขน 90° สลับขา",
  "ล็อกความสูง หลังตรง เก็บคาง กดไหล่",
];

export const WALK_CYCLE_MS = 1100;

// ---------- timing / kinematics / interpolation (pure) ----------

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

function shortestAngleDiff(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Polar parent-relative segment interpolation: rotates along a smooth circular
 * arc while preserving bone length across t in (0, 1).
 */
function lerpPolar(
  parent: Pt,
  sParent: Pt, sChild: Pt,
  eParent: Pt, eChild: Pt,
  t: number,
): Pt {
  const r0 = dist(sParent, sChild);
  const r1 = dist(eParent, eChild);
  const a0 = Math.atan2(sChild.y - sParent.y, sChild.x - sParent.x);
  const a1 = Math.atan2(eChild.y - eParent.y, eChild.x - eParent.x);
  const r = lerp(r0, r1, t);
  const a = a0 + shortestAngleDiff(a0, a1) * t;
  return { x: parent.x + Math.cos(a) * r, y: parent.y + Math.sin(a) * r };
}

/** Analytical 2-bone IK solver for planted limbs (keeps feet/hands locked without drift). */
function solveTwoBoneIK(root: Pt, target: Pt, l1: number, l2: number, bendSign: 1 | -1): Pt {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawD = Math.hypot(dx, dy);
  const minD = Math.abs(l1 - l2) + 0.5;
  const maxD = l1 + l2 - 0.1;
  const d = Math.max(minD, Math.min(maxD, rawD || 1));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = rawD > 1e-4 ? dx / rawD : 1;
  const uy = rawD > 1e-4 ? dy / rawD : 0;
  return {
    x: root.x + ux * a - uy * h * bendSign,
    y: root.y + uy * a + ux * h * bendSign,
  };
}

function bendSignFromPose(root: Pt, midPt: Pt, endPt: Pt): 1 | -1 {
  const cross = (endPt.x - root.x) * (midPt.y - root.y) - (endPt.y - root.y) * (midPt.x - root.x);
  return cross >= 0 ? 1 : -1;
}

function interpolateChain(
  root: Pt,
  sRoot: Pt, sMid: Pt, sEnd: Pt,
  eRoot: Pt, eMid: Pt, eEnd: Pt,
  t: number,
): { mid: Pt; end: Pt } {
  const endPlanted = dist(sEnd, eEnd) <= 2.5 && dist(sRoot, eRoot) > 1.5;
  const midPlanted = dist(sMid, eMid) <= 2.5 && dist(sRoot, eRoot) > 1.5;
  if (midPlanted) {
    // e.g. kneeling rear leg where knee and ankle both rest stationary on the mat
    return { mid: lerpPt(sMid, eMid, t), end: lerpPt(sEnd, eEnd, t) };
  }
  if (endPlanted) {
    const end = lerpPt(sEnd, eEnd, t);
    const l1 = lerp(dist(sRoot, sMid), dist(eRoot, eMid), t);
    const l2 = lerp(dist(sMid, sEnd), dist(eMid, eEnd), t);
    // Pick bend sign from whichever endpoint has clearer elbow/knee flexion
    const crossStart = Math.abs((sEnd.x - sRoot.x) * (sMid.y - sRoot.y) - (sEnd.y - sRoot.y) * (sMid.x - sRoot.x));
    const crossEnd = Math.abs((eEnd.x - eRoot.x) * (eMid.y - eRoot.y) - (eEnd.y - eRoot.y) * (eMid.x - eRoot.x));
    const sign = crossEnd >= crossStart
      ? bendSignFromPose(eRoot, eMid, eEnd)
      : bendSignFromPose(sRoot, sMid, sEnd);
    return { mid: solveTwoBoneIK(root, end, l1, l2, sign), end };
  }
  const mid = lerpPolar(root, sRoot, sMid, eRoot, eMid, t);
  const end = lerpPolar(mid, sMid, sEnd, eMid, eEnd, t);
  return { mid, end };
}

export interface PoseFrame {
  joints: Joints;
  extras: Record<string, number>;
  highlight: EllipseSpec;
  highlights: EllipseSpec[];
}

export function interpolatePose(def: PoseDef, amount: number): PoseFrame {
  const t = Math.min(1, Math.max(0, amount));
  const s = def.start;
  const e = def.end;
  let joints: Joints;

  if (t === 0) {
    joints = { ...s };
  } else if (t === 1) {
    joints = { ...e };
  } else {
    const head = lerpPt(s.head, e.head, t);
    const neck = lerpPt(s.neck, e.neck, t);
    const pelvis = lerpPt(s.pelvis, e.pelvis, t);
    const shL = lerpPt(s.shL, e.shL, t);
    const shR = lerpPt(s.shR, e.shR, t);
    const hipL = lerpPt(s.hipL, e.hipL, t);
    const hipR = lerpPt(s.hipR, e.hipR, t);

    const armL = interpolateChain(shL, s.shL, s.elL, s.wrL, e.shL, e.elL, e.wrL, t);
    const armR = interpolateChain(shR, s.shR, s.elR, s.wrR, e.shR, e.elR, e.wrR, t);
    const legL = interpolateChain(hipL, s.hipL, s.knL, s.anL, e.hipL, e.knL, e.anL, t);
    const legR = interpolateChain(hipR, s.hipR, s.knR, s.anR, e.hipR, e.knR, e.anR, t);

    const toeL = dist(s.toeL, e.toeL) <= 2.5
      ? lerpPt(s.toeL, e.toeL, t)
      : lerpPolar(legL.end, s.anL, s.toeL, e.anL, e.toeL, t);
    const toeR = dist(s.toeR, e.toeR) <= 2.5
      ? lerpPt(s.toeR, e.toeR, t)
      : lerpPolar(legR.end, s.anR, s.toeR, e.anR, e.toeR, t);

    joints = {
      head, neck, pelvis, shL, shR, hipL, hipR,
      elL: armL.mid, wrL: armL.end,
      elR: armR.mid, wrR: armR.end,
      knL: legL.mid, anL: legL.end, toeL,
      knR: legR.mid, anR: legR.end, toeR,
    };
  }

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

/**
 * Procedural brisk-walking gait using forward kinematics (constant bone lengths:
 * thigh=40, shin=38, upperArm=30, forearm=25). cycleT 0..1 = one full stride.
 */
export function walkFrame(cycleT: number): PoseFrame {
  const t = ((cycleT % 1) + 1) % 1;
  const w = (t + 0.25) * Math.PI * 2;
  const bob = Math.abs(Math.cos(w)) * 3.0;

  const hipY = 128 - bob;
  const pelvis = p(158, hipY - 1);
  const shY = hipY - 49;

  const legFK = (phase: number, hipX: number) => {
    const s = Math.sin(phase); // +1 forward stride, -1 trailing push-off
    const c = Math.cos(phase); // +1 swing mid-pass, -1 stance mid-support
    // Thigh swings forward (+0.44 rad) and back (-0.36 rad) from straight down (PI/2)
    const hipSwing = s * 0.40 + 0.04;
    const thighAng = Math.PI / 2 - hipSwing;
    // Knee always bends backward (>= 0.08 rad), flexing deepest during mid-swing
    const kneeFlex = 0.09 + Math.max(0, c) * 0.56 + Math.max(0, -s) * 0.18;
    const shinAng = thighAng + kneeFlex;

    const kn = p(hipX + Math.cos(thighAng) * 40, hipY + Math.sin(thighAng) * 40);
    const anRaw = p(kn.x + Math.cos(shinAng) * 38, kn.y + Math.sin(shinAng) * 38);
    // Keep foot cleanly at or above floor level (y <= 205)
    const an = p(anRaw.x, Math.min(205, anRaw.y));
    const footPitch = s > 0.2 ? -0.14 * s : s < -0.2 ? 0.34 * (-s) : 0.06;
    const toe = p(an.x + Math.cos(footPitch) * 19, Math.min(209, an.y + Math.sin(footPitch) * 19));
    return { kn, an, toe };
  };

  const legL = legFK(w, 160);
  const legR = legFK(w + Math.PI, 154);

  const armFK = (phase: number, shX: number) => {
    // Swings opposite to same-side leg (when s > 0 leg forward, arm swings back)
    const s = Math.sin(phase);
    const upperAng = Math.PI / 2 + s * 0.44;
    const el = p(shX + Math.cos(upperAng) * 30, shY + Math.sin(upperAng) * 30);
    // Crisp ~90-degree bent elbow forward for Zone 2 brisk walking
    const foreAng = upperAng - (1.42 - s * 0.16);
    const wr = p(el.x + Math.cos(foreAng) * 25, el.y + Math.sin(foreAng) * 25);
    return { el, wr };
  };

  const armL = armFK(w, 160);
  const armR = armFK(w + Math.PI, 154);

  const highlight: EllipseSpec = { x: 158, y: 102 - bob, rx: 15, ry: 24 };
  return {
    joints: {
      head: p(161, shY - 30), neck: p(160, shY - 12),
      shL: p(160, shY), elL: armL.el, wrL: armL.wr,
      shR: p(154, shY + 1), elR: armR.el, wrR: armR.wr,
      pelvis,
      hipL: p(160, hipY), knL: legL.kn, anL: legL.an, toeL: legL.toe,
      hipR: p(154, hipY), knR: legR.kn, anR: legR.an, toeR: legR.toe,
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
