import { isSolid, overlap } from '../core/collision.js';
import { Boss } from '../entities/boss.js';

// Boss room flow for Step 5: enter through the marked door, shut the room door,
// show the boss name then READY, run the data-driven attack patterns, show the
// defeat sequence, fire the sister unlock hook, then open the door to leave.
export class BossSystem {
  constructor(level, settings, bossesData, weaknessTable = null) {
    this.level = level;
    this.cfg = settings.boss;
    this.screenW = settings.screen.width;
    this.bossesData = bossesData ?? { bosses: {}, art: {} };
    this.weaknessTable = weaknessTable ?? { bosses: {} };
    this.room = level.bossRoom ? { ...level.bossRoom } : null;
    const bossDef = this.room ? this.bossesData.bosses?.[this.room.bossId] : null;
    this.boss = bossDef ? new Boss(bossDef, this.cfg) : null;
    // Step 8A: a world level can place its boss room further along the map.
    // bossHomeX gives the boss home in the level's own coordinates; without
    // it the boss keeps the spawn x from bosses.json (test stage layout).
    if (this.room && this.boss && Number.isFinite(this.room.bossHomeX)) {
      this.boss.spawnX = this.room.bossHomeX;
    }
    this.applyWeaknessTable();
    this.entryDoor = this.room?.entryDoor ? { ...this.room.entryDoor } : null;
    this.entryTrigger = this.makeEntryTrigger();
    this.door = this.room?.door ? {
      x: this.room.door.x,
      y: this.room.door.y,
      w: this.room.door.w,
      h: this.room.door.h,
      open: false,
      closeFlash: 0,
      openFlash: 0
    } : null;
    this.reset();
  }

  // data/weakness-table.json is the readable boss weakness list. Its weapon
  // and bonusHits override the boss file's fallback weakness slot.
  applyWeaknessTable() {
    if (!this.boss || !this.room) return;
    const table = this.weaknessTable.bosses ?? this.weaknessTable ?? {};
    const entry = table[this.room.bossId] ?? table[this.boss.id];
    if (!entry) return;
    const weaponId = entry.weaponId ?? entry.weapon ?? null;
    if (!weaponId) return;
    this.boss.weakness = {
      weaponId,
      weaponName: entry.weaponName ?? this.boss.weakness?.weaponName ?? weaponId,
      bonusHits: entry.bonusHits ?? 1,
      source: 'weakness-table'
    };
  }

  makeEntryTrigger() {
    if (!this.entryDoor) return null;
    const padX = this.entryDoor.triggerPadX ?? 8;
    const padY = this.entryDoor.triggerPadY ?? 4;
    return {
      x: this.entryDoor.x - padX,
      y: this.entryDoor.y - padY,
      w: this.entryDoor.w + padX * 2,
      h: this.entryDoor.h + padY * 2
    };
  }

  reset() {
    this.inRoom = false;
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.time = 0;
    this.entries = 0;
    this.defeats = 0;
    this.projectiles = [];
    this.hazards = [];
    this.iceWalls = [];
    this.breath = null;
    this.nextWallId = 1;
    this.nextProjectileId = 1;
    this.nextHazardId = 1;
    this.currentPattern = null;
    this.patternDef = null;
    this.patternPhase = 'idle';
    this.attackTimer = 0;
    this.nextPatternIndex = 0;
    this.patternsStarted = {};
    this.patternsExecuted = {};
    this.attackHistory = [];
    this.defeatFlashTimer = 0;
    this.entryHintTimer = 0;
    this.lastUnlock = null;
    this.unlockedSisters = new Set();
    this.unlockFlags = new Set();
    // Step 8D: phase tracking for multi-phase bosses and the gem ease state.
    this.gemEaseActive = false;
    this.phaseChanges = 0;
    this.phaseShiftTimer = 0;
    this.lastBossPhase = 0;
    if (this.door) {
      this.door.open = false;
      this.door.closeFlash = 0;
      this.door.openFlash = 0;
    }
    if (this.boss) this.boss.resetFight();
  }

  // Attack speed for the active boss phase. Phase 2 of the final boss uses a
  // larger value, so tells, gaps, recovery, and shot speeds get faster.
  tempo() {
    return Math.max(0.1, this.boss?.phaseTempo ?? 1);
  }

  // Shallow copy of a pattern with its timers and speeds scaled by the phase
  // tempo. Single-phase bosses keep tempo 1 and get the pattern unchanged.
  tempoPattern(pattern) {
    if (!pattern) return pattern;
    const k = this.tempo();
    if (k === 1) return pattern;
    const s = { ...pattern };
    for (const key of ['tellSeconds', 'recoverSeconds', 'warnSeconds', 'breathSeconds', 'patternGapSeconds', 'firstAttackDelaySeconds']) {
      if (Number.isFinite(s[key])) s[key] = s[key] / k;
    }
    for (const key of ['speed', 'fallSpeed', 'returnSpeed']) {
      if (Number.isFinite(s[key])) s[key] = s[key] * k;
    }
    return s;
  }

  get entryAvailable() {
    return Boolean(this.room && this.boss && !this.boss.defeated && !this.inRoom);
  }

  // Called by the debug bridge or HUD to show whether W can enter.
  canEnterFrom(player) {
    if (!this.entryAvailable || !player || player.health <= 0) return false;
    return overlap(player.bodyBox(), this.entryTrigger);
  }

