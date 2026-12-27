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
export const GROUND_Y = 212;

export const STRIDE_SHOE = {
  heelOverhang: 6,
  toeOverhang: 2.6,
  heelSoleDepth: 6.3,
  toeSoleDepth: 6,
} as const;

export function strideSoleY(heelY: number, toeY: number, soleNormalY: number): number {
  return Math.max(
    heelY + soleNormalY * STRIDE_SHOE.heelSoleDepth,
    toeY + soleNormalY * STRIDE_SHOE.toeSoleDepth,
  );
}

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
      head: p(148, 50), neck: p(147, 68),
      shL: p(148, 80), elL: p(178, 80), wrL: p(179, 55),
      shR: p(144, 81), elR: p(174, 81), wrR: p(175, 56),
      pelvis: p(146, 129),
      hipL: p(147, 130), knL: p(160, 167), anL: p(166, 205), toeL: p(185, 208),
      hipR: p(143, 130), knR: p(135, 168), anR: p(125, 205), toeR: p(144, 208),
    },
    end: {
      head: p(159, 50), neck: p(158, 68),
      shL: p(159, 80), elL: p(178, 80), wrL: p(179, 55),
      shR: p(155, 81), elR: p(174, 81), wrR: p(175, 56),
      pelvis: p(156, 129),
      hipL: p(157, 130), knL: p(171, 167), anL: p(166, 205), toeL: p(185, 208),
      hipR: p(153, 130), knR: p(140, 168), anR: p(126, 204), toeR: p(144, 208),
    },
    highlightStart: { x: 156, y: 88, rx: 13, ry: 14 },
    highlightEnd: { x: 167, y: 88, rx: 15, ry: 15 },
    arrows: [{ from: p(108, 104), to: p(136, 104), fadeIn: true }],
  },

  half_kneeling_hip_flexor: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["คุกเข่า ตัวตรง เข่าทั้งคู่ 90°", "ขมิบก้น ม้วนก้นกบ เลื่อนสะโพก", "ตึงหน้าขาข้างที่คุกเข่า", "ผ่อนกลับช้า ๆ"],
    start: {
      head: p(125, 74), neck: p(124, 92),
      shL: p(125, 104), elL: p(133, 133), wrL: p(156, 144),
      shR: p(120, 105), elR: p(128, 134), wrR: p(151, 145),
      pelvis: p(124, 153),
      hipL: p(127, 154), knL: p(167, 154), anL: p(167, 193), toeL: p(186, 196),
      hipR: p(121, 153), knR: p(121, 193), anR: p(83, 193), toeR: p(65, 196),
    },
    end: {
      head: p(139, 75), neck: p(138, 93),
      shL: p(139, 105), elL: p(147, 134), wrL: p(170, 145),
      shR: p(134, 106), elR: p(142, 135), wrR: p(165, 146),
      pelvis: p(138, 154),
      hipL: p(141, 155), knL: p(181, 156), anL: p(167, 193), toeL: p(186, 196),
      hipR: p(135, 155), knR: p(121, 193), anR: p(83, 193), toeR: p(65, 196),
    },
    extrasStart: { pelvicTilt: 0 },
    extrasEnd: { pelvicTilt: 1 },
    highlightStart: { x: 123, y: 167, rx: 11, ry: 16 },
    highlightEnd: { x: 132, y: 169, rx: 13, ry: 18 },
    arrows: [{ from: p(88, 153), to: p(113, 153), fadeIn: true }],
  },

  stomach_vacuum: {
    view: "side", facing: 1, cycleMs: 4600,
    labels: ["ยืนหลังตรง หายใจเข้าลึก", "เป่าลมออก ดึงสะดือเข้าหากระดูกสันหลัง", "ท้องยุบเข้า ค้างไว้", "คลาย หายใจปกติ"],
    start: {
      ...side(),
      elL: p(139, 103), wrL: p(143, 127),
      elR: p(134, 104), wrR: p(138, 128),
    },
    end: {
      ...side(),
      head: p(156, 46), neck: p(155, 64),
      shL: p(155, 76), elL: p(139, 102), wrL: p(143, 126),
      shR: p(150, 77), elR: p(134, 103), wrR: p(138, 127),
    },
    extrasStart: { belly: 17 },
    extrasEnd: { belly: 1 },
    highlightStart: { x: 166, y: 105, rx: 12, ry: 16 },
    highlightEnd: { x: 158, y: 105, rx: 10, ry: 16 },
    arrows: [{ from: p(202, 105), to: p(172, 105), fadeIn: true }],
  },

  dead_bug: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["นอนหงาย แขนชี้เพดาน เข่าตั้ง 90°", "เหยียดแขน–ขาตรงข้ามลงช้า ๆ", "หลังล่างแนบพื้นไว้", "ดึงกลับ แล้วสลับข้าง"],
    start: {
      head: p(74, 188), neck: p(91, 190),
      shL: p(103, 191), elL: p(103, 161), wrL: p(103, 136),
      shR: p(107, 190), elR: p(107, 160), wrR: p(107, 135),
      pelvis: p(152, 191),
      hipL: p(152, 190), knL: p(152, 150), anL: p(190, 150), toeL: p(192, 132),
      hipR: p(157, 190), knR: p(157, 150), anR: p(195, 150), toeR: p(197, 132),
    },
    end: {
      head: p(74, 188), neck: p(91, 190),
      shL: p(103, 191), elL: p(73, 190), wrL: p(48, 189),
      shR: p(107, 190), elR: p(107, 160), wrR: p(107, 135),
      pelvis: p(152, 191),
      hipL: p(152, 190), knL: p(152, 150), anL: p(190, 150), toeL: p(192, 132),
      hipR: p(157, 190), knR: p(197, 186), anR: p(235, 185), toeR: p(237, 167),
    },
    highlightStart: { x: 130, y: 186, rx: 20, ry: 10 },
    highlightEnd: { x: 130, y: 185, rx: 22, ry: 11 },
    arrows: [
      { from: p(92, 134), ctrl: p(62, 140), to: p(45, 174), fadeIn: true },
      { from: p(208, 133), ctrl: p(244, 139), to: p(255, 173), fadeIn: true },
    ],
  },

  glute_bridge: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["นอนชันเข่า แขนข้างลำตัว", "ดันส้นเท้า ยกสะโพกขึ้น", "ไหล่–สะโพก–เข่าเป็นเส้นตรง บีบก้น", "วางสะโพกลงช้า ๆ"],
    start: {
      head: p(72, 188), neck: p(89, 190),
      shL: p(100, 191), elL: p(123, 195), wrL: p(142, 196),
      shR: p(104, 190), elR: p(127, 194), wrR: p(146, 195),
      pelvis: p(149, 191),
      hipL: p(149, 190), knL: p(172, 158), anL: p(188, 193), toeL: p(207, 196),
      hipR: p(153, 190), knR: p(176, 158), anR: p(192, 193), toeR: p(211, 196),
    },
    end: {
      head: p(72, 188), neck: p(89, 190),
      shL: p(100, 191), elL: p(123, 195), wrL: p(142, 196),
      shR: p(104, 190), elR: p(127, 194), wrR: p(146, 195),
      pelvis: p(145, 171),
      hipL: p(145, 171), knL: p(181, 155), anL: p(188, 193), toeL: p(207, 196),
      hipR: p(149, 171), knR: p(185, 155), anR: p(192, 193), toeR: p(211, 196),
    },
    highlightStart: { x: 152, y: 187, rx: 15, ry: 11 },
    highlightEnd: { x: 153, y: 171, rx: 18, ry: 12 },
    arrows: [{ from: p(145, 191), to: p(145, 149), fadeIn: true }],
  },

  posterior_tilt_plank: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["ศอกใต้ไหล่ ตัวเป็นเส้นตรง", "ขมิบก้น ม้วนเชิงกรานเก็บ", "ท้องและก้นเกร็งทั้งแผง", "คลาย แล้วเกร็งใหม่"],
    start: {
      head: p(74, 161), neck: p(91, 164),
      shL: p(104, 166), elL: p(104, 195), wrL: p(129, 196),
      shR: p(109, 165), elR: p(109, 194), wrR: p(134, 195),
      pelvis: p(153, 178),
      hipL: p(153, 178), knL: p(192, 182), anL: p(230, 186), toeL: p(228, 197),
      hipR: p(157, 177), knR: p(196, 181), anR: p(234, 185), toeR: p(232, 196),
    },
    end: {
      head: p(74, 159), neck: p(91, 162),
      shL: p(104, 164), elL: p(104, 195), wrL: p(129, 196),
      shR: p(109, 163), elR: p(109, 194), wrR: p(134, 195),
      pelvis: p(153, 171),
      hipL: p(153, 171), knL: p(192, 179), anL: p(230, 186), toeL: p(228, 197),
      hipR: p(157, 170), knR: p(196, 178), anR: p(234, 185), toeR: p(232, 196),
    },
    extrasStart: { lumbarSag: 1 },
    extrasEnd: { lumbarSag: 0 },
    highlightStart: { x: 145, y: 177, rx: 22, ry: 11 },
    highlightEnd: { x: 145, y: 170, rx: 24, ry: 12 },
    arrows: [{ from: p(157, 191), ctrl: p(145, 183), to: p(151, 171), fadeIn: true }],
  },

  chin_tucks: {
    view: "side", facing: 1, cycleMs: 4200,
    labels: ["ยืนตัวตรง สายตามองตรง", "ดึงคางถอยหลังตรง ๆ ในแนวราบ", "ยืดท้ายทอยขึ้น ค้างไว้", "คลายช้า ๆ"],
    start: {
      head: p(152, 47), neck: p(151, 65),
      shL: p(141, 77), elL: p(166, 92), wrL: p(171, 67),
      shR: p(137, 78), elR: p(137, 108), wrR: p(139, 133),
      pelvis: p(141, 126),
      hipL: p(142, 127), knL: p(143, 167), anL: p(142, 205), toeL: p(161, 208),
      hipR: p(137, 127), knR: p(138, 167), anR: p(137, 205), toeR: p(156, 208),
    },
    end: {
      head: p(141, 45), neck: p(140, 63),
      shL: p(141, 77), elL: p(166, 92), wrL: p(171, 67),
      shR: p(137, 78), elR: p(137, 108), wrR: p(139, 133),
      pelvis: p(141, 126),
      hipL: p(142, 127), knL: p(143, 167), anL: p(142, 205), toeL: p(161, 208),
      hipR: p(137, 127), knR: p(138, 167), anR: p(137, 205), toeR: p(156, 208),
    },
    extrasStart: { chinTuck: 0 },
    extrasEnd: { chinTuck: 1 },
    highlightStart: { x: 147, y: 64, rx: 10, ry: 12 },
    highlightEnd: { x: 140, y: 61, rx: 10, ry: 13 },
    arrows: [
      { from: p(194, 46), to: p(168, 46), fadeIn: true },
      { from: p(141, 27), to: p(141, 10), fadeIn: true },
    ],
  },

  wall_angels: {
    view: "front", facing: 0, cycleMs: 4400,
    labels: ["หลังแนบกำแพง แขนเป็นตัว W", "เลื่อนแขนขึ้นเป็นตัว Y", "หลังมือแนบกำแพง อกเปิด", "ดึงศอกลง บีบสะบัก"],
    start: {
      ...front(),
      shL: p(137, 78), elL: p(111, 92), wrL: p(105, 68),
      shR: p(183, 78), elR: p(209, 92), wrR: p(215, 68),
    },
    end: {
      ...front(),
      shL: p(137, 78), elL: p(115, 58), wrL: p(99, 39),
      shR: p(183, 78), elR: p(205, 58), wrR: p(221, 39),
    },
    highlightStart: { x: 144, y: 86, rx: 14, ry: 14 },
    highlightEnd: { x: 145, y: 83, rx: 15, ry: 15 },
    highlightsStart: [{ x: 176, y: 86, rx: 14, ry: 14 }],
    highlightsEnd: [{ x: 175, y: 83, rx: 15, ry: 15 }],
    arrows: [
      { from: p(88, 78), ctrl: p(78, 58), to: p(84, 37), fadeIn: true },
      { from: p(232, 78), ctrl: p(242, 58), to: p(236, 37), fadeIn: true },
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
      shL: p(137, 77), elL: p(108, 78), wrL: p(83, 81),
      shR: p(183, 77), elR: p(212, 78), wrR: p(237, 81),
    },
    highlightStart: { x: 133, y: 78, rx: 13, ry: 12 },
    highlightEnd: { x: 128, y: 77, rx: 15, ry: 13 },
    highlightsStart: [{ x: 187, y: 78, rx: 13, ry: 12 }],
    highlightsEnd: [{ x: 192, y: 77, rx: 15, ry: 13 }],
    arrows: [
      { from: p(104, 133), ctrl: p(75, 118), to: p(67, 94), fadeIn: true },
      { from: p(216, 133), ctrl: p(245, 118), to: p(253, 94), fadeIn: true },
    ],
  },

  band_pull_apart: {
    view: "front", facing: 0, cycleMs: 4000,
    labels: ["เหยียดแขนระดับอก จับยางไว้", "กางแขนดึงยางออกจากกัน", "บีบสะบักเข้าหากัน ค้างไว้", "ผ่อนกลับช้า ๆ"],
    start: {
      ...front(),
      shL: p(137, 78), elL: p(130, 85), wrL: p(123, 83),
      shR: p(183, 78), elR: p(190, 85), wrR: p(197, 83),
    },
    end: {
      ...front(),
      shL: p(137, 78), elL: p(108, 80), wrL: p(83, 80),
      shR: p(183, 78), elR: p(212, 80), wrR: p(237, 80),
    },
    highlightStart: { x: 145, y: 84, rx: 14, ry: 13 },
    highlightEnd: { x: 146, y: 82, rx: 15, ry: 14 },
    highlightsStart: [{ x: 175, y: 84, rx: 14, ry: 13 }],
    highlightsEnd: [{ x: 174, y: 82, rx: 15, ry: 14 }],
    arrows: [
      { from: p(114, 68), to: p(76, 68), fadeIn: true },
      { from: p(206, 68), to: p(244, 68), fadeIn: true },
    ],
  },

  one_arm_row: {
    view: "side", facing: -1, cycleMs: 4000,
    labels: ["มือยันเก้าอี้ หลังตรงขนานพื้น", "ดึงดัมเบลเฉียงเข้าหาสะโพก", "บีบหลังบน ค้างไว้", "ผ่อนลงช้า ๆ"],
    start: {
      head: p(79, 116), neck: p(96, 118),
      shL: p(112, 120), elL: p(113, 150), wrL: p(114, 175),
      shR: p(108, 119), elR: p(103, 143), wrR: p(99, 164),
      pelvis: p(161, 126),
      hipL: p(163, 128), knL: p(176, 166), anL: p(185, 205), toeL: p(166, 208),
      hipR: p(158, 127), knR: p(147, 162), anR: p(182, 161), toeR: p(196, 164),
    },
    end: {
      head: p(79, 116), neck: p(96, 118),
      shL: p(112, 120), elL: p(140, 110), wrL: p(146, 135),
      shR: p(108, 119), elR: p(103, 143), wrR: p(99, 164),
      pelvis: p(161, 126),
      hipL: p(163, 128), knL: p(176, 166), anL: p(185, 205), toeL: p(166, 208),
      hipR: p(158, 127), knR: p(147, 162), anR: p(182, 161), toeR: p(196, 164),
    },
    highlightStart: { x: 138, y: 123, rx: 20, ry: 11 },
    highlightEnd: { x: 141, y: 120, rx: 22, ry: 12 },
    arrows: [{ from: p(122, 177), ctrl: p(140, 167), to: p(148, 146), fadeIn: true }],
  },

  romanian_deadlift: {
    view: "side", facing: 1, cycleMs: 4600,
    labels: ["ยืนตรง ถือดัมเบลหน้าต้นขา", "พับสะโพก ดันก้นไปข้างหลัง", "หลังตรง ดัมเบลรูดชิดขา ตึงหลังขา", "ขมิบก้น ดันสะโพกกลับยืนตรง"],
    start: {
      head: p(158, 47), neck: p(157, 65),
      shL: p(157, 77), elL: p(162, 107), wrL: p(165, 132),
      shR: p(152, 78), elR: p(157, 108), wrR: p(160, 132),
      pelvis: p(156, 126),
      hipL: p(157, 127), knL: p(159, 167), anL: p(156, 205), toeL: p(175, 208),
      hipR: p(151, 127), knR: p(153, 167), anR: p(149, 205), toeR: p(168, 208),
    },
    end: {
      head: p(204, 100), neck: p(188, 107),
      shL: p(172, 114), elL: p(168, 144), wrL: p(165, 169),
      shR: p(167, 115), elR: p(163, 145), wrR: p(160, 169),
      pelvis: p(127, 134),
      hipL: p(128, 135), knL: p(151, 167), anL: p(156, 205), toeL: p(175, 208),
      hipR: p(123, 135), knR: p(145, 167), anR: p(149, 205), toeR: p(168, 208),
    },
    highlightStart: { x: 150, y: 150, rx: 12, ry: 17 },
    highlightEnd: { x: 134, y: 152, rx: 15, ry: 19 },
    arrows: [
      { from: p(118, 134), to: p(88, 134), fadeIn: true },
      { from: p(186, 132), to: p(186, 172), fadeIn: true },
    ],
  },

  reverse_lunge: {
    view: "side", facing: 1, cycleMs: 4400,
    labels: ["ยืนตรง เท้ากว้างเท่าสะโพก", "ก้าวถอยหลัง ย่อลงตรง ๆ", "เข่าหลังเกือบแตะพื้น ตัวตั้งตรง", "ดันส้นเท้าหน้า กลับยืนตรง"],
    start: {
      head: p(178, 47), neck: p(177, 65),
      shL: p(177, 77), elL: p(165, 104), wrL: p(175, 124),
      shR: p(172, 78), elR: p(160, 105), wrR: p(170, 125),
      pelvis: p(176, 126),
      hipL: p(178, 127), knL: p(180, 167), anL: p(180, 205), toeL: p(199, 208),
      hipR: p(173, 127), knR: p(175, 167), anR: p(173, 205), toeR: p(192, 208),
    },
    end: {
      head: p(144, 85), neck: p(143, 103),
      shL: p(143, 115), elL: p(131, 142), wrL: p(141, 162),
      shR: p(138, 116), elR: p(126, 143), wrR: p(136, 163),
      pelvis: p(142, 164),
      hipL: p(144, 166), knL: p(184, 167), anL: p(180, 205), toeL: p(199, 208),
      hipR: p(139, 162), knR: p(138, 201), anR: p(100, 192), toeR: p(103, 206),
    },
    highlightStart: { x: 176, y: 150, rx: 12, ry: 16 },
    highlightEnd: { x: 160, y: 166, rx: 17, ry: 14 },
    arrows: [{ from: p(118, 118), ctrl: p(106, 138), to: p(106, 164), fadeIn: true }],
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
  const rootHalf = lerpPt(sRoot, eRoot, 0.5);
  const midHalf = lerpPt(sMid, eMid, 0.5);
  const l1Half = lerp(dist(sRoot, sMid), dist(eRoot, eMid), 0.5);
  const midPlanted =
    dist(sMid, eMid) <= 2.5 &&
    dist(sRoot, eRoot) > 1.5 &&
    (!endPlanted || Math.abs(dist(rootHalf, midHalf) - l1Half) <= Math.max(2.5, l1Half * 0.06));
  if (midPlanted) {
    // e.g. kneeling rear leg or doorway forearm where mid & end joints stay anchored
    return { mid: lerpPt(sMid, eMid, t), end: lerpPt(sEnd, eEnd, t) };
  }
  const floorStep = dist(sEnd, eEnd) > 20 && sEnd.y >= 195 && eEnd.y >= 180;
  if (endPlanted || floorStep) {
    const end = floorStep
      ? { x: lerp(sEnd.x, eEnd.x, t), y: lerp(sEnd.y, eEnd.y, t) - Math.sin(t * Math.PI) * 7 }
      : lerpPt(sEnd, eEnd, t);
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

  const legFK = (phase: number, hipX: number) => {
    const s = Math.sin(phase); // +1 forward stride, -1 trailing push-off
    const c = Math.cos(phase); // +1 swing mid-pass, -1 stance mid-support
    // Thigh swings forward (+0.44 rad) and back (-0.36 rad) from straight down (PI/2)
    const hipSwing = s * 0.40 + 0.04;
    const thighAng = Math.PI / 2 - hipSwing;
    // Knee always bends backward (>= 0.09 rad), flexing deepest during mid-swing
    const kneeFlex = 0.09 + Math.max(0, c) * 0.56 + Math.max(0, -s) * 0.18;
    const shinAng = thighAng + kneeFlex;

    const kn = p(hipX + Math.cos(thighAng) * 40, Math.sin(thighAng) * 40);
    const an = p(kn.x + Math.cos(shinAng) * 38, kn.y + Math.sin(shinAng) * 38);
    const footPitch = 0.105 - 0.235 * s;
    const forwardX = Math.cos(footPitch);
    const forwardY = Math.sin(footPitch);
    const toe = p(an.x + forwardX * 19, an.y + forwardY * 19);
    const soleY = strideSoleY(
      an.y - forwardY * STRIDE_SHOE.heelOverhang,
      toe.y + forwardY * STRIDE_SHOE.toeOverhang,
      forwardX,
    );
    return { kn, an, toe, soleY };
  };

  const legL = legFK(w, 160);
  const legR = legFK(w + Math.PI, 154);
  // Set stance height from the lower outsole while preserving both leg lengths.
  const hipY = GROUND_Y - Math.max(legL.soleY, legR.soleY);
  const placeLegJoint = ({ x, y }: Pt) => p(x, y + hipY);
  const pelvis = p(158, hipY - 1);
  const shY = hipY - 49;

  const armFK = (phase: number, shX: number) => {
    // Swings opposite to same-side leg (when s > 0 leg forward, arm swings back)
    const s = Math.sin(phase);
    const upperAng = Math.PI / 2 + s * 0.44;
    const el = p(shX + Math.cos(upperAng) * 30, shY + Math.sin(upperAng) * 30);
    // Crisp ~90-degree bent elbow forward for Zone 2 brisk walking
    const foreAng = upperAng - (1.48 - s * 0.12);
    const wr = p(el.x + Math.cos(foreAng) * 25, el.y + Math.sin(foreAng) * 25);
    return { el, wr };
  };

  const armL = armFK(w, 160);
  const armR = armFK(w + Math.PI, 154);

  const highlight: EllipseSpec = { x: 158, y: hipY - 27.2, rx: 15, ry: 24 };
  return {
    joints: {
      head: p(161, shY - 30), neck: p(160, shY - 12),
      shL: p(160, shY), elL: armL.el, wrL: armL.wr,
      shR: p(154, shY + 1), elR: armR.el, wrR: armR.wr,
      pelvis,
      hipL: p(160, hipY), knL: placeLegJoint(legL.kn), anL: placeLegJoint(legL.an), toeL: placeLegJoint(legL.toe),
      hipR: p(154, hipY), knR: placeLegJoint(legR.kn), anR: placeLegJoint(legR.an), toeR: placeLegJoint(legR.toe),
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
