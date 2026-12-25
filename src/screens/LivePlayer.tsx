import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import * as Speech from "expo-speech";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, AppState, BackHandler, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  configureCoachAudioMode, getThaiVoices, playCueSound, speakCoach, stopCoachSpeech,
} from "../audio/coachAudio";
import { ExerciseFigure } from "../components/ExerciseFigure";
import { RingTimer } from "../components/RingTimer";
import { exerciseById } from "../data";
import type { TempoPhase } from "../data";
import {
  buildCountdownSpeech, buildFinishWorkoutSpeech, buildHoldMilestoneSpeech,
  buildPrepSpeech, buildRestSpeech, buildSession, buildSwitchSpeech,
  buildWorkStartSpeech, computeElapsedSec, exerciseProgressInSession, formatClock, formatDuration,
  formatRepsTarget, formatTempoSummary, nextStepPreview, resolveRange, resolveText, todayKey,
} from "../domain";
import type { Profile, SessionLog, SessionStep } from "../domain";
import { withThaiFonts } from "../theme";
import type { AppColors } from "../theme";

function guidedPhaseInfo(elapsedMs: number, tempo: TempoPhase[], reps: number) {
  const perRepMs = tempo.reduce((a, p) => a + p.sec, 0) * 1000;
  if (perRepMs <= 0 || reps <= 0) {
    return { rep: reps, phase: "", phaseIdx: 0, phaseLeftMs: 0, phaseDurMs: 1000, done: true };
  }
  if (elapsedMs >= perRepMs * reps) {
    return { rep: reps, phase: "", phaseIdx: 0, phaseLeftMs: 0, phaseDurMs: 1000, done: true };
  }
  const rep = Math.floor(elapsedMs / perRepMs) + 1;
  let within = elapsedMs % perRepMs;
  for (let i = 0; i < tempo.length; i++) {
    const phaseDurMs = tempo[i].sec * 1000;
    if (within < phaseDurMs) {
      return {
        rep,
        phase: tempo[i].label,
        phaseIdx: i,
        phaseLeftMs: phaseDurMs - within,
        phaseDurMs,
        done: false,
      };
    }
    within -= phaseDurMs;
  }
  const last = tempo[tempo.length - 1];
  return { rep, phase: last?.label ?? "", phaseIdx: Math.max(0, tempo.length - 1), phaseLeftMs: 0, phaseDurMs: (last?.sec ?? 1) * 1000, done: false };
}

const FEELINGS: { value: NonNullable<SessionLog["feeling"]>; label: string; sub: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: "easy", label: "ง่าย", sub: "สบายดี", icon: "happy-outline" },
  { value: "ok", label: "พอดี", sub: "กำลังดี", icon: "thumbs-up-outline" },
  { value: "too_hard", label: "เหนื่อยเกิน", sub: "ค่อยเป็นค่อยไป", icon: "flame-outline" },
];

