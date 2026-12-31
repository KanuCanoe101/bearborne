// Step 7 game flow: title, intro, stage select, save/load files, options,
// game over, stage clear, ending, and credits, plus screen transitions.
// Gameplay itself stays in Game, StageFlow, and the other Step 1-6 modules;
// this class calls the host game for stage entry, respawns, and progress sync.
//
// Menu controls: W/S (and A/D for the stage select grid, options sliders)
// moves, J/Space/Enter confirms, K/Escape goes back.

const MENU_SCREENS = ['title', 'intro', 'select', 'levels', 'files', 'options', 'howto', 'ending', 'credits'];
export const OPTION_ROWS = ['music', 'sfx', 'scale', 'map'];
const SCREEN_MUSIC = {
  title: 'title',
  intro: 'title',
  select: 'select',
  levels: 'select',
  files: 'select',
  options: 'select',
  howto: 'title',
  ending: 'ending',
  credits: 'credits'
};
const SCREEN_MODES = {
  title: 'title',
  intro: 'intro',
  select: 'stage select',
  levels: 'level select',
  files: 'save files',
  options: 'options',
  howto: 'how to play',
  ending: 'ending',
  credits: 'credits'
};

export class FlowSystem {
  constructor({ settings, save, worlds, menus, font, music, sfx, host }) {
    this.settings = settings;
    this.cfg = settings.flow ?? {};
    this.save = save;
    this.worlds = worlds ?? { worlds: [], finalBoss: null };
    this.menus = menus ?? {};
    this.font = font;
    this.music = music;
    this.sfx = sfx;
    this.host = host;

    this.screen = 'title';
    this.time = 0;
    this.transition = { active: false, phase: 'in', t: 0, duration: 0, onMid: null, to: null, toMusic: null };

    this.titleItems = [];
    this.titleCursor = 0;
    this.message = null;
    this.messageTimer = 0;
    this.messageKind = 'info';

    this.introIndex = 0;
    this.selectCursor = { col: 0, row: 0 };
    this.levelsWorldId = null;
    this.levelCursor = 0;
    this.activeWorldId = null;
    this.activeLevel = null;

    this.filesMode = 'load';
    this.filesReturn = 'title';
    this.fileCursor = 0;
    this.pendingOverwrite = null;

    this.optionsReturn = 'title';
    this.optionRow = 0;

    this.howtoReturn = 'title';
    this.howtoPage = 0;

    this.endingIndex = 0;
    this.creditsScroll = 0;

    this.gameoverCursor = 0;
    this.gameoverShown = false;
    this.clearHandled = false;

    this.lastRecordedBoss = null;
    this.buildTitle();
  }

  // ---------- lifecycle ----------

  init() {
    const slot = this.save.currentProgress();
    if (slot) {
      this.save.adoptSettings(slot.settings);
      this.host.applyOptions();
      this.host.applyProgressToCharacters();
    }
    this.screen = 'title';
    this.buildTitle();
    this.music.play(this.screenMusic('title') ?? 'title');
  }

  // Step 9A: screen music comes from data/music.json (screenTracks).
  screenMusic(screen) {
    return this.music?.trackForScreen?.(screen) ?? SCREEN_MUSIC[screen] ?? null;
  }

  isMenuScreen() {
    return MENU_SCREENS.includes(this.screen);
  }

  modeLabel() {
    if (this.screen === 'files') {
      if (this.filesMode === 'new') return 'new game';
      if (this.filesMode === 'save') return 'save files';
      return 'load file';
    }
    return SCREEN_MODES[this.screen] ?? this.screen;
  }

  get progress() {
    return this.save.currentProgress();
  }

  buildTitle() {
    const t = this.menus.title?.items ?? {};
    const hasSave = this.save.hasAnySave();
    this.titleItems = [
      { id: 'continue', label: t.continue ?? 'CONTINUE', enabled: hasSave },
      { id: 'new', label: t.new ?? 'NEW GAME', enabled: true },
      { id: 'files', label: t.files ?? 'LOAD FILE', enabled: hasSave },
      { id: 'options', label: t.options ?? 'OPTIONS', enabled: true },
      { id: 'howto', label: t.howto ?? 'HOW TO PLAY', enabled: true }
    ];
    if (this.titleCursor >= this.titleItems.length) this.titleCursor = 0;
    if (!hasSave && this.titleCursor === 0) {
      this.titleCursor = 1;
    }
  }

  setMessage(text, kind = 'info', seconds = 2.4) {
    this.message = text || null;
    this.messageKind = kind;
    this.messageTimer = text ? seconds : 0;
  }

  // ---------- transitions ----------

