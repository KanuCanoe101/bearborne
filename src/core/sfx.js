// Step 9B sound effect player. One Web Audio player for every sound in
// data/sfx.json. Each sound is a real audio file (assets/sfx/*.wav). The
// player shares the game's AudioContext with the music system, follows the
// Sound volume option, limits fast repeats with per-sound throttle and voice
// caps, and plays a live rising tone while J is held for a charge.

function clamp01(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export class Sfx {
  constructor(settings, sfxData = null, opts = {}) {
    const cfg = settings.audio ?? {};
    this.enabled = cfg.enabled !== false && cfg.sfxEnabled !== false;
    this.master = Math.max(0, Number(cfg.sfxMaster ?? 0.5));
    this.volume = clamp01(cfg.sfxVolume ?? 0.8);
    this.music = opts.music ?? null;
    this.ctx = null;
    this.masterGain = null;
    this.masterApplied = null;

    this.time = 0;             // logical clock, advances in update(dt)
    this.sounds = {};
    this.soundOrder = [];
    this.buffers = {};         // id -> decoded AudioBuffer
    this.raw = {};             // id -> ArrayBuffer while decoding
    this.loading = {};
    this.decoding = {};
    this.loadErrors = {};

    this.cfg = { throttleSeconds: 0.04, maxVoices: 4, voiceCap: 20 };
    this.powerSuffix = {};
    this.barrierSounds = {};
    this.bossTells = {};
    this.gadgetSounds = {};
    this.chargeTone = {};
    this.enemyTells = {};
    this.enemyTellsByType = {};
    this.enemyShotFamilies = {};
    this.defaultEnemyTell = 'enemyTellShot';
    this.defaultEnemyShot = 'enemyShot';
    this.setData(sfxData);

    this.lastPlayedAt = {};
    this.voices = [];
    this.chargeVoice = null;
    this.chargePower = null;
    this.counts = {};
    this.dropped = {};
    this.suppressed = 0;
    this.events = [];
    this.last = null;
    this.unlockAttached = false;
    this.attachUnlock();
  }

  // ---------- data ----------

  setData(sfxData) {
    const data = sfxData ?? {};
    this.cfg = {
      throttleSeconds: Math.max(0, Number(data.throttleSeconds ?? 0.04)),
      maxVoices: Math.max(1, Number(data.maxVoices ?? 4)),
      voiceCap: Math.max(4, Number(data.voiceCap ?? 20))
    };
    this.sounds = {};
    this.soundOrder = [];
    for (const [id, def] of Object.entries(data.sounds ?? {})) {
      if (!def || typeof def !== 'object') continue;
      this.sounds[id] = {
        id,
        name: def.name ?? id,
        file: def.file ?? `assets/sfx/${id}.wav`,
        category: def.category ?? 'misc',
        volume: Math.max(0, Number(def.volume ?? 0.7)),
        throttle: Math.max(0, Number(def.throttle ?? this.cfg.throttleSeconds)),
        maxVoices: Math.max(1, Number(def.maxVoices ?? this.cfg.maxVoices)),
        seconds: Number(def.seconds ?? 0)
      };
      this.soundOrder.push(id);
    }
    this.powerSuffix = { ...(data.powerSuffix ?? {}) };
    this.barrierSounds = { ...(data.barrierSounds ?? {}) };
    this.bossTells = { ...(data.bossTells ?? {}) };
    this.gadgetSounds = { ...(data.gadgetSounds ?? {}) };
    this.chargeTone = { ...(data.chargeTone ?? {}) };
    this.enemyTells = { ...(data.enemyTells ?? {}) };
    this.enemyShotFamilies = { ...(data.enemyShotFamilies ?? {}) };
    this.defaultEnemyTell = data.defaultEnemyTell ?? 'enemyTellShot';
    this.defaultEnemyShot = data.defaultEnemyShot ?? 'enemyShot';
    this.enemyTellsByType = {};
    for (const [tellId, types] of Object.entries(this.enemyTells)) {
      if (!Array.isArray(types)) continue;
      for (const type of types) this.enemyTellsByType[type] = tellId;
    }
  }

  soundForBarrier(type, power) {
    const map = this.barrierSounds[type];
    if (!map) return null;
    return map[power] ?? map.default ?? null;
  }

  soundForBossTell(patternType) {
    if (!patternType) return null;
    return this.bossTells[patternType] ?? null;
  }

  soundForEnemyTell(enemyType) {
    return this.enemyTellsByType[enemyType] ?? this.defaultEnemyTell;
  }

  soundForEnemyShot(enemyType) {
    for (const [familyId, types] of Object.entries(this.enemyShotFamilies)) {
      if (Array.isArray(types) && types.includes(enemyType) && this.sounds[familyId]) return familyId;
    }
    return this.defaultEnemyShot;
  }

  soundForGadget(type) {
    return this.gadgetSounds[type] ?? null;
  }

  wallSoundFor(powerKey) {
    const suffix = this.powerSuffix[powerKey];
    if (suffix && this.sounds[`shotWall${suffix}`]) return `shotWall${suffix}`;
    return null;
  }

  // ---------- audio context (shared with the music player) ----------

  attachUnlock() {
    if (this.unlockAttached || typeof window === 'undefined') return;
    this.unlockAttached = true;
    const unlock = () => this.unlock();
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('pointerdown', unlock, { passive: true });
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    let ctx = null;
    try { ctx = this.music?.ensureContext?.() ?? null; } catch { ctx = null; }
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try { ctx = new AC(); } catch { ctx = null; }
      }
    }
    if (!ctx) return null;
    this.ctx = ctx;
    try {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.masterLevel();
      this.masterGain.connect(ctx.destination);
      this.masterApplied = this.masterLevel();
    } catch {
      this.masterGain = null;
    }
    return ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch { /* audio is optional */ }
    }
    return ctx.state === 'running';
  }

  // Fetch and decode every sound listed in data/sfx.json.
  async preload() {
    this.ensureContext();
    const jobs = this.soundOrder.map((id) => this.loadSound(id));
    const results = await Promise.allSettled(jobs);
    return results.filter((r) => r.status === 'fulfilled' && r.value === true).length;
  }

  loadSound(id) {
    if (this.loading[id]) return this.loading[id];
    const sound = this.sounds[id];
    if (!sound?.file) return Promise.resolve(false);
    if (this.buffers[id]) return Promise.resolve(true);
    if (typeof fetch !== 'function') return Promise.resolve(false);
    const job = (async () => {
      try {
        const res = await fetch(sound.file, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.arrayBuffer();
        if (!raw || raw.byteLength <= 44) throw new Error('empty audio file');
        this.raw[id] = raw;
        return await this.tryDecode(id);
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

  update(dt) {
    this.time += Math.max(0, Number(dt) || 0);
    if (this.voices.length) this.pruneVoices();
  }

  // ---------- playback ----------

  resolveId(event, character = null) {
    if (!event) return null;
    const fromChar = character?.sounds?.[event];
    if (typeof fromChar === 'string' && this.sounds[fromChar]) return fromChar;
    if (typeof event === 'string' && this.sounds[event]) return event;
    return null;
  }

  record(rec) {
    this.events.push(rec);
    if (this.events.length > 80) this.events.shift();
  }

  // A voice ends when the source reports it ended, or when its clip length has
  // passed on the game clock. The clock fallback keeps voice caps working even
  // if the browser pauses "ended" events in a hidden tab.
  pruneVoices() {
    this.voices = this.voices.filter((v) => v.active && this.time < v.until);
  }

  // Play a sound by event name (character sounds win over the shared library),
  // by raw sound id, or with opts.id. Fast repeats of the same sound are
  // dropped by its throttle; too many copies are dropped by maxVoices.
  play(event, character = null, opts = {}) {
    const id = opts.id ?? this.resolveId(event, character);
    const sound = id ? this.sounds[id] : null;
    const now = this.time;
    const rec = { at: +now.toFixed(3), event, id: id ?? null, characterId: character?.id ?? null, result: 'missing' };
    this.last = rec;
    if (!id || !sound) {
      this.record(rec);
      return false;
    }
    if (!this.enabled) {
      rec.result = 'off';
      this.record(rec);
      return false;
    }
    const throttle = opts.throttle != null ? Math.max(0, Number(opts.throttle)) : sound.throttle;
    const lastAt = this.lastPlayedAt[id];
    if (lastAt != null && now - lastAt < throttle - 1e-6) {
      rec.result = 'throttled';
      this.dropped[id] = (this.dropped[id] ?? 0) + 1;
      this.suppressed++;
      return false;
    }
    const ctx = this.ensureContext();
    const buffer = this.buffers[id];
    if (!ctx || !buffer || ctx.state !== 'running') {
      rec.result = !ctx || !buffer ? 'loading' : 'waiting';
      this.lastPlayedAt[id] = now;
      this.record(rec);
      return false;
    }
    this.pruneVoices();
    const same = this.voices.reduce((n, v) => n + (v.id === id ? 1 : 0), 0);
    if (same >= sound.maxVoices || this.voices.length >= this.cfg.voiceCap) {
      rec.result = 'capped';
      this.dropped[id] = (this.dropped[id] ?? 0) + 1;
      this.suppressed++;
      return false;
    }
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, (opts.volume ?? 1) * sound.volume);
      src.connect(gain);
      gain.connect(this.masterGain ?? ctx.destination);
      const voice = { id, node: src, gain, active: true, until: now + buffer.duration + 0.05 };
      src.onended = () => { voice.active = false; };
      src.start(ctx.currentTime);
      this.voices.push(voice);
      this.lastPlayedAt[id] = now;
      this.counts[id] = (this.counts[id] ?? 0) + 1;
      rec.result = 'played';
      this.record(rec);
      return true;
    } catch {
      rec.result = 'error';
      this.record(rec);
      return false;
    }
  }

  // ---------- live charge tone ----------

  // Rising tone while J is held. The cue files chargeCue1/chargeCue2 mark
  // charge level 1 and full charge on top of this.
  chargeStart(character = null) {
    const powerKey = character?.powerKey ?? 'lightning';
    this.chargeStop();
    const spec = this.chargeTone[powerKey] ?? null;
    const rec = { at: +this.time.toFixed(3), event: 'chargeStart', id: `chargeTone:${powerKey}`, characterId: character?.id ?? null, result: 'missing' };
    this.last = rec;
    const ctx = this.enabled ? this.ensureContext() : null;
    if (!this.enabled || !ctx || !spec || ctx.state !== 'running') {
      rec.result = !this.enabled ? 'off' : (!ctx || !spec ? 'missing' : 'waiting');
      this.record(rec);
      return false;
    }
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.wave ?? 'sawtooth';
      const now = ctx.currentTime;
      const dur = Math.max(0.05, Number(spec.dur ?? 0.85));
      const f0 = Math.max(20, Number(spec.f0 ?? 170));
      const f1 = Math.max(f0 + 1, Number(spec.f1 ?? 560));
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
      const peak = Math.max(0.0002, this.masterLevel() * Number(spec.volume ?? 0.32));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.05);
      osc.connect(gain);
      gain.connect(this.masterGain ?? ctx.destination);
      osc.start(now);
      this.chargeVoice = { osc, gain };
      this.chargePower = powerKey;
      rec.id = 'chargeTone';
      rec.result = 'played';
      this.counts[rec.id] = (this.counts[rec.id] ?? 0) + 1;
      this.record(rec);
      return true;
    } catch {
      rec.result = 'error';
      this.record(rec);
      return false;
    }
  }

  chargeStop() {
    const v = this.chargeVoice;
    if (!v) return false;
    this.chargeVoice = null;
    this.chargePower = null;
    try {
      const now = this.ctx ? this.ctx.currentTime : 0;
      const g = v.gain?.gain;
      if (g) {
        const level = Math.max(0.0001, Number(g.value) || 0.0001);
        if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(now);
        g.setValueAtTime(level, now);
        if (typeof g.exponentialRampToValueAtTime === 'function') g.exponentialRampToValueAtTime(0.0001, now + 0.03);
      }
      v.osc.stop(now + 0.05);
    } catch { /* the voice may already be stopped */ }
    return true;
  }

  // ---------- debug ----------

  debugState() {
    const byCategory = {};
    for (const id of this.soundOrder) {
      const c = this.sounds[id].category;
      byCategory[c] = (byCategory[c] ?? 0) + 1;
    }
    return {
      engine: 'files',
      enabled: this.enabled,
      master: this.master,
      sfxVolume: this.volume,
      volume: +this.masterLevel().toFixed(4),
      gain: +(this.masterGain ? this.masterGain.gain.value : 0).toFixed(4),
      context: this.ctx ? this.ctx.state : 'none',
      loaded: Object.keys(this.buffers).length,
      total: this.soundOrder.length,
      loadErrors: { ...this.loadErrors },
      byCategory,
      counts: { ...this.counts },
      dropped: { ...this.dropped },
      suppressed: this.suppressed,
      playing: (this.pruneVoices(), this.voices.length),
      charging: Boolean(this.chargeVoice),
      chargePower: this.chargePower,
      last: this.last,
      events: this.events.slice(-14),
      files: this.soundOrder.map((id) => ({
        id,
        name: this.sounds[id].name,
        file: this.sounds[id].file,
        category: this.sounds[id].category,
        seconds: this.sounds[id].seconds
      }))
    };
  }
}
