// Boss entity for Step 5. A boss is hit-based: each player shot counts as one
// hit. The data file sets the segment count, hits per segment, weakness slot,
// unlock hook, timings, and attack patterns. Attack behavior is run by
// BossSystem; this class owns position, segments, hits, and damage reactions.
//
// Step 8D: a boss can also list `phases`. When a phase's segments are gone the
// boss moves to the next phase instead of being defeated. The last phase ends
// the fight. The final boss also reads `gemEase` so all three rainbow gems give
// fewer health segments and a slower second phase.
export class Boss {
  constructor(def, cfg) {
    this.def = def;
    this.cfg = cfg;
    this.id = def.id;
    this.name = def.name ?? def.id;
    this.subtitle = def.subtitle ?? '';
    this.artId = def.artId ?? def.id;
    this.w = def.width ?? 48;
    this.h = def.height ?? 44;
    this.weakness = def.weakness ? { ...def.weakness } : null;
    this.unlock = def.unlock ? { ...def.unlock } : null;
    this.contactDamage = def.contactDamage ?? 10;
    this.spawnX = def.spawn?.x ?? 0;
    this.spawnY = (def.spawn?.feetY ?? 0) - this.h;
    this.phaseDefs = this.buildPhaseDefs(null);
    this.maxPhase = this.phaseDefs.length - 1;
    this.phase = 0;
    this.gemEase = false;
    this.resetFight();
  }

  // One entry per health phase. Bosses without `phases` get a single entry
  // built from the top-level segments, hitsPerSegment, and attackOrder.
  buildPhaseDefs(ease) {
    const def = this.def;
    const raw = Array.isArray(def.phases) && def.phases.length > 0
      ? def.phases
      : [{
        segments: def.segments ?? 1,
        hitsPerSegment: def.hitsPerSegment ?? 1,
        tempo: 1,
        attackOrder: def.attackOrder ?? []
      }];
    const easeCfg = ease ? (def.gemEase ?? {}) : null;
    return raw.map((ph, i) => {
      const baseSegments = Math.max(1, Math.floor(ph.segments ?? def.segments ?? 1));
      const baseTempo = Math.max(0.1, Number.isFinite(ph.tempo) ? ph.tempo : 1);
      const segments = easeCfg && Number.isFinite(easeCfg.segments)
        ? Math.max(1, Math.min(baseSegments, Math.floor(easeCfg.segments)))
        : baseSegments;
      const tempo = easeCfg && i === 1 && Number.isFinite(easeCfg.secondPhaseTempo)
        ? Math.max(0.1, Number(easeCfg.secondPhaseTempo))
        : baseTempo;
      return {
        name: ph.name ?? `PHASE ${i + 1}`,
        segments,
        hitsPerSegment: Math.max(1, Math.floor(ph.hitsPerSegment ?? def.hitsPerSegment ?? 1)),
        tempo,
        attackOrder: [...(ph.attackOrder ?? def.attackOrder ?? [])]
      };
    });
  }

  get currentPhaseDef() {
    return this.phaseDefs[this.phase] ?? this.phaseDefs[0];
  }

  get phaseTempo() {
    return this.currentPhaseDef?.tempo ?? 1;
  }

  get phaseName() {
    return this.currentPhaseDef?.name ?? 'PHASE 1';
  }

  get attackOrder() {
    return this.currentPhaseDef?.attackOrder ?? this.def.attackOrder ?? [];
  }

  // easeCfg is the final boss `gemEase` block when the player has all gems.
  resetFight(easeCfg = null) {
    this.gemEase = Boolean(easeCfg);
    this.phaseDefs = this.buildPhaseDefs(easeCfg);
    this.maxPhase = this.phaseDefs.length - 1;
    this.phase = 0;
    const ph = this.currentPhaseDef;
    this.maxSegments = ph.segments;
    this.hitsPerSegment = ph.hitsPerSegment;
    this.segments = this.maxSegments;
    this.segmentHits = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.defeated = false;
    this.targetable = false;
    this.hitFlashTimer = 0;
    this.tellFlashTimer = 0;
    this.chargeActive = false;
    this.retreating = false;
    this.lastHitWeakness = false;
    this.mode = 'idle';
    this.pattern = null;
  }

