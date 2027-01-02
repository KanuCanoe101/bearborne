import { BaseEnemy } from './enemy.js';

// World 1 enemy set for Step 8A. Each type reads its tunables from
// data/settings.json under `enemies.<type>`; the `hard` block overrides the
// normal values when a level places the enemy with variant: "hard".
// behave() receives ctx: { player, spawnShot, spawnShotDir, spawnShotVel, spawnPatch }.

function merged(cfg, hard) {
  return hard ? { ...cfg, ...(cfg.hard ?? {}) } : { ...cfg };
}

// Safe mode to fall back to when a stun interrupts an attack tell.
const IDLE_MODE = {
  'sand-hopper': 'wait',
  'dune-crawler': 'hidden',
  'sun-beetle': 'patrol',
  'cactoid-turret': 'idle',
  'sandstone-sentry': 'closed',
  'tar-pot': 'idle',
  'vulture-drone': 'patrol',
  'mirage-wisp': 'float',
  'dust-devil': 'idle',
  'cinder-moth': 'orbit'
};

class WorldEnemy extends BaseEnemy {
  setup() {
    this.hard = this.def.variant === 'hard' || this.def.hard === true;
    this.p = merged(this.cfg, this.hard);
    // Harder variants also use the hard health and contact damage.
    if (this.hard && this.cfg.hard) {
      this.maxHealth = this.def.maxHealth ?? this.cfg.hard.maxHealth ?? this.maxHealth;
      this.contactDamage = this.cfg.hard.contactDamage ?? this.contactDamage;
      this.health = this.maxHealth;
    }
  }
  onReset() { this.setup(); }
  onSpawn() { this.setup(); }
  // Slightly taller hurtbox for shots, so low enemies (pots, hoppers) can be
  // hit by flat spark shots. Contact and shield still use box().
  hurtBox() {
    const b = this.box();
    const minH = 26;
    if (b.h >= minH) return b;
    const pad = minH - b.h;
    return { x: b.x, y: b.y - pad, w: b.w, h: b.h + pad };
  }
  onStun() {
    // A stun that interrupts a tell cancels the attack cleanly.
    if (this.mode === 'tell') {
      this.mode = IDLE_MODE[this.type] ?? 'idle';
      if (this.type === 'dune-crawler') this.y = this.hideY;
    }
    this.tellTimer = 0;
  }
}

