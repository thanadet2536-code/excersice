import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, BackHandler, Modal, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput,
  View, useColorScheme,
} from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  configureCoachAudioMode, getThaiVoices, playCueSound, speakCoach, stopCoachSpeech,
} from "./src/audio/coachAudio";
import type { ThaiVoiceInfo } from "./src/audio/coachAudio";
import { CATEGORIES, DISCLAIMER, EXERCISES, QUICK_ROUTINES, WALK, WEEK_PLAN, exerciseById } from "./src/data";
import type { BlockId, Category, Exercise } from "./src/data";
import { syncDailyAndPostureReminders } from "./src/notifications/reminderService";
import {
  buildDetailFullNarration, buildExportJson, buildSession, buildVoiceSampleSpeech,
  clampWalkTargetMin, coachPersonaConfig, dayActivityStatus, dayPlanGroups, defaultProfile,
  equipmentLabels, formatDuration, formatTempoSummary, formatThaiShortDate, nextWalkTarget,
  parseImportJson, planExerciseIds, programWeek, pullExerciseIds, resolveRange, resolveText, sanitizeRunLogs,
  setLevelWithWalkSync, shouldPromptMondayWaist, streakDays, todayKey, weekStripStatus,
} from "./src/domain";
import type { BodyLog, CoachPersona, Profile, RunLog, SessionLog, ThemeMode } from "./src/domain";
import { ExerciseFigure } from "./src/components/ExerciseFigure";
import { UpdateManager } from "./src/components/UpdateManager";
import type { UpdateManagerHandle } from "./src/components/UpdateManager";
import { getInstalledVersion } from "./src/update/updateService";
import { LivePlayer } from "./src/screens/LivePlayer";
import { ProgressTab } from "./src/screens/ProgressTab";
import { RunTab } from "./src/screens/RunTab";
import { WalkPlayer } from "./src/screens/WalkPlayer";
import { thaiFont, withThaiFonts } from "./src/theme";
import type { AppColors } from "./src/theme";

export const C: AppColors = {
  bg: "#F8F5EF",
  card: "#FFFFFF",
  cardSoft: "#F2EFE8",
  line: "#E4DDD0",
  ink: "#142B22",
  inkSoft: "#3E564C",
  muted: "#6A7A73",
  onDark: "#FFFFFF",
  onDarkSoft: "#D6EAE1",
  deep: "#123B2F",
  brandInk: "#123B2F",
  teal: "#0E7C6B",
  mint: "#DCF2E8",
  lime: "#D2EC73",
  coral: "#D44B27",
  coralSoft: "#FDECE7",
  cream: "#FFF7E6",
  green: "#067647",
  greenBg: "#E8F7EE",
  blue: "#1559C4",
  blueBg: "#ECF4FF",
  amber: "#A84307",
  amberBg: "#FFF4E0",
  red: "#B42318",
  redBg: "#FFF0EE",
  overlay: "rgba(12, 26, 20, 0.56)",
  heroBlob1: "rgba(210, 236, 115, 0.16)",
  heroBlob2: "rgba(212, 75, 39, 0.22)",
  track: "#E5EAE6",
};

const LIGHT_C: AppColors = C;

export const C_DARK: AppColors = {
  bg: "#0D1A15",
  card: "#14261F",
  cardSoft: "#1B3128",
  line: "#274438",
  ink: "#EEF6F1",
  inkSoft: "#BFD4C9",
  muted: "#89A497",
  onDark: "#FFFFFF",
  onDarkSoft: "#D6EAE1",
  deep: "#114234",
  brandInk: "#6EE7C8",
  teal: "#27B29B",
  mint: "#C7ECE0",
  lime: "#D2EC73",
  coral: "#E55A35",
  coralSoft: "#351B15",
  cream: "#2C2618",
  green: "#22A86E",
  greenBg: "#10291D",
  blue: "#3B82F6",
  blueBg: "#142642",
  amber: "#F59E0B",
  amberBg: "#332410",
  red: "#E1493E",
  redBg: "#361818",
  overlay: "rgba(4, 10, 8, 0.72)",
  heroBlob1: "rgba(210, 236, 115, 0.14)",
  heroBlob2: "rgba(229, 90, 53, 0.20)",
  track: "#223A30",
};

type AppStyles = ReturnType<typeof createStyles>;
const ThemeContext = createContext<{ colors: AppColors; isDark: boolean; s: AppStyles }>({
  colors: LIGHT_C,
  isDark: false,
  s: createStyles(LIGHT_C, false),
});

type Tab = "today" | "library" | "run" | "progress" | "settings";
type Screen =
  | { name: "main" }
  | { name: "detail"; id: string }
  | { name: "player"; ids: string[]; quick: boolean }
  | { name: "walk" };

const STORE_KEY = "posturecoach:v1";
const DAY_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const PULL_LABELS: Record<Profile["pullChoice"], string> = {
  auto: "อัตโนมัติ",
  band: "ใช้ยางยืด",
  row: "ดัมเบล / ขวดน้ำ",
  both: "ทำทั้ง 2 ท่า",
};
const PULL_DESC: Record<Profile["pullChoice"], string> = {
  auto: "เลือกให้อัตโนมัติตามอุปกรณ์ที่คุณมี",
  band: "ใช้ท่าดึงหลังบนด้วยยางยืด",
  row: "ใช้ท่าดึงหลังบนด้วยดัมเบลหรือขวดน้ำ",
  both: "ฝึกครบทั้งท่าดึงยางและท่าดัมเบล",
};

function catAccent(cat: Category | BlockId, colors: AppColors): { fg: string; bg: string } {
  switch (cat) {
    case "release":
      return { fg: colors.amber, bg: colors.amberBg };
    case "core":
      return { fg: colors.teal, bg: colors.mint };
    case "neck_shoulder":
      return { fg: colors.blue, bg: colors.blueBg };
    case "upper":
      return { fg: colors.coral, bg: colors.coralSoft };
    case "lower":
    case "strength":
      return { fg: colors.brandInk, bg: colors.cardSoft };
  }
}

function summary(ex: Exercise, profile: Profile, week: number): string {
  const sets = resolveRange(ex.sets, profile, week);
  if (ex.mode === "hold") {
    return `${sets} เซต · ${ex.sides === "each" ? "ข้างละ " : ""}${resolveRange(ex.holdSec ?? 30, profile, week)} วิ`;
  }
  return `${sets} เซต · ${ex.sides === "each" ? "ข้างละ " : ""}${resolveRange(ex.reps ?? 10, profile, week)} ครั้ง`;
}

function formatThaiFullDate(dateKey: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey);
  if (!m) return dateKey;
  const buddhistYear = parseInt(m[1], 10) + 543;
  return `${formatThaiShortDate(dateKey)} ${buddhistYear}`;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    NotoSansThai_400Regular: require("./assets/fonts/NotoSansThai-Regular.ttf"),
    NotoSansThai_600SemiBold: require("./assets/fonts/NotoSansThai-SemiBold.ttf"),
    NotoSansThai_700Bold: require("./assets/fonts/NotoSansThai-Bold.ttf"),
    NotoSansThai_800ExtraBold: require("./assets/fonts/NotoSansThai-ExtraBold.ttf"),
  });
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <MainApp fontsLoaded={Boolean(fontsLoaded)} />
    </SafeAreaProvider>
  );
}