  // Start a fade-out / swap / fade-in transition. onMid runs at the swap, when
  // the new screen becomes active. Immediate skips the wipe (debug bridge).
  goTo(screen, { onMid = null, music = undefined, immediate = false } = {}) {
    const toMusic = music === undefined ? this.screenMusic(screen) : music;
    if (immediate) {
      this.transition.active = false;
      this.screen = screen;
      if (onMid) onMid();
      if (toMusic) this.music.play(toMusic);
      return true;
    }
    if (this.transition.active) return false;
    this.transition = {
      active: true,
      phase: 'out',
      t: 0,
      duration: Math.max(0.01, Number(this.cfg.transitionOutSeconds ?? 0.22)),
      onMid,
      to: screen,
      toMusic
    };
    // Step 9B: entering a stage gets the bigger intro whoosh.
    this.sfx.play(screen === 'stage' ? 'stageIntro' : 'transition');
    return true;
  }

  updateTransition(dt) {
    const tr = this.transition;
    if (!tr.active) return;
    tr.t += dt;
    if (tr.phase === 'out' && tr.t >= tr.duration) {
      tr.phase = 'in';
      tr.t = 0;
      tr.duration = Math.max(0.01, Number(this.cfg.transitionInSeconds ?? 0.22));
      this.screen = tr.to;
      const onMid = tr.onMid;
      tr.onMid = null;
      if (onMid) onMid();
      if (tr.toMusic) this.music.play(tr.toMusic);
      // Step 9B: the stage select screen shows the rainbow gem count.
      if (tr.to === 'select' && this.gemsCollected() > 0) this.sfx.play('gemCount');
      this.buildTitle();
    } else if (tr.phase === 'in' && tr.t >= tr.duration) {
      tr.active = false;
      tr.t = 0;
    }
  }

  // 0 = clear, 1 = full black wipe. Used by the renderer.
  transitionProgress() {
    const tr = this.transition;
    if (!tr.active) return 0;
    const k = Math.min(1, tr.t / Math.max(0.01, tr.duration));
    return tr.phase === 'out' ? k : 1 - k;
  }

  // ---------- queries used by the renderer and debug state ----------

  worldCleared(world) {
    const p = this.progress;
    return Boolean(p && world && p.beatenBosses.includes(world.bossId));
  }

  sisterUnlocked(id) {
    const p = this.progress;
    return Boolean(p && p.unlockedSisters.includes(id));
  }

  gemCollected(gemId) {
    const p = this.progress;
    return Boolean(p && p.gems.includes(gemId));
  }

  gemsCollected() {
    return this.progress?.gems?.length ?? 0;
  }

  get sistersNeeded() {
    return (this.worlds.finalBoss?.sealedBy ?? []).length;
  }

  sistersFreed() {
    return (this.worlds.finalBoss?.sealedBy ?? []).filter((id) => this.sisterUnlocked(id)).length;
  }

  finalUnlocked() {
    const sealed = this.worlds.finalBoss?.sealedBy ?? [];
    if (sealed.length === 0) return false;
    return sealed.every((id) => this.sisterUnlocked(id));
  }

  // Step 8D: the final boss stage is stored on the finalBoss card data.
  finalLevel() {
    return this.worlds.finalBoss?.level ?? null;
  }

  finalCleared() {
    const p = this.progress;
    return Boolean(p && (p.completed || p.beatenBosses.includes(this.worlds.finalBoss?.id ?? 'final-boss')));
  }

  selectedWorld() {
    const index = this.selectCursor.row * 2 + this.selectCursor.col;
    return this.worlds.worlds?.[index] ?? null;
  }

  selectTarget() {
    const index = this.selectCursor.row * 2 + this.selectCursor.col;
    const worldsList = this.worlds.worlds ?? [];
    if (index < worldsList.length) return { kind: 'world', world: worldsList[index], index };
    return { kind: 'final', finalBoss: this.worlds.finalBoss, index };
  }

  // ---------- per-tick update ----------

  // Runs every tick, on menu screens and during gameplay. During a
  // transition only the wipe advances.
  update(dt, input) {
    this.time += dt;
    if (this.messageTimer > 0) {
      this.messageTimer = Math.max(0, this.messageTimer - dt);
      if (this.messageTimer === 0) this.message = null;
    }
    this.updateTransition(dt);
    if (this.transition.active || !this.isMenuScreen()) return;

    if (this.screen === 'title') this.updateTitle(input);
    else if (this.screen === 'intro') this.updateIntro(input);
    else if (this.screen === 'select') this.updateSelect(input);
    else if (this.screen === 'levels') this.updateLevels(input);
    else if (this.screen === 'files') this.updateFiles(input);
    else if (this.screen === 'options') this.updateOptions(input);
    else if (this.screen === 'howto') this.updateHowto(input);
    else if (this.screen === 'ending') this.updateEnding(input);
    else if (this.screen === 'credits') this.updateCredits(dt, input);
  }

