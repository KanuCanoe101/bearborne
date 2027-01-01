import {
  initStatusFields,
  resetStatusFields,
  tickStatusTimers,
  tickBurn,
  isIncapacitated,
  statusDebug
} from '../combat/status-effects.js';

// Data-driven test enemies for Step 4. Each type reads its tunables from
// data/settings.json and its placement from the level file.
// Step 6 powers add freeze, hold, slow, burn, and shield-contact grace.
//
// PatrolEnemy: walks a floor stretch, flashes a tell, then lunges toward Kanu.
// TurretEnemy: stays put, aims at Kanu, flashes a tell, then fires a shot.
// FlyerEnemy: loops along a fixed figure-eight path, flashes a tell, then fires.
export class BaseEnemy {
  constructor(def, cfg, global) {
    this.id = def.id;
    this.type = def.type;
    this.def = def;
    this.cfg = cfg;
    this.global = global;
    this.w = def.w ?? cfg.width;
    this.h = def.h ?? cfg.height;
    this.maxHealth = def.maxHealth ?? cfg.maxHealth;
    this.contactDamage = cfg.contactDamage;
    this.spawnX = def.x;
    this.spawnY = def.feetY != null ? def.feetY - this.h : def.y;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.spawned = false;
    this.defeated = false;
    this.health = this.maxHealth;
    this.hitFlashTimer = 0;
    this.stunTimer = 0;
    this.tellTimer = 0;
    this.defeatFlash = 0;
    this.facing = 1;
    this.mode = 'idle';
    initStatusFields(this);
    this.onReset();
  }

  // Only spawned, living enemies can be hit, hurt Kanu, or be stunned.
  get active() { return this.spawned && !this.defeated; }
  get centerX() { return this.x + this.w / 2; }
  get centerY() { return this.y + this.h / 2; }

  box() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  onReset() {}
  onSpawn() {}
  onStun() {}
  onDisabled() {
    this.tellTimer = 0;
    if (this.type === 'patrol') {
      this.mode = 'patrol';
      this.lungeRemaining = 0;
    } else {
      this.mode = this.type === 'flyer' ? 'patrol' : 'idle';
    }
  }
  behave() {}

  resetForRespawn() {
    this.spawned = false;
    this.defeated = false;
    this.health = this.maxHealth;
    this.hitFlashTimer = 0;
    this.stunTimer = 0;
    this.tellTimer = 0;
    this.defeatFlash = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
    this.mode = 'idle';
    resetStatusFields(this);
    this.onReset();
  }

  spawn() {
    this.spawned = true;
    this.defeated = false;
    this.health = this.maxHealth;
    this.hitFlashTimer = 0;
    this.stunTimer = 0;
    this.tellTimer = 0;
    this.defeatFlash = 0;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
    this.mode = 'idle';
    resetStatusFields(this);
    this.onSpawn();
  }

  takeDamage(amount) {
    if (!this.active) return false;
    this.health = Math.max(0, this.health - Math.max(0, amount));
    this.hitFlashTimer = this.global.hitFlashSeconds;
    if (this.health <= 0) this.defeat();
    return true;
  }

  // Ground fire / burn ticks. Shield burn (canKill=false) stops at 1 health.
  takeBurnDamage(amount, canKill = true) {
    if (!this.active) return false;
    if (!canKill && this.health <= 1) return false;
    this.health = Math.max(canKill ? 0 : 1, this.health - Math.max(0, amount));
    this.hitFlashTimer = Math.max(this.hitFlashTimer, 0.06);
    if (this.health <= 0) this.defeat();
    return true;
  }

  defeat(drop = true) {
    if (this.defeated) return;
    this.defeated = true;
    this.defeatFlash = this.global.defeatFlashSeconds;
    this.hitFlashTimer = 0;
    this.stunTimer = 0;
    this.tellTimer = 0;
    this.frozenTimer = 0;
    this.holdTimer = 0;
    this.slowTimer = 0;
    this.slowFactor = 1;
    this.burnTimer = 0;
    this.mode = 'dead';
    if (drop && typeof this.system?.onEnemyDefeated === 'function') this.system.onEnemyDefeated(this);
  }

  stun(seconds) {
    if (!this.active || seconds <= 0) return false;
    this.stunTimer = Math.max(this.stunTimer, seconds);
    this.onStun();
    return true;
  }

