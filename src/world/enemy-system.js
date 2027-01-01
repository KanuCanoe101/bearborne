import { isSolid, overlap, tileAt, TILE } from '../core/collision.js';
import { createEnemy } from '../entities/enemy.js';
import { createWorldEnemy } from '../entities/world-enemies.js';
import { createWinterEnemy } from '../entities/winter-enemies.js';
import { createUrbanEnemy } from '../entities/urban-enemies.js';
import { isIncapacitated } from '../combat/status-effects.js';

// Owns every real enemy and their projectiles. Enemies exist only while their
// spot is on screen: leaving the view resets them, and coming back spawns them
// fresh (and closes any gate linked to them).
export class EnemySystem {
  constructor(level, settings) {
    this.level = level;
    this.cfg = settings.enemies;
    this.pickupCfg = settings.pickups;
    this.onDrop = null;
    this.screenW = settings.screen.width;
    this.screenH = settings.screen.height;
    this.enemies = (level.enemies ?? []).map((def) => createWorldEnemy(def, this.cfg) ?? createWinterEnemy(def, this.cfg) ?? createUrbanEnemy(def, this.cfg) ?? createEnemy(def, this.cfg));
    for (const enemy of this.enemies) enemy.system = this;
    this.byId = new Map(this.enemies.map((enemy) => [enemy.id, enemy]));
    this.reset();
  }

  reset() {
    // Step 8C: Sludge Blob halves are short-lived children, not level enemies.
    if (this.enemies.some((enemy) => enemy.ephemeral)) {
      this.enemies = this.enemies.filter((enemy) => !enemy.ephemeral);
      this.byId = new Map(this.enemies.map((enemy) => [enemy.id, enemy]));
    }
    for (const enemy of this.enemies) enemy.resetForRespawn();
    this.projectiles = [];
    this.nextProjectileId = 1;
  }

  // Place a chosen pickup kind below a point, on the first floor or one-way
  // platform. Used by the random roll and by guaranteed boss drops.
  placeDrop(kind, cx, bottomY) {
    const cfg = this.pickupCfg;
    if (!cfg || typeof this.onDrop !== 'function') return null;
    const w = kind === 'large' ? (cfg.largeWidth ?? 16) : cfg.width;
    const T = this.level.tileSize;
    const clampedX = Math.max(w / 2 + 2, Math.min(this.level.pixelWidth - w / 2 - 2, cx));
    const col = Math.max(0, Math.min(this.level.cols - 1, Math.floor(clampedX / T)));
    const startRow = Math.max(this.level.topRow ?? 0, Math.floor((bottomY - 0.01) / T));
    let feetY = null;
    for (let r = startRow; r <= this.level.bottomRow; r++) {
      const tile = tileAt(this.level, col, r);
      if (tile === TILE.SOLID || tile === TILE.ONEWAY) { feetY = r * T; break; }
    }
    if (feetY == null) return null;
    const drop = {
      kind,
      x: Math.max(2, Math.min(this.level.pixelWidth - w - 2, clampedX - w / 2)),
      feetY
    };
    this.onDrop(drop);
    return drop;
  }

  // Roll an enemy drop: a small chance for a small health or weapon pack, and
  // a smaller chance for a large supply that restores both. The drop lands on
  // the first floor or one-way platform below the drop point.
  rollDrop(cx, bottomY, chance = null) {
    const cfg = this.pickupCfg;
    if (!cfg || typeof this.onDrop !== 'function') return null;
    const dropChance = Number(chance ?? cfg.dropChance ?? 0);
    if (!(dropChance > 0) || Math.random() >= dropChance) return null;
    const largeChance = Number(cfg.largeDropChance ?? 0);
    const kind = Math.random() < largeChance ? 'large' : (Math.random() < 0.5 ? 'health' : 'weapon');
    return this.placeDrop(kind, cx, bottomY);
  }

  onEnemyDefeated(enemy) {
    return this.rollDrop(enemy.centerX, enemy.y + enemy.h);
  }

  // Runtime helpers used by split enemies (Sludge Blob).
  addEnemy(enemy) {
    enemy.system = this;
    this.enemies.push(enemy);
    this.byId.set(enemy.id, enemy);
    return enemy;
  }