  // ---------- title ----------

  updateTitle(input) {
    const n = this.titleItems.length;
    if (input.wasPressed('up')) {
      this.titleCursor = (this.titleCursor - 1 + n) % n;
      this.sfx.play('menuMove');
    }
    if (input.wasPressed('down')) {
      this.titleCursor = (this.titleCursor + 1) % n;
      this.sfx.play('menuMove');
    }
    if (!input.wasPressed('confirm')) return;
    const item = this.titleItems[this.titleCursor];
    if (!item) return;
    if (!item.enabled) {
      this.sfx.play('locked');
      this.setMessage(this.menus.title?.disabledNote?.[item.id] ?? 'NOT AVAILABLE YET', 'warn');
      return;
    }
    this.sfx.play('menuConfirm');
    if (item.id === 'continue') {
      this.goTo('select', {
        onMid: () => {
          this.loadCurrentSlotIntoGame();
          this.setMessage('CHOOSE A WORLD', 'info', 2.6);
        }
      });
    } else if (item.id === 'new') {
      this.openFiles('new', 'title');
    } else if (item.id === 'files') {
      this.openFiles('load', 'title');
    } else if (item.id === 'options') {
      this.openOptions('title');
    } else if (item.id === 'howto') {
      this.openHowto('title');
    }
  }

  loadCurrentSlotIntoGame() {
    let slot = this.save.currentProgress();
    if (!slot) {
      const found = this.save.findLastUsed();
      if (found != null) {
        this.save.setCurrentSlot(found);
        slot = this.save.currentProgress();
      }
    }
    if (slot) this.save.adoptSettings(slot.settings);
    this.host.applyOptions();
    this.host.applyProgressToCharacters();
  }

  // ---------- intro ----------

  updateIntro(input) {
    const slides = this.menus.intro?.slides ?? [];
    if (input.wasPressed('cancel')) {
      this.sfx.play('menuCancel');
      this.finishIntro();
      return;
    }
    if (input.wasPressed('confirm')) {
      this.sfx.play('menuConfirm');
      this.introIndex += 1;
      if (this.introIndex >= slides.length) this.finishIntro();
    }
  }

  finishIntro() {
    this.goTo('select', {
      onMid: () => {
        this.selectCursor = { col: 0, row: 0 };
        this.buildTitle();
        this.setMessage('CHOOSE A WORLD', 'info', 2.8);
      }
    });
  }

  // ---------- stage select ----------

  updateSelect(input) {
    let moved = false;
    if (input.wasPressed('left') && this.selectCursor.col > 0) { this.selectCursor.col -= 1; moved = true; }
    if (input.wasPressed('right') && this.selectCursor.col < 1) { this.selectCursor.col += 1; moved = true; }
    if (input.wasPressed('up') && this.selectCursor.row > 0) { this.selectCursor.row -= 1; moved = true; }
    if (input.wasPressed('down') && this.selectCursor.row < 1) { this.selectCursor.row += 1; moved = true; }
    if (moved) {
      this.sfx.play('menuMove');
      this.message = null;
    }

    if (input.wasPressed('cancel')) {
      this.sfx.play('menuCancel');
      this.goTo('title', {
        onMid: () => {
          this.buildTitle();
        }
      });
      return;
    }
    if (input.wasPressed('switch')) {
      this.sfx.play('menuConfirm');
      this.openFiles('save', 'select');
      return;
    }
    if (input.wasPressed('options')) {
      this.sfx.play('menuConfirm');
      this.openOptions('select');
      return;
    }
    if (input.wasPressed('confirm')) this.activateSelectTarget();
  }

  activateSelectTarget() {
    const target = this.selectTarget();
    if (target.kind === 'world') {
      const world = target.world;
      const levels = world.levels ?? [];
      if (levels.length === 0) {
        this.sfx.play('locked');
        this.setMessage(world.comingSoon ?? 'THIS WORLD IS NOT BUILT YET', 'warn', 2.6);
        return;
      }
      this.sfx.play('menuConfirm');
      // Step 8A: a built world opens its own level list.
      this.openLevels(world);
      return;
    }
    // Final boss card: opens only when Lumi, Cinder, and Posey are all free.
    if (!this.finalUnlocked()) {
      this.sfx.play('locked');
      this.setMessage(this.menus.select?.finalLocked ?? 'LOCKED - FREE ALL 3 SISTERS', 'warn', 2.6);
      return;
    }
    const fb = this.worlds.finalBoss;
    const level = this.finalLevel();
    if (!fb || !level?.levelData) {
      this.sfx.play('locked');
      this.setMessage(fb?.comingSoon ?? 'FINAL BATTLE NOT LOADED', 'warn', 2.6);
      return;
    }
    this.sfx.play('menuConfirm');
    this.startLevel({ id: fb.id ?? 'final-boss', name: fb.name ?? 'FINAL BOSS', levels: [level] }, level);
  }

