// Builds the four World 1 level files (vertical rework) from compact screen
// blueprints and writes them to data/world1/. Run with:
//   bun tools/build-world1-levels.js
// Every level is two screens tall: row 0 is the ground screen (floor row 14 at
// world y 224) and row 1 is the screen above it (world y -272..0). Gameplay
// columns hold ground + upper screens; ladders climb through floor holes onto
// one-way landings, upper routes run across the top and drop back down.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import {
  X, Y, screen, ground, upper, rect, slab, plat, ladder, ladderTop, vaultEdits, vaultBarrier, validateLevel
} from './level-kit.js';

const px = X;
const py = Y;
const G = 224; // ground floor feet y (world)

// ---------- enemy / hazard / pickup helpers ----------

function foe(id, type, variant, x, feetY, extra = {}) {
  const def = { id, type, x, feetY, ...extra };
  if (variant === 'hard') def.variant = 'hard';
  return def;
}
// Vents are staggered a little so neighbours do not burst at the same moment.
const vent = (col, localCol, feetY = G) => ({ type: 'steam-vent', x: px(col, localCol), w: 16, feetY, phase: +(((localCol * 0.37 + col * 0.23) % 1)).toFixed(2) });
const ashPool = (col, localCol, w = 48) => ({ type: 'sinking-ash', x: px(col, localCol), y: 216, w, h: 8 });
const lavaPool = (col, localCol, w = 32) => ({ type: 'lava', x: px(col, localCol), y: 216, w, h: 8 });
const rock = (col, localCol) => ({ type: 'falling-rock', x: px(col, localCol), span: 16, topY: 80, floorY: 224 });
const haze = (col, localCol, w, row = 0, y = 150, h = 70) => ({ type: 'heat-haze', x: px(col, localCol), y: py(row, y), w, h });
const pickup = (id, kind, x, feetY, extra = {}) => ({ id, kind, x, feetY, respawnSeconds: 5, ...extra });
const gem = (id, worldGem, col, row) => ({ id, kind: 'gem', gemId: worldGem, x: px(col, 2) + 4, feetY: py(row, 160), respawnSeconds: 0 });
const checkpoint = (id, x, feetY, respawnX = x) => ({ id, x, feetY, respawnX });
const barrier = (id, type, col, row) => vaultBarrier(id, type, col, row);

// Decorative upper sky: a stone lintel band high overhead plus cloud ledges.
const sky = (...p) => [rect(0, 0, 1, 14), ...p];

const LEGEND = {
  '#': 'solid ground',
  '=': 'one-way platform (jump up through, S + Space to drop)',
  'L': 'ladder',
  '^': 'spikes (25% max health damage per hit)',
  '.': 'empty'
};

// ---------- palettes (only theme keys; merged over the default palette) ----------

const DUNES_PALETTE = {
  skyTop: '#4fb0e0', skyMid: '#8fd6ea', skyLow: '#ffe3ad', skyGlow: '#ffe9b8',
  sun: '#fff6cf', sunRing: '#ffe39a',
  duneFar: '#ecc57a', duneFarShade: '#d8aa60', duneNear: '#f7d98c', duneNearShade: '#e6bb6c',
  ruin: '#d6a45e', ruinShade: '#b47e48', ruinLight: '#f0c987',
  tile: '#e8b65c', tileTop: '#ffe6a6', tileLight: '#f5cd7a', tileDark: '#bb7c3f', tileDeep: '#88532c',
  speck: '#cd944d', platformTop: '#ffe8b0', platformBody: '#cc914e', platformDark: '#8a5634',
  haze: 'rgba(255, 232, 180, 0.20)', hazeSoft: 'rgba(255, 232, 180, 0.07)'
};

