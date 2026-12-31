// Software synth for tools/build-music.js. It renders the score files in
// data/music/<id>.json into 16-bit style PCM audio using the instruments in
// data/music.json. The game never imports this file; it plays the WAV files in
// assets/music/ through src/core/music.js.

const NOTE_OFFSETS = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11
};

const DRUM_TYPES = new Set(['kick', 'snare', 'hat', 'shaker', 'tom', 'clap', 'crash', 'anvil']);

export function noteMidi(token) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(token);
  if (!m) return null;
  const off = NOTE_OFFSETS[m[1]];
  if (off === undefined) return null;
  return (parseInt(m[2], 10) + 1) * 12 + off;
}

export function midiFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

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

function blep(t, dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

function envelopeAt(t, gate, inst) {
  const a = Math.max(0.0005, inst.attack ?? 0.004);
  const d = Math.max(0.001, inst.decay ?? 0.06);
  const s = Math.max(0, Math.min(1, inst.sustain ?? 0.7));
  const r = Math.max(0.001, inst.release ?? 0.05);
  if (t < a) return t / a;
  if (t < a + d) return 1 - (1 - s) * ((t - a) / d);
  if (t < gate) return s;
  if (t < gate + r) return s * (1 - (t - gate) / r);
  return 0;
}

function renderTone(out, loopN, startSample, gateSec, freq, inst, sr) {
  const rel = Math.max(0.001, inst.release ?? 0.05);
  const total = gateSec + rel;
  const n = Math.max(1, Math.ceil(total * sr));
  const type = inst.type;
  const duty = Math.max(0.05, Math.min(0.95, inst.duty ?? 0.5));
  const vib = inst.vibrato ?? null;
  const lpCoef = inst.lowpass ? 1 - Math.exp((-2 * Math.PI * inst.lowpass) / sr) : 0;
  const ratio = inst.ratio ?? 2;
  const index = inst.index ?? 2;
  let lp = 0, phase = 0, modPhase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const amp = envelopeAt(t, gateSec, inst);
    let f = freq;
    if (vib && t > (vib.delay ?? 0.1)) {
      const k = Math.min(1, (t - (vib.delay ?? 0.1)) / 0.12);
      f *= Math.pow(2, ((vib.depth ?? 0.1) * k * Math.sin(2 * Math.PI * (vib.rate ?? 5.5) * (t - (vib.delay ?? 0.1)))) / 12);
    }
    const dt = f / sr;
    let v;
    if (type === 'pulse') {
      v = phase < duty ? 1 : -1;
      v += blep(phase, dt);
      let p2 = phase - duty;
      if (p2 < 0) p2 += 1;
      v -= blep(p2, dt);
    } else if (type === 'saw') {
      v = 2 * phase - 1 - blep(phase, dt);
    } else if (type === 'triangle') {
      v = phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
    } else if (type === 'sine') {
      v = Math.sin(2 * Math.PI * phase);
    } else {
      // fm bell: a sine carrier with a decaying sine modulator.
      v = Math.sin(2 * Math.PI * phase + index * amp * Math.sin(2 * Math.PI * modPhase));
    }
    if (lpCoef > 0) {
      lp += lpCoef * (v - lp);
      v = lp;
    }
    phase += dt;
    if (phase >= 1) phase -= 1;
    if (type === 'fm') {
      modPhase += dt * ratio;
      if (modPhase >= 1) modPhase -= 1;
    }
    let idx = startSample + i;
    if (loopN > 0) {
      if (idx >= loopN) idx -= loopN;
    } else if (idx >= out.length) break;
    out[idx] += v * amp;
  }
}