  // ---------- level select (Step 8A) ----------

  levelsWorld() {
    return (this.worlds.worlds ?? []).find((w) => w.id === this.levelsWorldId) ?? null;
  }

  levelsList() {
    return this.levelsWorld()?.levels ?? [];
  }

  levelCleared(levelId) {
    const p = this.progress;
    return Boolean(p && levelId && p.clearedLevels.includes(levelId));
  }

  openLevels(world) {
    this.levelsWorldId = world.id;
    this.goTo('levels', {
      music: this.screenMusic('levels') ?? 'select',
      onMid: () => {
        const levels = world.levels ?? [];
        // Start on the first level that is not yet cleared (or the first one).
        const firstOpen = levels.findIndex((l) => !l.test && !this.levelCleared(l.id));
        this.levelCursor = firstOpen >= 0 ? firstOpen : 0;
        this.message = null;
      }
    });
  }

  updateLevels(input) {
    const world = this.levelsWorld();
    const levels = world?.levels ?? [];
    const n = levels.length;
    if (n === 0) {
      this.goTo('select', { onMid: () => {} });
      return;
    }
    if (input.wasPressed('up')) {
      this.levelCursor = (this.levelCursor - 1 + n) % n;
      this.sfx.play('menuMove');
    }
    if (input.wasPressed('down')) {
      this.levelCursor = (this.levelCursor + 1) % n;
      this.sfx.play('menuMove');
    }
    if (input.wasPressed('cancel')) {
      this.sfx.play('menuCancel');
      this.goTo('select', {
        onMid: () => {
          this.message = null;
        }
      });
      return;
    }
    if (input.wasPressed('confirm')) {
      const level = levels[this.levelCursor];
      if (!level) return;
      this.startLevel(world, level);
    }
  }

  startLevel(world, level) {
    this.sfx.play('menuConfirm');
    this.activeWorldId = world.id;
    this.activeLevel = level;
    this.goTo('stage', {
      music: null,
      onMid: () => {
        this.message = null;
        this.host.startStage(world, level);
      }
    });
  }

  // ---------- save / load files ----------

  openFiles(mode, returnScreen) {
    this.filesMode = mode;
    this.filesReturn = returnScreen;
    this.fileCursor = this.save.currentSlot ?? 0;
    this.pendingOverwrite = null;
    this.goTo('files', {
      music: this.screenMusic('files') ?? 'select',
      onMid: () => {
        this.fileCursor = Math.max(0, Math.min(this.save.slotCount - 1, this.save.currentSlot ?? 0));
        this.pendingOverwrite = null;
        this.message = null;
      }
    });
  }

  updateFiles(input) {
    const texts = this.menus.files ?? {};
    const n = this.save.slotCount;
    if (input.wasPressed('up')) {
      this.fileCursor = (this.fileCursor - 1 + n) % n;
      this.pendingOverwrite = null;
      this.sfx.play('menuMove');
    }
    if (input.wasPressed('down')) {
      this.fileCursor = (this.fileCursor + 1) % n;
      this.pendingOverwrite = null;
      this.sfx.play('menuMove');
    }
    if (input.wasPressed('cancel')) {
      this.sfx.play('menuCancel');
      this.goTo(this.filesReturn, {
        onMid: () => {
          this.pendingOverwrite = null;
          this.buildTitle();
          this.message = null;
        }
      });
      return;
    }
    if (input.wasPressed('confirm')) this.activateFile(this.fileCursor);
  }

