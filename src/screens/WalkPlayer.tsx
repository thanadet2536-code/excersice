import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  configureCoachAudioMode, getThaiVoices, playCueSound, speakCoach, stopCoachSpeech,
} from "../audio/coachAudio";
import { cancelWalkNotifications, scheduleWalkNotifications } from "../notifications/reminderService";
import { ExerciseFigure } from "../components/ExerciseFigure";
import { RingTimer } from "../components/RingTimer";
import { WALK_ID } from "../figure/poses";
import { WALK } from "../data";
import {
  buildWalkLockSpeech, buildWalkMilestoneSpeech, formatClock, todayKey,
} from "../domain";
import type { Profile, SessionLog } from "../domain";
import { withThaiFonts } from "../theme";
import type { AppColors } from "../theme";

function KeepAwakeGuard() {
  useKeepAwake();
  return null;
}

const FEELINGS: { value: NonNullable<SessionLog["feeling"]>; label: string; sub: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: "easy", label: "ง่าย", sub: "ชิลมาก", icon: "happy-outline" },
  { value: "ok", label: "พอดี", sub: "กำลังดี", icon: "thumbs-up-outline" },
  { value: "too_hard", label: "เหนื่อยเกิน", sub: "คงเป้าเดิม", icon: "flame-outline" },
];

