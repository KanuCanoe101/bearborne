import { Player } from './entities/player.js';
import { MovingPlatforms } from './world/moving-platforms.js';
import { SectionCamera } from './camera/camera.js';
import { RoomSystem } from './world/room-system.js';
import { TestRenderer } from './render/test-renderer.js';
import { SparkShotWeapon } from './combat/weapon.js';
import { ShieldBank } from './combat/shield.js';
import { TestRange } from './world/test-range.js';
import { StageFlow } from './world/stage-flow.js';
import { EnemySystem } from './world/enemy-system.js';
import { BossSystem } from './world/boss-system.js';
import { CharacterSystem } from './characters/character-system.js';
import { BarrierField } from './world/barrier-system.js';
import { GadgetSystem } from './world/gadgets.js';
import { HazardSystem } from './world/hazards.js';
import { overlap } from './core/collision.js';
import { Sfx } from './core/sfx.js';
import { SfxDirector } from './core/sfx-director.js';
import { MusicSystem } from './core/music.js';
import { SaveSystem } from './save/save-system.js';
import { FlowSystem } from './flow/flow-system.js';
import { PixelFont } from './core/pixel-font.js';

const FALLBACK_CHARACTERS = {
  order: ['kanu'],
  startUnlocked: ['kanu'],
  characters: {
    kanu: {
      id: 'kanu', name: 'KANU', power: 'Lightning', powerKey: 'lightning',
      weaponId: 'spark-shot', weaponName: 'Spark Shot',
      shieldName: 'Lightning Shield', shieldType: 'lightning'
    }
  }
};

// Game shell. Movement, camera, weapons, shields, characters, barriers, stage
// flow, enemies, pickups, saves, menus, music, and the test range stay in
// separate modules; this class only orders updates and resets them together.
export class Game {
  constructor({
    canvas, input, settings, animations, level, assets,
    bosses = null, weapons = null, characters = null, barriers = null, weaknessTable = null,
    worlds = null, menus = null, music = null, sfx = null, pixelFont = null, storage = null,
    levelBank = null
  }) {
    this.input = input;
    this.settings = settings;
    if (!settings.video) settings.video = { pixelScale: 'auto' };
    this.level = level;
    this.levelName = level.name;
    // Step 8A: every world level is preloaded into a bank so entering a level
    // from stage select can swap the whole level-bound system set.
    this.levelBank = levelBank ?? new Map();
    this.canvas = canvas;
    this.assetsData = assets;
    this.animations = animations;
    this.bossesData = bosses;
    this.weaponsData = weapons;
    this.charactersData = characters ?? FALLBACK_CHARACTERS;
    this.barriersData = barriers ?? {};
    this.weaknessTable = weaknessTable;
    this.worlds = worlds ?? { worlds: [], finalBoss: null };
    this.menus = menus ?? {};
    this.font = new PixelFont(pixelFont ?? {});
    this.onOptionsChange = null;

    this.characters = new CharacterSystem(characters ?? FALLBACK_CHARACTERS, settings);
    this.player = new Player(level, settings, animations);
    this.platforms = new MovingPlatforms(level.movingPlatforms);
    this.camera = new SectionCamera(level, settings.screen);
    this.weapon = new SparkShotWeapon(level, settings, weapons);
    this.shieldBank = new ShieldBank(settings, characters ?? FALLBACK_CHARACTERS);
    this.barriers = new BarrierField(barriers ?? {}, level.barriers ?? []);
    this.music = new MusicSystem(settings, music);
    // Step 9A: fetch and decode every music file listed in data/music.json.
    if (typeof this.music.preload === 'function') this.music.preload();
    this.sfx = new Sfx(settings, sfx, { music: this.music });
    // Step 9B: fetch and decode every sound listed in data/sfx.json.
    if (typeof this.sfx.preload === 'function') this.sfx.preload();
    this.stage = new StageFlow(level, settings);
    this.enemySystem = new EnemySystem(level, settings);
    this.bossSystem = new BossSystem(level, settings, bosses, weaknessTable);
    this.testRange = new TestRange(level, settings);
    this.enemySystem.onDrop = (drop) => this.testRange.pickupField.spawnDrop(drop.kind, drop.x, drop.feetY);
    this.gadgets = new GadgetSystem(level, settings);
    this.hazards = new HazardSystem(level, settings);
    this.renderer = new TestRenderer(canvas, level, assets, animations, settings, bosses);
    this.showHitboxes = false;
    this.step = 1 / 120;
    this.lastFalls = this.player.falls;
    this.recordedBossDefeats = 0;
    this.finalHandled = false;
    this.bossSupplyPhase = -1;
    this.bossWeaponPity = 0;
    this.bossDropSide = 0;

    // Step 7: three save files plus player options (music, sound, pixel scale).
    const worldList = this.worlds.worlds ?? [];
    const bossSisters = {};
    for (const w of worldList) {
      if (w.bossId && w.sister) bossSisters[w.bossId] = w.sister;
    }
    this.save = new SaveSystem(settings, {
      storage,
      gemIds: worldList.map((w) => w.gemId ?? w.id),
      sisterIds: worldList.map((w) => w.sister).filter(Boolean),
      bossSisters
    });
    this.flow = new FlowSystem({
      settings, save: this.save, worlds: this.worlds, menus: this.menus,
      font: this.font, music: this.music, sfx: this.sfx, host: this
    });
    // Step 9B: watches the systems each tick and plays sound effects.
    this.sfxDirector = new SfxDirector(this);

    this.applyActiveCharacter(false);
    this.weapon.reset();
    this.shieldBank.reset();
    this.applyOptions();
    this.flow.init();
  }