const CANYON_PALETTE = {
  canyonSkyTop: '#4d8fc4', canyonSkyMid: '#8fc0d8', canyonSkyLow: '#ffd59a', canyonGlow: '#ffb36b',
  canyonSun: '#fff3c4', canyonSunRing: '#ffe0a0',
  rockFar: '#c96a4a', rockFarShade: '#a3503c', rockMid: '#b85a40', rockMidShade: '#8e4034',
  rockNear: '#9c4a38', rockNearShade: '#7a3630', strataLight: '#e8936a',
  archBody: '#c8684a', archShade: '#8e4234', archLight: '#eba07a',
  riverbed: '#d9a36a', riverbedShade: '#b9834f', scaffold: '#8a5a3a', scaffoldDark: '#5e3a28',
  haze: 'rgba(255, 220, 170, 0.22)', hazeSoft: 'rgba(255, 220, 170, 0.08)',
  skyTop: '#4d8fc4', skyMid: '#8fc0d8', skyLow: '#ffd59a', skyGlow: '#ffb36b',
  tile: '#c9714a', tileTop: '#f2b07e', tileLight: '#dd8a5c', tileDark: '#8f4634', tileDeep: '#5f2e2a',
  chasm: '#331c26', chasmLight: '#452733', chasmDark: '#22121c', speck: '#b96a4a',
  platformTop: '#ffd6a6', platformBody: '#b86844', platformDark: '#7a3f30'
};

const ASHFALL_PALETTE = {
  ashSkyTop: '#241a2a', ashSkyMid: '#3a2630', ashSkyLow: '#6b3a32', ashGlow: '#c46a3a',
  ashSun: '#d9804a', ashSunRing: '#7a4030', smoke: '#3f2c34', smokeLight: '#523a40',
  ridgeFar: '#3a2f3a', ridgeFarShade: '#2c242e', ridgeNear: '#2a242c', ridgeNearShade: '#1f1a22',
  crack: '#ff7a2e', crackGlow: '#ffd45e', ventSteam: '#d8d2d8', ash: '#b8b0b8', ashLight: '#e6e0e6',
  haze: 'rgba(255, 170, 110, 0.18)', hazeSoft: 'rgba(255, 170, 110, 0.06)',
  skyTop: '#241a2a', skyMid: '#3a2630', skyLow: '#6b3a32', skyGlow: '#c46a3a',
  tile: '#4a4450', tileTop: '#8d8494', tileLight: '#625a6c', tileDark: '#2e2a36', tileDeep: '#1c1822',
  chasm: '#1a1620', chasmLight: '#28222e', chasmDark: '#100d14', speck: '#6a6272',
  platformTop: '#a89eb0', platformBody: '#56505e', platformDark: '#322e3a'
};

const VOLCANO_PALETTE = {
  caveFar: '#1c1220', caveFarShade: '#140d18', caveNear: '#2a1a24', caveNearShade: '#1a1018',
  lavaGlow: '#4a1810', lava: '#ff7a2e', lavaLight: '#ffe28a', lavaDark: '#b83a1a', lavaFall: '#c4421c',
  emberA: '#ffb347', emberB: '#ff6a35',
  haze: 'rgba(255, 120, 60, 0.16)', hazeSoft: 'rgba(255, 120, 60, 0.05)',
  skyTop: '#1c1220', skyMid: '#2a1a24', skyLow: '#4a1810', skyGlow: '#7a2a16',
  tile: '#3a2c36', tileTop: '#7a5560', tileLight: '#54404a', tileDark: '#231a24', tileDeep: '#150e16',
  chasm: '#120b12', chasmLight: '#22141c', chasmDark: '#0a060c', speck: '#5a4048',
  platformTop: '#b08a8a', platformBody: '#4a3440', platformDark: '#2a1c26'
};

// ============================================================================
// Level 1: Sunbaked Dunes  (12 columns x 2 screens, 5 normal enemies)
// Two routes between the start and the shrine: the lower dunes (pits, crawler,
// beetle, health, checkpoint) and the high ridge above (ladder at col 3, gem
// vault at col 4 behind Cinder's vines barrier, cactus, life on the high
// terrace). The ridge drops onto the lower dunes at col 6; a second ladder at
// col 10 links them again. Exit: the dune shrine on the upper screen, col 11.
// ============================================================================