  update(dt, ctx) {
    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    this.defeatFlash = Math.max(0, this.defeatFlash - dt);
    if (!this.active) return;
    tickBurn(this, dt, (amount, canKill) => this.takeBurnDamage(amount, canKill));
    if (!this.active) return;
    tickStatusTimers(this, dt);
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      return;
    }
    if (this.frozenTimer > 0 || this.holdTimer > 0) return;
    const behaveDt = this.slowTimer > 0 ? dt * this.slowFactor : dt;
    this.behave(behaveDt, ctx);
  }

  isTelling() {
    if (this.tellTimer <= 0) return false;
    const every = Math.max(0.01, this.global.tellFlashSeconds);
    return Math.floor(this.tellTimer / every) % 2 === 0;
  }

  debugState() {
    return {
      id: this.id,
      type: this.type,
      x: +this.x.toFixed(2),
      y: +this.y.toFixed(2),
      w: this.w,
      h: this.h,
      centerX: +this.centerX.toFixed(2),
      centerY: +this.centerY.toFixed(2),
      facing: this.facing,
      health: this.health,
      maxHealth: this.maxHealth,
      spawned: this.spawned,
      defeated: this.defeated,
      active: this.active,
      mode: this.mode,
      tellTimer: +this.tellTimer.toFixed(3),
      telling: this.isTelling(),
      stunTimer: +this.stunTimer.toFixed(3),
      ...statusDebug(this),
      incapacitated: isIncapacitated(this),
      hitFlashTimer: +this.hitFlashTimer.toFixed(3),
      defeatFlash: +this.defeatFlash.toFixed(3),
      contactDamage: this.contactDamage,
      box: this.box()
    };
  }
}

export class PatrolEnemy extends BaseEnemy {
  onReset() {
    this.pathMinX = this.def.pathMinX ?? this.spawnX;
    this.pathMaxX = this.def.pathMaxX ?? this.spawnX;
    this.cooldownTimer = 0;
    this.lungeRemaining = 0;
    this.lungeDir = 1;
  }

  onSpawn() {
    this.pathMinX = this.def.pathMinX ?? this.spawnX;
    this.pathMaxX = this.def.pathMaxX ?? this.spawnX;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.facing = 1;
    this.mode = 'patrol';
    this.cooldownTimer = 0;
    this.lungeRemaining = 0;
    this.lungeDir = 1;
  }

  onStun() {
    this.mode = 'patrol';
    this.tellTimer = 0;
    this.lungeRemaining = 0;
    this.cooldownTimer = Math.max(this.cooldownTimer, this.global.stunRecoverSeconds);
  }

  behave(dt, ctx) {
    const c = this.cfg;
    const p = ctx.player;

    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        this.mode = 'lunge';
        this.lungeRemaining = c.lungeDistance;
      }
      return;
    }

    if (this.mode === 'lunge') {
      const step = Math.min(this.lungeRemaining, c.lungeSpeed * dt);
      this.x += this.facing * step;
      this.lungeRemaining -= step;
      if (this.lungeRemaining <= 1e-6) {
        this.lungeRemaining = 0;
        this.mode = 'patrol';
        this.cooldownTimer = c.cooldownSeconds;
        this.facing = -this.facing;
      }
      return;
    }

    this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    this.x += this.facing * c.speed * dt;
    if (this.facing > 0 && this.x >= this.pathMaxX) {
      this.x = this.pathMaxX;
      this.facing = -1;
    } else if (this.facing < 0 && this.x <= this.pathMinX) {
      this.x = this.pathMinX;
      this.facing = 1;
    }

    if (this.cooldownTimer <= 0 && p && p.health > 0) {
      const dx = p.centerX - this.centerX;
      const dy = (p.y + p.h / 2) - this.centerY;
      if (Math.abs(dx) <= c.attackRange && Math.abs(dy) <= c.verticalRange) {
        this.lungeDir = dx >= 0 ? 1 : -1;
        this.facing = this.lungeDir;
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
      }
    }
  }

  debugState() {
    return {
      ...super.debugState(),
      cooldownTimer: +this.cooldownTimer.toFixed(3),
      lungeRemaining: +this.lungeRemaining.toFixed(2),
      lungeDir: this.lungeDir,
      pathMinX: this.pathMinX,
      pathMaxX: this.pathMaxX
    };
  }
}

export class TurretEnemy extends BaseEnemy {
  onReset() {
    this.attackTimer = this.cfg.firstDelaySeconds;
  }

  onSpawn() {
    this.facing = -1;
    this.mode = 'idle';
    this.attackTimer = this.cfg.firstDelaySeconds;
  }

  onStun() {
    this.mode = 'idle';
    this.tellTimer = 0;
    this.attackTimer = Math.max(this.attackTimer, this.global.stunRecoverSeconds);
  }

