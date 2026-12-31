import { BaseEnemy } from './enemy.js';

// World 2 enemy set for Step 8B. Each type reads its tunables from
// data/settings.json under `enemies.<type>`; the `hard` block overrides the
// normal values when a level places the enemy with variant: "hard".
// behave() receives ctx: { player, spawnShot, spawnShotDir, spawnShotVel, spawnPatch }.

function merged(cfg, hard) {
  return hard ? { ...cfg, ...(cfg.hard ?? {}) } : { ...cfg };
}

const IDLE_MODE = {
  'snow-roller': 'idle',
  'penguin-sledder': 'patrol',
  'ice-crab': 'patrol',
  'icicle-dropper': 'idle',
  'snowman-turret': 'idle',
  'frozen-sentinel': 'idle',
  'snow-owl': 'fly',
  'frozen-bat': 'hang',
  'chill-wisp': 'float',
  'hail-cloud': 'drift'
};

class WinterEnemy extends BaseEnemy {
  setup() {
    this.hard = this.def.variant === 'hard' || this.def.hard === true;
    this.p = merged(this.cfg, this.hard);
    if (this.hard && this.cfg.hard) {
      this.maxHealth = this.def.maxHealth ?? this.cfg.hard.maxHealth ?? this.maxHealth;
      this.contactDamage = this.cfg.hard.contactDamage ?? this.contactDamage;
      this.health = this.maxHealth;
    }
  }
  onReset() { this.setup(); }
  onSpawn() { this.setup(); }
  // Taller hurtbox for shots, so low enemies can be hit by flat spark shots.
  hurtBox() {
    const b = this.box();
    const minH = 26;
    if (b.h >= minH) return b;
    const pad = minH - b.h;
    return { x: b.x, y: b.y - pad, w: b.w, h: b.h + pad };
  }
  onStun() {
    if (this.mode === 'tell') this.mode = IDLE_MODE[this.type] ?? 'idle';
    this.tellTimer = 0;
  }
}

// 1. Snow Roller: ground. Rolls a snowball along the floor toward the player.
// Hard: the snowball splits into two hopping balls when it hits a wall.
export class SnowRoller extends WinterEnemy {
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
      Math.abs(p.centerY - this.centerY) <= c.lineY;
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
          const ball = c.snowball;
          const half = ball.height / 2;
          const sx = this.centerX + this.facing * (this.w / 2 + 2);
          const sy = this.y + this.h - half - 1;
          const spec = { ...ball, style: 'snowball', gravity: 0 };
          if (this.hard && c.split) {
            spec.onLand = {
              split: c.split.count ?? 2,
              vx: c.split.vx ?? 62,
              vy: c.split.vy ?? -125,
              gravity: c.split.gravity ?? 260,
              damage: c.split.damage ?? ball.damage,
              width: c.split.width ?? 9,
              height: c.split.height ?? 9,
              lifetimeSeconds: c.split.lifetimeSeconds ?? 1.3,
              style: 'snowball'
            };
          }
          ctx.spawnShotVel(this, sx, sy, this.facing * ball.speed, 0, spec);
        }
        this.mode = 'idle';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 2. Penguin Sledder: ground. Slides across the ice, then slowly gets back up.
