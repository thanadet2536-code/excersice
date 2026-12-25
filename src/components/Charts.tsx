import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import { formatThaiShortDate } from "../domain.ts";
import type { BodyLog, SessionLog } from "../domain.ts";
import { thaiFont, withThaiFonts } from "../theme.ts";
import type { AppColors } from "../theme.ts";

export function WalkBarChart({
  walks,
  targetMin,
  colors,
}: {
  walks: SessionLog[];
  targetMin: number;
  colors: AppColors;
}) {
  const recent = walks.slice(0, 8);
  const maxVal = Math.max(targetMin, 1, ...recent.map((w) => w.walkMinutes ?? 0));

  if (recent.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
        <Ionicons name="walk-outline" size={28} color={colors.muted} />
        <Text style={[styles.emptyTitle, { color: colors.inkSoft }]}>ยังไม่มีบันทึกการเดิน</Text>
        <Text style={[styles.emptySub, { color: colors.muted }]}>
          เริ่มเดินเร็ว Zone 2 ครั้งแรก แล้วกราฟจะแสดงที่นี่
        </Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.legendRow}>
        <Text style={[styles.legendText, { color: colors.muted }]}>เป้าปัจจุบัน {targetMin} นาที</Text>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.green }]} />
          <Text style={[styles.legendText, { color: colors.muted }]}>ถึงเป้า</Text>
        </View>
      </View>
      {recent.map((w) => {
        const mins = w.walkMinutes ?? 0;
        const pct = Math.max(4, Math.min(100, (mins / maxVal) * 100));
        const targetPct = Math.max(0, Math.min(100, (targetMin / maxVal) * 100));
        const hitTarget = mins >= targetMin;
        return (
          <View key={w.id} style={styles.barRow}>
            <Text style={[styles.barDate, { color: colors.inkSoft }]} numberOfLines={1}>
              {formatThaiShortDate(w.date)}
            </Text>
            <View style={[styles.barTrack, { backgroundColor: colors.track }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${pct}%`,
                    backgroundColor: hitTarget ? colors.green : colors.teal,
                  },
                ]}
              />
              {targetMin > 0 && targetPct > 0 && targetPct <= 100 && (
                <View
                  style={[
                    styles.targetTick,
                    {
                      left: `${targetPct}%`,
                      backgroundColor: colors.inkSoft,
                    },
                  ]}
                />
              )}
            </View>
            <View style={styles.barValueWrap}>
              <Text style={[styles.barValue, { color: hitTarget ? colors.green : colors.ink }]}>
                {mins} น.
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function BodyTrendChart({
  bodyLogs,
  metric,
  colors,
}: {
  bodyLogs: BodyLog[];
  metric: "waist" | "weight";
  colors: AppColors;
}) {
  const [chartWidth, setChartWidth] = useState(280);
  const points = bodyLogs
    .filter((b) => (metric === "waist" ? typeof b.waistCm === "number" : typeof b.weightKg === "number"))
    .slice(0, 10)
    .reverse();

  const unit = metric === "waist" ? "ซม." : "กก.";
  const lineColor = metric === "waist" ? colors.teal : colors.blue;

  if (points.length < 2) {
    return (
      <View style={[styles.emptyCompact, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
        <Ionicons name="analytics-outline" size={20} color={colors.muted} />
        <Text style={[styles.emptySub, { color: colors.muted, flex: 1 }]}>
          บันทึกอย่างน้อย 2 ครั้ง เพื่อแสดงกราฟแนวโน้ม{metric === "waist" ? "รอบเอว" : "น้ำหนัก"}
        </Text>
      </View>
    );
  }

  const values = points.map((p) => (metric === "waist" ? p.waistCm ?? 0 : p.weightKg ?? 0));
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const pad = rawMax === rawMin ? 1 : (rawMax - rawMin) * 0.2;
  const minVal = rawMin - pad;
  const maxVal = rawMax + pad;
  const span = Math.max(0.1, maxVal - minVal);

  const height = 132;
  const padX = 14;
  const padTop = 18;
  const padBottom = 22;
  const innerW = Math.max(10, chartWidth - padX * 2);
  const innerH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const val = values[idx];
    const x = padX + (points.length === 1 ? innerW / 2 : (idx / (points.length - 1)) * innerW);
    const y = padTop + (1 - (val - minVal) / span) * innerH;
    return { x, y, val, date: pt.date };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 40 && w !== chartWidth) setChartWidth(w);
  };

  return (
    <View onLayout={onLayout} style={styles.trendWrap}>
      <View style={styles.trendMeta}>
        <Text style={[styles.trendLabel, { color: colors.muted }]}>
          สูงสุด {rawMax.toFixed(1)} {unit}
        </Text>
        <Text style={[styles.trendLabel, { color: colors.muted }]}>
          ต่ำสุด {rawMin.toFixed(1)} {unit}
        </Text>
      </View>
      <Svg width={chartWidth} height={height}>
        <Line x1={padX} y1={padTop} x2={chartWidth - padX} y2={padTop} stroke={colors.line} strokeWidth={1} strokeDasharray="4 4" />
        <Line x1={padX} y1={padTop + innerH / 2} x2={chartWidth - padX} y2={padTop + innerH / 2} stroke={colors.line} strokeWidth={1} strokeDasharray="4 4" />
        <Line x1={padX} y1={padTop + innerH} x2={chartWidth - padX} y2={padTop + innerH} stroke={colors.line} strokeWidth={1} />
        <Polyline
          points={polylinePoints}
          fill="none"
          stroke={lineColor}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, idx) => (
          <Circle
            key={`${c.date}-${idx}`}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 6 : 4.5}
            fill={idx === coords.length - 1 ? lineColor : colors.card}
            stroke={lineColor}
            strokeWidth={2.5}
          />
        ))}
      </Svg>
      <View style={styles.trendDates}>
        <Text style={[styles.trendLabel, { color: colors.muted }]}>{formatThaiShortDate(points[0].date)}</Text>
        <Text style={[styles.trendLabel, { color: lineColor }, thaiFont("700", true)]}>
          ล่าสุด {values[values.length - 1].toFixed(1)} {unit} ({formatThaiShortDate(points[points.length - 1].date)})
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create(withThaiFonts({
  empty: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 16,
    gap: 6,
  },
  emptyCompact: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
    marginVertical: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  emptySub: {
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: "center",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 99,
  },
  legendText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 5,
  },
  barDate: {
    width: 58,
    fontSize: 13,
    fontWeight: "600",
  },
  barTrack: {
    flex: 1,
    height: 14,
    borderRadius: 999,
    overflow: "hidden",
    justifyContent: "center",
  },
  barFill: {
    height: "100%",
    borderRadius: 999,
  },
  targetTick: {
    position: "absolute",
    width: 2,
    top: 0,
    bottom: 0,
    opacity: 0.35,
  },
  barValueWrap: {
    width: 48,
    alignItems: "flex-end",
  },
  barValue: {
    fontSize: 13.5,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  trendWrap: {
    marginTop: 4,
    marginBottom: 8,
  },
  trendMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  trendDates: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -6,
  },
  trendLabel: {
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
}));