// 1. Sand Hopper: ground. Hops in short arcs toward the player. Hard: hops
// twice as fast and leaves a burning patch where it lands.
export class SandHopper extends WorldEnemy {
  setup() {
    super.setup();
    this.mode = 'wait';
    this.timer = this.def.delay ?? this.p.restSeconds;
    this.tellTimer = 0;
    this.vy = 0;
    this.vx = 0;
    this.dir = 1;
    this.rangeMin = this.def.rangeMinX ?? this.spawnX - (this.def.range ?? 80);
    this.rangeMax = this.def.rangeMaxX ?? this.spawnX + (this.def.range ?? 80);
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    if (this.mode === 'wait') {
      this.timer -= dt;
      if (this.timer <= 0 && p && p.health > 0) {
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
        this.dir = p.centerX >= this.centerX ? 1 : -1;
        this.facing = this.dir;
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'hop';
        this.vy = c.hopVy;
        this.vx = this.dir * c.hopSpeed;
      }
      return;
    }
    if (this.mode === 'hop') {
      this.x += this.vx * dt;
      this.vy += c.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= this.spawnY && this.vy > 0) {
        this.y = this.spawnY;
        this.vy = 0;
        this.vx = 0;
        this.x = Math.max(this.rangeMin, Math.min(this.rangeMax, this.x));
        if (this.hard && c.patch && ctx.spawnPatch) {
          ctx.spawnPatch(this, this.centerX, this.y + this.h, { ...c.patch, kind: 'fire' });
        }
        this.mode = 'wait';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 2. Dune Crawler: ground. Burrows, marks a spot, then pops up under the
// player. Hard: pops up twice and leaves lava where it erupts.
export class DuneCrawler extends WorldEnemy {
  setup() {
    super.setup();
    this.baseY = this.spawnY;
    this.hideY = this.spawnY + this.h + 28;
    this.mode = 'hidden';
    this.timer = this.def.delay ?? this.p.hideSeconds;
    this.tellTimer = 0;
    this.popsLeft = this.hard ? (this.p.pops ?? 2) : 1;
    this.targetX = this.spawnX;
    this.x = this.spawnX;
    this.y = this.hideY;
    this.facing = 1;
  }

  get underground() { return this.mode === 'hidden' || this.mode === 'tell'; }

  chooseTarget(player) {
    const c = this.p;
    const min = this.def.rangeMinX ?? 16;
    const max = this.def.rangeMaxX ?? 4000;
    return Math.max(min, Math.min(max, player.centerX - this.w / 2));
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    if (this.mode === 'hidden') {
      this.y = this.hideY;
      this.timer -= dt;
      if (this.timer <= 0 && alive) {
        this.targetX = Math.max(this.spawnX - c.rangeX, Math.min(this.spawnX + c.rangeX, this.chooseTarget(p)));
        this.x = this.targetX;
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
      }
      return;
    }
    if (this.mode === 'tell') {
      this.y = this.hideY;
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) this.mode = 'rise';
      return;
    }
    if (this.mode === 'rise') {
      this.y -= c.riseSpeed * dt;
      if (this.y <= this.baseY) {
        this.y = this.baseY;
        this.mode = 'up';
        this.timer = c.upSeconds;
        if (this.hard && c.lava && ctx.spawnPatch) {
          ctx.spawnPatch(this, this.centerX, this.baseY + this.h, { ...c.lava, kind: 'lava' });
        }
      }
      return;
    }
    if (this.mode === 'up') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.popsLeft -= 1;
        if (this.popsLeft > 0 && alive) {
          this.targetX = Math.max(this.spawnX - c.rangeX, Math.min(this.spawnX + c.rangeX, this.chooseTarget(p)));
          this.x = this.targetX;
          this.y = this.hideY;
          this.mode = 'tell';
          this.tellTimer = c.tellSeconds;
        } else {
          this.x = this.spawnX;
          this.y = this.hideY;
          this.mode = 'hidden';
          this.timer = c.hideSeconds;
        }
      }
    }
  }

  debugState() {
    return { ...super.debugState(), underground: this.underground, popsLeft: this.popsLeft, targetX: this.targetX };
  }
}

// 3. Sun Beetle: ground. Walks a stretch and charges when lined up with the
// player. Hard: leaves a trail of flame while charging.
export class SunBeetle extends WorldEnemy {
  setup() {
    super.setup();
    this.mode = 'patrol';
    this.tellTimer = 0;
    this.cooldown = 0;
    this.chargeLeft = 0;
    this.trailAcc = 0;
    this.pathMinX = this.def.pathMinX ?? this.spawnX - 48;
    this.pathMaxX = this.def.pathMaxX ?? this.spawnX + 48;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.mode === 'patrol') {
      this.x += this.facing * c.speed * dt;
      if (this.x <= this.pathMinX) { this.x = this.pathMinX; this.facing = 1; }
      else if (this.x >= this.pathMaxX) { this.x = this.pathMaxX; this.facing = -1; }
      if (alive && this.cooldown <= 0) {
        const dx = p.centerX - this.centerX;
        const dy = p.centerY - this.centerY;
        if (Math.abs(dx) <= c.chargeRangeX && Math.abs(dy) <= c.lineY) {
          this.mode = 'tell';
          this.tellTimer = c.tellSeconds;
          this.facing = dx >= 0 ? 1 : -1;
        }
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'charge';
        this.chargeLeft = c.chargeSeconds;
        this.trailAcc = 0;
      }
      return;
    }
    if (this.mode === 'charge') {
      const step = c.chargeSpeed * dt;
      this.x += this.facing * step;
      this.chargeLeft -= dt;
      if (this.hard && c.trail && ctx.spawnPatch) {
        this.trailAcc += step;
        if (this.trailAcc >= c.trail.gap) {
          this.trailAcc = 0;
          ctx.spawnPatch(this, this.centerX, this.y + this.h, { ...c.trail, kind: 'fire' });
        }
      }
      const hitEdge = (this.facing > 0 && this.x >= this.pathMaxX) || (this.facing < 0 && this.x <= this.pathMinX);
      if (hitEdge || this.chargeLeft <= 0) {
        if (hitEdge) this.x = this.facing > 0 ? this.pathMaxX : this.pathMinX;
        this.mode = 'patrol';
        this.cooldown = c.restSeconds;
      }
    }
  }
}

