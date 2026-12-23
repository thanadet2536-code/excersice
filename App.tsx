import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import * as Speech from "expo-speech";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from "react-native";
import { CATEGORIES, DISCLAIMER, EXERCISES, WALK, WEEK_PLAN, exerciseById } from "./src/data";
import type { Exercise } from "./src/data";
import {
  buildSession, defaultProfile, equipmentLabels, formatClock, formatDuration,
  guidedPosition, nextWalkTarget, planExerciseIds, programWeek, resolveRange,
  resolveText, streakDays, toSpeech, todayKey,
} from "./src/domain";
import type { BodyLog, Profile, SessionLog, SessionStep } from "./src/domain";

const C = {
  bg: "#F6F1E7", card: "#FFFFFF", ink: "#17352B", muted: "#718078", line: "#E7DFD2",
  deep: "#123B2F", teal: "#0E7C6B", mint: "#DDF2E8", lime: "#CDE86B", coral: "#FF7A59",
  cream: "#FFF8E8", red: "#B42318", redBg: "#FFF0EE", green: "#067647", greenBg: "#EAF8EF",
  blue: "#175CD3", blueBg: "#EDF5FF", amber: "#B54708", amberBg: "#FFF6E5",
};
type Tab = "today" | "library" | "progress" | "settings";
type Screen = { name: "main" } | { name: "detail"; id: string } | { name: "player"; ids: string[]; quick: boolean } | { name: "walk" };
const STORE_KEY = "posturecoach:v1";
const DAY_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