const L1 = {
  id: 'w1-1',
  name: 'Sunbaked Dunes',
  backdrop: 'dunes',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('hop-1', 'sand-hopper', 'normal', px(1, 9), 224, { rangeMinX: px(1, 4), rangeMaxX: px(1, 14) }),
    foe('crawl-1', 'dune-crawler', 'normal', px(2, 11), 224, { rangeMinX: px(2, 4), rangeMaxX: px(2, 14) }),
    foe('beetle-1', 'sun-beetle', 'normal', px(3, 5) + 8, 224, { pathMinX: px(3, 1), pathMaxX: px(3, 10) }),
    foe('cactus-1', 'cactoid-turret', 'normal', px(5, 2) + 2, py(1, 224)),
    foe('sentry-1', 'sandstone-sentry', 'normal', px(9, 10) + 2, py(1, 224))
  ],
  hazards: [],
  gadgets: [],
  barriers: [barrier('barrier-dunes', 'vines', 4, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 11) + 3, 224),
    pickup('health-1', 'health', px(7, 4) + 3, 224),
    pickup('energy-2', 'weapon', px(11, 7) + 3, 224),
    pickup('life-1', 'life', px(8, 5), py(1, 160), { respawnSeconds: 0 }),
    gem('gem-4', 'w1', 4, 1)
  ],
  checkpoints: [
    checkpoint('cp-1-a', px(3, 1), 224),
    checkpoint('cp-1-b', px(9, 1), 224)
  ],
  gates: [],
  exit: { id: 'exit-w1-1', x: px(11, 11), y: py(1, 176), w: 24, h: 48 },
  palette: DUNES_PALETTE,
  sections: [
    // ground row
    ground('Dune Gate', 0, [plat(11, 8, 10)]),
    ground('Crawler Sands', 1, [plat(11, 3, 6)]),
    ground('Step Ridge', 2, [rect(12, 0, 13, 2), plat(11, 5, 9)]),
    ground('Twin Ledges', 3, [plat(11, 6, 10), ladder(12)]),
    ground('Needle Gap', 4, [plat(12, 2, 4)], [[6, 2]]),
    ground('Cactus Row', 5, [plat(11, 3, 6)], [[10, 2]]),
    ground('Drop Landing', 6, [plat(12, 6, 9)], [[2, 2]]),
    ground('Dune Hollow', 7, [plat(12, 6, 7), plat(9, 8, 10)]),
    ground('Twin Gaps', 8, [plat(12, 7, 9), plat(11, 1, 3)], [[4, 2], [10, 2]]),
    ground('Lower Run', 9, [plat(11, 5, 9)]),
    ground('Ladder Shaft', 10, [plat(12, 7, 10), ladder(3)]),
    ground('Dune Foot', 11, [plat(11, 6, 9)]),
    // upper row
    upper('Dune Sky West', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Dune Sky West', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Dune Sky West', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Dune Ridge', 3, 1, [slab(0, 14), ladderTop(12)]),
    upper('Gem Alcove', 4, 1, [vaultEdits(), slab(0, 14)]),
    upper('High Road', 5, 1, [slab(0, 14), plat(11, 5, 9)]),
    upper('Sky Bridge', 6, 1, [slab(0, 10), plat(12, 2, 5)]),
    upper('Sun Terrace', 7, 1, [slab(0, 14), plat(11, 3, 6), plat(12, 9, 12)]),
    upper('High Terrace', 8, 1, [slab(0, 14), plat(12, 2, 3), plat(10, 4, 6), plat(11, 10, 13)]),
    upper('Sentry Shelf', 9, 1, [slab(0, 14), plat(11, 2, 5), plat(9, 8, 10)]),
    upper('Ladder Down', 10, 1, [slab(0, 14), ladderTop(3)]),
    upper('Dune Shrine', 11, 1, [
      rect(0, 0, 1, 14), [14, 0, '##..###########'], [15, 0, '##..###########'], [16, 0, '##..###########']
    ])
  ]
};