  // One shield state per character; gameplay code reads the active one.
  get shield() {
    return this.shieldBank.current;
  }

  // Maze aid option: visited-rooms map on the pause screen and room captions.
  get mazeAid() {
    return this.save.options.mazeMap !== false;
  }

  // ---------- Step 7: options, progress, stage entry ----------

  // Push saved options into the live audio and video settings. main.js listens
  // through onOptionsChange to refit the canvas when the pixel scale changes.
  applyOptions() {
    const opts = this.save.options;
    this.settings.video.pixelScale = opts.pixelScale;
    this.settings.audio.musicVolume = opts.musicVolume;
    this.settings.audio.sfxVolume = opts.sfxVolume;
    this.music.setVolume(opts.musicVolume);
    this.sfx.setVolume(opts.sfxVolume);
    if (typeof this.onOptionsChange === 'function') this.onOptionsChange({ ...opts });
    return { ...opts };
  }

  // Copy saved sisters and gems into the character system. Returns true when
  // the active character fell back (for example after a New Game).
  applyProgressToCharacters() {
    const p = this.save.currentProgress();
    const sisters = p ? p.unlockedSisters : ['kanu'];
    const gems = p ? p.gems : [];
    const fellBack = this.characters.setProgress({ sisters, gems });
    if (fellBack && this.flow.screen === 'stage') this.applyActiveCharacter(true);
    return fellBack;
  }

  // Copy the selected character into the shared player, weapon, and shield.
  // Weapon state stays on `true` so health, position, and shared energy carry
  // over when switching during play. Each character keeps his or her own
  // shield state in ShieldBank.
  applyActiveCharacter(preserveWeaponState = true) {
    const def = this.characters.activeDef;
    this.player.setCharacter(def.id);
    this.weapon.setCharacter(def, preserveWeaponState);
    this.shieldBank.setActive(this.characters.activeId);
    this.player.shielded = this.shield.active;
  }

  switchCharacter(id) {
    if (this.stage.status !== 'playing') return false;
    const def = this.characters.get(id);
    if (!def) return false;
    if (!this.characters.isUnlocked(id)) {
      this.characters.setMessage(`${def.name} is locked`);
      this.sfx.play('locked', def);
      return false;
    }
    if (id === this.characters.activeId) {
      this.characters.closePause();
      return true;
    }
    this.characters.select(id);
    this.applyActiveCharacter(true);
    this.characters.closePause();
    this.sfx.play('switch', def);
    return true;
  }

  // Test unlock flag: locked state hides all three sisters; unlocked state
  // makes them selectable in the test level. If the active sister becomes
  // locked, the game falls back to Kanu without losing position or health.
  setTestUnlock(value) {
    const fellBack = this.characters.setTestUnlock(value);
    this.characters.message = null;
    if (fellBack) this.applyActiveCharacter(true);
    return this.characters.debugState();
  }

  // Step 8A: rebuild every level-bound system for a newly entered level.
  // The character roster, save file, audio, and options stay as they are.
  loadLevel(loaded) {
    const level = loaded;
    const settings = this.settings;
    this.level = level;
    this.levelName = level.name;
    this.finalHandled = false;
    this.player = new Player(level, settings, this.animations);
    this.platforms = new MovingPlatforms(level.movingPlatforms);
    this.camera = new SectionCamera(level, settings.screen);
    this.rooms = new RoomSystem(level);
    this.roomCaption = { name: '', timer: 0 };
    this.wrongPowerHintTimer = 0;
    this.weapon = new SparkShotWeapon(level, settings, this.weaponsData);
    this.barriers = new BarrierField(this.barriersData, level.barriers ?? []);
    this.stage = new StageFlow(level, settings);
    this.enemySystem = new EnemySystem(level, settings);
    this.bossSystem = new BossSystem(level, settings, this.bossesData, this.weaknessTable);
    this.testRange = new TestRange(level, settings);
    this.enemySystem.onDrop = (drop) => this.testRange.pickupField.spawnDrop(drop.kind, drop.x, drop.feetY);
    this.gadgets = new GadgetSystem(level, settings);
    this.hazards = new HazardSystem(level, settings);
    this.renderer = new TestRenderer(this.canvas, level, this.assetsData, this.animations, settings, this.bossesData);
    this.sfx.chargeStop();
    if (this.sfxDirector) this.sfxDirector.reset();
  }

