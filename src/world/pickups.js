import { overlap } from '../core/collision.js';

// Shared pickup field. Level pickups are rainbow gems ('gem') and extra lives
// ('life'). Defeated enemies can drop small health ('health') or weapon
// ('weapon') packs, and rarely a larger 'large' supply that restores both
// health and weapon energy. Pickups are only consumed when they can do
// something. Enemy drops never respawn and are cleared on a stage reset.
export class PickupField {
  constructor(defs, cfg) {
    this.cfg = cfg;
    this.nextDropId = 1;
    this.list = defs.map((def, index) => {
      const kind = def.kind ?? 'weapon';
      const gem = kind === 'gem';
      const w = gem ? (cfg.gemWidth ?? 16) : cfg.width;
      const h = gem ? (cfg.gemHeight ?? 22) : cfg.height;
      return {
        id: def.id ?? `pickup-${index}`,
        kind,
        gemId: def.gemId ?? null,
        spawnX: def.x,
        spawnFeetY: def.feetY,
        x: def.x,
        y: def.feetY - h,
        w,
        h,
        active: true,
        transient: false
      };
    });
  }

  // Enemy drops are added at runtime. They stay until collected or until the
  // stage resets or the player respawns.
  spawnDrop(kind, x, feetY) {
    const large = kind === 'large';
    const w = large ? (this.cfg.largeWidth ?? 16) : this.cfg.width;
    const h = large ? (this.cfg.largeHeight ?? 20) : this.cfg.height;
    const pickup = {
      id: `drop-${this.nextDropId++}`,
      kind,
      gemId: null,
      spawnX: x,
      spawnFeetY: feetY,
      x,
      y: feetY - h,
      w,
      h,
      active: true,
      transient: true
    };
    this.list.push(pickup);
    return pickup;
  }

  clone() {
    return this.list.map((p) => ({
      id: p.id,
      kind: p.kind,
      gemId: p.gemId,
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      active: p.active,
      transient: p.transient
    }));
  }

  reset() {
    this.list = this.list.filter((pickup) => !pickup.transient);
    for (const pickup of this.list) {
      pickup.x = pickup.spawnX;
      pickup.y = pickup.spawnFeetY - pickup.h;
      pickup.active = true;
    }
  }

  update(dt, { player, weapon, stage }) {
    for (const pickup of this.list) {
      // Step 8A rainbow gems are collected by Game.collectGems (saved per file).
      if (pickup.kind === 'gem' || !pickup.active) continue;
      if (!player || player.health <= 0) continue;
      const box = { x: pickup.x, y: pickup.y, w: pickup.w, h: pickup.h };
      if (!overlap(player.bodyBox(), box)) continue;

      let collected = false;
      if (pickup.kind === 'weapon') {
        if (weapon.energy < weapon.maxEnergy) {
          weapon.addEnergy(this.cfg.weaponEnergyAmount);
          collected = true;
        }
      } else if (pickup.kind === 'health') {
        if (player.health < player.maxHealth) {
          player.health = Math.min(player.maxHealth, player.health + this.cfg.healthAmount);
          collected = true;
        }
      } else if (pickup.kind === 'large') {
        let used = false;
        if (player.health < player.maxHealth) {
          player.health = Math.min(player.maxHealth, player.health + (this.cfg.largeHealthAmount ?? 35));
          used = true;
        }
        if (weapon.energy < weapon.maxEnergy) {
          weapon.addEnergy(this.cfg.largeWeaponEnergyAmount ?? 10);
          used = true;
        }
        collected = used;
      } else if (pickup.kind === 'life') {
        if (stage && stage.lives < stage.maxLives) {
          stage.addLife(this.cfg.lifeAmount ?? 1);
          collected = true;
        }
      }
      if (collected) pickup.active = false;
    }
  }
}