  // True when the player is close to the boss door. The W hint bar shows while
  // this is true (and lingers for a moment after the player steps away).
  nearEntry(player) {
    if (!this.entryAvailable || !this.entryTrigger || !player || player.health <= 0) return false;
    const t = this.entryTrigger;
    return overlap(player.bodyBox(), { x: t.x - 16, y: t.y, w: t.w + 16, h: t.h });
  }

  // Press W while standing in front of the boss door in Far Overlook.
  // `gems` is the number of rainbow gems in the save. When the boss has a
  // `gemEase` block and all required gems are held, the easier values apply.
  tryEnter({ input, player, camera, stage, gems = 0 }) {
    if (!this.entryAvailable || !player || player.health <= 0) return false;
    if (!input?.wasPressed('up')) return false;
    if (!overlap(player.bodyBox(), this.entryTrigger)) return false;

    this.inRoom = true;
    this.phase = 'name';
    this.phaseTimer = this.boss.def.timings.introNameSeconds;
    this.entries += 1;
    this.projectiles = [];
    this.hazards = [];
    this.iceWalls = [];
    this.breath = null;
    this.currentPattern = null;
    this.patternDef = null;
    this.patternPhase = 'idle';
    this.attackTimer = 0;
    this.nextPatternIndex = 0;
    this.patternsStarted = {};
    this.patternsExecuted = {};
    this.attackHistory = [];
    this.defeatFlashTimer = 0;
    this.phaseChanges = 0;
    this.phaseShiftTimer = 0;

    const easeCfg = this.boss.def.gemEase ?? null;
    const needGems = Math.max(0, Math.floor(easeCfg?.requiredGems ?? 3));
    const useEase = Boolean(easeCfg && Math.max(0, Math.floor(gems)) >= needGems);
    this.gemEaseActive = useEase;
    this.boss.resetFight(useEase ? easeCfg : null);
    this.lastBossPhase = this.boss.phase;
    this.boss.facing = -1;
    this.boss.mode = 'intro';
    this.door.open = false;
    this.door.closeFlash = this.cfg.doorCloseFlashSeconds;
    this.door.openFlash = 0;

    if (stage) stage.readyTimer = 0;
    const arena = this.room.arena;
    player.teleport(arena.entryX, arena.floorY - player.standH, 1);
    if (camera) camera.lockAt(this.room.camera.x, this.room.camera.section, this.room.camera.name);
    return true;
  }

  blocksGameplay() {
    return this.inRoom && (this.phase === 'name' || this.phase === 'ready' || this.phase === 'defeat');
  }

  // Solid ice walls left by the Glacier Mammoth's freeze breath. They are
  // added to the stage blockers while they last (see Game.update).
  iceWallBoxes() {
    if (!this.inRoom || this.phase !== 'fight') return [];
    return this.iceWalls.map((w) => ({ x: w.x, y: w.y, w: w.w, h: w.h }));
  }

  barVisible() {
    return this.inRoom && ['name', 'ready', 'fight', 'defeat'].includes(this.phase);
  }

  // Solid door boxes. The stone door in Far Overlook is a normal door: it stays
  // shut until the boss is beaten and can be jumped over. The stage exit stays
  // locked until the boss falls (see Game.exitOpen). The chamber door is shut
  // during the fight and fills its wall column from top to bottom, so the player
  // cannot stand on it or slip behind it.
  closedDoorBoxes() {
    const boxes = [];
    if (this.entryDoor && this.boss && !this.boss.defeated) {
      boxes.push({ x: this.entryDoor.x, y: this.entryDoor.y, w: this.entryDoor.w, h: this.entryDoor.h });
    }
    if (this.inRoom && this.door && !this.door.open) {
      boxes.push({ x: this.door.x, y: this.door.y, w: this.door.w, h: this.door.h });
    }
    return boxes;
  }

  // Walking into the open doorway leaves the room. The door sits inside the
  // wall column, so a small pad in front of it lets the player trigger the exit
  // while standing at the wall face.
  get doorExitTrigger() {
    if (!this.door) return null;
    const pad = this.door.exitPad ?? 16;
    return { x: this.door.x, y: this.door.y, w: this.door.w + pad, h: this.door.h };
  }

  // The boss is a valid weapon target only during its active fight.
  get target() {
    return this.boss && this.phase === 'fight' && this.boss.active ? this.boss : null;
  }