function Btn(props: { title: string; onPress: () => void; kind?: "primary" | "soft" | "ghost" | "danger"; disabled?: boolean }) {
  return (
    <Pressable disabled={props.disabled} onPress={props.onPress}
      style={({ pressed }) => [s.btn, props.kind === "soft" && s.btnSoft, props.kind === "ghost" && s.btnGhost,
        props.kind === "danger" && s.btnDanger, pressed && { opacity: 0.82 }, props.disabled && { opacity: 0.45 }]}>
      <Text style={[s.btnText, (props.kind === "soft" || props.kind === "ghost") && { color: C.deep }]}>{props.title}</Text>
    </Pressable>
  );
}
function Chip({ text, tone }: { text: string; tone?: "mint" | "cream" | "gray" }) {
  return <View style={[s.chip, tone === "cream" && { backgroundColor: C.cream }, tone === "gray" && { backgroundColor: "#EEF1EE" }]}>
    <Text style={s.chipText}>{text}</Text></View>;
}
function summary(ex: Exercise, profile: Profile, week: number): string {
  const sets = resolveRange(ex.sets, profile, week);
  if (ex.mode === "hold") return `${sets} เซต · ${ex.sides === "each" ? "ข้างละ " : ""}${resolveRange(ex.holdSec ?? 30, profile, week)} วิ`;
  return `${sets} เซต · ${ex.sides === "each" ? "ข้างละ " : ""}${resolveRange(ex.reps ?? 10, profile, week)} ครั้ง`;
}

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState<Profile>(() => defaultProfile());
  const [logs, setLogs] = useState<SessionLog[]>([]);
  const [bodyLogs, setBodyLogs] = useState<BodyLog[]>([]);
  const [tab, setTab] = useState<Tab>("today");
  const [screen, setScreen] = useState<Screen>({ name: "main" });
  const [quick, setQuick] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY).then((raw) => {
      if (raw) {
        try {
          const data = JSON.parse(raw);
          if (data.profile) setProfile({ ...defaultProfile(), ...data.profile, settings: { ...defaultProfile().settings, ...data.profile.settings } });
          if (Array.isArray(data.logs)) setLogs(data.logs);
          if (Array.isArray(data.bodyLogs)) setBodyLogs(data.bodyLogs);
        } catch { /* start fresh on corrupt storage */ }
      }
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORE_KEY, JSON.stringify({ profile, logs, bodyLogs })).catch(() => {});
  }, [loaded, profile, logs, bodyLogs]);

  const week = programWeek(profile.programStartDate);
  useEffect(() => {
    if (loaded && profile.disclaimerAcceptedAt) setProfile((p) => nextWalkTarget(p, logs, week));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, week]);

  if (!loaded) return <View style={[s.root, s.center]}><Text style={s.h1}>PostureCoach</Text><Text style={s.muted}>กำลังเปิดโปรแกรม…</Text></View>;
  if (!profile.disclaimerAcceptedAt) {
    return <Onboarding onDone={(p) => { setProfile(p); setQuick(p.settings.quickDefault); }} />;
  }
  if (screen.name === "detail") {
    return <Detail id={screen.id} profile={profile} week={week} painCount={logs.filter((l) => l.painExIds.includes(screen.id)).length}
      onBack={() => setScreen({ name: "main" })} onTry={() => setScreen({ name: "player", ids: [screen.id], quick: false })} />;
  }
  if (screen.name === "player") {
    return <Player ids={screen.ids} quick={screen.quick} profile={profile} week={week}
      onExit={() => setScreen({ name: "main" })}
      onSave={(log) => { setLogs((x) => [log, ...x]); setScreen({ name: "main" }); setTab("progress"); }} />;
  }
  if (screen.name === "walk") {
    return <WalkPlayer profile={profile} onExit={() => setScreen({ name: "main" })}
      onSave={(log) => { setLogs((x) => [log, ...x]); setScreen({ name: "main" }); setTab("progress"); }} />;
  }

  const today = new Date();
  const plan = WEEK_PLAN[today.getDay()];
  const ids = planExerciseIds(today, profile);
  const est = buildSession({ exerciseIds: ids, profile, week, quick }).estSec;
  const doneToday = logs.some((l) => l.date === todayKey() && l.completed);

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <View style={s.logo}><Text style={s.logoText}>P</Text></View>
          <View style={{ flex: 1 }}><Text style={s.h1}>PostureCoach</Text><Text style={s.muted}>ยืนตรง เดินดี แข็งแรงทุกวัน</Text></View>
          <View style={s.streak}><Text style={s.streakNum}>{streakDays(logs)}</Text><Text style={s.streakLabel}>วันต่อเนื่อง</Text></View>
        </View>

        {tab === "today" && (
          <>
            <View style={s.hero}>
              <View style={s.heroCircle} /><View style={[s.heroCircle, s.heroCircle2]} />
              <Text style={s.heroKicker}>วันนี้ · {DAY_TH[today.getDay()]} · สัปดาห์ที่ {week}</Text>
              <Text style={s.heroTitle}>{plan.title}</Text>
              <Text style={s.heroSub}>{ids.length} ท่า · {formatDuration(est)}{doneToday ? " · ทำครบวันนี้แล้ว ✓" : ""}</Text>
              <View style={[s.row, { marginTop: 18 }]}>
                <View style={{ flex: 1 }}><Btn title="▶ เริ่มฝึก" onPress={() => setScreen({ name: "player", ids, quick })} /></View>
                {plan.walk && <View style={{ flex: 1 }}><Btn title={`เดิน ${profile.walkTargetMin} นาที`} kind="soft" onPress={() => setScreen({ name: "walk" })} /></View>}
              </View>
            </View>
            <View style={s.card}>
              <View style={s.switchRow}>
                <View style={{ flex: 1 }}><Text style={s.cardTitle}>Quick mode</Text><Text style={s.muted}>ทุกท่าเหลือ 1 เซต ใช้เวลาราว 10 นาที</Text></View>
                <Switch value={quick} onValueChange={setQuick} trackColor={{ true: C.teal }} />
              </View>
              <View style={s.week}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <View key={d} style={[s.day, d === today.getDay() && s.dayToday]}>
                    <Text style={[s.dayText, d === today.getDay() && { color: C.teal, fontWeight: "800" }]}>{DAY_TH[d]}</Text>
                    <Text style={s.dayDot}>{WEEK_PLAN[d].walk ? "เดิน" : d === 0 ? "พัก" : "เวท"}</Text>
                  </View>
                ))}
              </View>
            </View>
            <Text style={s.section}>ท่าของวันนี้</Text>
            {ids.map((id, i) => <ExerciseRow key={`${id}-${i}`} ex={exerciseById(id)} index={i} profile={profile} week={week}
              onPress={() => setScreen({ name: "detail", id })} />)}
            {!plan.walk && <View style={s.card}><Text style={s.cardTitle}>เดิน Zone 2</Text>
              <Text style={s.muted}>เป้าหมายปัจจุบัน {profile.walkTargetMin} นาที</Text>
              <View style={{ height: 10 }} /><Btn title="เริ่มเดิน" kind="soft" onPress={() => setScreen({ name: "walk" })} /></View>}
          </>
        )}

        {tab === "library" && (
          <>
            <Text style={s.h1}>คลังท่า</Text><Text style={s.muted}>12 ท่าหลัก · 13 รายการ แยกตามหมวด</Text>
            {(Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]).map((cat) => (
              <View key={cat}><Text style={s.section}>{CATEGORIES[cat]}</Text>
                {EXERCISES.filter((e) => e.category === cat).map((ex, i) => (
                  <ExerciseRow key={ex.id} ex={ex} index={i} profile={profile} week={week} onPress={() => setScreen({ name: "detail", id: ex.id })} />
                ))}</View>
            ))}
          </>
        )}

        {tab === "progress" && <Progress logs={logs} bodyLogs={bodyLogs} setBodyLogs={setBodyLogs} />}
        {tab === "settings" && <Settings profile={profile} setProfile={setProfile}
          onReset={() => Alert.alert("รีเซ็ตโปรแกรม?", "ประวัติและค่าที่บันทึกจะถูกลบทั้งหมด", [
            { text: "ยกเลิก", style: "cancel" },
            { text: "รีเซ็ต", style: "destructive", onPress: () => { setLogs([]); setBodyLogs([]); setProfile(defaultProfile()); } },
          ])} />}
      </ScrollView>
      <View style={s.bottom}>
        {([["today", "⌂", "วันนี้"], ["library", "▦", "คลังท่า"], ["progress", "↗", "ความคืบหน้า"], ["settings", "⚙", "ตั้งค่า"]] as [Tab, string, string][]).map(([t, icon, label]) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[s.navBtn, tab === t && s.navActive]}>
            <Text style={[s.navIcon, tab === t && { color: C.teal }]}>{icon}</Text>
            <Text style={[s.navLabel, tab === t && { color: C.teal }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function ExerciseRow({ ex, index, profile, week, onPress }: { ex: Exercise; index: number; profile: Profile; week: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.exRow, pressed && { opacity: 0.85 }]}>
      <View style={s.exNum}><Text style={s.exNumText}>{index + 1}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={s.exName}>{ex.nameTh}</Text><Text style={s.muted}>{ex.nameEn}</Text>
        <View style={s.chips}><Chip text={summary(ex, profile, week)} />{equipmentLabels(ex, profile).map((x) => <Chip key={x} text={x} tone="gray" />)}</View>
      </View><Text style={s.chevron}>›</Text>
    </Pressable>
  );
}

function Onboarding({ onDone }: { onDone: (p: Profile) => void }) {
  const [accepted, setAccepted] = useState(false);
  const [dumbbell, setDumbbell] = useState(false);
  const [band, setBand] = useState(false);
  const [level, setLevel] = useState<"beginner" | "regular">("beginner");
  return (
    <View style={s.root}><StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.page}>
        <View style={[s.hero, { marginTop: 24 }]}>
          <View style={s.heroCircle} />
          <Text style={s.heroKicker}>POSTURECOACH</Text>
          <Text style={s.heroTitle}>จัดท่าทางให้ตรง{"\n"}ทีละวัน</Text>
          <Text style={s.heroSub}>ฝึก 12 ท่าหลักและเดินเร็ว Zone 2 ระหว่างฝึกแทบไม่ต้องจับมือถือ</Text>
        </View>
        <View style={s.card}>
          <Text style={s.cardTitle}>ก่อนเริ่ม</Text><Text style={s.body}>{DISCLAIMER}</Text>
          <View style={s.switchRow}><Text style={[s.body, { flex: 1 }]}>ฉันเข้าใจและยอมรับเงื่อนไข</Text>
            <Switch value={accepted} onValueChange={setAccepted} trackColor={{ true: C.teal }} /></View>
        </View>
        <View style={s.card}>
          <Text style={s.cardTitle}>อุปกรณ์ที่มี</Text>
          <View style={s.switchRow}><Text style={[s.body, { flex: 1 }]}>ดัมเบล</Text><Switch value={dumbbell} onValueChange={setDumbbell} trackColor={{ true: C.teal }} /></View>
          <View style={s.switchRow}><Text style={[s.body, { flex: 1 }]}>ยางยืด</Text><Switch value={band} onValueChange={setBand} trackColor={{ true: C.teal }} /></View>
          <Text style={[s.muted, { marginTop: 8 }]}>ไม่มีดัมเบลไม่เป็นไร แอปจะใช้ขวดน้ำ 1.5 ลิตรแทน</Text>
        </View>
        <View style={s.card}>
          <Text style={s.cardTitle}>ระดับการเดิน</Text>
          <View style={s.row}>
            <View style={{ flex: 1 }}><Btn title="มือใหม่ · 25 นาที" kind={level === "beginner" ? "primary" : "soft"} onPress={() => setLevel("beginner")} /></View>
            <View style={{ flex: 1 }}><Btn title="เดินประจำ · 35 นาที" kind={level === "regular" ? "primary" : "soft"} onPress={() => setLevel("regular")} /></View>
          </View>
        </View>
        <Btn title="เริ่มโปรแกรม" disabled={!accepted} onPress={() => {
          const p = defaultProfile();
          p.equipment = { dumbbell, band }; p.level = level;
          p.walkTargetMin = level === "regular" ? WALK.startMin.regular : WALK.startMin.beginner;
          p.disclaimerAcceptedAt = new Date().toISOString();
          onDone(p);
        }} />
      </ScrollView>
    </View>
  );
}

