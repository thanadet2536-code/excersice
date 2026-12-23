// In-app update service for the sideloaded Android APK.
//
// Flow: fetch latest.json from Cloudflare R2 (URL in app.json
// extra.updateManifestUrl) -> compare versionCode with the installed build
// -> download the APK with progress -> verify size + SHA-256 in chunks ->
// hand the file to the Android package installer via a FileProvider
// content URI. Android then enforces same package name + same signing key
// + higher versionCode, so a tampered or wrongly-signed APK cannot install
// over this app even if the manifest were compromised.
//
// Installed version source: expo-application nativeApplicationVersion /
// nativeBuildVersion (the real values baked into the APK), falling back to
// app.json version / android.versionCode via expo-constants when running
// in a dev client where native values may be absent.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Application from "expo-application";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system/legacy";
import * as IntentLauncher from "expo-intent-launcher";
import { Platform } from "react-native";
import { Sha256, base64ToBytes } from "./sha256";
import {
  decideUpdate, isCheckDue, isManifestUrlConfigured, validateManifest,
} from "./updateLogic";
import type { UpdateDecision, UpdateManifest } from "./updateLogic";

const LAST_CHECK_KEY = "posturecoach:update:lastCheckAt";
const FLAG_GRANT_READ_URI_PERMISSION = 1;

export interface InstalledVersion {
  versionName: string;
  versionCode: number;
}

export function getInstalledVersion(): InstalledVersion {
  const extra = Constants.expoConfig;
  const fallbackCode =
    typeof extra?.android?.versionCode === "number" ? extra.android.versionCode : 0;
  const nativeCode = Application.nativeBuildVersion
    ? parseInt(Application.nativeBuildVersion, 10)
    : NaN;
  return {
    versionName: Application.nativeApplicationVersion ?? extra?.version ?? "0.0.0",
    versionCode: Number.isFinite(nativeCode) && nativeCode > 0 ? nativeCode : fallbackCode,
  };
}

export function getManifestUrl(): string {
  const extra = Constants.expoConfig?.extra as { updateManifestUrl?: string } | undefined;
  return extra?.updateManifestUrl ?? "";
}

export type CheckResult =
  | { status: "not_configured" }
  | { status: "up_to_date"; installed: InstalledVersion }
  | { status: "update_available"; installed: InstalledVersion; manifest: UpdateManifest; decision: Exclude<UpdateDecision, "none"> }
  | { status: "error"; message: string };

