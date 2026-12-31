// Reusable power barriers for future worlds. Barrier types come from
// data/barriers.json; levels place instances with { id, type, x, y, w, h }.
// A matching power shot or shield touch opens (or changes) the barrier.

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class BarrierField {
  constructor(typesData = null, instances = []) {
    this.defs = typesData?.types ?? typesData ?? {};
    this.instances = [];
    this.events = [];
    this.time = 0;
    this.build(instances);
  }

  build(instances = []) {
    this.instances = instances.map((inst, index) => this.makeInstance(inst, index));
  }

  makeInstance(inst, index = 0) {
    const def = this.defs[inst.type] ?? null;
    return {
      id: inst.id ?? `barrier-${index}`,
      type: inst.type,
      def,
      x: inst.x ?? 0,
      y: inst.y ?? 0,
      w: inst.w ?? 16,
      h: inst.h ?? 16,
      active: Boolean(inst.active),
      appliedPower: inst.active ? (inst.power ?? null) : null,
      result: null,
      flash: 0,
      blocksInactive: inst.blocksInactive ?? def?.blocksInactive ?? true,
      blocksActive: inst.blocksActive ?? def?.blocksActive ?? false,
      solidActive: inst.solidActive ?? def?.solidActive ?? false,
      platformActive: inst.platformActive ?? def?.platformActive ?? false,
      climbableActive: inst.climbableActive ?? def?.climbableActive ?? false,
      hazardInactive: inst.hazardInactive ?? def?.hazardInactive ?? false,
      zone: Boolean(inst.zone ?? def?.zone ?? false)
    };
  }

  reset() {
    for (const b of this.instances) {
      b.active = false;
      b.appliedPower = null;
      b.result = null;
      b.flash = 0;
    }
    this.events = [];
    this.time = 0;
  }

  isBlocking(b) {
    return b.active ? Boolean(b.blocksActive) : Boolean(b.blocksInactive);
  }

  blockingBoxes() {
    return this.instances.filter((b) => !b.zone && this.isBlocking(b)).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
  }

  platformBoxes() {
    return this.instances
      .filter((b) => b.active && (b.platformActive || b.solidActive))
      .map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
  }

  climbableBoxes() {
    return this.instances.filter((b) => b.active && b.climbableActive).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
  }

  zones(power = null) {
    return this.instances
      .filter((b) => b.zone && b.active && (!power || b.appliedPower === power))
      .map((b) => ({ id: b.id, type: b.type, power: b.appliedPower, result: b.result }));
  }

  accepts(b, power) {
    return Boolean(b.def?.powers && power && b.def.powers[power]);
  }

  activate(b, power) {
    if (b.active || !this.accepts(b, power)) return false;
    const entry = b.def.powers[power];
    b.active = true;
    b.appliedPower = power;
    b.result = entry.result ?? entry.action ?? 'Open';
    b.flash = 0.6;
    this.events.push({ id: b.id, type: b.type, power, action: entry.action, result: b.result });
    return true;
  }

  // Weapon shots or an active shield with the matching power open a barrier.
  update(dt, ctx = {}) {
    this.time += dt;
    for (const b of this.instances) b.flash = Math.max(0, b.flash - dt);
    if (this.instances.length === 0) return;

    const power = ctx.power ?? null;
    if (!power) return;

    if (ctx.shots) {
      for (const shot of ctx.shots) {
        for (const b of this.instances) {
          if (b.active || !this.accepts(b, power)) continue;
          if (!overlap(shot, b)) continue;
          if (this.activate(b, power)) shot.hitBarrier = true;
        }
      }
    }

    const shield = ctx.shield;
    const player = ctx.player;
    if (shield?.active && player) {
      const box = shield.box(player);
      for (const b of this.instances) {
        if (b.active || !this.accepts(b, power)) continue;
        if (overlap(box, b)) this.activate(b, power);
      }
    }
  }

  debugState() {
    return {
      types: Object.keys(this.defs),
      time: +this.time.toFixed(2),
      instances: this.instances.map((b) => ({
        id: b.id,
        type: b.type,
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        active: b.active,
        appliedPower: b.appliedPower,
        result: b.result,
        flash: +b.flash.toFixed(2),
        blocking: !b.zone && this.isBlocking(b),
        platform: b.active && (b.platformActive || b.solidActive),
        climbable: b.active && b.climbableActive,
        zone: b.zone
      })),
      events: this.events.slice(-8)
    };
  }
}
