import { overlap } from '../core/collision.js';

// Level hazards for Steps 8A and 8B. All timings come from data/settings.json
// under `hazards`; each placed hazard can override them. Types:
//   heat-haze       visual shimmer only (no damage)
//   steam-vent      a vent that warns, then bursts a steam column upward
//   sinking-ash     an ash pool that slowly hurts while you stand in it
//   lava            a lava pool that hurts faster than sinking ash
//   falling-rock    a rock that shakes, then drops from the ceiling nearby
//   ice-floor       slippery floor zone (low accel and decel)
//   deep-snow       snow bank that slows steps while you walk in it
//   wind-gust       a zone that warns, then pushes the player sideways
//   falling-icicle  an icicle that glints, then drops from the ceiling
// Step 8C (World 3):
//   conveyor-belt   a moving floor strip that nudges the player along
//   steam-burst     a floor vent that warns, then bursts steam upward
//   pipe-leak       a pipe mouth that warns, then sprays a jet sideways
//   sludge-pool     a toxic pool that hurts while you stand in it
const DEFAULTS = {
  'steam-vent': { width: 16, height: 64, periodSeconds: 3.4, activeSeconds: 1.0, warnSeconds: 0.55, damage: 10 },
  'sinking-ash': { tickSeconds: 0.55, damage: 6 },
  'lava': { tickSeconds: 0.45, damage: 8 },
  'falling-rock': { width: 14, height: 14, periodSeconds: 3.6, warnSeconds: 0.65, fallSpeed: 230, damage: 12, triggerRangeX: 120, impactSeconds: 0.35, restSeconds: 0.6 },
  'ice-floor': { y: 216, height: 8 },
  'deep-snow': { y: 216, height: 8, slowFactor: 0.55 },
  'wind-gust': { periodSeconds: 4.4, activeSeconds: 1.5, warnSeconds: 0.7, strength: 46, y: 96, height: 128, dir: 1 },
  'falling-icicle': { width: 10, height: 18, periodSeconds: 4.0, warnSeconds: 0.6, fallSpeed: 250, damage: 10, triggerRangeX: 100, impactSeconds: 0.3, restSeconds: 0.6 },
  'conveyor-belt': { y: 216, height: 8, speed: 44 },
  'steam-burst': { width: 16, height: 56, periodSeconds: 3.2, activeSeconds: 0.9, warnSeconds: 0.5, damage: 10 },
  'pipe-leak': { length: 44, thickness: 10, periodSeconds: 3.4, activeSeconds: 0.9, warnSeconds: 0.55, damage: 9 },
  'sludge-pool': { tickSeconds: 0.5, damage: 7 }
};

export class HazardSystem {
  constructor(level, settings) {
    this.cfg = settings.hazards ?? {};
    this.defs = level.hazards ?? [];
    this.time = 0;
    this.list = this.defs.map((def, index) => this.make(def, index));
  }

