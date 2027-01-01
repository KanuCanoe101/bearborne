// Step 9B sound director. Watches the game systems after every tick and plays
// the sound effect for each state change: player movement extras, stage and
// boss READY cues, pause close, weapon charge cues and wall impacts, shield
// events, barriers, Kanu's gadgets, pickups, checkpoints, gates, enemy attack
// tells and shots, boss door, entrance, tells, attacks, phase change, defeat,
// and the low health warning. Simple direct cues (menus, jump/land, shots,
// hits, hurt) stay in FlowSystem, Game, and the weapon.

export class SfxDirector {
  constructor(game) {
    this.game = game;
    this.prev = null;
    this.reset();
  }

  bossSnapshot() {
    const bs = this.game.bossSystem;
    const b = bs?.boss ?? null;
    const inRoom = Boolean(bs?.inRoom);
    const active = inRoom && bs.phase !== 'idle';
    return {
      inRoom,
      bossId: b?.def?.id ?? null,
      phase: bs?.phase ?? 'idle',
      doorOpen: Boolean(bs?.door?.open),
      bossPhase: b?.phase ?? 0,
      phaseChanges: bs?.phaseChanges ?? 0,
      defeats: bs?.defeats ?? 0,
      tellActive: Boolean(active && b && b.tellFlashTimer > 0),
      patternType: bs?.patternDef?.type ?? null,
      chargeActive: Boolean(active && b && b.chargeActive),
      projectileIds: new Set((bs?.projectiles ?? []).map((p) => p.id)),
      hazardIds: new Set((bs?.hazards ?? []).map((h) => h.id))
    };
  }

  // Take a fresh baseline. Called at construction, on stage start/reset, and
  // when a new level is loaded. readyActive starts false so the first tick of
  // a fresh stage plays the READY cue.
  reset() {
    const g = this.game;
    this.prev = {
      readyActive: false,
      paused: Boolean(g.characters.paused),
      lowHealth: false,
      rolling: Boolean(g.player.rolling),
      wallSliding: Boolean(g.player.wallSliding),
      chargedPlatform: false,
      pickups: new Map(g.testRange.pickups.map((p) => [p.id, p.active])),
      gadgets: new Map(g.gadgets.items.map((it) => [it.id, { on: it.on, open: it.open, lit: it.lit }])),
      enemyTells: new Map(),
      enemyShots: new Set(),
      testShots: new Set(),
      boss: this.bossSnapshot(),
      barrierEvents: g.barriers.events.length,
      checkpointId: g.stage.activeCheckpointId,
      gatesOpen: g.stage.gates.filter((x) => x.open).length
    };
  }

