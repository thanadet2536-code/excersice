import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle, Defs, Ellipse, Line, LinearGradient, Path, RadialGradient, Rect, Stop,
} from "react-native-svg";
import {
  POSES, WALK_ID, WALK_LABELS, cycleMsFor, phaseAt, phaseLabel,
} from "../figure/poses";
import { buildScene, buildSceneDefs } from "../figure/scene";
import type { DefSpec, Prim } from "../figure/scene";
import { withThaiFonts } from "../theme";
import type { AppColors } from "../theme";

// Animated SVG demonstration for one exercise (or brisk walking).
//
// Motion: a single requestAnimationFrame clock drives cycle position; the
// pure phaseAt() maps it to hold -> move (eased) -> hold -> return, and
// buildScene() interpolates every joint, so movement is continuous rather
// than a two-frame swap. The scene is ~45 primitives, so re-rendering this
// small subtree each frame is cheap and keeps pause/resume exact (the clock
// accumulates elapsed time instead of restarting the loop).
// Respects the OS reduced-motion setting by showing the end pose statically.

export interface ExerciseFigureProps {
  exerciseId: string;
  colors: AppColors;
  /** optional dark mode override (otherwise inferred cleanly from colors.bg) */
  isDark?: boolean;
  height?: number;
  /** show the Thai phase label under the figure */
  showLabel?: boolean;
  /** show a pause/play button for the animation (detail view) */
  showControls?: boolean;
  /** external pause (e.g. WalkPlayer paused, LivePlayer paused) */
  paused?: boolean;
}

function isDarkHex(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 128;
}

function DefView({ def }: { def: DefSpec }) {
  if (def.k === "linear") {
    return (
      <LinearGradient id={def.id} x1={def.x1} y1={def.y1} x2={def.x2} y2={def.y2}>
        {def.stops.map((st, idx) => (
          <Stop key={idx} offset={st.offset} stopColor={st.color} stopOpacity={st.opacity ?? 1} />
        ))}
      </LinearGradient>
    );
  }
  return (
    <RadialGradient
      id={def.id}
      cx={def.cx}
      cy={def.cy}
      r={def.r}
      fx={def.fx ?? def.cx}
      fy={def.fy ?? def.cy}
    >
      {def.stops.map((st, idx) => (
        <Stop key={idx} offset={st.offset} stopColor={st.color} stopOpacity={st.opacity ?? 1} />
      ))}
    </RadialGradient>
  );
}

function PrimView({ prim }: { prim: Prim }) {
  switch (prim.k) {
    case "line":
      return (
        <Line
          x1={prim.x1} y1={prim.y1} x2={prim.x2} y2={prim.y2}
          stroke={prim.stroke} strokeWidth={prim.w}
          strokeLinecap={prim.cap ?? "round"}
          strokeDasharray={prim.dash} opacity={prim.opacity}
        />
      );
    case "circle":
      return (
        <Circle
          cx={prim.cx} cy={prim.cy} r={prim.r} fill={prim.fill}
          stroke={prim.stroke} strokeWidth={prim.sw} opacity={prim.opacity}
        />
      );
    case "ellipse":
      return (
        <Ellipse
          cx={prim.cx} cy={prim.cy} rx={prim.rx} ry={prim.ry} fill={prim.fill}
          stroke={prim.stroke} strokeWidth={prim.sw} opacity={prim.opacity}
        />
      );
    case "rect":
      return (
        <Rect
          x={prim.x} y={prim.y} width={prim.w} height={prim.h} rx={prim.rx}
          fill={prim.fill} stroke={prim.stroke} strokeWidth={prim.sw} opacity={prim.opacity}
        />
      );
    case "path":
      return (
        <Path
          d={prim.d} fill={prim.fill} stroke={prim.stroke} strokeWidth={prim.w}
          strokeLinecap="round" strokeLinejoin={prim.join ?? "round"}
          strokeDasharray={prim.dash} opacity={prim.opacity}
        />
      );
  }
}

export function ExerciseFigure({
  exerciseId,
  colors,
  isDark,
  height = 220,
  showLabel = true,
  showControls = false,
  paused = false,
}: ExerciseFigureProps) {
  const [cycleT, setCycleT] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const elapsedRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);
  const isPaused = paused || userPaused || reduceMotion;
  const cycleMs = cycleMsFor(exerciseId);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => { if (active) setReduceMotion(v); })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { active = false; sub.remove(); };
  }, []);

  useEffect(() => {
    elapsedRef.current = 0;
    lastTsRef.current = null;
    setCycleT(0);
  }, [exerciseId]);

  useEffect(() => {
    if (isPaused) {
      lastTsRef.current = null;
      return;
    }
    let raf = 0;
    const tick = (ts: number) => {
      if (lastTsRef.current !== null) {
        elapsedRef.current += ts - lastTsRef.current;
      }
      lastTsRef.current = ts;
      setCycleT((elapsedRef.current % cycleMs) / cycleMs);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPaused, cycleMs, exerciseId]);

  const isWalk = exerciseId === WALK_ID;
  const { phase, amount } = isWalk
    ? { phase: "move" as const, amount: cycleT }
    : phaseAt(cycleT);
  const shownAmount = reduceMotion ? (isWalk ? 0 : 1) : amount;
  const label = isWalk
    ? WALK_LABELS[cycleT < 0.5 ? 0 : 1]
    : POSES[exerciseId]
      ? phaseLabel(POSES[exerciseId], reduceMotion ? "holdEnd" : phase)
      : "";
  const darkMode = isDark ?? isDarkHex(colors.bg);
  const defs = useMemo(() => buildSceneDefs({ dark: darkMode }), [darkMode]);
  const prims = buildScene(exerciseId, shownAmount, { dark: darkMode });
  const width = (height * 320) / 240;

  return (
    <View style={styles.wrap}>
      <View style={[styles.stage, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
        <Svg width={width} height={height} viewBox="0 0 320 240">
          <Defs>
            {defs.map((def) => (
              <DefView key={def.id} def={def} />
            ))}
          </Defs>
          {prims.map((prim, i) => (
            <PrimView key={i} prim={prim} />
          ))}
        </Svg>
        {showControls && (
          <Pressable
            onPress={() => setUserPaused((v) => !v)}
            style={[styles.pauseBtn, { backgroundColor: colors.card, borderColor: colors.line }]}
            accessibilityLabel={userPaused ? "เล่นภาพเคลื่อนไหวต่อ" : "หยุดภาพเคลื่อนไหว"}
          >
            <Ionicons name={userPaused ? "play" : "pause"} size={18} color={colors.brandInk} />
            <Text style={[styles.pauseText, { color: colors.brandInk }]}>
              {userPaused ? "เล่นภาพ" : "หยุดภาพ"}
            </Text>
          </Pressable>
        )}
      </View>
      {showLabel && label ? (
        <View style={[styles.labelPill, { backgroundColor: colors.mint }]}>
          <Ionicons name="body-outline" size={15} color={colors.deep} />
          <Text style={[styles.labelText, { color: colors.deep }]}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create(withThaiFonts({
  wrap: { alignItems: "center", gap: 8 },
  stage: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  pauseBtn: {
    position: "absolute",
    right: 10,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 40,
  },
  pauseText: { fontSize: 13.5, fontWeight: "800" },
  labelPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  labelText: { fontSize: 14.5, fontWeight: "800" },
}));