  removeEnemy(enemy) {
    const id = this.enemies.indexOf(enemy);
    if (id >= 0) this.enemies.splice(id, 1);
    this.byId.delete(enemy.id);
  }

  removeChildrenOf(parentId) {
    const kept = this.enemies.filter((enemy) => !(enemy.ephemeral && enemy.parentId === parentId));
    if (kept.length === this.enemies.length) return;
    this.enemies = kept;
    this.byId = new Map(this.enemies.map((enemy) => [enemy.id, enemy]));
  }

  inView(enemy, viewX, viewY = 0) {
    return enemy.x + enemy.w > viewX && enemy.x < viewX + this.screenW &&
      enemy.y + enemy.h > viewY - 24 && enemy.y < viewY + this.screenH + 24;
  }

  update(dt, { player, shield, camera, blockers = [] }) {
    const viewX = camera ? camera.viewX : 0;
    const viewY = camera ? camera.viewY : 0;
    const targetCtx = {
      player,
      spawnShot: (owner, target) => this.spawnShot(owner, target),
      spawnShotDir: (owner, sx, sy, dx, dy, spec) => this.spawnShotDir(owner, sx, sy, dx, dy, spec),
      spawnShotVel: (owner, sx, sy, vx, vy, spec) => this.spawnShotVel(owner, sx, sy, vx, vy, spec),
      spawnPatch: (owner, cx, feetY, spec) => this.spawnPatch(owner, cx, feetY, spec)
    };

    for (const enemy of [...this.enemies]) {
      if (!this.inView(enemy, viewX, viewY)) {
        if (enemy.ephemeral) { this.removeEnemy(enemy); continue; }
        if (enemy.spawned || enemy.defeated) enemy.resetForRespawn();
        continue;
      }
      if (!enemy.spawned) enemy.spawn();
      enemy.update(dt, targetCtx);
      if (!enemy.active) continue;

      // Dust Devil style pull: drag the player toward the enemy while in range.
      if (enemy.pull && enemy.pull.range > 0 && !isIncapacitated(enemy) && player.health > 0 && typeof player.nudgeX === 'function') {
        const dx = enemy.centerX - player.centerX;
        const dist = Math.abs(dx);
        if (dist < enemy.pull.range && dist > 2) {
          player.nudgeX(Math.sign(dx) * Math.min(enemy.pull.strength * dt, dist));
        }
      }

      // Shield body contact applies the active character's power and uses
      // one shield hit. The enemy is not defeated by the shield. Enemies that
      // are stunned, frozen, or held do not hurt the player on contact.
      if (shield.active) {
        if (overlap(shield.box(player), enemy.box()) &&
            enemy.shieldGraceTimer <= 0 &&
            !isIncapacitated(enemy)) {
          if (shield.applyTouchEffect(enemy)) shield.absorbHit();
        }
      } else if (!isIncapacitated(enemy) && overlap(player.bodyBox(), enemy.box())) {
        player.takeHit(enemy.contactDamage, enemy.centerX);
      }
    }

    this.updateProjectiles(dt, player, shield, viewX, blockers, viewY);
  }

