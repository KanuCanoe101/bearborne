import { Input } from './core/input.js';
import { AssetStore } from './core/assets.js';
import { fitCanvas } from './core/display.js';
import { loadSectionLevel } from './world/level-loader.js';
import { Game } from './game.js';

// Only the actions used so far are loaded now. Other actions stay in
// data/animations.json and load on demand in later steps.
const STEP_ACTIONS = [
  'idle-front', 'walk', 'run', 'jump', 'land', 'climb', 'wall-slide',
  'roll', 'duck', 'hurt', 'shield',
  'shoot-forward', 'shoot-up', 'shoot-45',
  'walk-shoot-forward', 'walk-shoot-up', 'walk-shoot-45',
  'run-shoot-forward', 'run-shoot-up', 'run-shoot-45',
  'jump-shoot-forward', 'jump-shoot-up', 'jump-shoot-45'
];

async function loadJson(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  return response.json();
}

function showError(error) {
  const overlay = document.getElementById('loading');
  overlay.classList.add('error');
  overlay.innerHTML = '<p><strong>Could not start the stage.</strong></p><p class="error-detail"></p>';
  overlay.querySelector('.error-detail').textContent = error.message;
}

async function boot() {
  const loading = document.getElementById('loading');
  try {
    const [
      settings, animations, rawLevel, bosses, weapons, characters, barriers, weaknessTable,
      worlds, menus, music, sfx, pixelFont
    ] = await Promise.all([
      loadJson('data/settings.json'),
      loadJson('data/animations.json'),
      loadJson('data/test-level.json'),
      loadJson('data/bosses.json'),
      loadJson('data/weapons.json'),
      loadJson('data/characters.json'),
      loadJson('data/barriers.json'),
      loadJson('data/weakness-table.json'),
      loadJson('data/worlds.json'),
      loadJson('data/menus.json'),
      loadJson('data/music.json'),
      loadJson('data/sfx.json'),
      loadJson('data/pixel-font.json')
    ]);
    const level = loadSectionLevel(rawLevel, settings.camera, settings.room);

    // Step 8A: preload every world level listed in worlds.json into a bank so
    // stage select can enter any level without loading mid-game.
    const levelPaths = [];
    for (const w of worlds.worlds ?? []) {
      for (const lv of w.levels ?? []) {
        if (lv.levelData && !levelPaths.includes(lv.levelData)) levelPaths.push(lv.levelData);
      }
    }
    // Step 8D: the final boss stage is listed on the finalBoss card data.
    const finalLevel = worlds.finalBoss?.level;
    if (finalLevel?.levelData && !levelPaths.includes(finalLevel.levelData)) levelPaths.push(finalLevel.levelData);
    const rawWorldLevels = await Promise.all(levelPaths.map((p) => loadJson(p)));
    const levelBank = new Map(levelPaths.map((p, i) => [p, loadSectionLevel(rawWorldLevels[i], settings.camera, settings.room)]));

    const assets = new AssetStore(animations);
    // Load all four copied bear packs for the shared character system.
    await assets.preloadBears(animations.bears, STEP_ACTIONS);

    const canvas = document.getElementById('game');
    canvas.width = settings.screen.width;
    canvas.height = settings.screen.height;

    const input = new Input(settings.controls);
    const game = new Game({
      canvas, input, settings, animations, level, assets,
      bosses, weapons, characters, barriers, weaknessTable,
      worlds, menus, music, sfx, pixelFont, levelBank
    });

    // Step 6 test unlock flag: on = all three sisters playable; off = locked.
    const testUnlockEl = document.getElementById('test-unlock');
    function setTestUnlock(value) {
      const result = game.setTestUnlock(value);
      if (testUnlockEl) testUnlockEl.checked = result.testUnlockAll;
      return result;
    }
    if (testUnlockEl) {
      testUnlockEl.checked = game.characters.testUnlockAll;
      testUnlockEl.addEventListener('change', () => setTestUnlock(testUnlockEl.checked));
    }

    // Step 7 test tools: mark the unbuilt worlds' bosses beaten, toggle the
    // rainbow gems, preview the ending, or erase all save files.
    const toolEls = {
      ending: document.getElementById('test-ending'),
      beatW2: document.getElementById('test-beat-w2'),
      beatW3: document.getElementById('test-beat-w3'),
      gem1: document.getElementById('test-gem-w1'),
      gem2: document.getElementById('test-gem-w2'),
      gem3: document.getElementById('test-gem-w3'),
      erase: document.getElementById('test-clear-save')
    };
    const gemIds = { gem1: 'w1', gem2: 'w2', gem3: 'w3' };
    function ensureProgress() {
      if (!game.save.currentProgress()) game.flow.debugNewGame(0);
      return game.save.currentProgress();
    }
    function syncTool(el, prop, value) {
      if (el && el[prop] !== value) el[prop] = value;
    }
    function syncTestTools() {
      const p = game.save.currentProgress();
      const beaten = new Set(p?.beatenBosses ?? []);
      const gems = new Set(p?.gems ?? []);
      for (const key of Object.keys(gemIds)) syncTool(toolEls[key], 'checked', gems.has(gemIds[key]));
      syncTool(toolEls.beatW2, 'disabled', beaten.has('glacier-mammoth'));
      syncTool(toolEls.beatW3, 'disabled', beaten.has('miasma-mecha'));
      syncTool(toolEls.beatW2, 'textContent', beaten.has('glacier-mammoth') ? 'World 2 cleared' : 'Clear World 2 (test)');
      syncTool(toolEls.beatW3, 'disabled', beaten.has('miasma-mecha'));
      syncTool(toolEls.beatW3, 'textContent', beaten.has('miasma-mecha') ? 'World 3 cleared' : 'Clear World 3 (test)');
    }
    if (toolEls.ending) {
      toolEls.ending.addEventListener('click', () => {
        game.completeGame();
        game.render();
      });
    }
    if (toolEls.beatW2) {
      toolEls.beatW2.addEventListener('click', () => {
        ensureProgress();
        game.flow.debugBeatBoss('glacier-mammoth');
        game.render();
      });
    }
    if (toolEls.beatW3) {
      toolEls.beatW3.addEventListener('click', () => {
        ensureProgress();
        game.flow.debugBeatBoss('miasma-mecha');
        game.render();
      });
    }
    for (const key of Object.keys(gemIds)) {
      const el = toolEls[key];
      if (!el) continue;
      el.addEventListener('change', () => {
        ensureProgress();
        game.flow.debugSetGem(gemIds[key], el.checked);
        game.render();
      });
    }
    if (toolEls.erase) {
      toolEls.erase.addEventListener('click', () => {
        game.flow.debugErase();
        syncTestTools();
        game.render();
      });
    }

    const els = {
      mode: document.getElementById('status-mode'),
      anim: document.getElementById('status-anim'),
      pos: document.getElementById('status-pos'),
      cam: document.getElementById('status-cam'),
      camLabel: document.getElementById('status-cam-label'),
      view: document.getElementById('status-view')
    };

    let displayInfo;

    function setText(element, text) {
      if (element && element.textContent !== text) element.textContent = text;
    }

    function updateHud() {
      const p = game.player;
      const cam = game.camera;
      const meta = animations.actions[p.anim];
      setText(els.mode, game.modeLabel());
      setText(els.anim, `${p.anim} ${p.currentFrame() + 1}/${meta.frames}`);
      setText(els.pos, `${Math.round(p.x)}, ${Math.round(p.y)}`);
      const rowNote = cam.maxRow > 0 ? (cam.row > 0 ? ` ↑${cam.row}` : ' ↓0') : '';
      setText(els.camLabel, cam.roomMode ? 'ROOM' : 'SECTION');
      setText(els.cam, cam.roomMode
        ? `${cam.section + 1}/${cam.sectionCount} · ${cam.sectionName}`
        : `${cam.section + 1}/${cam.sectionCount}${rowNote} · ${cam.sectionName}`);
      const scaleText = displayInfo.integer
        ? `${displayInfo.scale}×`
        : `${displayInfo.scale.toFixed(2)}× fit`;
      const fixedNote = displayInfo.fixed
        ? (displayInfo.scale === displayInfo.requestedScale ? ' fixed' : ` (max ${displayInfo.maxScale}×)`)
        : '';
      setText(els.view, `${scaleText}${fixedNote} · ${displayInfo.cssW}×${displayInfo.cssH}`);
      syncTestTools();
    }

    function applyFit() {
      displayInfo = fitCanvas(canvas, settings);
      return displayInfo;
    }

    function onResize() {
      applyFit();
      requestAnimationFrame(applyFit);
    }

    // The options screen changes the pixel scale and audio volumes; refit the
    // canvas right away and refresh the status bar.
    game.onOptionsChange = () => {
      applyFit();
      if (typeof updateHud === 'function') updateHud();
    };

    applyFit();
    loading.classList.add('hidden');
    window.addEventListener('resize', onResize);
    requestAnimationFrame(() => {
      applyFit();
      canvas.focus({ preventScroll: true });
    });

    // Fixed-step updates; rendering follows the display refresh.
    let last = performance.now();
    let accumulator = 0;
    let frozenForTest = false;

    function frame(now) {
      const elapsed = Math.min((now - last) / 1000, 0.1);
      last = now;
      input.pollGamepads();
      if (!frozenForTest) {
        accumulator += elapsed;
        let steps = 0;
        while (accumulator >= game.step && steps < 12) {
          game.update(game.step);
          accumulator -= game.step;
          steps++;
        }
        if (steps === 12) accumulator = 0;
      }
      game.render();
      updateHud();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // Small debug bridge used for repeatable checks of movement, camera,
    // scaling, combat, and the Step 7 flow. It uses the same update paths.
    window.__bearGame = {
      // Direct access for deeper test probes (read-only use).
      game: () => game,
      state: () => game.debugState(),
      reset: () => {
        game.resetStage();
        game.render();
        return game.debugState();
      },
      advance: (seconds) => game.advanceForTest(seconds),
      teleport: (x, y) => {
        game.player.teleport(x, y);
        // Keep the boss-room camera locked when teleporting inside it, so
        // debug jumps behave like walking to that spot.
        const roomCam = game.bossSystem.inRoom ? game.bossSystem.room?.camera : null;
        if (roomCam) {
          game.rooms?.syncTo(game.player.centerX, game.player.centerY);
          game.camera.lockAt(roomCam.x, roomCam.section, roomCam.name);
        } else {
          game.rooms?.syncTo(game.player.centerX, game.player.centerY);
          game.camera.reset(game.player.centerX, game.player.centerY, game.rooms?.currentId ?? null);
        }
        game.render();
        return game.debugState();
      },
      setKey: (code, isDown) => input.setKey(code, isDown),
      clearKeys: () => input.clear(),
      freeze: (value) => {
        frozenForTest = Boolean(value);
        last = performance.now();
        accumulator = 0;
      },
      display: applyFit,
      setTestUnlock: (value) => {
        setTestUnlock(value);
        game.render();
        return game.debugState();
      },
      switchCharacter: (id) => {
        const ok = game.switchCharacter(id);
        game.render();
        return { ok, state: game.debugState() };
      },
      // Step 7 helpers: jump to a menu screen, start a fresh save, enter the
      // test stage, edit saved progress, or preview the ending.
      menu: (name) => {
        const state = game.flow.debugGo(name);
        game.render();
        return state;
      },
      newGame: (slot = 0, opts = {}) => {
        const state = game.flow.debugNewGame(slot, opts);
        game.render();
        return state;
      },
      startStage: (levelId = null) => {
        const worldList = game.worlds.worlds ?? [];
        let world = null;
        let level = null;
        for (const w of worldList) {
          const found = (w.levels ?? []).find((l) => l.id === (levelId ?? (w.levels ?? [])[0]?.id));
          if (found) { world = w; level = found; break; }
        }
        if (!world && !levelId && worldList[0]?.levels?.[0]) {
          world = worldList[0];
          level = world.levels[0];
        }
        if (!world || !level) return null;
        game.startStage(world, level);
        game.render();
        return game.debugState();
      },
      startLevel: (levelId) => {
        game.flow.transition.active = false;
        game.flow.debugStartLevel(levelId);
        game.render();
        return game.debugState();
      },
      beatBoss: (bossId) => {
        const state = game.flow.debugBeatBoss(bossId);
        game.render();
        return state;
      },
      setGem: (gemId, have = true) => {
        const state = game.flow.debugSetGem(gemId, have);
        game.render();
        return state;
      },
      eraseSaves: () => {
        const state = game.flow.debugErase();
        game.render();
        return state;
      },
      previewEnding: () => {
        game.completeGame();
        game.render();
        return game.debugState().flow;
      },
      setProgress: (patch = {}) => {
        if (!game.save.currentProgress()) game.flow.debugNewGame(0);
        const p = game.save.currentProgress();
        if (Array.isArray(patch.beatenBosses)) {
          for (const b of patch.beatenBosses) game.save.addBeatenBoss(p, b, {});
        }
        if (Array.isArray(patch.gems)) {
          for (const g of patch.gems) game.save.setGem(p, g, true);
        }
        game.save.writeSlot(game.save.currentSlot ?? 0, p);
        game.applyProgressToCharacters();
        game.flow.buildTitle();
        game.render();
        return game.debugState();
      },
      data: {
        level, settings, animations, bosses, weapons, characters, barriers,
        weaknessTable, worlds, menus, music, sfx, pixelFont
      }
    };
  } catch (error) {
    console.error(error);
    showError(error);
  }
}

boot();