  // Enter the stage picked on the stage select screen. World levels carry a
  // levelData key into the preloaded level bank. Load the picked level every
  // time so all level-bound systems (including rooms) start fresh.
  startStage(world, level) {
    const loaded = level?.levelData ? this.levelBank.get(level.levelData) : null;
    if (loaded) this.loadLevel(loaded);
    this.flow.activeWorldId = world?.id ?? null;
    this.flow.activeLevel = level ?? null;
    this.resetStage();
    this.flow.screen = 'stage';
    this.updateStageMusic();
  }

  // Rainbow gem pedestals stay empty once their gem is in the save file.
  syncGemPickups() {
    const gems = this.save.currentProgress()?.gems ?? [];
    for (const pk of this.testRange.pickups) {
      if (pk.kind === 'gem' && pk.gemId && gems.includes(pk.gemId)) pk.active = false;
    }
  }

  // Step 8A: touch a rainbow gem pedestal to collect the world's gem.
  collectGems() {
    if (this.player.health <= 0) return;
    const body = this.player.bodyBox();
    for (const pk of this.testRange.pickups) {
      if (!pk.active || pk.kind !== 'gem' || !pk.gemId) continue;
      if (!overlap(body, { x: pk.x, y: pk.y, w: pk.w, h: pk.h })) continue;
      pk.active = false;
      this.flow.recordGem(pk.gemId);
    }
  }

  resetStage() {
    this.characters.reset();
    this.applyProgressToCharacters();
    this.stage.reset();
    this.enemySystem.reset();
    this.bossSystem.reset();
    this.gadgets.reset();
    this.hazards.reset();
    this.applyActiveCharacter(false);
    this.player.reset();
    this.player.shielded = false;
    this.platforms.reset();
    this.weapon.reset();
    this.shieldBank.reset();
    this.barriers.reset();
    this.testRange.reset();
    this.syncGemPickups();
    this.rooms.reset();
    this.camera.reset(this.player.centerX, this.player.centerY, this.rooms.currentId);
    this.showRoomCaption(this.rooms.current);
    this.wrongPowerHintTimer = 0;
    this.lastFalls = this.player.falls;
    this.recordedBossDefeats = this.bossSystem.defeats;
    this.finalHandled = false;
    this.bossSupplyPhase = -1;
    this.bossWeaponPity = 0;
    this.bossDropSide = 0;
    this.snapshotSfx();
    this.sfx.chargeStop();
    if (this.sfxDirector) this.sfxDirector.reset();
  }

  // Lose a life, then either respawn at the active checkpoint (full health)
  // or stop at the game over screen.
  respawnAtCheckpoint() {
    this.bossSystem.abortFight();
    const cp = this.stage.activeCheckpoint();
    const standH = this.player.standH;
    const x = cp ? cp.respawnX : this.player.spawn.x;
    const y = cp ? cp.feetY - standH : this.player.spawn.y;
    const facing = cp ? 1 : (this.player.spawn.facing ?? 1);
    const cpRoomId = cp?.roomId ?? null;
    this.player.reviveAt(x, y, facing, this.settings.lives.respawnInvincibleSeconds);
    this.enemySystem.reset();
    this.platforms.reset();
    this.weapon.reset();
    this.shieldBank.reset();
    this.barriers.reset();
    this.testRange.reset();
    this.syncGemPickups();
    this.gadgets.reset();
    this.hazards.reset();
    this.player.shielded = false;
    this.stage.resetAfterRespawn();
    this.rooms.syncTo(this.player.centerX, this.player.centerY, cpRoomId);
    this.camera.reset(this.player.centerX, this.player.centerY, cpRoomId);
    this.lastFalls = this.player.falls;
    this.recordedBossDefeats = this.bossSystem.defeats;
    this.bossSupplyPhase = -1;
    this.bossWeaponPity = 0;
    this.bossDropSide = 0;
    this.sfx.chargeStop();
    this.snapshotSfx();
  }

  // Keep the room system and the camera in step after a move that is not a
  // doorway crossing (boss door, boss exit, debug teleport).
  syncRoom(roomId = null) {
    if (!this.rooms) return null;
    const before = this.rooms.currentId;
    const room = this.rooms.syncTo(this.player.centerX, this.player.centerY, roomId);
    if (room && room.id !== before) {
      this.camera.showRoom(room);
      this.showRoomCaption(room);
    }
    return room;
  }

  // Maze aid: short room-name caption shown on room entry. The renderer hides
  // it while the MAZE MAP option is off.
  showRoomCaption(room) {
    if (!room || !this.rooms?.roomMode) return;
    this.roomCaption = { name: room.name ?? '', timer: 2.4 };
  }