  activateFile(index) {
    const texts = this.menus.files ?? {};
    const slot = this.save.getSlot(index);
    const mode = this.filesMode;

    if (mode === 'load') {
      if (!slot) {
        this.sfx.play('locked');
        this.setMessage(texts.noFile ?? 'THIS FILE IS EMPTY', 'warn');
        return;
      }
      this.sfx.play('menuConfirm');
      this.save.setCurrentSlot(index);
      this.save.adoptSettings(slot.settings);
      this.goTo('select', {
        onMid: () => {
          this.host.applyOptions();
          this.host.applyProgressToCharacters();
          this.selectCursor = { col: 0, row: 0 };
          this.setMessage(`${texts.loaded ?? 'LOADED FILE'} ${index + 1}`, 'ok', 2.4);
        }
      });
      return;
    }

    if (mode === 'new') {
      if (slot && this.pendingOverwrite !== index) {
        this.pendingOverwrite = index;
        this.sfx.play('locked');
        this.setMessage(`${texts.overwrite ?? 'PRESS J AGAIN TO OVERWRITE FILE'} ${index + 1}`, 'warn', 3);
        return;
      }
      this.pendingOverwrite = null;
      const progress = this.save.newProgress();
      this.save.writeSlot(index, progress);
      this.save.adoptSettings(progress.settings);
      this.sfx.play('menuConfirm');
      this.introIndex = 0;
      this.goTo('intro', {
        music: 'title',
        onMid: () => {
          this.host.applyOptions();
          this.host.applyProgressToCharacters();
        }
      });
      return;
    }

    // Save mode: copy the active progress into the chosen file.
    const progress = this.progress;
    if (!progress) {
      this.sfx.play('locked');
      this.setMessage('NO ACTIVE GAME TO SAVE - START A NEW GAME', 'warn');
      return;
    }
    const isCurrent = this.save.currentSlot === index;
    if (slot && !isCurrent && this.pendingOverwrite !== index) {
      this.pendingOverwrite = index;
      this.sfx.play('locked');
      this.setMessage(`${texts.overwrite ?? 'PRESS J AGAIN TO OVERWRITE FILE'} ${index + 1}`, 'warn', 3);
      return;
    }
    this.pendingOverwrite = null;
    this.save.writeSlot(index, progress);
    this.sfx.play('save');
    this.setMessage(`${texts.saved ?? 'SAVED TO FILE'} ${index + 1}`, 'ok', 2.2);
    this.buildTitle();
  }

  // ---------- options ----------

  openOptions(returnScreen) {
    this.optionsReturn = returnScreen;
    this.optionRow = 0;
    this.goTo('options', {
      music: this.screenMusic('options') ?? 'select',
      onMid: () => {
        this.optionRow = 0;
        this.message = null;
      }
    });
  }

  updateOptions(input) {
    const rows = OPTION_ROWS;
    if (input.wasPressed('cancel') || input.wasPressed('options')) {
      this.sfx.play('menuCancel');
      this.goTo(this.optionsReturn, {
        onMid: () => {
          this.buildTitle();
          this.message = null;
        }
      });
      return;
    }
    if (input.wasPressed('up')) {
      this.optionRow = (this.optionRow - 1 + rows.length) % rows.length;
      this.sfx.play('menuMove');
    }
    if (input.wasPressed('down')) {
      this.optionRow = (this.optionRow + 1) % rows.length;
      this.sfx.play('menuMove');
    }
    let dir = 0;
    if (input.wasPressed('left')) dir = -1;
    else if (input.wasPressed('right')) dir = 1;
    if (dir === 0) return;

    const row = rows[this.optionRow];
    let changed = false;
    if (row === 'music') changed = this.save.stepVolume('musicVolume', dir);
    else if (row === 'sfx') changed = this.save.stepVolume('sfxVolume', dir);
    else if (row === 'map') changed = this.save.toggleMazeMap();
    else changed = this.save.cycleScale(dir);
    if (changed) {
      this.host.applyOptions();
      this.sfx.play(row === 'sfx' || row === 'map' ? 'menuMove' : 'menuConfirm');
    } else {
      this.sfx.play('locked');
    }
  }

  // ---------- how to play ----------

  openHowto(returnScreen) {
    this.howtoReturn = returnScreen;
    this.goTo('howto', {
      onMid: () => {
        this.howtoPage = 0;
        this.message = null;
      }
    });
  }

  howtoPages() {
    return this.menus.howto?.pages ?? [];
  }

  // A/D (or left/right) turns the pages, J/Space/A goes on, K/B goes back.
  updateHowto(input) {
    const total = Math.max(1, this.howtoPages().length);
    const close = () => {
      this.goTo(this.howtoReturn, {
        onMid: () => {
          this.buildTitle();
          this.message = null;
        }
      });
    };
    if (input.wasPressed('cancel')) {
      this.sfx.play('menuCancel');
      close();
      return;
    }
    if (input.wasPressed('confirm')) {
      this.sfx.play('menuConfirm');
      if (this.howtoPage + 1 >= total) close();
      else this.howtoPage += 1;
      return;
    }
    let page = this.howtoPage;
    if (input.wasPressed('left')) page = Math.max(0, page - 1);
    else if (input.wasPressed('right')) page = Math.min(total - 1, page + 1);
    if (page !== this.howtoPage) {
      this.howtoPage = page;
      this.sfx.play('menuMove');
    }
  }

  // ---------- ending and credits ----------