// Hard: slides faster and farther, and recovers faster.
export class PenguinSledder extends WinterEnemy {
  setup() {
    super.setup();
    this.mode = 'patrol';
    this.timer = 0;
    this.tellTimer = 0;
    this.slideLeft = 0;
    this.dir = 1;
    this.cooldown = this.def.delay ?? 0.6;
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
    if (this.mode === 'patrol') {
      this.x += this.dir * c.speed * dt;
      if (this.x <= this.pathMinX) this.dir = 1;
      else if (this.x >= this.pathMaxX) this.dir = -1;
      this.facing = this.dir;
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (alive && this.cooldown <= 0) {
        const dx = p.centerX - this.centerX;
        const dy = p.centerY - this.centerY;
        if (Math.abs(dx) <= c.slideRangeX && Math.abs(dy) <= c.lineY) {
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
        this.mode = 'slide';
        this.slideLeft = c.slideSeconds;
      }
      return;
    }
    if (this.mode === 'slide') {
      // The slide is not limited to the patrol stretch, so harder penguins
      // really do slide faster and farther before slowly getting back up.
      this.x += this.facing * c.slideSpeed * dt;
      this.slideLeft -= dt;
      if (this.x < 4) { this.x = 4; this.slideLeft = 0; }
      if (this.slideLeft <= 0) {
        this.mode = 'down';
        this.timer = c.downSeconds;
      }
      return;
    }
    if (this.mode === 'down') {
      // Slow to get back up. This is the safe moment to hit the penguin.
      this.timer -= dt;
      if (this.timer <= 0) {
        this.mode = 'patrol';
        this.dir = this.facing;
        this.cooldown = c.restSeconds;
      }
    }
  }
}

// 3. Ice Crab: ground. Sidesteps along the floor and fires ice shards from
// its claws. Hard: fires 3 shards in a wider fan and rests less.
export class IceCrab extends WinterEnemy {
  setup() {
    super.setup();
    this.mode = 'patrol';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.dir = 1;
    this.stepLeft = 14;
    this.pauseTimer = 0;
    this.pathMinX = this.def.pathMinX ?? this.spawnX - 40;
    this.pathMaxX = this.def.pathMaxX ?? this.spawnX + 40;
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
    if (this.mode === 'patrol') {
      if (alive) this.facing = p.centerX >= this.centerX ? 1 : -1;
      if (this.pauseTimer > 0) {
        this.pauseTimer -= dt;
      } else {
        this.x += this.dir * c.stepSpeed * 2.2 * dt;
        this.stepLeft -= c.stepSpeed * 2.2 * dt;
        if (this.stepLeft <= 0) {
          this.stepLeft = 14;
          this.dir = -this.dir;
          this.pauseTimer = c.stepPause ?? 0.5;
        }
        if (this.x <= this.pathMinX) { this.x = this.pathMinX; this.dir = 1; this.stepLeft = 14; }
        else if (this.x >= this.pathMaxX) { this.x = this.pathMaxX; this.dir = -1; this.stepLeft = 14; }
      }
      if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.mode = 'tell';
          this.tellTimer = c.tellSeconds;
        }
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        if (alive) {
          const n = Math.max(1, c.shards ?? 2);
          const base = Math.atan2(p.centerY - this.centerY, p.centerX - this.centerX);
          const spread = (n === 1 ? 0 : (c.spreadDegrees ?? 26)) * Math.PI / 180;
          for (let i = 0; i < n; i++) {
            const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
            ctx.spawnShotDir(this, this.centerX, this.centerY, Math.cos(a), Math.sin(a), { ...c.shot, style: 'shard' });
          }
        }
        this.mode = 'patrol';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 4. Icicle Dropper: stationary on a ceiling. Drops an icicle when the player
// passes under it. Hard: drops 3 in a row and rests less.
export class IcicleDropper extends WinterEnemy {
  setup() {
    super.setup();
    this.mode = 'idle';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.dropsLeft = 0;
    this.dropTimer = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = -1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    const below = alive ? p.centerY - this.centerY : 0;
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      below > 0;
    if (this.mode === 'idle') {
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
        this.mode = 'drop';
        this.dropsLeft = Math.max(1, c.drops ?? 1);
        this.dropTimer = 0;
      }
      return;
    }
    if (this.mode === 'drop') {
      this.dropTimer -= dt;
      if (this.dropTimer <= 0 && this.dropsLeft > 0) {
        this.dropsLeft -= 1;
        this.dropTimer = c.dropGap ?? 0.24;
        if (alive) {
          ctx.spawnShotVel(this, this.centerX, this.y + this.h, 0, c.shot.speed ?? 40, {
            ...c.shot,
            style: 'icicle',
            gravity: c.shot.gravity ?? 330
          });
        }
        if (this.dropsLeft <= 0) {
          this.mode = 'idle';
          this.timer = c.restSeconds;
        }
      }
    }
  }
}

// 5. Snowman Turret: stationary. Throws snowballs in high arcs in a fan.
// Hard: throws 5 arcs and has more health.
export class SnowmanTurret extends WinterEnemy {
  setup() {
    super.setup();
    this.mode = 'idle';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.arcsLeft = 0;
    this.arcTimer = 0;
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
        this.mode = 'throw';
        this.arcsLeft = Math.max(1, c.arcs ?? 3);
        this.arcTimer = 0;
      }
      return;
    }
    if (this.mode === 'throw') {
      this.arcTimer -= dt;
      if (this.arcTimer <= 0 && this.arcsLeft > 0) {
        const total = Math.max(1, c.arcs ?? 3);
        const index = total - this.arcsLeft;
        const t = total > 1 ? (index / (total - 1) - 0.5) * 2 : 0;
        this.arcsLeft -= 1;
        this.arcTimer = c.arcGap ?? 0.26;
        if (alive) {
          const dx = p.centerX - this.centerX;
          const vx = Math.max(-70, Math.min(70, dx * 0.45)) + t * (c.spreadVx ?? 54);
          const vy = (c.lobVy ?? -190) - Math.abs(t) * 8;
          ctx.spawnShotVel(this, this.centerX, this.y + 6, vx, vy, {
            ...c.shot,
            gravity: c.gravity ?? 300,
            style: 'snowball'
          });
        }
        if (this.arcsLeft <= 0) {
          this.mode = 'idle';
          this.timer = c.restSeconds;
        }
      }
    }
  }
}