  // GAME OVER -> CONTINUE: 3 lives again, respawn at the last checkpoint.
  continueAfterGameOver() {
    this.stage.continueFromGameOver(this.settings.lives.start);
    this.respawnAtCheckpoint();
    this.flow.gameoverShown = false;
    this.sfx.play('continue');
    this.updateStageMusic();
  }

  // R on the run, on game over, or on stage clear: restart the stage.
  retryStage() {
    this.resetStage();
    this.flow.gameoverShown = false;
    this.flow.clearHandled = false;
    this.updateStageMusic();
  }

  // GAME OVER menu -> STAGE SELECT.
  exitToSelect() {
    this.flow.exitToSelectFromStage();
  }

  // Pause screen -> K leaves the stage for stage select.
  exitStageToSelect() {
    if (this.characters.paused) this.characters.closePause();
    this.flow.exitToSelectFromStage();
  }

  // Final boss victory hook for Step 8D (also used by the Step 7 preview tool).
  // Records the win, marks the save file complete, then plays the ending and
  // credits.
  completeGame() {
    let progress = this.flow.progress;
    if (!progress) {
      progress = this.save.newProgress();
      this.save.writeSlot(0, progress);
    }
    this.save.addBeatenBoss(progress, 'final-boss', {});
    const finalLevel = this.flow.finalLevel?.();
    if (finalLevel?.id) this.save.addClearedLevel(progress, finalLevel.id);
    this.save.markComplete(progress);
    this.save.writeSlot(this.save.currentSlot ?? 0, progress);
    this.applyProgressToCharacters();
    this.flow.buildTitle();
    this.flow.startEnding();
    return progress;
  }

  // Step 8D: when the final boss finishes its defeat sequence, play the ending.
  // Runs once per stage attempt; resetStage and loadLevel clear the flag.
  checkFinalVictory() {
    if (this.finalHandled) return false;
    const bs = this.bossSystem;
    if (!bs?.boss || bs.boss.def?.id !== 'final-boss') return false;
    if (!bs.inRoom || bs.phase !== 'cleared') return false;
    this.finalHandled = true;
    this.completeGame();
    return true;
  }

  handleDeath(reason) {
    if (this.stage.status !== 'playing') return false;
    const canRespawn = this.stage.loseLife(reason);
    this.sfx.play('loseLife');
    this.sfx.chargeStop();
    if (!canRespawn) {
      this.player.vx = 0;
      this.player.vy = 0;
      return true;
    }
    this.respawnAtCheckpoint();
    return true;
  }

  // Spikes use the normal hurt reaction: up to 25% of max health per hit,
  // the hurt animation and knockback, then brief invincibility.
  spikeDamage() {
    return Math.floor(this.player.maxHealth * this.stage.spikeDamageFraction);
  }

  hitSpikes(spike) {
    const damage = this.spikeDamage();
    if (damage <= 0) return false;
    const sourceX = spike.x + spike.w / 2;
    if (!this.player.takeHit(damage, sourceX)) return false;
    if (this.player.health <= 0) this.handleDeath('spikes');
    return true;
  }

  // The exit arch clears the stage only after the world boss is beaten. The
  // stone door in Far Overlook can be jumped over, so the boss guards the exit.
  exitOpen() {
    const b = this.bossSystem;
    return !(b && b.entryDoor && b.boss && !b.boss.defeated);
  }

  // Shared hurt sound: Player.takeHit flags any damage taken this tick (spikes,
  // enemy or boss shots, or contact), so one cue plays per hit even when a
  // fatal hit respawns the player at full health.
  syncHurtSound() {
    if (!this.player.hurtCue) return;
    this.player.hurtCue = false;
    this.sfx.play('hurt');
  }

  // ---------- sound effect snapshots (hits, pickups, checkpoints, gates) ----------

  snapshotSfx() {
    this.sfxPrev = {
      pickups: new Map(this.testRange.pickups.map((p) => [p.id, p.active])),
      checkpointId: this.stage.activeCheckpointId,
      gatesOpen: this.stage.gates.filter((g) => g.open).length
    };
  }

  targetHpSum() {
    let sum = 0;
    for (const t of this.testRange.targets) if (t.active) sum += Math.max(0, t.health);
    return sum;
  }

  enemyHpSum() {
    let sum = 0;
    for (const e of this.enemySystem.enemies) {
      if (e.defeated) continue;
      sum += Math.max(0, e.health ?? 0);
    }
    return sum;
  }

  enemyAliveCount() {
    return this.enemySystem.enemies.filter((e) => !e.defeated).length;
  }

  bossHpKey() {
    const b = this.bossSystem.boss;
    if (!b || b.defeated) return 0;
    return b.segments * b.hitsPerSegment + b.segmentHits;
  }

