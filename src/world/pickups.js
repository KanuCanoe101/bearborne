import { overlap } from '../core/collision.js';

// Shared pickup field. Each pickup has a kind: 'weapon' refills WE, 'health'
// restores HP, and 'life' adds an extra life. Pickups are only consumed when
// they can do something; respawnSeconds 0 means one use per stage attempt.
export class PickupField {
  constructor(defs, cfg) {
    this.cfg = cfg;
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
        respawnSeconds: def.respawnSeconds ?? (gem ? 0 : 5),
        active: true,
        respawnTimer: 0
      };
    });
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
      respawnTimer: +p.respawnTimer.toFixed(3)
    }));
  }

  reset() {
    for (const pickup of this.list) {
      pickup.x = pickup.spawnX;
      pickup.y = pickup.spawnFeetY - pickup.h;
      pickup.active = true;
      pickup.respawnTimer = 0;
    }
  }

  update(dt, { player, weapon, stage }) {
    for (const pickup of this.list) {
      // Step 8A rainbow gems are collected by Game.collectGems (saved per file).
      if (pickup.kind === 'gem') continue;
      if (!pickup.active) {
        if (pickup.respawnSeconds > 0) {
          pickup.respawnTimer = Math.max(0, pickup.respawnTimer - dt);
          if (pickup.respawnTimer <= 0) pickup.active = true;
        }
        continue;
      }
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
      } else if (pickup.kind === 'life') {
        if (stage && stage.lives < stage.maxLives) {
          stage.addLife(this.cfg.lifeAmount ?? 1);
          collected = true;
        }
      }
      if (collected) {
        pickup.active = false;
        pickup.respawnTimer = pickup.respawnSeconds;
      }
    }
  }
}
