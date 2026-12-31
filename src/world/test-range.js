import { isSolid } from '../core/collision.js';
import { PickupField } from './pickups.js';
import {
  resetStatusFields,
  tickStatusTimers,
  tickBurn,
  isIncapacitated,
  statusDebug
} from '../combat/status-effects.js';

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// A simple training target for Step 3. It takes damage, flashes, fires slow
// test shots toward the player, and reacts to each character's powers
// (stun, freeze, hold, burn, slow). Real enemies arrive in Step 4.
class TestTarget {
  constructor(def, cfg) {
    this.id = def.id;
    this.cfg = cfg;
    this.w = cfg.width;
    this.h = cfg.height;
    this.x = def.x;
    this.feetY = def.feetY;
    this.y = this.feetY - this.h;
    this.maxHealth = cfg.maxHealth;
    this.reset();
  }

  reset() {
    this.health = this.maxHealth;
    this.active = true;
    this.hitFlashTimer = 0;
    this.stunTimer = 0;
    resetStatusFields(this);
    this.shotTimer = this.cfg.shot.firstDelaySeconds;
    this.visible = false;
  }

  get centerX() { return this.x + this.w / 2; }
  get centerY() { return this.y + this.h / 2; }

  box() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  takeDamage(amount) {
    if (!this.active) return;
    this.health = Math.max(0, this.health - amount);
    this.hitFlashTimer = this.cfg.hitFlashSeconds;
    if (this.health <= 0) {
      this.active = false;
      this.stunTimer = 0;
    }
  }

  stun(seconds) {
    if (!this.active) return;
    this.stunTimer = Math.max(this.stunTimer, seconds);
  }

  // Burn ticks from Ember Burst can defeat a target; shield burn cannot.
  takeBurnDamage(amount, canKill = true) {
    if (!this.active) return false;
    if (!canKill && this.health <= 1) return false;
    this.health = Math.max(canKill ? 0 : 1, this.health - Math.max(0, amount));
    this.hitFlashTimer = Math.max(this.hitFlashTimer, 0.06);
    if (this.health <= 0) {
      this.active = false;
      this.stunTimer = 0;
      this.frozenTimer = 0;
      this.holdTimer = 0;
      this.slowTimer = 0;
      this.burnTimer = 0;
    }
    return true;
  }
}

export class TestRange {
  constructor(level, settings) {
    this.level = level;
    this.cfg = settings.testTarget;
    this.pickupCfg = settings.pickups;
    this.screenW = settings.screen.width;
    this.screenH = settings.screen.height;
    this.targets = (level.testTargets ?? []).map((def) => new TestTarget(def, this.cfg));
    this.pickupField = new PickupField(level.pickups ?? [], this.pickupCfg);
    this.reset();
  }

  get pickups() { return this.pickupField.list; }

  reset() {
    this.time = 0;
    for (const target of this.targets) target.reset();
    this.pickupField.reset();
    this.testShots = [];
    this.nextShotId = 1;
  }