  update() {
    const g = this.game;
    const sfx = g.sfx;
    const prev = this.prev;
    if (!prev) {
      this.reset();
      return;
    }
    const p = g.player;
    const stage = g.stage;
    const bs = g.bossSystem;
    const activeDef = g.characters.activeDef;
    const onStage = g.flow.screen === 'stage';
    const playing = onStage && stage.status === 'playing';

    // ----- player movement extras -----
    if (playing && !g.flow.transition.active) {
      if (!prev.rolling && p.rolling) sfx.play('roll');
      if (prev.wallSliding && !p.wallSliding && p.vy < 0) sfx.play('wallJump');
      if (p.wallSliding) sfx.play('wallSlide');
      if (p.onLadder && Math.abs(p.vy) > 1) sfx.play('ladder');
      if (p.onGround && !p.rolling && (p.anim === 'walk' || p.anim === 'run') && Math.abs(p.vx) > 20) sfx.play('footstep');
    }
    prev.rolling = p.rolling;
    prev.wallSliding = p.wallSliding;

    // ----- stage READY cue: once the stage fades in -----
    const readyActive = stage.status === 'playing' && stage.readyTimer > 0;
    if (playing && readyActive && !prev.readyActive && !g.flow.transition.active) sfx.play('stageReady');
    if (!g.flow.transition.active) prev.readyActive = readyActive;

    // ----- pause open/close -----
    if (prev.paused && !g.characters.paused) sfx.play('pauseClose');
    prev.paused = g.characters.paused;

    // ----- weapon charge cues and wall impacts -----
    if (g.weapon.chargeEvents.length) {
      for (const ev of g.weapon.chargeEvents) {
        if (ev.type === 'chargeStart') sfx.chargeStart(activeDef);
        else if (ev.type === 'charge1') sfx.play('chargeCue1');
        else if (ev.type === 'charge2') sfx.play('chargeCue2');
        else if (ev.type === 'chargeStop') sfx.chargeStop();
      }
      g.weapon.chargeEvents.length = 0;
    }
    if (g.weapon.impactEvents.length) {
      for (const ev of g.weapon.impactEvents) {
        if (ev.impact === 'hit') {
          // Boss hits come from the weapon's own impact event so the cue is
          // exact: a matching weakness weapon gets the brighter weak-hit cue.
          if (ev.boss) sfx.play(ev.weak ? 'weakHit' : 'bossHit');
          else sfx.play('shotHit');
        } else {
          const wall = sfx.wallSoundFor(ev.powerKey);
          if (wall) sfx.play(wall);
        }
      }
      g.weapon.impactEvents.length = 0;
    }
    if (!playing || g.characters.paused) sfx.chargeStop();

    // ----- power barriers (each one has its own sound) -----
    if (g.barriers.events.length < prev.barrierEvents) prev.barrierEvents = 0;
    if (g.barriers.events.length > prev.barrierEvents) {
      for (const ev of g.barriers.events.slice(prev.barrierEvents)) {
        const id = sfx.soundForBarrier(ev.type, ev.power);
        if (id) sfx.play(id);
      }
    }
    prev.barrierEvents = g.barriers.events.length;

    // ----- Kanu's gadgets -----
    for (const it of g.gadgets.items) {
      const before = prev.gadgets.get(it.id) ?? { on: false, open: false, lit: false };
      if (it.on && !before.on) {
        const id = sfx.soundForGadget(it.type);
        if (id) sfx.play(id);
      }
      if (it.open && !before.open && it.type === 'metal-gate') {
        const id = sfx.soundForGadget('metal-gate');
        if (id) sfx.play(id);
      }
      if (it.lit && !before.lit) {
        const id = sfx.soundForGadget('dark-area');
        if (id) sfx.play(id);
      }
      prev.gadgets.set(it.id, { on: it.on, open: it.open, lit: it.lit });
    }
    // Kanu's charged metal platforms turn on under his feet.
    const onCharged = Boolean(p.support && p.support.kanuOnly);
    if (onCharged && !prev.chargedPlatform) {
      const id = sfx.soundForGadget('charged-metal-platform');
      if (id) sfx.play(id);
    }
    prev.chargedPlatform = onCharged;

    // ----- pickups -----
    for (const pk of g.testRange.pickups) {
      const was = prev.pickups.get(pk.id);
      if (was && !pk.active) {
        if (pk.kind === 'large') {
          sfx.play('pickupHealth');
          sfx.play('pickupWeapon');
        } else {
          const id = pk.kind === 'health' ? 'pickupHealth' : pk.kind === 'life' ? 'pickupLife' : pk.kind === 'weapon' ? 'pickupWeapon' : null;
          if (id) sfx.play(id);
        }
      }
      prev.pickups.set(pk.id, pk.active);
    }

    // ----- checkpoints and enemy gates -----
    if (stage.activeCheckpointId && stage.activeCheckpointId !== prev.checkpointId) sfx.play('checkpoint');
    prev.checkpointId = stage.activeCheckpointId;
    const gatesOpen = stage.gates.filter((x) => x.open).length;
    if (gatesOpen > prev.gatesOpen) sfx.play('gateOpen');
    prev.gatesOpen = gatesOpen;

    // ----- enemy attack tells (rising edge of tellTimer) -----
    const nextTells = new Map();
    for (const e of g.enemySystem.enemies) {
      if (!e.spawned || e.defeated || e.ephemeral) continue;
      if (e.tellTimer > 0) {
        nextTells.set(e.id, true);
        if (!prev.enemyTells.get(e.id)) {
          const type = e.type ?? e.def?.type ?? null;
          const id = sfx.soundForEnemyTell(type);
          if (id) sfx.play(id);
        }
      }
    }
    prev.enemyTells = nextTells;

    // ----- enemy projectiles (new ids) -----
    const shotsNow = new Set();
    for (const s of g.enemySystem.projectiles) {
      shotsNow.add(s.id);
      if (!prev.enemyShots.has(s.id)) {
        const id = sfx.soundForEnemyShot(s.enemyType);
        if (id) sfx.play(id);
      }
    }
    prev.enemyShots = shotsNow;
    const testShotsNow = new Set();
    for (const s of g.testRange.testShots) {
      testShotsNow.add(s.id);
      if (!prev.testShots.has(s.id)) sfx.play('enemyShot');
    }
    prev.testShots = testShotsNow;

    // ----- boss room: door, entrance, READY, tells, attacks, phases -----
    const pb = prev.boss;
    const cur = this.bossSnapshot();
    if (cur.inRoom && !pb.inRoom) {
      sfx.play('bossDoorClose');
      sfx.play('bossRoar');
    } else if (pb.phase !== cur.phase) {
      if (cur.phase === 'ready') sfx.play('bossReady');
      else if (cur.phase === 'cleared') sfx.play('bossDoorOpen');
    }
    if (cur.phaseChanges > pb.phaseChanges) {
      sfx.play(cur.bossId === 'final-boss' && cur.bossPhase >= 1 ? 'finalPhase2' : 'bossPhase');
    }
    if (cur.tellActive && !pb.tellActive) {
      const id = sfx.soundForBossTell(cur.patternType);
      if (id) sfx.play(id);
    }
    if (cur.chargeActive && !pb.chargeActive) sfx.play('bossCharge');
    for (const s of bs.projectiles ?? []) {
      if (!pb.projectileIds.has(s.id)) {
        sfx.play('bossShoot');
        break;
      }
    }
    for (const h of bs.hazards ?? []) {
      if (!pb.hazardIds.has(h.id)) {
        sfx.play('bossHazard');
        break;
      }
    }
    prev.boss = cur;

    // ----- low health warning (once per drop below the line) -----
    const low = playing && p.health > 0 && p.health <= p.maxHealth * 0.3;
    if (low && !prev.lowHealth) sfx.play('lowHealth');
    prev.lowHealth = low;
  }
}
