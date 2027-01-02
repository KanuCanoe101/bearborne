import { Input } from './core/input.js';
import { AssetStore } from './core/assets.js';
import { fitCanvas } from './core/display.js';
import { loadSectionLevel } from './world/level-loader.js';
import { Game } from './game.js';

// Only the actions used so far are loaded now. Other actions stay in
// data/animations.json and load on demand in later steps.
const STEP_ACTIONS = [
  'idle-front', 'walk', 'run', 'jump', 'land', 'climb', 'wall-slide',
  'wall-slide-shoot-up-45', 'wall-slide-shoot-straight',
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
      settings, animations, bosses, weapons, characters, barriers, weaknessTable,
      worlds, menus, music, sfx, pixelFont
    ] = await Promise.all([
      loadJson('data/settings.json'),
      loadJson('data/animations.json'),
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
    const level = levelBank.values().next().value;

    const assets = new AssetStore(animations);
    // Load all four copied bear packs for the shared character system.
    await assets.preloadBears(animations.bears, STEP_ACTIONS);

    const canvas = document.getElementById('game');
    const titleDownload = document.getElementById('title-download');
    canvas.width = settings.screen.width;
    canvas.height = settings.screen.height;

    const input = new Input(settings.controls);
    const game = new Game({
      canvas, input, settings, animations, level, assets,
      bosses, weapons, characters, barriers, weaknessTable,
      worlds, menus, music, sfx, pixelFont, levelBank
    });

    function applyFit() {
      fitCanvas(canvas, settings);
    }

    function onResize() {
      applyFit();
      requestAnimationFrame(applyFit);
    }

    // The options screen changes the pixel scale; refit the canvas right away.
    game.onOptionsChange = () => {
      applyFit();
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
    let titleDownloadShown = false;

    function frame(now) {
      const elapsed = Math.min((now - last) / 1000, 0.1);
      last = now;
      input.pollGamepads();
      accumulator += elapsed;
      let steps = 0;
      while (accumulator >= game.step && steps < 12) {
        game.update(game.step);
        accumulator -= game.step;
        steps++;
      }
      if (steps === 12) accumulator = 0;
      game.render();
      const showTitleDownload = game.flow?.screen === 'title' && !game.flow.transition?.active;
      if (showTitleDownload !== titleDownloadShown) {
        titleDownloadShown = showTitleDownload;
        titleDownload.classList.toggle('hidden', !showTitleDownload);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    showError(error);
  }
}

boot();