  // Keep saved progress in step with the boss room: a defeat saves the beaten
  // boss, frees the sister, marks the stage cleared, and updates the roster.
  syncBossProgress() {
    this.characters.syncBossUnlocks(this.bossSystem);
    if (this.bossSystem.defeats > this.recordedBossDefeats) {
      this.recordedBossDefeats = this.bossSystem.defeats;
      const b = this.bossSystem.boss;
      const bossId = b?.def?.id ?? null;
      this.sfx.play('bossDefeat');
      if (bossId) {
        this.flow.recordBossDefeated({
          bossId,
          sister: b.def.unlock?.sister ?? null,
          levelId: this.flow.activeLevel?.id ?? null,
          worldId: this.flow.activeWorldId ?? null
        });
      }
    }
  }

  // Boss rooms have no level pickups. Every boss phase starts with a large
  // supply at the arena side, and boss hits that do not roll a weapon or large
  // drop build pity until a weapon refill is guaranteed. Normal shots stay
  // sustainable even when every random roll misses.
  bossDropSpot() {
    const arena = this.bossSystem.room?.arena;
    if (!arena) return null;
    const inset = 56;
    const cx = this.bossDropSide % 2 === 0 ? arena.left + inset : arena.right - inset;
    this.bossDropSide += 1;
    return { cx, feetY: arena.floorY };
  }

  dropBossSupply(kind) {
    const spot = this.bossDropSpot();
    if (!spot) return null;
    return this.enemySystem.placeDrop(kind, spot.cx, spot.feetY);
  }

  updateBossSupplyPhase() {
    const bs = this.bossSystem;
    const boss = bs.boss;
    if (bs.phase !== 'fight' || !boss || boss.defeated) return;
    if (this.bossSupplyPhase === boss.phase) return;
    this.bossSupplyPhase = boss.phase;
    this.bossWeaponPity = 0;
    this.dropBossSupply('large');
  }

  handleBossHitDrop() {
    const boss = this.bossSystem.boss;
    const arena = this.bossSystem.room?.arena;
    if (!boss || !arena) return;
    const cfg = this.settings.pickups;
    const chance = cfg.bossDropChance ?? cfg.dropChance;
    const drop = this.enemySystem.rollDrop(boss.centerX, arena.floorY, chance);
    if (drop && (drop.kind === 'weapon' || drop.kind === 'large')) {
      this.bossWeaponPity = 0;
      return;
    }
    this.bossWeaponPity += 1;
    const limit = Math.max(1, Number(this.settings.pickups.bossPityHits ?? 3));
    if (this.bossWeaponPity < limit) return;
    this.bossWeaponPity = 0;
    this.dropBossSupply('weapon');
  }

  // Step 9A: the stage track for the active level, or the boss track while
  // the boss room is closed. The final boss adds its phase 2 layer without
  // restarting. After a boss falls the boss track fades out and the room stays
  // quiet; the stage track returns after the player leaves the room.
  stageMusicTrack() {
    const levelId = this.flow.activeLevel?.id ?? this.level?.id ?? null;
    return this.music.trackForLevel(levelId) ?? this.music.trackForLevel(this.level?.id) ?? null;
  }

  bossMusicTrack() {
    const bossId = this.bossSystem.room?.bossId ?? this.bossSystem.boss?.def?.id ?? null;
    return this.music.trackForBoss(bossId);
  }

  updateStageMusic() {
    if (this.flow.screen !== 'stage') return;
    const br = this.bossSystem;
    const boss = br.boss;
    if (br.inRoom && ['name', 'ready', 'fight'].includes(br.phase)) {
      const bossTrack = this.bossMusicTrack();
      if (bossTrack) this.music.play(bossTrack);
      // Boss.phase is a 0-based index; music layers use the displayed phase number.
      const phaseNumber = (boss?.phase ?? 0) + 1;
      const layerTrack = bossTrack ? this.music.layerFor(bossTrack, phaseNumber) : null;
      if (layerTrack) this.music.setLayer(layerTrack);
      else this.music.clearLayer();
      return;
    }
    if (br.inRoom && (br.phase === 'defeat' || br.phase === 'cleared')) {
      this.music.fadeOut(Number(this.music.cfg.bossDefeatFadeSeconds ?? 0.7));
      return;
    }
    if (this.stage.status !== 'playing') return;
    const stageTrack = this.stageMusicTrack();
    if (stageTrack) this.music.play(stageTrack);
  }

  // Pause / switch screen input: W/S moves the cursor, J/Space/Enter picks,
  // I closes the screen, and K leaves the stage for stage select. Locked
  // sisters refuse the pick with a message.
  updatePauseScreen() {
    if (this.input.wasPressed('switch')) {
      this.characters.closePause();
      return;
    }
    if (this.input.wasPressed('cancel')) {
      this.exitStageToSelect();
      return;
    }
    if (this.input.wasPressed('up')) { this.characters.moveCursor(-1); this.sfx.play('menuMove'); }
    if (this.input.wasPressed('down')) { this.characters.moveCursor(1); this.sfx.play('menuMove'); }
    if (this.input.wasPressed('confirm')) {
      const id = this.characters.selectedId();
      if (!this.characters.isUnlocked(id)) {
        const def = this.characters.get(id);
        this.characters.setMessage(`${def?.name ?? 'This sister'} is locked`);
        this.sfx.play('locked', def ?? this.characters.activeDef);
        return;
      }
      this.switchCharacter(id);
    }
  }

