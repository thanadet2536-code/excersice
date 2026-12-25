import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  SEED_RUN_LOG, formatPace, formatRunDuration, formatSplitsInput, formatThaiShortDate,
  isValidDateKey, parseDurationInput, parseSplitsInput, parseTimeHHMM, runConsistencyWarnings,
  runPaceSecPerKm, runSummary, todayKey, weeklyRunDistance,
} from "../domain";
import type { RunLog, RunPeriodSummary } from "../domain";
import type { AppColors } from "../theme";

const num = (n: number, digits = 0): string =>
  n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

interface FormState {
  date: string;
  time: string;
  distance: string;
  duration: string;
  calories: string;
  steps: string;
  cadenceAvg: string;
  cadenceMax: string;
  strideAvg: string;
  strideMax: string;
  splits: string;
  source: string;
  note: string;
}

const emptyForm = (): FormState => ({
  date: todayKey(),
  time: "",
  distance: "",
  duration: "",
  calories: "",
  steps: "",
  cadenceAvg: "",
  cadenceMax: "",
  strideAvg: "",
  strideMax: "",
  splits: "",
  source: "",
  note: "",
});

const formFromRun = (run: RunLog): FormState => ({
  date: run.date,
  time: run.startedAt && run.startedAt.length >= 16 ? run.startedAt.slice(11, 16) : "",
  distance: String(run.distanceKm),
  duration: formatRunDuration(run.durationSec),
  calories: run.caloriesKcal !== undefined ? String(run.caloriesKcal) : "",
  steps: run.steps !== undefined ? String(run.steps) : "",
  cadenceAvg: run.cadenceAvgSpm !== undefined ? String(run.cadenceAvgSpm) : "",
  cadenceMax: run.cadenceMaxSpm !== undefined ? String(run.cadenceMaxSpm) : "",
  strideAvg: run.strideAvgCm !== undefined ? String(run.strideAvgCm) : "",
  strideMax: run.strideMaxCm !== undefined ? String(run.strideMaxCm) : "",
  splits: formatSplitsInput(run.splits),
  source: run.source ?? "",
  note: run.note ?? "",
});

/** Parses an optional positive-number field. undefined = blank, null = invalid. */
function optionalNum(raw: string, max: number): number | undefined | null {
  const text = raw.trim().replace(/,/g, "");
  if (!text) return undefined;
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0 || n > max) return null;
  return n;
}

