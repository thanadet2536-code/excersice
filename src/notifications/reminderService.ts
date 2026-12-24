import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { WALK, WEEK_PLAN } from "../data";
import {
  buildSession, buildWalkNotificationPlan, formatDuration, parseTimeHHMM, planExerciseIds, programWeek,
} from "../domain";
import type { Profile } from "../domain";

const CHANNEL_ID = "posturecoach-reminders";
let handlerConfigured = false;

function ensureHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Ignore on platforms where notifications are unsupported
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "แจ้งเตือนการฝึกและเดิน Zone 2",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: "#0E7C6B",
      sound: "default",
    });
  } catch {
    // Ignore on unsupported environments
  }
}

export async function requestReminderPermissions(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  ensureHandler();
  await ensureAndroidChannel();
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return Boolean(requested.granted);
  } catch {
    return false;
  }
}

async function cancelByPrefixes(prefixes: string[]): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((item) => prefixes.some((p) => item.identifier.startsWith(p)))
        .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {})),
    );
  } catch {
    // Ignore on unsupported environments
  }
}

export async function cancelWalkNotifications(): Promise<void> {
  await cancelByPrefixes(["walk-"]);
}

export async function scheduleWalkNotifications(
  targetSec: number,
  elapsedSec: number,
  cues: readonly string[] = WALK.cues,
): Promise<boolean> {
  if (Platform.OS === "web") return false;
  await cancelWalkNotifications();
  const granted = await requestReminderPermissions();
  if (!granted) return false;

  const plan = buildWalkNotificationPlan(targetSec, elapsedSec, cues);
  try {
    for (const item of plan) {
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: {
          title: item.title,
          body: item.body,
          sound: "default",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: item.secondsFromNow,
          repeats: false,
          channelId: Platform.OS === "android" ? CHANNEL_ID : undefined,
        },
      });
    }
    return plan.length > 0;
  } catch {
    return false;
  }
}

export async function syncDailyAndPostureReminders(
  profile: Profile,
): Promise<{ granted: boolean; scheduledCount: number }> {
  if (Platform.OS === "web") return { granted: false, scheduledCount: 0 };
  await cancelByPrefixes(["daily-", "posture-"]);

  const wantDaily = Boolean(profile.settings.trainingReminderEnabled);
  const wantPosture = Boolean(profile.settings.postureReminderEnabled);
  if (!wantDaily && !wantPosture) {
    return { granted: true, scheduledCount: 0 };
  }

  const granted = await requestReminderPermissions();
  if (!granted) {
    return { granted: false, scheduledCount: 0 };
  }

  let scheduledCount = 0;
  const week = programWeek(profile.programStartDate);

  try {
    if (wantDaily) {
      const parsed = parseTimeHHMM(profile.settings.trainingReminderTime ?? "18:00") ?? { hour: 18, minute: 0 };
      // Mon (JS day 1 -> Expo weekday 2) through Sat (JS day 6 -> Expo weekday 7)
      const baseMonday = new Date("2026-12-21T00:00:00"); // known Monday
      for (let offset = 0; offset < 6; offset++) {
        const sampleDate = new Date(baseMonday);
        sampleDate.setDate(baseMonday.getDate() + offset);
        const jsDay = sampleDate.getDay(); // 1..6
        const expoWeekday = jsDay + 1; // 2..7 (Sunday = 1)
        const plan = WEEK_PLAN[jsDay];
        const ids = planExerciseIds(sampleDate, profile);
        const est = buildSession({ exerciseIds: ids, profile, week, quick: profile.settings.quickDefault }).estSec;
        const walkSuffix = plan.walk ? ` + เดิน ${profile.walkTargetMin} นาที` : "";

        await Notifications.scheduleNotificationAsync({
          identifier: `daily-day-${jsDay}`,
          content: {
            title: `ถึงเวลาฝึก PostureCoach แล้ว`,
            body: `วันนี้: ${plan.title} (${formatDuration(est)}${walkSuffix})`,
            sound: "default",
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: expoWeekday,
            hour: parsed.hour,
            minute: parsed.minute,
            channelId: Platform.OS === "android" ? CHANNEL_ID : undefined,
          },
        });
        scheduledCount++;
      }
    }

    if (wantPosture) {
      const times = profile.settings.postureReminderTimes?.length
        ? profile.settings.postureReminderTimes
        : ["10:00", "13:00", "16:00"];
      for (let i = 0; i < times.length; i++) {
        const parsed = parseTimeHHMM(times[i]);
        if (!parsed) continue;
        await Notifications.scheduleNotificationAsync({
          identifier: `posture-${i}`,
          content: {
            title: "เช็กท่าล็อกความสูง 10 วินาที",
            body: "ยืดกระหม่อม · เก็บคาง · กดไหล่ · แขม่วพุงเบา ๆ 20%",
            sound: "default",
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: parsed.hour,
            minute: parsed.minute,
            channelId: Platform.OS === "android" ? CHANNEL_ID : undefined,
          },
        });
        scheduledCount++;
      }
    }
  } catch {
    // Keep partial schedules safely without crashing UI
  }

  return { granted: true, scheduledCount };
}