function Detail({ id, profile, week, painCount, onBack, onTry }: {
  id: string; profile: Profile; week: number; painCount: number; onBack: () => void; onTry: () => void;
}) {
  const ex = exerciseById(id);
  const speak = () => { if (profile.settings.tts) Speech.speak(toSpeech(resolveText(ex.audio_cue, profile)), { language: "th-TH", rate: profile.settings.ttsRate }); };
  return (
    <View style={s.root}><StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.page}>
        <Pressable onPress={onBack}><Text style={s.back}>‹ กลับ</Text></Pressable>
        <Text style={s.h1}>{ex.nameTh}</Text><Text style={s.muted}>{ex.nameEn} · {CATEGORIES[ex.category]}</Text>
        <View style={[s.chips, { marginVertical: 12 }]}><Chip text={summary(ex, profile, week)} />
          {equipmentLabels(ex, profile).map((x) => <Chip key={x} text={`ต้องใช้: ${x}`} tone="cream" />)}</View>
        {painCount >= 2 && <View style={[s.block, { backgroundColor: C.redBg }]}><Text style={[s.body, { color: C.red }]}>⚠ คุณเคยเจ็บจากท่านี้ {painCount} ครั้ง ควรปรึกษาผู้เชี่ยวชาญก่อนฝึกต่อ</Text></View>}
        <View style={[s.block, { backgroundColor: C.amberBg }]}><Text style={s.blockTitle}>ท่าเริ่มต้น</Text><Text style={s.body}>{resolveText(ex.setup_cue, profile)}</Text></View>
        <View style={s.block}><Text style={s.blockTitle}>วิธีทำ</Text>
          {ex.steps.map((step, i) => <Text key={i} style={s.body}>{i + 1}. {resolveText(step, profile)}</Text>)}</View>
        <View style={[s.block, { backgroundColor: C.blueBg }]}><Text style={s.blockTitle}>🔊 คิวเสียง</Text><Text style={s.body}>{resolveText(ex.audio_cue, profile)}</Text></View>
        <View style={[s.block, { backgroundColor: C.greenBg }]}><Text style={s.blockTitle}>ควรรู้สึกที่</Text><Text style={s.body}>{ex.target_feel}</Text></View>
        <View style={[s.block, { backgroundColor: C.redBg }]}><Text style={[s.blockTitle, { color: C.red }]}>ข้อควรระวัง</Text><Text style={[s.body, { color: C.red }]}>{ex.red_flag}</Text></View>
        <View style={s.row}><View style={{ flex: 1 }}><Btn title="ฟังคิวเสียง" kind="soft" onPress={speak} /></View>
          <View style={{ flex: 1 }}><Btn title="ลองท่านี้" onPress={onTry} /></View></View>
      </ScrollView>
    </View>
  );
}

