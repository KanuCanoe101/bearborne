import { applyStatusEffect } from './status-effects.js';

// Reusable character shield. Game keeps one CharacterShield state per
// character in ShieldBank. A shield blocks enemy shots, applies its power
// effect to a touching enemy, uses a meter while on, and breaks after hits.
export class CharacterShield {
  constructor(settings, characterDef = null) {
    this.cfg = settings.shield;
    this.characterDef = characterDef;
    this.characterId = characterDef?.id ?? 'kanu';
    this.shieldType = characterDef?.shieldType ?? 'lightning';
    this.shieldName = characterDef?.shieldName ?? 'Lightning Shield';
    this.reset();
  }

  setCharacter(characterDef) {
    this.characterDef = characterDef;
    this.characterId = characterDef?.id ?? 'kanu';
    this.shieldType = characterDef?.shieldType ?? 'lightning';
    this.shieldName = characterDef?.shieldName ?? 'Lightning Shield';
    this.active = false;
    this.hitsLeft = this.maxHits;
  }

  reset() {
    this.meter = 1;
    this.active = false;
    this.hitsLeft = this.cfg.maxHits;
    this.brokenTimer = 0;
    this.pulseTime = 0;
    this.activateFlash = 0;
    this.blockFlash = 0;
    this.breakFlash = 0;
    this.events = [];
    this.lastTouch = null;
  }

  get maxHits() { return this.cfg.maxHits; }
  get radius() { return this.cfg.radius; }

  update(dt, input, player) {
    this.pulseTime += dt;
    this.activateFlash = Math.max(0, this.activateFlash - dt);
    this.blockFlash = Math.max(0, this.blockFlash - dt);
    this.breakFlash = Math.max(0, this.breakFlash - dt);

    if (input.wasPressed('shield')) {
      if (this.active) {
        this.active = false;
        this.events.push('off');
      } else if (this.brokenTimer <= 0 && this.meter >= this.cfg.minActivateMeter) {
        this.active = true;
        this.hitsLeft = this.cfg.maxHits;
        this.activateFlash = 0.18;
        this.events.push('on');
      }
    }

    if (this.active) {
      this.meter = Math.max(0, this.meter - dt / this.cfg.durationSeconds);
      if (this.meter <= 0) {
        this.active = false;
        this.events.push('off');
      }
    } else {
      const wasBroken = this.brokenTimer > 0;
      this.brokenTimer = Math.max(0, this.brokenTimer - dt);
      // The Step 9B ready cue: the break lockout just ended.
      if (wasBroken && this.brokenTimer === 0) this.events.push('ready');
      this.meter = Math.min(1, this.meter + dt / this.cfg.rechargeSeconds);
    }

    player.shielded = this.active;
  }

  // One blocked enemy shot uses one hit.
  absorbHit() {
    if (!this.active) return false;
    this.hitsLeft = Math.max(0, this.hitsLeft - 1);
    this.blockFlash = this.cfg.blockFlashSeconds;
    this.events.push('block');
    if (this.hitsLeft <= 0) this.breakShield();
    return true;
  }

  breakShield() {
    this.active = false;
    this.hitsLeft = 0;
    this.brokenTimer = this.cfg.breakLockoutSeconds;
    this.breakFlash = this.cfg.breakFlashSeconds;
    this.events.push('break');
  }

  // Apply this character's shield effect to a touching test target or enemy.
  // The target is not killed by the shield and gets a short re-touch grace.
  applyTouchEffect(target) {
    const se = this.characterDef?.shieldEffect;
    if (!se || !target) return false;
    const effect = { ...se, seconds: se.shieldSeconds ?? se.seconds ?? 1 };
    const applied = applyStatusEffect(target, effect, { source: 'shield' });
    if (applied) {
      const grace = Math.max(se.shieldSeconds ?? 1, se.slowSeconds ?? 0, 0.6);
      target.shieldGraceTimer = Math.max(target.shieldGraceTimer ?? 0, grace);
      this.lastTouch = se.type;
      this.events.push('touch');
    }
    return applied;
  }

  // Square hitbox around the current body center, sized by shield.radius.
  box(player) {
    const r = this.cfg.radius;
    const cx = player.centerX;
    const cy = player.y + player.h / 2;
    return { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
  }

  debugState() {
    return {
      characterId: this.characterId,
      shieldType: this.shieldType,
      shieldName: this.shieldName,
      active: this.active,
      meter: +this.meter.toFixed(4),
      hitsLeft: this.hitsLeft,
      maxHits: this.cfg.maxHits,
      brokenTimer: +this.brokenTimer.toFixed(3),
      radius: this.cfg.radius,
      durationSeconds: this.cfg.durationSeconds,
      rechargeSeconds: this.cfg.rechargeSeconds,
      breakLockoutSeconds: this.cfg.breakLockoutSeconds,
      minActivateMeter: this.cfg.minActivateMeter,
      blockFlash: +this.blockFlash.toFixed(3),
      breakFlash: +this.breakFlash.toFixed(3),
      activateFlash: +this.activateFlash.toFixed(3),
      lastTouch: this.lastTouch
    };
  }
}

// Backwards-compatible name from Step 3.
export class LightningShield extends CharacterShield {}

// One reusable shield state for each character. Only the active character's
// shield updates, so each character keeps his or her own meter and hit state.
export class ShieldBank {
  constructor(settings, charactersData) {
    this.settings = settings;
    this.states = new Map();
    const characters = charactersData?.characters ?? {};
    for (const id of charactersData?.order ?? Object.keys(characters)) {
      const def = characters[id];
      if (def) this.states.set(id, new CharacterShield(settings, def));
    }
    if (!this.states.has('kanu')) this.states.set('kanu', new CharacterShield(settings, null));
    this.activeId = 'kanu';
  }

  get current() {
    return this.states.get(this.activeId) ?? this.states.get('kanu');
  }

  setActive(id) {
    if (!this.states.has(id)) return this.current;
    for (const shield of this.states.values()) {
      shield.active = false;
      shield.events = [];
    }
    this.activeId = id;
    return this.current;
  }

  update(dt, input, player) {
    this.current.update(dt, input, player);
  }

  reset() {
    for (const shield of this.states.values()) shield.reset();
  }

  debugState() {
    const current = this.current;
    return { ...current.debugState(), activeId: this.activeId };
  }
}