export function RunTab({
  runLogs,
  setRunLogs,
  colors,
}: {
  runLogs: RunLog[];
  setRunLogs: React.Dispatch<React.SetStateAction<RunLog[]>>;
  colors: AppColors;
}) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const summary = useMemo(() => runSummary(runLogs), [runLogs]);
  const weekly = useMemo(() => weeklyRunDistance(runLogs), [runLogs]);
  const weeklyMax = Math.max(1, ...weekly.map((w) => w.distanceKm));
  const hasSeed = runLogs.some((r) => r.id === SEED_RUN_LOG.id);

  const set = (patch: Partial<FormState>) => {
    setForm((f) => ({ ...f, ...patch }));
    if (error) setError(null);
  };

  // Live preview + consistency warnings from the current form values.
  const preview = useMemo(() => {
    const distanceKm = Number(form.distance.trim().replace(",", "."));
    const durationSec = parseDurationInput(form.duration);
    if (!Number.isFinite(distanceKm) || distanceKm <= 0 || durationSec === null) return null;
    const splits = parseSplitsInput(form.splits);
    const draft: RunLog = {
      id: editingId ?? "draft",
      date: form.date,
      distanceKm,
      durationSec,
      steps: optionalNum(form.steps, 1000000) ?? undefined,
      splits: splits ?? undefined,
      cadenceAvgSpm: optionalNum(form.cadenceAvg, 400) ?? undefined,
      cadenceMaxSpm: optionalNum(form.cadenceMax, 400) ?? undefined,
      strideAvgCm: optionalNum(form.strideAvg, 400) ?? undefined,
      strideMaxCm: optionalNum(form.strideMax, 400) ?? undefined,
    };
    return {
      pace: runPaceSecPerKm(distanceKm, durationSec),
      warnings: runConsistencyWarnings(draft),
      splitsInvalid: splits === null,
    };
  }, [form, editingId]);

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm());
    setError(null);
  };

  const handleSave = () => {
    if (!isValidDateKey(form.date.trim())) {
      setError("วันที่ต้องเป็นรูปแบบ YYYY-MM-DD เช่น 2026-12-25");
      return;
    }
    if (form.time.trim() && !parseTimeHHMM(form.time.trim())) {
      setError("เวลาต้องเป็นรูปแบบ HH:MM เช่น 17:13 (หรือเว้นว่างไว้)");
      return;
    }
    const distanceKm = Number(form.distance.trim().replace(",", "."));
    if (!Number.isFinite(distanceKm) || distanceKm <= 0 || distanceKm > 1000) {
      setError("กรุณากรอกระยะทางเป็นกิโลเมตร เช่น 3.46");
      return;
    }
    const durationSec = parseDurationInput(form.duration);
    if (durationSec === null) {
      setError("กรุณากรอกเวลาเป็น นาที:วินาที เช่น 39:07 หรือ ชม:นาที:วินาที เช่น 1:02:03");
      return;
    }
    const splits = parseSplitsInput(form.splits);
    if (splits === null) {
      setError("สปลิตไม่ถูกต้อง ตัวอย่าง: 13:32, 8:52, 10:35, 0.46@13:18 (ตัวเลขเปล่า = ช่วงละ 1 กม.)");
      return;
    }
    const calories = optionalNum(form.calories, 20000);
    const steps = optionalNum(form.steps, 1000000);
    const cadenceAvg = optionalNum(form.cadenceAvg, 400);
    const cadenceMax = optionalNum(form.cadenceMax, 400);
    const strideAvg = optionalNum(form.strideAvg, 400);
    const strideMax = optionalNum(form.strideMax, 400);
    if ([calories, steps, cadenceAvg, cadenceMax, strideAvg, strideMax].some((v) => v === null)) {
      setError("ช่องตัวเลขเสริม (แคลอรี/ก้าว/จังหวะก้าว/ช่วงก้าว) ต้องเป็นตัวเลขบวก หรือเว้นว่างไว้");
      return;
    }
    const date = form.date.trim();
    const time = form.time.trim();
    const run: RunLog = {
      id: editingId ?? `run-${Date.now()}`,
      date,
      startedAt: time ? `${date}T${time.padStart(5, "0")}:00` : undefined,
      distanceKm: Math.round(distanceKm * 1000) / 1000,
      durationSec,
      caloriesKcal: calories !== undefined && calories !== null ? Math.round(calories) : undefined,
      steps: steps !== undefined && steps !== null ? Math.round(steps) : undefined,
      splits: splits.length > 0 ? splits : undefined,
      cadenceAvgSpm: cadenceAvg !== undefined && cadenceAvg !== null ? Math.round(cadenceAvg) : undefined,
      cadenceMaxSpm: cadenceMax !== undefined && cadenceMax !== null ? Math.round(cadenceMax) : undefined,
      strideAvgCm: strideAvg !== undefined && strideAvg !== null ? Math.round(strideAvg) : undefined,
      strideMaxCm: strideMax !== undefined && strideMax !== null ? Math.round(strideMax) : undefined,
      source: form.source.trim() ? form.source.trim().slice(0, 60) : undefined,
      note: form.note.trim() ? form.note.trim().slice(0, 500) : undefined,
    };
    setRunLogs((prev) =>
      [run, ...prev.filter((r) => r.id !== run.id)].sort((a, b) =>
        (b.startedAt ?? b.date).localeCompare(a.startedAt ?? a.date),
      ),
    );
    setSavedMsg(editingId ? "แก้ไขผลการวิ่งเรียบร้อยแล้ว" : "บันทึกผลการวิ่งเรียบร้อยแล้ว");
    setTimeout(() => setSavedMsg(null), 3000);
    closeForm();
  };

  const startEdit = (run: RunLog) => {
    setForm(formFromRun(run));
    setEditingId(run.id);
    setFormOpen(true);
    setError(null);
  };

  const confirmDelete = (run: RunLog) => {
    Alert.alert(
      "ลบผลการวิ่ง?",
      `${formatThaiShortDate(run.date)} · ${num(run.distanceKm, 2)} กม. · ${formatRunDuration(run.durationSec)} นาที`,
      [
        { text: "ยกเลิก", style: "cancel" },
        {
          text: "ลบ",
          style: "destructive",
          onPress: () => {
            setRunLogs((prev) => prev.filter((r) => r.id !== run.id));
            if (editingId === run.id) closeForm();
          },
        },
      ],
    );
  };

  const importSeed = () => {
    setRunLogs((prev) => (prev.some((r) => r.id === SEED_RUN_LOG.id) ? prev : [SEED_RUN_LOG, ...prev]));
    setExpandedId(SEED_RUN_LOG.id);
    setSavedMsg("นำเข้าผลวิ่งจาก Mi Fitness แล้ว ตรวจ/แก้ไข/ลบได้ในการ์ดด้านล่าง");
    setTimeout(() => setSavedMsg(null), 4000);
  };

  const periodCard = (label: string, p: RunPeriodSummary) => (
    <View style={[styles.periodCard, { backgroundColor: colors.card, borderColor: colors.line }]}>
      <Text style={[styles.periodLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.periodDist, { color: colors.ink }]}>
        {num(p.distanceKm, 2)}
        <Text style={[styles.periodUnit, { color: colors.muted }]}> กม.</Text>
      </Text>
      <Text style={[styles.periodMeta, { color: colors.inkSoft }]}>
        {p.count} ครั้ง · {formatRunDuration(p.durationSec)} นาที
      </Text>
      <Text style={[styles.periodMeta, { color: colors.inkSoft }]}>
        เพซเฉลี่ย {formatPace(p.avgPaceSecPerKm)}/กม.
      </Text>
    </View>
  );

  const field = (
    label: string,
    value: string,
    onChange: (t: string) => void,
    placeholder: string,
    keyboard: "decimal-pad" | "numbers-and-punctuation" | "default" = "decimal-pad",
  ) => (
    <View style={styles.fieldCol}>
      <Text style={[styles.fieldLabel, { color: colors.inkSoft }]}>{label}</Text>
      <TextInput
        style={[styles.input, { borderColor: colors.line, backgroundColor: colors.cardSoft, color: colors.ink }]}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboard}
        value={value}
        onChangeText={onChange}
        accessibilityLabel={label}
      />
    </View>
  );

  return (
    <View>
      <Text style={[styles.h1, { color: colors.ink }]}>ผลการวิ่ง</Text>
      <Text style={[styles.sub, { color: colors.muted }]}>
        บันทึกผลวิ่งแยกจากท่าฝึกและเดิน Zone 2 กรอกเองจากแอปวิ่งที่ใช้ (เช่น Mi Fitness)
      </Text>

      <View style={styles.periodRow}>
        {periodCard("สัปดาห์นี้", summary.week)}
        {periodCard("เดือนนี้", summary.month)}
        {periodCard("รวมทั้งหมด", summary.total)}
      </View>

      {(summary.bestLongest || summary.bestPace) && (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.cardTitle, { color: colors.ink }]}>สถิติที่ดีที่สุด</Text>
          {summary.bestLongest && (
            <View style={styles.bestRow}>
              <Ionicons name="trophy-outline" size={18} color={colors.amber} />
              <Text style={[styles.bestText, { color: colors.inkSoft }]}>
                ไกลที่สุด {num(summary.bestLongest.distanceKm, 2)} กม. · {formatThaiShortDate(summary.bestLongest.date)}
              </Text>
            </View>
          )}
          {summary.bestPace && (
            <View style={styles.bestRow}>
              <Ionicons name="speedometer-outline" size={18} color={colors.teal} />
              <Text style={[styles.bestText, { color: colors.inkSoft }]}>
                เพซเร็วที่สุด {formatPace(summary.bestPace.paceSecPerKm)}/กม. ({num(summary.bestPace.run.distanceKm, 2)} กม. ·{" "}
                {formatThaiShortDate(summary.bestPace.run.date)})
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
        <Text style={[styles.cardTitle, { color: colors.ink }]}>ระยะทางรายสัปดาห์ (8 สัปดาห์ล่าสุด)</Text>
        <View style={styles.weekBars}>
          {weekly.map((w) => (
            <View key={w.weekStartKey} style={styles.weekCol}>
              <Text style={[styles.weekVal, { color: colors.inkSoft }]}>
                {w.distanceKm > 0 ? num(w.distanceKm, 1) : ""}
              </Text>
              <View style={[styles.weekTrack, { backgroundColor: colors.track }]}>
                <View
                  style={[
                    styles.weekFill,
                    {
                      backgroundColor: colors.teal,
                      height: `${Math.max(w.distanceKm > 0 ? 6 : 0, (w.distanceKm / weeklyMax) * 100)}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.weekLabel, { color: colors.muted }]}>{formatThaiShortDate(w.weekStartKey)}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.hint, { color: colors.muted }]}>ตัวเลขใต้แท่งคือวันจันทร์ของสัปดาห์นั้น (กม.)</Text>
      </View>

      {runLogs.length === 0 && !hasSeed && (
        <View style={[styles.card, { backgroundColor: colors.cream, borderColor: colors.line }]}>
          <Text style={[styles.cardTitle, { color: colors.ink }]}>นำเข้าผลวิ่งล่าสุดจาก Mi Fitness</Text>
          <Text style={[styles.bodyText, { color: colors.inkSoft }]}>
            25 ธ.ค. · 3.46 กม. · 39:07 นาที · เพซ 11'18"/กม. · 171 kcal · 5,096 ก้าว
            พร้อมสปลิตรายกิโล จังหวะก้าว และช่วงก้าว นำเข้าแล้วตรวจ แก้ไข หรือลบได้
          </Text>
          <Pressable
            onPress={importSeed}
            style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.deep, opacity: pressed ? 0.85 : 1 }]}
            accessibilityLabel="นำเข้าผลวิ่งจาก Mi Fitness วันที่ 25 ธันวาคม"
          >
            <Ionicons name="download-outline" size={20} color={colors.onDark} />
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>นำเข้าผลวิ่งนี้</Text>
          </Pressable>
        </View>
      )}

      {!formOpen ? (
        <Pressable
          onPress={() => { setForm(emptyForm()); setEditingId(null); setFormOpen(true); }}
          style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.deep, opacity: pressed ? 0.85 : 1, marginBottom: 12 }]}
          accessibilityLabel="เพิ่มผลการวิ่ง"
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.onDark} />
          <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>เพิ่มผลการวิ่ง</Text>
        </Pressable>
      ) : (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Text style={[styles.cardTitle, { color: colors.ink }]}>
            {editingId ? "แก้ไขผลการวิ่ง" : "เพิ่มผลการวิ่ง"}
          </Text>
          <View style={styles.fieldRow}>
            {field("วันที่ (YYYY-MM-DD)", form.date, (t) => set({ date: t }), "2026-12-25", "numbers-and-punctuation")}
            {field("เวลาเริ่ม (HH:MM ไม่บังคับ)", form.time, (t) => set({ time: t }), "17:13", "numbers-and-punctuation")}
          </View>
          <View style={styles.fieldRow}>
            {field("ระยะทาง (กม.)", form.distance, (t) => set({ distance: t }), "เช่น 3.46")}
            {field("เวลา (นาที:วินาที)", form.duration, (t) => set({ duration: t }), "เช่น 39:07", "numbers-and-punctuation")}
          </View>
          {preview && (
            <View style={[styles.previewBox, { backgroundColor: colors.mint }]}>
              <Ionicons name="speedometer-outline" size={18} color={colors.deep} />
              <Text style={[styles.previewText, { color: colors.deep }]}>
                เพซเฉลี่ยที่คำนวณได้ {formatPace(preview.pace)}/กม.
              </Text>
            </View>
          )}
          <View style={styles.fieldRow}>
            {field("แคลอรี (kcal)", form.calories, (t) => set({ calories: t }), "เช่น 171")}
            {field("จำนวนก้าว", form.steps, (t) => set({ steps: t }), "เช่น 5096")}
          </View>
          <View style={styles.fieldRow}>
            {field("จังหวะก้าวเฉลี่ย (SPM)", form.cadenceAvg, (t) => set({ cadenceAvg: t }), "เช่น 88")}
            {field("จังหวะก้าวสูงสุด (SPM)", form.cadenceMax, (t) => set({ cadenceMax: t }), "เช่น 108")}
          </View>
          <View style={styles.fieldRow}>
            {field("ช่วงก้าวเฉลี่ย (ซม.)", form.strideAvg, (t) => set({ strideAvg: t }), "เช่น 67")}
            {field("ช่วงก้าวสูงสุด (ซม.)", form.strideMax, (t) => set({ strideMax: t }), "เช่น 80")}
          </View>
          <View style={styles.fieldFull}>
            <Text style={[styles.fieldLabel, { color: colors.inkSoft }]}>
              สปลิตเพซรายช่วง (ไม่บังคับ) — ตัวเลขเปล่า = ช่วงละ 1 กม.
            </Text>
            <TextInput
              style={[styles.input, { borderColor: colors.line, backgroundColor: colors.cardSoft, color: colors.ink }]}
              placeholder="13:32, 8:52, 10:35, 0.46@13:18"
              placeholderTextColor={colors.muted}
              keyboardType="numbers-and-punctuation"
              value={form.splits}
              onChangeText={(t) => set({ splits: t })}
              accessibilityLabel="สปลิตเพซรายช่วง"
            />
          </View>
          <View style={styles.fieldRow}>
            {field("แหล่งที่มา", form.source, (t) => set({ source: t }), "เช่น Mi Fitness", "default")}
            {field("หมายเหตุ / สถานที่", form.note, (t) => set({ note: t }), "ไม่บังคับ", "default")}
          </View>

          {preview?.splitsInvalid && (
            <View style={[styles.warnBox, { backgroundColor: colors.amberBg, borderColor: colors.amber }]}>
              <Ionicons name="warning-outline" size={16} color={colors.amber} />
              <Text style={[styles.warnText, { color: colors.amber }]}>
                รูปแบบสปลิตยังไม่ถูกต้อง ตัวอย่าง: 13:32, 8:52, 0.46@13:18
              </Text>
            </View>
          )}
          {preview && preview.warnings.length > 0 && (
            <View style={[styles.warnBox, { backgroundColor: colors.amberBg, borderColor: colors.amber }]}>
              <Ionicons name="warning-outline" size={16} color={colors.amber} />
              <View style={{ flex: 1, gap: 4 }}>
                {preview.warnings.map((w) => (
                  <Text key={w} style={[styles.warnText, { color: colors.amber }]}>{w}</Text>
                ))}
                <Text style={[styles.warnText, { color: colors.amber, fontWeight: "800" }]}>
                  บันทึกต่อได้เลย คำเตือนนี้ไม่บล็อกการบันทึก
                </Text>
              </View>
            </View>
          )}
          {error && (
            <View style={[styles.warnBox, { backgroundColor: colors.redBg, borderColor: colors.red }]}>
              <Ionicons name="alert-circle" size={16} color={colors.red} />
              <Text style={[styles.warnText, { color: colors.red }]}>{error}</Text>
            </View>
          )}

          <Pressable
            onPress={handleSave}
            style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.deep, opacity: pressed ? 0.85 : 1 }]}
            accessibilityLabel={editingId ? "บันทึกการแก้ไขผลการวิ่ง" : "บันทึกผลการวิ่ง"}
          >
            <Ionicons name="checkmark-circle-outline" size={20} color={colors.onDark} />
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>
              {editingId ? "บันทึกการแก้ไข" : "บันทึกผลการวิ่ง"}
            </Text>
          </Pressable>
          <Pressable
            onPress={closeForm}
            style={({ pressed }) => [styles.ghostBtn, { borderColor: colors.line, opacity: pressed ? 0.8 : 1 }]}
            accessibilityLabel="ยกเลิกการกรอกผลการวิ่ง"
          >
            <Text style={[styles.ghostBtnText, { color: colors.inkSoft }]}>ยกเลิก</Text>
          </Pressable>
        </View>
      )}

      {savedMsg && (
        <View style={[styles.savedToast, { backgroundColor: colors.greenBg }]}>
          <Ionicons name="checkmark-circle" size={16} color={colors.green} />
          <Text style={[styles.savedToastText, { color: colors.green }]}>{savedMsg}</Text>
        </View>
      )}

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
        <Text style={[styles.cardTitle, { color: colors.ink }]}>ประวัติการวิ่ง</Text>
        {runLogs.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
            <Ionicons name="speedometer-outline" size={28} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.inkSoft }]}>ยังไม่มีผลการวิ่ง</Text>
            <Text style={[styles.emptySub, { color: colors.muted }]}>
              นำเข้าผลจาก Mi Fitness ด้านบน หรือกดเพิ่มผลการวิ่งเพื่อกรอกเองครับ
            </Text>
          </View>
        ) : (
          runLogs.map((run, idx) => {
            const warnings = runConsistencyWarnings(run);
            const pace = runPaceSecPerKm(run.distanceKm, run.durationSec);
            const expanded = expandedId === run.id;
            const fastestPace = run.splits && run.splits.length > 0
              ? Math.min(...run.splits.map((sp) => sp.paceSecPerKm))
              : null;
            const maxPace = run.splits && run.splits.length > 0
              ? Math.max(...run.splits.map((sp) => sp.paceSecPerKm))
              : 1;
            return (
              <View
                key={run.id}
                style={[
                  styles.runRow,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
                ]}
              >
                <Pressable
                  onPress={() => setExpandedId(expanded ? null : run.id)}
                  accessibilityLabel={`ผลการวิ่งวันที่ ${formatThaiShortDate(run.date)} ${num(run.distanceKm, 2)} กิโลเมตร แตะเพื่อ${expanded ? "พับ" : "ดูรายละเอียด"}`}
                  style={({ pressed }) => [styles.runHeader, pressed && { opacity: 0.82 }]}
                >
                  <View style={[styles.runIcon, { backgroundColor: colors.mint }]}>
                    <Ionicons name="speedometer" size={18} color={colors.deep} />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.runTitleLine}>
                      <Text style={[styles.runDist, { color: colors.ink }]}>
                        {num(run.distanceKm, 2)} กม.
                      </Text>
                      <Text style={[styles.runDate, { color: colors.muted }]}>
                        {formatThaiShortDate(run.date)}
                        {run.startedAt && run.startedAt.length >= 16 ? ` · ${run.startedAt.slice(11, 16)} น.` : ""}
                      </Text>
                    </View>
                    <Text style={[styles.runMeta, { color: colors.inkSoft }]}>
                      {formatRunDuration(run.durationSec)} นาที · เพซ {formatPace(pace)}/กม.
                      {run.caloriesKcal !== undefined ? ` · ${num(run.caloriesKcal)} kcal` : ""}
                      {run.steps !== undefined ? ` · ${num(run.steps)} ก้าว` : ""}
                    </Text>
                    <View style={styles.pillRow}>
                      {run.source ? (
                        <View style={[styles.pill, { backgroundColor: colors.blueBg }]}>
                          <Text style={[styles.pillText, { color: colors.blue }]}>{run.source}</Text>
                        </View>
                      ) : null}
                      {warnings.length > 0 && (
                        <View style={[styles.pill, { backgroundColor: colors.amberBg }]}>
                          <Ionicons name="warning" size={11} color={colors.amber} />
                          <Text style={[styles.pillText, { color: colors.amber }]}>
                            ตัวเลขไม่สอดคล้อง {warnings.length} จุด
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
                </Pressable>

                {expanded && (
                  <View style={styles.runDetail}>
                    {run.splits && run.splits.length > 0 && (
                      <View style={{ gap: 6 }}>
                        <Text style={[styles.detailTitle, { color: colors.ink }]}>เพซรายช่วง</Text>
                        {run.splits.map((sp, i) => {
                          const isFastest = fastestPace !== null && sp.paceSecPerKm === fastestPace;
                          return (
                            <View key={`${run.id}-split-${i}`} style={styles.splitRow}>
                              <Text style={[styles.splitLabel, { color: colors.inkSoft }]}>
                                {i + 1} · {num(sp.distanceKm, 2)} กม.
                              </Text>
                              <View style={[styles.splitTrack, { backgroundColor: colors.track }]}>
                                <View
                                  style={[
                                    styles.splitFill,
                                    {
                                      backgroundColor: isFastest ? colors.coral : colors.teal,
                                      width: `${Math.max(18, (sp.paceSecPerKm / maxPace) * 100)}%`,
                                    },
                                  ]}
                                />
                              </View>
                              <Text style={[styles.splitPace, { color: colors.ink }]}>
                                {formatPace(sp.paceSecPerKm)}
                              </Text>
                              {isFastest && (
                                <View style={[styles.pill, { backgroundColor: colors.coralSoft }]}>
                                  <Text style={[styles.pillText, { color: colors.coral }]}>เร็วสุด</Text>
                                </View>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )}
                    {(run.cadenceAvgSpm !== undefined || run.strideAvgCm !== undefined) && (
                      <View style={styles.metricRow}>
                        {run.cadenceAvgSpm !== undefined && (
                          <View style={[styles.metricBox, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
                            <Text style={[styles.metricLabel, { color: colors.muted }]}>จังหวะก้าว</Text>
                            <Text style={[styles.metricVal, { color: colors.ink }]}>
                              {num(run.cadenceAvgSpm)} SPM
                            </Text>
                            {run.cadenceMaxSpm !== undefined && (
                              <Text style={[styles.metricSub, { color: colors.muted }]}>
                                สูงสุด {num(run.cadenceMaxSpm)} SPM
                              </Text>
                            )}
                          </View>
                        )}
                        {run.strideAvgCm !== undefined && (
                          <View style={[styles.metricBox, { backgroundColor: colors.cardSoft, borderColor: colors.line }]}>
                            <Text style={[styles.metricLabel, { color: colors.muted }]}>ช่วงก้าว</Text>
                            <Text style={[styles.metricVal, { color: colors.ink }]}>
                              {num(run.strideAvgCm)} ซม.
                            </Text>
                            {run.strideMaxCm !== undefined && (
                              <Text style={[styles.metricSub, { color: colors.muted }]}>
                                สูงสุด {num(run.strideMaxCm)} ซม.
                              </Text>
                            )}
                          </View>
                        )}
                      </View>
                    )}
                    {warnings.length > 0 && (
                      <View style={[styles.warnBox, { backgroundColor: colors.amberBg, borderColor: colors.amber }]}>
                        <Ionicons name="warning-outline" size={16} color={colors.amber} />
                        <View style={{ flex: 1, gap: 4 }}>
                          {warnings.map((w) => (
                            <Text key={w} style={[styles.warnText, { color: colors.amber }]}>{w}</Text>
                          ))}
                        </View>
                      </View>
                    )}
                    {run.note ? (
                      <Text style={[styles.noteText, { color: colors.muted }]}>“{run.note}”</Text>
                    ) : null}
                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => startEdit(run)}
                        style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.mint, opacity: pressed ? 0.85 : 1 }]}
                        accessibilityLabel={`แก้ไขผลการวิ่งวันที่ ${formatThaiShortDate(run.date)}`}
                      >
                        <Ionicons name="create-outline" size={17} color={colors.deep} />
                        <Text style={[styles.actionBtnText, { color: colors.deep }]}>แก้ไข</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => confirmDelete(run)}
                        style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.redBg, opacity: pressed ? 0.85 : 1 }]}
                        accessibilityLabel={`ลบผลการวิ่งวันที่ ${formatThaiShortDate(run.date)}`}
                      >
                        <Ionicons name="trash-outline" size={17} color={colors.red} />
                        <Text style={[styles.actionBtnText, { color: colors.red }]}>ลบ</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            );
          })
        )}
      </View>

      <Text style={[styles.hint, { color: colors.muted, marginBottom: 4 }]}>
        ตอนนี้กรอกผลวิ่งเองเท่านั้น ยังไม่เชื่อม Mi Fitness / Health Connect อัตโนมัติ
        และไม่เก็บแผนที่เส้นทาง GPS ข้อมูลเก็บในเครื่องนี้เท่านั้น
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 28, fontWeight: "800", letterSpacing: -0.4 },
  sub: { fontSize: 15, marginTop: 2, marginBottom: 14, lineHeight: 21 },
  periodRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  periodCard: { flex: 1, borderRadius: 20, borderWidth: 1, padding: 12, gap: 2 },
  periodLabel: { fontSize: 12.5, fontWeight: "700" },
  periodDist: { fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"] },
  periodUnit: { fontSize: 13, fontWeight: "700" },
  periodMeta: { fontSize: 12, fontWeight: "600", lineHeight: 16, fontVariant: ["tabular-nums"] },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, marginBottom: 12 },
  cardTitle: { fontSize: 18, fontWeight: "800", marginBottom: 12 },
  bodyText: { fontSize: 14.5, lineHeight: 21, marginBottom: 12 },
  hint: { fontSize: 12.5, lineHeight: 18, marginTop: 8 },
  bestRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  bestText: { flex: 1, fontSize: 14.5, fontWeight: "600", lineHeight: 20 },
  weekBars: { flexDirection: "row", gap: 6, alignItems: "flex-end" },
  weekCol: { flex: 1, alignItems: "center", gap: 5 },
  weekVal: { fontSize: 11.5, fontWeight: "700", fontVariant: ["tabular-nums"], minHeight: 15 },
  weekTrack: {
    width: "100%", maxWidth: 30, height: 84, borderRadius: 8,
    justifyContent: "flex-end", overflow: "hidden",
  },
  weekFill: { width: "100%", borderRadius: 8 },
  weekLabel: { fontSize: 10.5, fontWeight: "600" },
  primaryBtn: {
    minHeight: 56, borderRadius: 16, marginTop: 4,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
  },
  primaryBtnText: { fontSize: 16, fontWeight: "800" },
  ghostBtn: {
    minHeight: 48, borderRadius: 14, borderWidth: 1, marginTop: 8,
    alignItems: "center", justifyContent: "center",
  },
  ghostBtnText: { fontSize: 15, fontWeight: "700" },
  fieldRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  fieldCol: { flex: 1, gap: 5 },
  fieldFull: { gap: 5, marginBottom: 10 },
  fieldLabel: { fontSize: 13, fontWeight: "700", lineHeight: 18 },
  input: {
    borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 11,
    fontSize: 16, fontVariant: ["tabular-nums"],
  },
  previewBox: {
    flexDirection: "row", alignItems: "center", gap: 7,
    borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, marginBottom: 10,
  },
  previewText: { fontSize: 14.5, fontWeight: "800", fontVariant: ["tabular-nums"] },
  warnBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 7,
    borderWidth: 1, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, marginBottom: 10,
  },
  warnText: { flex: 1, fontSize: 13.5, fontWeight: "600", lineHeight: 19 },
  savedToast: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, marginBottom: 12,
  },
  savedToastText: { flex: 1, fontSize: 13.5, fontWeight: "700", lineHeight: 19, textAlign: "center" },
  empty: {
    alignItems: "center", borderRadius: 16, borderWidth: 1,
    paddingVertical: 22, paddingHorizontal: 16, gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700" },
  emptySub: { fontSize: 13.5, lineHeight: 19, textAlign: "center" },
  runRow: { paddingVertical: 12 },
  runHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  runIcon: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", marginTop: 2 },
  runTitleLine: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  runDist: { fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  runDate: { fontSize: 13, fontWeight: "600" },
  runMeta: { fontSize: 13.5, fontWeight: "600", lineHeight: 19, fontVariant: ["tabular-nums"] },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: {
    flexDirection: "row", alignItems: "center", gap: 3,
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999,
  },
  pillText: { fontSize: 11.5, fontWeight: "700" },
  runDetail: { marginTop: 12, marginLeft: 50, gap: 12 },
  detailTitle: { fontSize: 14.5, fontWeight: "800" },
  splitRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  splitLabel: { width: 76, fontSize: 12.5, fontWeight: "600", fontVariant: ["tabular-nums"] },
  splitTrack: { flex: 1, height: 16, borderRadius: 8, overflow: "hidden" },
  splitFill: { height: "100%", borderRadius: 8 },
  splitPace: { width: 52, fontSize: 13.5, fontWeight: "800", textAlign: "right", fontVariant: ["tabular-nums"] },
  metricRow: { flexDirection: "row", gap: 10 },
  metricBox: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 12, gap: 2 },
  metricLabel: { fontSize: 12, fontWeight: "600" },
  metricVal: { fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },
  metricSub: { fontSize: 12.5, fontWeight: "600" },
  noteText: { fontSize: 13.5, fontStyle: "italic", lineHeight: 19 },
  actionRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1, minHeight: 48, borderRadius: 14,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
  },
  actionBtnText: { fontSize: 15, fontWeight: "800" },
});