// 6. Frozen Sentinel: stationary. Flashes, then sweeps a floor ice beam.
// Hard: faster, and also fires a ceiling beam (roll under it).
export class FrozenSentinel extends WinterEnemy {
  setup() {
    super.setup();
    this.mode = 'idle';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.beamTimer = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = -1;
  }

  // Live beam boxes (floor, plus ceiling on hard) for damage and drawing.
  beamBoxes() {
    const c = this.p;
    const range = c.beamRange ?? 118;
    const x = this.centerX - range;
    const w = range * 2;
    const boxes = [{ x, y: this.y + this.h - (c.beamHeight ?? 14), w, h: c.beamHeight ?? 14, slot: 'floor' }];
    if (this.hard && c.ceiling) {
      const ch = c.ceilHeight ?? 12;
      const cy = this.y + this.h - (c.ceilOffset ?? 30) - ch;
      boxes.push({ x, y: cy, w, h: ch, slot: 'ceiling' });
    }
    return boxes;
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
        this.mode = 'beam';
        this.beamTimer = c.beamSeconds;
      }
      return;
    }
    if (this.mode === 'beam') {
      this.beamTimer = Math.max(0, this.beamTimer - dt);
      if (alive) {
        const body = p.bodyBox();
        for (const b of this.beamBoxes()) {
          if (body.x < b.x + b.w && body.x + body.w > b.x && body.y < b.y + b.h && body.y + body.h > b.y) {
            p.takeHit(c.damage, this.centerX);
            break;
          }
        }
      }
      if (this.beamTimer <= 0) {
        this.mode = 'idle';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 7. Snow Owl: flying. Floats in an arc and drops a feather shot.
// Hard: drops 3 feathers in a spread and moves faster.
export class SnowOwl extends WinterEnemy {
  setup() {
    super.setup();
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.pathW = this.def.pathW ?? this.p.pathW;
    this.pathH = this.def.pathH ?? this.p.pathH;
    this.t = 0;
    this.mode = 'fly';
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
    this.y = this.baseY + (this.pathH / 2) * Math.sin(a * 1.7);
    this.facing = Math.cos(a) >= 0 ? 1 : -1;
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs(p.centerY - this.centerY) <= c.rangeY;
    if (this.mode === 'fly') {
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
          const n = Math.max(1, c.feathers ?? 1);
          const base = Math.atan2(Math.max(40, p.centerY - this.centerY), p.centerX - this.centerX);
          const spread = (c.spreadDegrees ?? 0) * Math.PI / 180;
          const speed = c.shot.speed ?? 88;
          for (let i = 0; i < n; i++) {
            const ang = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
            ctx.spawnShotVel(this, this.centerX, this.centerY + 4, Math.cos(ang) * speed, Math.sin(ang) * speed, {
              ...c.shot,
              style: 'feather',
              gravity: c.shot.gravity ?? 30
            });
          }
        }
        this.mode = 'fly';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 8. Frozen Bat: flying. Swoops once when the player comes near.
// Hard: swoops twice and moves faster.
export class FrozenBat extends WinterEnemy {
  setup() {
    super.setup();
    this.homeX = this.spawnX;
    this.homeY = this.spawnY;
    this.t = 0;
    this.mode = 'hang';
    this.tellTimer = 0;
    this.cooldown = 0;
    this.swoopsLeft = 0;
    this.tx = this.spawnX;
    this.ty = this.spawnY;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = -1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.mode === 'hang') {
      this.t += dt;
      this.y = this.homeY + Math.sin(this.t * 4) * 2;
      if (alive && this.cooldown <= 0) {
        const dx = p.centerX - this.centerX;
        const dy = p.centerY - this.centerY;
        if (Math.abs(dx) <= c.swoopRangeX && Math.abs(dy) <= c.swoopRangeY) {
          this.mode = 'tell';
          this.tellTimer = c.tellSeconds;
          this.facing = dx >= 0 ? 1 : -1;
          this.swoopsLeft = (this.hard ? Math.max(1, c.swoops ?? 2) : 1) - 1;
        }
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.retarget(p);
        this.mode = 'swoop';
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
        if (this.swoopsLeft > 0 && alive) {
          this.swoopsLeft -= 1;
          this.retarget(p);
        } else {
          this.mode = 'climb';
        }
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.facing = dx >= 0 ? 1 : -1;
      }
      return;
    }
    if (this.mode === 'climb') {
      const dx = this.homeX - this.x;
      const dy = this.homeY - this.y;
      const dist = Math.hypot(dx, dy);
      const step = c.climbSpeed * dt;
      if (dist <= step || dist < 2) {
        this.x = this.homeX;
        this.y = this.homeY;
        this.mode = 'hang';
        this.cooldown = c.restSeconds;
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
      }
    }
  }

  retarget(p) {
    if (!p) return;
    const homeX = this.homeX;
    this.tx = Math.max(homeX - 110, Math.min(homeX + 110, p.x));
    this.ty = p.y + 6;
    this.facing = p.centerX >= this.centerX ? 1 : -1;
  }
}

// 9. Chill Wisp: flying. Floats in a wave and blows a gust that pushes the
// player away. Hard: the gust also slows the player.
export class ChillWisp extends WinterEnemy {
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
    this.gustLeft = 0;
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
    this.y = this.baseY + (this.pathH / 2) * Math.sin(a * 1.6);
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
        this.mode = 'gust';
        this.gustLeft = c.gustSeconds;
      }
      return;
    }
    if (this.mode === 'gust') {
      this.gustLeft -= dt;
      if (alive) {
        const dx = p.centerX - this.centerX;
        if (Math.abs(dx) <= c.gustRange && typeof p.nudgeX === 'function') {
          const dir = dx === 0 ? this.facing : Math.sign(dx);
          p.nudgeX(dir * c.gustSpeed * dt);
          if (this.hard && c.slowSeconds) {
            p.slowTimer = Math.max(p.slowTimer ?? 0, c.slowSeconds);
            p.slowFactor = Math.min(p.slowFactor ?? 1, c.slowFactor ?? 0.55);
          }
        }
      }
      if (this.gustLeft <= 0) {
        this.mode = 'float';
        this.timer = c.restSeconds;
      }
    }
  }
}

