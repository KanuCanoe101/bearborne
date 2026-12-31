// Software synth for tools/build-sfx.js. It renders the recipes in
// tools/sfx-recipes.js into short 16-bit style PCM sound effects. The game
// never imports this file; it plays the WAV files in assets/sfx/ through
// src/core/sfx.js.

export const SFX_SAMPLE_RATE = 22050;
const TAU = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Linear attack, optional decay to a sustain level, then a linear release at
// the end of the layer. Short sounds stay click-free because every layer ends
// at zero and the whole file gets a tiny tail fade.
function envelopeAt(t, dur, layer) {
  const attack = Math.max(0.0006, Math.min(dur * 0.5, layer.attack ?? 0.003));
  const release = Math.max(0.0008, Math.min(dur * 0.6, layer.release ?? 0.02));
  const decay = Math.max(0, layer.decay ?? 0);
  const sustain = layer.sustain ?? 1;
  let g = 1;
  if (t < attack) g = t / attack;
  else if (decay > 0 && t < attack + decay) g = 1 - (1 - sustain) * ((t - attack) / decay);
  else if (decay > 0) g = sustain;
  const relStart = dur - release;
  if (t > relStart) g *= Math.max(0, 1 - (t - relStart) / release);
  return g;
}

function renderToneLayer(layer, out, sr, seed) {
  const at = Math.max(0, Number(layer.at ?? 0));
  const dur = Math.max(0.005, Number(layer.dur ?? 0.08));
  const start = Math.round(at * sr);
  const n = Math.max(1, Math.round(dur * sr));
  const wave = layer.wave ?? 'square';
  const f0 = Math.max(20, Number(layer.f0 ?? 440));
  const f1 = Math.max(20, Number(layer.f1 ?? f0));
  const curve = layer.curve ?? 'exp';
  const duty = Math.max(0.05, Math.min(0.95, Number(layer.duty ?? 0.5)));
  const vol = Number(layer.vol ?? 1);
  const vibRate = Number(layer.vibRate ?? 0);
  const vibDepth = Number(layer.vibDepth ?? 0);
  const vibDelay = Number(layer.vibDelay ?? 0);
  const lp0 = Number(layer.lp0 ?? 0);
  const lp1 = Number(layer.lp1 ?? lp0);
  const hp0 = Number(layer.hp0 ?? 0);
  const fmRatio = Number(layer.fmRatio ?? 0);
  const fmIndex = Number(layer.fmIndex ?? 0);
  const fmDecay = Number(layer.fmDecay ?? 0);
  const ratios = layer.ratios ?? [1, 1.483, 2.17, 2.9];
  const nyq = sr * 0.45;
  const rand = mulberry32(seed);

  let phase = 0;
  let lp = 0;
  let hpPrevIn = 0;
  let hpPrevOut = 0;

  for (let i = 0; i < n; i++) {
    const idx = start + i;
    if (idx >= out.length) break;
    const t = i / sr;
    const k = dur > 0 ? Math.min(1, t / dur) : 1;
    let f = curve === 'lin' ? f0 + (f1 - f0) * k : f0 * Math.pow(f1 / f0, k);
    if (vibRate > 0 && vibDepth > 0 && t >= vibDelay) {
      f *= 1 + Math.sin(TAU * vibRate * (t - vibDelay)) * vibDepth;
    }
    if (f > nyq) f = nyq;
    if (f < 20) f = 20;
    const w = (TAU * f) / sr;
    phase += w;
    if (phase > TAU * 10000) phase -= TAU * 10000;

    let s;
    if (wave === 'noise') {
      const white = rand() * 2 - 1;
      // Noise color follows f: low values are low-pass "thud/hiss", high
      // values keep the bright top end.
      const a = Math.max(0.002, Math.min(0.98, (TAU * f) / sr));
      lp += a * (white - lp);
      s = lp * 1.8;
    } else if (wave === 'sine') {
      s = Math.sin(phase);
      if (fmRatio > 0 && fmIndex > 0) {
        const index = fmIndex * Math.exp(-fmDecay * t);
        s = Math.sin(phase + index * Math.sin(phase * fmRatio));
      }
    } else if (wave === 'tri') {
      const x = phase / TAU;
      s = 4 * Math.abs(x - Math.floor(x + 0.5)) - 1;
    } else if (wave === 'saw') {
      s = ((phase / TAU) % 1) * 2 - 1;
    } else if (wave === 'metal') {
      let sum = 0;
      for (let j = 0; j < ratios.length; j++) {
        const p = (phase * ratios[j]) / TAU;
        sum += (p % 1) < 0.5 ? 1 : -1;
      }
      s = sum / ratios.length;
    } else if (wave === 'pulse') {
      s = ((phase / TAU) % 1) < duty ? 1 : -1;
    } else {
      s = ((phase / TAU) % 1) < duty ? 1 : -1;
    }

    if (lp1 > 0) {
      const fc = lp0 + (lp1 - lp0) * k;
      const a = 1 - Math.exp((-TAU * Math.min(Math.max(20, fc), nyq)) / sr);
      lp += a * (s - lp);
      s = lp;
    }
    if (hp0 > 0) {
      const a = Math.exp((-TAU * Math.min(hp0, nyq)) / sr);
      const y = a * (hpPrevOut + s - hpPrevIn);
      hpPrevIn = s;
      hpPrevOut = y;
      s = y;
    }
    out[idx] += s * vol * envelopeAt(t, dur, layer);
  }
}

