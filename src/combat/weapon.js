import { isSolid } from '../core/collision.js';
import { applyStatusEffect } from './status-effects.js';

const LEVEL_NAMES = ['normal', 'charge1', 'charge2'];

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Shared power weapon controller. Each character owns one weapon definition
// (data/weapons.json); energy, costs, charge times, and live-shot limit are
// shared from data/settings.json. Hold J to charge, release to fire, aim with
// W / A / D.
export class SparkShotWeapon {
  constructor(level, settings, weaponsData = null) {
    this.level = level;
    this.cfg = settings.weapon;
    this.weaponDefs = weaponsData?.weapons ?? weaponsData ?? {};
    this.screenW = settings.screen.width;
    this.screenH = settings.screen.height;
    this.characterId = 'kanu';
    this.weaponId = this.cfg.id ?? 'spark-shot';
    this.weaponName = 'Spark Shot';
    this.powerKey = 'lightning';
    this.def = this.fallbackDef();
    this.lastLaunch = null;
    // Step 9B sound cues: drained by the sound director each tick.
    this.chargeEvents = [];
    this.impactEvents = [];
    this.setCharacter({ id: 'kanu', weaponId: this.weaponId, weaponName: this.weaponName, powerKey: 'lightning' }, false);
    this.reset();
  }

  fallbackDef() {
    const id = this.cfg.id ?? 'spark-shot';
    return {
      id,
      name: 'Spark Shot',
      owner: 'kanu',
      powerKey: 'lightning',
      shape: 'bolt',
      damage: this.cfg.damage,
      speeds: this.cfg.speeds,
      lifetimes: this.cfg.lifetimes,
      hitboxes: this.cfg.hitboxes,
      effects: {}
    };
  }

  // Swap to a character's own weapon but keep the shared energy and live shots.
  setCharacter(characterDef, preserveState = true) {
    const def = characterDef ?? {};
    if (this.charging) this.chargeEvents.push({ type: 'chargeStop' });
    this.characterId = def.id ?? 'kanu';
    this.weaponId = def.weaponId ?? this.cfg.id ?? 'spark-shot';
    this.weaponName = def.weaponName ?? this.weaponId;
    this.powerKey = def.powerKey ?? 'lightning';
    this.def = this.weaponDefs[this.weaponId] ?? this.fallbackDef();
    this.charging = false;
    this.chargeTime = 0;
    this.chargeLevel = 0;
    this.pending = null;
    if (!preserveState) {
      this.energy = this.barEnergy;
      this.shots = [];
      this.fired = 0;
      this.emptyFlash = 0;
    }
  }

  // Each segment is one full bar. Only the first bar is full on start and death.
  get barEnergy() { return this.cfg.energyMax; }
  get energySegments() { return Math.max(1, Math.round(this.cfg.energySegments ?? 3)); }
  get maxEnergy() { return this.barEnergy * this.energySegments; }

  reset() {
    this.energy = this.barEnergy;
    this.charging = false;
    this.chargeTime = 0;
    this.chargeLevel = 0;
    this.pending = null;
    this.shots = [];
    this.nextId = 1;
    this.fired = 0;
    this.emptyFlash = 0;
    this.groundFires = [];
    this.impactBursts = [];
    this.nextEffectId = 1;
    this.lastLaunch = null;
    this.chargeEvents = [];
    this.impactEvents = [];
  }

  addEnergy(amount) {
    const before = this.energy;
    this.energy = Math.min(this.maxEnergy, this.energy + Math.max(0, amount));
    return this.energy - before;
  }

  costFor(level) {
    return this.cfg.costs[LEVEL_NAMES[level]];
  }

  chargeLevelFor(time) {
    if (time >= this.cfg.chargeSeconds.level2) return 2;
    if (time >= this.cfg.chargeSeconds.level1) return 1;
    return 0;
  }

  affordableLevel(requested) {
    for (let level = requested; level >= 0; level--) {
      if (this.energy >= this.costFor(level)) return level;
    }
    return -1;
  }

