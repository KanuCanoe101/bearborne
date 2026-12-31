// Save data for Step 7: three save files plus player options, stored as JSON
// in localStorage. A save file holds cleared levels, beaten bosses, unlocked
// sisters (Kanu is always unlocked), collected rainbow gems (one per world),
// and a snapshot of the player's settings.

const STARTING_SISTER = 'kanu';
const DEFAULT_OPTIONS = { musicVolume: 0.6, sfxVolume: 0.8, pixelScale: 'auto', mazeMap: true };

function clamp01(n) {
  return Math.max(0, Math.min(1, n));
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); }
  };
}

function browserStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = '__bearborne_storage_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

function uniqueList(value, allowed = null) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item) continue;
    if (allowed && !allowed.includes(item)) continue;
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

export class SaveSystem {
  constructor(settings, { storage = null, gemIds = ['w1', 'w2', 'w3'], sisterIds = ['cinder', 'lumi', 'posey'], bossSisters = {}, scales = null } = {}) {
    const cfg = settings.saving ?? {};
    this.prefix = cfg.storagePrefix ?? 'bearborne.step7';
    this.slotCount = Math.max(1, Number(cfg.slotCount ?? 3));
    this.version = Number(cfg.version ?? 1);
    this.gemIds = [...gemIds];
    this.sisterIds = [...sisterIds];
    this.bossSisters = { ...bossSisters };
    this.scales = scales ?? cfg.optionSteps?.scales ?? ['auto', 1, 2, 3, 4, 5, 6];
    this.volumeStep = Number(cfg.optionSteps?.volume ?? 5) / 100;

    const persistent = storage ?? browserStorage();
    this.storage = persistent ?? memoryStorage();
    this.persistent = Boolean(persistent);

    this.options = {
      musicVolume: clamp01(Number(settings.audio?.musicVolume ?? DEFAULT_OPTIONS.musicVolume)),
      sfxVolume: clamp01(Number(settings.audio?.sfxVolume ?? DEFAULT_OPTIONS.sfxVolume)),
      pixelScale: settings.video?.pixelScale ?? DEFAULT_OPTIONS.pixelScale,
      mazeMap: DEFAULT_OPTIONS.mazeMap
    };
    if (!this.scales.includes(this.options.pixelScale)) this.options.pixelScale = 'auto';

    this.slots = new Array(this.slotCount).fill(null);
    this.currentSlot = null;
    this.lastAction = null;
    this.load();
  }

  keys() {
    return {
      slots: `${this.prefix}.slots`,
      options: `${this.prefix}.options`,
      current: `${this.prefix}.current`
    };
  }

