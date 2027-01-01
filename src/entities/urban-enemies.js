import { BaseEnemy } from './enemy.js';

// World 3 enemy set for Step 8C. Each type reads its tunables from
// data/settings.json under `enemies.<type>`; the `hard` block overrides the
// normal values when a level places the enemy with variant: "hard".
// behave() receives ctx: { player, spawnShot, spawnShotDir, spawnShotVel, spawnPatch }.

function merged(cfg, hard) {
  return hard ? { ...cfg, ...(cfg.hard ?? {}) } : { ...cfg };
}

const IDLE_MODE = {
  'trash-can-bot': 'hidden',
  'pipe-snake': 'hidden',
  'sewer-rat': 'run',
  'roller-drum': 'rest',
  'traffic-light-turret': 'idle',
  'neon-sign': 'idle',
  'steam-valve': 'idle',
  'scrap-pigeon': 'fly',
  'patrol-drone': 'fly',
  'sludge-blob': 'float'
};

class UrbanEnemy extends BaseEnemy {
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
  // Taller hurtbox for shots, so low enemies can be hit by flat shots.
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

// 1. Trash Can Bot: ground. Pops out of a trash can, throws trash in an arc,
// then hides again. Hard: throws 3 pieces and has more health.
export class TrashCanBot extends UrbanEnemy {
  setup() {
    super.setup();
    this.mode = 'hidden';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.throwsLeft = 0;
    this.throwTimer = 0;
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
    if (this.mode === 'hidden') {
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
        this.throwsLeft = Math.max(1, c.trashCount ?? 1);
        this.throwTimer = 0;
      }
      return;
    }
    if (this.mode === 'throw') {
      this.throwTimer -= dt;
      if (this.throwTimer <= 0 && this.throwsLeft > 0) {
        const total = Math.max(1, c.trashCount ?? 1);
        const idx = total - this.throwsLeft;
        this.throwsLeft -= 1;
        this.throwTimer = c.trashGap ?? 0.22;
        if (alive) {
          const dx = p.centerX - this.centerX;
          const base = Math.max(-74, Math.min(74, dx * 0.55));
          const fan = total > 1 ? (idx - (total - 1) / 2) * 24 : 0;
          ctx.spawnShotVel(this, this.centerX, this.y + 6, base + fan, c.lobVy ?? -175, {
            ...c.shot,
            gravity: c.gravity ?? 300,
            style: 'trash'
          });
        }
        if (this.throwsLeft <= 0) {
          this.mode = 'hidden';
          this.timer = c.restSeconds;
        }
      }
    }
  }
}

// 2. Pipe Snake: ground. Slides out of a pipe and lunges toward the player,
// then slides back in. Hard: vents burning steam at the end of the lunge.
export class PipeSnake extends UrbanEnemy {
  setup() {
    super.setup();
    this.baseY = this.spawnY;
    this.hideY = this.spawnY + this.h + 6;
    this.mode = 'hidden';
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.pathMinX = this.def.pathMinX ?? this.spawnX - (this.p.lungeRange + 8);
    this.pathMaxX = this.def.pathMaxX ?? this.spawnX + (this.p.lungeRange + 8);
    this.targetX = this.spawnX;
    this.x = this.spawnX;
    this.y = this.hideY;
    this.facing = 1;
  }

