// Release tooling: build latest.json for a built APK and (optionally)
// upload APK + manifest to Cloudflare R2 for the in-app updater.
//
// Usage (dry-run is the default — writes manifest locally, prints the exact
// upload commands, uploads nothing):
//
//   node scripts/release-r2.mjs \  (defaults: bucket school-apps-updates,
///   base https://updates.krusabai.com; override with R2_BUCKET /
//   R2_PUBLIC_BASE_URL env vars)
//   node scripts/release-r2.mjs \
//     --apk ./PostureCoach-v0.2.0.apk \
//     --version 0.2.0 --version-code 2 \
//     --notes "เพิ่มภาพสาธิต SVG เคลื่อนไหว และระบบอัปเดตในแอป" \
//     [--min-supported 1] [--force] [--out dist-release] [--upload]
//
// --upload runs `wrangler r2 object put` (needs wrangler logged in or
// CLOUDFLARE_API_TOKEN in env). No credentials are read or stored here.
//
// Layout on R2:
//   posturecoach/PostureCoach-v<version>.apk   (immutable, long cache)
//   posturecoach/latest.json                   (no-cache)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

function parseArgs(argv) {
  const args = { upload: false, force: false, minSupported: 0, out: "dist-release" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`missing value for ${a}`);
      return v;
    };
    if (a === "--apk") args.apk = next();
    else if (a === "--version") args.version = next();
    else if (a === "--version-code") args.versionCode = Number(next());
    else if (a === "--notes") args.notes = next();
    else if (a === "--min-supported") args.minSupported = Number(next());
    else if (a === "--out") args.out = next();
    else if (a === "--force") args.force = true;
    else if (a === "--upload") args.upload = true;
    else throw new Error(`unknown argument: ${a}`);
  }
  return args;
}

async function sha256File(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

const args = parseArgs(process.argv.slice(2));
const bucket = process.env.R2_BUCKET ?? "school-apps-updates";
const baseUrl = (process.env.R2_PUBLIC_BASE_URL ?? "https://updates.krusabai.com").replace(/\/+$/, "");

if (!args.apk || !args.version || !Number.isInteger(args.versionCode) || args.versionCode <= 0) {
  console.error("ต้องระบุ --apk <path> --version <x.y.z> --version-code <n>");
  process.exit(1);
}
if (!bucket || !baseUrl) {
  console.error("ต้องตั้ง env R2_BUCKET และ R2_PUBLIC_BASE_URL");
  process.exit(1);
}
if (!baseUrl.startsWith("https://")) {
  console.error("R2_PUBLIC_BASE_URL ต้องเป็น HTTPS เท่านั้น (แอปปฏิเสธ http)");
  process.exit(1);
}

const apkPath = resolve(args.apk);
const sizeBytes = statSync(apkPath).size;
const sha256 = await sha256File(apkPath);
const apkKey = `posturecoach/${basename(apkPath)}`;
const manifestKey = "posturecoach/latest.json";

const manifest = {
  versionName: args.version,
  versionCode: args.versionCode,
  apkUrl: `${baseUrl}/${apkKey}`,
  sha256,
  sizeBytes,
  releaseNotesTh: args.notes ?? "",
  minSupportedVersionCode: args.minSupported,
  forceUpdate: args.force,
  publishedAt: new Date().toISOString(),
};

mkdirSync(args.out, { recursive: true });
const manifestPath = join(args.out, "latest.json");
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`manifest: ${manifestPath}`);
console.log(JSON.stringify(manifest, null, 2));

const wranglerArgsApk = [
  "r2", "object", "put", `${bucket}/${apkKey}`,
  "--file", apkPath,
  "--content-type", "application/vnd.android.package-archive",
  "--cache-control", "public, max-age=31536000, immutable",
  "--remote",
];
const wranglerArgsManifest = [
  "r2", "object", "put", `${bucket}/${manifestKey}`,
  "--file", resolve(manifestPath),
  "--content-type", "application/json; charset=utf-8",
  "--cache-control", "no-cache",
  "--remote",
];

function resolveWranglerRunner() {
  const isWin = process.platform === "win32";
  try {
    execFileSync(isWin ? "wrangler.cmd" : "wrangler", ["--version"], { stdio: "ignore", shell: isWin });
    return { cmd: isWin ? "wrangler.cmd" : "wrangler", prefix: [], shell: isWin };
  } catch {
    return { cmd: isWin ? "npx.cmd" : "npx", prefix: ["--yes", "wrangler@4"], shell: isWin };
  }
}

if (!args.upload) {
  console.log("\n[dry-run] ยังไม่อัปโหลด คำสั่งที่จะใช้จริง:");
  console.log("  wrangler " + wranglerArgsApk.join(" "));
  console.log("  wrangler " + wranglerArgsManifest.join(" "));
  console.log("\nใส่ --upload เพื่ออัปโหลดจริง (ต้อง login wrangler หรือตั้ง CLOUDFLARE_API_TOKEN ก่อน)");
} else {
  const runner = resolveWranglerRunner();
  // APK first, manifest last: clients must never see a manifest pointing
  // at an APK that is not fully uploaded yet.
  console.log("\nกำลังอัปโหลด APK…");
  execFileSync(runner.cmd, [...runner.prefix, ...wranglerArgsApk], { stdio: "inherit", shell: runner.shell });
  console.log("กำลังอัปโหลด manifest…");
  execFileSync(runner.cmd, [...runner.prefix, ...wranglerArgsManifest], { stdio: "inherit", shell: runner.shell });
  console.log(`\nเสร็จ: ${baseUrl}/${manifestKey}`);
}
