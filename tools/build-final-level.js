// Builds the Step 8D final boss stage (Heart of the Rift) and writes it to
// data/final/level_final.json. Run with:
//   bun tools/build-final-level.js
// A short two-screen-tall rift approach (5 gameplay columns: climb the rift
// ledge, walk the high shelf, drop back down to the gate) is followed by the
// tested Far Overlook + boss chamber layout from data/test-level.json
// (sections 7, 8, 9) moved to columns 5, 6, 7, so the boss door, boss room
// entry (W), exit lock, and camera lock behave exactly as in Step 7 and the
// World 1-3 boss rooms.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import {
  X, Y, ground, upper, rect, slab, plat, ladder, ladderTop, validateLevel, SCREEN_W as SWPX
} from './level-kit.js';

const testLevel = JSON.parse(readFileSync(new URL('../data/test-level.json', import.meta.url), 'utf8'));
const COLS_BEFORE_BOSS = 5; // gameplay columns 0..4, then Far Overlook at column 5
const SHIFT = COLS_BEFORE_BOSS * SWPX - 7 * SWPX; // test-level section 7 (x = 1680) -> column 5 (x = 1200)

const RIFT_PALETTE = {
  // Rift void colors for the short approach before the boss door.
  skyTop: '#120a24', skyMid: '#241040', skyLow: '#3c1a5e', skyGlow: '#5a2a80',
  tile: '#4a2a66', tileTop: '#d8c0f0', tileLight: '#6a4488', tileDark: '#2a1640', tileDeep: '#1a0e2c',
  chasm: '#140a22', chasmLight: '#221238', chasmDark: '#080410', speck: '#9a7ab8',
  platformTop: '#ffd0f4', platformBody: '#8a5ca8', platformDark: '#4c2c66',
  ladderRail: '#6a4488', ladderLight: '#ffd0f4',
  // Boss chamber palette (Rift Warden's void hall).
  bossOutline: '#100a1e', bossWall: '#3a1c52', bossWallDark: '#1d0f30', bossWallLight: '#6a3a8a',
  bossStone: '#7a5ca0', bossStoneLight: '#c8b4e8', bossStoneDark: '#3c2a5c',
  bossGold: '#ffcf4a', bossGoldLight: '#fff2b5',
  bossCore: '#ff5bd1', bossCoreLight: '#ffd0f4', bossCoreDark: '#7a1f66', bossEye: '#39e6ff',
  bossDoor: '#5a3a7a', bossDoorLight: '#a888c8', bossDoorDark: '#26163a',
  bossShot: '#ff5bd1', bossShotDark: '#7a1f66', bossShotCore: '#ffe0f7',
  bossHazard: '#ff6a35', bossHazardCore: '#ffe37a', bossHazardWarn: '#ffd45e',
  bossTorch: '#39e6ff', bossTorchCore: '#eafcff',
  bossBanner: '#5a2470', bossBannerDark: '#34143f',
  bossRiftOrange: '#ff8a3d', bossRiftGreen: '#8fe05a', bossRiftIce: '#7fd8ff'
};

const px = X;
const py = Y;
const sky = (...p) => [rect(0, 0, 1, 14), ...p];

const level = {
  id: 'w4-final',
  name: 'Heart of the Rift',
  backdrop: 'rift',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 8 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [],
  hazards: [],
  gadgets: [],
  barriers: [],
  pickups: [
    { id: 'energy-1', kind: 'weapon', x: 88, feetY: 224, respawnSeconds: 4 },
    { id: 'boss-energy-a', kind: 'weapon', x: 2008 + SHIFT, feetY: 224, respawnSeconds: 2 },
    { id: 'boss-energy-b', kind: 'weapon', x: 2320 + SHIFT, feetY: 224, respawnSeconds: 2 }
  ],
  checkpoints: [
    { id: 'cp-final', x: 100, feetY: 224, respawnX: 100 }
  ],
  gates: [],
  exit: { id: 'exit-final', x: 1896 + SHIFT, y: 176, w: 24, h: 48 },
  bossRoom: {
    bossId: 'final-boss',
    bossHomeX: 2168 + SHIFT,
    camera: { x: 1920 + SHIFT, section: 7, name: 'Rift Chamber' },
    arena: { left: 1952 + SHIFT, right: 2384 + SHIFT, floorY: 224, entryX: 1968 + SHIFT },
    door: { x: 1920 + SHIFT, y: 16, w: 16, h: 208 },
    entryDoor: { x: 1808 + SHIFT, y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: 1792 + SHIFT, y: 188 },
    theme: 'rift'
  },
  palette: RIFT_PALETTE,
  sections: [
    // gameplay columns (ground row)
    ground('Rift Threshold', 0, [plat(11, 8, 11)]),
    ground('Rift Ascent', 1, [rect(12, 0, 13, 2), plat(11, 5, 8), ladder(12)]),
    ground('Rift Hollow', 2, [plat(11, 3, 6), plat(12, 9, 12)]),
    ground('Rift Foot', 3, [plat(11, 5, 9)]),
    ground('Rift Gate', 4, [plat(11, 2, 6), plat(12, 8, 11)]),
    // gameplay columns (upper row)
    upper('Rift Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Rift Ledge', 1, 1, [slab(0, 14), ladderTop(12), plat(11, 2, 5)]),
    upper('Rift Walk', 2, 1, [slab(0, 14), plat(12, 2, 4), plat(10, 7, 10)]),
    upper('Rift Overhang', 3, 1, [slab(0, 10), plat(12, 2, 5)]),
    upper('Rift Sky', 4, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    // copied boss sections (ground row) + sky above them
    { name: 'Rift Threshold', col: 5, row: 0, tiles: [...testLevel.sections[7].tiles] },
    { name: 'Rift Chamber West', col: 6, row: 0, tiles: [...testLevel.sections[8].tiles] },
    { name: 'Rift Chamber East', col: 7, row: 0, tiles: [...testLevel.sections[9].tiles] },
    upper('Rift Sky East', 5, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Rift Sky East', 6, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Rift Sky East', 7, 1, sky(plat(6, 4, 9), plat(10, 1, 5)))
  ],
  legend: {
    '#': 'solid ground',
    '=': 'one-way platform (jump up through, S + Space to drop)',
    'L': 'ladder',
    '^': 'spikes (25% max health damage per hit)',
    '.': 'empty'
  }
};

const { problems, warnings, loaded, stats } = validateLevel(level, { groundTypes: [], quiet: true });
for (const w of warnings) console.log(`  w4-final note: ${w}`);
if (problems.length) {
  console.error('INVALID w4-final:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
const room = level.bossRoom;
if (room.door.x !== room.camera.x) throw new Error('boss door must be at the chamber camera x');
if (room.camera.x !== loaded.pixelWidth - 480) throw new Error('boss camera x must be at the end of the map');
if (loaded.pixelWidth !== 8 * 240) throw new Error('final level must be 8 columns wide');

mkdirSync(new URL('../data/final/', import.meta.url), { recursive: true });
writeFileSync(new URL('../data/final/level_final.json', import.meta.url), JSON.stringify(level, null, 2) + '\n');
console.log(`w4-final ${level.name}: ${stats.columns}x${stats.screenRows} screens, ${loaded.pixelWidth}x${loaded.pixelHeight}px, ${stats.reachableNodes} reachable spots, bossRoom at ${room.camera.x}, arena ${room.arena.left}-${room.arena.right}, boss home ${room.bossHomeX} -> data/final/level_final.json`);