  behave(dt, ctx) {
    const c = this.cfg;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);
    const inRange = alive &&
      Math.abs(p.centerX - this.centerX) <= c.rangeX &&
      Math.abs((p.y + p.h / 2) - this.centerY) <= c.rangeY;

    if (this.mode === 'idle') {
      if (!inRange) return;
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.attackTimer = 0;
        this.mode = 'tell';
        this.tellTimer = c.tellSeconds;
        this.facing = p.centerX >= this.centerX ? 1 : -1;
      }
    } else if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        if (ctx.spawnShot && alive) ctx.spawnShot(this, p);
        this.mode = 'cooldown';
        this.attackTimer = c.cooldownSeconds;
        if (alive) this.facing = p.centerX >= this.centerX ? 1 : -1;
      }
    } else if (this.mode === 'cooldown') {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.attackTimer = 0;
        this.mode = 'idle';
      }
    }
  }

  debugState() {
    return {
      ...super.debugState(),
      attackTimer: +this.attackTimer.toFixed(3)
    };
  }
}

export class FlyerEnemy extends BaseEnemy {
  onReset() {
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.pathW = this.def.pathW ?? 0;
    this.pathH = this.def.pathH ?? 0;
    this.pathSpeed = this.def.pathSpeed ?? this.cfg.pathSpeed;
    this.pathTime = 0;
    this.attackTimer = this.cfg.firstDelaySeconds;
  }

  onSpawn() {
    this.baseX = this.spawnX;
    this.baseY = this.spawnY;
    this.pathW = this.def.pathW ?? 0;
    this.pathH = this.def.pathH ?? 0;
    this.pathSpeed = this.def.pathSpeed ?? this.cfg.pathSpeed;
    this.pathTime = 0;
    this.attackTimer = this.cfg.firstDelaySeconds;
    this.x = this.baseX;
    this.y = this.baseY;
    this.facing = 1;
    this.mode = 'patrol';
  }

  onStun() {
    this.mode = 'patrol';
    this.tellTimer = 0;
    this.attackTimer = Math.max(this.attackTimer, this.global.stunRecoverSeconds);
  }

  flyAlongPath(dt) {
    this.pathTime += dt;
    const a = this.pathTime * this.pathSpeed;
    this.x = this.baseX + (this.pathW / 2) * (1 - Math.cos(a));
    this.y = this.baseY + (this.pathH / 2) * Math.sin(a * 2);
    const vx = (this.pathW / 2) * Math.sin(a) * this.pathSpeed;
    if (Math.abs(vx) > 2) this.facing = vx >= 0 ? 1 : -1;
  }

  behave(dt, ctx) {
    const c = this.cfg;
    const p = ctx.player;
    const alive = Boolean(p && p.health > 0);

    if (this.mode === 'tell') {
      this.tellTimer = Math.max(0, this.tellTimer - dt);
      if (this.tellTimer <= 0) {
        if (ctx.spawnShot && alive) ctx.spawnShot(this, p);
        this.mode = 'cooldown';
        this.attackTimer = c.cooldownSeconds;
        if (alive) this.facing = p.centerX >= this.centerX ? 1 : -1;
      }
      return;
    }

    if (this.mode === 'cooldown') {
      this.attackTimer -= dt;
      if (this.attackTimer > 0) return;
      this.attackTimer = 0;
      this.mode = 'patrol';
    }

    this.flyAlongPath(dt);

    if (alive) {
      const dx = p.centerX - this.centerX;
      const dy = (p.y + p.h / 2) - this.centerY;
      if (Math.abs(dx) <= c.rangeX && Math.abs(dy) <= c.rangeY) {
        this.attackTimer -= dt;
        if (this.attackTimer <= 0) {
          this.attackTimer = 0;
          this.mode = 'tell';
          this.tellTimer = c.tellSeconds;
          this.facing = dx >= 0 ? 1 : -1;
        }
      }
    }
  }

  debugState() {
    return {
      ...super.debugState(),
      attackTimer: +this.attackTimer.toFixed(3),
      pathTime: +this.pathTime.toFixed(3),
      baseX: this.baseX,
      baseY: this.baseY,
      pathW: this.pathW,
      pathH: this.pathH
    };
  }
}

export const ENEMY_TYPES = {
  patrol: PatrolEnemy,
  turret: TurretEnemy,
  flyer: FlyerEnemy
};

export function createEnemy(def, enemiesCfg) {
  const cfg = enemiesCfg[def.type];
  const EnemyClass = ENEMY_TYPES[def.type];
  if (!cfg || !EnemyClass) throw new Error(`Unknown enemy type "${def.type}" for ${def.id}`);
  return new EnemyClass(def, cfg, enemiesCfg);
}