  make(def, index) {
    const type = def.type;
    const base = { ...(DEFAULTS[type] ?? {}), ...(this.cfg[type] ?? {}), ...def, id: def.id ?? `hazard-${index}`, type };
    if (type === 'heat-haze') {
      return { ...base, state: 'on' };
    }
    if (type === 'steam-burst') {
      const w = base.width ?? 16;
      const h = base.height ?? 56;
      const cx = base.x + (def.w ?? 16) / 2;
      const feetY = base.feetY ?? 224;
      return {
        ...base, cx, w, height: h, feetY, state: 'idle', warn: false, active: false,
        box: { x: cx - w / 2, y: feetY - h, w, h }
      };
    }
    if (type === 'steam-vent') {
      const w = base.width ?? 16;
      const cx = base.x + (def.w ?? 16) / 2;
      return {
        ...base, cx, w, height: base.height ?? 64, feetY: base.feetY ?? 224,
        state: 'idle', warn: false, active: false,
        box: { x: cx - w / 2, y: (base.feetY ?? 224) - (base.height ?? 64), w, h: base.height ?? 64 }
      };
    }
    if (type === 'conveyor-belt') {
      const y = base.y ?? 216;
      const h = base.h ?? base.height ?? 8;
      return {
        ...base,
        dir: base.dir ?? 1,
        speed: base.speed ?? 44,
        y,
        box: { x: base.x, y, w: base.w ?? 48, h },
        state: 'on'
      };
    }
    if (type === 'pipe-leak') {
      const dir = base.dir ?? 1;
      const length = base.length ?? 44;
      const thickness = base.thickness ?? 10;
      const mouthX = base.x;
      const mouthY = base.y;
      return {
        ...base,
        dir, length, thickness, mouthX, mouthY,
        state: 'idle', warn: false, active: false,
        box: {
          x: dir > 0 ? mouthX : mouthX - length,
          y: mouthY - thickness / 2,
          w: length,
          h: thickness
        }
      };
    }
    if (type === 'sinking-ash' || type === 'lava' || type === 'sludge-pool') {
      return {
        ...base,
        box: { x: base.x, y: base.y, w: base.w ?? 32, h: base.h ?? 8 },
        tickTimer: 0, touched: false
      };
    }
    if (type === 'ice-floor' || type === 'deep-snow') {
      const y = base.y ?? 216;
      const h = base.h ?? base.height ?? 8;
      return {
        ...base,
        y,
        box: { x: base.x, y, w: base.w ?? 48, h },
        state: 'on'
      };
    }
    if (type === 'wind-gust') {
      const y = base.y ?? 96;
      const h = base.h ?? base.height ?? 128;
      return {
        ...base,
        dir: base.dir ?? 1,
        state: 'idle', warn: false, active: false,
        box: { x: base.x, y, w: base.w ?? 96, h }
      };
    }
    // falling-rock and falling-icicle
    const w = base.width ?? 14;
    const h = base.height ?? 14;
    const cx = base.x + (def.span ?? 32) / 2;
    return {
      ...base, cx, w, h, topY: base.topY ?? 0, floorY: base.floorY ?? 224,
      state: 'idle', timer: base.restSeconds ?? 0.6, rockY: base.topY ?? 0,
      box: { x: cx - w / 2, y: base.topY ?? 0, w, h }
    };
  }

  reset() {
    this.time = 0;
    for (const h of this.list) {
      if (h.type === 'steam-vent' || h.type === 'steam-burst') { h.state = 'idle'; h.warn = false; h.active = false; }
      else if (h.type === 'wind-gust' || h.type === 'pipe-leak') { h.state = 'idle'; h.warn = false; h.active = false; }
      else if (h.type === 'sinking-ash' || h.type === 'lava' || h.type === 'sludge-pool') { h.tickTimer = 0; h.touched = false; }
      else if (h.type === 'falling-rock' || h.type === 'falling-icicle') { h.state = 'idle'; h.timer = h.restSeconds ?? 0.6; h.rockY = h.topY; h.box.y = h.topY; }
    }
  }

  // Surface effects (ice floors, deep snow) and wind pushes that change how
  // the player moves this tick. Call before Player.update.
  environment(player, dt) {
    if (!player) return;
    if (!player.env) player.env = { ice: false, slow: 1 };
    player.env.ice = false;
    player.env.slow = 1;
    if (player.health <= 0) return;
    const feet = typeof player.feetBox === 'function' ? player.feetBox() : null;
    const body = typeof player.bodyBox === 'function' ? player.bodyBox() : null;
    for (const h of this.list) {
      if (h.type === 'ice-floor') {
        if (feet && overlap(feet, h.box)) player.env.ice = true;
      } else if (h.type === 'deep-snow') {
        if (feet && overlap(feet, h.box)) player.env.slow = Math.min(player.env.slow, h.slowFactor ?? 0.55);
      } else if (h.type === 'conveyor-belt') {
        if (feet && overlap(feet, h.box) && typeof player.nudgeX === 'function') {
          player.nudgeX((h.dir ?? 1) * (h.speed ?? 44) * dt);
        }
      } else if (h.type === 'wind-gust') {
        const period = Math.max(0.1, h.periodSeconds);
        const t = (this.time + (h.phase ?? 0) * period) % period;
        const activeStart = period - h.activeSeconds;
        if (t >= activeStart && body && overlap(body, h.box) && typeof player.nudgeX === 'function') {
          player.nudgeX((h.dir ?? 1) * (h.strength ?? 46) * dt);
        }
      }
    }
  }