// 4. Cactoid Turret: stationary. Fires a spread of needles at the player.
// Hard: fires 5 needles and rests less.
export class CactoidTurret extends WorldEnemy {
  setup() {
    super.setup();
    this.mode = 'idle';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = -1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs(p.centerY - this.centerY) <= c.rangeY;
    if (this.mode === 'idle') {
      if (!inRange) return;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
        this.facing = p.centerX >= this.centerX ? 1 : -1;
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        if (alive) {
          const n = Math.max(1, c.needles ?? 3);
          const base = Math.atan2(p.centerY - this.centerY, p.centerX - this.centerX);
          const spread = (c.spreadDegrees ?? 40) * Math.PI / 180;
          for (let i = 0; i < n; i++) {
            const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
            ctx.spawnShotDir(this, this.centerX, this.centerY, Math.cos(a), Math.sin(a), { ...c.shot, style: 'needle' });
          }
        }
        this.mode = 'idle';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 5. Sandstone Sentry: stationary. Hides behind a stone shield; opens to fire
// a slow rock, then closes again. Hard: fires 2 rocks and opens faster.
export class SandstoneSentry extends WorldEnemy {
  setup() {
    super.setup();
    this.mode = 'closed';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.openTimer = 0;
    this.shotsLeft = 0;
    this.shotTimer = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = -1;
  }

  takeDamage(amount) {
    if (!this.active) return false;
    if (this.mode === 'closed') return true; // the stone shield soaks the shot
    return super.takeDamage(amount);
  }

  takeBurnDamage(amount, canKill = true) {
    if (!this.active) return false;
    if (this.mode === 'closed') return true;
    return super.takeBurnDamage(amount, canKill);
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs(p.centerY - this.centerY) <= c.rangeY;
    if (this.mode === 'closed') {
      if (!inRange) return;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
        this.facing = p.centerX >= this.centerX ? 1 : -1;
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'open';
        this.openTimer = c.openSeconds;
        this.shotsLeft = Math.max(1, c.rocks ?? 1);
        this.shotTimer = 0;
      }
      return;
    }
    if (this.mode === 'open') {
      this.openTimer -= dt;
      if (this.shotsLeft > 0 && alive) {
        this.shotTimer -= dt;
        if (this.shotTimer <= 0) {
          this.shotsLeft -= 1;
          this.shotTimer = c.rockGap ?? 0.3;
          this.facing = p.centerX >= this.centerX ? 1 : -1;
          ctx.spawnShotDir(this, this.centerX, this.centerY, p.centerX - this.centerX, p.centerY - this.centerY, { ...c.shot, style: 'rock' });
        }
      }
      if (this.openTimer <= 0) {
        this.mode = 'closed';
        this.timer = c.closedSeconds;
      }
    }
  }
}

// 6. Tar Pot: stationary. Lobs slow arcing tar at the player. Hard: lobs two
// fireballs and attacks more often.
export class TarPot extends WorldEnemy {
  setup() {
    super.setup();
    this.mode = 'idle';
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.tellTimer = 0;
    this.lobsLeft = 0;
    this.lobTimer = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = -1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs(p.centerY - this.centerY) <= c.rangeY;
    if (this.mode === 'idle') {
      if (!inRange) return;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
        this.facing = p.centerX >= this.centerX ? 1 : -1;
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'lob';
        this.lobsLeft = Math.max(1, c.lobs ?? 1);
        this.lobTimer = 0;
      }
      return;
    }
    if (this.mode === 'lob') {
      this.lobTimer -= dt;
      if (this.lobTimer <= 0 && this.lobsLeft > 0 && alive) {
        this.lobsLeft -= 1;
        this.lobTimer = c.lobGap ?? 0.25;
        const dx = p.centerX - this.centerX;
        const vx = Math.max(-c.lobVx * 1.8, Math.min(c.lobVx * 1.8, dx / 0.9));
        const extra = this.lobsLeft > 0 ? (this.lobsLeft % 2 === 0 ? -14 : 14) : 0;
        ctx.spawnShotVel(this, this.centerX, this.centerY, vx + extra, c.lobVy, {
          ...c.shot,
          gravity: c.gravity,
          style: this.hard ? 'fireball' : 'tar'
        });
      }
      if (this.lobsLeft <= 0 && this.lobTimer <= 0) {
        this.mode = 'idle';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 7. Vulture Drone: flying. Swoops when the player passes below it. Hard:
// drops a fireball while it climbs back up.
export class VultureDrone extends WorldEnemy {
  setup() {
    super.setup();
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.patrolW = this.def.pathW ?? this.p.patrolWidth;
    this.mode = 'patrol';
    this.t = 0;
    this.dir = 1;
    this.tellTimer = 0;
    this.cooldown = 0;
    this.tx = this.spawnX;
    this.ty = this.spawnY;
    this.dropped = false;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.mode === 'patrol') {
      this.x += this.dir * c.patrolSpeed * dt;
      if (this.x <= this.baseX) { this.x = this.baseX; this.dir = 1; }
      else if (this.x >= this.baseX + this.patrolW) { this.x = this.baseX + this.patrolW; this.dir = -1; }
      this.facing = this.dir;
      this.t += dt;
      this.y = this.baseY + Math.round(Math.sin(this.t * 3) * 2);
      if (alive && this.cooldown <= 0) {
        const dx = p.centerX - this.centerX;
        const below = p.centerY - this.centerY;
        if (Math.abs(dx) <= c.swoopRangeX && below > 6 && below <= c.swoopRangeY) {
          this.tx = Math.max(this.baseX - 48, Math.min(this.baseX + this.patrolW + 48, p.centerX - this.w / 2));
          this.ty = p.y - 4;
          this.mode = 'tell';
          this.tellTimer = c.tellSeconds;
          this.facing = dx >= 0 ? 1 : -1;
        }
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'swoop';
        this.dropped = false;
      }
      return;
    }
    if (this.mode === 'swoop') {
      const dx = this.tx - this.x;
      const dy = this.ty - this.y;
      const dist = Math.hypot(dx, dy);
      const step = c.swoopSpeed * dt;
      if (dist <= step || dist < 2) {
        this.x = this.tx;
        this.y = this.ty;
        this.mode = 'climb';
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.facing = dx >= 0 ? 1 : -1;
      }
      return;
    }
    if (this.mode === 'climb') {
      if (this.hard && !this.dropped && c.fireball && ctx.spawnShotVel && alive) {
        this.dropped = true;
        const vx = Math.max(-50, Math.min(50, (p.centerX - this.centerX) * 0.6));
        ctx.spawnShotVel(this, this.centerX, this.y + this.h, vx, 30, {
          ...c.fireball,
          style: 'fireball',
          gravity: c.fireball.gravity ?? 180
        });
      }
      const tx = this.baseX + this.patrolW / 2;
      const ty = this.baseY;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      const step = c.climbSpeed * dt;
      if (dist <= step || dist < 2) {
        this.x = tx;
        this.y = ty;
        this.mode = 'patrol';
        this.cooldown = c.restSeconds;
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
      }
    }
  }
}

// 8. Mirage Wisp: flying. Floats in a wave and fires a slow glow shot. Hard:
// fires 3 shots and moves faster.
export class MirageWisp extends WorldEnemy {
  setup() {
    super.setup();
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.pathW = this.def.pathW ?? this.p.pathW;
    this.pathH = this.def.pathH ?? this.p.pathH;
    this.t = 0;
    this.mode = 'float';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.t += dt;
    const a = this.t * c.pathSpeed;
    this.x = this.baseX + (this.pathW / 2) * (1 - Math.cos(a));
    this.y = this.baseY + (this.pathH / 2) * Math.sin(a * 2);
    this.facing = Math.cos(a) >= 0 ? 1 : -1;
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs(p.centerY - this.centerY) <= c.rangeY;
    if (this.mode === 'float') {
      if (!inRange) return;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
        this.facing = p.centerX >= this.centerX ? 1 : -1;
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        if (alive) {
          const n = Math.max(1, c.shots ?? 1);
          const base = Math.atan2(p.centerY - this.centerY, p.centerX - this.centerX);
          const spread = (c.spreadDegrees ?? 0) * Math.PI / 180;
          for (let i = 0; i < n; i++) {
            const ang = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
            ctx.spawnShotDir(this, this.centerX, this.centerY, Math.cos(ang), Math.sin(ang), { ...c.shot, style: 'glow' });
          }
        }
        this.mode = 'float';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 9. Dust Devil: flying. Spins, pulls the player toward it, and fires sand
// shots. Hard: pulls harder and drops embers.
export class DustDevil extends WorldEnemy {
  setup() {
    super.setup();
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.t = 0;
    this.mode = 'idle';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.emberTimer = (this.def.delay ?? this.p.firstDelaySeconds) + 0.6;
    this.emberDir = 1;
    this.pull = { range: this.def.pullRange ?? this.p.pullRange, strength: this.p.pullSpeed };
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = -1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.t += dt;
    this.y = this.baseY + Math.sin(this.t * 2.6) * 3;
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs(p.centerY - this.centerY) <= c.rangeY;
    if (this.mode === 'idle') {
      if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.mode = 'tell';
          this.tellTimer = c.tellSeconds;
          this.facing = p.centerX >= this.centerX ? 1 : -1;
        }
      }
    } else if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        if (alive) {
          ctx.spawnShotDir(this, this.centerX, this.centerY, p.centerX - this.centerX, p.centerY - this.centerY, { ...c.shot, style: 'sand' });
        }
        this.mode = 'idle';
        this.timer = c.restSeconds;
      }
    }
    if (this.hard && c.ember && ctx.spawnShotVel && alive) {
      this.emberTimer -= dt;
      if (this.emberTimer <= 0) {
        this.emberTimer = c.ember.gap ?? 1.1;
        ctx.spawnShotVel(this, this.centerX, this.y + this.h, this.emberDir * (c.ember.vx ?? 34), 26, {
          ...c.ember,
          style: 'ember',
          gravity: c.ember.gravity ?? 240
        });
        this.emberDir = -this.emberDir;
      }
    }
  }
}

// 10. Cinder Moth: flying. Circles a point and scatters glowing dust. Hard:
// the dust burns when it lands.
export class CinderMoth extends WorldEnemy {
  setup() {
    super.setup();
    this.cx = this.spawnX;
    this.cy = this.spawnY;
    this.angle = this.def.phase ?? 0;
    this.mode = 'orbit';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.angle += c.orbitSpeed * dt;
    this.x = this.cx + Math.cos(this.angle) * c.orbitRadius - this.w / 2;
    this.y = this.cy + Math.sin(this.angle * 1.3) * c.orbitRadius * 0.55 - this.h / 2;
    this.facing = Math.cos(this.angle) >= 0 ? 1 : -1;
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs(p.centerY - this.centerY) <= c.rangeY;
    if (this.mode === 'orbit') {
      if (!inRange) return;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        const d = c.dust;
        const n = Math.max(1, d.count ?? 4);
        const spread = (d.spread ?? 40) * Math.PI / 180;
        for (let i = 0; i < n; i++) {
          const a = n === 1 ? 0 : (i / (n - 1) - 0.5) * spread;
          ctx.spawnShotVel(this, this.centerX, this.centerY + 4, Math.sin(a) * d.speed, Math.cos(a) * d.speed * 0.45, {
            ...d,
            style: 'dust',
            gravity: d.gravity ?? 70
          });
        }
        this.mode = 'orbit';
        this.timer = c.restSeconds;
      }
    }
  }
}

export const WORLD_ENEMY_TYPES = {
  'sand-hopper': SandHopper,
  'dune-crawler': DuneCrawler,
  'sun-beetle': SunBeetle,
  'cactoid-turret': CactoidTurret,
  'sandstone-sentry': SandstoneSentry,
  'tar-pot': TarPot,
  'vulture-drone': VultureDrone,
  'mirage-wisp': MirageWisp,
  'dust-devil': DustDevil,
  'cinder-moth': CinderMoth
};

export function createWorldEnemy(def, enemiesCfg) {
  const EnemyClass = WORLD_ENEMY_TYPES[def.type];
  if (!EnemyClass) return null;
  return new EnemyClass(def, enemiesCfg[def.type] ?? {}, enemiesCfg);
}