  read(key, fallback) {
    try {
      const raw = this.storage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  write(key, value) {
    try {
      this.storage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  load() {
    const rawSlots = this.read(this.keys().slots, null);
    this.slots = new Array(this.slotCount).fill(null);
    if (Array.isArray(rawSlots)) {
      for (let i = 0; i < this.slotCount; i++) this.slots[i] = this.normalizeSlot(rawSlots[i]);
    }
    const rawOptions = this.read(this.keys().options, null);
    if (rawOptions && typeof rawOptions === 'object') {
      if (Number.isFinite(rawOptions.musicVolume)) this.options.musicVolume = clamp01(rawOptions.musicVolume);
      if (Number.isFinite(rawOptions.sfxVolume)) this.options.sfxVolume = clamp01(rawOptions.sfxVolume);
      if (this.scales.includes(rawOptions.pixelScale)) this.options.pixelScale = rawOptions.pixelScale;
      if (typeof rawOptions.mazeMap === 'boolean') this.options.mazeMap = rawOptions.mazeMap;
    }
    const cur = this.read(this.keys().current, null);
    if (Number.isInteger(cur) && cur >= 0 && cur < this.slotCount && this.slots[cur]) {
      this.currentSlot = cur;
    } else {
      this.currentSlot = this.findLastUsed();
    }
  }

  saveSlots() {
    return this.write(this.keys().slots, this.slots);
  }

  saveOptions() {
    return this.write(this.keys().options, this.options);
  }

  saveCurrent() {
    return this.write(this.keys().current, this.currentSlot);
  }

  findLastUsed() {
    let best = null;
    let bestTime = -1;
    for (let i = 0; i < this.slotCount; i++) {
      const slot = this.slots[i];
      if (slot && (slot.updatedAt ?? 0) > bestTime) {
        best = i;
        bestTime = slot.updatedAt ?? 0;
      }
    }
    return best;
  }

  newProgress() {
    const now = Date.now();
    return {
      version: this.version,
      createdAt: now,
      updatedAt: now,
      clearedLevels: [],
      beatenBosses: [],
      unlockedSisters: [STARTING_SISTER],
      gems: [],
      completed: false,
      completedAt: null,
      settings: { ...this.options }
    };
  }

  // Clean a loaded or written save: keep only known ids, drop duplicates, and
  // always make sure Kanu is unlocked and boss victories unlock their sisters.
  normalizeSlot(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const now = Date.now();
    const slot = {
      version: this.version,
      createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
      updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
      clearedLevels: uniqueList(raw.clearedLevels),
      beatenBosses: uniqueList(raw.beatenBosses),
      unlockedSisters: uniqueList(raw.unlockedSisters),
      gems: uniqueList(raw.gems, this.gemIds).slice(0, this.gemIds.length),
      completed: Boolean(raw.completed),
      completedAt: Number.isFinite(raw.completedAt) ? raw.completedAt : null,
      settings: { ...this.options }
    };
    if (raw.settings && typeof raw.settings === 'object') {
      if (Number.isFinite(raw.settings.musicVolume)) slot.settings.musicVolume = clamp01(raw.settings.musicVolume);
      if (Number.isFinite(raw.settings.sfxVolume)) slot.settings.sfxVolume = clamp01(raw.settings.sfxVolume);
      if (this.scales.includes(raw.settings.pixelScale)) slot.settings.pixelScale = raw.settings.pixelScale;
      if (typeof raw.settings.mazeMap === 'boolean') slot.settings.mazeMap = raw.settings.mazeMap;
    }
    return this.applyRules(slot);
  }

  // Keep unlocked sisters in step with beaten bosses, and keep Kanu unlocked.
  applyRules(slot) {
    if (!slot) return slot;
    const unlocked = new Set([STARTING_SISTER]);
    for (const id of slot.unlockedSisters) {
      if (id === STARTING_SISTER || this.sisterIds.includes(id)) unlocked.add(id);
    }
    for (const bossId of slot.beatenBosses) {
      const sister = this.bossSisters[bossId];
      if (sister) unlocked.add(sister);
    }
    const ordered = [STARTING_SISTER, ...this.sisterIds.filter((id) => unlocked.has(id))];
    slot.unlockedSisters = ordered;
    return slot;
  }

  hasAnySave() {
    return this.slots.some((slot) => Boolean(slot));
  }

  saveCount() {
    return this.slots.filter(Boolean).length;
  }

  getSlot(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.slotCount) return null;
    return this.slots[index];
  }

  setCurrentSlot(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.slotCount) return false;
    this.currentSlot = index;
    this.saveCurrent();
    return true;
  }

  currentProgress() {
    return this.currentSlot == null ? null : this.getSlot(this.currentSlot);
  }

  // Write a save file. Settings travel with the save.
  writeSlot(index, progress, { touch = true } = {}) {
    if (!Number.isInteger(index) || index < 0 || index >= this.slotCount || !progress) return null;
    if (touch) progress.updatedAt = Date.now();
    progress.version = this.version;
    progress.settings = { ...this.options };
    const clean = this.normalizeSlot(progress);
    this.slots[index] = clean;
    this.currentSlot = index;
    this.saveSlots();
    this.saveCurrent();
    return clean;
  }

  deleteSlot(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.slotCount) return false;
    this.slots[index] = null;
    if (this.currentSlot === index) this.currentSlot = this.findLastUsed();
    this.saveSlots();
    this.saveCurrent();
    this.lastAction = { event: 'delete', slot: index };
    return true;
  }

  eraseAll() {
    this.slots = new Array(this.slotCount).fill(null);
    this.currentSlot = null;
    this.saveSlots();
    this.saveCurrent();
    this.lastAction = { event: 'erase-all' };
  }

  // ---------- progress helpers (mutate a progress object) ----------

  addClearedLevel(progress, levelId) {
    if (!progress || !levelId) return false;
    if (progress.clearedLevels.includes(levelId)) return false;
    progress.clearedLevels.push(levelId);
    return true;
  }

  addBeatenBoss(progress, bossId, { sister = null, levelId = null } = {}) {
    if (!progress || !bossId) return false;
    let changed = false;
    if (!progress.beatenBosses.includes(bossId)) {
      progress.beatenBosses.push(bossId);
      changed = true;
    }
    const freed = sister ?? this.bossSisters[bossId] ?? null;
    if (freed && !progress.unlockedSisters.includes(freed)) {
      progress.unlockedSisters.push(freed);
      changed = true;
    }
    if (levelId && this.addClearedLevel(progress, levelId)) changed = true;
    this.applyRules(progress);
    return changed;
  }

  setGem(progress, gemId, have = true) {
    if (!progress || !this.gemIds.includes(gemId)) return false;
    const at = progress.gems.indexOf(gemId);
    if (have && at < 0) {
      progress.gems.push(gemId);
      this.applyRules(progress);
      return true;
    }
    if (!have && at >= 0) {
      progress.gems.splice(at, 1);
      return true;
    }
    return false;
  }

  // Step 8D: mark a save file as complete after the final boss falls.
  markComplete(progress) {
    if (!progress) return false;
    const changed = !progress.completed;
    progress.completed = true;
    progress.completedAt = progress.completedAt ?? Date.now();
    return changed;
  }

  unlockSister(progress, sisterId) {
    if (!progress || (sisterId !== STARTING_SISTER && !this.sisterIds.includes(sisterId))) return false;
    if (progress.unlockedSisters.includes(sisterId)) return false;
    progress.unlockedSisters.push(sisterId);
    this.applyRules(progress);
    return true;
  }

  // ---------- options ----------

  setOption(key, value) {
    if (key === 'musicVolume' || key === 'sfxVolume') {
      const next = Math.round(clamp01(Number(value)) * 100) / 100;
      if (this.options[key] === next) return false;
      this.options[key] = next;
    } else if (key === 'pixelScale') {
      if (!this.scales.includes(value)) return false;
      if (this.options.pixelScale === value) return false;
      this.options.pixelScale = value;
    } else if (key === 'mazeMap') {
      const next = Boolean(value);
      if (this.options.mazeMap === next) return false;
      this.options.mazeMap = next;
    } else {
      return false;
    }
    this.saveOptions();
    const slot = this.currentProgress();
    if (slot) {
      slot.settings = { ...this.options };
      this.saveSlots();
    }
    this.lastAction = { event: 'option', key, value: this.options[key] };
    return true;
  }

  // Load settings from a save file into the live options (called when a file loads).
  adoptSettings(settingsSnapshot) {
    if (!settingsSnapshot || typeof settingsSnapshot !== 'object') return false;
    let changed = false;
    if (Number.isFinite(settingsSnapshot.musicVolume) && clamp01(settingsSnapshot.musicVolume) !== this.options.musicVolume) {
      this.options.musicVolume = clamp01(settingsSnapshot.musicVolume);
      changed = true;
    }
    if (Number.isFinite(settingsSnapshot.sfxVolume) && clamp01(settingsSnapshot.sfxVolume) !== this.options.sfxVolume) {
      this.options.sfxVolume = clamp01(settingsSnapshot.sfxVolume);
      changed = true;
    }
    if (this.scales.includes(settingsSnapshot.pixelScale) && settingsSnapshot.pixelScale !== this.options.pixelScale) {
      this.options.pixelScale = settingsSnapshot.pixelScale;
      changed = true;
    }
    if (typeof settingsSnapshot.mazeMap === 'boolean' && settingsSnapshot.mazeMap !== this.options.mazeMap) {
      this.options.mazeMap = settingsSnapshot.mazeMap;
      changed = true;
    }
    if (changed) this.saveOptions();
    return changed;
  }

  // Maze aid toggle: visited-rooms map on the pause screen and the room-name
  // caption on room entry.
  toggleMazeMap() {
    return this.setOption('mazeMap', !this.options.mazeMap);
  }

  cycleScale(dir) {
    const list = this.scales;
    const at = Math.max(0, list.indexOf(this.options.pixelScale));
    const next = list[(at + dir + list.length) % list.length];
    return this.setOption('pixelScale', next);
  }

  stepVolume(key, dir) {
    const next = clamp01((this.options[key] ?? 0) + dir * this.volumeStep);
    return this.setOption(key, next);
  }

  debugState() {
    return {
      prefix: this.prefix,
      persistent: this.persistent,
      slotCount: this.slotCount,
      currentSlot: this.currentSlot,
      options: { ...this.options },
      lastAction: this.lastAction,
      slots: this.slots.map((slot, i) => (slot ? {
        file: i + 1,
        updatedAt: slot.updatedAt,
        clearedLevels: [...slot.clearedLevels],
        beatenBosses: [...slot.beatenBosses],
        unlockedSisters: [...slot.unlockedSisters],
        gems: [...slot.gems],
        completed: Boolean(slot.completed),
        completedAt: slot.completedAt ?? null,
        settings: { ...slot.settings }
      } : null))
    };
  }
}
