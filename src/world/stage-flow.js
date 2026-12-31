import { overlap } from '../core/collision.js';

// Stage flow for Step 4: spike hazards, checkpoints, enemy-linked gates, the
// exit zone, lives, READY timing, and the clear/game over status.
export class StageFlow {
  constructor(level, settings) {
    this.level = level;
    this.cfg = settings.stage;
    this.livesCfg = settings.lives;
    this.maxLives = this.livesCfg.max;
    this.exit = level.exit ? { ...level.exit } : null;
    this.spikeDamageFraction = Math.min(1, Math.max(0, this.cfg.spikeDamageFraction ?? 0.25));
    this.spikes = this.collectSpikes(level);
    this.checkpoints = (level.checkpoints ?? []).map((def, index) => {
      const w = this.cfg.checkpointWidth;
      const h = this.cfg.checkpointHeight;
      const x = def.x;
      const y = def.feetY - h;
      const pad = this.cfg.checkpointTriggerPad;
      return {
        ...def,
        index,
        w,
        h,
        x,
        y,
        respawnX: def.respawnX ?? def.x,
        // Room mazes store the current room with the checkpoint position.
        roomId: null,
        active: false,
        flash: 0,
        box: { x, y, w, h },
        trigger: { x: x - pad, y: y - 4, w: w + pad * 2, h: h + 4 }
      };
    });
    this.gates = (level.gates ?? []).map((def) => ({
      ...def,
      requires: def.requires ?? [],
      open: false,
      openFlash: 0
    }));
    this.reset();
  }

  collectSpikes(level) {
    const T = level.tileSize;
    const insetX = this.cfg.spikeInsetX;
    const height = this.cfg.spikeHeight;
    const boxes = [];
    // Spikes can sit on any screen row. World tile rows are negative above
    // the ground screen; level.rowOffset maps them to grid rows.
    const offset = level.rowOffset ?? 0;
    const topRow = level.topRow ?? 0;
    const bottomRow = level.bottomRow ?? level.rows - 1;
    for (let r = topRow; r <= bottomRow; r++) {
      const gridRow = r + offset;
      for (let c = 0; c < level.cols; c++) {
        if (level.tiles[gridRow][c] === '^') {
          boxes.push({
            x: c * T + insetX,
            y: r * T + (T - height),
            w: T - insetX * 2,
            h: height,
            col: c,
            row: r
          });
        }
      }
    }
    return boxes;
  }

  reset() {
    this.lives = this.livesCfg.start;
    this.status = 'playing';
    this.readyTimer = this.cfg.readySeconds;
    this.exitHintTimer = 0;
    this.activeCheckpointId = null;
    this.deathReason = null;
    for (const cp of this.checkpoints) {
      cp.active = false;
      cp.roomId = null;
      cp.flash = 0;
    }
    for (const gate of this.gates) {
      gate.open = false;
      gate.openFlash = 0;
    }
  }

  // Called after a life is lost and the player respawns: keep the activated
  // checkpoint, clear the READY timer, and close gates until enemies respawn.
  resetAfterRespawn() {
    this.status = 'playing';
    this.readyTimer = 0;
    this.deathReason = null;
    for (const gate of this.gates) {
      gate.open = false;
      gate.openFlash = 0;
    }
  }

  addLife(amount = 1) {
    this.lives = Math.min(this.maxLives, this.lives + Math.max(0, amount));
  }

  // Step 7 GAME OVER -> CONTINUE: 3 fresh lives, still at the active checkpoint.
  continueFromGameOver(lives = this.livesCfg.start) {
    this.lives = Math.max(1, lives);
    this.status = 'playing';
    this.readyTimer = 0;
    this.deathReason = null;
    for (const gate of this.gates) {
      gate.open = false;
      gate.openFlash = 0;
    }
  }

  // Returns true when a respawn should happen, false when it was the last life.
  loseLife(reason) {
    this.lives = Math.max(0, this.lives - 1);
    this.deathReason = reason;
    if (this.lives <= 0) {
      this.status = 'gameover';
      return false;
    }
    return true;
  }

