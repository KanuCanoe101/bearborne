// Deterministic 480x272 web reference renderer for Unity screenshot checks.
// Driven by tools/unity-shot-capture.js through query parameters. It builds the
// real browser Game and menu renderer with an in-memory save store, jumps to a
// screen with the flow debug helpers, fixes the menu clock and draws one frame.
import { AssetStore } from '../src/core/assets.js';
import { Input } from '../src/core/input.js';
import { loadSectionLevel } from '../src/world/level-loader.js';
import { Game } from '../src/game.js';

const STEP_ACTIONS = [
  'idle-front', 'walk', 'run', 'jump', 'land', 'climb', 'wall-slide',
  'walk-shoot-forward', 'roll', 'duck', 'hurt', 'shield',
  'shoot-forward', 'shoot-up', 'shoot-45'
];

async function loadJson(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  return response.json();
}

function memoryStorage() {
  const data = new Map();
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); }
  };
}

function clampInt(value, lo, hi) {
  const n = Number(value);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

function setClock(game, time) {
  game.flow.time = Number.isFinite(time) ? time : 0;
  if (game.stage && typeof game.stage.time === 'number') game.stage.time = 0;
}

function configure(game, params) {
  const screen = params.get('screen') ?? 'title';
  const t = Number(params.get('t') ?? '0');
  const flow = game.flow;

  if (screen === 'title') {
    flow.debugErase();
    flow.titleCursor = clampInt(params.get('cursor') ?? flow.titleCursor, 0, flow.titleItems.length - 1);
  } else if (screen === 'title-with-save') {
    flow.debugNewGame(0, { skipIntro: true });
    flow.debugGo('title');
    flow.titleCursor = clampInt(params.get('cursor') ?? 0, 0, flow.titleItems.length - 1);
  } else if (screen === 'options-before' || screen === 'options-scale') {
    flow.debugGo('options');
    flow.optionRow = clampInt(params.get('row') ?? (screen === 'options-scale' ? 2 : 0), 0, 3);
  } else if (screen === 'options-changed') {
    flow.debugGo('options');
    flow.save.options.musicVolume = 0.65;
    flow.save.options.sfxVolume = 0.85;
    flow.save.options.pixelScale = '1';
    flow.save.options.mazeMap = false;
    game.applyOptions();
    flow.optionRow = clampInt(params.get('row') ?? 3, 0, 3);
  } else if (screen === 'howto') {
    flow.debugGo('howto');
    flow.howtoPage = clampInt(params.get('page') ?? 0, 0, 2);
  } else if (screen === 'files-new') {
    flow.debugGo('files');
    flow.filesMode = 'new';
    flow.filesReturn = 'title';
    flow.fileCursor = clampInt(params.get('cursor') ?? 0, 0, 2);
    flow.pendingOverwrite = null;
    flow.message = null;
    flow.buildTitle();
  } else if (screen === 'files-load') {
    flow.debugGo('files');
    flow.filesMode = 'load';
    flow.filesReturn = 'title';
    flow.fileCursor = clampInt(params.get('cursor') ?? 0, 0, 2);
    flow.pendingOverwrite = null;
    flow.message = null;
    flow.buildTitle();
  } else if (screen === 'files-save') {
    flow.debugNewGame(0, { skipIntro: true });
    flow.debugGo('files');
    flow.filesMode = 'save';
    flow.filesReturn = 'select';
    flow.fileCursor = clampInt(params.get('cursor') ?? 0, 0, 2);
    flow.pendingOverwrite = null;
    flow.message = null;
    flow.buildTitle();
  } else if (screen === 'select-fresh') {
    flow.debugNewGame(0, { skipIntro: true });
  } else if (screen === 'select-loaded') {
    flow.debugNewGame(0, { skipIntro: true });
    flow.debugBeatBoss('scorch-sphinx');
    flow.debugBeatBoss('glacier-mammoth');
    flow.debugBeatBoss('miasma-mecha');
    flow.debugSetGem('w1');
    flow.debugSetGem('w2');
    flow.debugSetGem('w3');
    flow.debugGo('select');
  } else if (screen === 'intro') {
    flow.debugNewGame(0, { skipIntro: false });
    flow.introIndex = clampInt(params.get('slide') ?? 0, 0, 2);
  } else if (screen === 'ending') {
    flow.debugNewGame(0, { skipIntro: true });
    flow.debugGo('ending');
    flow.endingIndex = clampInt(params.get('slide') ?? 0, 0, 2);
  } else if (screen === 'credits') {
    flow.debugGo('credits');
    flow.creditsScroll = Math.max(0, Number(params.get('scroll') ?? 0) || 0);
  } else {
    throw new Error('Unknown screenshot screen: ' + screen);
  }

  flow.transition.active = false;
  flow.transition.phase = 'in';
  flow.transition.t = 0;
  setClock(game, t);
}

async function boot() {
  const params = new URLSearchParams(location.search);
  const [
    settings, animations, bosses, weapons, characters, barriers, weaknessTable,
    worlds, menus, pixelFont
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
    loadJson('data/pixel-font.json')
  ]);

  let levelPath = null;
  for (const world of worlds.worlds ?? []) {
    for (const level of world.levels ?? []) {
      if (level.levelData) { levelPath = level.levelData; break; }
    }
    if (levelPath) break;
  }
  if (!levelPath && worlds.finalBoss?.level?.levelData) levelPath = worlds.finalBoss.level.levelData;
  if (!levelPath) throw new Error('No level data path in data/worlds.json');
  const rawLevel = await loadJson(levelPath);
  const level = loadSectionLevel(rawLevel, settings.camera, settings.room);

  const assets = new AssetStore(animations);
  const bears = animations.bears ?? ['kanu', 'cinder', 'lumi', 'posey'];
  await assets.preloadBears(bears, STEP_ACTIONS);

  const canvas = document.getElementById('game');
  canvas.width = settings.screen.width;
  canvas.height = settings.screen.height;
  canvas.style.width = `${settings.screen.width}px`;
  canvas.style.height = `${settings.screen.height}px`;

  const input = new Input(settings.controls);
  // Music and sfx data are omitted: menus do not need audio, and skipping the
  // preload keeps reference capture fast and deterministic in headless Edge.
  const game = new Game({
    canvas, input, settings, animations, level, assets,
    bosses, weapons, characters, barriers, weaknessTable,
    worlds, menus, pixelFont,
    music: null, sfx: null,
    storage: memoryStorage()
  });

  configure(game, params);
  game.render();
  window.__bearborneShot = {
    ready: true,
    screen: params.get('screen') ?? 'title',
    width: canvas.width,
    height: canvas.height
  };
  document.title = 'READY';
}

boot().catch((error) => {
  console.error(error);
  const pre = document.createElement('pre');
  pre.id = 'shot-error';
  pre.style.cssText = 'color:#fff;background:#600;margin:0;padding:8px;font:12px monospace;white-space:pre-wrap';
  pre.textContent = String(error && error.stack ? error.stack : error);
  document.body.appendChild(pre);
  window.__bearborneShot = { ready: false, error: String(error) };
  document.title = 'ERROR';
});
