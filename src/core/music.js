// Step 9A music player. One Web Audio player for every track in
// data/music.json. Each track is a real audio file (assets/music/*.wav) and
// plays through an AudioBufferSource with loop = true, so loops have no gap
// and no click. The player fades between tracks, fades out for stage clear,
// game over, and the ending, follows the music volume setting, and can start
// a synchronized extra layer (final boss phase 2) on top of the current loop
// without restarting it.

function clamp01(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export class MusicSystem {
  constructor(settings, musicData = null) {
    const cfg = settings.audio ?? {};
    this.enabled = cfg.enabled !== false && cfg.musicEnabled !== false;
    this.master = Math.max(0, Number(cfg.musicMaster ?? 0.4));
    this.volume = clamp01(cfg.musicVolume ?? 0.6);
    this.ctx = null;
    this.masterGain = null;
    this.masterApplied = null;

    this.time = 0;            // logical clock, advances in update(dt)
    this.tracks = {};
    this.trackOrder = [];
    this.levelTracks = {};
    this.bossTracks = {};
    this.screenTracks = {};
    this.buffers = {};        // id -> decoded AudioBuffer
    this.raw = {};            // id -> ArrayBuffer while decoding
    this.loading = {};
    this.decoding = {};
    this.loadErrors = {};

    this.currentId = null;
    this.playing = false;
    this.voice = null;        // active main voice
    this.layer = null;        // active layer voice
    this.outgoing = [];       // voices fading out
    this.pending = null;      // { id, at, fadeIn } waiting for a fade-out
    this.last = null;
    this.events = [];
    this.unlockAttached = false;

    this.cfg = musicData?.player ?? {};
    this.setData(musicData);
    this.attachUnlock();
  }

  // ---------- data ----------

  setData(musicData) {
    this.tracks = {};
    this.trackOrder = [];
    this.levelTracks = { ...(musicData?.levelTracks ?? {}) };
    this.bossTracks = { ...(musicData?.bossTracks ?? {}) };
    this.screenTracks = { ...(musicData?.screenTracks ?? {}) };
    for (const [id, def] of Object.entries(musicData?.tracks ?? {})) {
      const loop = def.loop !== false;
      this.tracks[id] = {
        id,
        name: def.name ?? id,
        file: def.file ?? null,
        role: def.role ?? 'music',
        family: def.family ?? null,
        mood: def.mood ?? '',
        loop,
        seconds: Number(def.seconds ?? 0),
        loopSeconds: Number(def.loopSeconds ?? def.seconds ?? 0),
        layers: Array.isArray(def.layers) ? def.layers.map((l) => ({ ...l })) : [],
        layerFor: def.layerFor ?? null,
        gain: Number(def.gain ?? 1)
      };
      this.trackOrder.push(id);
    }
  }

  trackForLevel(levelId) {
    if (!levelId) return null;
    return this.levelTracks[levelId] ?? null;
  }

  trackForBoss(bossId) {
    if (!bossId) return null;
    return this.bossTracks[bossId] ?? null;
  }

  trackForScreen(screen) {
    if (!screen) return null;
    return this.screenTracks[screen] ?? null;
  }

  // Layer track for a boss track at a given phase, from the track's `layers`.
  layerFor(trackId, phase = 1) {
    const track = this.tracks[trackId];
    if (!track || !track.layers.length) return null;
    let found = null;
    for (const layer of track.layers) {
      if (phase >= (layer.fromPhase ?? 2)) found = layer.track;
    }
    return found && this.tracks[found] ? found : null;
  }

  layerMeta(layerId) {
    if (!this.currentId) return null;
    const main = this.tracks[this.currentId];
    return main?.layers.find((l) => l.track === layerId) ?? null;
  }

  // ---------- audio context and loading ----------

  attachUnlock() {
    if (this.unlockAttached || typeof window === 'undefined') return;
    this.unlockAttached = true;
    const unlock = () => this.unlock();
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('pointerdown', unlock, { passive: true });
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
    } catch {
      this.ctx = null;
      return null;
    }
    try {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterLevel();
      this.masterGain.connect(this.ctx.destination);
      this.masterApplied = this.masterLevel();
    } catch {
      this.masterGain = null;
    }
    if (typeof this.ctx.addEventListener === 'function') {
      this.ctx.addEventListener('statechange', () => this.startWaiting());
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        const p = ctx.resume();
        if (p && typeof p.then === 'function') p.then(() => this.startWaiting()).catch(() => {});
      } catch { /* audio is optional */ }
    }
    this.startWaiting();
    return ctx.state === 'running';
  }

  // Fetch and decode every track listed in data/music.json.
  async preload() {
    const jobs = this.trackOrder.map((id) => this.loadTrack(id));
    const results = await Promise.allSettled(jobs);
    this.startWaiting();
    return results.filter((r) => r.status === 'fulfilled' && r.value === true).length;
  }

  loadTrack(id) {
    if (this.loading[id]) return this.loading[id];
    const track = this.tracks[id];
    if (!track?.file) return Promise.resolve(false);
    if (this.buffers[id]) return Promise.resolve(true);
    if (typeof fetch !== 'function') return Promise.resolve(false);
    const job = (async () => {
      try {
        const res = await fetch(track.file, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.arrayBuffer();
        if (!raw || raw.byteLength <= 44) throw new Error('empty audio file');
        this.raw[id] = raw;
        const ok = await this.tryDecode(id);
        return ok;
      } catch (err) {
        this.loadErrors[id] = String(err?.message ?? err);
        return false;
      } finally {
        this.loading[id] = null;
      }
    })();
    this.loading[id] = job;
    return job;
  }

  tryDecode(id) {
    const ctx = this.ensureContext();
    if (!ctx || this.buffers[id] || !this.raw[id]) return Promise.resolve(Boolean(this.buffers[id]));
    if (this.decoding[id]) return this.decoding[id];
    const job = new Promise((resolve) => {
      let done = false;
      const ok = (buf) => {
        if (done) return;
        done = true;
        this.buffers[id] = buf;
        if (this.tracks[id] && buf?.duration) this.tracks[id].loopSeconds = buf.duration;
        resolve(true);
      };
      const fail = (err) => {
        if (done) return;
        done = true;
        this.loadErrors[id] = `decode: ${err?.message ?? err}`;
        resolve(false);
      };
      try {
        const copy = this.raw[id].slice(0);
        const res = ctx.decodeAudioData(copy, ok, fail);
        if (res && typeof res.then === 'function') res.then(ok, fail);
      } catch (err) {
        fail(err);
      }
    });
    this.decoding[id] = job;
    return job;
  }

  // ---------- volume ----------

  masterLevel() {
    return this.enabled ? this.master * this.volume : 0;
  }

  applyMasterGain() {
    if (!this.masterGain) return;
    const level = this.masterLevel();
    if (level === this.masterApplied) return;
    this.masterApplied = level;
    try {
      this.masterGain.gain.value = level;
    } catch { /* audio is optional */ }
  }

  setVolume(frac) {
    this.volume = clamp01(frac);
    this.applyMasterGain();
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    this.applyMasterGain();
  }

  // ---------- voices ----------

  createVoice(role, id, { offset = 0, fadeIn = 0, level = 1 } = {}) {
    const track = this.tracks[id];
    const dur = Math.max(0.001, this.buffers[id]?.duration ?? track.loopSeconds ?? track.seconds ?? 1);
    const loop = track.loop;
    let off = Number.isFinite(offset) ? offset : 0;
    if (loop) off = ((off % dur) + dur) % dur;
    else off = Math.max(0, Math.min(dur, off));
    const fade = Math.max(0, Number(fadeIn) || 0);
    return {
      role, id, track, loop, level: Math.max(0, Number(level) || 1),
      node: null, gain: null,
      waiting: false,
      offset: off,
      startCtx: null,
      startLogical: null,
      fadeInTotal: fade,
      fadeInLeft: fade,
      gainNow: fade > 0 ? 0 : 1,
      fadeOutTotal: 0,
      fadeOutLeft: 0,
      fadeFrom: 1,
      fading: false,
      ended: false,
      done: false
    };
  }

  applyVoiceGain(v) {
    if (!v.gain) return;
    try {
      v.gain.gain.value = v.gainNow * v.level;
    } catch { /* audio is optional */ }
  }

  // Start the audio node for a voice once the context runs and the file is
  // decoded. Until then the voice stays logical (state still reports it).
  tryStart(v) {
    if (!v || v.node || v.done) return false;
    const ctx = this.ctx;
    const buffer = this.buffers[v.id];
    if (!ctx || !buffer) { v.waiting = true; return false; }
    if (ctx.state !== 'running') { v.waiting = true; return false; }
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const dur = buffer.duration;
      if (v.loop) {
        src.loop = true;
        src.loopStart = 0;
        src.loopEnd = dur;
      }
      const gain = ctx.createGain();
      gain.gain.value = v.gainNow * v.level;
      src.connect(gain);
      if (this.masterGain) gain.connect(this.masterGain);
      else gain.connect(ctx.destination);
      const startAt = ctx.currentTime + 0.015;
      const off = v.loop ? v.offset % dur : Math.min(v.offset, Math.max(0, dur - 0.001));
      src.start(startAt, Math.max(0, off));
      src.onended = () => { if (v.node === src) v.nodeEnded = true; };
      v.node = src;
      v.gain = gain;
      v.waiting = false;
      v.startCtx = startAt;
      v.startLogical = this.time;
      return true;
    } catch {
      v.waiting = true;
      return false;
    }
  }

  startWaiting() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.voice?.waiting) this.tryStart(this.voice);
    if (this.layer?.waiting) this.tryStart(this.layer);
  }

  disposeVoice(v) {
    if (!v || v.done) return;
    v.done = true;
    v.fading = false;
    if (v.node) {
      try { v.node.onended = null; v.node.stop(); } catch { /* already stopped */ }
      try { v.node.disconnect(); } catch { /* ignore */ }
      try { v.gain?.disconnect(); } catch { /* ignore */ }
    }
    v.node = null;
    v.gain = null;
    const i = this.outgoing.indexOf(v);
    if (i >= 0) this.outgoing.splice(i, 1);
    if (this.voice === v) this.voice = null;
    if (this.layer === v) this.layer = null;
  }

  fadeOutVoice(v, seconds) {
    if (!v || v.done) return;
    const sec = Math.max(0, Number(seconds) || 0);
    if (sec <= 0) { this.disposeVoice(v); return; }
    if (v.fading) return;
    v.fading = true;
    v.fadeFrom = v.gainNow;
    v.fadeOutTotal = sec;
    v.fadeOutLeft = sec;
    if (this.voice === v) this.voice = null;
    if (this.layer === v) this.layer = null;
    if (!this.outgoing.includes(v)) this.outgoing.push(v);
  }

  // Seconds into the current loop (or file) for a voice. The game clock steps
  // with real time during play and with debug stepping in tests, so the layer
  // start position and non-loop endings stay in step with the audio start.
  positionOf(v) {
    if (!v) return 0;
    const dur = v.track.loopSeconds || v.track.seconds || 1;
    if (v.startLogical == null || v.waiting) return Math.max(0, v.offset);
    const elapsed = Math.max(0, this.time - v.startLogical);
    return v.loop ? (v.offset + elapsed) % dur : Math.min(dur, v.offset + elapsed);
  }

  position() {
    return this.positionOf(this.voice);
  }

  // ---------- track changes ----------

  record(event) {
    this.events.push(event);
    if (this.events.length > 24) this.events.shift();
  }

  // Play a track. The current track fades out over `fade` seconds while the
  // new one fades in. With `afterFade`, the old track fades out fully first
  // and the new track starts after the fade (used for game over and ending).
  play(id, opts = {}) {
    const track = this.tracks[id];
    if (!track) return false;
    if (this.currentId === id && !opts.restart) {
      if (this.voice || (this.pending && this.pending.id === id)) return true;
    }
    const crossfade = Math.max(0, Number(opts.fade ?? this.cfg.crossfadeSeconds ?? 0.45));
    const fadeIn = Math.max(0, Number(opts.fadeIn ?? (Number.isFinite(opts.afterFade) ? this.cfg.fadeInSeconds ?? 0.35 : crossfade)));
    const afterFade = Number.isFinite(opts.afterFade) ? Math.max(0, opts.afterFade) : null;
    const prevId = this.currentId;
    this.pending = null;

    if (this.voice) {
      const out = afterFade != null ? afterFade : crossfade;
      this.fadeOutVoice(this.voice, out);
      if (out > 0) this.record({ event: 'fade-out', track: prevId, seconds: out });
    }
    if (this.layer) {
      this.fadeOutVoice(this.layer, Math.min(crossfade || 0.25, 0.4));
      this.record({ event: 'layer-off', track: this.layer.id });
    }
    this.layer = null;

    if (afterFade != null && afterFade > 0 && this.outgoing.length > 0) {
      this.pending = { id, at: this.time + afterFade, fadeIn };
      this.currentId = null;
      this.playing = false;
      this.last = { event: 'queued', track: id, afterFade };
      this.record({ event: 'queued', track: id, afterFade });
      return true;
    }
    this.startMain(id, { fadeIn, offset: 0 });
    return true;
  }

  startMain(id, { fadeIn = 0, offset = 0 } = {}) {
    const voice = this.createVoice('main', id, { offset, fadeIn, level: 1 });
    this.voice = voice;
    this.currentId = id;
    this.playing = true;
    this.last = { event: 'play', track: id };
    this.record({ event: 'play', track: id, fade: fadeIn });
    this.tryStart(voice);
    return voice;
  }

  // Fade the current music out and stop. Used when the boss falls and as a
  // general stop. A second call while already silent does nothing.
  fadeOut(seconds = this.cfg.fadeOutSeconds ?? 0.6) {
    const sec = Math.max(0, Number(seconds) || 0);
    // Nothing playing or fading: keep the last real event as it is.
    if (!this.pending && !this.voice && !this.layer && this.currentId === null && !this.playing) return false;
    let changed = false;
    const prevId = this.currentId;
    if (this.pending) {
      this.pending = null;
      changed = true;
    }
    const hasVoice = Boolean(this.voice || this.layer);
    if (this.voice) {
      this.fadeOutVoice(this.voice, sec);
      changed = true;
    }
    if (this.layer) {
      this.record({ event: 'layer-off', track: this.layer.id });
      this.fadeOutVoice(this.layer, sec);
      this.layer = null;
      changed = true;
    }
    if (this.currentId !== null || this.playing) changed = true;
    this.currentId = null;
    this.playing = false;
    this.last = { event: 'fade-out', track: prevId, seconds: sec };
    if (hasVoice || prevId) this.record({ event: 'fade-out', track: prevId, seconds: sec });
    return changed;
  }

  stop() {
    if (this.voice) this.disposeVoice(this.voice);
    if (this.layer) this.disposeVoice(this.layer);
    for (const v of [...this.outgoing]) this.disposeVoice(v);
    this.outgoing = [];
    this.voice = null;
    this.layer = null;
    this.pending = null;
    this.currentId = null;
    this.playing = false;
    this.last = { event: 'stop' };
    this.record({ event: 'stop' });
    return true;
  }

  // ---------- layer (final boss phase 2) ----------

  setLayer(id, opts = {}) {
    const track = this.tracks[id];
    if (!track || !this.voice) return false;
    if (this.layer && this.layer.id === id && !this.layer.fading) return true;
    if (track.layerFor && track.layerFor !== this.currentId) return false;
    const meta = this.layerMeta(id);
    const fade = Math.max(0, Number(opts.fade ?? meta?.fadeSeconds ?? this.cfg.layerFadeSeconds ?? 0.25));
    if (this.layer) {
      this.fadeOutVoice(this.layer, fade);
      this.layer = null;
    }
    // Start at the main voice's current loop position so both stay in sync.
    const pos = this.positionOf(this.voice);
    const voice = this.createVoice('layer', id, {
      offset: pos,
      fadeIn: fade,
      level: meta?.gain ?? track.gain ?? 1
    });
    this.layer = voice;
    this.last = { event: 'layer-on', track: id };
    this.record({ event: 'layer-on', track: id, at: +pos.toFixed(3) });
    this.tryStart(voice);
    return true;
  }

  clearLayer(fade = null) {
    if (!this.layer) return false;
    const sec = fade == null ? Math.max(0, Number(this.cfg.layerFadeSeconds ?? 0.25)) : Math.max(0, Number(fade) || 0);
    this.record({ event: 'layer-off', track: this.layer.id });
    this.fadeOutVoice(this.layer, sec);
    this.layer = null;
    return true;
  }

  // ---------- per-tick update ----------

  // Advance the logical clock, fades, and queued starts. The audio gains are
  // written straight to the gain nodes so both audio and state stay in step.
  update(dt) {
    const step = Math.max(0, Number(dt) || 0);
    this.time += step;

    if (this.pending && this.time >= this.pending.at) {
      const p = this.pending;
      this.pending = null;
      this.startMain(p.id, { fadeIn: p.fadeIn, offset: 0 });
    }

    for (const v of [...this.outgoing]) {
      v.fadeOutLeft = Math.max(0, v.fadeOutLeft - step);
      const k = v.fadeOutTotal > 0 ? v.fadeOutLeft / v.fadeOutTotal : 0;
      v.gainNow = v.fadeFrom * k;
      if (v.fadeOutLeft <= 0) {
        this.disposeVoice(v);
        continue;
      }
      this.applyVoiceGain(v);
    }

    const active = [this.voice, this.layer];
    for (const v of active) {
      if (!v || v.done) continue;
      if (v.fadeInLeft > 0) {
        v.fadeInLeft = Math.max(0, v.fadeInLeft - step);
        v.gainNow = v.fadeInTotal > 0 ? 1 - v.fadeInLeft / v.fadeInTotal : 1;
      } else {
        v.gainNow = 1;
      }
      if (v.waiting) this.tryStart(v);
      if (v.done) continue;
      this.applyVoiceGain(v);
      if (!v.loop && this.positionOf(v) >= (v.track.loopSeconds || v.track.seconds || 0) - 0.001) {
        const wasMain = v === this.voice;
        const wasLayer = v === this.layer;
        this.disposeVoice(v);
        if (wasMain) {
          this.currentId = null;
          this.playing = false;
          this.last = { event: 'ended', track: v.id };
          this.record({ event: 'ended', track: v.id });
        }
        if (wasLayer) this.layer = null;
      }
    }

    this.applyMasterGain();
  }

  // ---------- state ----------

  currentTrack() {
    return this.currentId ? this.tracks[this.currentId] ?? null : null;
  }

  debugState() {
    const t = this.currentTrack();
    const pos = this.voice ? this.positionOf(this.voice) : 0;
    return {
      engine: 'files',
      track: this.currentId,
      name: t?.name ?? null,
      file: t?.file ?? null,
      loop: t ? t.loop : null,
      playing: Boolean(this.playing && this.enabled),
      state: this.pending ? 'queued' : (this.voice ? (this.voice.waiting ? 'waiting' : 'playing') : (this.outgoing.length ? 'fading-out' : 'stopped')),
      volume: this.volume,
      master: this.master,
      gain: this.masterLevel(),
      position: +pos.toFixed(2),
      duration: t ? +(this.buffers[t.id]?.duration ?? t.loopSeconds ?? t.seconds ?? 0).toFixed(2) : 0,
      fade: {
        outgoing: this.outgoing.length,
        pending: this.pending ? { id: this.pending.id, in: +Math.max(0, this.pending.at - this.time).toFixed(2) } : null
      },
      layer: this.layer ? {
        track: this.layer.id,
        active: !this.layer.waiting,
        position: +this.positionOf(this.layer).toFixed(2),
        gain: +(this.layer.gainNow * this.layer.level).toFixed(2)
      } : null,
      context: this.ctx ? this.ctx.state : 'none',
      loaded: Object.keys(this.buffers).length,
      total: this.trackOrder.length,
      loadErrors: { ...this.loadErrors },
      levels: { ...this.levelTracks },
      bosses: { ...this.bossTracks },
      files: this.trackOrder.map((id) => ({ id, name: this.tracks[id].name, file: this.tracks[id].file })),
      tracks: [...this.trackOrder],
      last: this.last,
      events: this.events.slice(-14)
    };
  }
}