export function LivePlayer({
  ids,
  quick,
  profile,
  week,
  colors,
  isDark = false,
  onExit,
  onSave,
}: {
  ids: string[];
  quick: boolean;
  profile: Profile;
  week: number;
  colors: AppColors;
  isDark?: boolean;
  onExit: () => void;
  onSave: (log: SessionLog) => void;
}) {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { height: winHeight } = useWindowDimensions();
  const isCompact = winHeight < 780;
  const { steps, estSec } = useMemo(
    () => buildSession({ exerciseIds: ids, profile, week, quick }),
    [ids, profile, week, quick],
  );

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [finishedDurationSec, setFinishedDurationSec] = useState<number | null>(null);
  const [feeling, setFeeling] = useState<SessionLog["feeling"]>("ok");
  const [note, setNote] = useState("");
  const [guidedOverride, setGuidedOverride] = useState<boolean | null>(null);
  const [painOpen, setPainOpen] = useState(false);
  const [muted, setMuted] = useState(!profile.settings.tts);
  const [noThaiVoice, setNoThaiVoice] = useState(false);
  const [voiceBannerDismissed, setVoiceBannerDismissed] = useState(false);
  const [now, setNow] = useState(Date.now());

  const startedAt = useRef(Date.now());
  const sessionPausedMs = useRef(0);
  const sessionPausedAt = useRef<number | null>(null);
  const stepStart = useRef(Date.now());
  const pausedAt = useRef<number | null>(null);
  const pausedMs = useRef(0);
  const extraMs = useRef(0);
  const pausedRef = useRef(false);
  const finishedRef = useRef(false);
  const painOpenRef = useRef(false);
  const mutedRef = useRef(!profile.settings.tts);
  const lastCountdownRef = useRef<number | null>(null);
  const prepEndFiredRef = useRef(false);
  const halfFiredRef = useRef(false);
  const tenSecFiredRef = useRef(false);
  const restFiveFiredRef = useRef(false);
  const guidedCueKeyRef = useRef("");
  const done = useRef<Set<string>>(new Set());
  const skipped = useRef<Set<string>>(new Set());
  const pain = useRef<Set<string>>(new Set());

  pausedRef.current = paused;
  finishedRef.current = finished;
  painOpenRef.current = painOpen;
  mutedRef.current = muted;

  const speak = (text: string, priority = false, ignoreTtsSetting = false) => {
    speakCoach(text, profile, { priority, muted: mutedRef.current, ignoreTtsSetting });
  };
  const beep = (kind: "tick" | "start" | "done") => {
    playCueSound(kind, profile.settings.sfx);
  };
  const buzz = (kind: "light" | "success" | "warning" = "light") => {
    if (!profile.settings.haptics) return;
    if (kind === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else if (kind === "warning") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  useEffect(() => {
    let active = true;
    configureCoachAudioMode(profile.settings.playInSilentMode !== false);
    getThaiVoices().catch(() => {});
    Speech.getAvailableVoicesAsync()
      .then((voices) => {
        if (!active || !Array.isArray(voices) || voices.length === 0) return;
        const hasThai = voices.some((v) => /^th/i.test(v.language));
        if (!hasThai) setNoThaiVoice(true);
      })
      .catch(() => {});
    return () => {
      active = false;
      stopCoachSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active" && !pausedRef.current && !finishedRef.current) {
        const ts = Date.now();
        pausedAt.current = ts;
        if (sessionPausedAt.current === null) sessionPausedAt.current = ts;
        setPaused(true);
        stopCoachSpeech();
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (painOpenRef.current) {
        setPainOpen(false);
        return true;
      }
      if (finishedRef.current) {
        Alert.alert("ออกโดยไม่บันทึก?", "ผลรอบนี้จะไม่ถูกบันทึก", [
          { text: "อยู่หน้านี้", style: "cancel" },
          { text: "ออก", style: "destructive", onPress: () => { stopCoachSpeech(); onExit(); } },
        ]);
        return true;
      }
      Alert.alert("จบการฝึกกลางคัน?", "ผลรอบนี้จะไม่ถูกบันทึก", [
        { text: "ฝึกต่อ", style: "cancel" },
        { text: "ออก", style: "destructive", onPress: () => { stopCoachSpeech(); onExit(); } },
      ]);
      return true;
    });
    return () => sub.remove();
  }, [onExit]);

  const step: SessionStep | undefined = steps[index];
  const ex = step ? exerciseById(step.exId) : undefined;
  const guided = step?.type === "reps" ? (guidedOverride ?? step.guided) : false;
  const tempoTotalSec = ex?.tempo?.reduce((a, p) => a + p.sec, 0) ?? 3;
  const durationSec = !step
    ? 0
    : step.type === "reps"
      ? (guided ? step.reps * tempoTotalSec : Infinity)
      : step.sec + extraMs.current / 1000;
  const elapsedSec = computeElapsedSec({
    now,
    startedAt: stepStart.current,
    pausedAt: pausedAt.current,
    pausedMs: pausedMs.current,
  });
  const remainingSec = durationSec === Infinity ? elapsedSec : Math.max(0, durationSec - elapsedSec);

  const resetStepRefs = (preservePause = false) => {
    const ts = Date.now();
    stepStart.current = ts;
    pausedMs.current = 0;
    extraMs.current = 0;
    pausedAt.current = preservePause && pausedRef.current ? ts : null;
    lastCountdownRef.current = null;
    prepEndFiredRef.current = false;
    halfFiredRef.current = false;
    tenSecFiredRef.current = false;
    restFiveFiredRef.current = false;
    guidedCueKeyRef.current = "";
    setNow(ts);
  };

  const finishSession = (playEndCue: boolean) => {
    const endTs = Date.now();
    let totalPaused = sessionPausedMs.current;
    if (sessionPausedAt.current !== null) {
      totalPaused += endTs - sessionPausedAt.current;
      sessionPausedAt.current = null;
    }
    const activeSec = Math.max(1, Math.round((endTs - startedAt.current - totalPaused) / 1000));
    setFinishedDurationSec(activeSec);
    setFinished(true);
    if (playEndCue) {
      beep("done");
      buzz("success");
      speak(buildFinishWorkoutSpeech(profile), true);
    }
  };

  const goTo = (next: number) => {
    if (sessionPausedAt.current !== null) {
      sessionPausedMs.current += Date.now() - sessionPausedAt.current;
      sessionPausedAt.current = null;
    }
    if (next >= steps.length) {
      finishSession(true);
      return;
    }
    setIndex(Math.max(0, next));
    resetStepRefs();
    setPaused(false);
    setGuidedOverride(null);
  };

  const completeStep = () => {
    if (step && (step.type === "hold" || step.type === "reps")) {
      skipped.current.delete(step.exId);
      done.current.add(step.exId);
    }
    goTo(index + 1);
  };

  const skipExercise = () => {
    if (!step) return;
    done.current.delete(step.exId);
    skipped.current.add(step.exId);
    const next = steps.findIndex((st, i) => i > index && st.type === "prep");
    goTo(next === -1 ? steps.length : next);
  };

  const togglePause = () => {
    if (paused) {
      const ts = Date.now();
      if (pausedAt.current) pausedMs.current += ts - pausedAt.current;
      if (sessionPausedAt.current !== null) {
        sessionPausedMs.current += ts - sessionPausedAt.current;
        sessionPausedAt.current = null;
      }
      pausedAt.current = null;
      setPaused(false);
      setNow(ts);
    } else {
      const ts = Date.now();
      pausedAt.current = ts;
      if (sessionPausedAt.current === null) sessionPausedAt.current = ts;
      setPaused(true);
      stopCoachSpeech();
    }
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      if (next) stopCoachSpeech();
      return next;
    });
  };

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!step || !ex || finished) return;
    if (step.type === "prep") {
      const totalSets = quick ? 1 : resolveRange(ex.sets, profile, week);
      const targetValue = ex.mode === "hold"
        ? resolveRange(ex.holdSec ?? 30, profile, week)
        : resolveRange(ex.reps ?? 10, profile, week);
      speak(
        buildPrepSpeech({
          ex,
          profile,
          blockTitle: step.blockTitle,
          isFirst: index === 0,
          totalSets,
          targetValue,
        }),
        true,
      );
    } else if (step.type === "hold" || step.type === "reps") {
      const sideLabel = step.side !== undefined && ex.sideLabels ? ex.sideLabels[step.side] : undefined;
      beep("start");
      buzz("light");
      speak(
        buildWorkStartSpeech({
          ex,
          profile,
          set: step.set,
          totalSets: step.totalSets,
          sideLabel,
          mode: step.type,
          targetValue: step.type === "hold" ? step.sec : step.reps,
          guided,
        }),
        true,
      );
    } else if (step.type === "switch") {
      const nextSideLabel = ex.sideLabels ? ex.sideLabels[1] : undefined;
      beep("start");
      buzz("light");
      speak(buildSwitchSpeech({ nextSideLabel, profile }), true);
    } else if (step.type === "rest") {
      const previewInfo = nextStepPreview(steps, index);
      let nextLabel: string | undefined;
      if (previewInfo) {
        const nextEx = exerciseById(previewInfo.exId);
        nextLabel = previewInfo.kind === "same_exercise" && previewInfo.set
          ? `เซต ${previewInfo.set}`
          : nextEx.nameTh;
      }
      speak(buildRestSpeech({ sec: step.sec, nextLabel, profile }), true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    if (!step || !ex || paused || finished) return;

    if (step.type === "reps" && guided && ex.tempo && ex.tempo.length > 0) {
      const info = guidedPhaseInfo(elapsedSec * 1000, ex.tempo, step.reps);
      if (info.done) {
        completeStep();
        return;
      }
      const gKey = `${index}:rep:${info.rep}:p:${info.phaseIdx}`;
      if (guidedCueKeyRef.current !== gKey) {
        guidedCueKeyRef.current = gKey;
        if (info.rep <= 2) {
          if (!(info.rep === 1 && info.phaseIdx === 0)) {
            const altSide =
              ex.sides === "alternate" && info.phaseIdx === 0 && ex.sideLabels
                ? `${ex.sideLabels[(info.rep - 1) % 2]}, `
                : "";
            speak(`${altSide}${info.phase}`, info.phaseIdx === 0);
            beep("tick");
            buzz("light");
          }
        } else if (info.phaseIdx === 0) {
          speak(info.rep === step.reps ? "ครั้งสุดท้าย" : `ครั้งที่ ${info.rep}`, true);
          beep("tick");
          buzz("light");
        } else {
          beep("tick");
          buzz("light");
        }
      }
      return;
    }

    if (durationSec !== Infinity && step.type !== "reps") {
      const secsLeft = Math.ceil(remainingSec);
      if (remainingSec <= 3.05 && remainingSec > 0 && lastCountdownRef.current !== secsLeft) {
        lastCountdownRef.current = secsLeft;
        beep("tick");
        buzz("light");
        if (profile.settings.voiceCountdown !== false) {
          const word = buildCountdownSpeech(secsLeft);
          if (word) speak(word, true);
        }
      }
    }

    if (step.type === "prep" && ex.prep_end_cue && remainingSec <= 5.05 && remainingSec > 0 && !prepEndFiredRef.current) {
      prepEndFiredRef.current = true;
      speak(ex.prep_end_cue, true);
    }

    if (step.type === "rest" && step.sec >= 20 && remainingSec <= 5.2 && remainingSec > 3.2 && !restFiveFiredRef.current) {
      restFiveFiredRef.current = true;
      speak("เตรียมตัว อีก 5 วินาที", true);
    }

    if (step.type === "hold" && step.sec >= 20 && elapsedSec >= step.sec / 2 && elapsedSec < step.sec - 11 && !halfFiredRef.current) {
      halfFiredRef.current = true;
      speak(buildHoldMilestoneSpeech({ ex, profile, kind: "half" }));
    }

    if (step.type === "hold" && step.sec >= 30 && remainingSec <= 10.2 && remainingSec > 3.5 && !tenSecFiredRef.current) {
      tenSecFiredRef.current = true;
      speak(buildHoldMilestoneSpeech({ ex, profile, kind: "ten_sec" }), true);
    }

    if (durationSec !== Infinity && elapsedSec >= durationSec) {
      completeStep();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  if (finished || !step || !ex) {
    const total = new Set(ids).size;
    const completed = done.current.size >= Math.ceil(total * 0.8);
    const totalDuration = finishedDurationSec ?? Math.max(1, Math.round((Date.now() - startedAt.current - sessionPausedMs.current) / 1000));
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <ScrollView
          contentContainerStyle={[
            styles.page,
            { paddingTop: insets.top + 20, paddingBottom: Math.max(insets.bottom + 24, 36) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.hero, { backgroundColor: colors.deep }]}>
            <View style={[styles.heroBlob, { backgroundColor: colors.heroBlob1 }]} />
            <View style={[styles.heroBlob2, { backgroundColor: colors.heroBlob2 }]} />
            <View style={styles.heroBadgeRow}>
              <Ionicons name="checkmark-circle" size={18} color={colors.lime} />
              <Text style={[styles.heroKicker, { color: colors.lime }]}>จบการฝึกแล้ว</Text>
            </View>
            <Text style={[styles.heroTitle, { color: colors.onDark }]}>เยี่ยมมาก ทำได้สำเร็จ</Text>
            <Text style={[styles.heroSub, { color: colors.onDarkSoft }]}>
              ใช้เวลา {Math.max(1, Math.round(totalDuration / 60))} นาที {completed ? "· ครบเป้าวันนี้" : ""}
            </Text>
            <View style={styles.summaryStats}>
              <View style={[styles.summaryStatBox, { backgroundColor: colors.heroBlob1 }]}>
                <Text style={[styles.summaryStatNum, { color: colors.onDark }]}>
                  {done.current.size}/{total}
                </Text>
                <Text style={[styles.summaryStatLabel, { color: colors.onDarkSoft }]}>ท่าที่ทำ</Text>
              </View>
              <View style={[styles.summaryStatBox, { backgroundColor: colors.heroBlob1 }]}>
                <Text style={[styles.summaryStatNum, { color: colors.onDark }]}>{skipped.current.size}</Text>
                <Text style={[styles.summaryStatLabel, { color: colors.onDarkSoft }]}>ข้าม</Text>
              </View>
              <View style={[styles.summaryStatBox, { backgroundColor: colors.heroBlob1 }]}>
                <Text style={[styles.summaryStatNum, { color: colors.onDark }]}>{pain.current.size}</Text>
                <Text style={[styles.summaryStatLabel, { color: colors.onDarkSoft }]}>เจ็บ</Text>
              </View>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>วันนี้รู้สึกอย่างไร</Text>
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
                    <Ionicons
                      name={f.icon}
                      size={24}
                      color={active ? colors.deep : colors.muted}
                    />
                    <Text style={[styles.feelingLabel, { color: active ? colors.deep : colors.ink }]}>
                      {f.label}
                    </Text>
                    <Text style={[styles.feelingSub, { color: colors.muted }]}>{f.sub}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>บันทึกสั้น ๆ (ไม่บังคับ)</Text>
            <TextInput
              style={[
                styles.noteInput,
                { borderColor: colors.line, backgroundColor: colors.cardSoft, color: colors.ink },
              ]}
              placeholder="เช่น วันนี้ไหล่ตึงนิดหน่อย หรือทำได้คล่องขึ้น"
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
                kind: "workout",
                startedAt: new Date(startedAt.current).toISOString(),
                endedAt: new Date().toISOString(),
                durationSec: totalDuration,
                completed,
                doneExIds: [...done.current],
                skippedExIds: [...skipped.current],
                painExIds: [...pain.current],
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
            <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>บันทึกผลการฝึก</Text>
          </Pressable>

          <Pressable
            onPress={onExit}
            style={({ pressed }) => [
              styles.ghostBtn,
              { borderColor: colors.line, opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <Text style={[styles.ghostBtnText, { color: colors.inkSoft }]}>ออกโดยไม่บันทึก</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  const exProgress = exerciseProgressInSession(steps, index);
  const guidedInfo = step.type === "reps" && guided && ex.tempo ? guidedPhaseInfo(elapsedSec * 1000, ex.tempo, step.reps) : null;
  const sideLabel =
    (step.type === "hold" || step.type === "reps") && step.side !== undefined && ex.sideLabels
      ? ex.sideLabels[step.side]
      : "";
  const alternateLabel =
    ex.sides === "alternate" && guidedInfo && ex.sideLabels
      ? ex.sideLabels[(guidedInfo.rep - 1) % 2]
      : "";
  const tempoSummary = formatTempoSummary(ex.tempo);
  const preview = step.type === "rest" ? nextStepPreview(steps, index) : null;
  const previewEx = preview ? exerciseById(preview.exId) : null;

  const phaseMeta = (() => {
    if (paused) return { label: "หยุดชั่วคราว", fg: colors.amber, bg: colors.amberBg, ring: colors.amber };
    switch (step.type) {
      case "prep":
        return { label: "เตรียมท่า", fg: colors.amber, bg: colors.amberBg, ring: remainingSec <= 3 ? colors.coral : colors.amber };
      case "hold":
        return { label: "ค้างไว้", fg: colors.teal, bg: colors.mint, ring: remainingSec <= 3 ? colors.coral : colors.teal };
      case "reps":
        return { label: guided ? "นำจังหวะ" : "ทำตามจำนวนครั้ง", fg: colors.teal, bg: colors.mint, ring: colors.teal };
      case "switch":
        return { label: "สลับข้าง", fg: colors.blue, bg: colors.blueBg, ring: remainingSec <= 3 ? colors.coral : colors.blue };
      case "rest":
        return { label: "พักหายใจ", fg: colors.green, bg: colors.greenBg, ring: remainingSec <= 3 ? colors.coral : colors.green };
    }
  })();

  const ringProps = (() => {
    if (step.type === "reps" && guided && guidedInfo) {
      return {
        progress: guidedInfo.phaseLeftMs / Math.max(1, guidedInfo.phaseDurMs),
        mainText: `${Math.max(1, Math.ceil(guidedInfo.phaseLeftMs / 1000))}`,
        topLabel: `ครั้งที่ ${guidedInfo.rep} / ${step.reps}`,
        bottomLabel: guidedInfo.phase,
        mainFontSize: 88,
      };
    }
    if (step.type === "reps" && !guided) {
      const target = formatRepsTarget(ex, step.reps);
      return {
        progress: 1,
        mainText: target.mainText,
        topLabel: target.topLabel,
        bottomLabel: `${target.subLabel} · เวลา ${formatClock(elapsedSec)}`,
        mainFontSize: isCompact ? 80 : 84,
      };
    }
    return {
      progress: durationSec > 0 ? remainingSec / durationSec : 0,
      mainText: formatClock(remainingSec),
      topLabel: step.type === "rest" ? "พักอีก" : step.type === "prep" ? "เริ่มใน" : undefined,
      bottomLabel: step.type === "switch" && ex.sideLabels ? `เตรียม: ${ex.sideLabels[1]}` : undefined,
      mainFontSize: isCompact ? 80 : 84,
    };
  })();

  const confirmExit = () =>
    Alert.alert("จบการฝึกกลางคัน?", "ผลรอบนี้จะไม่ถูกบันทึก", [
      { text: "ฝึกต่อ", style: "cancel" },
      { text: "ออก", style: "destructive", onPress: () => { stopCoachSpeech(); onExit(); } },
    ]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.playerPage,
          { paddingTop: insets.top + 8, paddingBottom: 14 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={confirmExit}
            style={[styles.iconPill, { backgroundColor: colors.card, borderColor: colors.line }]}
            accessibilityLabel="ออกจากการฝึก"
          >
            <Ionicons name="close" size={20} color={colors.ink} />
            <Text style={[styles.iconPillText, { color: colors.ink }]}>ออก</Text>
          </Pressable>

          <View style={styles.progressCol}>
            <Text style={[styles.progressText, { color: colors.inkSoft }]}>
              ท่าที่ {exProgress.current} / {exProgress.total} · {formatDuration(estSec)}
            </Text>
            <View style={[styles.progressTrack, { backgroundColor: colors.track }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colors.teal,
                    width: `${Math.min(100, ((index + 1) / Math.max(1, steps.length)) * 100)}%`,
                  },
                ]}
              />
            </View>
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
            accessibilityLabel={muted ? "เปิดเสียงคิว" : "ปิดเสียงคิว"}
          >
            <Ionicons
              name={muted ? "volume-mute" : "volume-high"}
              size={22}
              color={muted ? colors.muted : colors.blue}
            />
          </Pressable>
        </View>

        {noThaiVoice && !voiceBannerDismissed && (
          <View style={[styles.voiceBanner, { backgroundColor: colors.amberBg, borderColor: colors.amber }]}>
            <Ionicons name="information-circle" size={20} color={colors.amber} />
            <Text style={[styles.voiceBannerText, { color: colors.amber }]}>
              เครื่องนี้ยังไม่มีเสียงภาษาไทย (ติดตั้งได้ที่ ตั้งค่าเครื่อง → เสียงอ่านข้อความ) แต่ฝึกต่อได้ตามข้อความบนจอครับ
            </Text>
            <Pressable onPress={() => setVoiceBannerDismissed(true)} hitSlop={8}>
              <Ionicons name="close" size={18} color={colors.amber} />
            </Pressable>
          </View>
        )}

        <View style={styles.headBlock}>
          {step.type === "prep" && step.blockTitle ? (
            <Text style={[styles.blockKicker, { color: colors.muted }]}>{step.blockTitle}</Text>
          ) : null}
          <View style={[styles.phasePill, { backgroundColor: phaseMeta.bg }]}>
            <Text style={[styles.phasePillText, { color: phaseMeta.fg }]}>{phaseMeta.label}</Text>
          </View>
          <Text style={[styles.exTitle, { color: colors.ink }]} numberOfLines={2}>
            {ex.nameTh}
          </Text>
          <View style={styles.metaPills}>
            {(step.type === "hold" || step.type === "reps") && (
              <View style={[styles.metaChip, { backgroundColor: colors.card, borderColor: colors.line }]}>
                <Text style={[styles.metaChipText, { color: colors.ink }]}>
                  เซต {step.set} / {step.totalSets}
                </Text>
              </View>
            )}
            {(sideLabel || alternateLabel) ? (
              <View style={[styles.metaChip, { backgroundColor: colors.blueBg, borderColor: colors.blue }]}>
                <Text style={[styles.metaChipText, { color: colors.blue }]}>
                  {sideLabel || alternateLabel}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ marginBottom: isCompact ? 8 : 12 }}>
          <ExerciseFigure
            exerciseId={step.type === "rest" && previewEx ? previewEx.id : ex.id}
            colors={colors}
            height={isCompact ? 132 : 164}
            paused={paused}
          />
          {step.type === "rest" && previewEx ? (
            <Text style={{ textAlign: "center", marginTop: 6, fontSize: 13.5, fontWeight: "700", color: colors.muted }}>
              ภาพสาธิตท่าถัดไป: {previewEx.nameTh}
            </Text>
          ) : null}
        </View>

        <View style={styles.ringSection}>
          {guided && guidedInfo && !paused ? (
            <View style={[styles.guidedPhaseBanner, { backgroundColor: colors.mint }]}>
              <Text style={[styles.guidedPhaseText, { color: colors.deep }]}>{guidedInfo.phase}</Text>
            </View>
          ) : null}
          <RingTimer
            progress={ringProps.progress}
            accentColor={phaseMeta.ring}
            trackColor={colors.track}
            bgColor={colors.card}
            mainText={ringProps.mainText}
            topLabel={ringProps.topLabel}
            bottomLabel={ringProps.bottomLabel}
            textColor={colors.ink}
            mutedColor={colors.muted}
            size={isCompact ? 216 : 246}
            mainFontSize={ringProps.mainFontSize}
          />
          {step.type === "reps" && !guided && tempoSummary ? (
            <View style={[styles.tempoPill, { backgroundColor: colors.cream, borderColor: colors.line }]}>
              <Ionicons name="speedometer-outline" size={16} color={colors.amber} />
              <Text style={[styles.tempoPillText, { color: colors.ink }]}>จังหวะ: {tempoSummary}</Text>
            </View>
          ) : null}
        </View>

        {step.type === "prep" && (
          <View style={[styles.cueCard, { backgroundColor: colors.amberBg, borderColor: colors.amber }]}>
            <View style={styles.cueHeaderBetween}>
              <View style={styles.cueHeader}>
                <Ionicons name="body-outline" size={19} color={colors.amber} />
                <Text style={[styles.cueTitle, { color: colors.amber }]}>ท่าเริ่มต้น</Text>
              </View>
              <Pressable
                onPress={() => speak(`${ex.nameTh}, ${ex.setup_cue}`, true, true)}
                style={[styles.replayPill, { backgroundColor: colors.card }]}
              >
                <Ionicons name="volume-high" size={14} color={colors.amber} />
                <Text style={[styles.replayText, { color: colors.amber }]}>ฟังซ้ำ</Text>
              </Pressable>
            </View>
            <Text style={[styles.cueBody, { color: colors.ink }]}>{resolveText(ex.setup_cue, profile)}</Text>
            <View style={styles.prepSteps}>
              {ex.steps.map((st, i) => (
                <View key={i} style={styles.prepStepRow}>
                  <View style={[styles.prepNum, { backgroundColor: colors.card }]}>
                    <Text style={[styles.prepNumText, { color: colors.amber }]}>{i + 1}</Text>
                  </View>
                  <Text style={[styles.prepStepText, { color: colors.inkSoft }]}>{resolveText(st, profile)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {(step.type === "hold" || step.type === "reps") && (
          <View style={styles.dualCueWrap}>
            <View style={[styles.cueCardCompact, { backgroundColor: colors.blueBg, borderColor: colors.line }]}>
              <View style={styles.cueHeaderBetween}>
                <View style={styles.cueHeader}>
                  <Ionicons name="volume-high-outline" size={18} color={colors.blue} />
                  <Text style={[styles.cueTitle, { color: colors.blue }]}>คิวเสียง</Text>
                </View>
                <Pressable
                  onPress={() => speak(ex.audio_cue, true, true)}
                  style={[styles.replayPill, { backgroundColor: colors.card }]}
                >
                  <Ionicons name="volume-high" size={14} color={colors.blue} />
                  <Text style={[styles.replayText, { color: colors.blue }]}>ฟังซ้ำ</Text>
                </Pressable>
              </View>
              <Text style={[styles.cueBody, { color: colors.ink }]}>{resolveText(ex.audio_cue, profile)}</Text>
            </View>
            <View style={[styles.cueCardCompact, { backgroundColor: colors.greenBg, borderColor: colors.line }]}>
              <View style={styles.cueHeader}>
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.green} />
                <Text style={[styles.cueTitle, { color: colors.green }]}>ควรรู้สึกที่</Text>
              </View>
              <Text style={[styles.cueBody, { color: colors.ink }]}>{ex.target_feel}</Text>
            </View>
          </View>
        )}

        {step.type === "switch" && (
          <View style={[styles.cueCard, { backgroundColor: colors.blueBg, borderColor: colors.blue }]}>
            <View style={styles.cueHeader}>
              <Ionicons name="swap-horizontal" size={20} color={colors.blue} />
              <Text style={[styles.cueTitle, { color: colors.blue }]}>เตรียมเปลี่ยนข้าง</Text>
            </View>
            <Text style={[styles.nextBig, { color: colors.ink }]}>
              {ex.sideLabels ? ex.sideLabels[1] : "อีกข้างหนึ่ง"}
            </Text>
            <Text style={[styles.cueBody, { color: colors.inkSoft }]}>{resolveText(ex.setup_cue, profile)}</Text>
          </View>
        )}

        {step.type === "rest" && (
          <View style={[styles.cueCard, { backgroundColor: colors.mint, borderColor: colors.teal }]}>
            <View style={styles.cueHeader}>
              <Ionicons name="arrow-forward-circle-outline" size={20} color={colors.deep} />
              <Text style={[styles.cueTitle, { color: colors.deep }]}>
                {preview?.kind === "same_exercise" ? "ถัดไป · เซตต่อไป" : "ถัดไป · ท่าใหม่"}
              </Text>
            </View>
            {previewEx ? (
              <>
                <Text style={[styles.nextBig, { color: colors.deep }]}>
                  {previewEx.nameTh}
                </Text>
                <Text style={[styles.nextMeta, { color: colors.inkSoft }]}>
                  {preview?.set && preview?.totalSets ? `เซต ${preview.set}/${preview.totalSets}` : ""}
                  {preview?.side !== undefined && previewEx.sideLabels ? ` · ${previewEx.sideLabels[preview.side]}` : ""}
                </Text>
                <Text style={[styles.cueBody, { color: colors.inkSoft, marginTop: 4 }]}>
                  {resolveText(previewEx.setup_cue, profile)}
                </Text>
              </>
            ) : (
              <Text style={[styles.cueBody, { color: colors.deep }]}>เตรียมจบการฝึก</Text>
            )}
          </View>
        )}

        <View style={[styles.redFlagBar, { backgroundColor: colors.redBg, borderColor: colors.red }]}>
          <Ionicons name="warning" size={18} color={colors.red} />
          <Text style={[styles.redFlagText, { color: colors.red }]}>{ex.red_flag}</Text>
        </View>
      </ScrollView>

      <View
        style={[
          styles.controlDock,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.line,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <View style={styles.controlDockInner}>
          {step.type === "reps" && !guided && (
            <Pressable
              onPress={completeStep}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.coral, minHeight: 58, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Ionicons name="checkmark-circle" size={24} color={colors.onDark} />
              <Text style={[styles.primaryBtnText, { color: colors.onDark, fontSize: 18 }]}>
                เสร็จเซตนี้แล้ว
              </Text>
            </Pressable>
          )}

          <View style={styles.transportRow}>
            <Pressable
              onPress={() => goTo(elapsedSec > 3 ? index : index - 1)}
              style={({ pressed }) => [
                styles.transportBtn,
                { backgroundColor: colors.cardSoft, borderColor: colors.line, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Ionicons name="play-skip-back" size={20} color={colors.ink} />
              <Text style={[styles.transportText, { color: colors.ink }]}>ย้อน</Text>
            </Pressable>

            <Pressable
              onPress={togglePause}
              style={({ pressed }) => [
                styles.transportBtn,
                styles.transportMain,
                { backgroundColor: paused ? colors.teal : colors.deep, borderColor: paused ? colors.teal : colors.deep, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Ionicons name={paused ? "play" : "pause"} size={22} color={colors.onDark} />
              <Text style={[styles.transportText, { color: colors.onDark, fontSize: 17 }]}>
                {paused ? "เล่นต่อ" : "หยุด"}
              </Text>
            </Pressable>

            <Pressable
              onPress={completeStep}
              style={({ pressed }) => [
                styles.transportBtn,
                { backgroundColor: colors.cardSoft, borderColor: colors.line, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Ionicons name="play-skip-forward" size={20} color={colors.ink} />
              <Text style={[styles.transportText, { color: colors.ink }]}>ถัดไป</Text>
            </Pressable>
          </View>

          <View style={styles.utilityRow}>
            {(step.type === "prep" || step.type === "rest") ? (
              <Pressable
                onPress={() => { extraMs.current += 15000; setNow(Date.now()); }}
                style={({ pressed }) => [
                  styles.utilityBtn,
                  { backgroundColor: colors.mint, borderColor: colors.mint, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Ionicons name="add-circle-outline" size={18} color={colors.deep} />
                <Text style={[styles.utilityText, { color: colors.deep }]}>+15 วิ</Text>
              </Pressable>
            ) : step.type === "reps" ? (
              <Pressable
                onPress={() => {
                  setGuidedOverride(!guided);
                  resetStepRefs(true);
                }}
                style={({ pressed }) => [
                  styles.utilityBtn,
                  { backgroundColor: colors.mint, borderColor: colors.mint, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Ionicons name="pulse-outline" size={18} color={colors.deep} />
                <Text style={[styles.utilityText, { color: colors.deep }]}>
                  {guided ? "นับเอง" : "นำจังหวะ"}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={skipExercise}
              style={({ pressed }) => [
                styles.utilityBtn,
                { backgroundColor: colors.cardSoft, borderColor: colors.line, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Ionicons name="play-forward-outline" size={18} color={colors.inkSoft} />
              <Text style={[styles.utilityText, { color: colors.inkSoft }]}>ข้ามท่า</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                pain.current.add(ex.id);
                if (!paused) togglePause();
                setPainOpen(true);
                buzz("warning");
              }}
              style={({ pressed }) => [
                styles.utilityBtn,
                { backgroundColor: colors.redBg, borderColor: colors.red, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Ionicons name="medkit-outline" size={18} color={colors.red} />
              <Text style={[styles.utilityText, { color: colors.red }]}>เจ็บ</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <Modal visible={painOpen} transparent animationType="slide">
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: Math.max(insets.bottom + 18, 22) }]}>
            <View style={[styles.sheetIcon, { backgroundColor: colors.redBg }]}>
              <Ionicons name="warning" size={28} color={colors.red} />
            </View>
            <Text style={[styles.sheetTitle, { color: colors.ink }]}>หยุดพักก่อนนะครับ</Text>
            <Text style={[styles.sheetBody, { color: colors.red }]}>{ex.red_flag}</Text>
            <Text style={[styles.sheetHint, { color: colors.muted }]}>
              แอปบันทึกอาการเจ็บของท่านี้ไว้ให้แล้ว หากมีอาการเจ็บแปลบ ชา หรือปวดร้าวควรหยุดทันที
            </Text>
            <View style={styles.sheetActions}>
              <Pressable
                onPress={() => { setPainOpen(false); togglePause(); }}
                style={[styles.primaryBtn, { backgroundColor: colors.deep }]}
              >
                <Text style={[styles.primaryBtnText, { color: colors.onDark }]}>ทำท่านี้ต่อ</Text>
              </Pressable>
              <Pressable
                onPress={() => { setPainOpen(false); skipExercise(); }}
                style={[styles.primaryBtn, { backgroundColor: colors.mint }]}
              >
                <Text style={[styles.primaryBtnText, { color: colors.deep }]}>ข้ามท่านี้</Text>
              </Pressable>
              <Pressable
                onPress={() => { setPainOpen(false); finishSession(false); }}
                style={[styles.ghostBtn, { borderColor: colors.line }]}
              >
                <Text style={[styles.ghostBtnText, { color: colors.inkSoft }]}>จบการฝึก</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create(withThaiFonts({
  root: { flex: 1 },
  page: { paddingHorizontal: 18, maxWidth: 720, width: "100%", alignSelf: "center" },
  playerPage: { paddingHorizontal: 16, maxWidth: 720, width: "100%", alignSelf: "center" },
  topBar: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  iconPill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 12, minHeight: 44, borderRadius: 999, borderWidth: 1,
  },
  iconPillText: { fontSize: 15, fontWeight: "700" },
  progressCol: { flex: 1, gap: 5 },
  progressText: { fontSize: 12.5, fontWeight: "700", textAlign: "center" },
  progressTrack: { height: 8, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  muteBtn: {
    width: 44, height: 44, borderRadius: 999, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  voiceBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    padding: 12, borderRadius: 14, borderWidth: 1, marginBottom: 10,
  },
  voiceBannerText: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: "600" },
  headBlock: { alignItems: "center", marginTop: 4, marginBottom: 8 },
  blockKicker: { fontSize: 12.5, fontWeight: "700", marginBottom: 4 },
  phasePill: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999, marginBottom: 6 },
  phasePillText: { fontSize: 14, fontWeight: "800" },
  exTitle: { fontSize: 25, lineHeight: 33, fontWeight: "800", textAlign: "center" },
  metaPills: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 6 },
  metaChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  metaChipText: { fontSize: 13.5, fontWeight: "700" },
  ringSection: { alignItems: "center", marginVertical: 10, gap: 8 },
  guidedPhaseBanner: { paddingHorizontal: 18, paddingVertical: 6, borderRadius: 999 },
  guidedPhaseText: { fontSize: 17, fontWeight: "800" },
  tempoPill: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1,
  },
  tempoPillText: { fontSize: 13.5, fontWeight: "700" },
  cueCard: { borderRadius: 20, borderWidth: 1, padding: 15, marginTop: 6, gap: 6 },
  dualCueWrap: { gap: 8, marginTop: 6 },
  cueCardCompact: { borderRadius: 18, borderWidth: 1, padding: 13, gap: 4 },
  cueHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  cueHeaderBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  replayPill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
  },
  replayText: { fontSize: 12.5, fontWeight: "800" },
  cueTitle: { fontSize: 15, fontWeight: "800" },
  cueBody: { fontSize: 15.5, lineHeight: 23, fontWeight: "500" },
  prepSteps: { gap: 6, marginTop: 4 },
  prepStepRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  prepNum: { width: 22, height: 22, borderRadius: 99, alignItems: "center", justifyContent: "center", marginTop: 1 },
  prepNumText: { fontSize: 12, fontWeight: "800" },
  prepStepText: { flex: 1, fontSize: 14.5, lineHeight: 21 },
  nextBig: { fontSize: 20, fontWeight: "800" },
  nextMeta: { fontSize: 14, fontWeight: "700" },
  redFlagBar: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    borderRadius: 16, borderWidth: 1, padding: 12, marginTop: 10,
  },
  redFlagText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: "700" },
  controlDock: {
    borderTopWidth: 1,
    paddingTop: 10,
    paddingHorizontal: 14,
  },
  controlDockInner: {
    gap: 8,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  primaryBtn: {
    minHeight: 56, borderRadius: 18, paddingHorizontal: 18,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
  },
  primaryBtnText: { fontSize: 17, fontWeight: "800" },
  ghostBtn: {
    minHeight: 56, borderRadius: 18, borderWidth: 1, marginTop: 8,
    alignItems: "center", justifyContent: "center",
  },
  ghostBtnText: { fontSize: 16, fontWeight: "700" },
  transportRow: { flexDirection: "row", gap: 8 },
  transportBtn: {
    flex: 1, minHeight: 56, borderRadius: 16, borderWidth: 1,
    alignItems: "center", justifyContent: "center", gap: 2,
  },
  transportMain: { flex: 1.5, flexDirection: "row", gap: 8 },
  transportText: { fontSize: 14.5, fontWeight: "800" },
  utilityRow: { flexDirection: "row", gap: 8 },
  utilityBtn: {
    flex: 1, minHeight: 46, borderRadius: 14, borderWidth: 1,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
  },
  utilityText: { fontSize: 14.5, fontWeight: "700" },
  hero: { borderRadius: 28, padding: 24, overflow: "hidden", marginBottom: 14 },
  heroBlob: { position: "absolute", width: 190, height: 190, borderRadius: 95, right: -60, top: -70 },
  heroBlob2: { position: "absolute", width: 130, height: 130, borderRadius: 65, right: 56, bottom: -50 },
  heroBadgeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  heroKicker: { fontSize: 13, fontWeight: "800" },
  heroTitle: { fontSize: 28, lineHeight: 36, fontWeight: "800", marginTop: 8 },
  heroSub: { fontSize: 15.5, lineHeight: 22, marginTop: 4 },
  summaryStats: { flexDirection: "row", gap: 10, marginTop: 18 },
  summaryStatBox: { flex: 1, borderRadius: 16, paddingVertical: 12, alignItems: "center" },
  summaryStatNum: { fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"] },
  summaryStatLabel: { fontSize: 12.5, marginTop: 2 },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, marginBottom: 12 },
  cardTitle: { fontSize: 18, fontWeight: "800", marginBottom: 12 },
  feelingRow: { flexDirection: "row", gap: 8 },
  feelingCard: {
    flex: 1, borderRadius: 16, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 6,
    alignItems: "center", gap: 4,
  },
  feelingLabel: { fontSize: 15, fontWeight: "800" },
  feelingSub: { fontSize: 12, textAlign: "center" },
  noteInput: {
    borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15.5, minHeight: 82, textAlignVertical: "top",
  },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", padding: 14 },
  sheet: { borderRadius: 28, padding: 22, alignItems: "center" },
  sheetIcon: { width: 56, height: 56, borderRadius: 99, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  sheetTitle: { fontSize: 21, fontWeight: "800", marginBottom: 8 },
  sheetBody: { fontSize: 16, lineHeight: 24, fontWeight: "700", textAlign: "center" },
  sheetHint: { fontSize: 13.5, lineHeight: 20, textAlign: "center", marginTop: 8, marginBottom: 16 },
  sheetActions: { width: "100%", gap: 10 },
}));