  get inPipe() { return this.mode === 'hidden' || this.mode === 'tell'; }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    const inRange = alive &&
      Math.abs(p.centerX - this.spawnX - this.w / 2) <= c.rangeX &&
      Math.abs(p.centerY - (this.baseY + this.h / 2)) <= c.lineY;
    if (this.mode === 'hidden') {
      this.y = this.hideY;
      this.x = this.spawnX;
      if (!inRange) return;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
        this.facing = p.centerX >= this.spawnX + this.w / 2 ? 1 : -1;
      }
      return;
    }
    if (this.mode === 'tell') {
      this.y = this.hideY;
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.targetX = Math.max(this.pathMinX, Math.min(this.pathMaxX, this.spawnX + this.facing * c.lungeRange));
        this.y = this.baseY;
        this.mode = 'out';
      }
      return;
    }
    if (this.mode === 'out') {
      const dx = this.targetX - this.x;
      const step = c.lungeSpeed * dt;
      if (Math.abs(dx) <= step || Math.abs(dx) < 1) {
        this.x = this.targetX;
        if (this.hard && c.steam && ctx.spawnShotVel && alive) {
          const n = Math.max(1, c.steam.count ?? 2);
          for (let i = 0; i < n; i++) {
            const off = (i - (n - 1) / 2) * 10;
            ctx.spawnShotVel(this, this.centerX + off, this.y + 2, off * 0.6, -c.steam.speed, {
              ...c.steam,
              style: 'steam',
              gravity: 40
            });
          }
          if (c.fire && ctx.spawnPatch) ctx.spawnPatch(this, this.centerX, this.y + this.h, { ...c.fire, kind: 'fire' });
        }
        this.mode = 'back';
      } else {
        this.x += Math.sign(dx) * step;
      }
      return;
    }
    if (this.mode === 'back') {
      const dx = this.spawnX - this.x;
      const step = (c.returnSpeed ?? 95) * dt;
      if (Math.abs(dx) <= step || Math.abs(dx) < 1) {
        this.x = this.spawnX;
        this.y = this.hideY;
        this.mode = 'hidden';
        this.timer = c.restSeconds;
      } else {
        this.x += Math.sign(dx) * step;
      }
    }
  }
}

// 3. Sewer Rat: ground. Runs fast along its stretch and turns at the ledges.
// Hard: leaves a toxic puddle trail.
export class SewerRat extends UrbanEnemy {
  setup() {
    super.setup();
    this.mode = 'run';
    this.dir = 1;
    this.pathMinX = this.def.pathMinX ?? this.spawnX - 48;
    this.pathMaxX = this.def.pathMaxX ?? this.spawnX + 48;
    this.trailAcc = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    let speed = c.speed;
    if (alive && Math.abs(p.centerX - this.centerX) <= c.fleeRangeX && Math.abs(p.centerY - this.centerY) <= c.lineY) {
      speed = c.fleeSpeed ?? c.speed;
    }
    const step = speed * dt;
    this.x += this.dir * step;
    this.facing = this.dir;
    if (this.x <= this.pathMinX) { this.x = this.pathMinX; this.dir = 1; }
    else if (this.x >= this.pathMaxX) { this.x = this.pathMaxX; this.dir = -1; }
    if (this.hard && c.trail && ctx.spawnPatch) {
      this.trailAcc += step;
      if (this.trailAcc >= (c.trail.gap ?? 26)) {
        this.trailAcc = 0;
        ctx.spawnPatch(this, this.centerX, this.y + this.h, { ...c.trail, kind: 'sludge' });
      }
    }
  }
}

// 4. Roller Drum: ground. Rolls along the floor and bounces off the walls at
// the ends of its stretch. Hard: rolls faster and leaves toxic puddles.
export class RollerDrum extends UrbanEnemy {
  setup() {
    super.setup();
    this.mode = 'rest';
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.dir = 1;
    this.pathMinX = this.def.pathMinX ?? this.spawnX - 64;
    this.pathMaxX = this.def.pathMaxX ?? this.spawnX + 64;
    this.trailAcc = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    if (this.mode === 'rest') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.mode = 'roll';
        this.trailAcc = 0;
      }
      return;
    }
    const step = c.rollSpeed * dt;
    this.x += this.dir * step;
    this.facing = this.dir;
    if (this.hard && c.trail && ctx.spawnPatch) {
      this.trailAcc += step;
      if (this.trailAcc >= (c.trail.gap ?? 30)) {
        this.trailAcc = 0;
        ctx.spawnPatch(this, this.centerX, this.y + this.h, { ...c.trail, kind: 'sludge' });
      }
    }
    let hit = false;
    if (this.x <= this.pathMinX) { this.x = this.pathMinX; hit = true; }
    else if (this.x >= this.pathMaxX) { this.x = this.pathMaxX; hit = true; }
    if (hit) {
      this.dir = -this.dir;
      this.mode = 'rest';
      this.timer = c.bouncePauseSeconds ?? 0.3;
    }
  }
}

