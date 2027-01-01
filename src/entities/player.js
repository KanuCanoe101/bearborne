import { isLadder, isSolid, moveToward, overlap, overlapX, tileAt } from '../core/collision.js';

// Shared bear movement, roll, health, and hurt state for Kanu and his sisters.
// All tuning values come from data/settings.json; the active character id is
// swapped by the character system.
export class Player {
  constructor(level, settings, animations) {
    this.level = level;
    this.settings = settings;
    this.cfg = settings.player;
    this.animations = animations;
    this.characterId = 'kanu';
    this.rollCfg = this.cfg.roll;
    this.hurtCfg = this.cfg.hurt;
    this.w = this.cfg.body.width;
    this.standH = this.cfg.body.height;
    this.h = this.standH;
    this.maxHealth = settings.health.max;
    this.health = this.maxHealth;
    this.spawn = { ...level.spawn };
    this.facing = 1;
    this.falls = 0;
    this.shielded = false;
    this.hurtCue = false;
    this.blockers = [];
    this.reset();
  }

  reset() {
    this.health = this.maxHealth;
    this.shielded = false;
    this.hurtCue = false;
    this.teleport(this.spawn.x, this.spawn.y, this.spawn.facing ?? 1);
  }

  // Respawn after losing a life: full health at a checkpoint (or the spawn),
  // with optional short invincibility.
  reviveAt(x, y, facing = 1, invincibleSeconds = 0) {
    this.health = this.maxHealth;
    this.shielded = false;
    this.teleport(x, y, facing);
    this.invincibleTimer = Math.max(0, invincibleSeconds);
  }

  // Place the player and clear every short-lived movement state. Used for
  // respawns now, and for checkpoints and test helpers later.
  teleport(x, y, facing = this.facing) {
    this.h = this.standH;
    this.x = x;
    this.y = y;
    this.facing = facing;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.support = null;
    this.supportType = null; // 'ground' | 'oneway' | 'platform' | null
    this.onLadder = false;
    this.ladderCol = 0;
    this.ladderX = 0;
    this.wallSliding = false;
    this.wallSlideDir = 0;
    this.wallCoyoteTimer = 0;
    this.wallCoyoteDir = 0;
    this.wallJumpLock = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpCutAvailable = false;
    this.dropTimer = 0;
    this.dropIgnoreId = null;
    this.landTimer = 0;
    this.rolling = false;
    this.rollDir = facing >= 0 ? 1 : -1;
    this.rollTimer = 0;
    this.invincibleTimer = 0;
    this.hurtTimer = 0;
    this.hurtStunTimer = 0;
    // Step 8B: surface effects set each tick by the hazard system: standing on
    // an ice floor (slippery) or in deep snow (slow). slowTimer comes from
    // cold gusts (Chill Wisp hard, Glacier Mammoth freeze breath).
    this.slowTimer = 0;
    this.slowFactor = 1;
    this.env = { ice: false, slow: 1 };
    this.shootPoseSuffix = null;
    this.shootPoseTimer = 0;
    this.anim = 'idle-front';
    this.animTime = 0;
    this.blockers = [];
  }

  setCharacter(id) {
    this.characterId = id ?? 'kanu';
  }

  get centerX() { return this.x + this.w / 2; }
  get centerY() { return this.y + this.h / 2; }
  get feetY() { return this.y + this.h; }

  // Separate hitboxes: body for walls, feet for ledges, attack for weapons.
  bodyBox() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  feetBox() {
    const f = this.cfg.feet;
    return { x: this.x + (this.w - f.width) / 2, y: this.y + this.h - f.height, w: f.width, h: f.height };
  }

  attackBox() {
    const a = this.cfg.attack;
    return {
      x: this.facing > 0 ? this.x + this.w + a.reach : this.x - a.reach - a.width,
      y: this.y + a.offsetY,
      w: a.width,
      h: a.height
    };
  }

