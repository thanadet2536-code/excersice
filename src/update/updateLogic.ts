// Pure in-app-update logic: manifest validation, version comparison,
// update decision and check throttling. No react-native imports, so every
// rule is unit-tested (src/update/update.test.ts).
//
// Security rules enforced here:
// - manifest and APK URLs must be HTTPS (plain http is rejected outright)
// - the manifest must carry a well-formed sha256 the APK is verified
//   against before the installer is launched (see updateService.ts)
// - Android itself additionally refuses an APK whose package name or
//   signing key differs from the installed app, or whose versionCode is
//   not higher.

export interface UpdateManifest {
  versionName: string;
  versionCode: number;
  apkUrl: string;
  sha256: string;
  sizeBytes: number;
  releaseNotesTh: string;
  minSupportedVersionCode: number;
  forceUpdate: boolean;
  publishedAt: string;
}

export type ManifestResult =
  | { ok: true; manifest: UpdateManifest }
  | { ok: false; error: string };

const isHttpsUrl = (v: unknown): v is string => {
  if (typeof v !== "string") return false;
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};

export function validateManifest(raw: unknown): ManifestResult {
  if (typeof raw !== "object" || raw === null) {
    return { ok: false, error: "ไฟล์ข้อมูลอัปเดตไม่ใช่ JSON object" };
  }
  const m = raw as Record<string, unknown>;
  if (typeof m.versionName !== "string" || m.versionName.trim() === "") {
    return { ok: false, error: "manifest ไม่มี versionName" };
  }
  if (!Number.isInteger(m.versionCode) || (m.versionCode as number) <= 0) {
    return { ok: false, error: "manifest versionCode ไม่ถูกต้อง" };
  }
  if (!isHttpsUrl(m.apkUrl)) {
    return { ok: false, error: "manifest apkUrl ต้องเป็น HTTPS เท่านั้น" };
  }
  if (typeof m.sha256 !== "string" || !/^[0-9a-fA-F]{64}$/.test(m.sha256)) {
    return { ok: false, error: "manifest sha256 ไม่ถูกต้อง" };
  }
  if (!Number.isInteger(m.sizeBytes) || (m.sizeBytes as number) <= 0) {
    return { ok: false, error: "manifest sizeBytes ไม่ถูกต้อง" };
  }
  const minSupported = m.minSupportedVersionCode;
  if (minSupported !== undefined && (!Number.isInteger(minSupported) || (minSupported as number) < 0)) {
    return { ok: false, error: "manifest minSupportedVersionCode ไม่ถูกต้อง" };
  }
  return {
    ok: true,
    manifest: {
      versionName: m.versionName,
      versionCode: m.versionCode as number,
      apkUrl: m.apkUrl,
      sha256: (m.sha256 as string).toLowerCase(),
      sizeBytes: m.sizeBytes as number,
      releaseNotesTh: typeof m.releaseNotesTh === "string" ? m.releaseNotesTh : "",
      minSupportedVersionCode: (minSupported as number | undefined) ?? 0,
      forceUpdate: m.forceUpdate === true,
      publishedAt: typeof m.publishedAt === "string" ? m.publishedAt : "",
    },
  };
}

/** Compare dotted version names: -1 / 0 / 1. Non-numeric parts count as 0. */
export function compareVersionName(a: string, b: string): number {
  const pa = a.split(".").map((x) => parseInt(x, 10) || 0);
  const pb = b.split(".").map((x) => parseInt(x, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

export type UpdateDecision = "none" | "optional" | "force";

/**
 * versionCode is the source of truth (Android enforces it too): an update
 * exists only when the manifest versionCode is strictly higher. It becomes
 * forced when the manifest says so or the installed build is below the
 * minimum supported versionCode.
 */
export function decideUpdate(
  installedVersionCode: number,
  manifest: UpdateManifest,
): UpdateDecision {
  if (manifest.versionCode <= installedVersionCode) return "none";
  if (manifest.forceUpdate || installedVersionCode < manifest.minSupportedVersionCode) {
    return "force";
  }
  return "optional";
}

export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Automatic checks run at most once per interval; manual checks always run. */
export function isCheckDue(
  lastCheckedAtMs: number | null,
  nowMs: number,
  intervalMs: number = CHECK_INTERVAL_MS,
): boolean {
  if (lastCheckedAtMs === null || !Number.isFinite(lastCheckedAtMs)) return true;
  return nowMs - lastCheckedAtMs >= intervalMs;
}

/** Placeholder shipped in app.json until the real R2 domain is filled in. */
export function isManifestUrlConfigured(url: string | undefined | null): boolean {
  return !!url && isHttpsUrl(url) && !url.includes("REPLACE-WITH-YOUR-R2-DOMAIN");
}

export function formatSizeTh(bytes: number): string {
  if (bytes < 1024) return `${bytes} ไบต์`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