// 5. Traffic Light Turret: stationary. Cycles green -> yellow (tell) -> red
// and fires a burst. Hard: 5 shots from both sides, faster cycle.
export class TrafficLightTurret extends UrbanEnemy {
  setup() {
    super.setup();
    this.mode = 'idle';
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.shotsLeft = 0;
    this.shotTimer = 0;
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
        this.mode = 'yellow';
        this.tellTimer = c.yellowSeconds ?? 0.55;
        this.facing = p.centerX >= this.centerX ? 1 : -1;
      }
      return;
    }
    if (this.mode === 'yellow') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'burst';
        this.shotsLeft = Math.max(1, c.burstCount ?? 3);
        this.shotTimer = 0;
      }
      return;
    }
    if (this.mode === 'burst') {
      this.shotTimer -= dt;
      if (this.shotTimer <= 0 && this.shotsLeft > 0) {
        this.shotsLeft -= 1;
        this.shotTimer = c.burstGap ?? 0.2;
        if (alive) {
          this.facing = p.centerX >= this.centerX ? 1 : -1;
          const dx = p.centerX - this.centerX;
          const dy = p.centerY - this.centerY;
          ctx.spawnShotDir(this, this.centerX, this.centerY - 6, dx, dy, { ...c.shot, style: 'light' });
          if (this.hard && c.bothSides) {
            ctx.spawnShotDir(this, this.centerX, this.centerY - 6, -dx, -dy, { ...c.shot, style: 'light' });
          }
        }
        if (this.shotsLeft <= 0) {
          this.mode = 'idle';
          this.timer = c.restSeconds;
        }
      }
    }
  }
}

// 6. Neon Sign: stationary. Flashes, then fires bolts in a turning pattern.
// Hard: turns faster and fires 2 bolts at once (opposite directions).
export class NeonSign extends UrbanEnemy {
  setup() {
    super.setup();
    this.mode = 'idle';
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.tellTimer = 0;
    this.volleysLeft = 0;
    this.boltTimer = 0;
    this.volleyIndex = 0;
    this.baseAngle = 0;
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
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        if (alive) this.baseAngle = Math.atan2(p.centerY - this.centerY, p.centerX - this.centerX);
        this.mode = 'fire';
        this.volleysLeft = Math.max(1, c.volleys ?? 4);
        this.volleyIndex = 0;
        this.boltTimer = 0;
      }
      return;
    }
    if (this.mode === 'fire') {
      this.boltTimer -= dt;
      if (this.boltTimer <= 0 && this.volleysLeft > 0) {
        this.volleysLeft -= 1;
        this.boltTimer = c.boltGap ?? 0.15;
        const turn = ((c.turnDegrees ?? 28) * Math.PI) / 180;
        const ang = this.baseAngle + this.volleyIndex * turn;
        this.volleyIndex += 1;
        const pairs = this.hard ? Math.max(1, c.pairs ?? 2) : 1;
        if (alive) {
          for (let k = 0; k < pairs; k++) {
            const a = ang + k * Math.PI;
            ctx.spawnShotDir(this, this.centerX, this.centerY, Math.cos(a), Math.sin(a), { ...c.shot, style: 'neon' });
          }
        }
        if (this.volleysLeft <= 0) {
          this.mode = 'idle';
          this.timer = c.restSeconds;
        }
      }
    }
  }
}

// 7. Steam Valve: stationary. Bursts steam upward in a set rhythm. Hard:
// toxic gas in a wider arc and more often.
export class SteamValve extends UrbanEnemy {
  setup() {
    super.setup();
    this.mode = 'idle';
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.tellTimer = 0;
    this.puffsLeft = 0;
    this.puffTimer = 0;
    this.puffIndex = 0;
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
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'burst';
        this.puffsLeft = Math.max(1, c.count ?? 3);
        this.puffIndex = 0;
        this.puffTimer = 0;
      }
      return;
    }
    if (this.mode === 'burst') {
      this.puffTimer -= dt;
      if (this.puffTimer <= 0 && this.puffsLeft > 0) {
        const total = Math.max(1, c.count ?? 3);
        this.puffsLeft -= 1;
        this.puffTimer = c.gap ?? 0.12;
        if (alive) {
          const shot = c.shot;
          const speed = shot.speed ?? 95;
          const spread = ((c.spreadDegrees ?? 0) * Math.PI) / 180;
          const t = total > 1 ? (this.puffIndex / (total - 1) - 0.5) : 0;
          this.puffIndex += 1;
          const a = t * spread;
          const vx = Math.sin(a) * speed;
          const vy = -Math.cos(a) * speed;
          ctx.spawnShotVel(this, this.centerX, this.y + 4, vx, vy, {
            ...shot,
            style: this.hard ? 'gas' : 'steam',
            gravity: shot.gravity ?? 60
          });
        }
        if (this.puffsLeft <= 0) {
          this.mode = 'idle';
          this.timer = c.restSeconds;
        }
      }
    }
  }
}