  aimFromInput(player, input) {
    const up = input.isDown('up');
    const axis = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    if (up && axis !== 0) {
      return { dx: axis * Math.SQRT1_2, dy: -Math.SQRT1_2, ax: axis, ay: -1, suffix: '45' };
    }
    if (up) return { dx: 0, dy: -1, ax: 0, ay: -1, suffix: 'up' };
    const dir = player.facing >= 0 ? 1 : -1;
    return { dx: dir, dy: 0, ax: dir, ay: 0, suffix: 'forward' };
  }

  launch(level, aim, player) {
    const name = LEVEL_NAMES[level];
    const cost = this.costFor(level);
    if (this.energy < cost) return false;

    const box = this.def.hitboxes?.[name] ?? this.cfg.hitboxes[name];
    const w = box.width;
    const h = box.height;
    const speed = this.def.speeds?.[name] ?? this.cfg.speeds[name];
    const damage = this.def.damage?.[name] ?? this.cfg.damage[name];
    const life = this.def.lifetimes?.[name] ?? this.cfg.lifetimes[name];

    let cx;
    let cy;
    if (aim.suffix === 'up') {
      cx = player.centerX;
      cy = player.y - 2;
    } else if (aim.suffix === '45') {
      cx = player.centerX + aim.ax * (player.w / 2 + 2);
      cy = player.y + 1;
    } else {
      cx = player.centerX + aim.ax * (player.w / 2 + 3);
      cy = player.y + 12;
    }

    this.energy -= cost;
    this.shots.push({
      id: this.nextId++,
      level,
      name,
      weaponId: this.weaponId,
      weaponName: this.weaponName,
      characterId: this.characterId,
      powerKey: this.powerKey,
      shape: this.def.shape ?? 'bolt',
      suffix: aim.suffix,
      dx: aim.dx,
      dy: aim.dy,
      ax: aim.ax,
      ay: aim.ay,
      x: cx - w / 2,
      y: cy - h / 2,
      w,
      h,
      vx: aim.dx * speed,
      vy: aim.dy * speed,
      speed,
      damage,
      age: 0,
      life,
      hitBarrier: false
    });
    this.fired++;
    this.lastLaunch = { level, name, weaponId: this.weaponId, characterId: this.characterId, powerKey: this.powerKey };
    if (typeof player.startShootPose === 'function') {
      player.startShootPose(aim.suffix, this.cfg.poseSeconds);
    }
    return true;
  }

  requestShot(requestedLevel, aim, player) {
    const level = this.affordableLevel(requestedLevel);
    if (level < 0) {
      this.emptyFlash = 0.25;
      return false;
    }
    if (this.shots.length < this.cfg.maxShots) {
      return this.launch(level, aim, player);
    }
    // All slots are full: keep the newest request waiting for the next slot.
    this.pending = { level, aim };
    return false;
  }

  update(dt, player, input, targets, camera, blockers = []) {
    this.emptyFlash = Math.max(0, this.emptyFlash - dt);
    this.updateShots(dt, targets, camera, blockers);
    this.updateEffects(dt, targets);

    // A waiting shot launches on the same tick a slot opens.
    if (this.pending && this.shots.length < this.cfg.maxShots) {
      const request = this.pending;
      this.pending = null;
      const level = this.affordableLevel(request.level);
      if (level >= 0) this.launch(level, request.aim, player);
      else this.emptyFlash = 0.25;
    }

    const wasCharging = this.charging;
    const prevChargeLevel = this.chargeLevel;
    const canShoot = !player.rolling && !player.onLadder && player.hurtStunTimer <= 0 && player.health > 0;
    if (!canShoot) {
      if (wasCharging) this.chargeEvents.push({ type: 'chargeStop' });
      this.charging = false;
      this.chargeTime = 0;
      this.chargeLevel = 0;
      return;
    }

    if (input.wasPressed('shoot')) {
      if (this.energy >= this.costFor(0)) {
        this.charging = true;
        this.chargeTime = 0;
        this.chargeEvents.push({ type: 'chargeStart' });
      } else {
        this.charging = false;
        this.chargeTime = 0;
        this.emptyFlash = 0.25;
      }
    }

    if (this.charging) {
      if (input.isDown('shoot')) {
        this.chargeTime += dt;
      } else {
        const level = this.chargeLevelFor(this.chargeTime);
        const aim = this.aimFromInput(player, input);
        this.charging = false;
        this.chargeTime = 0;
        this.chargeLevel = 0;
        this.chargeEvents.push({ type: 'chargeStop' });
        this.requestShot(level, aim, player);
        return;
      }
    }

    const nextLevel = this.charging ? this.chargeLevelFor(this.chargeTime) : 0;
    // Rising edges fire the level 1 and full charge (level 2) cues.
    if (nextLevel > prevChargeLevel) {
      this.chargeEvents.push({ type: nextLevel >= 2 ? 'charge2' : 'charge1' });
    }
    this.chargeLevel = nextLevel;
  }