  // True when a standing body fits at the current feet position.
  canStand() {
    const T = this.level.tileSize;
    const top = this.feetY - this.standH;
    const bottom = this.feetY - 0.001;
    const c1 = Math.floor(this.x / T);
    const c2 = Math.floor((this.x + this.w - 0.001) / T);
    const r1 = Math.floor(top / T);
    const r2 = Math.floor(bottom / T);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (isSolid(this.level, c, r)) return false;
      }
    }
    return true;
  }

  // ---------- combat state ----------

  startShootPose(suffix, seconds) {
    this.shootPoseSuffix = suffix;
    this.shootPoseTimer = Math.max(0, seconds);
  }

  // Returns true when damage was applied. Brief invincibility blocks repeats.
  takeHit(damage, sourceX) {
    if (this.invincibleTimer > 0 || this.health <= 0) return false;
    const h = this.hurtCfg;
    this.health = Math.max(0, this.health - Math.max(0, damage));
    this.hurtCue = true;
    this.invincibleTimer = h.invincibleSeconds;
    this.hurtTimer = h.poseSeconds;
    this.hurtStunTimer = h.stunSeconds;
    this.shootPoseSuffix = null;
    this.shootPoseTimer = 0;
    this.onLadder = false;

    if (this.rolling) {
      // Stop the dash. A low roll under a ceiling stays low, but a normal
      // roll in the open stands up so the knockback can move Kanu.
      this.rollTimer = 0;
      if (this.canStand()) this.finishRoll();
    }
    if (!this.rolling) {
      const dir = this.centerX >= sourceX ? 1 : -1;
      this.vx = dir * h.knockbackX;
      this.vy = h.knockbackY;
      this.onGround = false;
      this.support = null;
      this.supportType = null;
      this.coyote = 0;
      this.wallSliding = false;
      this.wallSlideDir = 0;
      this.wallCoyoteTimer = 0;
      this.wallCoyoteDir = 0;
      this.wallJumpLock = 0;
      this.jumpBuffer = 0;
      this.jumpCutAvailable = false;
      this.landTimer = 0;
    }
    this.anim = 'hurt';
    this.animTime = 0;
    return true;
  }

  isInvincibleFlashOff() {
    const every = this.hurtCfg.flashSeconds;
    return this.invincibleTimer > 0 && every > 0 && Math.floor(this.invincibleTimer / every) % 2 === 0;
  }

  // ---------- roll ----------

  startRoll(axis) {
    if (this.rolling || !this.onGround || this.onLadder || this.hurtStunTimer > 0) return false;
    const rc = this.rollCfg;
    const dir = axis !== 0 ? axis : (this.facing >= 0 ? 1 : -1);
    this.rolling = true;
    this.rollDir = dir;
    this.facing = dir;
    this.rollTimer = rc.durationSeconds;
    this.h = rc.height;
    this.y += this.standH - rc.height; // keep the feet planted
    this.vx = dir * rc.speed;
    this.vy = 0;
    this.dropTimer = 0;
    this.dropIgnoreId = null;
    this.wallSliding = false;
    this.wallSlideDir = 0;
    this.wallJumpLock = 0;
    this.wallCoyoteTimer = 0;
    this.wallCoyoteDir = 0;
    this.jumpBuffer = 0;
    this.jumpCutAvailable = false;
    this.landTimer = 0;
    this.shootPoseSuffix = null;
    this.shootPoseTimer = 0;
    this.anim = 'roll';
    this.animTime = 0;
    return true;
  }

  finishRoll() {
    if (!this.rolling) return;
    const add = this.standH - this.h;
    this.h = this.standH;
    this.y -= add;
    this.rolling = false;
    this.rollTimer = 0;
    this.vx = 0;
  }

  updateRoll(dt, input, platforms) {
    const c = this.cfg;
    const rc = this.rollCfg;
    const T = this.level.tileSize;

    // Standing checks match normal movement so rolls can ride lifts.
    if (this.onGround && this.support && !overlapX(this.feetBox(), this.support)) {
      this.support = null;
      this.supportType = null;
    }
    if (this.onGround && !this.support) {
      const supportType = this.staticSupportBelow();
      if (!supportType) {
        this.onGround = false;
        this.supportType = null;
        this.coyote = c.coyoteTime;
      } else {
        this.supportType = supportType;
      }
    }

    // Roll jump: jump while staying rolled (the low roll body fits tight
    // spaces). Space works on the ground or in the short coyote window.
    const jumpHeld = input.isDown('jump');
    if (this.hurtStunTimer <= 0 && this.jumpBuffer > 0 && (this.onGround || this.coyote > 0)) {
      this.vy = c.jumpVelocity;
      this.onGround = false;
      this.support = null;
      this.supportType = null;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumpCutAvailable = true;
      this.landTimer = 0;
    }
    // Let go of jump early for a short hop, as in a standing jump.
    if (this.jumpCutAvailable && !jumpHeld && this.vy < 0) {
      this.vy *= c.jumpCutMultiplier;
      this.jumpCutAvailable = false;
    }

    if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - dt);
    const lowGap = !this.canStand();
    // The dash carries on under a low ceiling and through the air (a roll
    // jump). It ends only on the ground, once there is room to stand up.
    const moving = this.rollTimer > 0 || lowGap || !this.onGround;
    this.vx = moving ? this.rollDir * rc.speed : 0;
    this.moveX(dt);

    if (!moving && this.canStand()) {
      this.finishRoll();
      this.updateAnimation(dt);
      return;
    }

    if (!this.onGround) {
      this.vy = Math.min(this.vy + c.gravity * dt, c.maxFallSpeed);
      this.moveY(dt, platforms);
    } else {
      this.vy = 0;
    }

    if (this.y > (this.level.bottomY ?? this.level.rows * T) + 64) {
      this.falls++;
      this.reset();
      return;
    }

    // Just landed and the dash is over: stand up now if there is room.
    if (this.onGround && this.rollTimer <= 0 && this.canStand()) {
      this.finishRoll();
    }
    this.updateAnimation(dt);
  }

  // ---------- tile probes ----------

  probeWall(dir) {
    const T = this.level.tileSize;
    const probeX = dir > 0 ? this.x + this.w + 1 : this.x - 1;
    const col = Math.floor(probeX / T);
    const top = Math.floor((this.y + 4) / T);
    const bottom = Math.floor((this.y + this.h - 6) / T);
    for (let row = top; row <= bottom; row++) {
      if (isSolid(this.level, col, row)) return true;
    }
    const py1 = this.y + 4;
    const py2 = this.y + this.h - 6;
    for (const b of this.blockers) {
      if (probeX >= b.x && probeX <= b.x + b.w && py2 > b.y && py1 < b.y + b.h) return true;
    }
    return false;
  }

  staticSupportBelow() {
    const T = this.level.tileSize;
    const feet = this.feetBox();
    const row = Math.floor((this.y + this.h + 0.5) / T);
    const c1 = Math.floor(feet.x / T);
    const c2 = Math.floor((feet.x + feet.w - 0.001) / T);
    let oneWay = false;
    for (let col = c1; col <= c2; col++) {
      const t = tileAt(this.level, col, row);
      if (t === '#') return 'ground';
      if (t === '=') oneWay = true;
    }
    return oneWay ? 'oneway' : null;
  }

  findLadder(up, down) {
    const T = this.level.tileSize;
    const col = Math.floor(this.centerX / T);
    const center = col * T + T / 2;
    if (Math.abs(this.centerX - center) > T * 0.75) return null;
    const snapX = center - this.w / 2;
    const bodyTop = Math.floor((this.y + 4) / T);
    const bodyBottom = Math.floor((this.y + this.h - 4) / T);

    if (up || !this.onGround) {
      for (let row = bodyTop; row <= bodyBottom; row++) {
        if (isLadder(this.level, col, row)) return { col, snapX };
      }
    }
    if (down) {
      // From a platform, the ladder tile sits one row below the feet.
      const first = Math.floor((this.y + this.h - 0.01) / T);
      for (let row = first; row <= first + 2; row++) {
        if (row * T >= this.y + this.h - 3 && isLadder(this.level, col, row)) {
          return { col, snapX };
        }
      }
    }
    return null;
  }

  attachLadder(ladder) {
    this.onLadder = true;
    this.ladderCol = ladder.col;
    this.ladderX = ladder.snapX;
    this.x = ladder.snapX;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.support = null;
    this.supportType = null;
    this.wallSliding = false;
    this.wallSlideDir = 0;
    this.wallCoyoteTimer = 0;
    this.wallJumpLock = 0;
    this.jumpBuffer = 0;
    this.jumpCutAvailable = false;
    this.dropTimer = 0;
    this.dropIgnoreId = null;
    this.landTimer = 0;
  }

  // ---------- movement ----------

  update(dt, input, platforms, blockers = []) {
    const c = this.cfg;
    const T = this.level.tileSize;
    this.blockers = blockers;

    const up = input.isDown('up');
    const down = input.isDown('down');
    const jumpHeld = input.isDown('jump');
    const jumpPressed = input.wasPressed('jump');
    const rawAxis = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);

    // Timers.
    this.coyote = Math.max(0, this.coyote - dt);
    this.wallCoyoteTimer = Math.max(0, this.wallCoyoteTimer - dt);
    this.wallJumpLock = Math.max(0, this.wallJumpLock - dt);
    this.dropTimer = Math.max(0, this.dropTimer - dt);
    this.landTimer = Math.max(0, this.landTimer - dt);
    this.invincibleTimer = Math.max(0, this.invincibleTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.hurtStunTimer = Math.max(0, this.hurtStunTimer - dt);
    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.slowTimer === 0) this.slowFactor = 1;
    }
    if (this.shootPoseTimer > 0) {
      this.shootPoseTimer = Math.max(0, this.shootPoseTimer - dt);
      if (this.shootPoseTimer === 0) this.shootPoseSuffix = null;
    }
    if (this.dropTimer <= 0) this.dropIgnoreId = null;
    this.jumpBuffer = jumpPressed ? c.jumpBufferTime : Math.max(0, this.jumpBuffer - dt);

    // A moving platform carries the player before normal movement.
    if (this.onGround && this.support) {
      this.x += this.support.dx;
      this.y += this.support.dy;
    }

    // Roll state has its own movement path and ignores normal control.
    if (this.rolling) {
      this.updateRoll(dt, input, platforms);
      return;
    }

    // Ladder state has its own movement path.
    if (this.onLadder) {
      this.updateLadder(dt, axisControl(rawAxis, this.hurtStunTimer), up, down, jumpPressed);
      this.updateAnimation(dt);
      return;
    }
    if (this.hurtStunTimer <= 0 && (up || down)) {
      const ladder = this.findLadder(up, down);
      if (ladder) {
        this.attachLadder(ladder);
        this.updateLadder(dt, rawAxis, up, down, jumpPressed);
        this.updateAnimation(dt);
        return;
      }
    }

    // Standing checks: stay on a platform, one-way tile, or solid ground.
    if (this.onGround && this.support && !overlapX(this.feetBox(), this.support)) {
      this.support = null;
      this.supportType = null;
    }
    if (this.onGround && !this.support) {
      const supportType = this.staticSupportBelow();
      if (!supportType) {
        this.onGround = false;
        this.supportType = null;
        this.coyote = c.coyoteTime;
      } else {
        this.supportType = supportType;
      }
    }

    // Roll starts from the ground and keeps the direction of the held key,
    // or the current facing when no direction is held.
    if (this.hurtStunTimer <= 0 && input.wasPressed('roll') && this.onGround) {
      if (this.startRoll(rawAxis)) {
        this.updateRoll(dt, input, platforms);
        return;
      }
    }

    const axis = axisControl(rawAxis, this.hurtStunTimer);

    // A wall slide, once started, stays latched to its wall: horizontal input
    // can turn the bear to aim shots, but it does not pull the bear off the
    // wall. Landing or jumping clears the latch.
    const onWall = this.wallSlideDir !== 0 && !this.onGround && this.probeWall(this.wallSlideDir);
    if (!onWall) this.wallSlideDir = 0;

    // Horizontal speed: fast acceleration gives a snappy start and stop.
    // During a wall-jump kick, keep the facing and speed away from the wall.
    if (this.wallJumpLock <= 0) {
      if (axis !== 0) this.facing = axis;
      if (onWall) {
        this.vx = 0;
      } else {
        const env = this.env ?? {};
        // Step 8B: ice floors are slippery (low accel and decel), deep snow and
        // cold slow the step speed.
        const icy = this.onGround && Boolean(env.ice);
        const speedScale = (this.slowTimer > 0 ? this.slowFactor : 1) * (env.slow ?? 1);
        const accel = this.onGround
          ? (axis !== 0
            ? (icy ? (c.iceAccel ?? 520) : c.groundAccel)
            : (icy ? (c.iceDecel ?? 150) : c.groundDecel))
          : (axis !== 0 ? c.airAccel : c.airDecel);
        this.vx = moveToward(this.vx, axis * c.runSpeed * speedScale, accel * dt);
      }
    }

    this.moveX(dt);

    // Touching a wall while airborne starts the wall-slide window. A latched
    // slide keeps touching its wall even when the direction key is released.
    let touchDir = 0;
    if (!this.onGround && axis !== 0 && this.probeWall(axis)) touchDir = axis;
    if (onWall) touchDir = this.wallSlideDir;
    if (touchDir !== 0) {
      this.wallCoyoteTimer = c.wallCoyoteTime;
      this.wallCoyoteDir = touchDir;
    }

    // Jump order: drop-through, wall jump, then normal jump. Hurt stun blocks jumps.
    const canJump = this.hurtStunTimer <= 0;
    if (canJump && this.jumpBuffer > 0 && down && this.onGround &&
        (this.supportType === 'oneway' || this.supportType === 'platform')) {
      this.dropTimer = c.dropThroughTime;
      this.dropIgnoreId = this.support ? this.support.id : null;
      this.onGround = false;
      this.support = null;
      this.supportType = null;
      this.coyote = 0;
      this.landTimer = 0;
      this.y += 2;
      this.vy = 45;
      this.jumpBuffer = 0;
    } else if (canJump && this.jumpBuffer > 0 && !this.onGround && this.wallCoyoteTimer > 0 && this.wallCoyoteDir !== 0) {
      const dir = this.wallCoyoteDir;
      this.vx = -dir * c.wallJumpVelocityX;
      this.vy = c.wallJumpVelocityY;
      this.facing = -dir;
      this.wallJumpLock = c.wallJumpLock;
      this.wallCoyoteTimer = 0;
      this.wallCoyoteDir = 0;
      this.wallSlideDir = 0;
      this.wallSliding = false;
      this.jumpBuffer = 0;
      this.jumpCutAvailable = true;
      this.coyote = 0;
    } else if (canJump && this.jumpBuffer > 0 && (this.onGround || this.coyote > 0)) {
      this.vy = c.jumpVelocity;
      this.onGround = false;
      this.support = null;
      this.supportType = null;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumpCutAvailable = true;
      this.landTimer = 0;
    }

    // Let go of jump early for a short hop. Holding gives the full jump.
    if (this.jumpCutAvailable && !jumpHeld && this.vy < 0) {
      this.vy *= c.jumpCutMultiplier;
      this.jumpCutAvailable = false;
    }

    let wallSliding = false;
    if (!this.onGround) {
      this.vy = Math.min(this.vy + c.gravity * dt, c.maxFallSpeed);
      // Falling while pressing toward a wall starts the slide. After that the
      // slide stays latched until landing, a jump, or the wall ends.
      if (this.wallSlideDir === 0 && touchDir !== 0 && this.vy > 0) this.wallSlideDir = touchDir;
      if (this.wallSlideDir !== 0) {
        if (this.vy > 0 && this.probeWall(this.wallSlideDir)) {
          this.vy = Math.min(this.vy, c.wallSlideSpeed);
          wallSliding = true;
          // Pressing into the wall keeps the old facing rule; pressing away
          // only turns the bear so shots can go behind it.
          if (axis === this.wallSlideDir) this.facing = axis;
        } else if (!this.probeWall(this.wallSlideDir)) {
          this.wallSlideDir = 0;
        }
      }
      this.moveY(dt, platforms);
    } else {
      this.vy = 0;
      this.wallSlideDir = 0;
    }
    if (this.onGround) this.wallSlideDir = 0;
    this.wallSliding = wallSliding && !this.onGround;

    // Falling off the stage puts the player back at the start.
    if (this.y > (this.level.bottomY ?? this.level.rows * T) + 64) {
      this.falls++;
      this.reset();
      return;
    }

    this.updateAnimation(dt);
  }

  moveX(dt) {
    if (this.vx === 0) return;
    const T = this.level.tileSize;
    this.x += this.vx * dt;
    const top = Math.floor((this.y + 1) / T);
    const bottom = Math.floor((this.y + this.h - 1) / T);

    if (this.vx > 0) {
      const col = Math.floor((this.x + this.w - 0.001) / T);
      for (let row = top; row <= bottom; row++) {
        if (isSolid(this.level, col, row)) {
          this.x = col * T - this.w;
          this.vx = 0;
          return;
        }
      }
    } else {
      const col = Math.floor(this.x / T);
      for (let row = top; row <= bottom; row++) {
        if (isSolid(this.level, col, row)) {
          this.x = (col + 1) * T;
          this.vx = 0;
          return;
        }
      }
    }

    // Closed gates are thin vertical blockers (not tiles).
    if (this.blockers.length > 0) {
      const body = this.bodyBox();
      for (const b of this.blockers) {
        if (!overlap(body, b)) continue;
        if (this.vx > 0) this.x = b.x - this.w;
        else this.x = b.x + b.w;
        this.vx = 0;
        return;
      }
    }
  }

  // Small horizontal shove from outside forces (for example a Dust Devil's
  // pull). Keeps tile collision but does not touch input speed.
  nudgeX(dx) {
    if (!dx) return;
    const T = this.level.tileSize;
    this.x += dx;
    const top = Math.floor((this.y + 1) / T);
    const bottom = Math.floor((this.y + this.h - 1) / T);
    if (dx > 0) {
      const col = Math.floor((this.x + this.w - 0.001) / T);
      for (let row = top; row <= bottom; row++) {
        if (isSolid(this.level, col, row)) { this.x = col * T - this.w; return; }
      }
    } else {
      const col = Math.floor(this.x / T);
      for (let row = top; row <= bottom; row++) {
        if (isSolid(this.level, col, row)) { this.x = (col + 1) * T; return; }
      }
    }
  }

  // Vertical collision. The feet hitbox decides where the player can land.
  moveY(dt, platforms) {
    const T = this.level.tileSize;
    const prevFeet = this.y + this.h;
    const prevTop = this.y;
    this.y += this.vy * dt;
    const newFeet = this.y + this.h;
    const feet = this.feetBox();
    const bodyLeft = Math.floor((this.x + 0.5) / T);
    const bodyRight = Math.floor((this.x + this.w - 0.5) / T);

    if (this.vy >= 0) {
      let landY = Infinity;
      let landType = null;
      let landSupport = null;
      const rowStart = Math.floor((prevFeet - 0.001) / T);
      const rowEnd = Math.floor(newFeet / T);
      const c1 = Math.floor(feet.x / T);
      const c2 = Math.floor((feet.x + feet.w - 0.001) / T);

      // Solid ground.
      for (let row = rowStart; row <= rowEnd; row++) {
        const top = row * T;
        if (prevFeet <= top + 0.01 && newFeet >= top) {
          for (let col = c1; col <= c2; col++) {
            if (isSolid(this.level, col, row)) {
              landY = Math.min(landY, top);
              landType = 'ground';
              landSupport = null;
            }
          }
        }
      }

      // One-way platforms, unless the player is dropping through.
      if (this.dropTimer <= 0) {
        for (let row = rowStart; row <= rowEnd; row++) {
          const top = row * T;
          if (prevFeet <= top + 0.01 && newFeet >= top) {
            for (let col = c1; col <= c2; col++) {
              if (tileAt(this.level, col, row) === '=') {
                landY = Math.min(landY, top);
                landType = 'oneway';
                landSupport = null;
              }
            }
          }
        }
      }

      // Moving platforms are one-way surfaces too. Charged metal platforms
      // only hold Kanu (his lightning power keeps them charged).
      for (const p of platforms) {
        if (p.kanuOnly && this.characterId !== 'kanu') continue;
        if (this.dropTimer > 0 && this.dropIgnoreId === p.id) continue;
        if (prevFeet <= p.y + 1 && newFeet >= p.y && overlapX(feet, p) && p.y < landY) {
          landY = p.y;
          landType = 'platform';
          landSupport = p;
        }
      }

      if (landY !== Infinity) {
        this.y = landY - this.h;
        this.vy = 0;
        this.onGround = true;
        this.supportType = landType;
        this.support = landSupport;
        this.landTimer = this.cfg.landHoldTime;
        this.jumpCutAvailable = false;
        this.wallJumpLock = 0;
        this.wallCoyoteTimer = 0;
        this.wallSliding = false;
        this.wallSlideDir = 0;
        this.coyote = 0;
        return;
      }
      this.onGround = false;
      this.support = null;
      this.supportType = null;
    } else {
      // Upward: stop at solid ceilings. One-way platforms never block a jump.
      const row = Math.floor((this.y + 0.001) / T);
      const prevRow = Math.floor(prevTop / T);
      for (let r = row; r <= prevRow; r++) {
        const bottomEdge = (r + 1) * T;
        if (prevTop >= bottomEdge - 0.01 && this.y < bottomEdge) {
          for (let col = bodyLeft; col <= bodyRight; col++) {
            if (isSolid(this.level, col, r)) {
              this.y = bottomEdge;
              this.vy = 0;
              return;
            }
          }
        }
      }
    }
  }

  updateLadder(dt, axis, up, down, jumpPressed) {
    const c = this.cfg;
    const T = this.level.tileSize;
    const col = this.ladderCol;
    this.x = this.ladderX;
    if (axis !== 0) this.facing = axis;

    // Jumping leaves the ladder.
    if (jumpPressed) {
      this.onLadder = false;
      this.vy = c.jumpVelocity * 0.9;
      this.vx = axis * c.runSpeed;
      this.onGround = false;
      this.jumpCutAvailable = true;
      this.jumpBuffer = 0;
      this.landTimer = 0;
      this.coyote = 0;
      return;
    }

    this.vx = 0;
    this.vy = (down ? 1 : 0) * c.ladderSpeed - (up ? 1 : 0) * c.ladderSpeed;
    if (this.vy === 0) return;
    this.y += this.vy * dt;

    if (this.vy < 0) {
      // Top of the ladder: step onto the tile above, or hop off an open top.
      let r = Math.floor((this.y + this.h - 0.01) / T);
      const topWorldRow = this.level.topRow ?? 0;
      while (r >= topWorldRow && isLadder(this.level, col, r)) r--;
      const topRow = r + 1;
      if (this.feetY <= topRow * T + 0.01) {
        const above = tileAt(this.level, col, topRow - 1);
        if (above === '=' || above === '#') {
          this.y = (topRow - 1) * T - this.h;
          this.onLadder = false;
          this.onGround = true;
          this.supportType = above === '=' ? 'oneway' : 'ground';
          this.support = null;
          this.vy = 0;
          this.coyote = 0;
        } else {
          this.y = topRow * T - this.h;
          this.onLadder = false;
          this.vy = -c.ladderTopHop;
          this.onGround = false;
          this.coyote = 0;
        }
        return;
      }
      // A solid ceiling in the ladder column stops the climb.
      const headRow = Math.floor((this.y + 0.5) / T);
      if (isSolid(this.level, col, headRow)) {
        this.y = (headRow + 1) * T;
        this.vy = 0;
      }
    } else {
      // Bottom of the ladder: land on solid ground, or drop off the last rung.
      // The feet can be above the first ladder tile (stepping off a platform)
      // or a little below the last one (climbing down to the floor).
      const feetRow = Math.floor((this.y + this.h + 0.01) / T);
      let r = null;
      for (const candidate of [feetRow, feetRow + 1, feetRow - 1, feetRow - 2]) {
        if (isLadder(this.level, col, candidate)) { r = candidate; break; }
      }
      if (r === null) return;
      let bottomRow = r;
      while (isLadder(this.level, col, bottomRow + 1)) bottomRow++;
      const bottomEdge = (bottomRow + 1) * T;
      if (this.feetY >= bottomEdge - 0.01) {
        this.y = bottomEdge - this.h;
        this.onLadder = false;
        this.vy = 0;
        this.coyote = 0;
        if (isSolid(this.level, col, bottomRow + 1)) {
          this.onGround = true;
          this.supportType = 'ground';
          this.support = null;
        } else {
          this.onGround = false;
        }
      }
    }
  }

  updateAnimation(dt) {
    let next;
    if (this.hurtTimer > 0) next = 'hurt';
    else if (this.rolling) next = this.rollTimer > 0 ? 'roll' : 'duck';
    else if (this.wallSliding) {
      if (this.shootPoseTimer > 0 && this.shootPoseSuffix) {
        // The wall-slide shoot sheets show the bear firing away from the wall.
        if (this.shootPoseSuffix === 'up' || this.shootPoseSuffix === '45') next = 'wall-slide-shoot-up-45';
        else if (this.shootPoseSuffix === 'down-45') next = 'wall-slide-shoot-down-45';
        else next = 'wall-slide-shoot-straight';
      } else {
        next = 'wall-slide';
      }
    }
    else if (this.onLadder) next = 'climb';
    else if (this.shielded) next = 'shield';
    else if (this.shootPoseTimer > 0 && this.shootPoseSuffix) {
      const suffix = this.shootPoseSuffix;
      if (!this.onGround) {
        next = `jump-shoot-${suffix}`;
      } else {
        const speed = Math.abs(this.vx);
        if (speed > 7) {
          next = `${speed < this.animations.walkToRunSpeed ? 'walk' : 'run'}-shoot-${suffix}`;
        } else {
          next = `shoot-${suffix}`;
        }
      }
    } else if (!this.onGround) next = 'jump';
    else if (this.landTimer > 0 && Math.abs(this.vx) < this.animations.walkToRunSpeed) next = 'land';
    else if (Math.abs(this.vx) > 7) next = Math.abs(this.vx) < this.animations.walkToRunSpeed ? 'walk' : 'run';
    else next = 'idle-front';

    if (next !== this.anim) {
      this.anim = next;
      this.animTime = 0;
    }
    this.animTime += dt;
  }

  // Frame index for the current animation. Looping actions wrap; one-shots hold.
  // The shield sheet loops while active so its arcs keep crackling.
  currentFrame() {
    const meta = this.animations.actions[this.anim];
    if (!meta) return 0;
    const raw = Math.floor(this.animTime * meta.fps);
    const loop = meta.loop || this.anim === 'shield';
    return loop ? raw % meta.frames : Math.min(raw, meta.frames - 1);
  }

  debugState() {
    return {
      characterId: this.characterId,
      x: +this.x.toFixed(2),
      y: +this.y.toFixed(2),
      vx: +this.vx.toFixed(2),
      vy: +this.vy.toFixed(2),
      facing: this.facing,
      onGround: this.onGround,
      onLadder: this.onLadder,
      wallSliding: this.wallSliding,
      wallDir: this.wallSliding ? this.wallSlideDir : 0,
      supportType: this.supportType,
      dropTimer: +this.dropTimer.toFixed(3),
      anim: this.anim,
      frame: this.currentFrame(),
      falls: this.falls,
      height: this.h,
      health: this.health,
      maxHealth: this.maxHealth,
      invincibleTimer: +this.invincibleTimer.toFixed(3),
      hurtTimer: +this.hurtTimer.toFixed(3),
      hurtStunTimer: +this.hurtStunTimer.toFixed(3),
      flashOff: this.isInvincibleFlashOff(),
      rolling: this.rolling,
      rollTimer: +this.rollTimer.toFixed(3),
      shielded: this.shielded,
      shootPoseSuffix: this.shootPoseSuffix,
      shootPoseTimer: +this.shootPoseTimer.toFixed(3),
      body: this.bodyBox(),
      feet: this.feetBox(),
      attack: this.attackBox()
    };
  }
}

function axisControl(axis, hurtStunTimer) {
  return hurtStunTimer > 0 ? 0 : axis;
}