  update(dt) {
    // Music, sound cues, and menu/transition state run in every screen.
    this.music.update(dt);
    this.sfx.update(dt);
    try {
      this.updateFrame(dt);
    } finally {
      // Step 9B: turn this tick's state changes into sound effects.
      this.sfxDirector.update(dt);
    }
  }

  updateFrame(dt) {
    this.flow.update(dt, this.input);

    // Menu screens and active transitions freeze the action.
    if (this.flow.isMenuScreen() || this.flow.transition.active) {
      this.input.endFrame();
      return;
    }

    // GAME OVER menu: CONTINUE (3 lives, last checkpoint) or STAGE SELECT.
    if (this.stage.status === 'gameover') {
      if (!this.flow.gameoverShown) this.flow.onGameOver(this);
      this.flow.updateGameOver(dt, this.input, this);
      this.input.endFrame();
      return;
    }

    if (this.input.wasPressed('reset')) this.resetStage();
    if (this.input.wasPressed('hitboxes')) this.showHitboxes = !this.showHitboxes;

    // STAGE CLEAR screen: J goes to stage select, R replays the stage.
    if (this.stage.status !== 'playing') {
      if (this.stage.status === 'clear') {
        if (!this.flow.clearHandled) this.flow.onStageClear(this);
        if (this.input.wasPressed('confirm')) this.flow.leaveClearToSelect();
      }
      this.input.endFrame();
      return;
    }

    // I opens the pause / switch screen. The screen freezes the action.
    if (this.characters.paused) {
      this.updatePauseScreen();
      this.input.endFrame();
      return;
    }
    if (this.input.wasPressed('switch')) {
      this.characters.openPause();
      this.sfx.play('pause');
      this.input.endFrame();
      return;
    }

    // Stage hints fade out on short timers: the room-name caption and the
    // wrong-power barrier hint.
    if (this.roomCaption && this.roomCaption.timer > 0) this.roomCaption.timer = Math.max(0, this.roomCaption.timer - dt);
    if (this.wrongPowerHintTimer > 0) this.wrongPowerHintTimer = Math.max(0, this.wrongPowerHintTimer - dt);

    this.updateStageMusic();

    // Press W at the marked door in Far Overlook to enter the test boss room.
    this.bossSystem.tryEnter({
      input: this.input,
      player: this.player,
      camera: this.camera,
      stage: this.stage,
      gems: this.save.currentProgress()?.gems?.length ?? 0
    });

    // Boss name, READY, and the defeat sequence pause normal gameplay.
    if (this.bossSystem.blocksGameplay()) {
      this.updateStageMusic();
      this.bossSystem.update(dt, {
        player: this.player,
        shield: this.shield,
        camera: this.camera,
        stage: this.stage
      });
      this.syncRoom();
      this.syncBossProgress();
      const finalEnding = this.checkFinalVictory();
      this.syncHurtSound();
      // The ending has its own music start; do not fade it out as a boss room.
      if (!finalEnding) this.updateStageMusic();
      this.camera.update(dt, this.player.centerX, this.player.centerY);
      this.input.endFrame();
      return;
    }

    // Barrier boxes are kept apart: weapon shots must reach barriers.update
    // first so a matching power shot can open the barrier instead of stopping.
    const barrierBlockers = this.barriers.blockingBoxes();
    const blockers = [
      ...this.stage.closedGateBoxes(),
      ...this.bossSystem.closedDoorBoxes(),
      ...this.bossSystem.iceWallBoxes(),
      ...this.gadgets.blockingBoxes(),
      ...barrierBlockers
    ];
    const shotBlockers = blockers.filter((b) => !barrierBlockers.includes(b));

    // Platforms move first, then the player is carried and moves. Combat
    // systems run after movement, and the camera reacts to the new position.
    // Kanu's charged metal platforms and opened barrier platforms (for
    // example leaf platforms) join the one-way platform list.
    this.platforms.update(dt);
    // Step 8B: ice floors, deep snow, and wind gusts shape movement this tick.
    this.hazards.environment(this.player, dt);
    const wasOnGround = this.player.onGround;
    const barrierPlatforms = this.barriers.platformBoxes().map((b) => ({ ...b, dx: 0, dy: 0 }));
    this.player.update(dt, this.input, [...this.platforms.list, ...this.gadgets.platforms, ...barrierPlatforms], blockers);
    if (!wasOnGround && this.player.onGround) this.sfx.play('land');
    else if (wasOnGround && !this.player.onGround && this.player.vy < 0) this.sfx.play('jump');
    this.shieldBank.update(dt, this.input, this.player);

    // Room mazes: leaving the current room through an edge opening switches
    // the current room and moves the camera to it.
    const roomMove = this.rooms.update(this.player);
    if (roomMove) {
      this.camera.showRoom(this.rooms.current);
      this.showRoomCaption(roomMove.to);
    }

    // Snapshots for combat feedback sounds this tick. Pickups, checkpoints
    // and gates are handled by the sound director.
    const prevTargetsHp = this.targetHpSum() + this.enemyHpSum();
    const prevEnemyAlive = this.enemyAliveCount();

    const targets = [...this.testRange.targets, ...this.enemySystem.enemies];
    if (this.bossSystem.target) targets.push(this.bossSystem.target);
    const firedBefore = this.weapon.fired;
    const impactEventsBefore = this.weapon.impactEvents.length;
    this.weapon.update(dt, this.player, this.input, targets, this.camera, shotBlockers);
    if (this.weapon.fired !== firedBefore && this.weapon.lastLaunch) {
      const sound = this.weapon.lastLaunch.level === 0 ? 'shoot' : 'charged';
      this.sfx.play(sound, this.characters.activeDef);
    }
    // Boss hits use the shared drop roll plus a pity weapon refill, so boss
    // fights stay supplied after the level refills were removed.
    for (const ev of this.weapon.impactEvents.slice(impactEventsBefore)) {
      if (ev.impact !== 'hit' || !ev.boss) continue;
      this.handleBossHitDrop();
    }

    // Reusable power barriers: matching shots or the active shield trigger them.
    this.barriers.update(dt, {
      power: this.weapon.powerKey,
      shots: this.weapon.shots,
      shield: this.shield,
      player: this.player
    });
    // A shot of the wrong power on a closed power barrier: denied buzz and
    // the hint bar text. The shot stops at the barrier below.
    if (this.barriers.wrongEvents.length) {
      this.wrongPowerHintTimer = 1.8;
      for (let i = 0; i < this.barriers.wrongEvents.length; i++) this.sfx.play('wrongPower');
    }
    for (let i = this.weapon.shots.length - 1; i >= 0; i--) {
      if (this.weapon.shots[i].hitBarrier) this.weapon.shots.splice(i, 1);
    }
    // A shot that did not open a barrier (wrong power or already open) stops
    // at the barrier box here.
    const barrierStops = this.barriers.blockingBoxes();
    for (let i = this.weapon.shots.length - 1; i >= 0; i--) {
      const shot = this.weapon.shots[i];
      if (barrierStops.some((b) => overlap(shot, b))) this.weapon.shots.splice(i, 1);
    }

    // Step 8A: Kanu's sparks power generators and terminals (shortcuts only).
    this.gadgets.update(dt, {
      player: this.player,
      shots: this.weapon.shots,
      shield: this.shield,
      characterId: this.characters.activeId
    });
    for (let i = this.weapon.shots.length - 1; i >= 0; i--) {
      if (this.weapon.shots[i].hitGadget) this.weapon.shots.splice(i, 1);
    }

    this.testRange.update(dt, {
      player: this.player,
      shield: this.shield,
      weapon: this.weapon,
      camera: this.camera,
      stage: this.stage
    });
    this.enemySystem.update(dt, {
      player: this.player,
      shield: this.shield,
      camera: this.camera,
      blockers
    });
    this.hazards.update(dt, { player: this.player });
    this.collectGems();
    this.player.shielded = this.shield.active;
    this.stage.update(dt, this.player, this.enemySystem.enemies, { exitOpen: this.exitOpen(), roomId: this.rooms.currentId });
    const bossWasInRoom = this.bossSystem.inRoom;
    this.bossSystem.update(dt, {
      player: this.player,
      shield: this.shield,
      camera: this.camera,
      stage: this.stage
    });
    // Only a boss door move (into or out of the boss room) syncs the room.
    // Normal walking is handled by RoomSystem's edge rule alone.
    if (this.bossSystem.inRoom || bossWasInRoom) this.syncRoom();
    this.syncBossProgress();
    this.updateBossSupplyPhase();
    if (this.checkFinalVictory()) {
      this.input.endFrame();
      return;
    }
    this.updateStageMusic();

    // Combat feedback sounds from this tick's state changes.
    const targetsHpNow = this.targetHpSum() + this.enemyHpSum();
    if (targetsHpNow < prevTargetsHp) this.sfx.play('enemyHit');
    if (this.enemyAliveCount() < prevEnemyAlive) this.sfx.play('enemyDefeat');

    // Shield sounds: on, off, block, touch, break, and ready again are queued
    // by the shield update and by blocked shots or touched enemies. Drain once
    // at the end of the tick so no cue is missed.
    for (const event of this.shield.events) {
      if (event === 'on') this.sfx.play('shieldOn', this.characters.activeDef);
      else if (event === 'off') this.sfx.play('shieldOff', this.characters.activeDef);
      else if (event === 'block') this.sfx.play('shieldBlock', this.characters.activeDef);
      else if (event === 'touch') this.sfx.play('shieldTouch', this.characters.activeDef);
      else if (event === 'break') this.sfx.play('shieldBreak', this.characters.activeDef);
      else if (event === 'ready') this.sfx.play('shieldReady', this.characters.activeDef);
    }
    this.shield.events.length = 0;

    if (this.player.falls !== this.lastFalls) {
      // A pit fall costs a life and snaps back to the checkpoint/start.
      this.lastFalls = this.player.falls;
      this.handleDeath('pit');
    } else {
      this.camera.update(dt, this.player.centerX, this.player.centerY);
    }

    if (this.stage.status === 'playing' && this.player.health <= 0) {
      this.handleDeath('health');
    } else if (this.stage.status === 'playing') {
      const spike = this.stage.touchingSpike(this.player.bodyBox());
      if (spike) this.hitSpikes(spike);
    }

    this.syncHurtSound();
    this.input.endFrame();
  }

