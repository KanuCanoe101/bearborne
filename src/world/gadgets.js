// Kanu's gadget objects for optional shortcuts (Step 8A). They are never
// needed for the main path or for secret areas. Level data places them as
//   { id, type: 'generator' | 'spark-terminal' | 'metal-gate' | 'dark-area' | 'charged-metal-platform', ... }
// Kanu's Spark Shot (or his shield) powers generators and spark terminals.
// Generators light linked dark areas. Powered terminals open linked metal gates.

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class GadgetSystem {
  constructor(level, settings) {
    this.cfg = settings.gadgets ?? {};
    this.time = 0;
    this.events = [];
    this.items = [];
    this.platforms = [];
    this.build(level.gadgets ?? []);
  }

  build(defs) {
    const g = this.cfg;
    this.items = defs.map((def, index) => {
      const type = def.type;
      const item = {
        id: def.id ?? `gadget-${index}`,
        type,
        x: def.x ?? 0,
        y: def.y ?? 0,
        w: def.w ?? 16,
        h: def.h ?? 16,
        feetY: def.feetY ?? null,
        on: false,
        open: false,
        flash: 0,
        gates: def.gates ?? [],
        requires: def.requires ?? [],
        power: def.power ?? 'lightning',
        powered: false,
        lit: false
      };
      if (type === 'generator') {
        item.w = def.w ?? g.generator?.w ?? 16;
        item.h = def.h ?? g.generator?.h ?? 20;
        item.y = (item.feetY ?? 224) - item.h;
      } else if (type === 'spark-terminal') {
        item.w = def.w ?? g.terminal?.w ?? 16;
        item.h = def.h ?? g.terminal?.h ?? 22;
        item.y = (item.feetY ?? 224) - item.h;
      } else if (type === 'metal-gate') {
        item.w = def.w ?? g.gate?.w ?? 16;
        item.h = def.h ?? g.gate?.h ?? 64;
      }
      return item;
    });
    // Charged metal platforms join the moving-platform list (fixed in place,
    // Kanu only). The player skips them when another sister is active.
    this.platforms = [];
    for (const item of this.items) {
      if (item.type !== 'charged-metal-platform') continue;
      const p = g.chargedPlatform ?? {};
      item.w = item.w ?? p.w ?? 48;
      item.h = item.h ?? p.h ?? 8;
      this.platforms.push({
        id: item.id,
        x: item.x,
        y: item.y,
        baseX: item.x,
        baseY: item.y,
        w: item.w,
        h: item.h,
        dx: 0,
        dy: 0,
        kanuOnly: true
      });
    }
  }

  reset() {
    this.time = 0;
    this.events = [];
    for (const item of this.items) {
      item.on = false;
      item.open = false;
      item.flash = 0;
      item.powered = false;
      item.lit = false;
    }
    this.refresh();
  }

  byId(id) { return this.items.find((it) => it.id === id) ?? null; }

  flagsOn(ids) {
    return (ids ?? []).every((id) => {
      const g = this.byId(id);
      return Boolean(g && g.on);
    });
  }

  // Recompute terminal power, dark areas, and gate state from the items.
  refresh() {
    for (const item of this.items) {
      if (item.type === 'dark-area') {
        item.lit = item.requires.length > 0 && this.flagsOn(item.requires);
      } else if (item.type === 'spark-terminal') {
        item.powered = this.flagsOn(item.requires);
        if (!item.powered) item.on = false;
      }
    }
    // A powered generator or terminal opens every metal gate it is linked to.
    for (const item of this.items) {
      if (item.type !== 'generator' && item.type !== 'spark-terminal') continue;
      if (!item.on) continue;
      for (const gid of item.gates) {
        const gate = this.byId(gid);
        if (gate && gate.type === 'metal-gate') gate.open = true;
      }
    }
  }

  blockingBoxes() {
    return this.items
      .filter((it) => it.type === 'metal-gate' && !it.open)
      .map((it) => ({ x: it.x, y: it.y, w: it.w, h: it.h }));
  }

  update(dt, { player, shots = [], shield = null, characterId = 'kanu' } = {}) {
    this.time += dt;
    for (const item of this.items) item.flash = Math.max(0, item.flash - dt);

    // Only Kanu's lightning powers the gadgets.
    if (characterId !== 'kanu') return;

    const power = (box) => {
      for (const item of this.items) {
        if (item.on || item.type === 'metal-gate' || item.type === 'dark-area' || item.type === 'charged-metal-platform') continue;
        if (!overlap(box, item)) continue;
        if (item.type === 'spark-terminal' && !this.flagsOn(item.requires)) continue;
        item.on = true;
        item.flash = 0.5;
        this.events.push({ id: item.id, type: item.type, action: 'on' });
        this.refresh();
        return true;
      }
      return false;
    };

    for (const shot of shots) {
      if (shot.hitGadget) continue;
      if (power(shot)) shot.hitGadget = true;
    }
    if (shield?.active && player) {
      const box = shield.box(player);
      power(box);
    }
  }

  debugState() {
    return {
      time: +this.time.toFixed(2),
      items: this.items.map((it) => ({
        id: it.id,
        type: it.type,
        x: it.x,
        y: it.y,
        w: it.w,
        h: it.h,
        on: it.on,
        open: it.open,
        powered: it.powered,
        lit: it.lit,
        flash: +it.flash.toFixed(2)
      })),
      events: this.events.slice(-8)
    };
  }
}
