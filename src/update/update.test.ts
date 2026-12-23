import assert from "node:assert/strict";
import test from "node:test";
import { Sha256, base64ToBytes, sha256Hex } from "./sha256.ts";
import {
  compareVersionName, decideUpdate, formatSizeTh, isCheckDue,
  isManifestUrlConfigured, validateManifest,
} from "./updateLogic.ts";
import type { UpdateManifest } from "./updateLogic.ts";

const goodManifest = {
  versionName: "0.2.0",
  versionCode: 2,
  apkUrl: "https://updates.example.com/posturecoach/PostureCoach-v0.2.0.apk",
  sha256: "a".repeat(64),
  sizeBytes: 40622622,
  releaseNotesTh: "เพิ่มภาพ SVG",
  minSupportedVersionCode: 1,
  forceUpdate: false,
  publishedAt: "2026-12-23T00:00:00.000Z",
};

test("validateManifest accepts a well-formed manifest", () => {
  const r = validateManifest(goodManifest);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.manifest.versionCode, 2);
    assert.equal(r.manifest.sha256, "a".repeat(64));
  }
});

test("validateManifest rejects http, bad sha, bad versionCode, non-object", () => {
  assert.equal(validateManifest({ ...goodManifest, apkUrl: "http://x.example.com/a.apk" }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, sha256: "xyz" }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, versionCode: 0 }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, versionCode: 1.5 }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, sizeBytes: -1 }).ok, false);
  assert.equal(validateManifest(null).ok, false);
  assert.equal(validateManifest("nope").ok, false);
});

test("compareVersionName", () => {
  assert.equal(compareVersionName("0.2.0", "0.1.0"), 1);
  assert.equal(compareVersionName("0.1.0", "0.2.0"), -1);
  assert.equal(compareVersionName("1.0", "1.0.0"), 0);
  assert.equal(compareVersionName("0.10.0", "0.9.9"), 1);
});

test("decideUpdate: none / optional / force", () => {
  const m = (patch: Partial<UpdateManifest>): UpdateManifest => ({
    ...(validateManifest(goodManifest) as { ok: true; manifest: UpdateManifest }).manifest,
    ...patch,
  });
  assert.equal(decideUpdate(2, m({})), "none");
  assert.equal(decideUpdate(3, m({})), "none");
  assert.equal(decideUpdate(1, m({})), "optional");
  assert.equal(decideUpdate(1, m({ forceUpdate: true })), "force");
  assert.equal(decideUpdate(1, m({ minSupportedVersionCode: 2 })), "force");
  assert.equal(decideUpdate(2, m({ forceUpdate: true, versionCode: 2 })), "none");
});

test("isCheckDue throttles automatic checks to once a day", () => {
  const now = 1_000_000_000_000;
  assert.equal(isCheckDue(null, now), true);
  assert.equal(isCheckDue(now - 60_000, now), false);
  assert.equal(isCheckDue(now - 24 * 60 * 60 * 1000, now), true);
});

test("placeholder manifest URL is treated as not configured", () => {
  assert.equal(
    isManifestUrlConfigured("https://REPLACE-WITH-YOUR-R2-DOMAIN/posturecoach/latest.json"),
    false,
  );
  assert.equal(isManifestUrlConfigured("https://updates.example.com/posturecoach/latest.json"), true);
  assert.equal(isManifestUrlConfigured("http://updates.example.com/latest.json"), false);
  assert.equal(isManifestUrlConfigured(undefined), false);
});

test("formatSizeTh", () => {
  assert.equal(formatSizeTh(40622622), "38.7 MB");
  assert.equal(formatSizeTh(2048), "2 KB");
});

test("sha256 known-answer vectors", () => {
  const enc = new TextEncoder();
  assert.equal(
    sha256Hex(enc.encode("")),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  assert.equal(
    sha256Hex(enc.encode("abc")),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  assert.equal(
    sha256Hex(enc.encode("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")),
    "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
  );
});

test("sha256 incremental updates match one-shot, odd chunk sizes", () => {
  const data = new Uint8Array(100_003);
  for (let i = 0; i < data.length; i++) data[i] = (i * 31 + 7) & 0xff;
  const h = new Sha256();
  let offset = 0;
  for (const size of [1, 63, 64, 65, 1000, 65536, 7, 33333]) {
    h.update(data.subarray(offset, offset + size));
    offset += size;
  }
  h.update(data.subarray(offset));
  assert.equal(h.digestHex(), sha256Hex(data));
});

test("base64ToBytes round-trips chunk reads", () => {
  const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255, 10, 20]);
  const b64 = Buffer.from(bytes).toString("base64");
  assert.deepEqual(base64ToBytes(b64), bytes);
  assert.deepEqual(base64ToBytes(""), new Uint8Array(0));
});