// ============================================================================
// Level 2: Red Rock Canyon  (12 columns x 2 screens, all 10 normal enemies)
// The canyon floor ends at a wide abyss (cols 5-8): the only way across is the
// high cliff walk on the upper screens, reached by the ladder at col 4. On the
// wall: the Kanu spark terminal (on the ledge in col 4) opens the metal gate
// that guards a high one-way bridge with a health pickup (col 5, optional).
// The cliff walk has heat haze, fliers, a checkpoint, the life pickup on the
// high ledges, and the weak-wall gem vault (col 8, Posey). Ladder down at col 9.
// ============================================================================

const L2 = {
  id: 'w1-2',
  name: 'Red Rock Canyon',
  backdrop: 'canyon',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('canyon-hop', 'sand-hopper', 'normal', px(1, 11), 224, { rangeMinX: px(1, 6), rangeMaxX: px(1, 14) }),
    foe('canyon-beetle', 'sun-beetle', 'normal', px(2, 3), 224, { pathMinX: px(2, 1), pathMaxX: px(2, 5) }),
    foe('canyon-crawler', 'dune-crawler', 'normal', px(3, 11), 224, { rangeMinX: px(3, 4), rangeMaxX: px(3, 14) }),
    foe('canyon-tarpot', 'tar-pot', 'normal', px(4, 1), 224),
    foe('canyon-vulture', 'vulture-drone', 'normal', px(6, 9), py(1, 118), { pathW: 56 }),
    foe('canyon-cactus', 'cactoid-turret', 'normal', px(7, 11) + 2, py(1, 224)),
    foe('canyon-wisp', 'mirage-wisp', 'normal', px(7, 5), py(1, 112)),
    foe('canyon-devil', 'dust-devil', 'normal', px(8, 11), py(1, 112)),
    foe('canyon-moth', 'cinder-moth', 'normal', px(8, 13), py(1, 104)),
    foe('canyon-sentry', 'sandstone-sentry', 'normal', px(9, 10) + 2, 224)
  ],
  hazards: [
    haze(2, 2, 176),
    haze(4, 8, 104, 0, 120, 70),
    haze(6, 5, 96, 1, 150, 70)
  ],
  gadgets: [
    { id: 'term-canyon', type: 'spark-terminal', x: px(4, 10), feetY: 192, gates: ['gate-canyon'] },
    { id: 'gate-canyon', type: 'metal-gate', x: px(5, 6), y: py(1, 96), w: 16, h: 64 }
  ],
  barriers: [barrier('barrier-canyon', 'weak-wall', 8, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('health-1', 'health', px(5, 13) + 3, py(1, 224)),
    pickup('energy-2', 'weapon', px(7, 8) + 3, py(1, 160)),
    pickup('life-1', 'life', px(6, 9), py(1, 160), { respawnSeconds: 0 }),
    gem('gem-8', 'w1', 8, 1)
  ],
  checkpoints: [
    checkpoint('cp-2-a', px(3, 1), 192),
    checkpoint('cp-2-b', px(6, 1), py(1, 224)),
    checkpoint('cp-2-c', px(9, 1), 224)
  ],
  gates: [],
  exit: { id: 'exit-w1-2', x: px(11, 11), y: 176, w: 24, h: 48 },
  palette: CANYON_PALETTE,
  sections: [
    // ground row
    ground('Canyon Mouth', 0, [plat(11, 9, 12)]),
    ground('Rock Arch', 1, [plat(11, 4, 8)]),
    ground('Heat Flats', 2, [plat(11, 2, 4), plat(12, 10, 12)]),
    ground('Burrow Rise', 3, [rect(12, 0, 13, 2), plat(11, 5, 9)]),
    ground('Tar Pit', 4, [rect(12, 9, 13, 11), plat(11, 2, 4), ladder(13)], [[6, 2]]),
    ground('Canyon Abyss', 5, [], [[0, 15]]),
    ground('Deep Chasm', 6, [], [[0, 15]]),
    ground('Wind Gap', 7, [], [[0, 15]]),
    ground('Cliff Shadow', 8, [], [[0, 15]]),
    ground('Canyon Floor', 9, [plat(11, 5, 9), ladder(3)]),
    ground('Canyon Run', 10, [plat(11, 4, 8), plat(12, 10, 12)]),
    ground('Canyon Exit', 11, [plat(11, 6, 9)]),
    // upper row
    upper('Canyon Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Canyon Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Canyon Sky', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Canyon Sky', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Cliff Rise', 4, 1, [slab(0, 14), ladderTop(13)]),
    upper('Cliff Walk', 5, 1, [slab(0, 14), plat(12, 0, 3), plat(10, 4, 14)]),
    upper('The Narrows', 6, 1, [slab(0, 14), plat(12, 3, 5), plat(10, 8, 11)]),
    upper('Mirage Shelf', 7, 1, [slab(0, 14), plat(12, 2, 5), plat(10, 7, 10)]),
    upper('Canyon Secret', 8, 1, [vaultEdits(), slab(0, 14)]),
    upper('Canyon Gate', 9, 1, [slab(0, 14), ladderTop(3)]),
    upper('Canyon Sky East', 10, 1, sky(plat(7, 3, 8), plat(10, 9, 13))),
    upper('Canyon Sky East', 11, 1, sky(plat(6, 2, 6), plat(10, 8, 12)))
  ]
};