  // Step 9A: at the start of the ending the current music fades out fully,
  // then the ending track fades in.
  startEnding() {
    this.endingIndex = 0;
    this.music.play(this.screenMusic('ending') ?? 'ending', {
      afterFade: Number(this.music.cfg?.endingFadeOutSeconds ?? 0.8)
    });
    this.goTo('ending', {
      music: null,
      onMid: () => {
        this.endingIndex = 0;
        this.message = null;
      }
    });
  }

  updateEnding(input) {
    const slides = this.menus.ending?.slides ?? [];
    if (input.wasPressed('cancel')) {
      this.sfx.play('menuCancel');
      this.beginCredits();
      return;
    }
    if (input.wasPressed('confirm')) {
      this.sfx.play('menuConfirm');
      this.endingIndex += 1;
      // Step 9B: the slide with the rainbow gem art plays the gem count cue.
      if (slides[this.endingIndex]?.art === 'gems') this.sfx.play('gemCount');
      if (this.endingIndex >= slides.length) this.beginCredits();
    }
  }

  beginCredits() {
    this.goTo('credits', {
      music: this.screenMusic('credits') ?? 'credits',
      onMid: () => {
        this.creditsScroll = 0;
        this.message = null;
      }
    });
  }

  creditsLength() {
    const lines = this.menus.credits?.lines ?? [];
    return lines.length * 13 + 300;
  }

  updateCredits(dt, input) {
    const speedCfg = Number(this.cfg.creditsSpeed ?? 14);
    const boost = input.isDown('confirm') ? Number(this.cfg.creditsFastMultiplier ?? 4) : 1;
    this.creditsScroll += dt * speedCfg * boost;
    if (input.wasPressed('cancel') || this.creditsScroll >= this.creditsLength()) {
      this.sfx.play('menuConfirm');
      this.goTo('title', {
        onMid: () => {
          this.creditsScroll = 0;
          this.buildTitle();
          this.setMessage('THANK YOU FOR PLAYING', 'ok', 2.6);
        }
      });
    }
  }

  // ---------- gameplay events called by Game ----------

  recordBossDefeated({ bossId, sister = null, levelId = null, worldId = null }) {
    if (!bossId) return false;
    let progress = this.progress;
    if (!progress) {
      progress = this.save.newProgress();
      this.save.writeSlot(0, progress);
    }
    const changed = this.save.addBeatenBoss(progress, bossId, { sister, levelId });
    this.save.writeSlot(this.save.currentSlot ?? 0, progress);
    this.lastRecordedBoss = { bossId, sister, levelId, worldId };
    this.host.applyProgressToCharacters();
    this.buildTitle();
    return changed;
  }

  recordLevelCleared(levelId) {
    const progress = this.progress;
    if (!progress || !levelId) return false;
    const changed = this.save.addClearedLevel(progress, levelId);
    if (changed) this.save.writeSlot(this.save.currentSlot ?? 0, progress);
    return changed;
  }

  // Step 8A: collect a world's rainbow gem. The save file keeps the gem, so
  // every other secret pedestal for the same gem stays empty.
  recordGem(gemId) {
    if (!gemId) return false;
    let progress = this.progress;
    if (!progress) {
      progress = this.save.newProgress();
      this.save.writeSlot(0, progress);
    }
    const changed = this.save.setGem(progress, gemId, true);
    if (changed) this.save.writeSlot(this.save.currentSlot ?? 0, progress);
    this.host.applyProgressToCharacters();
    if (changed) {
      this.sfx.play('gem');
      this.setMessage('RAINBOW GEM FOUND', 'ok', 2.4);
      this.buildTitle();
    }
    return changed;
  }

  // Step 9A: the gameplay music fades out fully, then the tense game over
  // loop fades in.
  onGameOver() {
    this.gameoverShown = true;
    this.gameoverCursor = 0;
    this.music.play(this.screenMusic('gameover') ?? 'gameover', {
      afterFade: Number(this.music.cfg?.gameoverFadeOutSeconds ?? 0.7)
    });
    this.sfx.play('gameOver');
  }

  // Game over menu: CONTINUE (3 lives, last checkpoint) or STAGE SELECT.
  // R retries the whole stage. Called by Game while stage.status is 'gameover'.
  updateGameOver(dt, input, host) {
    const items = this.menus.gameover?.items ?? ['CONTINUE', 'STAGE SELECT'];
    if (input.wasPressed('reset')) {
      host.retryStage();
      return;
    }
    if (input.wasPressed('up')) {
      this.gameoverCursor = (this.gameoverCursor - 1 + items.length) % items.length;
      this.sfx.play('menuMove');
    }
    if (input.wasPressed('down')) {
      this.gameoverCursor = (this.gameoverCursor + 1) % items.length;
      this.sfx.play('menuMove');
    }
    if (input.wasPressed('confirm')) {
      this.sfx.play('menuConfirm');
      if (this.gameoverCursor === 0) host.continueAfterGameOver();
      else this.exitToSelectFromStage();
    } else if (input.wasPressed('cancel')) {
      this.sfx.play('menuCancel');
      this.exitToSelectFromStage();
    }
  }