function drumLength(inst) {
  switch (inst.type) {
    case 'kick': return (inst.decay ?? 0.13) * 5 + 0.03;
    case 'snare': return Math.max(inst.noiseDecay ?? 0.115, inst.toneDecay ?? 0.055) * 5 + 0.03;
    case 'hat': case 'shaker': return (inst.decay ?? 0.03) * 6 + 0.02;
    case 'tom': return (inst.decay ?? 0.16) * 5 + 0.03;
    case 'clap': return 0.32;
    case 'crash': return (inst.decay ?? 0.5) * 4 + 0.05;
    case 'anvil': return (inst.decay ?? 0.05) * 6 + 0.02;
    default: return 0.2;
  }
}

function renderDrum(out, loopN, startSample, inst, accent, sr, rng) {
  const type = inst.type;
  const gain = (inst.volume ?? 1) * (accent ? 1.25 : 1);
  const n = Math.max(1, Math.ceil(drumLength(inst) * sr));
  const write = (i, v) => {
    let idx = startSample + i;
    if (loopN > 0) {
      if (idx >= loopN) idx -= loopN;
    } else if (idx >= out.length) return;
    out[idx] += v * gain;
  };
  let phase = 0, prev = 0;
  if (type === 'kick') {
    const decay = inst.decay ?? 0.13, f0 = inst.startFreq ?? 150, f1 = inst.endFreq ?? 46, click = inst.click ?? 0.3;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const f = f1 + (f0 - f1) * Math.exp(-t / 0.03);
      phase += f / sr;
      let v = Math.sin(2 * Math.PI * phase) * Math.exp(-t / decay) * (1 - Math.exp(-t / 0.0015));
      v += (rng() * 2 - 1) * Math.exp(-t / 0.0025) * click;
      write(i, v);
    }
  } else if (type === 'snare') {
    const tf = inst.toneFreq ?? 185, td = inst.toneDecay ?? 0.055, nd = inst.noiseDecay ?? 0.115, tm = inst.toneMix ?? 0.5;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const raw = rng() * 2 - 1;
      const hp = raw - prev;
      prev = raw;
      const tone = (Math.sin(2 * Math.PI * tf * t) + 0.4 * Math.sin(2 * Math.PI * tf * 1.8 * t)) * Math.exp(-t / td);
      const noise = hp * Math.exp(-t / nd);
      write(i, tm * tone + (1 - tm) * noise);
    }
  } else if (type === 'hat' || type === 'shaker') {
    const decay = inst.decay ?? 0.03;
    const attack = type === 'shaker' ? 0.008 : 0.001;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const raw = rng() * 2 - 1;
      const hp = raw - prev;
      prev = raw;
      write(i, hp * Math.exp(-t / decay) * (1 - Math.exp(-t / attack)));
    }
  } else if (type === 'tom') {
    const decay = inst.decay ?? 0.16, f0 = inst.freq ?? 140;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const f = f0 * (1 + 0.8 * Math.exp(-t / (decay * 0.4)));
      phase += f / sr;
      const v = Math.sin(2 * Math.PI * phase) * Math.exp(-t / decay) * (1 - Math.exp(-t / 0.002));
      write(i, v + (rng() * 2 - 1) * Math.exp(-t / 0.004) * 0.12);
    }
  } else if (type === 'clap') {
    const starts = [0, 0.011, 0.022];
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const raw = rng() * 2 - 1;
      const hp = raw - prev;
      prev = raw;
      let e = 0;
      for (const st of starts) {
        if (t >= st) e = Math.max(e, Math.exp(-(t - st) / 0.012));
      }
      if (t >= 0.03) e = Math.max(e, 0.55 * Math.exp(-(t - 0.03) / 0.085));
      write(i, hp * e);
    }
  } else if (type === 'crash') {
    const decay = inst.decay ?? 0.5;
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const raw = rng() * 2 - 1;
      const hp = raw - prev;
      prev = raw;
      lp += 0.35 * (raw - lp);
      write(i, (hp * 0.8 + lp * 0.35) * Math.exp(-t / decay) * (1 - Math.exp(-t / 0.004)));
    }
  } else if (type === 'anvil') {
    const f = inst.freq ?? 1050, decay = inst.decay ?? 0.05, idx = inst.index ?? 3;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * f * 2.76 * t);
      const v = Math.sin(2 * Math.PI * f * t + idx * Math.exp(-t / (decay * 0.8)) * mod) * Math.exp(-t / decay) * (1 - Math.exp(-t / 0.001));
      write(i, v);
    }
  }
}