function renderSeqLayer(layer, out, sr, seed) {
  let at = Math.max(0, Number(layer.at ?? 0));
  for (const note of layer.seq ?? []) {
    const freq = Number(note[0] ?? 0);
    const dur = Math.max(0.005, Number(note[1] ?? 0.05));
    const extra = note[2] ?? {};
    if (freq > 0) {
      const sub = { ...layer, ...extra, seq: undefined, wave: extra.wave ?? layer.wave ?? 'square', f0: freq, f1: extra.f1 ?? freq, dur, at };
      renderToneLayer(sub, out, sr, seed + Math.floor(at * 1000));
    }
    at += dur;
  }
}

function layerLength(layer) {
  const at = Math.max(0, Number(layer.at ?? 0));
  if (Array.isArray(layer.seq)) {
    let total = 0;
    for (const note of layer.seq) total += Math.max(0.005, Number(note[1] ?? 0.05));
    return at + total;
  }
  return at + Math.max(0.005, Number(layer.dur ?? 0.08));
}

// Render one sound recipe. Returns the normalized samples plus simple stats.
export function renderSfx(recipe, opts = {}) {
  const sr = opts.sampleRate ?? SFX_SAMPLE_RATE;
  const seedBase = opts.seed ?? hashString(opts.id ?? 'sfx');
  const layers = Array.isArray(recipe?.layers) ? recipe.layers : [];
  let total = 0;
  for (const layer of layers) total = Math.max(total, layerLength(layer));
  total = Math.min(3, Math.max(0.02, total + 0.004));
  const out = new Float32Array(Math.max(1, Math.ceil(total * sr)));
  layers.forEach((layer, index) => {
    if (Array.isArray(layer.seq)) renderSeqLayer(layer, out, sr, seedBase + index * 7919);
    else renderToneLayer(layer, out, sr, seedBase + index * 7919);
  });

  // Remove DC drift and normalize to the target peak.
  let mean = 0;
  for (let i = 0; i < out.length; i++) mean += out[i];
  mean /= out.length;
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] -= mean;
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  const target = Number(recipe?.peak ?? 0.9);
  const scale = peak > 1e-6 ? target / peak : 0;
  for (let i = 0; i < out.length; i++) out[i] *= scale;

  // Short edge fades so the file never clicks at start or end.
  const fadeIn = Math.min(out.length, Math.round(0.0015 * sr));
  const fadeOut = Math.min(out.length, Math.round(0.006 * sr));
  for (let i = 0; i < fadeOut; i++) out[out.length - 1 - i] *= i / fadeOut;
  for (let i = 0; i < fadeIn; i++) out[i] *= i / fadeIn;

  let sq = 0;
  for (let i = 0; i < out.length; i++) sq += out[i] * out[i];
  const rms = Math.sqrt(sq / out.length);
  const seam = Math.abs(out[0] - out[out.length - 1]);
  return {
    samples: out,
    sampleRate: sr,
    seconds: out.length / sr,
    rms,
    peak: target,
    seam,
    clipped: false
  };
}
