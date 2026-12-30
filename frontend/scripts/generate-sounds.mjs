import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "../public/sounds");
const SAMPLE_RATE = 24000;

/**
 * Generates an original 16-bit PCM mono WAV buffer from a harmonic marimba-like envelope.
 * Soft 5 ms cosine fade-in prevents clicks; calibrated peak (-4 dBFS ~ 0.63) guarantees
 * clear audibility on small laptop and phone speakers without clipping.
 */
function renderTone({ durationSec, notes, peak = 0.62 }) {
  const totalSamples = Math.round(SAMPLE_RATE * durationSec);
  const samples = new Float32Array(totalSamples);

  for (const note of notes) {
    const startIdx = Math.round(note.start * SAMPLE_RATE);
    const lenSamples = Math.round(note.dur * SAMPLE_RATE);
    const fadeInSamples = Math.min(lenSamples, Math.round(0.005 * SAMPLE_RATE));

    for (let i = 0; i < lenSamples; i += 1) {
      const idx = startIdx + i;
      if (idx >= totalSamples) break;
      const t = i / SAMPLE_RATE;
      const envIn = i < fadeInSamples ? 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeInSamples) : 1;
      const envOut = Math.exp(-t / note.decay);
      const gain = (note.gain ?? 1) * envIn * envOut;

      const freq = note.freqEnd
        ? note.freq * Math.pow(note.freqEnd / note.freq, t / note.dur)
        : note.freq;

      // Warm fundamental + soft octave + faint wooden 3rd harmonic
      const sig =
        Math.sin(2 * Math.PI * freq * t) * 0.72 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.22 +
        Math.sin(2 * Math.PI * freq * 3 * t) * 0.06;

      samples[idx] += sig * gain;
    }
  }

  // Soft tail fade (10 ms) to guarantee zero DC click
  const tailFade = Math.min(totalSamples, Math.round(0.01 * SAMPLE_RATE));
  for (let i = 0; i < tailFade; i += 1) {
    const idx = totalSamples - 1 - i;
    samples[idx] *= i / tailFade;
  }

  // Normalize peak to target level
  let maxAbs = 0;
  for (let i = 0; i < totalSamples; i += 1) {
    const a = Math.abs(samples[i]);
    if (a > maxAbs) maxAbs = a;
  }
  const scale = maxAbs > 0 ? peak / maxAbs : 0;

  const dataBytes = totalSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < totalSamples; i += 1) {
    const v = Math.max(-1, Math.min(1, samples[i] * scale));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }

  return buf;
}

const CUES = {
  // Warm major-third chime (C5 -> E5)
  confirm: {
    durationSec: 0.28,
    peak: 0.64,
    notes: [
      { start: 0, dur: 0.16, freq: 523.25, decay: 0.085, gain: 0.85 },
      { start: 0.075, dur: 0.205, freq: 659.25, decay: 0.095, gain: 1.0 }
    ]
  },
  // Crisp upward fifth pluck (E5 -> B5)
  copy: {
    durationSec: 0.22,
    peak: 0.6,
    notes: [
      { start: 0, dur: 0.11, freq: 659.25, decay: 0.06, gain: 0.8 },
      { start: 0.055, dur: 0.165, freq: 987.77, decay: 0.07, gain: 1.0 }
    ]
  },
  // Soft tactile click-chime (A4 -> C#5)
  toggle: {
    durationSec: 0.19,
    peak: 0.58,
    notes: [
      { start: 0, dur: 0.09, freq: 440, freqEnd: 554.37, decay: 0.055, gain: 0.9 },
      { start: 0.04, dur: 0.15, freq: 554.37, decay: 0.06, gain: 0.7 }
    ]
  },
  // Calm single resonant bell (B4)
  notice: {
    durationSec: 0.26,
    peak: 0.58,
    notes: [{ start: 0, dur: 0.26, freq: 493.88, decay: 0.11, gain: 1.0 }]
  },
  // Gentle low descending two-note alert (E4 -> C4)
  error: {
    durationSec: 0.26,
    peak: 0.62,
    notes: [
      { start: 0, dur: 0.13, freq: 329.63, decay: 0.075, gain: 0.9 },
      { start: 0.09, dur: 0.17, freq: 261.63, decay: 0.085, gain: 1.0 }
    ]
  }
};

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, spec] of Object.entries(CUES)) {
  const wav = renderTone(spec);
  const outPath = path.join(OUT_DIR, `${name}.wav`);
  fs.writeFileSync(outPath, wav);
  console.log(`${name}.wav — ${wav.length} bytes (${Math.round(spec.durationSec * 1000)} ms)`);
}