// ============================================================================
// Level 3: Ashfall Ridge  (12 columns x 2 screens, 6 hard + 4 normal enemies)
// Two parallel ways up the ridge: the ash flats on the ground (vents, sinking
// ash, generator for the dark vault) and the smoke stairs above (ladder at col
// 5: the dark hollow at col 7, the cracked-rock gem vault at col 8, the
// drop back to the flats at col 8). Both routes meet at the ladder in col 9;
// the last climb at col 11 reaches the exit shrine on the upper screen.
// ============================================================================

const L3 = {
  id: 'w1-3',
  name: 'Ashfall Ridge',
  backdrop: 'ashfall',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('ash-hop', 'sand-hopper', 'hard', px(1, 12), 224, { rangeMinX: px(1, 7), rangeMaxX: px(1, 14) }),
    foe('ash-beetle', 'sun-beetle', 'hard', px(2, 2), 224, { pathMinX: px(2, 1), pathMaxX: px(2, 3) + 8 }),
    foe('ash-vulture', 'vulture-drone', 'hard', px(3, 8), 118, { pathW: 64 }),
    foe('ash-devil', 'dust-devil', 'hard', px(4, 5), 112),
    foe('ash-crawler', 'dune-crawler', 'normal', px(4, 9), 224, { rangeMinX: px(4, 3), rangeMaxX: px(4, 10) }),
    foe('ash-tarpot', 'tar-pot', 'normal', px(5, 1), 224),
    foe('ash-wisp', 'mirage-wisp', 'normal', px(6, 6), 112),
    foe('ash-cactus', 'cactoid-turret', 'hard', px(7, 13) + 2, 192),
    foe('ash-moth', 'cinder-moth', 'hard', px(7, 11), 104),
    foe('ash-sentry', 'sandstone-sentry', 'normal', px(9, 8) + 2, 224)
  ],
  hazards: [
    vent(1, 4), vent(1, 9),
    ashPool(2, 4), ashPool(2, 10),
    vent(3, 1, 192), vent(3, 3, 192),
    ashPool(4, 11),
    vent(5, 7),
    ashPool(8, 7)
  ],
  gadgets: [
    { id: 'gen-ash', type: 'generator', x: px(7, 2), feetY: 224, gates: [] },
    { id: 'dark-ash', type: 'dark-area', x: px(7, 1), y: py(1, 112), w: 80, h: 48, requires: ['gen-ash'] }
  ],
  barriers: [barrier('barrier-ash', 'cracked-rock', 8, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('health-1', 'health', px(2, 13) + 3, 224),
    pickup('energy-2', 'weapon', px(5, 13) + 3, 224),
    pickup('life-1', 'life', px(6, 7), py(1, 160), { respawnSeconds: 0 }),
    pickup('health-dark-ash', 'health', px(7, 2) + 8, py(1, 160)),
    pickup('energy-3', 'weapon', px(11, 13) + 3, 224),
    gem('gem-8', 'w1', 8, 1)
  ],
  checkpoints: [
    checkpoint('cp-3-a', px(3, 12) + 4, 224),
    checkpoint('cp-3-b', px(6, 1), py(1, 224)),
    checkpoint('cp-3-c', px(9, 1) + 8, 224)
  ],
  gates: [],
  exit: { id: 'exit-w1-3', x: px(11, 11), y: py(1, 176), w: 24, h: 48 },
  palette: ASHFALL_PALETTE,
  sections: [
    // ground row
    ground('Ash Gate', 0, [plat(11, 9, 12)]),
    ground('Cinder Path', 1, [plat(11, 6, 9)]),
    ground('Sinking Flats', 2, [plat(11, 8, 11)]),
    ground('Steam Stairs', 3, [rect(12, 0, 13, 4), plat(11, 7, 10)]),
    ground('Ash Whirl', 4, [plat(11, 2, 4)]),
    ground('Broken Ridge', 5, [plat(11, 5, 7), ladder(12)], [[3, 2], [10, 2]]),
    ground('High Shelf', 6, [plat(11, 2, 5), plat(9, 8, 10), rect(12, 12, 13, 13)]),
    ground('Generator Run', 7, [plat(11, 5, 9), rect(12, 12, 13, 14)]),
    ground('Ash Landing', 8, [plat(12, 3, 5)]),
    ground('Ladder Shaft', 9, [plat(11, 6, 10), ladder(3)]),
    ground('Ash Run', 10, [plat(11, 4, 8), plat(12, 10, 12)]),
    ground('Ash Summit Foot', 11, [plat(11, 6, 9), ladder(3)]),
    // upper row
    upper('Ash Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Ash Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Ash Sky', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Ash Sky', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Ash Sky', 4, 1, sky(plat(6, 3, 7), plat(10, 9, 13))),
    upper('Ash Ridge Top', 5, 1, [slab(0, 14), ladderTop(12), plat(11, 2, 5)]),
    upper('Smoke Stair', 6, 1, [slab(0, 14), plat(12, 2, 4), plat(10, 6, 8)]),
    upper('Dark Hollow', 7, 1, [vaultEdits(), slab(0, 14)]),
    upper('Ash Vault', 8, 1, [vaultEdits(), slab(0, 10)]),
    upper('Ash Summit', 9, 1, [slab(0, 14), ladderTop(3), plat(11, 7, 10)]),
    upper('Summit Walk', 10, 1, [
      [14, 0, '##..###########'], [15, 0, '##..###########'], [16, 0, '##..###########'], plat(11, 6, 10)
    ]),
    upper('Ash Summit', 11, 1, [slab(0, 14), ladderTop(3), rect(0, 0, 1, 14)])
  ]
};