export function WalkPlayer({
  profile,
  colors,
  isDark = false,
  onExit,
  onSave,
}: {
  profile: Profile;
  colors: AppColors;
  isDark?: boolean;
  onExit: () => void;
  onSave: (log: SessionLog) => void;
}) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<"lock" | "walk" | "rating">("lock");
  const [checked, setChecked] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(!profile.settings.tts);
  const [now, setNow] = useState(Date.now());
  const [feeling, setFeeling] = useState<SessionLog["feeling"]>("ok");
  const [note, setNote] = useState("");
  const [lockAlertsOn, setLockAlertsOn] = useState(false);

  const startedAt = useRef(Date.now());
  const walkStart = useRef(0);
  const pausedAt = useRef<number | null>(null);
  const pausedMs = useRef(0);
  const mutedRef = useRef(!profile.settings.tts);
  const phaseRef = useRef<"lock" | "walk" | "rating">("lock");
  const spoken = useRef<Set<string>>(new Set());
  const lockAllDoneSpoken = useRef(false);
  mutedRef.current = muted;
  phaseRef.current = phase;

  const speak = (text: string, priority = false, ignoreTtsSetting = false) => {
    speakCoach(text, profile, { priority, muted: mutedRef.current, ignoreTtsSetting });
  };
  const beep = (kind: "tick" | "start" | "done") => {
    playCueSound(kind, profile.settings.sfx);
  };
  const buzz = (kind: "light" | "success" = "light") => {
    if (!profile.settings.haptics) return;
    if (kind === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  useEffect(() => {
    configureCoachAudioMode(profile.settings.playInSilentMode !== false);
    getThaiVoices().catch(() => {});
    return () => {
      stopCoachSpeech();
      void cancelWalkNotifications();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const targetSec = profile.walkTargetMin * 60;
  const elapsedSec =
    phase === "walk"
      ? Math.max(0, ((pausedAt.current ?? now) - walkStart.current - pausedMs.current) / 1000)
      : phase === "rating"
        ? Math.max(0, ((pausedAt.current ?? now) - walkStart.current - pausedMs.current) / 1000)
        : 0;
  const remainingSec = Math.max(0, targetSec - elapsedSec);
  const cueIdx = Math.floor(elapsedSec / 300) % WALK.cues.length;
  const cue = WALK.cues[cueIdx];

  useEffect(() => {
    if (phase === "rating") return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "lock") return;
    if (checked >= WALK.postureLock.length) {
      if (!lockAllDoneSpoken.current) {
        lockAllDoneSpoken.current = true;
        beep("tick");
        buzz("light");
        speak("ล็อกท่าครบแล้ว พร้อมกดเริ่มเดินได้เลย", true);
      }
      return;
    }
    if (checked > 0) beep("tick");
    speak(
      buildWalkLockSpeech(checked, WALK.postureLock.length, WALK.postureLock[checked], profile),
      true,
    );
    const t = setTimeout(() => setChecked((x) => x + 1), 6500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, checked]);

  useEffect(() => {
    if (phase !== "walk" || paused) return;
    const marks: [string, number, () => string][] = [
      ["half", targetSec / 2, () => buildWalkMilestoneSpeech("half", { targetMin: profile.walkTargetMin, profile })],
      ["last", targetSec - 60, () => buildWalkMilestoneSpeech("one_min", { targetMin: profile.walkTargetMin, profile })],
      ["done", targetSec, () => buildWalkMilestoneSpeech("done", { targetMin: profile.walkTargetMin, profile })],
    ];
    if (profile.walkTargetMin >= 20) {
      marks.push([
        "five_left",
        targetSec - 300,
        () => buildWalkMilestoneSpeech("five_min", { targetMin: profile.walkTargetMin, profile }),
      ]);
    }
    for (const [key, at, makeText] of marks) {
      if (elapsedSec >= at && !spoken.current.has(key)) {
        spoken.current.add(key);
        speak(makeText(), true);
        if (key === "done") {
          beep("done");
          buzz("success");
        } else {
          beep("tick");
          buzz("light");
        }
      }
    }
    const cueMark = `cue-${Math.floor(elapsedSec / 300)}`;
    if (elapsedSec > 5 && !spoken.current.has(cueMark)) {
      spoken.current.add(cueMark);
      speak(cue);
    }
    if (elapsedSec >= targetSec) {
      if (!pausedAt.current) pausedAt.current = Date.now();
      void cancelWalkNotifications();
      setPhase("rating");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (phaseRef.current === "walk") {
        Alert.alert("ออกจากการเดิน?", "เวลาเดินรอบนี้จะไม่ถูกบันทึก", [
          { text: "เดินต่อ", style: "cancel" },
          { text: "ออก", style: "destructive", onPress: () => { stopCoachSpeech(); onExit(); } },
        ]);
        return true;
      }
      if (phaseRef.current === "rating") {
        Alert.alert("ออกโดยไม่บันทึก?", "ผลเดินรอบนี้จะไม่ถูกบันทึก", [
          { text: "อยู่หน้านี้", style: "cancel" },
          { text: "ออก", style: "destructive", onPress: () => { stopCoachSpeech(); onExit(); } },
        ]);
        return true;
      }
      stopCoachSpeech();
      onExit();
      return true;
    });
    return () => sub.remove();
  }, [onExit]);

  const beginWalk = () => {
    walkStart.current = Date.now();
    startedAt.current = Date.now();
    pausedMs.current = 0;
    pausedAt.current = null;
    spoken.current = new Set(["cue-0"]);
    setPaused(false);
    setNow(Date.now());
    setPhase("walk");
    beep("start");
    buzz("light");
    speak(
      buildWalkMilestoneSpeech("start", { targetMin: profile.walkTargetMin, cue, profile }),
      true,
    );
    scheduleWalkNotifications(targetSec, 0, WALK.cues)
      .then((ok) => setLockAlertsOn(ok))
      .catch(() => setLockAlertsOn(false));
  };

  const togglePause = () => {
    if (paused) {
      const ts = Date.now();
      if (pausedAt.current) pausedMs.current += ts - pausedAt.current;
      pausedAt.current = null;
      setPaused(false);
      setNow(ts);
      const currentElapsed = Math.max(0, (ts - walkStart.current - pausedMs.current) / 1000);
      scheduleWalkNotifications(targetSec, currentElapsed, WALK.cues)
        .then((ok) => setLockAlertsOn(ok))
        .catch(() => setLockAlertsOn(false));
    } else {
      pausedAt.current = Date.now();
      setPaused(true);
      stopCoachSpeech();
      void cancelWalkNotifications();
    }
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      if (next) stopCoachSpeech();
      return next;
    });
  };

  const confirmExit = () => {
    if (phase === "walk" || phase === "rating") {
      Alert.alert(
        phase === "walk" ? "ออกจากการเดิน?" : "ออกโดยไม่บันทึก?",
        "เวลาเดินรอบนี้จะไม่ถูกบันทึก",
        [
          { text: phase === "walk" ? "เดินต่อ" : "อยู่หน้านี้", style: "cancel" },
          { text: "ออก", style: "destructive", onPress: () => { stopCoachSpeech(); onExit(); } },
        ],
      );
      return;
    }
    stopCoachSpeech();
    onExit();
  };

  const keepAwakeEnabled = phase !== "rating" && profile.settings.keepAwakeOnWalk !== false;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {keepAwakeEnabled && <KeepAwakeGuard />}
      <StatusBar style={isDark ? "light" : "dark"} />
      <ScrollView
        contentContainerStyle={[
          styles.page,
          { paddingTop: insets.top + 10, paddingBottom: Math.max(insets.bottom + 24, 34) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={confirmExit}
            style={[styles.iconPill, { backgroundColor: colors.card, borderColor: colors.line }]}
          >
            <Ionicons name="close" size={20} color={colors.ink} />
            <Text style={[styles.iconPillText, { color: colors.ink }]}>ออก</Text>
          </Pressable>
          <View style={styles.topTitleWrap}>
            <Text style={[styles.topTitle, { color: colors.ink }]}>เดินเร็ว Zone 2</Text>
          </View>
          <Pressable
            onPress={toggleMute}
            style={[
              styles.muteBtn,
              {
                backgroundColor: muted ? colors.cardSoft : colors.blueBg,
                borderColor: muted ? colors.line : colors.blue,
              },
            ]}
          >
            <Ionicons
              name={muted ? "volume-mute" : "volume-high"}
              size={22}
              color={muted ? colors.muted : colors.blue}
            />
          </Pressable>
        </View>

        {phase === "lock" && (
          <>
            <View style={[styles.lockHeaderCard, { backgroundColor: colors.deep }]}>
              <Text style={[styles.lockKicker, { color: colors.lime }]}>เตรียมก่อนออกเดิน</Text>
              <Text style={[styles.lockTitle, { color: colors.onDark }]}>ล็อกความสูงก่อนเดิน</Text>
              <Text style={[styles.lockSub, { color: colors.onDarkSoft }]}>
                เช็กทีละข้อเพื่อจัดแนวกระดูกสันหลังก่อนเริ่มเดิน {profile.walkTargetMin} นาที
              </Text>
              <View style={[styles.lockProgressTrack, { backgroundColor: colors.heroBlob1 }]}>
                <View
                  style={[
                    styles.lockProgressFill,
                    {
                      backgroundColor: colors.lime,
                      width: `${(Math.min(checked, WALK.postureLock.length) / WALK.postureLock.length) * 100}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.lockCount, { color: colors.lime }]}>
                {Math.min(checked, WALK.postureLock.length)} / {WALK.postureLock.length} ข้อ
              </Text>
            </View>

            <View style={{ marginVertical: 14 }}>
              <ExerciseFigure exerciseId={WALK_ID} colors={colors} height={168} />
            </View>

            <View style={styles.checkList}>
              {WALK.postureLock.map((item, i) => {
                const isDone = i < checked;
                const isActive = i === checked;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setChecked(Math.max(checked, i + 1))}
                    style={[
                      styles.checkCard,
                      {
                        backgroundColor: isDone ? colors.greenBg : colors.card,
                        borderColor: isDone ? colors.green : isActive ? colors.teal : colors.line,
                        borderWidth: isActive ? 2 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkCircle,
                        {
                          backgroundColor: isDone ? colors.green : isActive ? colors.mint : colors.cardSoft,
                          borderColor: isDone ? colors.green : isActive ? colors.teal : colors.line,
                        },
                      ]}
                    >
                      {isDone ? (
                        <Ionicons name="checkmark" size={18} color={colors.onDark} />
                      ) : (
                        <Text style={[styles.checkNum, { color: isActive ? colors.deep : colors.muted }]}>
                          {i + 1}
                        </Text>
                      )}
                    </View>
                    <Text style={[styles.checkText, { color: isDone ? colors.green : colors.ink }]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={beginWalk}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: checked >= WALK.postureLock.length ? colors.coral : colors.deep,
                  opacity: pressed ? 0.85 : 1,
                  marginTop: 14,
                },
              ]}
            >
              <Ionicons name="walk" size={22} color={colors.onDark} />
              <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>
                {checked >= WALK.postureLock.length
                  ? `เริ่มเดิน ${profile.walkTargetMin} นาที`
                  : "ข้ามไปเริ่มเดิน"}
              </Text>
            </Pressable>
          </>
        )}

        {phase === "walk" && (
          <>
            <View style={[styles.pacePill, { backgroundColor: colors.mint }]}>
              <Ionicons name="heart-outline" size={16} color={colors.deep} />
              <Text style={[styles.pacePillText, { color: colors.deep }]}>
                พูดเป็นประโยคสั้นได้ แต่ร้องเพลงไม่ไหว
              </Text>
            </View>
            {lockAlertsOn && !paused && (
              <View style={[styles.lockAlertPill, { backgroundColor: colors.blueBg }]}>
                <Ionicons name="notifications-outline" size={14} color={colors.blue} />
                <Text style={[styles.lockAlertText, { color: colors.blue }]}>
                  ล็อกจอใส่กระเป๋าได้ · แจ้งเตือนทุก 5 นาทีและตอนครบเวลา
                </Text>
              </View>
            )}

            <View style={{ marginBottom: 12 }}>
              <ExerciseFigure exerciseId={WALK_ID} colors={colors} height={176} paused={paused} />
            </View>

            <View style={styles.ringSection}>
              <RingTimer
                progress={targetSec > 0 ? remainingSec / targetSec : 0}
                accentColor={paused ? colors.amber : colors.teal}
                trackColor={colors.track}
                bgColor={colors.card}
                mainText={formatClock(remainingSec)}
                topLabel={paused ? "หยุดชั่วคราว" : "เวลาที่เหลือ"}
                bottomLabel={`เป้า ${profile.walkTargetMin} นาที`}
                textColor={colors.ink}
                mutedColor={paused ? colors.amber : colors.muted}
                size={270}
                mainFontSize={80}
              />
            </View>

            <View style={styles.statRow}>
              <View style={[styles.statPill, { backgroundColor: colors.card, borderColor: colors.line }]}>
                <Text style={[styles.statPillLabel, { color: colors.muted }]}>เดินแล้ว</Text>
                <Text style={[styles.statPillValue, { color: colors.ink }]}>{formatClock(elapsedSec)}</Text>
              </View>
              <View style={[styles.statPill, { backgroundColor: colors.card, borderColor: colors.line }]}>
                <Text style={[styles.statPillLabel, { color: colors.muted }]}>เป้าหมาย</Text>
                <Text style={[styles.statPillValue, { color: colors.teal }]}>{profile.walkTargetMin}:00</Text>
              </View>
            </View>

            <View style={[styles.cueCard, { backgroundColor: colors.blueBg, borderColor: colors.blue }]}>
              <View style={styles.cueHeaderBetween}>
                <View style={styles.cueHeader}>
                  <Ionicons name="volume-high-outline" size={20} color={colors.blue} />
                  <Text style={[styles.cueTitle, { color: colors.blue }]}>คำแนะนำตอนนี้</Text>
                </View>
                <Pressable
                  onPress={() => speak(cue, true, true)}
                  style={[styles.replayPill, { backgroundColor: colors.card }]}
                >
                  <Ionicons name="volume-high" size={14} color={colors.blue} />
                  <Text style={[styles.replayText, { color: colors.blue }]}>ฟังซ้ำ</Text>
                </Pressable>
              </View>
              <Text style={[styles.cueBody, { color: colors.ink }]}>{cue}</Text>
            </View>

            <View style={styles.walkControls}>
              <Pressable
                onPress={togglePause}
                style={({ pressed }) => [
                  styles.walkBtn,
                  {
                    backgroundColor: paused ? colors.teal : colors.deep,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons name={paused ? "play" : "pause"} size={22} color={colors.onDark} />
                <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>
                  {paused ? "เดินต่อ" : "หยุดชั่วคราว"}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  if (!paused) pausedAt.current = Date.now();
                  stopCoachSpeech();
                  void cancelWalkNotifications();
                  setPhase("rating");
                }}
                style={({ pressed }) => [
                  styles.walkBtn,
                  {
                    backgroundColor: colors.mint,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Ionicons name="stop-circle-outline" size={22} color={colors.deep} />
                <Text style={[styles.primaryBtnText, { color: colors.deep }]}>จบการเดิน</Text>
              </Pressable>
            </View>
          </>
        )}

        {phase === "rating" && (
          <>
            <View style={[styles.lockHeaderCard, { backgroundColor: colors.deep, marginTop: 8 }]}>
              <View style={styles.heroBadgeRow}>
                <Ionicons name="checkmark-circle" size={20} color={colors.lime} />
                <Text style={[styles.lockKicker, { color: colors.lime }]}>เดินเสร็จแล้ว</Text>
              </View>
              <Text style={[styles.lockTitle, { color: colors.onDark }]}>
                {Math.round(elapsedSec / 60)} นาที
              </Text>
              <Text style={[styles.lockSub, { color: colors.onDarkSoft }]}>
                เดินช้าลงเพื่อคูลดาวน์อีก 2–3 นาที และจิบน้ำตามสบายครับ
              </Text>
            </View>

            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>ความรู้สึกหลังเดิน</Text>
              <View style={styles.feelingRow}>
                {FEELINGS.map((f) => {
                  const active = feeling === f.value;
                  return (
                    <Pressable
                      key={f.value}
                      onPress={() => setFeeling(f.value)}
                      style={[
                        styles.feelingCard,
                        {
                          backgroundColor: active ? colors.mint : colors.cardSoft,
                          borderColor: active ? colors.teal : colors.line,
                        },
                      ]}
                    >
                      <Ionicons name={f.icon} size={24} color={active ? colors.deep : colors.muted} />
                      <Text style={[styles.feelingLabel, { color: active ? colors.deep : colors.ink }]}>
                        {f.label}
                      </Text>
                      <Text style={[styles.feelingSub, { color: colors.muted }]}>{f.sub}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.hintText, { color: colors.muted }]}>
                หมายเหตุ: หากเลือก “เหนื่อยเกิน” สัปดาห์หน้าแอปจะคงเป้าหมายเดินเท่าเดิมให้ร่างกายปรับตัวก่อนครับ
              </Text>
            </View>

            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>บันทึกสั้น ๆ (ไม่บังคับ)</Text>
              <TextInput
                style={[
                  styles.noteInput,
                  { borderColor: colors.line, backgroundColor: colors.cardSoft, color: colors.ink },
                ]}
                placeholder="เช่น เดินสวนสาธารณะ อากาศสบาย"
                placeholderTextColor={colors.muted}
                value={note}
                onChangeText={setNote}
                multiline
              />
            </View>

            <Pressable
              onPress={() =>
                onSave({
                  id: `${Date.now()}`,
                  date: todayKey(),
                  kind: "walk",
                  startedAt: new Date(startedAt.current).toISOString(),
                  endedAt: new Date().toISOString(),
                  durationSec: Math.round(elapsedSec),
                  completed: elapsedSec >= targetSec * 0.8,
                  doneExIds: [],
                  skippedExIds: [],
                  painExIds: [],
                  walkMinutes: Math.round(elapsedSec / 60),
                  feeling,
                  note: note.trim() || undefined,
                })
              }
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.coral, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Ionicons name="checkmark-circle" size={22} color={colors.onDark} />
              <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>บันทึกผลเดิน</Text>
            </Pressable>

            <Pressable
              onPress={confirmExit}
              style={({ pressed }) => [
                styles.ghostBtn,
                { borderColor: colors.line, opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Text style={[styles.ghostBtnText, { color: colors.inkSoft }]}>ออกโดยไม่บันทึก</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create(withThaiFonts({
  root: { flex: 1 },
  page: { paddingHorizontal: 18, maxWidth: 720, width: "100%", alignSelf: "center" },
  topBar: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  iconPill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 12, minHeight: 44, borderRadius: 999, borderWidth: 1,
  },
  iconPillText: { fontSize: 15, fontWeight: "700" },
  topTitleWrap: { flex: 1, alignItems: "center" },
  topTitle: { fontSize: 18, fontWeight: "800" },
  muteBtn: {
    width: 44, height: 44, borderRadius: 999, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  lockHeaderCard: { borderRadius: 26, padding: 22, marginBottom: 14 },
  heroBadgeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  lockKicker: { fontSize: 13, fontWeight: "800" },
  lockTitle: { fontSize: 28, lineHeight: 36, fontWeight: "800", marginTop: 4 },
  lockSub: { fontSize: 15, lineHeight: 22, marginTop: 6 },
  lockProgressTrack: { height: 8, borderRadius: 999, overflow: "hidden", marginTop: 16 },
  lockProgressFill: { height: "100%", borderRadius: 999 },
  lockCount: { fontSize: 13, fontWeight: "700", marginTop: 6, textAlign: "right" },
  checkList: { gap: 10 },
  checkCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderRadius: 18, padding: 15,
  },
  checkCircle: {
    width: 34, height: 34, borderRadius: 99, borderWidth: 1.5,
    alignItems: "center", justifyContent: "center",
  },
  checkNum: { fontSize: 14, fontWeight: "800" },
  checkText: { flex: 1, fontSize: 16, lineHeight: 23, fontWeight: "600" },
  pacePill: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    alignSelf: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, marginBottom: 8,
  },
  pacePillText: { fontSize: 14, fontWeight: "700" },
  lockAlertPill: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5,
    alignSelf: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginBottom: 10,
  },
  lockAlertText: { fontSize: 12.5, fontWeight: "700" },
  ringSection: { alignItems: "center", marginVertical: 10 },
  statRow: { flexDirection: "row", gap: 10, marginTop: 12, marginBottom: 14 },
  statPill: {
    flex: 1, borderRadius: 18, borderWidth: 1, paddingVertical: 12, alignItems: "center",
  },
  statPillLabel: { fontSize: 12.5, fontWeight: "600" },
  statPillValue: { fontSize: 22, fontWeight: "800", marginTop: 2, fontVariant: ["tabular-nums"] },
  cueCard: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 6, marginBottom: 16 },
  cueHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  cueHeaderBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  replayPill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
  },
  replayText: { fontSize: 12.5, fontWeight: "800" },
  cueTitle: { fontSize: 15, fontWeight: "800" },
  cueBody: { fontSize: 17.5, lineHeight: 26, fontWeight: "700" },
  walkControls: { flexDirection: "row", gap: 10 },
  walkBtn: {
    flex: 1, minHeight: 58, borderRadius: 18,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  primaryBtn: {
    minHeight: 56, borderRadius: 18, paddingHorizontal: 18,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  primaryBtnText: { fontSize: 16.5, fontWeight: "800" },
  ghostBtn: {
    minHeight: 56, borderRadius: 18, borderWidth: 1, marginTop: 10,
    alignItems: "center", justifyContent: "center",
  },
  ghostBtnText: { fontSize: 16, fontWeight: "700" },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, marginBottom: 12 },
  cardTitle: { fontSize: 18, fontWeight: "800", marginBottom: 12 },
  feelingRow: { flexDirection: "row", gap: 8 },
  feelingCard: {
    flex: 1, borderRadius: 16, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 6,
    alignItems: "center", gap: 4,
  },
  feelingLabel: { fontSize: 15, fontWeight: "800" },
  feelingSub: { fontSize: 12, textAlign: "center" },
  hintText: { fontSize: 13, lineHeight: 19, marginTop: 10 },
  noteInput: {
    borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15.5, minHeight: 82, textAlignVertical: "top",
  },
}));