  // Step 9A: at stage clear the stage or boss track fades out, then the
  // short stage clear jingle plays once (it does not loop).
  onStageClear() {
    this.clearHandled = true;
    this.sfx.play('stageClear');
    this.music.play(this.screenMusic('stageClear') ?? 'stage-clear', {
      afterFade: Number(this.music.cfg?.stageClearFadeOutSeconds ?? 0.5),
      fadeIn: 0.15
    });
    if (this.activeLevel?.id) this.recordLevelCleared(this.activeLevel.id);
  }

  leaveClearToSelect() {
    this.goTo('select', {
      music: this.screenMusic('select') ?? 'select',
      onMid: () => {
        this.clearHandled = false;
        this.gameoverShown = false;
        this.buildTitle();
        this.host.applyProgressToCharacters();
        this.setMessage(null);
      }
    });
  }

  // Leave the stage (after game over, stage clear, or pause) for stage select.
  exitToSelectFromStage() {
    if (this.transition.active) return false;
    return this.goTo('select', {
      music: this.screenMusic('select') ?? 'select',
      onMid: () => {
        this.gameoverShown = false;
        this.clearHandled = false;
        this.buildTitle();
        this.host.applyProgressToCharacters();
        this.setMessage(null);
      }
    });
  }

  // ---------- debug bridge helpers (no transitions) ----------

  debugGo(screen) {
    this.transition.active = false;
    this.message = null;
    this.messageTimer = 0;
    if (screen === 'files') {
      this.filesMode = 'load';
      this.filesReturn = 'title';
      this.fileCursor = Math.max(0, this.save.currentSlot ?? 0);
    }
    if (screen === 'credits') this.creditsScroll = 0;
    if (screen === 'ending') this.endingIndex = 0;
    if (screen === 'intro') this.introIndex = 0;
    if (screen === 'options') this.optionRow = 0;
    if (screen === 'howto') {
      this.howtoPage = 0;
      this.howtoReturn = 'title';
    }
    if (screen === 'levels') {
      if (!this.levelsWorld()) {
        this.levelsWorldId = (this.worlds.worlds ?? []).find((w) => (w.levels ?? []).length > 0)?.id ?? null;
      }
      const n = this.levelsList().length;
      this.levelCursor = Math.max(0, Math.min(Math.max(0, n - 1), this.levelCursor));
    }
    this.screen = screen;
    this.buildTitle();
    this.music.play(this.screenMusic(screen) ?? 'title');
    if (screen !== 'stage') this.host.applyProgressToCharacters();
    return this.debugState();
  }

  debugNewGame(slot = 0, { skipIntro = true } = {}) {
    const progress = this.save.newProgress();
    this.save.writeSlot(slot, progress);
    this.save.adoptSettings(progress.settings);
    this.host.applyOptions();
    this.host.applyProgressToCharacters();
    this.transition.active = false;
    this.introIndex = 0;
    this.selectCursor = { col: 0, row: 0 };
    this.message = null;
    this.messageTimer = 0;
    this.screen = skipIntro ? 'select' : 'intro';
    this.buildTitle();
    this.music.play(this.screen === 'select' ? (this.screenMusic('select') ?? 'select') : (this.screenMusic('title') ?? 'title'));
    return this.debugState();
  }

  debugBeatBoss(bossId) {
    let progress = this.progress;
    if (!progress) {
      progress = this.save.newProgress();
      this.save.writeSlot(0, progress);
    }
    const world = (this.worlds.worlds ?? []).find((w) => w.bossId === bossId) ?? null;
    const isFinal = bossId === (this.worlds.finalBoss?.id ?? 'final-boss');
    const sister = world?.sister ?? null;
    const levelId = world?.levels?.[0]?.id ?? (isFinal ? this.finalLevel()?.id ?? null : null);
    this.save.addBeatenBoss(progress, bossId, { sister, levelId });
    if (isFinal) this.save.markComplete(progress);
    this.save.writeSlot(this.save.currentSlot ?? 0, progress);
    this.lastRecordedBoss = { bossId, sister, levelId, worldId: world?.id ?? null, debug: true };
    this.host.applyProgressToCharacters();
    this.buildTitle();
    return this.debugState();
  }