  // Only a living boss in the active fight phase can be hit.
  get active() { return this.targetable && !this.defeated && this.segments > 0; }
  get centerX() { return this.x + this.w / 2; }
  get centerY() { return this.y + this.h / 2; }

  box() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  // One shot is one hit. A matching weakness weapon adds bonusHits. Hits are
  // consumed one segment at a time so the bar never drops more than one
  // segment for a normal hit.
  takeDamage(amount, shot = null) {
    if (!this.active) return false;
    const weaponId = shot?.weaponId ?? null;
    const weak = this.weakness;
    const weaknessHit = Boolean(weak && weak.weaponId && weaponId && weak.weaponId === weaponId);
    const hits = 1 + (weaknessHit ? Math.max(0, weak.bonusHits ?? 1) : 0);
    this.lastHitWeakness = weaknessHit;
    this.addHits(hits);
    this.hitFlashTimer = this.cfg.hitFlashSeconds;
    return true;
  }

  // Move the boss into its next health phase. Returns false when the boss was
  // already in its last phase (so the caller knows the fight is over).
  advancePhase() {
    if (this.phase >= this.maxPhase) return false;
    this.phase += 1;
    const ph = this.currentPhaseDef;
    this.maxSegments = ph.segments;
    this.hitsPerSegment = ph.hitsPerSegment;
    this.segments = ph.segments;
    this.segmentHits = 0;
    this.hitFlashTimer = this.cfg.hitFlashSeconds;
    this.chargeActive = false;
    this.retreating = false;
    return true;
  }

  addHits(hits) {
    let left = Math.max(0, Math.floor(hits));
    while (left > 0 && this.segments > 0) {
      const need = this.hitsPerSegment - this.segmentHits;
      if (left >= need) {
        this.segments -= 1;
        this.segmentHits = 0;
        left -= need;
      } else {
        this.segmentHits += left;
        left = 0;
      }
    }
    if (this.segments <= 0) {
      this.segmentHits = 0;
      if (!this.advancePhase()) {
        this.segments = 0;
        this.defeated = true;
        this.chargeActive = false;
      }
    }
  }

  debugState() {
    return {
      id: this.id,
      name: this.name,
      subtitle: this.subtitle,
      artId: this.artId,
      x: +this.x.toFixed(2),
      y: +this.y.toFixed(2),
      w: this.w,
      h: this.h,
      centerX: +this.centerX.toFixed(2),
      centerY: +this.centerY.toFixed(2),
      vx: +this.vx.toFixed(2),
      vy: +this.vy.toFixed(2),
      facing: this.facing,
      segments: this.segments,
      maxSegments: this.maxSegments,
      segmentHits: this.segmentHits,
      hitsPerSegment: this.hitsPerSegment,
      segmentProgress: +(this.segments > 0 ? 1 - this.segmentHits / this.hitsPerSegment : 0).toFixed(3),
      phase: this.phase + 1,
      maxPhase: this.maxPhase + 1,
      phaseName: this.phaseName,
      phaseTempo: +this.phaseTempo.toFixed(2),
      gemEase: this.gemEase,
      phases: this.phaseDefs.map((ph) => ({
        name: ph.name,
        segments: ph.segments,
        hitsPerSegment: ph.hitsPerSegment,
        tempo: ph.tempo,
        attackOrder: [...ph.attackOrder]
      })),
      defeated: this.defeated,
      active: this.active,
      targetable: this.targetable,
      mode: this.mode,
      pattern: this.pattern,
      chargeActive: this.chargeActive,
      retreating: this.retreating,
      hitFlashTimer: +this.hitFlashTimer.toFixed(3),
      tellFlashTimer: +this.tellFlashTimer.toFixed(3),
      lastHitWeakness: this.lastHitWeakness,
      weakness: this.weakness,
      unlock: this.unlock,
      timings: this.def.timings,
      attackOrder: [...this.attackOrder],
      contactDamage: this.contactDamage,
      box: this.box()
    };
  }
}