  update(dt, ctx) {
    this.time += dt;
    // W hint near the stone door in Far Overlook. It lingers briefly so it
    // does not flicker when the player steps in and out of the door zone.
    if (this.nearEntry(ctx?.player)) {
      this.entryHintTimer = this.cfg.doorHintLingerSeconds ?? 0.3;
    } else {
      this.entryHintTimer = Math.max(0, this.entryHintTimer - dt);
    }
    if (!this.inRoom || !this.boss) return;
    const b = this.boss;
    const timings = b.def.timings;
    b.hitFlashTimer = Math.max(0, b.hitFlashTimer - dt);
    b.tellFlashTimer = Math.max(0, b.tellFlashTimer - dt);
    this.defeatFlashTimer = Math.max(0, this.defeatFlashTimer - dt);
    this.phaseShiftTimer = Math.max(0, this.phaseShiftTimer - dt);
    if (this.door) {
      this.door.closeFlash = Math.max(0, this.door.closeFlash - dt);
      this.door.openFlash = Math.max(0, this.door.openFlash - dt);
    }

    if (this.phase === 'name') {
      this.phaseTimer = Math.max(0, this.phaseTimer - dt);
      if (this.phaseTimer <= 0) {
        this.phase = 'ready';
        this.phaseTimer = timings.introReadySeconds;
        b.mode = 'intro';
      }
      return;
    }

    if (this.phase === 'ready') {
      this.phaseTimer = Math.max(0, this.phaseTimer - dt);
      if (this.phaseTimer <= 0) {
        this.phase = 'fight';
        this.phaseTimer = 0;
        b.targetable = true;
        b.mode = 'idle';
        this.patternPhase = 'gap';
        this.attackTimer = (timings.firstAttackDelaySeconds ?? 0.5) / this.tempo();
        this.currentPattern = null;
        this.patternDef = null;
      }
      return;
    }

    if (this.phase === 'defeat') {
      this.phaseTimer = Math.max(0, this.phaseTimer - dt);
      if (this.phaseTimer <= 0) {
        this.phase = 'cleared';
        this.door.open = true;
        this.door.openFlash = this.cfg.doorOpenFlashSeconds;
        b.targetable = false;
        b.mode = 'defeated';
      }
      return;
    }

    if (this.phase === 'cleared') {
      const exit = this.door?.open ? this.doorExitTrigger : null;
      if (exit && ctx.player && overlap(ctx.player.bodyBox(), exit)) {
        this.leaveRoom(ctx);
      }
      return;
    }

    if (this.phase !== 'fight') return;

    // Step 8D: the first bar emptied and the boss moved to its next phase.
    if (!b.defeated && b.phase !== this.lastBossPhase) {
      this.onBossPhaseChange();
    }

    if (b.defeated || b.segments <= 0) {
      this.startDefeat();
      return;
    }

    if (this.patternPhase !== 'charge' && ctx.player) {
      b.facing = ctx.player.centerX >= b.centerX ? 1 : -1;
    }

    if (this.patternPhase === 'breath') {
      this.updateBreath(dt, ctx);
    } else {
      this.updateAttack(dt, ctx);
    }
    if (this.phase !== 'fight') return;
    this.updateIceWalls(dt);
    this.updateBossMovement(dt);
    this.updateProjectiles(dt, ctx);
    this.updateHazards(dt, ctx);
    this.applyContact(ctx);

    // A shot can drop the last segment during the weapon update before this
    // system runs, so the defeat sequence starts as soon as it is seen.
    if (b.defeated || b.segments <= 0) this.startDefeat();
  }

  updateAttack(dt, ctx) {
    const b = this.boss;
    if (this.patternPhase === 'charge') return;
    this.attackTimer -= dt;
    if (this.attackTimer > 0) return;
    this.attackTimer = 0;

    if (this.patternPhase === 'gap') {
      this.beginPattern(ctx);
      return;
    }
    if (this.patternPhase === 'tell') {
      this.executePattern(ctx);
      return;
    }
    if (this.patternPhase === 'recover') {
      this.patternPhase = 'gap';
      this.attackTimer = (b.def.timings.patternGapSeconds ?? 0.45) / this.tempo();
      this.currentPattern = null;
      this.patternDef = null;
      b.pattern = null;
      b.mode = 'idle';
    }
  }

  // Step 8D: clear the arena, reset the attack order, and pause briefly when a
  // multi-phase boss loses its first health bar.
  onBossPhaseChange() {
    const b = this.boss;
    this.lastBossPhase = b.phase;
    this.phaseChanges += 1;
    this.projectiles = [];
    this.hazards = [];
    this.iceWalls = [];
    this.breath = null;
    this.currentPattern = null;
    this.patternDef = null;
    this.patternPhase = 'gap';
    this.nextPatternIndex = 0;
    const wait = Math.max(0.2, b.def.timings.phaseShiftSeconds ?? 1.0);
    this.attackTimer = wait;
    this.phaseShiftTimer = wait;
    b.mode = 'phase';
    b.pattern = null;
    b.chargeActive = false;
    b.retreating = false;
    b.vx = 0;
    const arena = this.room.arena;
    b.x = Math.max(arena.left, Math.min(arena.right - b.w, b.spawnX));
  }

  beginPattern(ctx) {
    const b = this.boss;
    const order = b.attackOrder ?? [];
    if (order.length === 0) {
      this.patternPhase = 'gap';
      this.attackTimer = (b.def.timings.patternGapSeconds ?? 0.45) / this.tempo();
      return;
    }
    const name = order[this.nextPatternIndex % order.length];
    this.nextPatternIndex = (this.nextPatternIndex + 1) % order.length;
    const pattern = b.def.patterns?.[name];
    if (!pattern) {
      this.patternPhase = 'gap';
      this.attackTimer = (b.def.timings.patternGapSeconds ?? 0.45) / this.tempo();
      return;
    }
    const paced = this.tempoPattern(pattern);
    this.currentPattern = name;
    this.patternDef = pattern;
    this.patternPhase = 'tell';
    this.attackTimer = paced.tellSeconds ?? 0;
    b.tellFlashTimer = paced.tellSeconds ?? 0;
    b.pattern = name;
    b.mode = 'tell';
    b.vx = 0;
    b.chargeActive = false;
    b.retreating = false;
    if (ctx.player) b.facing = ctx.player.centerX >= b.centerX ? 1 : -1;
    this.patternsStarted[name] = (this.patternsStarted[name] ?? 0) + 1;
    this.attackHistory.push(name);
    if (this.attackHistory.length > 24) this.attackHistory.shift();
  }