// 10. Hail Cloud: flying. Drifts side to side and drops hail in a vertical
// line at the player. Hard: drops 2 lines at once and drifts faster.
export class HailCloud extends WinterEnemy {
  setup() {
    super.setup();
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.driftRange = this.def.driftRange ?? this.p.driftRange;
    this.dir = 1;
    this.t = 0;
    this.mode = 'drift';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.volleyLeft = 0;
    this.dropTimer = 0;
    this.lineXs = [];
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.t += dt;
    this.x += this.dir * c.driftSpeed * dt;
    if (this.x <= this.baseX) { this.x = this.baseX; this.dir = 1; }
    else if (this.x >= this.baseX + this.driftRange) { this.x = this.baseX + this.driftRange; this.dir = -1; }
    this.y = this.baseY + Math.sin(this.t * 2.2) * 2;
    this.facing = this.dir;
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs(p.centerY - this.centerY) <= c.rangeY;
    if (this.mode === 'drift') {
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
        const lines = Math.max(1, c.lines ?? 1);
        const gap = c.lineGap ?? 46;
        const px = p ? p.centerX : this.centerX;
        this.lineXs = [px - (c.shot.width ?? 6) / 2];
        if (lines > 1) this.lineXs.push(px + (this.dir >= 0 ? gap : -gap) - (c.shot.width ?? 6) / 2);
        this.mode = 'hail';
        this.volleyLeft = 1;
        this.dropTimer = 0;
      }
      return;
    }
    if (this.mode === 'hail') {
      this.dropTimer -= dt;
      if (this.volleyLeft > 0 && this.dropTimer <= 0) {
        this.volleyLeft -= 1;
        this.dropTimer = 0.28;
        if (alive) {
          const n = Math.max(1, c.hailCount ?? 6);
          const w = c.shot.width ?? 6;
          for (const lx of this.lineXs) {
            for (let i = 0; i < n; i++) {
              ctx.spawnShotVel(this, lx + w / 2, this.y + 6 + i * (c.hailGapY ?? 26), 0, c.hailSpeed ?? 150, {
                ...c.shot,
                style: 'hail',
                gravity: c.shot.gravity ?? 120
              });
            }
          }
        }
      }
      if (this.volleyLeft <= 0 && this.dropTimer <= 0) {
        this.mode = 'drift';
        this.timer = c.restSeconds;
      }
    }
  }
}

export const WINTER_ENEMY_TYPES = {
  'snow-roller': SnowRoller,
  'penguin-sledder': PenguinSledder,
  'ice-crab': IceCrab,
  'icicle-dropper': IcicleDropper,
  'snowman-turret': SnowmanTurret,
  'frozen-sentinel': FrozenSentinel,
  'snow-owl': SnowOwl,
  'frozen-bat': FrozenBat,
  'chill-wisp': ChillWisp,
  'hail-cloud': HailCloud
};

export function createWinterEnemy(def, enemiesCfg) {
  const EnemyClass = WINTER_ENEMY_TYPES[def.type];
  if (!EnemyClass) return null;
  return new EnemyClass(def, enemiesCfg[def.type] ?? {}, enemiesCfg);
}