function MainApp({ fontsLoaded }: { fontsLoaded: boolean }) {
  const insets = useSafeAreaInsets();
  const systemScheme = useColorScheme();
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState<Profile>(() => defaultProfile());
  const [logs, setLogs] = useState<SessionLog[]>([]);
  const [bodyLogs, setBodyLogs] = useState<BodyLog[]>([]);
  const [runLogs, setRunLogs] = useState<RunLog[]>([]);
  const [tab, setTab] = useState<Tab>("today");
  const [screen, setScreen] = useState<Screen>({ name: "main" });
  const [quick, setQuick] = useState(false);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => todayKey());
  const [libFilter, setLibFilter] = useState<"all" | Category>("all");
  const [showWalkLock, setShowWalkLock] = useState(false);
  const updateRef = useRef<UpdateManagerHandle>(null);

  const themeMode = profile.settings.themeMode ?? "system";
  const isDark = themeMode === "dark" || (themeMode === "system" && systemScheme === "dark");
  const C = isDark ? C_DARK : LIGHT_C;
  const s = useMemo(() => createStyles(C, fontsLoaded), [C, fontsLoaded]);
  const themeVal = useMemo(() => ({ colors: C, isDark, s }), [C, isDark, s]);

  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY).then((raw) => {
      if (raw) {
        try {
          const data = JSON.parse(raw);
          if (data.profile) {
            const def = defaultProfile();
            const merged: Profile = {
              ...def,
              ...data.profile,
              settings: { ...def.settings, ...data.profile.settings },
            };
            setProfile(merged);
            setQuick(Boolean(merged.settings.quickDefault));
          }
          if (Array.isArray(data.logs)) setLogs(data.logs);
          if (Array.isArray(data.bodyLogs)) setBodyLogs(data.bodyLogs);
          // v0.3.0 storage has no runLogs -> sanitize returns [] (migration-safe)
          setRunLogs(sanitizeRunLogs(data.runLogs));
        } catch {
          // start fresh on corrupt storage
        }
      }
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) {
      AsyncStorage.setItem(STORE_KEY, JSON.stringify({ profile, logs, bodyLogs, runLogs })).catch(() => {});
    }
  }, [loaded, profile, logs, bodyLogs, runLogs]);

  const week = programWeek(profile.programStartDate);
  useEffect(() => {
    if (loaded && profile.disclaimerAcceptedAt) {
      setProfile((p) => nextWalkTarget(p, logs, week));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, week]);

  useEffect(() => {
    if (loaded && profile.disclaimerAcceptedAt && profile.settings.trainingReminderEnabled) {
      void syncDailyAndPostureReminders(profile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loaded,
    profile.equipment.dumbbell,
    profile.equipment.band,
    profile.pullChoice,
    profile.walkTargetMin,
    profile.settings.quickDefault,
  ]);

  const painCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of logs) {
      for (const id of log.painExIds) map[id] = (map[id] ?? 0) + 1;
    }
    return map;
  }, [logs]);

  if (!loaded) {
    return (
      <ThemeContext.Provider value={themeVal}>
        <View style={[s.root, s.center]}>
          <StatusBar style={isDark ? "light" : "dark"} />
          <View style={s.splashLogo}>
            <Ionicons name="body" size={34} color={C.lime} />
          </View>
          <Text style={s.h1}>PostureCoach</Text>
          <Text style={s.muted}>กำลังเปิดโปรแกรม…</Text>
        </View>
      </ThemeContext.Provider>
    );
  }

  if (!profile.disclaimerAcceptedAt) {
    return (
      <ThemeContext.Provider value={themeVal}>
        <Onboarding
          onDone={(p) => {
            setProfile(p);
            setQuick(p.settings.quickDefault);
            setSelectedDateKey(todayKey());
          }}
        />
      </ThemeContext.Provider>
    );
  }

  if (screen.name === "detail") {
    return (
      <ThemeContext.Provider value={themeVal}>
        <Detail
          id={screen.id}
          profile={profile}
          week={week}
          painCount={painCounts[screen.id] ?? 0}
          onBack={() => setScreen({ name: "main" })}
          onTry={() => setScreen({ name: "player", ids: [screen.id], quick: false })}
        />
      </ThemeContext.Provider>
    );
  }

  if (screen.name === "player") {
    return (
      <ThemeContext.Provider value={themeVal}>
        <LivePlayer
          ids={screen.ids}
          quick={screen.quick}
          profile={profile}
          week={week}
          colors={C}
          isDark={isDark}
          onExit={() => setScreen({ name: "main" })}
          onSave={(log) => {
            setLogs((prev) => [log, ...prev]);
            setScreen({ name: "main" });
            setTab("progress");
          }}
        />
      </ThemeContext.Provider>
    );
  }

  if (screen.name === "walk") {
    return (
      <ThemeContext.Provider value={themeVal}>
        <WalkPlayer
          profile={profile}
          colors={C}
          isDark={isDark}
          onExit={() => setScreen({ name: "main" })}
          onSave={(log) => {
            setLogs((prev) => [log, ...prev]);
            setScreen({ name: "main" });
            setTab("progress");
          }}
        />
      </ThemeContext.Provider>
    );
  }

  const today = new Date();
  const realTodayKey = todayKey(today);
  const strip = weekStripStatus(logs, today);
  const selectedStripItem = strip.find((d) => d.dateKey === selectedDateKey);
  const selectedDate = selectedStripItem ? selectedStripItem.date : today;
  const isViewingToday = selectedDate.getDay() === today.getDay() && todayKey(selectedDate) === realTodayKey;
  const plan = WEEK_PLAN[selectedDate.getDay()];
  const groups = dayPlanGroups(selectedDate, profile);
  const ids = planExerciseIds(selectedDate, profile);
  const normalEst = buildSession({ exerciseIds: ids, profile, week, quick: false }).estSec;
  const quickEst = buildSession({ exerciseIds: ids, profile, week, quick: true }).estSec;
  const activeEst = quick ? quickEst : normalEst;
  const dayStatus = dayActivityStatus(logs, selectedDate);
  const doneSelectedDay = dayStatus.workoutDone;
  const doneWalkSelectedDay = dayStatus.walkDone;
  const showWaistPrompt = shouldPromptMondayWaist(bodyLogs, today);
  const streak = streakDays(logs, today);

  const filteredCategories = (Object.keys(CATEGORIES) as Category[]).filter(
    (cat) => libFilter === "all" || libFilter === cat,
  );

  const tabItems: { key: Tab; icon: keyof typeof Ionicons.glyphMap; activeIcon: keyof typeof Ionicons.glyphMap; label: string }[] = [
    { key: "today", icon: "home-outline", activeIcon: "home", label: "วันนี้" },
    { key: "library", icon: "grid-outline", activeIcon: "grid", label: "คลังท่า" },
    { key: "run", icon: "speedometer-outline", activeIcon: "speedometer", label: "วิ่ง" },
    { key: "progress", icon: "stats-chart-outline", activeIcon: "stats-chart", label: "ความคืบหน้า" },
    { key: "settings", icon: "settings-outline", activeIcon: "settings", label: "ตั้งค่า" },
  ];

  return (
    <ThemeContext.Provider value={themeVal}>
      <View style={s.root}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <ScrollView
        contentContainerStyle={[
          s.page,
          { paddingTop: insets.top + 14, paddingBottom: Math.max(insets.bottom + 94, 108) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {tab === "today" && (
          <>
            <View style={s.header}>
              <View style={{ flex: 1 }}>
                <Text style={s.headerMeta}>
                  {DAY_TH[today.getDay()]} {formatThaiShortDate(realTodayKey)} · สัปดาห์ที่ {week}
                </Text>
                <Text style={s.brandTitle}>PostureCoach</Text>
              </View>
              <Pressable
                onPress={() => setTab("progress")}
                style={({ pressed }) => [s.streakPill, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name="flame" size={18} color={C.coral} />
                <Text style={s.streakNum}>{streak}</Text>
                <Text style={s.streakLabel}>วัน</Text>
              </Pressable>
            </View>

            <View style={s.weekCard}>
              <View style={s.weekRow}>
                {strip.map((d) => {
                  const selected = d.dateKey === todayKey(selectedDate);
                  const dPlan = WEEK_PLAN[d.dayOfWeek];
                  const tag = dPlan.walk ? "เดิน" : d.dayOfWeek === 0 ? "พัก" : "เวท";
                  return (
                    <Pressable
                      key={d.dateKey}
                      onPress={() => setSelectedDateKey(d.dateKey)}
                      style={[
                        s.dayTile,
                        selected && s.dayTileSelected,
                        !selected && d.isToday && s.dayTileToday,
                      ]}
                    >
                      <Text style={[s.dayLabel, selected && { color: C.onDark }]}>
                        {DAY_TH[d.dayOfWeek]}
                      </Text>
                      <Text style={[s.dayTag, selected && { color: C.lime }]}>{tag}</Text>
                      <View style={s.dayDotSlot}>
                        {d.allPlannedDone ? (
                          <Ionicons
                            name="checkmark-circle"
                            size={14}
                            color={selected ? C.lime : C.green}
                          />
                        ) : d.partialDone ? (
                          <Ionicons
                            name="time"
                            size={14}
                            color={selected ? C.lime : C.amber}
                          />
                        ) : d.isToday ? (
                          <View style={[s.todayDot, { backgroundColor: selected ? C.lime : C.teal }]} />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              {!isViewingToday && (
                <Pressable onPress={() => setSelectedDateKey(realTodayKey)} style={s.backTodayRow}>
                  <Ionicons name="return-up-back" size={15} color={C.teal} />
                  <Text style={s.backTodayText}>กำลังดูแผนวัน{DAY_TH[selectedDate.getDay()]} · แตะเพื่อกลับวันนี้</Text>
                </Pressable>
              )}
            </View>

            <View style={s.hero}>
              <View style={s.heroBlob1} />
              <View style={s.heroBlob2} />
              <View style={s.heroTopRow}>
                <Text style={s.heroKicker}>
                  {isViewingToday ? "แผนวันนี้" : `แผนวัน${DAY_TH[selectedDate.getDay()]}`} · {DAY_TH[selectedDate.getDay()]}
                </Text>
                {doneSelectedDay && (
                  <View style={s.doneBadge}>
                    <Ionicons name="checkmark-circle" size={14} color={C.deep} />
                    <Text style={s.doneBadgeText}>ทำครบแล้ว</Text>
                  </View>
                )}
              </View>
              <Text style={s.heroTitle}>{plan.title}</Text>
              <Text style={s.heroSub}>
                {ids.length} ท่า · {formatDuration(activeEst)}
                {quick ? " (โหมดเร่งด่วน)" : ""}
              </Text>
              <Pressable
                onPress={() => setScreen({ name: "player", ids, quick })}
                style={({ pressed }) => [s.heroCta, pressed && { opacity: 0.88 }]}
              >
                <Ionicons name="play" size={22} color={C.onDark} />
                <Text style={s.heroCtaText}>เริ่มฝึกท่าทาง</Text>
              </Pressable>
            </View>

            <View style={s.modeCard}>
              <View style={s.modeSeg}>
                <Pressable
                  onPress={() => setQuick(false)}
                  style={[s.modeBtn, !quick && s.modeBtnActive]}
                >
                  <Text style={[s.modeBtnTitle, !quick && { color: C.brandInk }]}>โหมดปกติ</Text>
                  <Text style={[s.modeBtnSub, !quick && { color: C.teal }]}>
                    ครบเซต {formatDuration(normalEst)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setQuick(true)}
                  style={[s.modeBtn, quick && s.modeBtnActive]}
                >
                  <Text style={[s.modeBtnTitle, quick && { color: C.brandInk }]}>โหมดเร่งด่วน</Text>
                  <Text style={[s.modeBtnSub, quick && { color: C.teal }]}>
                    1 เซต {formatDuration(quickEst)}
                  </Text>
                </Pressable>
              </View>
            </View>

            {plan.walk ? (
              <View style={[s.walkHeroCard, doneWalkSelectedDay && { borderColor: C.green, backgroundColor: C.greenBg }]}>
                <View style={s.walkIconBox}>
                  <Ionicons name="walk" size={26} color={doneWalkSelectedDay ? C.green : C.blue} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={s.walkTitleRow}>
                    <Text style={s.walkTitle}>เดินเร็ว Zone 2</Text>
                    {doneWalkSelectedDay && (
                      <View style={s.walkDonePill}>
                        <Ionicons name="checkmark-circle" size={13} color={C.green} />
                        <Text style={s.walkDonePillText}>เดินครบแล้ว</Text>
                      </View>
                    )}
                  </View>
                  <Text style={s.walkSub}>
                    เป้าปัจจุบัน {profile.walkTargetMin} นาที · เช็กลิสต์ล็อกความสูงก่อนเดิน
                  </Text>
                </View>
                <Pressable
                  onPress={() => setScreen({ name: "walk" })}
                  style={({ pressed }) => [
                    s.walkStartBtn,
                    doneWalkSelectedDay && { backgroundColor: C.green },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={s.walkStartText}>{doneWalkSelectedDay ? "เดินเพิ่ม" : "เริ่มเดิน"}</Text>
                </Pressable>
              </View>
            ) : null}

            {showWaistPrompt && (
              <Pressable
                onPress={() => setTab("progress")}
                style={({ pressed }) => [s.waistCard, pressed && { opacity: 0.88 }]}
              >
                <View style={s.waistIcon}>
                  <Ionicons name="resize-outline" size={22} color={C.amber} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.waistTitle}>วันจันทร์แล้ว อย่าลืมวัดรอบเอว</Text>
                  <Text style={s.waistSub}>แตะเพื่อบันทึกและดูแนวโน้มประจำสัปดาห์</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={C.amber} />
              </Pressable>
            )}

            <View style={s.sectionHead}>
              <Text style={s.sectionTitle}>รายการท่าฝึก</Text>
              <Text style={s.sectionCount}>{ids.length} ท่า</Text>
            </View>

            {groups.map((g) => {
              const accent = catAccent(g.blockId, C);
              return (
                <View key={g.blockId} style={s.groupWrap}>
                  <View style={s.groupHeader}>
                    <View style={[s.groupDot, { backgroundColor: accent.fg }]} />
                    <Text style={s.groupTitle}>{g.title}</Text>
                    <Text style={s.groupCount}>{g.exerciseIds.length}</Text>
                  </View>
                  {g.exerciseIds.map((id, idx) => (
                    <ExerciseRow
                      key={`${g.blockId}-${id}-${idx}`}
                      ex={exerciseById(id)}
                      index={idx}
                      accent={accent}
                      profile={profile}
                      week={week}
                      painCount={painCounts[id] ?? 0}
                      onPress={() => setScreen({ name: "detail", id })}
                    />
                  ))}
                </View>
              );
            })}

            {!plan.walk && (
              <View style={[s.walkCompactCard, doneWalkSelectedDay && { borderColor: C.green, backgroundColor: C.greenBg }]}>
                <View style={s.walkIconBox}>
                  <Ionicons name="walk-outline" size={24} color={doneWalkSelectedDay ? C.green : C.blue} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.walkCompactTitle}>
                    {doneWalkSelectedDay ? "เดิน Zone 2 วันนี้เรียบร้อยแล้ว" : "อยากเดินเสริมวันนี้ไหม?"}
                  </Text>
                  <Text style={s.muted}>เดินเร็ว Zone 2 · เป้า {profile.walkTargetMin} นาที</Text>
                </View>
                <Pressable
                  onPress={() => setScreen({ name: "walk" })}
                  style={({ pressed }) => [s.walkCompactBtn, pressed && { opacity: 0.8 }]}
                >
                  <Text style={s.walkCompactBtnText}>{doneWalkSelectedDay ? "เดินเพิ่ม" : "เริ่มเดิน"}</Text>
                </Pressable>
              </View>
            )}

            <View style={[s.sectionHead, { marginTop: 18 }]}>
              <Text style={s.sectionTitle}>ฝึกด่วนเฉพาะจุด</Text>
              <Text style={s.sectionCount}>ทำระหว่างวันได้</Text>
            </View>
            <View style={{ gap: 8 }}>
              {QUICK_ROUTINES.map((r) => {
                const est = buildSession({ exerciseIds: r.exerciseIds, profile, week, quick: r.quick }).estSec;
                return (
                  <View key={r.id} style={s.routineCard}>
                    <View style={s.routineIcon}>
                      <Ionicons name="flash-outline" size={22} color={C.teal} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.routineTitle}>{r.title}</Text>
                      <Text style={s.routineSub}>{r.subtitle} · {formatDuration(est)}</Text>
                    </View>
                    <Pressable
                      onPress={() => setScreen({ name: "player", ids: r.exerciseIds, quick: r.quick })}
                      style={({ pressed }) => [s.routineBtn, pressed && { opacity: 0.85 }]}
                    >
                      <Ionicons name="play" size={16} color={C.onDark} />
                      <Text style={s.routineBtnText}>เริ่ม</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {tab === "library" && (
          <>
            <Text style={s.h1}>คลังท่า</Text>
            <Text style={s.muted}>12 ท่าหลัก (13 รายการ) พร้อมคู่มือเดินเร็ว Zone 2</Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.filterRow}
            >
              {([
                ["all", "ทั้งหมด (13)"],
                ["release", "คลายกล้ามเนื้อ"],
                ["core", "แกนกลาง"],
                ["neck_shoulder", "คอและไหล่"],
                ["strength", "เวท"],
              ] as const).map(([key, label]) => {
                const active = libFilter === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setLibFilter(key)}
                    style={[s.filterChip, active && s.filterChipActive]}
                  >
                    <Text style={[s.filterChipText, active && { color: C.onDark }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {libFilter === "all" && (
              <View style={s.libWalkCard}>
                <View style={s.libWalkTop}>
                  <View style={s.walkIconBox}>
                    <Ionicons name="walk" size={26} color={C.blue} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitleNoMargin}>เดินเร็ว Zone 2</Text>
                    <Text style={s.muted}>เป้าปัจจุบัน {profile.walkTargetMin} นาที · อ. / พฤ. / ส.</Text>
                  </View>
                </View>
                <Text style={s.libWalkHint}>พูดเป็นประโยคสั้นได้ แต่ร้องเพลงไม่ไหว</Text>
                <Pressable
                  onPress={() => setShowWalkLock((v) => !v)}
                  style={s.lockToggle}
                >
                  <Text style={s.lockToggleText}>เช็กลิสต์ “ล็อกความสูง” 4 ข้อ</Text>
                  <Ionicons name={showWalkLock ? "chevron-up" : "chevron-down"} size={18} color={C.blue} />
                </Pressable>
                {showWalkLock && (
                  <View style={s.lockMiniList}>
                    {WALK.postureLock.map((item, idx) => (
                      <View key={item} style={s.lockMiniItem}>
                        <Text style={s.lockMiniNum}>{idx + 1}.</Text>
                        <Text style={s.lockMiniText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                )}
                <Pressable
                  onPress={() => setScreen({ name: "walk" })}
                  style={({ pressed }) => [s.softBtn, { backgroundColor: C.blueBg, marginTop: 12 }, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name="walk" size={20} color={C.blue} />
                  <Text style={[s.softBtnText, { color: C.blue }]}>เริ่มเดิน {profile.walkTargetMin} นาที</Text>
                </Pressable>
              </View>
            )}

            {filteredCategories.map((cat) => {
              const accent = catAccent(cat, C);
              const items = EXERCISES.filter((e) => e.category === cat);
              return (
                <View key={cat} style={s.groupWrap}>
                  <View style={s.groupHeader}>
                    <View style={[s.groupDot, { backgroundColor: accent.fg }]} />
                    <Text style={s.groupTitle}>{CATEGORIES[cat]}</Text>
                    <Text style={s.groupCount}>{items.length}</Text>
                  </View>
                  {items.map((ex, i) => (
                    <ExerciseRow
                      key={ex.id}
                      ex={ex}
                      index={i}
                      accent={accent}
                      profile={profile}
                      week={week}
                      painCount={painCounts[ex.id] ?? 0}
                      onPress={() => setScreen({ name: "detail", id: ex.id })}
                    />
                  ))}
                </View>
              );
            })}
          </>
        )}

        {tab === "run" && (
          <RunTab runLogs={runLogs} setRunLogs={setRunLogs} colors={C} />
        )}

        {tab === "progress" && (
          <ProgressTab
            logs={logs}
            setLogs={setLogs}
            bodyLogs={bodyLogs}
            setBodyLogs={setBodyLogs}
            walkTargetMin={profile.walkTargetMin}
            colors={C}
          />
        )}

        {tab === "settings" && (
          <Settings
            profile={profile}
            setProfile={setProfile}
            logs={logs}
            bodyLogs={bodyLogs}
            runLogs={runLogs}
            onRestore={(restored) => {
              setProfile(restored.profile);
              setLogs(restored.logs);
              setBodyLogs(restored.bodyLogs);
              setRunLogs(restored.runLogs);
              setQuick(Boolean(restored.profile.settings.quickDefault));
            }}
            onCheckUpdate={() => updateRef.current?.checkManually()}
            onReset={() =>
              Alert.alert("รีเซ็ตโปรแกรม?", "ประวัติการฝึกและค่าที่บันทึกไว้ทั้งหมดจะถูกลบ", [
                { text: "ยกเลิก", style: "cancel" },
                {
                  text: "รีเซ็ต",
                  style: "destructive",
                  onPress: () => {
                    setLogs([]);
                    setBodyLogs([]);
                    setRunLogs([]);
                    setProfile(defaultProfile());
                    setQuick(false);
                  },
                },
              ])
            }
          />
        )}
      </ScrollView>

      <UpdateManager ref={updateRef} colors={C} />

      <View style={[s.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {tabItems.map((item) => {
          const active = tab === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setTab(item.key)}
              style={[s.tabItem, active && s.tabItemActive]}
            >
              <Ionicons
                name={active ? item.activeIcon : item.icon}
                size={22}
                color={active ? C.deep : C.muted}
              />
              <Text
                style={[s.tabLabel, active && { color: C.deep }, active && thaiFont("800", fontsLoaded)]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      </View>
    </ThemeContext.Provider>
  );
}

function ExerciseRow({
  ex,
  index,
  accent,
  profile,
  week,
  painCount,
  onPress,
}: {
  ex: Exercise;
  index: number;
  accent: { fg: string; bg: string };
  profile: Profile;
  week: number;
  painCount: number;
  onPress: () => void;
}) {
  const { colors: C, s } = useContext(ThemeContext);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.exRow, pressed && { opacity: 0.82 }]}
    >
      <View style={[s.exNum, { backgroundColor: accent.bg }]}>
        <Text style={[s.exNumText, { color: accent.fg }]}>{index + 1}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={s.exTitleLine}>
          <Text style={s.exName} numberOfLines={2}>{ex.nameTh}</Text>
          {painCount >= 2 && (
            <Ionicons name="warning" size={16} color={C.red} style={{ marginTop: 3 }} />
          )}
        </View>
        <Text style={s.exEn}>{ex.nameEn}</Text>
        <View style={s.chips}>
          <View style={[s.chip, { backgroundColor: accent.bg }]}>
            <Text style={[s.chipText, { color: accent.fg }]}>{summary(ex, profile, week)}</Text>
          </View>
          {equipmentLabels(ex, profile).map((lbl) => (
            <View key={lbl} style={[s.chip, { backgroundColor: C.cardSoft }]}>
              <Text style={[s.chipText, { color: C.inkSoft }]}>{lbl}</Text>
            </View>
          ))}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color={C.muted} style={{ marginTop: 10 }} />
    </Pressable>
  );
}

function Onboarding({ onDone }: { onDone: (p: Profile) => void }) {
  const { colors: C, isDark, s } = useContext(ThemeContext);
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [accepted, setAccepted] = useState(false);
  const [dumbbell, setDumbbell] = useState(false);
  const [band, setBand] = useState(false);
  const [level, setLevel] = useState<"beginner" | "regular">("beginner");

  const previewProfile = useMemo(() => {
    const p = defaultProfile();
    p.equipment = { dumbbell, band };
    return p;
  }, [dumbbell, band]);
  const previewPullNames = pullExerciseIds(previewProfile).map((id) => exerciseById(id).nameTh).join(" + ");

  const finish = () => {
    const p = defaultProfile();
    p.equipment = { dumbbell, band };
    p.level = level;
    p.walkTargetMin = level === "regular" ? WALK.startMin.regular : WALK.startMin.beginner;
    p.disclaimerAcceptedAt = new Date().toISOString();
    onDone(p);
  };

  return (
    <View style={s.root}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View style={[s.obTop, { paddingTop: insets.top + 14 }]}>
        <Text style={s.obStepText}>ขั้นตอน {step} / 3</Text>
        <View style={s.obBarTrack}>
          <View style={[s.obBarFill, { width: `${(step / 3) * 100}%` }]} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[s.obPage, { paddingBottom: 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {step === 1 && (
          <>
            <View style={s.hero}>
              <View style={s.heroBlob1} />
              <View style={s.heroBlob2} />
              <Text style={s.heroKicker}>POSTURECOACH</Text>
              <Text style={s.heroTitle}>จัดท่าทางให้ตรง{"\n"}ง่ายขึ้นทีละวัน</Text>
              <Text style={s.heroSub}>
                ฝึก 12 ท่าหลักและเดินเร็ว Zone 2 ออกแบบให้ฝึกตามได้โดยแทบไม่ต้องจับมือถือ
              </Text>
            </View>

            <View style={s.highlightList}>
              {([
                ["volume-high-outline", "เสียงพูดภาษาไทยบอกคิว", "เปลี่ยนท่า นับจังหวะ และเตือนพักให้ครบ"],
                ["timer-outline", "ตัวเลขนับถอยหลังขนาดใหญ่", "วางมือถือห่าง ๆ ก็มองเห็นชัดเจน"],
                ["lock-closed-outline", "เก็บข้อมูลไว้ในเครื่องเท่านั้น", "ไม่ต้องล็อกอิน ไม่มีโฆษณา ใช้งานออฟไลน์ได้"],
              ] as const).map(([icon, title, sub]) => (
                <View key={title} style={s.highlightRow}>
                  <View style={s.highlightIcon}>
                    <Ionicons name={icon} size={22} color={C.teal} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.highlightTitle}>{title}</Text>
                    <Text style={s.muted}>{sub}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={s.card}>
              <View style={s.disclaimerHead}>
                <Ionicons name="shield-checkmark-outline" size={20} color={C.amber} />
                <Text style={s.cardTitleNoMargin}>ข้อควรทราบก่อนเริ่ม</Text>
              </View>
              <Text style={s.body}>{DISCLAIMER}</Text>
              <Pressable
                onPress={() => setAccepted((v) => !v)}
                style={[s.acceptBox, accepted && s.acceptBoxActive]}
              >
                <View style={[s.acceptCheck, accepted && s.acceptCheckActive]}>
                  {accepted && <Ionicons name="checkmark" size={16} color={C.onDark} />}
                </View>
                <Text style={[s.acceptText, accepted && { color: C.deep }, accepted && thaiFont("800", true)]}>
                  ฉันอ่านเข้าใจและยอมรับเงื่อนไขด้านบน
                </Text>
              </Pressable>
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <Text style={s.h1}>อุปกรณ์ที่คุณมี</Text>
            <Text style={[s.muted, { marginBottom: 16 }]}>
              ไม่มีอุปกรณ์ก็ฝึกได้ครบ แอปจะปรับท่าและข้อความแนะนำให้ตรงกับของที่มี
            </Text>

            <Pressable
              onPress={() => setDumbbell((v) => !v)}
              style={[s.selectCard, dumbbell && s.selectCardActive]}
            >
              <View style={[s.selectIcon, dumbbell && { backgroundColor: C.teal }]}>
                <Ionicons name="barbell-outline" size={26} color={dumbbell ? C.onDark : C.brandInk} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.selectTitle}>ดัมเบล</Text>
                <Text style={s.muted}>ถ้าไม่มี แอปจะแนะนำ “ขวดน้ำ 1.5 ลิตร” แทน</Text>
              </View>
              <Ionicons
                name={dumbbell ? "checkmark-circle" : "ellipse-outline"}
                size={26}
                color={dumbbell ? C.teal : C.line}
              />
            </Pressable>

            <Pressable
              onPress={() => setBand((v) => !v)}
              style={[s.selectCard, band && s.selectCardActive]}
            >
              <View style={[s.selectIcon, band && { backgroundColor: C.teal }]}>
                <Ionicons name="repeat-outline" size={26} color={band ? C.onDark : C.brandInk} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.selectTitle}>ยางยืดออกกำลังกาย</Text>
                <Text style={s.muted}>ช่วยฝึกท่าดึงหลังบนและเปิดสะบักได้ง่าย</Text>
              </View>
              <Ionicons
                name={band ? "checkmark-circle" : "ellipse-outline"}
                size={26}
                color={band ? C.teal : C.line}
              />
            </Pressable>

            <View style={s.previewCard}>
              <Text style={s.previewKicker}>ตัวอย่างแผนที่คุณจะได้</Text>
              <View style={s.previewRow}>
                <Ionicons name="fitness-outline" size={18} color={C.brandInk} />
                <Text style={s.previewText}>ท่าดึงหลังบน: {previewPullNames}</Text>
              </View>
              <View style={s.previewRow}>
                <Ionicons name="water-outline" size={18} color={C.brandInk} />
                <Text style={s.previewText}>
                  {resolveText("อุปกรณ์ยกน้ำหนัก: {weight}", previewProfile)}
                </Text>
              </View>
            </View>
          </>
        )}

        {step === 3 && (
          <>
            <Text style={s.h1}>เลือกระดับเริ่มต้น</Text>
            <Text style={[s.muted, { marginBottom: 16 }]}>
              กำหนดเป้าหมายเดินเร็ว Zone 2 และจำนวนเซตเริ่มต้น ปรับเปลี่ยนทีหลังได้ตลอด
            </Text>

            <Pressable
              onPress={() => setLevel("beginner")}
              style={[s.selectCard, level === "beginner" && s.selectCardActive]}
            >
              <View style={[s.selectIcon, level === "beginner" && { backgroundColor: C.teal }]}>
                <Ionicons name="walk-outline" size={26} color={level === "beginner" ? C.onDark : C.brandInk} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.selectTitle}>มือใหม่ · เดิน 25 นาที</Text>
                <Text style={s.muted}>เริ่มจากเซตและเวลาขั้นต่ำ ค่อย ๆ เพิ่มเวลาเดินสัปดาห์ละ 5 นาที</Text>
              </View>
              <Ionicons
                name={level === "beginner" ? "checkmark-circle" : "ellipse-outline"}
                size={26}
                color={level === "beginner" ? C.teal : C.line}
              />
            </Pressable>

            <Pressable
              onPress={() => setLevel("regular")}
              style={[s.selectCard, level === "regular" && s.selectCardActive]}
            >
              <View style={[s.selectIcon, level === "regular" && { backgroundColor: C.teal }]}>
                <Ionicons name="flash-outline" size={26} color={level === "regular" ? C.onDark : C.brandInk} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.selectTitle}>เดินเป็นประจำ · เดิน 35 นาที</Text>
                <Text style={s.muted}>เหมาะกับคนที่ออกกำลังกายอยู่แล้ว เริ่มที่จำนวนเซตและครั้งเต็มช่วง</Text>
              </View>
              <Ionicons
                name={level === "regular" ? "checkmark-circle" : "ellipse-outline"}
                size={26}
                color={level === "regular" ? C.teal : C.line}
              />
            </Pressable>
          </>
        )}
      </ScrollView>

      <View style={[s.stickyBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {step > 1 && (
          <Pressable
            onPress={() => setStep((prev) => (prev - 1) as 1 | 2 | 3)}
            style={({ pressed }) => [s.stickySecondary, pressed && { opacity: 0.8 }]}
          >
            <Text style={s.stickySecondaryText}>ย้อนกลับ</Text>
          </Pressable>
        )}
        <Pressable
          disabled={step === 1 && !accepted}
          onPress={() => {
            if (step < 3) setStep((prev) => (prev + 1) as 1 | 2 | 3);
            else finish();
          }}
          style={({ pressed }) => [
            s.stickyPrimary,
            (step === 1 && !accepted) && { opacity: 0.42 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={s.stickyPrimaryText}>
            {step < 3 ? "ถัดไป" : "เริ่มโปรแกรม"}
          </Text>
          <Ionicons name={step < 3 ? "arrow-forward" : "checkmark-circle"} size={20} color={C.onDark} />
        </Pressable>
      </View>
    </View>
  );
}

function Detail({
  id,
  profile,
  week,
  painCount,
  onBack,
  onTry,
}: {
  id: string;
  profile: Profile;
  week: number;
  painCount: number;
  onBack: () => void;
  onTry: () => void;
}) {
  const { colors: C, isDark, s } = useContext(ThemeContext);
  const insets = useSafeAreaInsets();
  const [speakingMode, setSpeakingMode] = useState<"none" | "cue" | "full">("none");
  const [showFullGuide, setShowFullGuide] = useState(false);
  const ex = exerciseById(id);
  const accent = catAccent(ex.category, C);
  const tempoSummary = formatTempoSummary(ex.tempo);

  useEffect(() => {
    configureCoachAudioMode(profile.settings.playInSilentMode !== false);
    getThaiVoices().catch(() => {});
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      stopCoachSpeech();
      onBack();
      return true;
    });
    return () => {
      sub.remove();
      stopCoachSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onBack]);

  const toggleSpeakCue = () => {
    if (speakingMode === "cue") {
      stopCoachSpeech();
      setSpeakingMode("none");
      return;
    }
    setSpeakingMode("cue");
    speakCoach(ex.audio_cue, profile, {
      priority: true,
      ignoreTtsSetting: true,
      onDone: () => setSpeakingMode("none"),
    });
  };

  const toggleSpeakFull = () => {
    if (speakingMode === "full") {
      stopCoachSpeech();
      setSpeakingMode("none");
      return;
    }
    setSpeakingMode("full");
    speakCoach(buildDetailFullNarration(ex, profile, week), profile, {
      priority: true,
      ignoreTtsSetting: true,
      onDone: () => setSpeakingMode("none"),
    });
  };

  return (
    <View style={s.root}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View style={[s.detailTopBar, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => { stopCoachSpeech(); onBack(); }}
          style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="chevron-back" size={22} color={C.ink} />
          <Text style={s.backBtnText}>กลับ</Text>
        </Pressable>
        <View style={[s.chip, { backgroundColor: accent.bg }]}>
          <Text style={[s.chipText, { color: accent.fg }]}>{CATEGORIES[ex.category]}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[s.detailPage, { paddingBottom: Math.max(insets.bottom + 98, 112) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.card}>
          <Text style={s.detailTitle}>{ex.nameTh}</Text>
          <Text style={s.exEn}>{ex.nameEn}</Text>
          <View style={[s.chips, { marginTop: 12 }]}>
            <View style={[s.chip, { backgroundColor: accent.bg }]}>
              <Text style={[s.chipText, { color: accent.fg }]}>{summary(ex, profile, week)}</Text>
            </View>
            <View style={[s.chip, { backgroundColor: C.cardSoft }]}>
              <Text style={[s.chipText, { color: C.inkSoft }]}>พัก {ex.restSec} วิ</Text>
            </View>
            {equipmentLabels(ex, profile).map((x) => (
              <View key={x} style={[s.chip, { backgroundColor: C.cream }]}>
                <Text style={[s.chipText, { color: C.amber }]}>{x}</Text>
              </View>
            ))}
          </View>
          {tempoSummary && (
            <View style={s.detailTempo}>
              <Ionicons name="speedometer-outline" size={16} color={C.teal} />
              <Text style={s.detailTempoText}>จังหวะ: {tempoSummary}</Text>
            </View>
          )}
        </View>

        <View style={s.card}>
          <ExerciseFigure exerciseId={ex.id} colors={C} height={224} showControls />
        </View>

        {painCount >= 2 && (
          <View style={[s.cueBox, { backgroundColor: C.redBg, borderColor: C.red }]}>
            <View style={s.cueBoxHead}>
              <Ionicons name="warning" size={20} color={C.red} />
              <Text style={[s.cueBoxTitle, { color: C.red }]}>แจ้งเตือนอาการเจ็บ</Text>
            </View>
            <Text style={[s.body, { color: C.red }]}>
              คุณเคยกดเจ็บจากท่านี้ {painCount} ครั้ง แนะนำให้ปรึกษาแพทย์หรือนักกายภาพบำบัดก่อนฝึกท่านี้ต่อครับ
            </Text>
          </View>
        )}

        <View style={[s.cueBox, { backgroundColor: C.amberBg, borderColor: C.line }]}>
          <View style={s.cueBoxHead}>
            <Ionicons name="body-outline" size={20} color={C.amber} />
            <Text style={[s.cueBoxTitle, { color: C.amber }]}>1. ท่าเริ่มต้น</Text>
          </View>
          <Text style={s.body}>{resolveText(ex.setup_cue, profile)}</Text>
        </View>

        <View style={[s.cueBox, { backgroundColor: C.card, borderColor: C.line }]}>
          <View style={s.cueBoxHead}>
            <Ionicons name="layers-outline" size={20} color={C.brandInk} />
            <Text style={[s.cueBoxTitle, { color: C.brandInk }]}>2. วิธีทำทีละขั้น</Text>
          </View>
          <View style={{ gap: 10, marginTop: 4 }}>
            {ex.steps.map((st, i) => (
              <View key={i} style={s.stepRow}>
                <View style={s.stepBadge}>
                  <Text style={s.stepBadgeText}>{i + 1}</Text>
                </View>
                <Text style={[s.body, { flex: 1 }]}>{resolveText(st, profile)}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[s.cueBox, { backgroundColor: C.blueBg, borderColor: C.line }]}>
          <View style={s.cueBoxHeadBetween}>
            <View style={s.cueBoxHead}>
              <Ionicons name="volume-high-outline" size={20} color={C.blue} />
              <Text style={[s.cueBoxTitle, { color: C.blue }]}>3. คิวเสียงระหว่างฝึก</Text>
            </View>
            <Pressable onPress={toggleSpeakCue} style={s.miniSpeakBtn}>
              <Ionicons name={speakingMode === "cue" ? "stop" : "volume-high"} size={16} color={C.blue} />
              <Text style={s.miniSpeakText}>{speakingMode === "cue" ? "หยุด" : "ฟังคิว"}</Text>
            </Pressable>
          </View>
          <Text style={s.body}>{resolveText(ex.audio_cue, profile)}</Text>
        </View>

        <View style={[s.cueBox, { backgroundColor: C.greenBg, borderColor: C.line }]}>
          <View style={s.cueBoxHead}>
            <Ionicons name="checkmark-circle-outline" size={20} color={C.green} />
            <Text style={[s.cueBoxTitle, { color: C.green }]}>4. ควรรู้สึกที่</Text>
          </View>
          <Text style={s.body}>{ex.target_feel}</Text>
        </View>

        <View style={[s.cueBox, { backgroundColor: C.redBg, borderColor: C.red }]}>
          <View style={s.cueBoxHead}>
            <Ionicons name="warning-outline" size={20} color={C.red} />
            <Text style={[s.cueBoxTitle, { color: C.red }]}>5. ข้อควรระวัง</Text>
          </View>
          <Text style={[s.body, { color: C.red }]}>{ex.red_flag}</Text>
        </View>

        {ex.details ? (
          <View style={s.card}>
            <Pressable
              onPress={() => setShowFullGuide((v) => !v)}
              style={s.guideToggleRow}
            >
              <View style={s.cueBoxHead}>
                <Ionicons name="book-outline" size={20} color={C.brandInk} />
                <Text style={[s.cueBoxTitle, { color: C.brandInk }]}>อ่านคำอธิบายและเทคนิคฉบับเต็ม</Text>
              </View>
              <Ionicons name={showFullGuide ? "chevron-up" : "chevron-down"} size={20} color={C.brandInk} />
            </Pressable>
            {showFullGuide && (
              <Text style={[s.body, { marginTop: 12, color: C.inkSoft }]}>
                {resolveText(ex.details, profile)}
              </Text>
            )}
          </View>
        ) : null}
      </ScrollView>

      <View style={[s.stickyBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <Pressable
          onPress={toggleSpeakFull}
          style={({ pressed }) => [s.stickySecondary, { flex: 1.15 }, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name={speakingMode === "full" ? "stop" : "volume-high"} size={20} color={C.deep} />
          <Text style={s.stickySecondaryText}>
            {speakingMode === "full" ? "หยุดพากย์" : "ฟังพากย์เต็มท่า"}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => { stopCoachSpeech(); onTry(); }}
          style={({ pressed }) => [s.stickyPrimary, { flex: 1 }, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="play" size={20} color={C.onDark} />
          <Text style={s.stickyPrimaryText}>ลองท่านี้</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Settings({
  profile,
  setProfile,
  logs,
  bodyLogs,
  runLogs,
  onRestore,
  onReset,
  onCheckUpdate,
}: {
  profile: Profile;
  setProfile: React.Dispatch<React.SetStateAction<Profile>>;
  logs: SessionLog[];
  bodyLogs: BodyLog[];
  runLogs: RunLog[];
  onRestore: (data: { profile: Profile; logs: SessionLog[]; bodyLogs: BodyLog[]; runLogs: RunLog[] }) => void;
  onReset: () => void;
  onCheckUpdate: () => void;
}) {
  const { colors: C, s } = useContext(ThemeContext);
  const [thaiVoices, setThaiVoices] = useState<ThaiVoiceInfo[]>([]);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importErr, setImportErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getThaiVoices().then((list) => {
      if (!active) return;
      setThaiVoices(list);
      setVoicesLoaded(true);
    });
    return () => { active = false; };
  }, []);

  const set = (patch: Partial<Profile>) => setProfile((p) => ({ ...p, ...patch }));
  const setSetting = (patch: Partial<Profile["settings"]>) =>
    setProfile((p) => ({ ...p, settings: { ...p.settings, ...patch } }));

  const updateReminderSetting = async (patch: Partial<Profile["settings"]>) => {
    const nextProfile: Profile = { ...profile, settings: { ...profile.settings, ...patch } };
    setProfile(nextProfile);
    const res = await syncDailyAndPostureReminders(nextProfile);
    if (!res.granted && (nextProfile.settings.trainingReminderEnabled || nextProfile.settings.postureReminderEnabled)) {
      Alert.alert(
        "ยังไม่ได้อนุญาตการแจ้งเตือน",
        "กรุณาเปิดสิทธิ์การแจ้งเตือนให้แอป PostureCoach ที่ตั้งค่าของเครื่อง เพื่อให้แจ้งเตือนทำงานตรงเวลาครับ",
      );
      setProfile((p) => ({
        ...p,
        settings: { ...p.settings, trainingReminderEnabled: false, postureReminderEnabled: false },
      }));
    }
  };

  const ToggleRow = ({
    label,
    sub,
    value,
    onChange,
    last,
  }: {
    label: string;
    sub?: string;
    value: boolean;
    onChange: (v: boolean) => void;
    last?: boolean;
  }) => (
    <View style={[s.toggleRow, last && { borderBottomWidth: 0, paddingBottom: 2 }]}>
      <View style={{ flex: 1 }}>
        <Text style={s.toggleLabel}>{label}</Text>
        {sub ? <Text style={s.toggleSub}>{sub}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: C.line, true: C.teal }}
        thumbColor={C.card}
      />
    </View>
  );

  const handleExport = async () => {
    try {
      const json = buildExportJson(profile, logs, bodyLogs, runLogs);
      await Share.share({
        title: "ข้อมูลสำรอง PostureCoach",
        message: json,
      });
    } catch {
      Alert.alert("ส่งออกไม่สำเร็จ", "กรุณาลองใหม่อีกครั้ง");
    }
  };

  const handleConfirmImport = () => {
    const parsed = parseImportJson(importText);
    if (!parsed.ok) {
      setImportErr(parsed.error);
      return;
    }
    setImportErr(null);
    Alert.alert(
      "ยืนยันกู้คืนข้อมูลสำรอง?",
      `${parsed.summaryTh}\nข้อมูลปัจจุบันในเครื่องจะถูกแทนที่ด้วยไฟล์สำรองนี้`,
      [
        { text: "ยกเลิก", style: "cancel" },
        {
          text: "กู้คืนข้อมูล",
          onPress: () => {
            onRestore({ profile: parsed.profile, logs: parsed.logs, bodyLogs: parsed.bodyLogs, runLogs: parsed.runLogs });
            setImportOpen(false);
            setImportText("");
            Alert.alert("กู้คืนสำเร็จ", parsed.summaryTh);
          },
        },
      ],
    );
  };

  const testVoice = async () => {
    await configureCoachAudioMode(profile.settings.playInSilentMode !== false);
    speakCoach(buildVoiceSampleSpeech(profile), profile, {
      priority: true,
      ignoreTtsSetting: true,
    });
  };

  const testBeep = async () => {
    await configureCoachAudioMode(profile.settings.playInSilentMode !== false);
    playCueSound("start", true);
  };

  const personas: CoachPersona[] = ["warm_male", "warm_female", "concise"];
  const activePersona = coachPersonaConfig(profile.settings.coachPersona);
  const rates = [
    { value: 0.85, label: "ช้า 0.85×" },
    { value: 1, label: "ปกติ 1.0×" },
    { value: 1.15, label: "เร็ว 1.15×" },
  ];

  return (
    <>
      <Text style={s.h1}>ตั้งค่า</Text>
      <Text style={[s.muted, { marginBottom: 14 }]}>ปรับให้เหมาะกับอุปกรณ์และจังหวะการฝึกของคุณ</Text>

      <View style={s.card}>
        <Text style={s.cardTitle}>หน้าตาและโหมดสีหน้าจอ</Text>
        <View style={s.rowGap}>
          {([
            ["system", "ตามเครื่อง"],
            ["light", "โหมดสว่าง"],
            ["dark", "โหมดมืด"],
          ] as [ThemeMode, string][]).map(([mode, label]) => {
            const active = (profile.settings.themeMode ?? "system") === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => setSetting({ themeMode: mode })}
                style={[s.pillChoice, active && s.pillChoiceActive]}
              >
                <Text style={[s.pillChoiceText, active && { color: C.onDark }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[s.muted, { marginTop: 8, fontSize: 13 }]}>
          โหมดมืดช่วยถนอมสายตาเวลาฝึกท่าในห้องแสงน้อยหรือก่อนนอนครับ
        </Text>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>อุปกรณ์และโปรแกรม</Text>
        <ToggleRow
          label="มีดัมเบล"
          sub={profile.equipment.dumbbell ? "ใช้คำแนะนำดัมเบล" : "แนะนำขวดน้ำ 1.5 ลิตรแทน"}
          value={profile.equipment.dumbbell}
          onChange={(v) => set({ equipment: { ...profile.equipment, dumbbell: v } })}
        />
        <ToggleRow
          label="มียางยืดออกกำลังกาย"
          value={profile.equipment.band}
          onChange={(v) => set({ equipment: { ...profile.equipment, band: v } })}
        />

        <Text style={s.settingLabel}>ท่าดึงหลังบน</Text>
        <Text style={s.muted}>{PULL_DESC[profile.pullChoice]}</Text>
        <View style={s.grid2}>
          {(["auto", "band", "row", "both"] as const).map((choice) => {
            const active = profile.pullChoice === choice;
            return (
              <Pressable
                key={choice}
                onPress={() => set({ pullChoice: choice })}
                style={[s.gridOption, active && s.gridOptionActive]}
              >
                <Text style={[s.gridOptionText, active && { color: C.onDark }]}>
                  {PULL_LABELS[choice]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[s.settingLabel, { marginTop: 16 }]}>ระดับการฝึก</Text>
        <View style={s.rowGap}>
          <Pressable
            onPress={() => setProfile((p) => setLevelWithWalkSync(p, "beginner"))}
            style={[s.pillChoice, profile.level === "beginner" && s.pillChoiceActive]}
          >
            <Text style={[s.pillChoiceText, profile.level === "beginner" && { color: C.onDark }]}>
              มือใหม่
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setProfile((p) => setLevelWithWalkSync(p, "regular"))}
            style={[s.pillChoice, profile.level === "regular" && s.pillChoiceActive]}
          >
            <Text style={[s.pillChoiceText, profile.level === "regular" && { color: C.onDark }]}>
              เดินประจำ
            </Text>
          </Pressable>
        </View>

        <Text style={[s.settingLabel, { marginTop: 16 }]}>
          เป้าหมายเดินเร็ว Zone 2: {profile.walkTargetMin} นาที
        </Text>
        <View style={s.grid3}>
          {[20, 25, 30, 35, 40, 45].map((mins) => {
            const active = profile.walkTargetMin === mins;
            return (
              <Pressable
                key={mins}
                onPress={() => set({ walkTargetMin: clampWalkTargetMin(mins) })}
                style={[s.gridOption3, active && s.gridOptionActive]}
              >
                <Text style={[s.gridOptionText, active && { color: C.onDark }]}>{mins} นาที</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>เสียงพากย์โค้ชและเสียงแจ้งเตือน</Text>
        <ToggleRow
          label="เสียงพากย์ภาษาไทย"
          sub="อ่านคิวท่า นับจังหวะ และให้กำลังใจระหว่างฝึก"
          value={profile.settings.tts}
          onChange={(v) => setSetting({ tts: v })}
        />

        <Text style={s.settingLabel}>สไตล์โค้ชพากย์เสียง</Text>
        <View style={s.rowGap}>
          {personas.map((id) => {
            const cfg = coachPersonaConfig(id);
            const active = activePersona.id === id;
            return (
              <Pressable
                key={id}
                onPress={() => setSetting({ coachPersona: id })}
                style={[s.pillChoice, active && s.pillChoiceActive]}
              >
                <Text style={[s.pillChoiceText, active && { color: C.onDark }]}>{cfg.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[s.muted, { marginTop: 6 }]}>{activePersona.description}</Text>

        <Text style={[s.settingLabel, { marginTop: 14 }]}>เสียงพากย์ในเครื่อง</Text>
        {thaiVoices.length > 0 ? (
          <View style={s.voiceList}>
            <Pressable
              onPress={() => setSetting({ voiceId: null })}
              style={[s.voiceOption, !profile.settings.voiceId && s.voiceOptionActive]}
            >
              <Ionicons
                name={!profile.settings.voiceId ? "checkmark-circle" : "ellipse-outline"}
                size={18}
                color={!profile.settings.voiceId ? C.onDark : C.muted}
              />
              <Text style={[s.voiceOptionText, !profile.settings.voiceId && { color: C.onDark }]}>
                อัตโนมัติ (แนะนำ)
              </Text>
            </Pressable>
            {thaiVoices.slice(0, 6).map((v) => {
              const active = profile.settings.voiceId === v.identifier;
              const isEnhanced = v.quality === "Enhanced";
              return (
                <Pressable
                  key={v.identifier}
                  onPress={() => setSetting({ voiceId: v.identifier })}
                  style={[s.voiceOption, active && s.voiceOptionActive]}
                >
                  <Ionicons
                    name={active ? "checkmark-circle" : "ellipse-outline"}
                    size={18}
                    color={active ? C.onDark : C.muted}
                  />
                  <Text style={[s.voiceOptionText, active && { color: C.onDark }]} numberOfLines={1}>
                    {v.name}{isEnhanced ? " · เสียงคมชัด" : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : voicesLoaded ? (
          <View style={[s.privacyBox, { marginTop: 4, backgroundColor: C.amberBg }]}>
            <Ionicons name="information-circle" size={18} color={C.amber} />
            <Text style={[s.privacyText, { color: C.amber }]}>
              ยังไม่พบเสียงภาษาไทยในเครื่องนี้ คุณสามารถติดตั้งเพิ่มได้ที่ ตั้งค่าเครื่อง → เสียงอ่านข้อความ (Text-to-Speech) → ภาษาไทย
            </Text>
          </View>
        ) : (
          <Text style={s.muted}>กำลังค้นหาเสียงภาษาไทยในเครื่อง…</Text>
        )}

        <Text style={[s.settingLabel, { marginTop: 14 }]}>ความเร็วเสียงพากย์</Text>
        <View style={s.rowGap}>
          {rates.map((r) => {
            const active = Math.abs(profile.settings.ttsRate - r.value) < 0.05;
            return (
              <Pressable
                key={r.value}
                onPress={() => setSetting({ ttsRate: r.value })}
                style={[s.pillChoice, active && s.pillChoiceActive]}
              >
                <Text style={[s.pillChoiceText, active && { color: C.onDark }]}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[s.rowGap, { marginTop: 12 }]}>
          <Pressable
            onPress={testVoice}
            style={({ pressed }) => [s.softBtn, { flex: 1.2 }, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="volume-high-outline" size={20} color={C.deep} />
            <Text style={s.softBtnText}>ทดสอบเสียงพากย์</Text>
          </Pressable>
          <Pressable
            onPress={testBeep}
            style={({ pressed }) => [s.softBtn, { flex: 1, backgroundColor: C.blueBg }, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="musical-notes-outline" size={19} color={C.blue} />
            <Text style={[s.softBtnText, { color: C.blue }]}>ทดสอบเสียงบี๊บ</Text>
          </Pressable>
        </View>

        <View style={{ height: 8 }} />
        <ToggleRow
          label="นับถอยหลังด้วยเสียง 3-2-1"
          sub="ขาน “สาม สอง หนึ่ง” ก่อนจบแต่ละช่วง"
          value={profile.settings.voiceCountdown !== false}
          onChange={(v) => setSetting({ voiceCountdown: v })}
        />
        <ToggleRow
          label="เสียงบี๊บแจ้งจังหวะ"
          sub="เสียงติ๊กสั้น เสียงเริ่มเซต และเสียงจบการฝึก"
          value={profile.settings.sfx}
          onChange={(v) => setSetting({ sfx: v })}
        />
        <ToggleRow
          label="เล่นเสียงแม้ปิดเสียงเครื่อง (iOS)"
          value={profile.settings.playInSilentMode !== false}
          onChange={(v) => {
            setSetting({ playInSilentMode: v });
            configureCoachAudioMode(v);
          }}
        />
        <ToggleRow
          label="สั่นเตือนจังหวะ"
          value={profile.settings.haptics}
          onChange={(v) => setSetting({ haptics: v })}
        />
        <ToggleRow
          label="โหมดเร่งด่วนเป็นค่าเริ่มต้น"
          sub="เปิดแอปมาแล้วตั้งค่า 1 เซตให้อัตโนมัติ"
          value={profile.settings.quickDefault}
          onChange={(v) => setSetting({ quickDefault: v })}
        />
        <ToggleRow
          label="เปิดจอค้างระหว่างเดิน"
          value={profile.settings.keepAwakeOnWalk !== false}
          onChange={(v) => setSetting({ keepAwakeOnWalk: v })}
          last
        />

        <Text style={[s.settingLabel, { marginTop: 14 }]}>
          เวลาเตรียมตัวเปลี่ยนท่า: {profile.settings.prepSec} วินาที
        </Text>
        <View style={s.rowGap}>
          {[5, 10, 15, 20].map((sec) => {
            const active = profile.settings.prepSec === sec;
            return (
              <Pressable
                key={sec}
                onPress={() => setSetting({ prepSec: sec })}
                style={[s.pillChoice, active && s.pillChoiceActive]}
              >
                <Text style={[s.pillChoiceText, active && { color: C.onDark }]}>{sec} วิ</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>การแจ้งเตือนฝึกและเช็กท่าทาง</Text>
        <ToggleRow
          label="เตือนฝึกประจำวัน (จ.–ส.)"
          sub={`แจ้งเตือนแผนฝึกของแต่ละวันเวลา ${profile.settings.trainingReminderTime ?? "18:00"} น.`}
          value={Boolean(profile.settings.trainingReminderEnabled)}
          onChange={(v) => { void updateReminderSetting({ trainingReminderEnabled: v }); }}
        />
        {Boolean(profile.settings.trainingReminderEnabled) && (
          <>
            <Text style={s.settingLabel}>เวลาแจ้งเตือนประจำวัน</Text>
            <View style={s.grid3}>
              {["06:30", "07:30", "17:00", "18:00", "19:30", "20:30"].map((t) => {
                const active = (profile.settings.trainingReminderTime ?? "18:00") === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => { void updateReminderSetting({ trainingReminderTime: t }); }}
                    style={[s.gridOption3, active && s.gridOptionActive]}
                  >
                    <Text style={[s.gridOptionText, active && { color: C.onDark }]}>{t} น.</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
        <ToggleRow
          label="เตือนเช็กท่า “ล็อกความสูง” ระหว่างวัน"
          sub="เตือนสั้น ๆ เวลา 10:00 · 13:00 · 16:00 น. (ยืดกระหม่อม เก็บคาง กดไหล่)"
          value={Boolean(profile.settings.postureReminderEnabled)}
          onChange={(v) => { void updateReminderSetting({ postureReminderEnabled: v }); }}
          last
        />
        <Text style={[s.muted, { marginTop: 8, fontSize: 13 }]}>
          หมายเหตุ: ระหว่างเดินเร็ว Zone 2 แอปจะตั้งแจ้งเตือนทุก 5 นาทีและตอนครบเวลาให้โดยอัตโนมัติ เพื่อให้ล็อกจอใส่กระเป๋าได้ครับ
        </Text>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>แอปและการอัปเดต</Text>
        <View style={s.infoRow}>
          <Text style={s.muted}>เวอร์ชันที่ติดตั้ง</Text>
          <Text style={s.infoVal}>
            {getInstalledVersion().versionName} (build {getInstalledVersion().versionCode})
          </Text>
        </View>
        <Pressable
          onPress={onCheckUpdate}
          style={({ pressed }) => [s.softBtn, { marginTop: 14 }, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="cloud-download-outline" size={20} color={C.deep} />
          <Text style={s.softBtnText}>ตรวจการอัปเดต</Text>
        </Pressable>
        <Text style={[s.muted, { marginTop: 10, lineHeight: 20 }]}>
          แอปจะตรวจเวอร์ชันใหม่จากเซิร์ฟเวอร์ R2 ให้อัตโนมัติวันละครั้ง และดาวน์โหลดติดตั้งในแอปได้เลย
        </Text>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>ข้อมูลส่วนตัว</Text>
        <View style={s.infoRow}>
          <Text style={s.muted}>เริ่มโปรแกรม</Text>
          <Text style={s.infoVal}>{formatThaiFullDate(profile.programStartDate)}</Text>
        </View>
        <View style={s.infoRow}>
          <Text style={s.muted}>สัปดาห์ปัจจุบัน</Text>
          <Text style={s.infoVal}>สัปดาห์ที่ {programWeek(profile.programStartDate)}</Text>
        </View>
        <View style={s.infoRow}>
          <Text style={s.muted}>เป้าหมายเดิน Zone 2</Text>
          <Text style={s.infoVal}>{profile.walkTargetMin} นาที</Text>
        </View>

        <Pressable
          onPress={handleExport}
          style={({ pressed }) => [s.softBtn, { marginTop: 14 }, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="share-outline" size={20} color={C.deep} />
          <Text style={s.softBtnText}>ส่งออกข้อมูลสำรอง (JSON)</Text>
        </Pressable>

        <Pressable
          onPress={() => { setImportErr(null); setImportOpen(true); }}
          style={({ pressed }) => [s.softBtn, { marginTop: 10, backgroundColor: C.blueBg }, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="download-outline" size={20} color={C.blue} />
          <Text style={[s.softBtnText, { color: C.blue }]}>กู้คืนข้อมูลสำรอง (JSON)</Text>
        </Pressable>

        <Pressable
          onPress={onReset}
          style={({ pressed }) => [s.dangerBtn, { marginTop: 10 }, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="trash-outline" size={19} color={C.onDark} />
          <Text style={s.dangerBtnText}>รีเซ็ตโปรแกรม</Text>
        </Pressable>

        <View style={s.privacyBox}>
          <Ionicons name="lock-closed-outline" size={16} color={C.muted} />
          <Text style={s.privacyText}>
            ข้อมูลการฝึกและรอบเอวทั้งหมดเก็บในเครื่องนี้เท่านั้น ไม่มีการส่งออกนอกเครื่อง
          </Text>
        </View>
      </View>

      <Modal visible={importOpen} transparent animationType="fade" onRequestClose={() => setImportOpen(false)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <Text style={s.cardTitle}>กู้คืนข้อมูลสำรอง (JSON)</Text>
            <Text style={[s.muted, { marginBottom: 10 }]}>
              วางข้อความ JSON ที่เคยส่งออกจาก PostureCoach ลงในช่องด้านล่าง
            </Text>
            <TextInput
              style={s.importInput}
              placeholder='{"app":"PostureCoach", ...}'
              placeholderTextColor={C.muted}
              value={importText}
              onChangeText={(t) => { setImportText(t); if (importErr) setImportErr(null); }}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
            />
            {importErr ? (
              <View style={s.importErrBox}>
                <Ionicons name="alert-circle" size={16} color={C.red} />
                <Text style={s.importErrText}>{importErr}</Text>
              </View>
            ) : null}
            <View style={[s.rowGap, { marginTop: 14 }]}>
              <Pressable
                onPress={() => setImportOpen(false)}
                style={({ pressed }) => [s.stickySecondary, pressed && { opacity: 0.8 }]}
              >
                <Text style={s.stickySecondaryText}>ยกเลิก</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmImport}
                style={({ pressed }) => [s.stickyPrimary, pressed && { opacity: 0.85 }]}
              >
                <Ionicons name="checkmark-circle" size={19} color={C.onDark} />
                <Text style={s.stickyPrimaryText}>ตรวจและกู้คืน</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function createStyles(C: AppColors, fontsLoaded: boolean) {
  const f = (w: "400" | "600" | "700" | "800") => thaiFont(w, fontsLoaded);
  return StyleSheet.create(withThaiFonts({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: "center", justifyContent: "center", gap: 10 },
  splashLogo: {
    width: 72, height: 72, borderRadius: 24, backgroundColor: C.deep,
    alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  page: { paddingHorizontal: 18, maxWidth: 740, width: "100%", alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  headerMeta: { fontSize: 13.5, ...f("700"), color: C.teal },
  brandTitle: { fontSize: 28, ...f("800"), color: C.ink, letterSpacing: -0.5, marginTop: 1 },
  streakPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
    borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8,
  },
  streakNum: { fontSize: 19, ...f("800"), color: C.ink, fontVariant: ["tabular-nums"] },
  streakLabel: { fontSize: 13, ...f("700"), color: C.muted },
  weekCard: {
    backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line,
    padding: 10, marginBottom: 14,
  },
  weekRow: { flexDirection: "row", gap: 5 },
  dayTile: {
    flex: 1, borderRadius: 14, paddingVertical: 8, alignItems: "center", gap: 2,
    backgroundColor: C.cardSoft,
  },
  dayTileToday: { backgroundColor: C.mint, borderWidth: 1, borderColor: C.teal },
  dayTileSelected: { backgroundColor: C.deep },
  dayLabel: { fontSize: 12.5, ...f("800"), color: C.ink },
  dayTag: { fontSize: 10.5, ...f("700"), color: C.muted },
  dayDotSlot: { height: 15, alignItems: "center", justifyContent: "center" },
  todayDot: { width: 6, height: 6, borderRadius: 99 },
  backTodayRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5,
    marginTop: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line,
  },
  backTodayText: { fontSize: 13, ...f("700"), color: C.teal },
  hero: {
    backgroundColor: C.deep, borderRadius: 28, padding: 22, overflow: "hidden", marginBottom: 12,
  },
  heroBlob1: {
    position: "absolute", width: 200, height: 200, borderRadius: 100,
    backgroundColor: C.heroBlob1, right: -64, top: -82,
  },
  heroBlob2: {
    position: "absolute", width: 140, height: 140, borderRadius: 70,
    backgroundColor: C.heroBlob2, right: 48, bottom: -68,
  },
  heroTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  heroKicker: { color: C.lime, ...f("800"), fontSize: 13 },
  doneBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: C.lime, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
  },
  doneBadgeText: { fontSize: 12, ...f("800"), color: C.deep },
  heroTitle: { color: C.onDark, fontSize: 29, lineHeight: 37, ...f("800"), marginTop: 6 },
  heroSub: { color: C.onDarkSoft, fontSize: 15.5, ...f("400"), marginTop: 4, lineHeight: 22 },
  heroCta: {
    backgroundColor: C.coral, borderRadius: 18, minHeight: 60, marginTop: 18,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  heroCtaText: { color: C.onDark, fontSize: 18, ...f("800") },
  modeCard: { marginBottom: 12 },
  modeSeg: {
    flexDirection: "row", backgroundColor: C.cardSoft, borderRadius: 18,
    borderWidth: 1, borderColor: C.line, padding: 4, gap: 4,
  },
  modeBtn: { flex: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 8, alignItems: "center" },
  modeBtnActive: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  modeBtnTitle: { fontSize: 14.5, fontWeight: "800", color: C.inkSoft },
  modeBtnSub: { fontSize: 12.5, fontWeight: "600", color: C.muted, marginTop: 2 },
  walkHeroCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: C.blueBg, borderRadius: 22, borderWidth: 1, borderColor: C.blue,
    padding: 15, marginBottom: 12,
  },
  walkIconBox: {
    width: 48, height: 48, borderRadius: 16, backgroundColor: C.card,
    alignItems: "center", justifyContent: "center",
  },
  walkTitle: { fontSize: 17, fontWeight: "800", color: C.ink },
  walkTitleRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  walkDonePill: {
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: C.card, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999,
  },
  walkDonePillText: { fontSize: 11.5, fontWeight: "800", color: C.green },
  walkSub: { fontSize: 13.5, color: C.inkSoft, lineHeight: 19, marginTop: 2 },
  walkStartBtn: {
    backgroundColor: C.blue, borderRadius: 14, minHeight: 46, paddingHorizontal: 14,
    alignItems: "center", justifyContent: "center",
  },
  walkStartText: { color: C.onDark, fontSize: 14.5, fontWeight: "800" },
  walkCompactCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line,
    padding: 14, marginTop: 12,
  },
  walkCompactTitle: { fontSize: 15.5, fontWeight: "800", color: C.ink },
  walkCompactBtn: {
    backgroundColor: C.blueBg, borderRadius: 13, minHeight: 44, paddingHorizontal: 14,
    alignItems: "center", justifyContent: "center",
  },
  walkCompactBtnText: { color: C.blue, fontSize: 14, fontWeight: "800" },
  routineCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 14,
  },
  routineIcon: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: C.mint,
    alignItems: "center", justifyContent: "center",
  },
  routineTitle: { fontSize: 15.5, fontWeight: "800", color: C.ink },
  routineSub: { fontSize: 13, color: C.muted, marginTop: 2 },
  routineBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: C.deep, borderRadius: 13, minHeight: 44, paddingHorizontal: 13,
  },
  routineBtnText: { color: C.onDark, fontSize: 13.5, fontWeight: "800" },
  guideToggleRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 40,
  },
  waistCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: C.amberBg, borderRadius: 20, borderWidth: 1, borderColor: C.amber,
    padding: 14, marginBottom: 12,
  },
  waistIcon: {
    width: 42, height: 42, borderRadius: 14, backgroundColor: C.card,
    alignItems: "center", justifyContent: "center",
  },
  waistTitle: { fontSize: 15.5, fontWeight: "800", color: C.amber },
  waistSub: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  sectionHead: {
    flexDirection: "row", alignItems: "baseline", justifyContent: "space-between",
    marginTop: 8, marginBottom: 6,
  },
  sectionTitle: { fontSize: 20, fontWeight: "800", color: C.ink },
  sectionCount: { fontSize: 13.5, fontWeight: "700", color: C.muted },
  groupWrap: { marginBottom: 10 },
  groupHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, marginBottom: 6 },
  groupDot: { width: 10, height: 10, borderRadius: 99 },
  groupTitle: { flex: 1, fontSize: 16, fontWeight: "800", color: C.inkSoft },
  groupCount: { fontSize: 13, fontWeight: "700", color: C.muted },
  exRow: {
    flexDirection: "row", gap: 12, backgroundColor: C.card, borderRadius: 20,
    padding: 14, marginVertical: 4, borderWidth: 1, borderColor: C.line, alignItems: "flex-start",
  },
  exNum: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 2 },
  exNumText: { fontSize: 16, fontWeight: "800" },
  exTitleLine: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  exName: { flex: 1, fontSize: 16.5, fontWeight: "800", color: C.ink, lineHeight: 23 },
  exEn: { fontSize: 13, color: C.muted, marginTop: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 12.5, fontWeight: "700" },
  filterRow: { gap: 8, paddingVertical: 14 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999,
    backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
  },
  filterChipActive: { backgroundColor: C.deep, borderColor: C.deep },
  filterChipText: { fontSize: 14, fontWeight: "700", color: C.inkSoft },
  libWalkCard: {
    backgroundColor: C.card, borderRadius: 22, borderWidth: 1, borderColor: C.line,
    padding: 16, marginBottom: 10,
  },
  libWalkTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  libWalkHint: { fontSize: 14, color: C.inkSoft, marginTop: 10 },
  lockToggle: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: C.blueBg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginTop: 10,
  },
  lockToggleText: { fontSize: 14, fontWeight: "700", color: C.blue },
  lockMiniList: { gap: 6, marginTop: 10, paddingHorizontal: 4 },
  lockMiniItem: { flexDirection: "row", gap: 8 },
  lockMiniNum: { fontSize: 13.5, fontWeight: "800", color: C.blue },
  lockMiniText: { flex: 1, fontSize: 13.5, lineHeight: 20, color: C.inkSoft },
  h1: { fontSize: 28, ...f("800"), color: C.ink, letterSpacing: -0.4 },
  muted: { fontSize: 14.5, lineHeight: 21, ...f("400"), color: C.muted },
  body: { fontSize: 16, lineHeight: 24, ...f("400"), color: C.ink },
  card: {
    backgroundColor: C.card, borderRadius: 22, borderWidth: 1, borderColor: C.line,
    padding: 18, marginBottom: 12,
  },
  cardTitle: { fontSize: 18, ...f("800"), color: C.ink, marginBottom: 10 },
  cardTitleNoMargin: { fontSize: 17.5, ...f("800"), color: C.ink },
  tabBar: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    flexDirection: "row", backgroundColor: C.card,
    borderTopWidth: 1, borderTopColor: C.line,
    paddingTop: 8, paddingHorizontal: 6, gap: 2,
  },
  tabItem: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingVertical: 7, paddingHorizontal: 2, borderRadius: 16, gap: 2,
  },
  tabItemActive: { backgroundColor: C.mint },
  tabLabel: { fontSize: 11.5, fontWeight: "700", color: C.muted },
  obTop: { paddingHorizontal: 18, paddingBottom: 12, gap: 8, maxWidth: 740, width: "100%", alignSelf: "center" },
  obStepText: { fontSize: 13.5, fontWeight: "800", color: C.teal },
  obBarTrack: { height: 7, backgroundColor: C.track, borderRadius: 999, overflow: "hidden" },
  obBarFill: { height: "100%", backgroundColor: C.teal, borderRadius: 999 },
  obPage: { paddingHorizontal: 18, maxWidth: 740, width: "100%", alignSelf: "center" },
  highlightList: { gap: 10, marginBottom: 14 },
  highlightRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 14,
  },
  highlightIcon: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: C.mint,
    alignItems: "center", justifyContent: "center",
  },
  highlightTitle: { fontSize: 15.5, fontWeight: "800", color: C.ink },
  disclaimerHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  acceptBox: {
    flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14,
    padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.cardSoft,
  },
  acceptBoxActive: { backgroundColor: C.mint, borderColor: C.teal },
  acceptCheck: {
    width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.muted,
    alignItems: "center", justifyContent: "center",
  },
  acceptCheckActive: { backgroundColor: C.teal, borderColor: C.teal },
  acceptText: { flex: 1, fontSize: 15, color: C.ink, fontWeight: "600" },
  selectCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: C.card, borderRadius: 20, borderWidth: 1.5, borderColor: C.line,
    padding: 16, marginBottom: 12,
  },
  selectCardActive: { borderColor: C.teal, backgroundColor: C.mint },
  selectIcon: {
    width: 52, height: 52, borderRadius: 16, backgroundColor: C.cardSoft,
    alignItems: "center", justifyContent: "center",
  },
  selectTitle: { fontSize: 17, fontWeight: "800", color: C.ink },
  previewCard: {
    backgroundColor: C.cream, borderRadius: 18, borderWidth: 1, borderColor: C.line,
    padding: 15, gap: 8, marginTop: 4,
  },
  previewKicker: { fontSize: 13, fontWeight: "800", color: C.amber },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  previewText: { flex: 1, fontSize: 14.5, fontWeight: "700", color: C.ink },
  stickyBar: {
    flexDirection: "row", gap: 10, paddingHorizontal: 18, paddingTop: 12,
    backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line,
  },
  stickyPrimary: {
    flex: 1.5, minHeight: 56, borderRadius: 17, backgroundColor: C.coral,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  stickyPrimaryText: { color: C.onDark, fontSize: 17, fontWeight: "800" },
  stickySecondary: {
    flex: 1, minHeight: 56, borderRadius: 17, backgroundColor: C.mint,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
  },
  stickySecondaryText: { color: C.deep, fontSize: 16, fontWeight: "800" },
  detailTopBar: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 10, maxWidth: 740, width: "100%", alignSelf: "center",
  },
  backBtn: {
    flexDirection: "row", alignItems: "center", gap: 2,
    paddingHorizontal: 10, minHeight: 42, borderRadius: 999,
    backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
  },
  backBtnText: { fontSize: 15.5, fontWeight: "700", color: C.ink },
  detailPage: { paddingHorizontal: 18, maxWidth: 740, width: "100%", alignSelf: "center" },
  detailTitle: { fontSize: 25, lineHeight: 33, fontWeight: "800", color: C.ink },
  detailTempo: {
    flexDirection: "row", alignItems: "center", gap: 6,
    marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line,
  },
  detailTempoText: { fontSize: 14, fontWeight: "700", color: C.teal },
  cueBox: { borderRadius: 20, borderWidth: 1, padding: 16, marginBottom: 10, gap: 6 },
  cueBoxHead: { flexDirection: "row", alignItems: "center", gap: 7 },
  cueBoxHeadBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cueBoxTitle: { fontSize: 16, fontWeight: "800" },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  stepBadge: {
    width: 24, height: 24, borderRadius: 99, backgroundColor: C.mint,
    alignItems: "center", justifyContent: "center", marginTop: 1,
  },
  stepBadgeText: { fontSize: 13, fontWeight: "800", color: C.deep },
  miniSpeakBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: C.card, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999,
  },
  miniSpeakText: { fontSize: 13, fontWeight: "800", color: C.blue },
  toggleRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line,
  },
  toggleLabel: { fontSize: 16, fontWeight: "700", color: C.ink },
  toggleSub: { fontSize: 13, color: C.muted, marginTop: 2 },
  settingLabel: { fontSize: 15, fontWeight: "800", color: C.ink, marginTop: 12, marginBottom: 6 },
  grid2: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  gridOption: {
    width: "48%", flexGrow: 1, minHeight: 50, borderRadius: 14,
    backgroundColor: C.mint, alignItems: "center", justifyContent: "center", paddingHorizontal: 8,
  },
  grid3: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  gridOption3: {
    width: "30%", flexGrow: 1, minHeight: 48, borderRadius: 14,
    backgroundColor: C.mint, alignItems: "center", justifyContent: "center", paddingHorizontal: 6,
  },
  gridOptionActive: { backgroundColor: C.deep },
  gridOptionText: { fontSize: 14.5, fontWeight: "800", color: C.deep, textAlign: "center" },
  rowGap: { flexDirection: "row", gap: 8 },
  pillChoice: {
    flex: 1, minHeight: 48, borderRadius: 14, backgroundColor: C.mint,
    alignItems: "center", justifyContent: "center", paddingHorizontal: 6,
  },
  pillChoiceActive: { backgroundColor: C.deep },
  pillChoiceText: { fontSize: 14, fontWeight: "800", color: C.deep, textAlign: "center" },
  voiceList: { gap: 7, marginTop: 4 },
  voiceOption: {
    flexDirection: "row", alignItems: "center", gap: 8,
    minHeight: 46, borderRadius: 13, paddingHorizontal: 12,
    backgroundColor: C.cardSoft, borderWidth: 1, borderColor: C.line,
  },
  voiceOptionActive: { backgroundColor: C.deep, borderColor: C.deep },
  voiceOptionText: { flex: 1, fontSize: 14.5, fontWeight: "700", color: C.ink },
  softBtn: {
    minHeight: 56, borderRadius: 16, backgroundColor: C.mint,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  softBtnText: { fontSize: 16, fontWeight: "800", color: C.deep },
  dangerBtn: {
    minHeight: 56, borderRadius: 16, backgroundColor: C.red,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  dangerBtnText: { fontSize: 16, fontWeight: "800", color: C.onDark },
  infoRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line,
  },
  infoVal: { fontSize: 15, fontWeight: "700", color: C.ink },
  privacyBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    marginTop: 14, padding: 12, borderRadius: 14, backgroundColor: C.cardSoft,
  },
  privacyText: { flex: 1, fontSize: 13, lineHeight: 19, color: C.muted },
  modalBackdrop: {
    flex: 1, backgroundColor: C.overlay, justifyContent: "center", padding: 18,
  },
  modalSheet: {
    backgroundColor: C.card, borderRadius: 24, padding: 20,
    maxWidth: 560, width: "100%", alignSelf: "center",
  },
  importInput: {
    borderWidth: 1, borderColor: C.line, backgroundColor: C.cardSoft, color: C.ink,
    borderRadius: 14, padding: 12, fontSize: 13.5, minHeight: 130, textAlignVertical: "top",
  },
  importErrBox: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: C.redBg, borderWidth: 1, borderColor: C.red,
    borderRadius: 12, padding: 10, marginTop: 10,
  },
  importErrText: { flex: 1, fontSize: 13, ...f("700"), color: C.red, lineHeight: 18 },
}, fontsLoaded));
}