  executePattern(ctx) {
    const b = this.boss;
    const p = this.tempoPattern(this.patternDef);
    const player = ctx.player;
    if (!p) return;
    this.patternsExecuted[this.currentPattern] = (this.patternsExecuted[this.currentPattern] ?? 0) + 1;

    if (p.type === 'charge') {
      if (player) b.facing = player.centerX >= b.centerX ? 1 : -1;
      b.vx = b.facing * p.speed;
      b.vy = 0;
      b.chargeActive = true;
      b.retreating = false;
      b.mode = 'charge';
      this.patternPhase = 'charge';
      this.attackTimer = p.maxSeconds ?? 1.2;
      return;
    }

    if (p.type === 'spread') {
      this.spawnSpread(p, player);
      b.chargeActive = false;
      b.mode = 'recover';
      this.patternPhase = 'recover';
      this.attackTimer = p.recoverSeconds ?? 0.5;
      return;
    }

    if (p.type === 'ground-hazard') {
      this.spawnGroundHazards(p, player);
      b.chargeActive = false;
      b.mode = 'recover';
      this.patternPhase = 'recover';
      this.attackTimer = p.recoverSeconds ?? 0.5;
      return;
    }

    if (p.type === 'icicles') {
      this.spawnIcicles(p, player);
      b.chargeActive = false;
      b.mode = 'recover';
      this.patternPhase = 'recover';
      this.attackTimer = p.recoverSeconds ?? 0.5;
      return;
    }

    if (p.type === 'sludge-wave') {
      this.spawnSludgeWaves(p);
      b.chargeActive = false;
      b.mode = 'recover';
      this.patternPhase = 'recover';
      this.attackTimer = p.recoverSeconds ?? 0.5;
      return;
    }

    if (p.type === 'saw') {
      this.spawnSaws(p, player);
      b.chargeActive = false;
      b.mode = 'recover';
      this.patternPhase = 'recover';
      this.attackTimer = p.recoverSeconds ?? 0.5;
      return;
    }

    // Step 8D: final boss sand gusts sweep along the floor and push the player.
    if (p.type === 'sand-gust') {
      this.spawnSandGusts(p);
      b.chargeActive = false;
      b.mode = 'recover';
      this.patternPhase = 'recover';
      this.attackTimer = p.recoverSeconds ?? 0.5;
      return;
    }

    if (p.type === 'freeze-breath') {
      b.chargeActive = false;
      b.mode = 'cast';
      this.patternPhase = 'breath';
      this.attackTimer = p.breathSeconds ?? 0.8;
      this.breath = { timer: this.attackTimer, total: this.attackTimer, facing: b.facing };
      this.spawnIceWalls(p, player);
      return;
    }

    b.mode = 'recover';
    this.patternPhase = 'recover';
    this.attackTimer = p.recoverSeconds ?? 0.5;
  }

  finishCharge() {
    const b = this.boss;
    const returnSpeed = this.patternDef?.returnSpeed ?? 0;
    const homeX = b.spawnX;
    b.vx = Math.abs(homeX - b.x) > 0.5 ? Math.sign(homeX - b.x) * returnSpeed : 0;
    b.chargeActive = false;
    b.retreating = Math.abs(b.vx) > 0;
    b.mode = 'recover';
    this.patternPhase = 'recover';
    this.attackTimer = this.tempoPattern(this.patternDef)?.recoverSeconds ?? 0.5;
  }