  update(dt, { player } = {}) {
    this.time += dt;
    const alive = player && player.health > 0;
    for (const h of this.list) {
      if (h.type === 'heat-haze' || h.type === 'ice-floor' || h.type === 'deep-snow' || h.type === 'conveyor-belt') continue;

      if (h.type === 'steam-vent' || h.type === 'steam-burst' || h.type === 'pipe-leak' || h.type === 'wind-gust') {
        const period = Math.max(0.1, h.periodSeconds);
        const t = (this.time + (h.phase ?? 0) * period) % period;
        const warnStart = period - h.activeSeconds - h.warnSeconds;
        const activeStart = period - h.activeSeconds;
        h.warn = t >= warnStart && t < activeStart;
        h.active = t >= activeStart;
        h.state = h.active ? 'active' : (h.warn ? 'warn' : 'idle');
        if ((h.type === 'steam-vent' || h.type === 'steam-burst') && h.active && alive && overlap(player.bodyBox(), h.box)) {
          player.takeHit(h.damage, h.cx);
        } else if (h.type === 'pipe-leak' && h.active && alive && overlap(player.bodyBox(), h.box)) {
          player.takeHit(h.damage, h.box.x + h.box.w / 2);
        }
        continue;
      }

      if (h.type === 'sinking-ash' || h.type === 'lava' || h.type === 'sludge-pool') {
        const inside = alive && overlap(player.bodyBox(), h.box);
        if (inside) {
          if (!h.touched) { h.touched = true; h.tickTimer = 0; }
          h.tickTimer -= dt;
          if (h.tickTimer <= 0) {
            h.tickTimer = h.tickSeconds;
            player.takeHit(h.damage, player.centerX + (player.facing || 1) * 2);
          }
        } else {
          h.touched = false;
          h.tickTimer = 0;
        }
        continue;
      }

      if (h.type === 'falling-rock' || h.type === 'falling-icicle') {
        if (h.state === 'idle') {
          h.timer -= dt;
          const near = alive && Math.abs(player.centerX - h.cx) <= h.triggerRangeX;
          if (h.timer <= 0 && near) {
            h.state = 'warn';
            h.timer = h.warnSeconds;
          }
        } else if (h.state === 'warn') {
          h.timer -= dt;
          if (h.timer <= 0) {
            h.state = 'fall';
            h.rockY = h.topY;
          }
        } else if (h.state === 'fall') {
          h.rockY += h.fallSpeed * dt;
          if (h.rockY + h.h >= h.floorY) {
            h.rockY = h.floorY - h.h;
            h.state = 'impact';
            h.timer = h.impactSeconds;
          }
        } else if (h.state === 'impact') {
          h.timer -= dt;
          if (h.timer <= 0) {
            h.state = 'idle';
            h.timer = h.periodSeconds;
            h.rockY = h.topY;
          }
        }
        h.box.x = h.cx - h.w / 2;
        h.box.y = h.rockY;
        if ((h.state === 'fall' || h.state === 'impact') && alive && overlap(player.bodyBox(), h.box)) {
          player.takeHit(h.damage, h.cx);
        }
      }
    }
  }

  debugState() {
    return {
      time: +this.time.toFixed(2),
      list: this.list.map((h) => ({
        id: h.id, type: h.type, state: h.state,
        x: h.x, y: h.y, box: h.box ? { ...h.box } : null,
        warn: Boolean(h.warn), active: Boolean(h.active),
        dir: h.dir ?? null, slowFactor: h.slowFactor ?? null,
        rockY: h.rockY != null ? +h.rockY.toFixed(1) : null,
        tickTimer: h.tickTimer != null ? +h.tickTimer.toFixed(2) : null
      }))
    };
  }
}