  // Jump straight into a level by id (no transition). Used by the test bridge.
  debugStartLevel(levelId) {
    let world = (this.worlds.worlds ?? []).find((w) => (w.levels ?? []).some((l) => l.id === levelId));
    let level = world ? world.levels.find((l) => l.id === levelId) : null;
    // Step 8D: the final boss stage lives on the finalBoss card, not in a world.
    if (!world) {
      const fb = this.worlds.finalBoss;
      if (fb?.level && fb.level.id === levelId) {
        level = fb.level;
        world = { id: fb.id ?? 'final-boss', name: fb.name ?? 'FINAL BOSS', levels: [level] };
      }
    }
    if (!world || !level) return this.debugState();
    this.transition.active = false;
    this.screen = 'stage';
    this.message = null;
    this.activeWorldId = world.id;
    this.activeLevel = level;
    this.host.startStage(world, level);
    return this.debugState();
  }

  debugSetGem(gemId, have = true) {
    let progress = this.progress;
    if (!progress) {
      progress = this.save.newProgress();
      this.save.writeSlot(0, progress);
    }
    const changed = this.save.setGem(progress, gemId, have);
    if (changed) this.save.writeSlot(this.save.currentSlot ?? 0, progress);
    this.host.applyProgressToCharacters();
    if (changed) this.sfx.play('gem');
    return this.debugState();
  }

  debugErase() {
    this.save.eraseAll();
    this.transition.active = false;
    this.screen = 'title';
    this.titleCursor = 0;
    this.buildTitle();
    this.host.applyProgressToCharacters();
    this.music.play(this.screenMusic('title') ?? 'title');
    return this.debugState();
  }

  // ---------- debug state ----------

  debugState() {
    const tr = this.transition;
    const p = this.progress;
    return {
      screen: this.screen,
      modeLabel: this.modeLabel(),
      isMenu: this.isMenuScreen(),
      time: +this.time.toFixed(2),
      transition: { active: tr.active, phase: tr.phase, to: tr.to, progress: +this.transitionProgress().toFixed(2) },
      message: this.message,
      messageKind: this.messageKind,
      titleItems: this.titleItems.map((item) => ({ ...item })),
      titleCursor: this.titleCursor,
      titleSelected: this.titleItems[this.titleCursor]?.id ?? null,
      introIndex: this.introIndex,
      introTotal: this.menus.intro?.slides?.length ?? 0,
      selectCursor: { ...this.selectCursor },
      selectTarget: this.selectTarget().kind === 'world'
        ? { kind: 'world', id: this.selectTarget().world.id }
        : { kind: 'final', id: this.worlds.finalBoss?.id ?? 'final-boss' },
      levelsWorldId: this.levelsWorldId,
      levelCursor: this.levelCursor,
      levels: this.levelsList().map((l) => ({
        id: l.id,
        name: l.name ?? null,
        test: Boolean(l.test),
        cleared: this.levelCleared(l.id)
      })),
      activeWorldId: this.activeWorldId,
      activeLevelId: this.activeLevel?.id ?? null,
      activeLevelName: this.activeLevel?.name ?? null,
      finalUnlocked: this.finalUnlocked(),
      finalCleared: this.finalCleared(),
      finalLevelId: this.finalLevel()?.id ?? null,
      completed: Boolean(p?.completed),
      sistersFreed: this.sistersFreed(),
      sistersNeeded: (this.worlds.finalBoss?.sealedBy ?? []).length,
      gemsCollected: this.gemsCollected(),
      gemsTotal: this.save.gemIds.length,
      worldsCleared: (this.worlds.worlds ?? []).filter((w) => this.worldCleared(w)).length,
      files: {
        mode: this.filesMode,
        returnScreen: this.filesReturn,
        cursor: this.fileCursor,
        pendingOverwrite: this.pendingOverwrite
      },
      options: {
        row: this.optionRow,
        returnScreen: this.optionsReturn,
        musicVolume: this.save.options.musicVolume,
        sfxVolume: this.save.options.sfxVolume,
        pixelScale: this.save.options.pixelScale
      },
      howto: {
        page: this.howtoPage,
        total: Math.max(1, this.howtoPages().length),
        returnScreen: this.howtoReturn
      },
      endingIndex: this.endingIndex,
      endingTotal: this.menus.ending?.slides?.length ?? 0,
      creditsScroll: +this.creditsScroll.toFixed(1),
      creditsLength: this.creditsLength(),
      gameoverCursor: this.gameoverCursor,
      gameoverShown: this.gameoverShown,
      clearHandled: this.clearHandled,
      lastRecordedBoss: this.lastRecordedBoss,
      progress: p ? {
        clearedLevels: [...p.clearedLevels],
        beatenBosses: [...p.beatenBosses],
        unlockedSisters: [...p.unlockedSisters],
        gems: [...p.gems],
        completed: Boolean(p.completed),
        completedAt: p.completedAt ?? null,
        settings: { ...p.settings }
      } : null
    };
  }
}