// 8. Scrap Pigeon: flying. Drops one metal can from above. Hard: dives toward
// the player and drops 2 bombs.
export class ScrapPigeon extends UrbanEnemy {
  setup() {
    super.setup();
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.patrolW = this.def.pathW ?? this.p.patrolW ?? 80;
    this.mode = 'fly';
    this.dir = 1;
    this.t = 0;
    this.tellTimer = 0;
    this.cooldown = 0;
    this.bombsLeft = 0;
    this.bombTimer = 0;
    this.tx = this.spawnX;
    this.ty = this.spawnY;
    this.diveTimer = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  dropCan(ctx, player) {
    const c = this.p;
    const dx = player ? player.centerX - this.centerX : 0;
    const vx = this.hard ? Math.max(-(c.aimVx ?? 36), Math.min(c.aimVx ?? 36, dx * 0.35)) : 0;
    ctx.spawnShotVel(this, this.centerX, this.y + this.h, vx, c.shot.vy ?? 20, {
      ...c.shot,
      style: 'can',
      gravity: c.shot.gravity ?? 230
    });
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.mode === 'fly') {
      this.x += this.dir * c.patrolSpeed * dt;
      if (this.x <= this.baseX) { this.x = this.baseX; this.dir = 1; }
      else if (this.x >= this.baseX + this.patrolW) { this.x = this.baseX + this.patrolW; this.dir = -1; }
      this.facing = this.dir;
      this.t += dt;
      this.y = this.baseY + Math.round(Math.sin(this.t * 3.2) * 2);
      if (alive && this.cooldown <= 0) {
        const dx = p.centerX - this.centerX;
        const below = p.centerY - this.centerY;
        if (Math.abs(dx) <= c.rangeX && below > 4 && below <= c.rangeY) {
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
        this.bombsLeft = Math.max(1, c.bombs ?? 1);
        this.bombTimer = 0;
        if (this.hard && c.dive) {
          this.mode = 'dive';
          this.diveTimer = c.diveSeconds ?? 0.6;
          this.tx = Math.max(this.baseX - 40, Math.min(this.baseX + this.patrolW + 40, alive ? p.centerX - this.w / 2 : this.x));
          this.ty = Math.max(48, Math.min(this.baseY + 120, alive ? p.y - 12 : this.y + 30));
          this.bombsLeft -= 1;
          this.dropCan(ctx, p);
          this.bombTimer = c.dropGap ?? 0.2;
        } else {
          this.mode = 'drop';
        }
      }
      return;
    }
    if (this.mode === 'drop') {
      this.bombTimer -= dt;
      if (this.bombTimer <= 0 && this.bombsLeft > 0) {
        this.bombsLeft -= 1;
        this.bombTimer = c.dropGap ?? 0.2;
        if (alive) this.dropCan(ctx, p);
        if (this.bombsLeft <= 0) {
          this.mode = 'fly';
          this.cooldown = c.restSeconds;
        }
      }
      return;
    }
    if (this.mode === 'dive') {
      this.diveTimer -= dt;
      this.bombTimer -= dt;
      if (this.bombsLeft > 0 && this.bombTimer <= 0 && alive) {
        this.bombsLeft -= 1;
        this.bombTimer = c.dropGap ?? 0.2;
        this.dropCan(ctx, p);
      }
      const dx = this.tx - this.x;
      const dy = this.ty - this.y;
      const dist = Math.hypot(dx, dy);
      const step = c.diveSpeed * dt;
      if (dist > step && dist >= 2 && this.diveTimer > 0) {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.facing = dx >= 0 ? 1 : -1;
      } else {
        if (this.bombsLeft > 0 && alive) {
          this.bombsLeft = 0;
          this.dropCan(ctx, p);
        }
        this.mode = 'climb';
      }
      return;
    }
    if (this.mode === 'climb') {
      const tx = this.baseX + this.patrolW / 2;
      const ty = this.baseY;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      const step = (c.climbSpeed ?? 90) * dt;
      if (dist <= step || dist < 2) {
        this.x = tx;
        this.y = ty;
        this.mode = 'fly';
        this.cooldown = c.restSeconds;
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.facing = dx >= 0 ? 1 : -1;
      }
    }
  }
}

// 9. Patrol Drone: flying. Flies back and forth and fires a single shot.
// Hard: fires 2 shots and follows the player's height.
export class PatrolDrone extends UrbanEnemy {
  setup() {
    super.setup();
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.patrolW = this.def.pathW ?? this.p.patrolW ?? 80;
    this.mode = 'fly';
    this.dir = 1;
    this.t = 0;
    this.tellTimer = 0;
    this.timer = this.def.delay ?? this.p.firstDelaySeconds;
    this.shotsLeft = 0;
    this.shotTimer = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    if (this.mode === 'fly') {
      this.x += this.dir * c.patrolSpeed * dt;
      if (this.x <= this.baseX) { this.x = this.baseX; this.dir = 1; }
      else if (this.x >= this.baseX + this.patrolW) { this.x = this.baseX + this.patrolW; this.dir = -1; }
      this.facing = this.dir;
      this.t += dt;
      let yTarget = this.baseY + Math.sin(this.t * 2.6) * 2;
      if (this.hard && c.trackY && alive) {
        const rangeY = c.trackRangeY ?? 44;
        const want = p.y + p.h / 2 - this.h / 2;
        yTarget = Math.max(this.baseY - rangeY, Math.min(this.baseY + rangeY, want));
        const maxStep = (c.trackSpeed ?? 52) * dt;
        this.y += Math.max(-maxStep, Math.min(maxStep, yTarget - this.y));
      } else {
        this.y = yTarget;
      }
      const inRange = alive &&
        Math.abs(p.centerX - this.centerX) <= c.rangeX &&
        Math.abs(p.centerY - this.centerY) <= c.rangeY;
      if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.mode = 'tell';
          this.tellTimer = c.tellSeconds;
          this.facing = p.centerX >= this.centerX ? 1 : -1;
        }
      }
      return;
    }
    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'burst';
        this.shotsLeft = Math.max(1, c.shots ?? 1);
        this.shotTimer = 0;
      }
      return;
    }
    if (this.mode === 'burst') {
      this.shotTimer -= dt;
      if (this.shotTimer <= 0 && this.shotsLeft > 0) {
        this.shotsLeft -= 1;
        this.shotTimer = c.shotGap ?? 0.22;
        if (alive) {
          this.facing = p.centerX >= this.centerX ? 1 : -1;
          ctx.spawnShotDir(this, this.centerX, this.centerY, p.centerX - this.centerX, p.centerY - this.centerY, { ...c.shot, style: 'drone' });
        }
        if (this.shotsLeft <= 0) {
          this.mode = 'fly';
          this.timer = c.restSeconds;
        }
      }
    }
  }
}

