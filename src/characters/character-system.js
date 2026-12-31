// Character roster, unlock flags, shared switch screen state, and gem count.
// Kanu starts unlocked. Sisters unlock when their world boss sets the unlock
// hook, or through the test unlock flag for the test level.
export class CharacterSystem {
  constructor(charactersData, settings) {
    this.data = charactersData;
    this.defs = charactersData.characters;
    this.order = charactersData.order ?? Object.keys(this.defs);
    this.cfg = settings.characters ?? {};
    this.startingId = this.defs[this.cfg.startingCharacter] ? this.cfg.startingCharacter : (this.order[0] ?? 'kanu');
    this.testUnlockAll = this.cfg.testUnlockAll !== false;
    this.testFlag = charactersData.testFlag ?? 'test-unlock-all-sisters';
    this.gemsTotal = Math.max(0, settings.gems?.total ?? 3);
    this.gemsCollected = 0;
    this.gemsWorldIds = [];    this.unlockedByBoss = new Set();
    this.unlocked = new Set();
    this.activeId = this.startingId;
    this.cursorIndex = 0;
    this.paused = false;
    this.message = null;
    this.recomputeUnlocked();
    this.cursorIndex = this.indexOf(this.activeId);
  }

  indexOf(id) {
    const i = this.order.indexOf(id);
    return i < 0 ? 0 : i;
  }

  get(id) {
    return this.defs[id] ?? null;
  }

  get activeDef() {
    return this.defs[this.activeId] ?? this.defs[this.startingId];
  }

  get active() {
    return this.activeDef;
  }

  get gems() {
    return { collected: this.gemsCollected, total: this.gemsTotal };
  }

  // Step 7: saved progress carries unlocked sisters and collected gems. The
  // test unlock flag still unlocks all sisters on top of saved progress.
  // Returns true when the active character had to fall back to Kanu.
  setProgress({ sisters = [], gems = [] } = {}) {
    const nextByBoss = new Set();
    for (const id of sisters) {
      if (id === this.startingId) continue;
      if (this.defs[id]) nextByBoss.add(id);
    }
    this.unlockedByBoss = nextByBoss;
    const uniqueGems = new Set(Array.isArray(gems) ? gems : []);
    this.gemsCollected = Math.min(this.gemsTotal, uniqueGems.size);
    this.gemsWorldIds = [...uniqueGems];
    return this.recomputeUnlocked();
  }

  recomputeUnlocked() {
    const next = new Set(this.data.startUnlocked ?? [this.startingId]);
    for (const id of this.unlockedByBoss) if (this.defs[id]) next.add(id);
    if (this.testUnlockAll) {
      for (const id of this.order) next.add(id);
    }
    this.unlocked = next;
    if (!this.unlocked.has(this.activeId)) {
      this.activeId = this.unlocked.has(this.startingId) ? this.startingId : this.order[0];
      this.cursorIndex = this.indexOf(this.activeId);
      return true;
    }
    return false;
  }

  isUnlocked(id) {
    return this.unlocked.has(id);
  }

  // World boss hook: BossSystem exposes unlockedSisters after a defeat.
  syncBossUnlocks(bossSystem) {
    const raw = bossSystem?.unlockedSisters ?? bossSystem?.unlock?.unlockedSisters ?? [];
    const list = raw instanceof Set ? [...raw] : (Array.isArray(raw) ? raw : []);
    if (bossSystem?.lastUnlock?.sister && !list.includes(bossSystem.lastUnlock.sister)) {
      list.push(bossSystem.lastUnlock.sister);
    }
    let changed = false;
    for (const id of list) {
      if (this.defs[id] && !this.unlockedByBoss.has(id)) {
        this.unlockedByBoss.add(id);
        changed = true;
      }
    }
    if (changed) this.recomputeUnlocked();
    return changed;
  }

  // Reset for a new stage attempt: back to the starting character, unpaused.
  // Saved progress (unlocked sisters and gems) stays; it lives in the save
  // file now, so R and a stage restart keep sisters freed by boss victories.
  reset() {
    this.activeId = this.startingId;
    this.paused = false;
    this.message = null;
    this.recomputeUnlocked();
    this.cursorIndex = this.indexOf(this.activeId);
  }

  // Returns true when the active character had to fall back to Kanu.
  setTestUnlock(value) {
    this.testUnlockAll = Boolean(value);
    return this.recomputeUnlocked();
  }

  openPause() {
    this.paused = true;
    this.cursorIndex = this.indexOf(this.activeId);
    this.message = null;
  }

  closePause() {
    this.paused = false;
    this.message = null;
  }

  moveCursor(dir) {
    const n = this.order.length;
    this.cursorIndex = (this.cursorIndex + dir + n) % n;
    this.message = null;
  }

  selectedId() {
    return this.order[this.cursorIndex] ?? this.activeId;
  }

  select(id) {
    if (!this.isUnlocked(id) || !this.defs[id]) return false;
    this.activeId = id;
    this.cursorIndex = this.indexOf(id);
    this.message = null;
    return true;
  }

  setMessage(text) {
    this.message = text;
  }

  debugState() {
    const selectedId = this.selectedId();
    return {
      order: [...this.order],
      activeId: this.activeId,
      activeName: this.activeDef?.name ?? 'KANU',
      unlocked: this.order.filter((id) => this.unlocked.has(id)),
      unlockedByBoss: [...this.unlockedByBoss],
      testUnlockAll: this.testUnlockAll,
      testFlag: this.testFlag,
      paused: this.paused,
      cursorIndex: this.cursorIndex,
      selectedId,
      selectedUnlocked: this.isUnlocked(selectedId),
      message: this.message,
      gems: { ...this.gems, worlds: [...this.gemsWorldIds] },
      roster: this.order.map((id) => {
        const def = this.defs[id];
        return {
          id,
          name: def.name,
          power: def.power,
          powerKey: def.powerKey,
          weaponId: def.weaponId,
          weaponName: def.weaponName,
          shieldName: def.shieldName,
          unlocked: this.unlocked.has(id),
          active: this.activeId === id
        };
      })
    };
  }
}