function Progress({ logs, bodyLogs, setBodyLogs }: {
  logs: SessionLog[]; bodyLogs: BodyLog[]; setBodyLogs: React.Dispatch<React.SetStateAction<BodyLog[]>>;
}) {
  const [waist, setWaist] = useState(""); const [weight, setWeight] = useState("");
  const walks = logs.filter((l) => l.kind === "walk");
  const maxWalk = Math.max(1, ...walks.slice(0, 8).map((l) => l.walkMinutes ?? 0));
  return (
    <>
      <Text style={s.h1}>ความคืบหน้า</Text><Text style={s.muted}>ดูต่อเนื่อง ไม่ต้องสมบูรณ์แบบทุกวัน</Text>
      <View style={[s.row, { marginTop: 14 }]}>
        <View style={s.stat}><Text style={s.statNum}>{streakDays(logs)}</Text><Text style={s.muted}>วันต่อเนื่อง</Text></View>
        <View style={s.stat}><Text style={s.statNum}>{logs.filter((l) => l.kind === "workout").length}</Text><Text style={s.muted}>ครั้งที่ฝึก</Text></View>
        <View style={s.stat}><Text style={s.statNum}>{walks.reduce((a, l) => a + (l.walkMinutes ?? 0), 0)}</Text><Text style={s.muted}>นาทีเดินรวม</Text></View>
      </View>
      <View style={s.card}><Text style={s.cardTitle}>บันทึกรอบเอว / น้ำหนัก</Text>
        <View style={s.row}>
          <TextInput style={s.input} placeholder="รอบเอว (ซม.)" keyboardType="decimal-pad" value={waist} onChangeText={setWaist} />
          <TextInput style={s.input} placeholder="น้ำหนัก (กก.)" keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
        </View><View style={{ height: 10 }} />
        <Btn title="บันทึกวันนี้" kind="soft" onPress={() => {
          const w = parseFloat(waist), kg = parseFloat(weight);
          if (!w && !kg) return;
          setBodyLogs((x) => [{ date: todayKey(), waistCm: w || undefined, weightKg: kg || undefined }, ...x.filter((b) => b.date !== todayKey())]);
          setWaist(""); setWeight("");
        }} />
        {bodyLogs.slice(0, 5).map((b) => <Text key={b.date} style={[s.body, { marginTop: 8 }]}>{b.date} · {b.waistCm ? `เอว ${b.waistCm} ซม. ` : ""}{b.weightKg ? `หนัก ${b.weightKg} กก.` : ""}</Text>)}
      </View>
      <View style={s.card}><Text style={s.cardTitle}>เวลาเดินล่าสุด</Text>
        {walks.length === 0 ? <Text style={s.muted}>ยังไม่มีบันทึกการเดิน</Text> : walks.slice(0, 8).map((l) => (
          <View key={l.id} style={s.barRow}><Text style={s.barLabel}>{l.date.slice(5)}</Text>
            <View style={s.barTrack}><View style={[s.barFill, { width: `${((l.walkMinutes ?? 0) / maxWalk) * 100}%` }]} /></View>
            <Text style={s.barValue}>{l.walkMinutes} น.</Text></View>
        ))}</View>
      <View style={s.card}><Text style={s.cardTitle}>ประวัติ</Text>
        {logs.length === 0 ? <Text style={s.muted}>เริ่มฝึกครั้งแรก แล้วประวัติจะมาอยู่ตรงนี้</Text> : logs.slice(0, 20).map((l) => (
          <View key={l.id} style={s.logRow}>
            <Text style={s.body}>{l.kind === "walk" ? "🚶 เดิน Zone 2" : "🏋 ฝึกท่าทาง"} · {l.date}</Text>
            <Text style={s.muted}>{Math.round(l.durationSec / 60)} นาที{l.completed ? " · ครบ ✓" : ""}{l.painExIds.length ? ` · เจ็บ ${l.painExIds.length} ท่า` : ""}</Text>
          </View>
        ))}</View>
    </>
  );
}

function Settings({ profile, setProfile, onReset }: {
  profile: Profile; setProfile: React.Dispatch<React.SetStateAction<Profile>>; onReset: () => void;
}) {
  const set = (patch: Partial<Profile>) => setProfile((p) => ({ ...p, ...patch }));
  const setSetting = (patch: Partial<Profile["settings"]>) => setProfile((p) => ({ ...p, settings: { ...p.settings, ...patch } }));
  const Row = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
    <View style={s.switchRow}><Text style={[s.body, { flex: 1 }]}>{label}</Text><Switch value={value} onValueChange={onChange} trackColor={{ true: C.teal }} /></View>
  );
  return (
    <>
      <Text style={s.h1}>ตั้งค่า</Text><Text style={s.muted}>ปรับให้เข้ากับอุปกรณ์และร่างกายของคุณ</Text>
      <View style={s.card}><Text style={s.cardTitle}>อุปกรณ์</Text>
        <Row label="มีดัมเบล" value={profile.equipment.dumbbell} onChange={(v) => set({ equipment: { ...profile.equipment, dumbbell: v } })} />
        <Row label="มียางยืด" value={profile.equipment.band} onChange={(v) => set({ equipment: { ...profile.equipment, band: v } })} />
        <Text style={[s.muted, { marginTop: 8 }]}>ท่าดึงหลังบน: {profile.pullChoice === "auto" ? "เลือกอัตโนมัติตามอุปกรณ์" : profile.pullChoice}</Text>
        <View style={[s.row, { marginTop: 10 }]}>
          {(["auto", "band", "row", "both"] as const).map((choice) => (
            <View key={choice} style={{ flex: 1 }}><Btn title={{ auto: "อัตโนมัติ", band: "ยาง", row: "ดัมเบล", both: "ทั้งคู่" }[choice]}
              kind={profile.pullChoice === choice ? "primary" : "soft"} onPress={() => set({ pullChoice: choice })} /></View>
          ))}</View>
      </View>
      <View style={s.card}><Text style={s.cardTitle}>เสียงและการสั่น</Text>
        <Row label="เสียงพูดภาษาไทย" value={profile.settings.tts} onChange={(v) => setSetting({ tts: v })} />
        <Row label="เสียงบี๊บ" value={profile.settings.sfx} onChange={(v) => setSetting({ sfx: v })} />
        <Row label="สั่นเตือน" value={profile.settings.haptics} onChange={(v) => setSetting({ haptics: v })} />
        <Row label="Quick mode เป็นค่าเริ่มต้น" value={profile.settings.quickDefault} onChange={(v) => setSetting({ quickDefault: v })} />
        <Text style={[s.body, { marginTop: 12 }]}>เวลาเตรียมท่า: {profile.settings.prepSec} วินาที</Text>
        <View style={[s.row, { marginTop: 8 }]}>
          {[5, 10, 15, 20].map((sec) => <View key={sec} style={{ flex: 1 }}>
            <Btn title={`${sec} วิ`} kind={profile.settings.prepSec === sec ? "primary" : "soft"} onPress={() => setSetting({ prepSec: sec })} /></View>)}
        </View>
      </View>
      <View style={s.card}><Text style={s.cardTitle}>โปรแกรม</Text>
        <Text style={s.body}>เริ่มโปรแกรม {profile.programStartDate} · สัปดาห์ที่ {programWeek(profile.programStartDate)}</Text>
        <Text style={s.body}>เป้าหมายเดิน {profile.walkTargetMin} นาที</Text>
        <View style={{ height: 12 }} /><Btn title="รีเซ็ตโปรแกรม" kind="danger" onPress={onReset} />
      </View>
    </>
  );
}