function applyEcho(input, N, delay, feedback, mix, loop) {
  const out = new Float32Array(N);
  const y = new Float32Array(N);
  const fb = Math.max(0, Math.min(0.85, feedback));
  const d0 = Math.max(1, Math.min(N - 1, delay));
  const passes = loop ? 3 : 1;
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < N; i++) {
      let d = i - d0;
      if (d < 0) d = loop ? d + N : -1;
      y[i] = input[i] + fb * (d >= 0 ? y[d] : 0);
    }
  }
  for (let i = 0; i < N; i++) {
    let d = i - d0;
    if (d < 0) d = loop ? d + N : -1;
    out[i] = input[i] + mix * (d >= 0 ? y[d] : 0);
  }
  return out;
}

// Split a channel's note string into step tokens ("|" is a visual bar mark).
export function parseTokens(notes) {
  return String(notes ?? '').split(/\s+/).filter((t) => t && t !== '|');
}

// Render one score to mono float samples. Loop scores are rendered with
// wrap-around, so the last sample flows into the first sample exactly.
export function renderScore(score, instruments, opts = {}) {
  const sr = opts.sampleRate ?? 22050;
  const loop = opts.loop !== false;
  const stepsPerBeat = score.stepsPerBeat ?? 4;
  const beatsPerBar = score.beatsPerBar ?? 4;
  const stepsPerBar = stepsPerBeat * beatsPerBar;
  const totalSteps = Math.max(1, Math.round((score.bars ?? 8) * stepsPerBar));
  const stepSec = 60 / Math.max(30, score.bpm ?? 120) / stepsPerBeat;
  const loopN = Math.max(1, Math.round(totalSteps * stepSec * sr));
  const tailN = loop ? 0 : Math.round((opts.tailSeconds ?? 1.2) * sr);
  const N = loopN + tailN;
  const mix = new Float32Array(N);
  const rng = mulberry32(hashString(String(opts.seed ?? score.id ?? 'bearborne')));
  const posOfStep = (s) => Math.round((s * loopN) / totalSteps);
  const warnings = [];

  for (const ch of score.channels ?? []) {
    const inst = instruments[ch.inst];
    if (!inst) throw new Error(`Unknown instrument "${ch.inst}" in ${score.id}`);
    const tokens = parseTokens(ch.notes);
    if (tokens.length === 0) continue;
    if (tokens.length % stepsPerBar !== 0) {
      warnings.push(`${score.id}/${ch.inst}: ${tokens.length} steps is not a whole number of bars (${stepsPerBar})`);
    }
    const every = ch.everyBars ? Math.max(1, Math.floor(ch.everyBars)) * stepsPerBar : 0;
    if (every > 0 && tokens.length > every) {
      warnings.push(`${score.id}/${ch.inst}: everyBars ${ch.everyBars} is shorter than its ${tokens.length} steps`);
    }
    const offsetSteps = Math.round((ch.offsetBars ?? 0) * stepsPerBar);
    // Optional section window: fromBar (inclusive) and toBar (exclusive).
    const fromStep = ch.fromBar != null ? Math.max(0, Math.floor(ch.fromBar)) * stepsPerBar : 0;
    const toStep = ch.toBar != null ? Math.min(totalSteps, Math.ceil(ch.toBar)) * stepsPerBar : totalSteps;
    const tokenAt = (s) => {
      const local = s - fromStep;
      if (local < 0 || s >= toStep) return null;
      if (every > 0) {
        const pos = ((local - offsetSteps) % every + every) % every;
        return pos < tokens.length ? tokens[pos] : null;
      }
      return tokens[local % tokens.length];
    };
    const chOut = new Float32Array(N);
    const isDrum = DRUM_TYPES.has(inst.type);
    const gate = Math.min(1, Math.max(0.05, ch.gate ?? inst.gate ?? 0.9));
    const transpose = ch.transpose ?? 0;
    const detune = ch.detune ?? 0;
    if (isDrum) {
      for (let s = 0; s < totalSteps; s++) {
        const tok = tokenAt(s);
        if (tok === 'x' || tok === 'X') renderDrum(chOut, loop ? N : 0, posOfStep(s), inst, tok === 'X', sr, rng);
      }
    } else {
      for (let s = 0; s < totalSteps; s++) {
        const tok = tokenAt(s);
        if (!tok || tok === '-' || tok === '.') continue;
        const midi = noteMidi(tok);
        if (midi == null) {
          if (tok !== 'x' && tok !== 'X') warnings.push(`${score.id}/${ch.inst}: bad note "${tok}" at step ${s}`);
          continue;
        }
        let end = s + 1;
        while (end - s < totalSteps && tokenAt(end) === '-') end++;
        const gateSec = (end - s) * stepSec * gate;
        const freq = midiFreq(midi + transpose) * Math.pow(2, detune / 1200);
        renderTone(chOut, loop ? N : 0, posOfStep(s), gateSec, freq, inst, sr);
      }
    }
    const echo = ch.echo ?? score.echo ?? null;
    const chMix = echo && echo.mix > 0
      ? applyEcho(chOut, N, Math.round((echo.steps ?? 3) * (loopN / totalSteps)), echo.feedback ?? 0.3, echo.mix, loop)
      : chOut;
    const vol = ch.vol ?? 0.5;
    for (let i = 0; i < N; i++) mix[i] += chMix[i] * vol;
  }

  let peak = 0;
  for (let i = 0; i < N; i++) {
    const a = Math.abs(mix[i]);
    if (a > peak) peak = a;
  }
  let usedN = N;
  if (!loop) {
    let lastLoud = N - 1;
    while (lastLoud > 0 && Math.abs(mix[lastLoud]) < 0.004) lastLoud--;
    usedN = Math.min(N, lastLoud + 1 + Math.round(0.2 * sr));
  }
  const target = opts.peak ?? 0.86;
  const scale = peak > 1e-6 ? target / peak : 0;
  const samples = new Float32Array(usedN);
  let finalSq = 0;
  for (let i = 0; i < usedN; i++) {
    const v = Math.max(-1, Math.min(1, mix[i] * scale));
    samples[i] = v;
    finalSq += v * v;
  }
  let seam = 0, typicalStep = 1;
  if (loop && usedN > 2) {
    seam = Math.abs(samples[0] - samples[usedN - 1]);
    let acc = 0, cnt = 0;
    const stride = Math.max(1, Math.floor(usedN / 6000));
    for (let i = 1; i < usedN; i += stride) {
      acc += Math.abs(samples[i] - samples[i - 1]);
      cnt++;
    }
    typicalStep = cnt ? acc / cnt : 1;
  }
  return {
    samples, sampleRate: sr, loop, loopN, usedN,
    seconds: usedN / sr, loopSeconds: loopN / sr,
    rms: Math.sqrt(finalSq / Math.max(1, usedN)),
    seam, typicalStep, warnings
  };
}

// 16-bit mono PCM WAV file.
export function encodeWav(samples, sampleRate) {
  const dataBytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const dv = new DataView(buf);
  const str = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
  str(0, 'RIFF');
  dv.setUint32(4, 36 + dataBytes, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  str(36, 'data');
  dv.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    dv.setInt16(44 + i * 2, Math.round(s < 0 ? s * 32768 : s * 32767), true);
  }
  return new Uint8Array(buf);
}