  updateShots(dt, targets, camera, blockers = []) {
    const camX = camera ? camera.viewX : 0;
    const camY = camera ? camera.viewY : 0;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      shot.age += dt;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;

      let remove = false;
      let impact = null;
      if (shot.age >= shot.life) {
        remove = true;
        impact = 'expire';
      } else if (this.hitsSolid(shot)) {
        remove = true;
        impact = 'solid';
      } else if (blockers.length > 0 && blockers.some((b) => overlaps(shot, b))) {
        remove = true;
        impact = 'blocker';
      }

      if (!remove) {
        for (const target of targets) {
          if (!target.active) continue;
          const box = typeof target.hurtBox === 'function' ? target.hurtBox() : (typeof target.box === 'function' ? target.box() : target);
          if (!box || !overlaps(shot, box)) continue;
          // Bosses carry `weakness`; a matching weapon gets the weak hit cue.
          shot.hitBoss = Boolean(target.weakness);
          shot.weakHit = Boolean(target.weakness && target.weakness.weaponId && shot.weaponId === target.weakness.weaponId);
          if (typeof target.takeDamage === 'function') target.takeDamage(shot.damage, shot);
          this.applyHitEffect(shot, target);
          remove = true;
          impact = 'hit';
          break;
        }
      }

      const offscreen = shot.x + shot.w < camX - 24 ||
        shot.x > camX + this.screenW + 24 ||
        shot.y + shot.h < camY - 24 ||
        shot.y > camY + this.screenH + 24;
      if (!remove && offscreen) {
        remove = true;
        impact = 'offscreen';
      }
      if (remove) {
        if (impact !== 'offscreen') this.onShotRemoved(shot, impact);
        this.shots.splice(i, 1);
      }
    }
  }

  applyHitEffect(shot, target) {
    const effect = this.def.effects?.[shot.name];
    if (!effect) return false;
    return applyStatusEffect(target, effect, { source: 'weapon' });
  }

  // Cinder leaves a short fire on the ground. Posey and Lumi leave a small
  // impact burst in their power's look.
  onShotRemoved(shot, impact) {
    // Step 9B: wall/blocker and target hits are announced to the sound director.
    if (impact === 'solid' || impact === 'blocker') {
      this.impactEvents.push({ impact: 'wall', powerKey: shot.powerKey, level: shot.level, weaponId: shot.weaponId });
    } else if (impact === 'hit') {
      this.impactEvents.push({ impact: 'hit', boss: Boolean(shot.hitBoss), weak: Boolean(shot.weakHit), powerKey: shot.powerKey, level: shot.level });
    }
    const fp = this.def.firePatch;
    if (fp?.enabled) {
      const cx = shot.x + shot.w / 2;
      const T = this.level.tileSize;
      const col = Math.floor(cx / T);
      const startRow = Math.floor((shot.y + shot.h - 0.01) / T);
      let fireY = shot.y + shot.h - fp.height;
      const lastRow = Math.min(this.level.bottomRow ?? this.level.rows - 1, startRow + 5);
      for (let r = startRow; r <= lastRow; r++) {
        if (isSolid(this.level, col, r)) {
          fireY = r * T - fp.height;
          break;
        }
      }
      this.groundFires.push({
        id: this.nextEffectId++,
        x: cx - fp.width / 2,
        y: fireY,
        w: fp.width,
        h: fp.height,
        age: 0,
        life: fp.seconds,
        tickTimer: fp.tickSeconds,
        tickSeconds: fp.tickSeconds,
        damage: fp.damage,
        ownerId: shot.characterId,
        powerKey: shot.powerKey
      });
    }

    const vb = this.def.vineBurst;
    if (vb?.enabled || shot.shape === 'crystal') {
      this.impactBursts.push({
        id: this.nextEffectId++,
        type: shot.shape === 'crystal' ? 'ice' : 'vines',
        x: shot.x + shot.w / 2,
        y: shot.y + shot.h / 2,
        age: 0,
        life: vb?.seconds ?? 0.35,
        radius: vb?.radius ?? 14 + shot.level * 4,
        ownerId: shot.characterId,
        powerKey: shot.powerKey
      });
    }
  }

  updateEffects(dt, targets = []) {
    const T = this.level.tileSize;
    for (let i = this.groundFires.length - 1; i >= 0; i--) {
      const fire = this.groundFires[i];
      fire.age += dt;
      fire.tickTimer -= dt;
      let guard = 0;
      while (fire.tickTimer <= 0 && guard < 4) {
        fire.tickTimer += fire.tickSeconds;
        guard++;
        for (const target of targets) {
          if (!target.active || !('stunTimer' in target)) continue; // ground fire hurts targets and enemies, not bosses
          const box = typeof target.box === 'function' ? target.box() : target;
          if (!box || !overlaps(fire, box)) continue;
          if (typeof target.takeDamage === 'function') target.takeDamage(fire.damage);
          if ('hitFlashTimer' in target) target.hitFlashTimer = Math.max(target.hitFlashTimer, 0.06);
        }
      }
      if (fire.age >= fire.life) this.groundFires.splice(i, 1);
    }
    for (let i = this.impactBursts.length - 1; i >= 0; i--) {
      const burst = this.impactBursts[i];
      burst.age += dt;
      if (burst.age >= burst.life) this.impactBursts.splice(i, 1);
    }
  }

  hitsSolid(shot) {
    const T = this.level.tileSize;
    const c1 = Math.floor(shot.x / T);
    const c2 = Math.floor((shot.x + shot.w - 0.001) / T);
    const r1 = Math.floor(shot.y / T);
    const r2 = Math.floor((shot.y + shot.h - 0.001) / T);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (isSolid(this.level, c, r)) return true;
      }
    }
    return false;
  }

  debugState() {
    return {
      weaponId: this.weaponId,
      weaponName: this.weaponName,
      characterId: this.characterId,
      powerKey: this.powerKey,
      shape: this.def.shape ?? 'bolt',
      lastLaunch: this.lastLaunch,
      energy: this.energy,
      barEnergy: this.barEnergy,
      energySegments: this.energySegments,
      maxEnergy: this.maxEnergy,
      charging: this.charging,
      chargeTime: +this.chargeTime.toFixed(3),
      chargeLevel: this.chargeLevel,
      fired: this.fired,
      emptyFlash: +this.emptyFlash.toFixed(3),
      pending: this.pending ? {
        level: this.pending.level,
        suffix: this.pending.aim.suffix,
        ax: this.pending.aim.ax,
        ay: this.pending.aim.ay
      } : null,
      shots: this.shots.map((s) => ({
        id: s.id,
        level: s.level,
        name: s.name,
        weaponId: s.weaponId,
        weaponName: s.weaponName,
        characterId: s.characterId,
        powerKey: s.powerKey,
        shape: s.shape,
        suffix: s.suffix,
        ax: s.ax,
        ay: s.ay,
        x: +s.x.toFixed(2),
        y: +s.y.toFixed(2),
        w: s.w,
        h: s.h,
        vx: +s.vx.toFixed(2),
        vy: +s.vy.toFixed(2),
        damage: s.damage,
        age: +s.age.toFixed(3),
        hitBarrier: Boolean(s.hitBarrier)
      })),
      groundFires: this.groundFires.map((f) => ({
        id: f.id,
        x: +f.x.toFixed(2),
        y: +f.y.toFixed(2),
        w: f.w,
        h: f.h,
        age: +f.age.toFixed(3),
        life: f.life,
        damage: f.damage,
        ownerId: f.ownerId
      })),
      impactBursts: this.impactBursts.map((b) => ({
        id: b.id,
        type: b.type,
        x: +b.x.toFixed(2),
        y: +b.y.toFixed(2),
        age: +b.age.toFixed(3),
        life: b.life,
        radius: b.radius,
        ownerId: b.ownerId
      }))
    };
  }
}