function useCues(profile: Profile) {
  const speak = (text: string, priority = false) => {
    if (!profile.settings.tts) return;
    if (priority) Speech.stop();
    Speech.speak(toSpeech(resolveText(text, profile)), { language: "th-TH", rate: profile.settings.ttsRate });
  };
  const buzz = (kind: "light" | "success" | "warning" = "light") => {
    if (!profile.settings.haptics) return;
    if (kind === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else if (kind === "warning") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };
  return { speak, buzz };
}

function Player({ ids, quick, profile, week, onExit, onSave }: {
  ids: string[]; quick: boolean; profile: Profile; week: number;
  onExit: () => void; onSave: (log: SessionLog) => void;
}) {
  useKeepAwake();
  const { steps, estSec } = useMemo(() => buildSession({ exerciseIds: ids, profile, week, quick }), [ids, profile, week, quick]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [feeling, setFeeling] = useState<SessionLog["feeling"]>("ok");
  const [guidedOverride, setGuidedOverride] = useState<boolean | null>(null);
  const [painOpen, setPainOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const startedAt = useRef(Date.now());
  const stepStart = useRef(Date.now());
  const pausedAt = useRef<number | null>(null);
  const pausedMs = useRef(0);
  const extraMs = useRef(0);
  const cueKey = useRef("");
  const done = useRef<Set<string>>(new Set());
  const skipped = useRef<Set<string>>(new Set());
  const pain = useRef<Set<string>>(new Set());
  const { speak, buzz } = useCues(profile);
  const step: SessionStep | undefined = steps[index];
  const ex = step ? exerciseById(step.exId) : undefined;
  const guided = step?.type === "reps" ? (guidedOverride ?? step.guided) : false;
  const durationSec = !step ? 0
    : step.type === "reps"
      ? (guided ? step.reps * (ex?.tempo?.reduce((a, p) => a + p.sec, 0) ?? 3) : Infinity)
      : step.sec + extraMs.current / 1000;
  const elapsedSec = Math.max(0, ((pausedAt.current ?? now) - stepStart.current - pausedMs.current) / 1000);
  const remainingSec = durationSec === Infinity ? elapsedSec : Math.max(0, durationSec - elapsedSec);

  const goTo = (next: number) => {
    if (next >= steps.length) { setFinished(true); speak("เยี่ยมมาก จบการฝึกวันนี้", true); buzz("success"); return; }
    setIndex(Math.max(0, next));
    stepStart.current = Date.now(); pausedMs.current = 0; extraMs.current = 0;
    pausedAt.current = null; setPaused(false); setGuidedOverride(null); cueKey.current = "";
  };
  const completeStep = () => {
    if (step && (step.type === "hold" || step.type === "reps")) done.current.add(step.exId);
    goTo(index + 1);
  };
  const skipExercise = () => {
    if (!step) return;
    skipped.current.add(step.exId);
    const next = steps.findIndex((s, i) => i > index && s.type === "prep");
    goTo(next === -1 ? steps.length : next);
  };
  const togglePause = () => {
    if (paused) {
      if (pausedAt.current) pausedMs.current += Date.now() - pausedAt.current;
      pausedAt.current = null; setPaused(false);
    } else { pausedAt.current = Date.now(); setPaused(true); Speech.stop(); }
  };

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!step || !ex || finished) return;
    if (step.type === "prep") speak(`ท่าต่อไป ${ex.nameTh} ${ex.setup_cue}`, true);
    else if (step.type === "hold" || step.type === "reps") {
      const side = step.side !== undefined && ex.sideLabels ? ex.sideLabels[step.side] : "";
      speak(`เซต ${step.set} จาก ${step.totalSets} ${side} ${ex.audio_cue}`, true); buzz();
    } else if (step.type === "switch") { speak("สลับข้าง", true); buzz(); }
    else if (step.type === "rest") speak(`พัก ${step.sec} วินาที`, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);
  useEffect(() => {
    if (!step || !ex || paused || finished) return;
    const key = `${index}:${Math.ceil(remainingSec)}`;
    if (durationSec !== Infinity && remainingSec <= 3.05 && remainingSec > 0 && cueKey.current !== key) {
      cueKey.current = key; buzz("light");
    }
    if (step.type === "prep" && ex.prep_end_cue && remainingSec <= 5.05 && remainingSec > 4.5 && cueKey.current !== `${index}:prep-end`) {
      cueKey.current = `${index}:prep-end`; speak(ex.prep_end_cue, true);
    }
    if (step.type === "hold" && step.sec >= 20 && Math.abs(elapsedSec - step.sec / 2) < 0.3 && cueKey.current !== `${index}:half`) {
      cueKey.current = `${index}:half`; speak(`ครึ่งทางแล้ว ${ex.target_feel}`);
    }
    if (durationSec !== Infinity && elapsedSec >= durationSec) completeStep();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  if (finished || !step || !ex) {
    const total = new Set(ids).size;
    const completed = done.current.size >= Math.ceil(total * 0.8);
    return (
      <View style={s.root}><ScrollView contentContainerStyle={s.page}>
        <View style={[s.hero, { marginTop: 24 }]}><Text style={s.heroKicker}>จบการฝึก</Text>
          <Text style={s.heroTitle}>เยี่ยมมาก 🎉</Text>
          <Text style={s.heroSub}>ทำ {done.current.size}/{total} ท่า · ข้าม {skipped.current.size} ท่า{completed ? " · ครบเป้าวันนี้ ✓" : ""}</Text></View>
        <View style={s.card}><Text style={s.cardTitle}>วันนี้รู้สึกอย่างไร</Text>
          <View style={s.row}>
            {([["easy", "ง่าย"], ["ok", "พอดี"], ["too_hard", "เหนื่อยเกิน"]] as const).map(([v, label]) => (
              <View key={v} style={{ flex: 1 }}><Btn title={label} kind={feeling === v ? "primary" : "soft"} onPress={() => setFeeling(v)} /></View>
            ))}</View></View>
        <Btn title="บันทึกผล" onPress={() => onSave({
          id: `${Date.now()}`, date: todayKey(), kind: "workout",
          startedAt: new Date(startedAt.current).toISOString(), endedAt: new Date().toISOString(),
          durationSec: Math.round((Date.now() - startedAt.current) / 1000), completed,
          doneExIds: [...done.current], skippedExIds: [...skipped.current], painExIds: [...pain.current], feeling,
        })} />
        <View style={{ height: 10 }} /><Btn title="ออกโดยไม่บันทึก" kind="ghost" onPress={onExit} />
      </ScrollView></View>
    );
  }

  const guidedPos = step.type === "reps" && guided ? guidedPosition(elapsedSec * 1000, ex.tempo ?? [], step.reps) : null;
  const phaseLabel = step.type === "prep" ? "เตรียมตัว" : step.type === "rest" ? "พัก" : step.type === "switch" ? "สลับข้าง"
    : step.type === "hold" ? "ค้างไว้" : guided ? `${guidedPos?.phase ?? ""} · ครั้งที่ ${guidedPos?.rep ?? 1}/${step.reps}` : `ทำ ${step.reps} ครั้ง`;
  const sideLabel = (step.type === "hold" || step.type === "reps") && step.side !== undefined && ex.sideLabels ? ex.sideLabels[step.side] : "";
  const alternateLabel = ex.sides === "alternate" && guidedPos && ex.sideLabels ? ex.sideLabels[(guidedPos.rep - 1) % 2] : "";

  return (
    <View style={s.root}><StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.page}>
        <View style={s.row}><Pressable onPress={() => Alert.alert("จบการฝึก?", "ผลรอบนี้จะไม่ถูกบันทึก", [
          { text: "ฝึกต่อ", style: "cancel" }, { text: "จบ", style: "destructive", onPress: onExit }])}>
          <Text style={s.back}>✕ จบ</Text></Pressable>
          <Text style={[s.muted, { textAlign: "right" }]}>ประมาณ {formatDuration(estSec)}</Text></View>
        <View style={s.progress}><View style={[s.progressFill, { width: `${((index + 1) / steps.length) * 100}%` }]} /></View>
        {step.type === "prep" && step.blockTitle ? <Text style={[s.muted, { marginTop: 14 }]}>{step.blockTitle}</Text> : null}
        <Text style={[s.h1, { marginTop: 10 }]}>{ex.nameTh}</Text>
        <Text style={s.muted}>{(step.type === "hold" || step.type === "reps") ? `เซต ${step.set}/${step.totalSets}` : ""} {sideLabel || alternateLabel}</Text>
        <Text style={s.phase}>{phaseLabel}</Text>
        <Text style={s.timer}>{formatClock(remainingSec)}</Text>
        <View style={[s.block, { backgroundColor: C.blueBg }]}><Text style={s.blockTitle}>🔊 {resolveText(ex.audio_cue, profile)}</Text>
          <Text style={s.body}>{resolveText(ex.setup_cue, profile)}</Text></View>
        <View style={[s.block, { backgroundColor: C.redBg }]}><Text style={[s.body, { color: C.red }]}>⚠ {ex.red_flag}</Text></View>
        <View style={s.controls}>
          <Pressable style={s.control} onPress={() => goTo(elapsedSec > 3 ? index : index - 1)}><Text style={s.controlText}>⏮ ย้อน</Text></Pressable>
          <Pressable style={[s.control, s.controlPrimary]} onPress={togglePause}><Text style={[s.controlText, { color: "#fff" }]}>{paused ? "▶ เล่นต่อ" : "⏸ หยุด"}</Text></Pressable>
          <Pressable style={s.control} onPress={completeStep}><Text style={s.controlText}>ถัดไป ⏭</Text></Pressable>
        </View>
        {step.type === "reps" && !guided && <><Btn title="✓ เสร็จเซต" onPress={completeStep} /><View style={{ height: 10 }} /></>}
        <View style={s.row}>
          {(step.type === "prep" || step.type === "rest") &&
            <View style={{ flex: 1 }}><Btn title="+15 วิ" kind="soft" onPress={() => { extraMs.current += 15000; setNow(Date.now()); }} /></View>}
          {step.type === "reps" &&
            <View style={{ flex: 1 }}><Btn title={guided ? "นับเอง" : "นำจังหวะ"} kind="soft" onPress={() => { setGuidedOverride(!guided); stepStart.current = Date.now(); pausedMs.current = 0; }} /></View>}
          <View style={{ flex: 1 }}><Btn title="ข้ามท่า" kind="soft" onPress={skipExercise} /></View>
          <View style={{ flex: 1 }}><Btn title="เจ็บ" kind="danger" onPress={() => { pain.current.add(ex.id); if (!paused) togglePause(); setPainOpen(true); buzz("warning"); }} /></View>
        </View>
      </ScrollView>
      <Modal visible={painOpen} transparent animationType="slide">
        <View style={s.modal}><View style={s.sheet}>
          <Text style={s.cardTitle}>หยุดก่อนนะครับ</Text>
          <Text style={[s.body, { color: C.red }]}>{ex.red_flag}</Text>
          <View style={{ height: 12 }} />
          <Btn title="ทำต่อ" onPress={() => { setPainOpen(false); togglePause(); }} /><View style={{ height: 8 }} />
          <Btn title="ข้ามท่านี้" kind="soft" onPress={() => { setPainOpen(false); skipExercise(); }} /><View style={{ height: 8 }} />
          <Btn title="จบการฝึก" kind="ghost" onPress={() => { setPainOpen(false); setFinished(true); }} />
        </View></View>
      </Modal>
    </View>
  );
}

function WalkPlayer({ profile, onExit, onSave }: {
  profile: Profile; onExit: () => void; onSave: (log: SessionLog) => void;
}) {
  useKeepAwake();
  const [phase, setPhase] = useState<"lock" | "walk" | "rating">("lock");
  const [checked, setChecked] = useState(0);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [feeling, setFeeling] = useState<SessionLog["feeling"]>("ok");
  const startedAt = useRef(Date.now());
  const walkStart = useRef(0);
  const pausedAt = useRef<number | null>(null);
  const pausedMs = useRef(0);
  const spoken = useRef<Set<string>>(new Set());
  const { speak, buzz } = useCues(profile);
  const targetSec = profile.walkTargetMin * 60;
  const elapsedSec = phase === "walk" ? Math.max(0, ((pausedAt.current ?? now) - walkStart.current - pausedMs.current) / 1000) : 0;
  const cue = WALK.cues[Math.floor(elapsedSec / 300) % WALK.cues.length];

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (phase !== "lock") return;
    if (checked >= WALK.postureLock.length) return;
    speak(WALK.postureLock[checked], checked === 0);
    const t = setTimeout(() => setChecked((x) => x + 1), 6000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, checked]);
  useEffect(() => {
    if (phase !== "walk" || paused) return;
    const marks: [string, number, string][] = [
      ["half", targetSec / 2, "ครึ่งทางแล้ว เก่งมาก"],
      ["last", targetSec - 60, "อีก 1 นาที"],
      ["done", targetSec, "ครบเวลาแล้ว เดินช้าลง 2 ถึง 3 นาทีเพื่อคูลดาวน์"],
    ];
    for (const [key, at, text] of marks) {
      if (elapsedSec >= at && !spoken.current.has(key)) { spoken.current.add(key); speak(text, true); buzz(key === "done" ? "success" : "light"); }
    }
    const cueMark = `cue-${Math.floor(elapsedSec / 300)}`;
    if (elapsedSec > 5 && !spoken.current.has(cueMark)) { spoken.current.add(cueMark); speak(cue); }
    if (elapsedSec >= targetSec) setPhase("rating");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const beginWalk = () => { walkStart.current = Date.now(); startedAt.current = Date.now(); setPhase("walk"); speak(`เริ่มเดิน ${profile.walkTargetMin} นาที ${cue}`, true); };
  const togglePause = () => {
    if (paused) { if (pausedAt.current) pausedMs.current += Date.now() - pausedAt.current; pausedAt.current = null; setPaused(false); }
    else { pausedAt.current = Date.now(); setPaused(true); Speech.stop(); }
  };

  return (
    <View style={s.root}><StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.page}>
        <Pressable onPress={onExit}><Text style={s.back}>✕ ออก</Text></Pressable>
        <Text style={s.h1}>เดินเร็ว Zone 2</Text>
        <Text style={s.muted}>พูดเป็นประโยคสั้นได้ แต่ร้องเพลงไม่ไหว</Text>
        {phase === "lock" && <>
          <Text style={s.section}>ล็อกความสูงก่อนเดิน</Text>
          {WALK.postureLock.map((item, i) => (
            <Pressable key={item} onPress={() => setChecked(Math.max(checked, i + 1))}
              style={[s.check, i < checked && s.checkDone]}>
              <View style={[s.checkBox, i < checked && { backgroundColor: C.green, borderColor: C.green }]}>
                <Text style={{ color: "#fff", fontWeight: "900" }}>{i < checked ? "✓" : ""}</Text></View>
              <Text style={[s.body, { flex: 1 }]}>{item}</Text>
            </Pressable>
          ))}
          <View style={{ height: 12 }} />
          <Btn title={checked >= WALK.postureLock.length ? `เริ่มเดิน ${profile.walkTargetMin} นาที` : "ข้ามไปเริ่มเดิน"} onPress={beginWalk} />
        </>}
        {phase === "walk" && <>
          <Text style={s.phase}>{paused ? "หยุดชั่วคราว" : cue}</Text>
          <Text style={s.timer}>{formatClock(targetSec - elapsedSec)}</Text>
          <Text style={[s.muted, { textAlign: "center" }]}>เดินแล้ว {formatClock(elapsedSec)} จาก {profile.walkTargetMin} นาที</Text>
          <View style={[s.progress, { marginVertical: 18 }]}><View style={[s.progressFill, { width: `${Math.min(100, elapsedSec / targetSec * 100)}%` }]} /></View>
          <View style={s.row}>
            <View style={{ flex: 1 }}><Btn title={paused ? "▶ เดินต่อ" : "⏸ หยุด"} onPress={togglePause} /></View>
            <View style={{ flex: 1 }}><Btn title="จบก่อนเวลา" kind="soft" onPress={() => setPhase("rating")} /></View>
          </View>
        </>}
        {phase === "rating" && <>
          <View style={[s.hero, { marginTop: 18 }]}><Text style={s.heroTitle}>เดินเสร็จแล้ว 🎉</Text>
            <Text style={s.heroSub}>{Math.round(elapsedSec / 60)} นาที · เดินช้าลงเพื่อคูลดาวน์อีก 2–3 นาที</Text></View>
          <View style={s.card}><Text style={s.cardTitle}>รู้สึกอย่างไร</Text>
            <View style={s.row}>{([["easy", "ง่าย"], ["ok", "พอดี"], ["too_hard", "เหนื่อยเกิน"]] as const).map(([v, label]) => (
              <View key={v} style={{ flex: 1 }}><Btn title={label} kind={feeling === v ? "primary" : "soft"} onPress={() => setFeeling(v)} /></View>
            ))}</View></View>
          <Btn title="บันทึกผลเดิน" onPress={() => onSave({
            id: `${Date.now()}`, date: todayKey(), kind: "walk",
            startedAt: new Date(startedAt.current).toISOString(), endedAt: new Date().toISOString(),
            durationSec: Math.round(elapsedSec), completed: elapsedSec >= targetSec * 0.8,
            doneExIds: [], skippedExIds: [], painExIds: [],
            walkMinutes: Math.round(elapsedSec / 60), feeling,
          })} />
        </>}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { padding: 18, paddingTop: 54, paddingBottom: 112, maxWidth: 760, width: "100%", alignSelf: "center" },
  center: { alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  logo: { width: 50, height: 50, borderRadius: 17, backgroundColor: C.deep, alignItems: "center", justifyContent: "center" },
  logoText: { color: C.lime, fontSize: 27, fontWeight: "900" },
  h1: { fontSize: 27, fontWeight: "900", color: C.ink, letterSpacing: -0.4 },
  muted: { color: C.muted, fontSize: 14.5, lineHeight: 21 },
  body: { color: C.ink, fontSize: 16.5, lineHeight: 25 },
  streak: { backgroundColor: C.cream, borderRadius: 17, paddingHorizontal: 13, paddingVertical: 8, alignItems: "center" },
  streakNum: { fontSize: 21, fontWeight: "900", color: C.deep },
  streakLabel: { fontSize: 11, color: C.muted },
  hero: { backgroundColor: C.deep, borderRadius: 28, padding: 24, overflow: "hidden", marginBottom: 14 },
  heroCircle: { position: "absolute", width: 190, height: 190, borderRadius: 95, backgroundColor: "rgba(205,232,107,0.20)", right: -62, top: -78 },
  heroCircle2: { width: 120, height: 120, borderRadius: 60, right: 62, top: 92, backgroundColor: "rgba(255,122,89,0.24)" },
  heroKicker: { color: C.lime, fontWeight: "900", letterSpacing: 1.2, fontSize: 12.5 },
  heroTitle: { color: "#fff", fontSize: 31, lineHeight: 39, fontWeight: "900", marginTop: 7 },
  heroSub: { color: "#D9EDE4", fontSize: 16, marginTop: 7, lineHeight: 24 },
  card: { backgroundColor: C.card, borderRadius: 24, padding: 19, marginVertical: 7, borderWidth: 1, borderColor: C.line },
  cardTitle: { fontSize: 19, fontWeight: "900", color: C.ink, marginBottom: 9 },
  section: { fontSize: 20, fontWeight: "900", color: C.ink, marginTop: 20, marginBottom: 9 },
  btn: { backgroundColor: C.coral, borderRadius: 17, minHeight: 56, alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 12 },
  btnSoft: { backgroundColor: C.mint },
  btnGhost: { backgroundColor: "transparent", borderWidth: 1, borderColor: C.line },
  btnDanger: { backgroundColor: C.red },
  btnText: { color: "#fff", fontWeight: "900", fontSize: 16, textAlign: "center" },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  week: { flexDirection: "row", gap: 6, marginTop: 15 },
  day: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingVertical: 9, alignItems: "center" },
  dayToday: { backgroundColor: C.mint, borderColor: C.teal },
  dayText: { fontWeight: "700", color: C.ink },
  dayDot: { fontSize: 11, color: C.muted, marginTop: 2 },
  exRow: { flexDirection: "row", gap: 13, backgroundColor: C.card, borderRadius: 21, padding: 16, marginVertical: 5, borderWidth: 1, borderColor: C.line, alignItems: "flex-start" },
  exNum: { width: 44, height: 44, borderRadius: 15, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" },
  exNumText: { color: C.deep, fontWeight: "900", fontSize: 17 },
  exName: { fontSize: 17.5, fontWeight: "800", color: C.ink, lineHeight: 24 },
  chevron: { fontSize: 28, color: C.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  chip: { backgroundColor: C.mint, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { color: C.deep, fontSize: 12.5, fontWeight: "800" },
  bottom: { position: "absolute", left: 14, right: 14, bottom: 14, maxWidth: 720, alignSelf: "center", width: "92%", flexDirection: "row", backgroundColor: C.deep, borderRadius: 24, padding: 7 },
  navBtn: { flex: 1, alignItems: "center", borderRadius: 18, paddingVertical: 8 },
  navActive: { backgroundColor: "#fff" },
  navIcon: { color: "#BFD8CC", fontSize: 20, lineHeight: 23 },
  navLabel: { color: "#BFD8CC", fontSize: 12, fontWeight: "800" },
  back: { color: C.teal, fontWeight: "900", fontSize: 17, paddingVertical: 9 },
  block: { borderRadius: 19, padding: 16, marginVertical: 6, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  blockTitle: { fontSize: 17, fontWeight: "900", color: C.ink, marginBottom: 5, lineHeight: 24 },
  input: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 15, padding: 13, backgroundColor: "#fff", color: C.ink, fontSize: 16 },
  stat: { flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 15, alignItems: "center" },
  statNum: { fontSize: 27, fontWeight: "900", color: C.deep },
  barRow: { flexDirection: "row", alignItems: "center", gap: 9, marginVertical: 6 },
  barLabel: { width: 48, color: C.muted, fontSize: 13 },
  barTrack: { flex: 1, height: 12, backgroundColor: "#EDF1EE", borderRadius: 999, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: C.teal, borderRadius: 999 },
  barValue: { width: 48, textAlign: "right", fontWeight: "800", color: C.ink },
  logRow: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  progress: { height: 10, backgroundColor: "#E4EAE5", borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: C.teal, borderRadius: 999 },
  phase: { textAlign: "center", color: C.teal, fontWeight: "900", fontSize: 20, marginTop: 22 },
  timer: { textAlign: "center", fontSize: 96, lineHeight: 108, fontWeight: "900", color: C.ink, letterSpacing: -3, fontVariant: ["tabular-nums"] },
  controls: { flexDirection: "row", gap: 9, marginVertical: 14 },
  control: { flex: 1, minHeight: 58, borderRadius: 17, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  controlPrimary: { backgroundColor: C.deep, borderColor: C.deep },
  controlText: { fontWeight: "900", color: C.ink, fontSize: 16 },
  modal: { flex: 1, backgroundColor: "rgba(0,0,0,0.52)", justifyContent: "flex-end", padding: 14 },
  sheet: { backgroundColor: "#fff", borderRadius: 26, padding: 21 },
  check: { flexDirection: "row", gap: 12, alignItems: "flex-start", backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 15, marginVertical: 5 },
  checkDone: { backgroundColor: C.greenBg, borderColor: "transparent" },
  checkBox: { width: 29, height: 29, borderRadius: 10, borderWidth: 2, borderColor: C.teal, alignItems: "center", justifyContent: "center" },
});
