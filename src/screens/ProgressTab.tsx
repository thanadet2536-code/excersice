import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { BodyTrendChart, WalkBarChart } from "../components/Charts";
import {
  bodyLogDelta, formatThaiShortDate, streakDays, todayKey, validateBodyInput, weekStripStatus,
} from "../domain";
import type { BodyLog, SessionLog } from "../domain";
import { withThaiFonts } from "../theme";
import type { AppColors } from "../theme";

const DAY_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const FEELING_LABEL: Record<NonNullable<SessionLog["feeling"]>, string> = {
  easy: "ง่าย",
  ok: "พอดี",
  too_hard: "เหนื่อยเกิน",
};

export function ProgressTab({
  logs,
  setLogs,
  bodyLogs,
  setBodyLogs,
  walkTargetMin,
  colors,
}: {
  logs: SessionLog[];
  setLogs: React.Dispatch<React.SetStateAction<SessionLog[]>>;
  bodyLogs: BodyLog[];
  setBodyLogs: React.Dispatch<React.SetStateAction<BodyLog[]>>;
  walkTargetMin: number;
  colors: AppColors;
}) {
  const [waist, setWaist] = useState("");
  const [weight, setWeight] = useState("");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  const hasWaistData = bodyLogs.some((b) => typeof b.waistCm === "number");
  const hasWeightData = bodyLogs.some((b) => typeof b.weightKg === "number");
  const [metric, setMetric] = useState<"waist" | "weight">(hasWaistData ? "waist" : hasWeightData ? "weight" : "waist");

  const walks = useMemo(() => logs.filter((l) => l.kind === "walk"), [logs]);
  const workoutsCount = useMemo(() => logs.filter((l) => l.kind === "workout").length, [logs]);
  const totalWalkMin = useMemo(() => walks.reduce((a, l) => a + (l.walkMinutes ?? 0), 0), [walks]);
  const streak = useMemo(() => streakDays(logs), [logs]);
  const strip = useMemo(() => weekStripStatus(logs), [logs]);
  const delta = useMemo(() => bodyLogDelta(bodyLogs), [bodyLogs]);

  const latestWaist = bodyLogs.find((b) => typeof b.waistCm === "number")?.waistCm;
  const latestWeight = bodyLogs.find((b) => typeof b.weightKg === "number")?.weightKg;

  const activeMetric: "waist" | "weight" =
    metric === "waist" && !hasWaistData && hasWeightData ? "weight"
      : metric === "weight" && !hasWeightData && hasWaistData ? "waist"
        : metric;

  const handleSaveBody = () => {
    const check = validateBodyInput(waist, weight);
    if (!check.ok) {
      setInputError(check.error);
      setSavedMsg(null);
      return;
    }
    setInputError(null);
    const key = todayKey();
    setBodyLogs((prev) => {
      const existing = prev.find((b) => b.date === key);
      const nextEntry: BodyLog = {
        date: key,
        waistCm: check.waistCm !== undefined ? check.waistCm : existing?.waistCm,
        weightKg: check.weightKg !== undefined ? check.weightKg : existing?.weightKg,
      };
      return [nextEntry, ...prev.filter((b) => b.date !== key)];
    });
    if (check.waistCm !== undefined) setMetric("waist");
    else if (check.weightKg !== undefined) setMetric("weight");
    setWaist("");
    setWeight("");
    setSavedMsg("บันทึกค่าวันนี้เรียบร้อยแล้ว");
    setTimeout(() => setSavedMsg(null), 2600);
  };

  const confirmDeleteBody = (dateKey: string) => {
    Alert.alert("ลบรายการวัดร่างกาย?", `ลบข้อมูลวันที่ ${formatThaiShortDate(dateKey)}`, [
      { text: "ยกเลิก", style: "cancel" },
      {
        text: "ลบ",
        style: "destructive",
        onPress: () => setBodyLogs((prev) => prev.filter((b) => b.date !== dateKey)),
      },
    ]);
  };

  const confirmDeleteSession = (log: SessionLog) => {
    const title = log.kind === "walk" ? "เดินเร็ว Zone 2" : "ฝึกท่าทาง";
    Alert.alert("ลบประวัติการฝึก?", `${title} (${formatThaiShortDate(log.date)})`, [
      { text: "ยกเลิก", style: "cancel" },
      {
        text: "ลบ",
        style: "destructive",
        onPress: () => setLogs((prev) => prev.filter((l) => l.id !== log.id)),
      },
    ]);
  };

  const formatDiff = (val: number | undefined, unit: string) => {
    if (val === undefined) return null;
    if (val === 0) return `เท่าเดิม`;
    return `${val > 0 ? "+" : ""}${val.toFixed(1)} ${unit}`;
  };

  return (
    <View>
      <Text style={[styles.h1, { color: colors.ink }]}>ความคืบหน้า</Text>
      <Text style={[styles.sub, { color: colors.muted }]}>ดูความสม่ำเสมอ ไม่ต้องสมบูรณ์แบบทุกวัน</Text>

      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <View style={[styles.kpiIcon, { backgroundColor: colors.coralSoft }]}>
            <Ionicons name="flame" size={18} color={colors.coral} />
          </View>
          <Text style={[styles.kpiNum, { color: colors.ink }]}>{streak}</Text>
          <Text style={[styles.kpiLabel, { color: colors.muted }]}>วันต่อเนื่อง</Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <View style={[styles.kpiIcon, { backgroundColor: colors.mint }]}>
            <Ionicons name="barbell" size={18} color={colors.deep} />
          </View>
          <Text style={[styles.kpiNum, { color: colors.ink }]}>{workoutsCount}</Text>
          <Text style={[styles.kpiLabel, { color: colors.muted }]}>ฝึกท่าทาง</Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <View style={[styles.kpiIcon, { backgroundColor: colors.blueBg }]}>
            <Ionicons name="walk" size={18} color={colors.blue} />
          </View>
          <Text style={[styles.kpiNum, { color: colors.ink }]}>{totalWalkMin}</Text>
          <Text style={[styles.kpiLabel, { color: colors.muted }]}>นาทีเดินรวม</Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
        <Text style={[styles.cardTitle, { color: colors.ink }]}>สัปดาห์นี้</Text>
        <View style={styles.weekRow}>
          {strip.map((d) => (
            <View
              key={d.dateKey}
              style={[
                styles.dayCol,
                {
                  backgroundColor: d.completed ? colors.greenBg : d.isToday ? colors.mint : colors.cardSoft,
                  borderColor: d.isToday ? colors.teal : d.completed ? colors.green : colors.line,
                },
              ]}
            >
              <Text style={[styles.dayText, { color: d.isToday ? colors.teal : colors.ink }]}>
                {DAY_TH[d.dayOfWeek]}
              </Text>
              <View style={styles.badgeIcons}>
                {d.hasWorkout && <Ionicons name="barbell" size={13} color={colors.brandInk} />}
                {d.hasWalk && <Ionicons name="walk" size={14} color={colors.blue} />}
                {!d.hasWorkout && !d.hasWalk && (
                  <View style={[styles.emptyDot, { backgroundColor: colors.line }]} />
                )}
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: colors.ink, marginBottom: 0 }]}>รอบเอวและน้ำหนัก</Text>
          {(hasWaistData || hasWeightData) && (
            <View style={[styles.segWrap, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
              <Pressable
                onPress={() => setMetric("waist")}
                style={[styles.segBtn, activeMetric === "waist" && { backgroundColor: colors.card }]}
              >
                <Text style={[styles.segText, { color: activeMetric === "waist" ? colors.teal : colors.muted }]}>
                  รอบเอว
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setMetric("weight")}
                style={[styles.segBtn, activeMetric === "weight" && { backgroundColor: colors.card }]}
              >
                <Text style={[styles.segText, { color: activeMetric === "weight" ? colors.blue : colors.muted }]}>
                  น้ำหนัก
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.metricSummaryRow}>
          <View style={[styles.metricBox, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>รอบเอวล่าสุด</Text>
            <Text style={[styles.metricVal, { color: colors.ink }]}>
              {latestWaist !== undefined ? `${latestWaist.toFixed(1)} ซม.` : "—"}
            </Text>
            {delta.waistDiff !== undefined && (
              <Text style={[styles.metricDelta, { color: delta.waistDiff <= 0 ? colors.green : colors.amber }]}>
                {formatDiff(delta.waistDiff, "ซม.")}
              </Text>
            )}
          </View>
          <View style={[styles.metricBox, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>น้ำหนักล่าสุด</Text>
            <Text style={[styles.metricVal, { color: colors.ink }]}>
              {latestWeight !== undefined ? `${latestWeight.toFixed(1)} กก.` : "—"}
            </Text>
            {delta.weightDiff !== undefined && (
              <Text style={[styles.metricDelta, { color: delta.weightDiff <= 0 ? colors.green : colors.amber }]}>
                {formatDiff(delta.weightDiff, "กก.")}
              </Text>
            )}
          </View>
        </View>

        <BodyTrendChart bodyLogs={bodyLogs} metric={activeMetric} colors={colors} />

        <View style={styles.inputRow}>
          <View style={styles.inputCol}>
            <Text style={[styles.inputLabel, { color: colors.inkSoft }]}>รอบเอว (ซม.)</Text>
            <TextInput
              style={[styles.input, { borderColor: colors.line, backgroundColor: colors.cardSoft, color: colors.ink }]}
              placeholder="เช่น 84.5"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              value={waist}
              onChangeText={(t) => { setWaist(t); if (inputError) setInputError(null); }}
            />
          </View>
          <View style={styles.inputCol}>
            <Text style={[styles.inputLabel, { color: colors.inkSoft }]}>น้ำหนัก (กก.)</Text>
            <TextInput
              style={[styles.input, { borderColor: colors.line, backgroundColor: colors.cardSoft, color: colors.ink }]}
              placeholder="เช่น 68.0"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              value={weight}
              onChangeText={(t) => { setWeight(t); if (inputError) setInputError(null); }}
            />
          </View>
        </View>

        {inputError && (
          <View style={[styles.errorToast, { backgroundColor: colors.redBg, borderColor: colors.red }]}>
            <Ionicons name="alert-circle" size={16} color={colors.red} />
            <Text style={[styles.errorToastText, { color: colors.red }]}>{inputError}</Text>
          </View>
        )}

        <Pressable
          onPress={handleSaveBody}
          style={({ pressed }) => [
            styles.saveBtn,
            { backgroundColor: colors.mint, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.deep} />
          <Text style={[styles.saveBtnText, { color: colors.deep }]}>บันทึกวันนี้</Text>
        </Pressable>

        {savedMsg && (
          <View style={[styles.savedToast, { backgroundColor: colors.greenBg }]}>
            <Ionicons name="checkmark-circle" size={16} color={colors.green} />
            <Text style={[styles.savedToastText, { color: colors.green }]}>{savedMsg}</Text>
          </View>
        )}

        {bodyLogs.length > 0 && (
          <View style={styles.recentBody}>
            {bodyLogs.slice(0, 5).map((b) => (
              <View key={b.date} style={[styles.bodyLogRow, { borderTopColor: colors.line }]}>
                <Text style={[styles.bodyLogDate, { color: colors.inkSoft }]}>
                  {formatThaiShortDate(b.date)}
                </Text>
                <View style={styles.bodyLogRight}>
                  <Text style={[styles.bodyLogVals, { color: colors.ink }]}>
                    {b.waistCm !== undefined ? `เอว ${b.waistCm.toFixed(1)} ซม.` : ""}
                    {b.waistCm !== undefined && b.weightKg !== undefined ? "  ·  " : ""}
                    {b.weightKg !== undefined ? `หนัก ${b.weightKg.toFixed(1)} กก.` : ""}
                  </Text>
                  <Pressable
                    onPress={() => confirmDeleteBody(b.date)}
                    hitSlop={10}
                    accessibilityLabel={`ลบรายการวันที่ ${formatThaiShortDate(b.date)}`}
                    style={styles.deleteBtn}
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.muted} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
        <Text style={[styles.cardTitle, { color: colors.ink }]}>เวลาเดิน Zone 2 ล่าสุด</Text>
        <WalkBarChart walks={walks} targetMin={walkTargetMin} colors={colors} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
        <Text style={[styles.cardTitle, { color: colors.ink }]}>ประวัติการฝึก</Text>
        {logs.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
            <Ionicons name="calendar-outline" size={28} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.inkSoft }]}>ยังไม่มีประวัติการฝึก</Text>
            <Text style={[styles.emptySub, { color: colors.muted }]}>
              เริ่มฝึกครั้งแรก แล้วบันทึกจะแสดงตรงนี้ครับ
            </Text>
          </View>
        ) : (
          logs.slice(0, 20).map((l, idx) => (
            <View
              key={l.id}
              style={[
                styles.logRow,
                idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
              ]}
            >
              <View
                style={[
                  styles.logIcon,
                  { backgroundColor: l.kind === "walk" ? colors.blueBg : colors.mint },
                ]}
              >
                <Ionicons
                  name={l.kind === "walk" ? "walk" : "barbell"}
                  size={18}
                  color={l.kind === "walk" ? colors.blue : colors.deep}
                />
              </View>
              <View style={styles.logContent}>
                <View style={styles.logTop}>
                  <Text style={[styles.logTitle, { color: colors.ink }]}>
                    {l.kind === "walk" ? "เดินเร็ว Zone 2" : "ฝึกท่าทาง"}
                  </Text>
                  <View style={styles.logTopRight}>
                    <Text style={[styles.logDate, { color: colors.muted }]}>
                      {formatThaiShortDate(l.date)}
                    </Text>
                    <Pressable
                      onPress={() => confirmDeleteSession(l)}
                      hitSlop={10}
                      accessibilityLabel="ลบประวัติการฝึกนี้"
                      style={styles.deleteBtn}
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.muted} />
                    </Pressable>
                  </View>
                </View>
                <View style={styles.logChips}>
                  <Text style={[styles.logMeta, { color: colors.inkSoft }]}>
                    {Math.max(1, Math.round(l.durationSec / 60))} นาที
                  </Text>
                  {l.completed && (
                    <View style={[styles.tinyPill, { backgroundColor: colors.greenBg }]}>
                      <Text style={[styles.tinyPillText, { color: colors.green }]}>ครบเป้า</Text>
                    </View>
                  )}
                  {l.feeling && (
                    <View style={[styles.tinyPill, { backgroundColor: colors.cardSoft }]}>
                      <Text style={[styles.tinyPillText, { color: colors.inkSoft }]}>
                        {FEELING_LABEL[l.feeling]}
                      </Text>
                    </View>
                  )}
                  {l.painExIds.length > 0 && (
                    <View style={[styles.tinyPill, { backgroundColor: colors.redBg }]}>
                      <Text style={[styles.tinyPillText, { color: colors.red }]}>
                        เจ็บ {l.painExIds.length} ท่า
                      </Text>
                    </View>
                  )}
                </View>
                {l.note ? (
                  <Text style={[styles.logNote, { color: colors.muted }]}>“{l.note}”</Text>
                ) : null}
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create(withThaiFonts({
  h1: { fontSize: 28, fontWeight: "800", letterSpacing: -0.4 },
  sub: { fontSize: 15, marginTop: 2, marginBottom: 14 },
  kpiRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  kpiCard: {
    flex: 1, borderRadius: 20, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 8,
    alignItems: "center", gap: 4,
  },
  kpiIcon: { width: 34, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  kpiNum: { fontSize: 25, fontWeight: "800", fontVariant: ["tabular-nums"] },
  kpiLabel: { fontSize: 12, fontWeight: "600", textAlign: "center" },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, marginBottom: 12 },
  cardHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 },
  cardTitle: { fontSize: 18, fontWeight: "800", marginBottom: 12 },
  weekRow: { flexDirection: "row", gap: 6 },
  dayCol: {
    flex: 1, borderRadius: 14, borderWidth: 1, paddingVertical: 9, alignItems: "center", gap: 5,
  },
  dayText: { fontSize: 12.5, fontWeight: "700" },
  badgeIcons: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2, minHeight: 16 },
  emptyDot: { width: 6, height: 6, borderRadius: 99 },
  segWrap: { flexDirection: "row", borderRadius: 12, borderWidth: 1, padding: 2 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  segText: { fontSize: 12.5, fontWeight: "700" },
  metricSummaryRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  metricBox: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 12, gap: 2 },
  metricLabel: { fontSize: 12, fontWeight: "600" },
  metricVal: { fontSize: 19, fontWeight: "800", fontVariant: ["tabular-nums"] },
  metricDelta: { fontSize: 12.5, fontWeight: "700" },
  inputRow: { flexDirection: "row", gap: 10, marginTop: 8 },
  inputCol: { flex: 1, gap: 5 },
  inputLabel: { fontSize: 13, fontWeight: "700" },
  input: {
    borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 11,
    fontSize: 16, fontVariant: ["tabular-nums"],
  },
  saveBtn: {
    marginTop: 12, minHeight: 56, borderRadius: 16,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
  },
  saveBtnText: { fontSize: 16, fontWeight: "800" },
  savedToast: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 8, borderRadius: 12, marginTop: 8,
  },
  savedToastText: { fontSize: 13.5, fontWeight: "700" },
  errorToast: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, marginTop: 10,
  },
  errorToastText: { flex: 1, fontSize: 13.5, fontWeight: "700", lineHeight: 19 },
  recentBody: { marginTop: 12 },
  bodyLogRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth,
  },
  bodyLogRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  deleteBtn: { padding: 4 },
  bodyLogDate: { fontSize: 13.5, fontWeight: "600" },
  bodyLogVals: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  empty: {
    alignItems: "center", borderRadius: 16, borderWidth: 1,
    paddingVertical: 22, paddingHorizontal: 16, gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700" },
  emptySub: { fontSize: 13.5, lineHeight: 19, textAlign: "center" },
  logRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12 },
  logIcon: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", marginTop: 2 },
  logContent: { flex: 1, gap: 4 },
  logTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logTopRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  logTitle: { fontSize: 15.5, fontWeight: "800" },
  logDate: { fontSize: 13, fontWeight: "600" },
  logChips: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  logMeta: { fontSize: 13.5, fontWeight: "600" },
  tinyPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  tinyPillText: { fontSize: 11.5, fontWeight: "700" },
  logNote: { fontSize: 13.5, fontStyle: "italic", lineHeight: 19, marginTop: 2 },
}));