  render() {
    this.renderer.draw(this);
  }

  // Synchronous stepping for the test bridge. The real game uses the same
  // update() path with a fixed timestep in main.js.
  advanceForTest(seconds) {
    const steps = Math.max(0, Math.round(seconds / this.step));
    for (let i = 0; i < steps; i++) this.update(this.step);
    this.render();
    return this.debugState();
  }

  modeLabel() {
    if (this.flow.isMenuScreen()) return this.flow.modeLabel();
    if (this.stage.status === 'gameover') return 'game over';
    if (this.stage.status === 'clear') return 'stage clear';
    if (this.characters.paused) return 'paused';
    if (this.bossSystem.inRoom) {
      if (this.bossSystem.phase === 'name' || this.bossSystem.phase === 'ready') return 'boss intro';
      if (this.bossSystem.phase === 'fight') return 'boss fight';
      if (this.bossSystem.phase === 'defeat') return 'boss defeated';
      if (this.bossSystem.phase === 'cleared') return 'boss cleared';
    }
    const p = this.player;
    if (p.rolling) return 'rolling';
    if (p.hurtStunTimer > 0) return 'hurt';
    if (this.shield.active) return 'shield';
    if (this.weapon.charging) return 'charging';
    if (p.onLadder) return 'climbing';
    if (p.wallSliding) return 'wall slide';
    if (!p.onGround) return p.vy < 0 ? 'jumping' : 'falling';
    if (p.anim === 'land') return 'landing';
    if (p.anim === 'walk' || p.anim === 'run') return 'running';
    return 'idle';
  }