  spawnShot(owner, target) {
    const s = owner.cfg.shot;
    if (!s || !target) return;
    const cx = owner.centerX;
    const cy = owner.centerY;
    let dx = target.centerX - cx;
    let dy = (target.y + target.h / 2) - cy;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    this.projectiles.push({
      id: this.nextProjectileId++,
      ownerId: owner.id,
      enemyType: owner.type,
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

  // Low-level shot builder used by the world enemies. spec: { speed, damage,
  // width, height, lifetimeSeconds, gravity, style, patch, onLand }.
  pushShot(owner, x, y, vx, vy, spec = {}) {
    const w = spec.width ?? 8;
    const h = spec.height ?? 8;
    const shot = {
      id: this.nextProjectileId++,
      ownerId: owner?.id ?? 'world',
      enemyType: owner?.type ?? spec.style ?? 'hazard',
      x, y, w, h, vx, vy,
      damage: spec.damage ?? 8,
      gravity: spec.gravity ?? 0,
      life: spec.seconds ?? spec.lifetimeSeconds ?? 3,
      age: 0,
      style: spec.style ?? 'shot',
      patch: Boolean(spec.patch),
      onLand: spec.onLand ?? null
    };
    this.projectiles.push(shot);
    return shot;
  }

  spawnShotDir(owner, sx, sy, dx, dy, spec = {}) {
    const len = Math.hypot(dx, dy) || 1;
    const speed = spec.speed ?? 100;
    const w = spec.width ?? 8;
    const h = spec.height ?? 8;
    return this.pushShot(owner, sx - w / 2, sy - h / 2, (dx / len) * speed, (dy / len) * speed, spec);
  }

  spawnShotVel(owner, sx, sy, vx, vy, spec = {}) {
    const w = spec.width ?? 8;
    const h = spec.height ?? 8;
    return this.pushShot(owner, sx - w / 2, sy - h / 2, vx, vy, spec);
  }

  // A stationary ground patch (burning fire, lava, embers) that hurts on touch.
  spawnPatch(owner, cx, feetY, spec = {}) {
    const w = spec.width ?? 16;
    const h = spec.height ?? 6;
    return this.pushShot(owner, cx - w / 2, feetY - h, 0, 0, {
      ...spec,
      patch: true,
      style: spec.kind ?? spec.style ?? 'fire',
      gravity: 0
    });
  }

  updateProjectiles(dt, player, shield, viewX, blockers, viewY = 0) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const shot = this.projectiles[i];
      shot.age += dt;
      if (shot.gravity) shot.vy += shot.gravity * dt;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;

      let landed = false;
      let remove = shot.age >= shot.life ||
        shot.x + shot.w < viewX - 24 ||
        shot.x > viewX + this.screenW + 24 ||
        shot.y + shot.h < viewY - 24 ||
        shot.y > viewY + this.screenH + 24;
      if (!remove && !shot.patch) {
        if (this.hitsSolid(shot)) {
          remove = true;
          landed = true;
        } else if (blockers.some((b) => overlap(shot, b))) {
          remove = true;
        }
      }

      if (!remove && !shot.patch && shield.active && overlap(shot, shield.box(player))) {
        shield.absorbHit();
        remove = true;
      } else if (!remove && overlap(shot, player.bodyBox())) {
        if (player.takeHit(shot.damage, shot.x + shot.w / 2) && !shot.patch) remove = true;
      }
      if (remove) {
        // On landing: a split spec hops child shots away (Snow Roller hard);
        // any other onLand spec leaves a ground patch (burning dust).
        if (landed && shot.onLand) {
          const ol = shot.onLand;
          const owner = { id: shot.ownerId, type: shot.enemyType };
          if (ol.split) {
            const n = Math.max(1, Math.floor(ol.split));
            const cx = shot.x + shot.w / 2;
            const cw = ol.width ?? shot.w;
            for (let k = 0; k < n; k++) {
              const t = n === 1 ? 1 : (k / (n - 1) - 0.5) * 2;
              // Spawn the children a little back from the wall face so the
              // hop in the travel direction clears a 1-tile wall instead of
              // spawning inside it.
              const bx = shot.vx >= 0 ? shot.x - 10 : shot.x + shot.w - cw + 10;
              this.pushShot(owner, bx, shot.y, t * (ol.vx ?? 62), ol.vy ?? -125, {
                damage: ol.damage ?? shot.damage,
                width: cw,
                height: ol.height ?? shot.h,
                lifetimeSeconds: ol.lifetimeSeconds ?? 1.3,
                gravity: ol.gravity ?? 260,
                style: ol.style ?? shot.style,
                onLand: null
              });
            }
          } else {
            this.pushShot(owner, shot.x + shot.w / 2, shot.y + shot.h, 0, 0, {
              ...ol,
              patch: true,
              style: ol.kind ?? 'fire',
              gravity: 0
            });
          }
        }
        this.projectiles.splice(i, 1);
      }
    }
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
      enemies: this.enemies.map((enemy) => enemy.debugState()),
      projectiles: this.projectiles.map((shot) => ({
        id: shot.id,
        ownerId: shot.ownerId,
        enemyType: shot.enemyType,
        x: +shot.x.toFixed(2),
        y: +shot.y.toFixed(2),
        w: shot.w,
        h: shot.h,
        vx: +shot.vx.toFixed(2),
        vy: +shot.vy.toFixed(2),
        damage: shot.damage,
        age: +shot.age.toFixed(3),
        style: shot.style,
        patch: shot.patch
      }))
    };
  }
}