  update(dt, { player, shield, weapon, camera, stage }) {
    this.time += dt;
    const viewX = camera ? camera.viewX : 0;
    const viewY = camera ? camera.viewY : 0;

    // Targets: timers, burn ticks, visibility, and test shots while on screen
    // and not stunned, frozen, or held.
    for (const target of this.targets) {
      target.hitFlashTimer = Math.max(0, target.hitFlashTimer - dt);
      target.visible = target.x + target.w > viewX && target.x < viewX + this.screenW &&
        target.y + target.h > viewY && target.y < viewY + this.screenH;
      if (!target.active) continue;
      tickBurn(target, dt, (amount, canKill) => target.takeBurnDamage(amount, canKill));
      if (!target.active) continue;
      tickStatusTimers(target, dt);
      if (target.stunTimer > 0) {
        target.stunTimer = Math.max(0, target.stunTimer - dt);
      }
      if (target.visible && !isIncapacitated(target) && player.health > 0) {
        target.shotTimer -= dt;
        if (target.shotTimer <= 0) {
          target.shotTimer += this.cfg.shot.intervalSeconds;
          if (target.shotTimer <= 0) target.shotTimer = this.cfg.shot.intervalSeconds;
          this.spawnShot(target, player);
        }
      }
    }

    // Contact: an active shield applies its character power to a touching
    // target and uses one hit. Without the shield, touching hurts the player.
    for (const target of this.targets) {
      if (!target.active) continue;
      if (shield.active) {
        if (overlaps(shield.box(player), target.box()) &&
            target.shieldGraceTimer <= 0 &&
            (shield.shieldType === 'lightning' ? target.stunTimer <= 0 : !isIncapacitated(target))) {
          if (shield.applyTouchEffect(target)) shield.absorbHit();
        }
      } else if (!isIncapacitated(target) && overlaps(player.bodyBox(), target.box())) {
        player.takeHit(this.cfg.contactDamage, target.centerX);
      }
    }

    // Test shots: move, then check shield, player, walls, lifetime, and view.
    for (let i = this.testShots.length - 1; i >= 0; i--) {
      const shot = this.testShots[i];
      shot.age += dt;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;

      let remove = shot.age >= shot.life;
      if (!remove) {
        remove = shot.x + shot.w < viewX - 24 ||
          shot.x > viewX + this.screenW + 24 ||
          shot.y + shot.h < viewY - 24 ||
          shot.y > viewY + this.screenH + 24 ||
          this.hitsSolid(shot);
      }
      if (!remove && shield.active && overlaps(shot, shield.box(player))) {
        shield.absorbHit();
        remove = true;
      } else if (!remove && overlaps(shot, player.bodyBox())) {
        if (player.takeHit(shot.damage, shot.x + shot.w / 2)) remove = true;
      }
      if (remove) this.testShots.splice(i, 1);
    }

    // Shared pickups: weapon energy, health, and extra lives.
    this.pickupField.update(dt, { player, weapon, stage });
  }

  spawnShot(target, player) {
    const s = this.cfg.shot;
    const cx = target.centerX;
    const cy = target.centerY;
    let dx = player.centerX - cx;
    let dy = (player.y + player.h / 2) - cy;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    this.testShots.push({
      id: this.nextShotId++,
      targetId: target.id,
      x: cx - s.width / 2,
      y: cy - s.height / 2,
      w: s.width,
      h: s.height,
      vx: dx * s.speed,
      vy: dy * s.speed,
      dx: +dx.toFixed(3),
      dy: +dy.toFixed(3),
      damage: s.damage,
      age: 0,
      life: s.lifetimeSeconds
    });
  }

  hitsSolid(box) {
    const T = this.level.tileSize;
    const c1 = Math.floor(box.x / T);
    const c2 = Math.floor((box.x + box.w - 0.001) / T);
    const r1 = Math.floor(box.y / T);
    const r2 = Math.floor((box.y + box.h - 0.001) / T);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (isSolid(this.level, c, r)) return true;
      }
    }
    return false;
  }

  debugState() {
    return {
      targets: this.targets.map((t) => ({
        id: t.id,
        x: +t.x.toFixed(2),
        y: +t.y.toFixed(2),
        w: t.w,
        h: t.h,
        health: t.health,
        maxHealth: t.maxHealth,
        active: t.active,
        visible: t.visible,
        hitFlashTimer: +t.hitFlashTimer.toFixed(3),
        stunTimer: +t.stunTimer.toFixed(3),
        ...statusDebug(t),
        incapacitated: isIncapacitated(t),
        shotTimer: +t.shotTimer.toFixed(3),
        centerX: +t.centerX.toFixed(2),
        centerY: +t.centerY.toFixed(2),
        box: t.box()
      })),
      testShots: this.testShots.map((s) => ({
        id: s.id,
        targetId: s.targetId,
        x: +s.x.toFixed(2),
        y: +s.y.toFixed(2),
        w: s.w,
        h: s.h,
        vx: +s.vx.toFixed(2),
        vy: +s.vy.toFixed(2),
        damage: s.damage,
        age: +s.age.toFixed(3)
      })),
      pickups: this.pickupField.clone()
    };
  }
}