// 10. Sludge Blob: flying. Floats toward the player and splits in two when
// shot. Hard: the halves spit sludge at the player.
export class SludgeBlob extends UrbanEnemy {
  setup() {
    super.setup();
    this.child = Boolean(this.def.child);
    this.parentId = this.def.parentId ?? null;
    if (this.child) {
      this.maxHealth = this.def.halfHealth ?? this.p.halfHealth ?? this.maxHealth;
      this.health = this.maxHealth;
      if (this.p.halfContactDamage != null) this.contactDamage = this.p.halfContactDamage;
      this.ephemeral = true;
    } else if (this.system && typeof this.system.removeChildrenOf === 'function') {
      this.system.removeChildrenOf(this.def.id);
    }
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.mode = 'float';
    this.t = (this.spawnX * 0.013) % 6;
    this.tellTimer = 0;
    this.timer = this.child ? (this.p.halfRestSeconds ?? 1.2) : (this.def.delay ?? this.p.firstDelaySeconds);
    this.spitsLeft = 0;
    this.spitTimer = 0;
    this.hopTimer = 0;
    this.hopVy = 0;
    this.hopVx = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = -1;
  }

  split() {
    if (!this.system || typeof this.system.addEnemy !== 'function') return;
    const c = this.p;
    const cw = c.halfWidth ?? 16;
    const ch = c.halfHeight ?? 13;
    const feetY = Math.round(this.y + this.h);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const def = {
        ...this.def,
        id: `${this.def.id}-half-${i + 1}`,
        x: Math.round(this.centerX - cw / 2 + side * (cw * 0.6)),
        feetY,
        w: cw,
        h: ch,
        child: true,
        parentId: this.def.id
      };
      delete def.variant;
      if (this.hard) def.variant = 'hard';
      const child = new SludgeBlob(def, this.cfg, this.global);
      child.system = this.system;
      this.system.addEnemy(child);
      child.spawn();
      child.x = Math.max(2, Math.min(this.centerX - cw / 2 + side * (cw * 0.6), this.centerX - cw / 2 + side * 26));
      child.y = this.y + this.h - ch;
      child.baseX = child.x;
      child.baseY = child.y;
      child.hopTimer = c.hopSeconds ?? 0.55;
      child.hopVx = side * (c.hopVx ?? 42);
      child.hopVy = c.hopVy ?? -85;
    }
  }

  takeDamage(amount, shot) {
    if (!this.active) return false;
    const dmg = Math.max(0, amount);
    if (!this.child && this.p.split && this.health - dmg <= 0) {
      this.health = 1;
      this.split();
      this.defeat(false);
      return true;
    }
    return super.takeDamage(amount);
  }

  behave(dt, ctx) {
    const c = this.p;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    this.t += dt;
    if (this.hopTimer > 0) {
      this.hopTimer -= dt;
      this.hopVy += (c.hopGravity ?? 260) * dt;
      this.x += this.hopVx * dt;
      this.y += this.hopVy * dt;
      if (this.hopTimer <= 0) {
        this.hopTimer = 0;
        this.x = this.baseX;
        this.y = this.baseY;
      }
    } else if (alive) {
      const floatSpeed = this.child ? (c.halfFloatSpeed ?? 34) : (c.floatSpeed ?? 24);
      const dx = p.centerX - this.centerX;
      const dy = p.centerY - this.centerY;
      const dist = Math.hypot(dx, dy) || 1;
      const step = Math.min(floatSpeed * dt, dist);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.x = Math.max(this.baseX - (c.leashX ?? 72), Math.min(this.baseX + (c.leashX ?? 72), this.x));
      this.y = Math.max(this.baseY - (c.leashY ?? 44), Math.min(this.baseY + (c.leashY ?? 44), this.y));
      if (Math.abs(dx) > 2) this.facing = dx >= 0 ? 1 : -1;
    }
    if (this.child && this.hard && c.halfSpits) {
      const inRange = alive &&
        Math.abs(p.centerX - this.centerX) <= (c.rangeX ?? 210) &&
        Math.abs(p.centerY - this.centerY) <= (c.rangeY ?? 170);
      if (this.mode === 'float') {
        if (!inRange) return;
        this.timer -= dt;
        if (this.timer <= 0) {
          this.mode = 'tell';
          this.tellTimer = c.halfTellSeconds ?? 0.32;
        }
        return;
      }
      if (this.mode === 'tell') {
        this.tellTimer = Math.max(0, this.tellTimer - dt);
        if (this.tellTimer <= 0) {
          this.mode = 'spit';
          this.spitsLeft = Math.max(1, c.halfSpits);
          this.spitTimer = 0;
        }
        return;
      }
      if (this.mode === 'spit') {
        this.spitTimer -= dt;
        if (this.spitTimer <= 0 && this.spitsLeft > 0) {
          this.spitsLeft -= 1;
          this.spitTimer = c.halfSpitGap ?? 0.25;
          if (alive) {
            ctx.spawnShotDir(this, this.centerX, this.centerY, p.centerX - this.centerX, p.centerY - this.centerY, { ...c.shot, style: 'sludge' });
          }
          if (this.spitsLeft <= 0) {
            this.mode = 'float';
            this.timer = c.halfRestSeconds ?? 1.2;
          }
        }
      }
    }
  }
}

export const URBAN_ENEMY_TYPES = {
  'trash-can-bot': TrashCanBot,
  'pipe-snake': PipeSnake,
  'sewer-rat': SewerRat,
  'roller-drum': RollerDrum,
  'traffic-light-turret': TrafficLightTurret,
  'neon-sign': NeonSign,
  'steam-valve': SteamValve,
  'scrap-pigeon': ScrapPigeon,
  'patrol-drone': PatrolDrone,
  'sludge-blob': SludgeBlob
};

export function createUrbanEnemy(def, enemiesCfg) {
  const EnemyClass = URBAN_ENEMY_TYPES[def.type];
  if (!EnemyClass) return null;
  return new EnemyClass(def, enemiesCfg[def.type] ?? {}, enemiesCfg);
}