// ============================================================================
// Level 4: Volcano Core  (12 gameplay columns x 2 screens + Far Overlook and
// the two boss chamber sections copied from the test stage)
// All 10 enemies harder, lava, falling rocks, Kanu charged platforms (life
// pickup on the high block in col 2), the smoke tunnel vault (generator on the
// upper floor, dark area over the vault), the optional spark terminal -> metal
// gate on the high bridge over the lava (col 8), the wood-barrier gem vault on
// the upper screen (col 8), and the final drop back to the ground at col 7.
// ============================================================================

const testLevel = JSON.parse(readFileSync(new URL('../data/test-level.json', import.meta.url), 'utf8'));
const SHIFT = 5 * 240; // 12 gameplay columns -> Far Overlook at column 12 (was 7)

const L4 = {
  id: 'w1-4',
  name: 'Volcano Core',
  backdrop: 'volcano',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 15 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('vol-hop', 'sand-hopper', 'hard', px(1, 2), 224, { rangeMinX: px(1, 1) + 4, rangeMaxX: px(1, 8) }),
    foe('vol-crawler', 'dune-crawler', 'hard', px(2, 2), 224, { rangeMinX: px(2, 1), rangeMaxX: px(2, 8) }),
    foe('vol-beetle', 'sun-beetle', 'hard', px(3, 1) + 8, 224, { pathMinX: px(3, 0) + 6, pathMaxX: px(3, 3) + 12 }),
    foe('vol-tarpot', 'tar-pot', 'hard', px(4, 1), 224),
    foe('vol-cactus', 'cactoid-turret', 'hard', px(5, 11) + 2, 224),
    foe('vol-vulture', 'vulture-drone', 'hard', px(5, 8), 118, { pathW: 64 }),
    foe('vol-wisp', 'mirage-wisp', 'hard', px(6, 12), 112),
    foe('vol-devil', 'dust-devil', 'hard', px(7, 2), 112),
    foe('vol-moth', 'cinder-moth', 'hard', px(8, 12), 104),
    foe('vol-sentry', 'sandstone-sentry', 'hard', px(9, 10) + 2, 224)
  ],
  hazards: [
    lavaPool(1, 9), rock(1, 11),
    rock(3, 4), rock(3, 7), rock(3, 10),
    lavaPool(4, 4), lavaPool(4, 9), rock(4, 7),
    rock(6, 10),
    rock(7, 4),
    lavaPool(8, 4), lavaPool(8, 9), rock(8, 7)
  ],
  gadgets: [
    { id: 'charged-a', type: 'charged-metal-platform', x: px(2, 2) + 8, y: 176, w: 48, h: 8 },
    { id: 'charged-b', type: 'charged-metal-platform', x: px(2, 6) + 8, y: 144, w: 48, h: 8 },
    { id: 'gen-volcano', type: 'generator', x: px(6, 11), feetY: py(1, 224), gates: [] },
    { id: 'dark-volcano', type: 'dark-area', x: px(6, 1), y: py(1, 112), w: 80, h: 48, requires: ['gen-volcano'] },
    { id: 'term-volcano', type: 'spark-terminal', x: px(7, 13), feetY: 224, gates: ['gate-volcano'] },
    { id: 'gate-volcano', type: 'metal-gate', x: px(8, 2), y: 112, w: 16, h: 64 }
  ],
  barriers: [barrier('barrier-volcano', 'wood-barrier', 8, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('life-1', 'life', px(2, 11), 128, { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', px(5, 13) + 3, 224),
    pickup('health-dark-volcano', 'health', px(6, 2) + 8, py(1, 160)),
    pickup('health-1', 'health', px(7, 10) + 3, 224),
    pickup('boss-energy-a', 'weapon', 2008 + SHIFT, 224, { respawnSeconds: 2 }),
    pickup('boss-energy-b', 'weapon', 2320 + SHIFT, 224, { respawnSeconds: 2 }),
    gem('gem-9', 'w1', 8, 1)
  ],
  checkpoints: [
    checkpoint('cp-4-a', px(2, 14) + 4, 224),
    checkpoint('cp-4-b', px(5, 1), py(1, 224)),
    checkpoint('cp-4-c', px(9, 12) + 4, 224)
  ],
  gates: [],
  exit: { id: 'exit-w1-4', x: 1896 + SHIFT, y: 176, w: 24, h: 48 },
  bossRoom: {
    bossId: 'scorch-sphinx',
    bossHomeX: 2168 + SHIFT,
    camera: { x: 1920 + SHIFT, section: 14, name: 'Boss Chamber' },
    arena: { left: 1952 + SHIFT, right: 2384 + SHIFT, floorY: 224, entryX: 1968 + SHIFT },
    door: { x: 1920 + SHIFT, y: 16, w: 16, h: 208 },
    entryDoor: { x: 1808 + SHIFT, y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: 1792 + SHIFT, y: 188 }
  },
  palette: VOLCANO_PALETTE,
  sections: [
    // ground row
    ground('Volcano Gate', 0, [plat(11, 9, 12)]),
    ground('Ember Steps', 1, [plat(11, 4, 7)]),
    ground('Kanu Lift', 2, [rect(8, 9, 9, 13)]),
    ground('Rockfall Alley', 3, [plat(11, 6, 9)]),
    ground('Magma Flats', 4, [plat(11, 3, 5), ladder(12)]),
    ground('Steam Cracks', 5, [plat(11, 0, 4)]),
    ground('Smoke Tunnel', 6, [plat(11, 4, 8)]),
    ground('High Ascent', 7, [plat(12, 6, 9)]),
    ground('Bridge of Sparks', 8, [plat(11, 0, 14)]),
    ground('Ladder Shaft', 9, [plat(11, 6, 10), ladder(3)]),
    ground('Furnace Run', 10, [plat(11, 4, 8), plat(12, 10, 13)]),
    ground('Last Gate', 11, [plat(11, 6, 9)]),
    { name: 'Far Overlook', col: 12, row: 0, tiles: [...testLevel.sections[7].tiles] },
    { name: 'Boss Chamber West', col: 13, row: 0, tiles: [...testLevel.sections[8].tiles] },
    { name: 'Boss Chamber East', col: 14, row: 0, tiles: [...testLevel.sections[9].tiles] },
    // upper row
    upper('Volcano Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Volcano Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Volcano Sky', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Volcano Sky', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Kanu Ascent', 4, 1, [slab(0, 14), ladderTop(12), plat(11, 2, 5)]),
    upper('Steam Cracks High', 5, 1, [slab(0, 14), plat(11, 5, 8)]),
    upper('Smoke Tunnel', 6, 1, [vaultEdits(), slab(0, 14)]),
    upper('High Ascent', 7, 1, [slab(0, 10), plat(11, 3, 6)]),
    upper('Last Ascent', 8, 1, [vaultEdits(), slab(0, 14)]),
    upper('Summit Descent', 9, 1, [slab(0, 14), ladderTop(3), plat(11, 8, 11)]),
    upper('Volcano Sky East', 10, 1, sky(plat(7, 3, 8), plat(10, 9, 13))),
    upper('Volcano Sky East', 11, 1, sky(plat(6, 2, 6), plat(10, 8, 12))),
    upper('Volcano Sky East', 12, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Volcano Sky East', 13, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Volcano Sky East', 14, 1, sky(plat(6, 3, 8), plat(10, 9, 13)))
  ]
};

const LEVELS = [L1, L2, L3, L4];
const FILE_NAMES = {
  'w1-1': 'level1_dunes.json',
  'w1-2': 'level2_canyon.json',
  'w1-3': 'level3_ashfall.json',
  'w1-4': 'level4_volcano.json'
};
const GROUND_TYPES = ['sand-hopper', 'sun-beetle', 'dune-crawler', 'tar-pot', 'cactoid-turret', 'sandstone-sentry'];

// ---------- validate and write ----------

export { L1, L2, L3, L4, LEGEND, GROUND_TYPES };

if (import.meta.main) {
mkdirSync(new URL('../data/world1/', import.meta.url), { recursive: true });
let ok = true;
for (const lv of LEVELS) {
  const full = { ...lv, legend: LEGEND };
  const { problems, warnings, stats } = validateLevel(full, { groundTypes: GROUND_TYPES, quiet: true });
  for (const w of warnings) console.log(`  ${lv.id} note: ${w}`);
  if (problems.length) {
    ok = false;
    console.error(`INVALID ${lv.id}:`);
    for (const p of problems) console.error(`  - ${p}`);
    continue;
  }
  const file = new URL(`../data/world1/${FILE_NAMES[lv.id]}`, import.meta.url);
  writeFileSync(file, JSON.stringify(full, null, 2) + '\n');
  console.log(`${lv.id} ${lv.name}: ${stats.columns}x${stats.screenRows} screens, ${stats.width}x${stats.height}px, ${stats.reachableNodes} reachable spots, ${stats.enemies} enemies, ${stats.hazards} hazards, ${stats.gadgets} gadgets, ${stats.pickups} pickups, ${stats.barriers} barriers -> ${FILE_NAMES[lv.id]}`);
}
if (!ok) process.exit(1);
}
