// Makes the reels' sound effects from scratch (no third-party audio): public/sfx/*.wav.
// Run from reels/: node sfx.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const RATE = 44100;
const buf = (seconds) => new Float32Array(Math.round(seconds * RATE));
const noise = () => Math.random() * 2 - 1;

// One-pole filters, enough for these sounds.
const lowpass = (x, cutoff) => {
  const out = new Float32Array(x.length);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    const c = typeof cutoff === "function" ? cutoff(i / RATE) : cutoff;
    const a = 1 - Math.exp((-2 * Math.PI * c) / RATE);
    y += a * (x[i] - y);
    out[i] = y;
  }
  return out;
};
const highpass = (x, cutoff) => {
  const low = lowpass(x, cutoff);
  return x.map((v, i) => v - low[i]);
};

const mix = (into, sound, at, gain = 1) => {
  const start = Math.round(at * RATE);
  for (let i = 0; i < sound.length && start + i < into.length; i++) into[start + i] += sound[i] * gain;
  return into;
};

const normalize = (x, peak = 0.9) => {
  const max = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  return x.map((v) => (v / max) * peak);
};

const wav = (name, x) => {
  const data = Buffer.alloc(44 + x.length * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + x.length * 2, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  writeFileSync(`public/sfx/${name}.wav`, data);
};

// Whoosh: noise through a filter that opens and closes, under a soft bell envelope.
const whoosh = () => {
  const len = 0.45;
  const raw = buf(len).map(noise);
  const swept = lowpass(raw, (t) => 300 + 3200 * Math.sin((Math.PI * t) / len));
  return normalize(swept.map((v, i) => v * Math.sin((Math.PI * i) / swept.length) ** 2), 0.7);
};

// Gavel: a low thump that drops in pitch, a short wooden knock, and a small room.
const gavelHit = () => {
  const x = buf(0.5);
  let phase = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    phase += (2 * Math.PI * (90 + 110 * Math.exp(-t / 0.04))) / RATE;
    x[i] += Math.sin(phase) * Math.exp(-t / 0.11);
  }
  const knock = lowpass(highpass(buf(0.12).map(noise), 500), 2600).map((v, i) => v * Math.exp(-i / RATE / 0.018) * 4);
  mix(x, knock, 0, 0.9);
  return x;
};
const gavel = () => {
  const x = buf(1.2);
  mix(x, gavelHit(), 0, 1);
  // Real gavels often land twice: a strong hit and a lighter one.
  mix(x, gavelHit(), 0.2, 0.45);
  const dry = Float32Array.from(x);
  for (const [delay, gain] of [[0.023, 0.3], [0.041, 0.22], [0.067, 0.15], [0.11, 0.08]]) mix(x, lowpass(dry, 3000), delay, gain);
  return normalize(x, 0.95);
};

// Clock ticks while Dreddi reaches a verdict: tick, tock, slightly different pitch.
const tick = (freq) => {
  const x = buf(0.06);
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    x[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / 0.012) + noise() * Math.exp(-t / 0.002) * 0.5;
  }
  return highpass(x, 400);
};
const ticks = () => {
  const x = buf(2.7);
  for (let k = 0, at = 0; at < 2.6; k++, at += 0.4) mix(x, tick(k % 2 ? 1500 : 2100), at);
  return normalize(x, 0.6);
};

// A soft two-note chime under dreddi.com.
const chime = () => {
  const x = buf(1.4);
  const note = (freq, at) => {
    const n = buf(1.2);
    for (let i = 0; i < n.length; i++) {
      const t = i / RATE;
      const env = Math.min(1, t / 0.005) * Math.exp(-t / 0.35);
      n[i] = (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t)) * env;
    }
    mix(x, n, at);
  };
  note(1046.5, 0);
  note(1568, 0.12);
  return normalize(x, 0.6);
};

mkdirSync("public/sfx", { recursive: true });
wav("whoosh", whoosh());
wav("gavel", gavel());
wav("ticks", ticks());
wav("chime", chime());
console.log("public/sfx: whoosh, gavel, ticks, chime");