  spawnSpread(p, player) {
    const b = this.boss;
    const cx = b.centerX;
    const cy = b.centerY - 2;
    const tx = player ? player.centerX : cx - 80;
    const ty = player ? player.y + player.h / 2 : cy;
    const base = Math.atan2(ty - cy, tx - cx);
    const count = Math.max(1, Math.floor(p.projectileCount ?? 3));
    const spread = ((p.spreadDegrees ?? 60) * Math.PI) / 180;
    const w = p.width ?? 8;
    const h = p.height ?? 8;
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? (i / (count - 1) - 0.5) : 0;
      const angle = base + t * spread;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      this.projectiles.push({
        id: this.nextProjectileId++,
        pattern: this.currentPattern,
        x: cx - w / 2 + dx * (b.w / 2 - 6),
        y: cy - h / 2 + dy * (b.h / 2 - 6),
        w,
        h,
        vx: dx * p.speed,
        vy: dy * p.speed,
        dx: +dx.toFixed(3),
        dy: +dy.toFixed(3),
        damage: p.damage ?? 10,
        age: 0,
        life: p.lifetimeSeconds ?? 3,
        style: p.style ?? null
      });
    }
  }

  spawnGroundHazards(p, player) {
    const arena = this.room.arena;
    const count = Math.max(1, Math.floor(p.count ?? 3));
    const w = p.width ?? 22;
    const h = p.height ?? 46;
    const spacing = p.spacing ?? 54;
    const minCx = arena.left + w / 2;
    const maxCx = arena.right - w / 2;
    const playerCx = player ? player.centerX : (arena.left + arena.right) / 2;
    const baseCx = Math.max(minCx, Math.min(maxCx, playerCx));
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spacing;
      const cx = Math.max(minCx, Math.min(maxCx, baseCx + offset));
      this.hazards.push({
        id: this.nextHazardId++,
        pattern: this.currentPattern,
        kind: p.kind ?? 'zone',
        x: cx - w / 2,
        y: arena.floorY - h,
        w,
        h,
        state: 'warn',
        warnTimer: p.warnSeconds ?? 0.4,
        warnSeconds: p.warnSeconds ?? 0.4,
        activeTimer: p.activeSeconds ?? 0.8,
        activeSeconds: p.activeSeconds ?? 0.8,
        damage: p.damage ?? 12
      });
    }
  }

  // Miasma Mecha: toxic sludge waves roll in along the floor from both
  // arena edges. The player jumps over them.
  spawnSludgeWaves(p) {
    const arena = this.room.arena;
    const count = Math.max(1, Math.floor(p.count ?? 2));
    const w = p.width ?? 28;
    const h = p.height ?? 22;
    const speed = p.speed ?? 135;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      this.hazards.push({
        id: this.nextHazardId++,
        kind: 'wave',
        pattern: this.currentPattern,
        x: fromLeft ? arena.left : arena.right - w,
        y: arena.floorY - h,
        w,
        h,
        vx: fromLeft ? speed : -speed,
        damage: p.damage ?? 11,
        age: 0,
        life: p.lifeSeconds ?? 5,
        state: 'active'
      });
    }
  }

  // Miasma Mecha: spinning saw blades fan out from the boss and bounce off the
  // arena walls, floor, and ceiling.
  spawnSaws(p, player) {
    const b = this.boss;
    const arena = this.room.arena;
    const cx = b.centerX;
    const cy = b.centerY - 2;
    const count = Math.max(1, Math.floor(p.count ?? 2));
    const size = p.size ?? 20;
    const speed = p.speed ?? 120;
    const spread = ((p.spreadDegrees ?? 24) * Math.PI) / 180;
    const tx = player ? player.centerX : cx;
    const ty = player ? player.centerY : cy + 10;
    const base = Math.atan2(ty - cy, tx - cx);
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? (i / (count - 1) - 0.5) : 0;
      const angle = base + t * spread;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      this.projectiles.push({
        id: this.nextProjectileId++,
        pattern: this.currentPattern,
        style: 'saw',
        x: Math.max(arena.left + 4, Math.min(arena.right - size - 4, cx - size / 2 + dx * (b.w / 2))),
        y: Math.max(20, Math.min(arena.floorY - size - 2, cy - size / 2 + dy * (b.h / 2))),
        w: size,
        h: size,
        vx: dx * speed,
        vy: dy * speed,
        dx: +dx.toFixed(3),
        dy: +dy.toFixed(3),
        damage: p.damage ?? 11,
        age: 0,
        life: p.lifetimeSeconds ?? 3.4,
        bounces: p.bounces ?? 1,
        spin: 0
      });
    }
  }

  // Final boss: sand gusts roll in along the floor from both arena edges and
  // push the player while they touch. Jump over them.
  spawnSandGusts(p) {
    const arena = this.room.arena;
    const count = Math.max(1, Math.floor(p.count ?? 2));
    const w = p.width ?? 34;
    const h = p.height ?? 56;
    const speed = p.speed ?? 150;
    const life = p.lifeSeconds ?? (arena.right - arena.left) / Math.max(1, speed) + 0.5;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      this.hazards.push({
        id: this.nextHazardId++,
        kind: 'gust',
        pattern: this.currentPattern,
        x: fromLeft ? arena.left : arena.right - w,
        y: arena.floorY - h,
        w,
        h,
        vx: fromLeft ? speed : -speed,
        push: p.push ?? 90,
        damage: p.damage ?? 9,
        age: 0,
        life,
        state: 'active'
      });
    }
  }

  // Falling icicles drop from the ceiling in a row around the player.
  spawnIcicles(p, player) {
    const arena = this.room.arena;
    const count = Math.max(1, Math.floor(p.count ?? 4));
    const w = p.width ?? 10;
    const h = p.height ?? 22;
    const spacing = p.spacing ?? 46;
    const minCx = arena.left + w / 2 + 8;
    const maxCx = arena.right - w / 2 - 8;
    const playerCx = player ? player.centerX : (arena.left + arena.right) / 2;
    const baseCx = Math.max(minCx, Math.min(maxCx, playerCx));
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spacing;
      const cx = Math.max(minCx, Math.min(maxCx, baseCx + offset));
      this.hazards.push({
        id: this.nextHazardId++,
        kind: 'icicle',
        pattern: this.currentPattern,
        x: cx - w / 2,
        y: p.topY ?? 28,
        y0: p.topY ?? 28,
        w,
        h,
        floorY: arena.floorY,
        state: 'warn',
        warnTimer: p.warnSeconds ?? 0.4,
        warnSeconds: p.warnSeconds ?? 0.4,
        fallSpeed: p.fallSpeed ?? 240,
        shatterTimer: 0,
        damage: p.damage ?? 10
      });
    }
  }

  // Freeze breath leaves short-lived ice walls on the arena floor.
  spawnIceWalls(p, player) {
    const arena = this.room.arena;
    const count = Math.floor(p.wallCount ?? 2);
    if (count <= 0) return;
    const w = p.wallWidth ?? 16;
    const h = p.wallHeight ?? 48;
    const inset = p.wallInset ?? 86;
    const seconds = p.wallSeconds ?? 6;
    for (let i = 0; i < count; i++) {
      // Spread the walls between the two inset edges (left, right for 2), so
      // they never spawn on top of the mammoth's home spot in the middle.
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = Math.round(arena.left + inset + (arena.right - arena.left - inset * 2 - w) * t);
      const box = { x, y: arena.floorY - h, w, h };
      if (player && overlap(player.bodyBox(), box)) continue;
      if (this.boss && overlap(this.boss.box(), box)) continue;
      if (this.iceWalls.some((wl) => Math.abs(wl.x - x) < w + 8)) continue;
      this.iceWalls.push({ id: this.nextWallId++, x, y: box.y, w, h, timer: seconds, seconds, flash: 0.35, pattern: this.currentPattern });
    }
  }

  updateIceWalls(dt) {
    for (let i = this.iceWalls.length - 1; i >= 0; i--) {
      const wl = this.iceWalls[i];
      wl.timer -= dt;
      wl.flash = Math.max(0, wl.flash - dt);
      if (wl.timer <= 0) this.iceWalls.splice(i, 1);
    }
  }

  // Rectangle in front of the mammoth where the freeze breath blows.
  breathBox() {
    if (this.patternPhase !== 'breath' || !this.patternDef || !this.boss) return null;
    const p = this.patternDef;
    const b = this.boss;
    const arena = this.room.arena;
    const dir = this.breath?.facing ?? b.facing ?? -1;
    const range = p.rangeX ?? 200;
    const h = p.height ?? 54;
    if (dir >= 0) {
      const x1 = b.x + b.w;
      const x2 = Math.min(arena.right, x1 + range);
      return { x: x1, y: arena.floorY - h, w: Math.max(0, x2 - x1), h };
    }
    const x1 = Math.max(arena.left, b.x - range);
    return { x: x1, y: arena.floorY - h, w: Math.max(0, b.x - x1), h };
  }

  updateBreath(dt, ctx) {
    const p = this.tempoPattern(this.patternDef);
    const player = ctx.player;
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.breath) this.breath.timer = this.attackTimer;
    if (player && player.health > 0 && p) {
      const box = this.breathBox();
      if (box && box.w > 0 && overlap(player.bodyBox(), box)) {
        player.takeHit(p.damage ?? 8, this.boss.centerX);
        player.slowTimer = Math.max(player.slowTimer ?? 0, p.slowSeconds ?? 2);
        player.slowFactor = Math.min(player.slowFactor ?? 1, p.slowFactor ?? 0.55);
      }
    }
    if (this.attackTimer <= 0) {
      this.breath = null;
      this.boss.mode = 'recover';
      this.patternPhase = 'recover';
      this.attackTimer = p?.recoverSeconds ?? 0.6;
    }
  }

  updateBossMovement(dt) {
    const b = this.boss;
    const arena = this.room.arena;
    const minX = arena.left;
    const maxX = arena.right - b.w;
    if (this.patternPhase === 'charge') {
      this.attackTimer -= dt;
      b.x += b.vx * dt;
      let hitEdge = false;
      if (b.x <= minX) {
        b.x = minX;
        hitEdge = true;
      } else if (b.x >= maxX) {
        b.x = maxX;
        hitEdge = true;
      }
      if (hitEdge || this.attackTimer <= 0) {
        this.attackTimer = 0;
        this.finishCharge();
      }
    } else if (b.retreating) {
      // Slide back to the home spot after a charge so the boss does not park
      // on top of a player who was pushed against the far wall.
      const homeX = Math.max(minX, Math.min(maxX, b.spawnX));
      b.x += b.vx * dt;
      if ((b.vx > 0 && b.x >= homeX) || (b.vx < 0 && b.x <= homeX)) {
        b.x = homeX;
        b.vx = 0;
        b.retreating = false;
      }
      b.x = Math.max(minX, Math.min(maxX, b.x));
    } else {
      b.x = Math.max(minX, Math.min(maxX, b.x));
    }
    b.y = arena.floorY - b.h;
    b.vy = 0;
  }

  updateProjectiles(dt, ctx) {
    const { player, shield } = ctx;
    const camX = this.room.camera.x;
    const screenW = this.screenW;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const shot = this.projectiles[i];
      shot.age += dt;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      let remove = shot.age >= shot.life ||
        shot.x + shot.w < camX - 24 ||
        shot.x > camX + screenW + 24 ||
        shot.y + shot.h < -24 ||
        shot.y > (this.level.bottomY ?? this.level.pixelHeight) + 24;
      if (shot.style === 'saw') {
        // Spinning saws bounce off the arena walls, ceiling, and floor.
        const arena = this.room.arena;
        const top = 16;
        let hitBound = false;
        if (shot.x < arena.left) { shot.x = arena.left; shot.vx = Math.abs(shot.vx); hitBound = true; }
        else if (shot.x + shot.w > arena.right) { shot.x = arena.right - shot.w; shot.vx = -Math.abs(shot.vx); hitBound = true; }
        if (shot.y < top) { shot.y = top; shot.vy = Math.abs(shot.vy); hitBound = true; }
        else if (shot.y + shot.h > arena.floorY) { shot.y = arena.floorY - shot.h; shot.vy = -Math.abs(shot.vy); hitBound = true; }
        if (hitBound) {
          shot.spin = (shot.spin ?? 0) + 1;
          shot.bounces = (shot.bounces ?? 0) - 1;
          if (shot.bounces < 0) remove = true;
        }
      } else if (!remove) {
        if (this.hitsSolid(shot)) remove = true;
        else if (this.door && !this.door.open) remove = overlap(shot, this.door);
      }
      if (!remove && shield?.active && player && overlap(shot, shield.box(player))) {
        shield.absorbHit();
        remove = true;
      } else if (!remove && player && overlap(shot, player.bodyBox())) {
        if (player.takeHit(shot.damage, shot.x + shot.w / 2)) remove = true;
      }
      if (remove) this.projectiles.splice(i, 1);
    }
  }

  updateHazards(dt, ctx) {
    const { player } = ctx;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const haz = this.hazards[i];
      // Final boss sand gusts: roll along the floor, push and hurt.
      if (haz.kind === 'gust') {
        haz.age += dt;
        haz.x += haz.vx * dt;
        if (player && player.health > 0 && overlap(player.bodyBox(), haz)) {
          // Use the tile-safe shove so the gust cannot push the player through
          // the closed boss door or the arena walls.
          const push = Math.sign(haz.vx) * (haz.push ?? 80) * dt;
          if (typeof player.nudgeX === 'function') player.nudgeX(push);
          else player.x += push;
          player.takeHit(haz.damage, haz.x + haz.w / 2);
        }
        const arena = this.room.arena;
        if (haz.age >= haz.life || haz.x + haz.w <= arena.left || haz.x >= arena.right) {
          this.hazards.splice(i, 1);
        }
        continue;
      }
      // Rolling sludge waves (Miasma Mecha): slide along the floor and hit.
      if (haz.kind === 'wave') {
        haz.age += dt;
        haz.x += haz.vx * dt;
        if (player && player.health > 0 && overlap(player.bodyBox(), haz)) {
          player.takeHit(haz.damage, haz.x + haz.w / 2);
        }
        const arena = this.room.arena;
        if (haz.age >= haz.life || haz.x + haz.w <= arena.left || haz.x >= arena.right) {
          this.hazards.splice(i, 1);
        }
        continue;
      }
      // Falling icicles (Glacier Mammoth): warn at the ceiling, drop, shatter.
      if (haz.kind === 'icicle') {
        if (haz.state === 'warn') {
          haz.warnTimer = Math.max(0, haz.warnTimer - dt);
          if (haz.warnTimer <= 0) haz.state = 'fall';
        } else if (haz.state === 'fall') {
          haz.y += haz.fallSpeed * dt;
          if (haz.y + haz.h >= haz.floorY) {
            haz.y = haz.floorY - haz.h;
            haz.state = 'shatter';
            haz.shatterTimer = 0.18;
          }
          if (player && player.health > 0 && overlap(player.bodyBox(), haz)) {
            player.takeHit(haz.damage, haz.x + haz.w / 2);
          }
        } else if (haz.state === 'shatter') {
          haz.shatterTimer -= dt;
          if (haz.shatterTimer <= 0) this.hazards.splice(i, 1);
        }
        continue;
      }
      if (haz.state === 'warn') {
        haz.warnTimer = Math.max(0, haz.warnTimer - dt);
        if (haz.warnTimer <= 0) {
          haz.state = 'active';
          haz.activeTimer = haz.activeSeconds;
        }
      }
      if (haz.state === 'active') {
        if (player && player.health > 0 && overlap(player.bodyBox(), haz)) {
          player.takeHit(haz.damage, haz.x + haz.w / 2);
        }
        haz.activeTimer -= dt;
        if (haz.activeTimer <= 0) this.hazards.splice(i, 1);
      }
    }
  }

  applyContact(ctx) {
    const { player } = ctx;
    const b = this.boss;
    if (!player || player.health <= 0) return;
    if (!overlap(player.bodyBox(), b.box())) return;
    const damage = b.chargeActive && this.patternDef?.contactDamage != null
      ? this.patternDef.contactDamage
      : b.contactDamage;
    player.takeHit(damage, b.centerX);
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

  startDefeat() {
    const b = this.boss;
    const arena = this.room.arena;
    b.targetable = false;
    b.defeated = true;
    b.segments = 0;
    b.segmentHits = 0;
    b.vx = 0;
    b.vy = 0;
    b.chargeActive = false;
    b.retreating = false;
    b.mode = 'defeat';
    b.x = Math.max(arena.left, Math.min(arena.right - b.w, b.x));
    b.y = arena.floorY - b.h;
    this.phase = 'defeat';
    this.phaseTimer = b.def.timings.defeatSeconds;
    this.projectiles = [];
    this.hazards = [];
    this.iceWalls = [];
    this.breath = null;
    this.currentPattern = null;
    this.patternDef = null;
    this.patternPhase = 'idle';
    this.attackTimer = 0;
    this.phaseShiftTimer = 0;
    this.defeatFlashTimer = this.cfg.defeatFlashSeconds;
    this.defeats += 1;
    this.runUnlockHook(b);
  }

  // Sister unlock hook. Step 6 can read unlockedSisters; for Step 5 the test
  // flag is also recorded and shown in the defeat banner.
  runUnlockHook(boss) {
    const unlock = boss.unlock;
    if (!unlock) return;
    if (unlock.sister) this.unlockedSisters.add(unlock.sister);
    if (unlock.testFlag) this.unlockFlags.add(unlock.testFlag);
    this.lastUnlock = { ...unlock };
  }

  // Called when Kanu loses a life inside the room: drop the attempt and let
  // the normal respawn flow put Kanu back at the checkpoint.
  abortFight() {
    if (!this.inRoom) return;
    this.inRoom = false;
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.projectiles = [];
    this.hazards = [];
    this.iceWalls = [];
    this.breath = null;
    this.currentPattern = null;
    this.patternDef = null;
    this.patternPhase = 'idle';
    this.attackTimer = 0;
    if (this.door) {
      this.door.open = false;
      this.door.closeFlash = 0;
      this.door.openFlash = 0;
    }
    if (this.boss && !this.boss.defeated) this.boss.resetFight();
  }

  leaveRoom(ctx) {
    const player = ctx.player;
    this.inRoom = false;
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.projectiles = [];
    this.hazards = [];
    this.iceWalls = [];
    this.breath = null;
    this.currentPattern = null;
    this.patternDef = null;
    this.patternPhase = 'idle';
    this.attackTimer = 0;
    if (this.door) {
      this.door.open = true;
      this.door.openFlash = 0;
    }
    const back = this.room.return ?? { x: 1760, y: 188 };
    if (player) player.teleport(back.x, back.y, 1);
    if (ctx.camera && player) {
      ctx.camera.unlock();
      ctx.camera.reset(player.centerX, player.centerY);
    }
  }

  modeLabel() {
    if (this.phase === 'name' || this.phase === 'ready') return 'boss intro';
    if (this.phase === 'fight') return 'boss fight';
    if (this.phase === 'defeat') return 'boss defeated';
    if (this.phase === 'cleared') return 'boss cleared';
    return 'idle';
  }

  debugState() {
    const b = this.boss;
    return {
      hasRoom: Boolean(this.room),
      inRoom: this.inRoom,
      phase: this.phase,
      phaseTimer: +this.phaseTimer.toFixed(3),
      time: +this.time.toFixed(3),
      blocksGameplay: this.blocksGameplay(),
      barVisible: this.barVisible(),
      entries: this.entries,
      defeats: this.defeats,
      door: this.door ? {
        x: this.door.x,
        y: this.door.y,
        w: this.door.w,
        h: this.door.h,
        open: this.door.open,
        closeFlash: +this.door.closeFlash.toFixed(3),
        openFlash: +this.door.openFlash.toFixed(3)
      } : null,
      entryDoor: this.entryDoor,
      entryTrigger: this.entryTrigger,
      entryAvailable: this.entryAvailable,
      entryHintTimer: +this.entryHintTimer.toFixed(3),
      arena: this.room?.arena ?? null,
      cameraLock: this.room?.camera ?? null,
      weaknessTable: this.weaknessTable?.bosses ?? this.weaknessTable ?? null,
      gemEaseActive: this.gemEaseActive,
      phaseChanges: this.phaseChanges,
      phaseShiftTimer: +this.phaseShiftTimer.toFixed(3),
      tempo: +this.tempo().toFixed(2),
      boss: b ? b.debugState() : null,
      attack: {
        order: b?.attackOrder ?? [],
        currentPattern: this.currentPattern,
        patternType: this.patternDef?.type ?? null,
        patternPhase: this.patternPhase,
        attackTimer: +this.attackTimer.toFixed(3),
        nextPatternIndex: this.nextPatternIndex,
        patternsStarted: { ...this.patternsStarted },
        patternsExecuted: { ...this.patternsExecuted },
        history: [...this.attackHistory]
      },
      projectiles: this.projectiles.map((s) => ({
        id: s.id,
        pattern: s.pattern,
        x: +s.x.toFixed(2),
        y: +s.y.toFixed(2),
        w: s.w,
        h: s.h,
        vx: +s.vx.toFixed(2),
        vy: +s.vy.toFixed(2),
        dx: s.dx,
        dy: s.dy,
        damage: s.damage,
        age: +s.age.toFixed(3),
        style: s.style ?? null,
        bounces: s.bounces ?? null,
        spin: s.spin ?? 0
      })),
      hazards: this.hazards.map((h) => ({
        id: h.id,
        kind: h.kind ?? 'zone',
        pattern: h.pattern,
        x: +h.x.toFixed(2),
        y: +h.y.toFixed(2),
        w: h.w,
        h: h.h,
        state: h.state,
        warnTimer: +(h.warnTimer ?? 0).toFixed(3),
        warnSeconds: h.warnSeconds ?? 0,
        activeTimer: +(h.activeTimer ?? 0).toFixed(3),
        activeSeconds: h.activeSeconds ?? 0,
        vx: h.vx != null ? +h.vx.toFixed(2) : null,
        push: h.push ?? null,
        age: h.age != null ? +h.age.toFixed(3) : null,
        life: h.life ?? null,
        damage: h.damage
      })),
      iceWalls: this.iceWalls.map((w) => ({
        id: w.id, x: w.x, y: w.y, w: w.w, h: w.h,
        timer: +w.timer.toFixed(2), seconds: w.seconds, flash: +w.flash.toFixed(2)
      })),
      breath: this.breath ? {
        timer: +this.breath.timer.toFixed(3),
        total: +this.breath.total.toFixed(3),
        facing: this.breath.facing,
        box: this.breathBox()
      } : null,
      unlock: {
        sister: b?.unlock?.sister ?? null,
        testFlag: b?.unlock?.testFlag ?? null,
        unlockedSisters: [...this.unlockedSisters],
        unlockFlags: [...this.unlockFlags],
        lastUnlock: this.lastUnlock
      }
    };
  }
}