  debugState() {
    const def = this.characters.activeDef;
    const shieldStates = {};
    for (const [id, shield] of this.shieldBank.states) shieldStates[id] = shield.debugState();
    return {
      mode: this.modeLabel(),
      showHitboxes: this.showHitboxes,
      flow: this.flow.debugState(),
      music: this.music.debugState(),
      save: this.save.debugState(),
      character: {
        id: def?.id ?? 'kanu',
        name: def?.name ?? 'KANU',
        power: def?.power ?? 'Lightning',
        powerKey: def?.powerKey ?? 'lightning',
        weaponId: def?.weaponId ?? this.weapon.weaponId,
        weaponName: def?.weaponName ?? this.weapon.weaponName,
        shieldName: def?.shieldName ?? this.shield.shieldName,
        shieldType: def?.shieldType ?? this.shield.shieldType
      },
      characters: this.characters.debugState(),
      player: this.player.debugState(),
      playerScreenX: +(this.player.centerX - this.camera.viewX).toFixed(2),
      camera: this.camera.debugState(),
      roomSystem: this.rooms ? this.rooms.debugState() : null,
      mazeMap: this.mazeAid,
      roomCaption: { name: this.roomCaption?.name ?? null, timer: +(this.roomCaption?.timer ?? 0).toFixed(2) },
      wrongPowerHintTimer: +(this.wrongPowerHintTimer ?? 0).toFixed(2),
      platforms: this.platforms.list.map((p) => ({
        id: p.id,
        x: +p.x.toFixed(2),
        y: +p.y.toFixed(2)
      })),
      weapon: this.weapon.debugState(),
      shield: this.shield.debugState(),
      shieldBank: {
        activeId: this.shieldBank.activeId,
        states: shieldStates
      },
      barriers: this.barriers.debugState(),
      levelId: this.level.id,
      levelName: this.level.name,
      gadgets: this.gadgets.debugState(),
      hazards: this.hazards.debugState(),
      sound: this.sfx.debugState(),
      testRange: this.testRange.debugState(),
      enemySystem: this.enemySystem.debugState(),
      bossSystem: this.bossSystem.debugState(),
      stage: this.stage.debugState()
    };
  }
}
