const fs = require("fs");
const path = require("path");

const SAMPLE_RATE = 44100;
const OUT_DIR = path.join(__dirname, "..", "assets", "sounds");

function writeWav(filePath, samples) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28); // Byte rate
  buf.writeUInt16LE(2, 32); // Block align
  buf.writeUInt16LE(16, 34); // Bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buf);
  return buf.length;
}

function addTone(out, { freq, startSec, durationSec, gain, harmonic2 = 0.14, attackSec = 0.005, decay = 7 }) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const count = Math.floor(durationSec * SAMPLE_RATE);
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= out.length) continue;
    const t = i / SAMPLE_RATE;
    const norm = t / durationSec;
    const envAttack = Math.min(1, t / Math.max(0.001, attackSec));
    const envDecay = Math.exp(-decay * norm) * Math.min(1, (1 - norm) / 0.08);
    const wave =
      Math.sin(2 * Math.PI * freq * t) +
      harmonic2 * Math.sin(2 * Math.PI * freq * 2 * t);
    out[idx] += wave * gain * envAttack * envDecay;
  }
}

function makeTick() {
  const out = new Float64Array(Math.floor(0.075 * SAMPLE_RATE));
  addTone(out, { freq: 880, startSec: 0, durationSec: 0.075, gain: 0.42, harmonic2: 0.15, attackSec: 0.003, decay: 6.5 });
  return out;
}

function makeStart() {
  const out = new Float64Array(Math.floor(0.24 * SAMPLE_RATE));
  addTone(out, { freq: 587.33, startSec: 0.0, durationSec: 0.125, gain: 0.36, harmonic2: 0.16, attackSec: 0.006, decay: 4.5 });
  addTone(out, { freq: 880.0, startSec: 0.095, durationSec: 0.145, gain: 0.40, harmonic2: 0.14, attackSec: 0.006, decay: 4.2 });
  return out;
}

function makeDone() {
  const out = new Float64Array(Math.floor(0.48 * SAMPLE_RATE));
  addTone(out, { freq: 523.25, startSec: 0.0, durationSec: 0.32, gain: 0.28, harmonic2: 0.12, attackSec: 0.008, decay: 3.8 });
  addTone(out, { freq: 659.25, startSec: 0.09, durationSec: 0.34, gain: 0.28, harmonic2: 0.12, attackSec: 0.008, decay: 3.6 });
  addTone(out, { freq: 783.99, startSec: 0.18, durationSec: 0.30, gain: 0.32, harmonic2: 0.10, attackSec: 0.008, decay: 3.4 });
  return out;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const files = [
  ["tick.wav", makeTick()],
  ["start.wav", makeStart()],
  ["done.wav", makeDone()],
];

for (const [name, samples] of files) {
  const size = writeWav(path.join(OUT_DIR, name), samples);
  console.log(`Generated assets/sounds/${name} (${size} bytes)`);
}