export async function checkForUpdate(opts: { manual: boolean }): Promise<CheckResult> {
  const url = getManifestUrl();
  if (!isManifestUrlConfigured(url)) return { status: "not_configured" };
  if (Platform.OS !== "android") return { status: "up_to_date", installed: getInstalledVersion() };

  if (!opts.manual) {
    const last = await AsyncStorage.getItem(LAST_CHECK_KEY).catch(() => null);
    if (!isCheckDue(last ? Number(last) : null, Date.now())) {
      return { status: "up_to_date", installed: getInstalledVersion() };
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let res: Response;
    try {
      // cache-buster + no-store: a CDN-cached manifest must not hide updates
      res = await fetch(`${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`, {
        signal: controller.signal,
        headers: { "Cache-Control": "no-cache" },
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return { status: "error", message: `เซิร์ฟเวอร์ตอบกลับ ${res.status}` };
    const validated = validateManifest(await res.json());
    if (!validated.ok) return { status: "error", message: validated.error };
    await AsyncStorage.setItem(LAST_CHECK_KEY, String(Date.now())).catch(() => {});
    const installed = getInstalledVersion();
    const decision = decideUpdate(installed.versionCode, validated.manifest);
    if (decision === "none") return { status: "up_to_date", installed };
    return { status: "update_available", installed, manifest: validated.manifest, decision };
  } catch {
    return { status: "error", message: "เชื่อมต่อเซิร์ฟเวอร์อัปเดตไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่" };
  }
}

export type DownloadPhase = "downloading" | "verifying" | "installing";

const HASH_CHUNK_BYTES = 786432; // 768 KB, multiple of 3 for base64 chunk reads

async function verifySha256(fileUri: string, expectedHex: string, sizeBytes: number): Promise<boolean> {
  const hash = new Sha256();
  let position = 0;
  while (position < sizeBytes) {
    const length = Math.min(HASH_CHUNK_BYTES, sizeBytes - position);
    const b64 = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
      position,
      length,
    });
    const bytes = base64ToBytes(b64);
    if (bytes.length === 0) return false;
    hash.update(bytes);
    position += bytes.length;
  }
  return hash.digestHex() === expectedHex.toLowerCase();
}

/**
 * Download + verify + launch the Android installer.
 * Throws an Error with a Thai message on any failure; the installer itself
 * is Android UI, so success here means "installer opened", not "installed".
 */
export async function downloadAndInstall(
  manifest: UpdateManifest,
  onProgress: (phase: DownloadPhase, fraction: number) => void,
): Promise<void> {
  if (Platform.OS !== "android") throw new Error("การอัปเดตในแอปรองรับเฉพาะ Android");
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error("ไม่พบพื้นที่เก็บไฟล์ชั่วคราวในเครื่อง");
  const fileUri = `${dir}PostureCoach-v${manifest.versionName}.apk`;

  onProgress("downloading", 0);
  const task = FileSystem.createDownloadResumable(
    manifest.apkUrl,
    fileUri,
    {},
    ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
      const total = totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : manifest.sizeBytes;
      onProgress("downloading", Math.min(1, totalBytesWritten / Math.max(1, total)));
    },
  );
  const result = await task.downloadAsync();
  if (!result || result.status !== 200) {
    throw new Error(`ดาวน์โหลดไม่สำเร็จ (รหัส ${result?.status ?? "ไม่ทราบ"})`);
  }

  const info = await FileSystem.getInfoAsync(fileUri);
  if (!info.exists || info.size !== manifest.sizeBytes) {
    await FileSystem.deleteAsync(fileUri, { idempotent: true }).catch(() => {});
    throw new Error("ขนาดไฟล์ที่ดาวน์โหลดไม่ตรงกับข้อมูลอัปเดต จึงยกเลิกการติดตั้ง");
  }

  onProgress("verifying", 1);
  const ok = await verifySha256(fileUri, manifest.sha256, manifest.sizeBytes);
  if (!ok) {
    await FileSystem.deleteAsync(fileUri, { idempotent: true }).catch(() => {});
    throw new Error("ตรวจลายเซ็นไฟล์ (SHA-256) ไม่ผ่าน ไฟล์อาจเสียหายหรือถูกแก้ไข จึงยกเลิกการติดตั้ง");
  }

  onProgress("installing", 1);
  const contentUri = await FileSystem.getContentUriAsync(fileUri);
  try {
    await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
      data: contentUri,
      flags: FLAG_GRANT_READ_URI_PERMISSION,
      type: "application/vnd.android.package-archive",
    });
  } catch {
    throw new Error(
      "เปิดตัวติดตั้งของ Android ไม่ได้ อาจยังไม่ได้อนุญาตให้แอปนี้ติดตั้งแอปอื่น " +
        "ไปที่ ตั้งค่าเครื่อง → แอป → PostureCoach → ติดตั้งแอปที่ไม่รู้จัก แล้วเปิดอนุญาต จากนั้นลองอีกครั้ง",
    );
  }
}

/** Open the system screen where the user allows this app to install APKs. */
export async function openInstallPermissionSettings(): Promise<void> {
  const pkg = Application.applicationId ?? Constants.expoConfig?.android?.package;
  await IntentLauncher.startActivityAsync(
    "android.settings.MANAGE_UNKNOWN_APP_SOURCES",
    pkg ? { data: `package:${pkg}` } : {},
  );
}