  activeCheckpoint() {
    return this.checkpoints.find((cp) => cp.id === this.activeCheckpointId) ?? null;
  }

  activateCheckpoint(cp, roomId = null) {
    const active = this.activeCheckpoint();
    if (active && cp.index <= active.index) return;
    for (const other of this.checkpoints) other.active = false;
    cp.active = true;
    cp.roomId = roomId ?? null;
    cp.flash = this.cfg.checkpointFlashSeconds;
    this.activeCheckpointId = cp.id;
  }

  gateOpen(gate, enemies) {
    if (!gate.requires || gate.requires.length === 0) return true;
    return gate.requires.every((id) => {
      const enemy = enemies.find((e) => e.id === id);
      return Boolean(enemy && enemy.defeated);
    });
  }

  closedGateBoxes() {
    const boxes = [];
    for (const gate of this.gates) {
      if (!gate.open) boxes.push({ x: gate.x, y: gate.y, w: gate.w, h: gate.h });
    }
    return boxes;
  }

  // Returns the touched spike nearest the box center, or null.
  touchingSpike(box) {
    let best = null;
    let bestDist = Infinity;
    const cx = box.x + box.w / 2;
    for (const spike of this.spikes) {
      if (!overlap(box, spike)) continue;
      const dist = Math.abs(spike.x + spike.w / 2 - cx);
      if (dist < bestDist) {
        best = spike;
        bestDist = dist;
      }
    }
    return best;
  }

  touchesSpikes(box) {
    return this.touchingSpike(box) !== null;
  }

  update(dt, player, enemies = [], opts = {}) {
    if (this.status !== 'playing') return;
    this.readyTimer = Math.max(0, this.readyTimer - dt);
    this.exitHintTimer = Math.max(0, this.exitHintTimer - dt);
    for (const cp of this.checkpoints) {
      cp.flash = Math.max(0, cp.flash - dt);
    }
    for (const gate of this.gates) {
      const open = this.gateOpen(gate, enemies);
      if (open && !gate.open) gate.openFlash = this.cfg.gateOpenFlashSeconds;
      gate.open = open;
      gate.openFlash = Math.max(0, gate.openFlash - dt);
    }

    if (!player || player.health <= 0) return;
    const body = player.bodyBox();

    for (const cp of this.checkpoints) {
      if (cp.active) continue;
      const active = this.activeCheckpoint();
      if (active && cp.index < active.index) continue;
      if (overlap(body, cp.trigger)) this.activateCheckpoint(cp, opts.roomId ?? null);
    }

    // The exit zone can be locked by the game (for example, until the world
    // boss falls), so reaching the exit arch does not always clear the stage.
    // Touching a locked exit shows a short hint instead.
    if (this.exit && overlap(body, this.exit)) {
      if (opts.exitOpen === false) {
        this.exitHintTimer = this.cfg.exitHintSeconds ?? 2.2;
      } else {
        this.status = 'clear';
      }
    }
  }

  debugState() {
    return {
      status: this.status,
      lives: this.lives,
      maxLives: this.maxLives,
      readyTimer: +this.readyTimer.toFixed(3),
      exitHintTimer: +this.exitHintTimer.toFixed(3),
      activeCheckpointId: this.activeCheckpointId,
      deathReason: this.deathReason,
      spikeDamageFraction: this.spikeDamageFraction,
      spikes: this.spikes.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h })),
      checkpoints: this.checkpoints.map((cp) => ({
        id: cp.id,
        x: cp.x,
        y: cp.y,
        w: cp.w,
        h: cp.h,
        respawnX: cp.respawnX,
        roomId: cp.roomId ?? null,
        feetY: cp.feetY,
        active: cp.active,
        flash: +cp.flash.toFixed(3),
        box: cp.box,
        trigger: cp.trigger
      })),
      gates: this.gates.map((g) => ({
        id: g.id,
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h,
        requires: g.requires,
        open: g.open,
        openFlash: +g.openFlash.toFixed(3)
      })),
      exit: this.exit
    };
  }
}
