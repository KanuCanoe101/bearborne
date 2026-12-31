// Builds the four World 2 (Cinder's World) level files for Step 8B from
// compact section blueprints and writes them to data/world2/. Run with:
//   bun tools/build-world2-levels.js
// Same 15 x 17 section grid as World 1 (tileSize 16, section i at x = i*240,
// floor row 14 at y = 224).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import {
  X, Y, ground, upper, rect, slab, plat, ladder, ladderTop, vaultEdits, vaultBarrier, validateLevel
} from './level-kit.js';

const px = X;
const py = Y;
const G = 224; // ground floor feet y (world)

function foe(id, type, variant, x, feetY, extra = {}) {
  const def = { id, type, x, feetY, ...extra };
  if (variant === 'hard') def.variant = 'hard';
  return def;
}
// World 2 hazards (world coordinates; row 1 hazards use negative world y).
const iceFloor = (col, localCol, w = 48, row = 0) => ({ type: 'ice-floor', x: px(col, localCol), y: py(row, 216), w, h: 8 });
const deepSnow = (col, localCol, w = 48, row = 0) => ({ type: 'deep-snow', x: px(col, localCol), y: py(row, 216), w, h: 8 });
const windGust = (col, localCol, w, row = 0, extra = {}) => ({ type: 'wind-gust', x: px(col, localCol), w, y: py(row, 96), h: 128, dir: 1, ...extra });
const fallIcicle = (col, localCol, row = 0) => ({ type: 'falling-icicle', x: px(col, localCol), span: 16, topY: py(row, 16), floorY: py(row, 224) });

const pickup = (id, kind, x, feetY, extra = {}) => ({ id, kind, x, feetY, respawnSeconds: 5, ...extra });
const gem = (id, col, row) => ({ id, kind: 'gem', gemId: 'w2', x: px(col, 2) + 4, feetY: py(row, 160), respawnSeconds: 0 });
const checkpoint = (id, x, feetY, respawnX = x) => ({ id, x, feetY, respawnX });
const barrier = (id, type, col, row) => vaultBarrier(id, type, col, row);
// Decorative upper sky: a lintel band high overhead plus cloud ledges.
const sky = (...p) => [rect(0, 0, 1, 14), ...p];

const LEGEND = {
  '#': 'solid ground',
  '=': 'one-way platform (jump up through, S + Space to drop)',
  'L': 'ladder',
  '^': 'spikes (25% max health damage per hit)',
  '.': 'empty'
};

// ---------- palettes (theme keys merged over the default palette) ----------

const PINES_PALETTE = {
  skyTop: '#5b7fa6', skyMid: '#8fb0cc', skyLow: '#cfdfe8', skyGlow: '#eef6fa',
  sun: '#fdfefe', sunRing: '#dbeaf6', cloud: '#f4f9fd', cloudShade: '#c6d8e6',
  pineFar: '#6f8fa8', pineFarShade: '#587892',
  pineMid: '#4f7d8c', pineMidShade: '#3c6474',
  pineNear: '#2f5f5c', pineNearShade: '#234848',
  snow: '#eef6fb', snowShade: '#c2d6e6',
  tile: '#dbe7f0', tileTop: '#ffffff', tileLight: '#f2f8fc', tileDark: '#9fb9cf', tileDeep: '#6f8ba6',
  chasm: '#22364c', chasmLight: '#31495f', chasmDark: '#17263a', speck: '#bcd2e2',
  platformTop: '#ffffff', platformBody: '#c2d8e8', platformDark: '#8aa6bf',
  ladderRail: '#6f8fa8', ladderLight: '#eef6fb',
  chasmTint: 'rgba(210, 228, 240, 0.16)'
};

const CAVERN_PALETTE = {
  skyTop: '#081428', skyMid: '#10233f', skyLow: '#1a3a5e', skyGlow: '#2a5a86',
  iceFar: '#1d3f66', iceFarShade: '#14304f', iceMid: '#27547f', iceMidShade: '#1c4065',
  iceNear: '#3470a0', iceNearShade: '#23517a',
  crystalA: '#6fe0ff', crystalB: '#b89bff', crystalC: '#7ff0d0',
  tile: '#2f5f8f', tileTop: '#bfe8ff', tileLight: '#4a7cae', tileDark: '#1c3f68', tileDeep: '#102a4a',
  chasm: '#0a1626', chasmLight: '#132338', chasmDark: '#050c16', speck: '#5a8ab8',
  platformTop: '#d6f2ff', platformBody: '#3f6a98', platformDark: '#22456b',
  ladderRail: '#4a7cae', ladderLight: '#bfe8ff'
};

const BLIZZARD_PALETTE = {
  skyTop: '#2c3d55', skyMid: '#4a627e', skyLow: '#8ea6bd', skyGlow: '#c6d8e6',
  cloud: '#c6d8e6', cloudShade: '#9fb6cc', snowCap: '#e8f2fa', ledge: '#cfe2f0',
  mountFar: '#5c7590', mountFarShade: '#455c76', mountMid: '#3c5876', mountMidShade: '#2c435e',
  mountNear: '#28425c', mountNearShade: '#1d3147',
  waterfall: '#9fdcff', waterfallLight: '#eafcff', waterfallDark: '#3f7fb0',
  tile: '#b8cbdc', tileTop: '#eef6fc', tileLight: '#d2e1ee', tileDark: '#7f99b3', tileDeep: '#57748f',
  chasm: '#1b2a3d', chasmLight: '#283a50', chasmDark: '#111c2b', speck: '#9fb6cc',
  platformTop: '#eaf4fc', platformBody: '#8fa9c2', platformDark: '#5c7792',
  ladderRail: '#7f99b3', ladderLight: '#eef6fc'
};

const GLACIER_PALETTE = {
  auroraA: '#5cf0c0', auroraB: '#7fb6ff', auroraC: '#c39bff',
  skyTop: '#0e2247', skyMid: '#1d4480', skyLow: '#4a86c4', skyGlow: '#9fd6ff',
  pillarBody: '#3f6fa6', pillarLight: '#d6f0ff', pillarDark: '#1c3a60',
  crystalA: '#8ff0ff', crystalB: '#b89bff', crystalC: '#7ff0d0',
  tile: '#5d90c6', tileTop: '#eaf8ff', tileLight: '#7fb2de', tileDark: '#2f5a8c', tileDeep: '#1a3a60',
  chasm: '#0a1a33', chasmLight: '#14294a', chasmDark: '#05101f', speck: '#8fb8de',
  platformTop: '#f2fbff', platformBody: '#6a9dd0', platformDark: '#356089',
  ladderRail: '#6a9dd0', ladderLight: '#eaf8ff',
  // Boss chamber palette (Glacier Heart boss room matches the level look).
  bossOutline: '#0c1a30', bossStone: '#8fb8de', bossStoneLight: '#eaf8ff', bossStoneDark: '#2f5580',
  bossGold: '#bfe6ff', bossGoldLight: '#ffffff',
  bossCore: '#3f9fe0', bossCoreLight: '#d6f6ff', bossCoreDark: '#1c4f80', bossEye: '#ffb347',
  bossDoor: '#5f8fc0', bossDoorDark: '#1c3a5e',
  bossShot: '#7fd0ff', bossShotDark: '#2c6fa8', bossShotCore: '#eafcff',
  bossHazard: '#6fc8f8', bossHazardCore: '#eafcff', bossHazardWarn: '#ffd45e',
  bossTorch: '#7fd8ff', bossTorchCore: '#eafcff',
  bossBanner: '#3b6fa8', bossBannerDark: '#244a78',
  bossWall: '#2a4f7e', bossWallDark: '#16304f', bossWallLight: '#4f7fb4'
};

// ============================================================================
// Level 1: Frosted Pines  (12 columns x 2 screens, 5 normal enemies)
// A snowfield run to a frozen lake: the ice is too thin to cross on foot, so
// the cliff ladder in col 4 leads up to the pine ridge (upper col 4 landing,
// frost-vines vault in col 5, owl and icicles above the gap). The ridge ends
// at the ladder in col 9, down to the ground route that finishes at the exit.
// ============================================================================

const L1 = {
  id: 'w2-1',
  name: 'Frosted Pines',
  backdrop: 'pines',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('pine-roller', 'snow-roller', 'normal', px(1, 9), 224),
    foe('pine-penguin', 'penguin-sledder', 'normal', px(2, 11), 224, { pathMinX: px(2, 4), pathMaxX: px(2, 14) }),
    foe('pine-dropper', 'icicle-dropper', 'normal', px(3, 9) + 4, 86),
    foe('pine-owl', 'snow-owl', 'normal', px(7, 9), py(1, 112)),
    foe('pine-snowman', 'snowman-turret', 'normal', px(10, 9), 224)
  ],
  hazards: [
    iceFloor(1, 5, 96),
    deepSnow(2, 9, 48),
    deepSnow(4, 2, 40),
    iceFloor(6, 1, 112, 1),
    iceFloor(7, 0, 64, 1)
  ],
  gadgets: [],
  barriers: [barrier('barrier-pines', 'frost-vines', 5, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 11) + 3, 224),
    pickup('health-1', 'health', px(4, 11) + 3, 224),
    pickup('life-1', 'life', px(3, 9), 144, { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', px(8, 12) + 3, py(1, 192)),
    gem('gem-4', 5, 1)
  ],
  checkpoints: [
    checkpoint('cp-1-a', px(3, 1), 224),
    checkpoint('cp-1-b', px(9, 1), 224)
  ],
  gates: [],
  exit: { id: 'exit-w2-1', x: px(11, 11), y: 176, w: 24, h: 48 },
  palette: PINES_PALETTE,
  sections: [
    // ground row
    ground('Frost Gate', 0, [plat(11, 9, 12)]),
    ground('Pine Run', 1, [plat(11, 4, 7)]),
    ground('Snowbank Steps', 2, [rect(12, 0, 13, 2), plat(11, 5, 9)]),
    ground('Icicle Ledge', 3, [plat(11, 2, 4), plat(12, 6, 8), plat(9, 8, 11), rect(3, 8, 3, 10)]),
    ground('Frost Hollow', 4, [plat(11, 2, 4), ladder(12)]),
    ground('Frozen Lake', 5, [], [[0, 15]]),
    ground('Ice Shelf', 6, [], [[0, 15]]),
    ground('Cold Deep', 7, [], [[0, 15]]),
    ground('Glacier Shadow', 8, [], [[0, 15]]),
    ground('Pine Stair Foot', 9, [plat(11, 6, 10), ladder(3)]),
    ground('Snowman Row', 10, [plat(11, 4, 8), plat(12, 10, 12)]),
    ground('Pines Exit', 11, [plat(11, 6, 9)]),
    // upper row
    upper('Pine Sky West', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Pine Sky West', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Pine Sky West', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Pine Sky West', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Frost Rise', 4, 1, [slab(0, 14), ladderTop(12), plat(11, 2, 5)]),
    upper('Frost Vault', 5, 1, [vaultEdits(), slab(0, 14)]),
    upper('Icicle Shelf', 6, 1, [slab(0, 14), plat(11, 4, 8)]),
    upper('Owl Ridge', 7, 1, [slab(0, 14), plat(12, 2, 4), plat(10, 7, 10)]),
    upper('Twin Drifts', 8, 1, [slab(0, 14), plat(11, 5, 9), plat(12, 11, 13)]),
    upper('Pine Stair', 9, 1, [slab(0, 2), ladderTop(3)]),
    upper('Pine Sky East', 10, 1, sky(plat(7, 3, 8), plat(10, 9, 13))),
    upper('Pine Sky East', 11, 1, sky(plat(6, 2, 6), plat(10, 8, 12)))
  ]
};

// ============================================================================
// Level 2: Ice Caverns  (12 columns x 2 screens, all 10 normal enemies)
// A two-storey cave: the ground gallery (ice floors, icicles, enemies) and
// the high bridge above (ladder at col 5; optional Kanu terminal + metal gate
// guarding a high one-way bridge with an energy refill in col 5). Both lead
// to the ice shrine: gem vault (col 8, upper), dark hollow with the generator
// (cols 6-7, upper), hail and icicles on the floor. Exit on the upper screen.
// ============================================================================

const L2 = {
  id: 'w2-2',
  name: 'Ice Caverns',
  backdrop: 'cavern',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('cavern-crab', 'ice-crab', 'normal', px(1, 11), 224, { pathMinX: px(1, 9), pathMaxX: px(1, 14) }),
    foe('cavern-penguin', 'penguin-sledder', 'normal', px(2, 3), 224, { pathMinX: px(2, 1), pathMaxX: px(2, 6) }),
    foe('cavern-roller', 'snow-roller', 'normal', px(3, 11), 224),
    foe('cavern-snowman', 'snowman-turret', 'normal', px(4, 2), 224),
    foe('cavern-owl', 'snow-owl', 'normal', px(6, 11), 118),
    foe('cavern-sentinel', 'frozen-sentinel', 'normal', px(6, 1) + 2, 192),
    foe('cavern-dropper', 'icicle-dropper', 'normal', px(6, 9) + 1, py(1, 86)),
    foe('cavern-wisp', 'chill-wisp', 'normal', px(7, 6), py(1, 112)),
    foe('cavern-bat', 'frozen-bat', 'normal', px(8, 11), py(1, 118)),
    foe('cavern-hail', 'hail-cloud', 'normal', px(9, 4), 104)
  ],
  hazards: [
    iceFloor(2, 5, 96),
    fallIcicle(3, 6), fallIcicle(3, 12),
    iceFloor(5, 9, 80),
    fallIcicle(6, 5), fallIcicle(6, 10),
    iceFloor(9, 2, 64),
    fallIcicle(9, 3), fallIcicle(9, 9)
  ],
  gadgets: [
    { id: 'term-cavern', type: 'spark-terminal', x: px(5, 5), feetY: py(1, 224), gates: ['gate-cavern'] },
    { id: 'gate-cavern', type: 'metal-gate', x: px(5, 8), y: py(1, 96), w: 16, h: 64 },
    { id: 'gen-cavern', type: 'generator', x: px(6, 12), feetY: py(1, 224), gates: [] },
    { id: 'dark-cavern', type: 'dark-area', x: px(7, 1), y: py(1, 112), w: 80, h: 48, requires: ['gen-cavern'] }
  ],
  barriers: [barrier('barrier-cavern', 'ice-wall', 8, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('health-1', 'health', px(5, 13) + 3, 224),
    pickup('life-1', 'life', px(3, 8), 160, { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', px(5, 3) + 3, py(1, 160)),
    pickup('health-dark-cavern', 'health', px(7, 2) + 8, py(1, 160)),
    gem('gem-8', 8, 1)
  ],
  checkpoints: [
    checkpoint('cp-2-a', px(3, 1), 192),
    checkpoint('cp-2-b', px(5, 8), 224),
    checkpoint('cp-2-c', px(6, 1), py(1, 224))
  ],
  gates: [],
  exit: { id: 'exit-w2-2', x: px(11, 11), y: py(1, 176), w: 24, h: 48 },
  palette: CAVERN_PALETTE,
  sections: [
    // ground row
    ground('Cavern Mouth', 0, [plat(11, 9, 12)]),
    ground('Ice Wall Walk', 1, [plat(11, 4, 8)]),
    ground('Slick Flats', 2, [plat(11, 2, 4), plat(12, 10, 12)]),
    ground('Frozen Stairs', 3, [rect(12, 0, 13, 2), plat(10, 5, 9)]),
    ground('Crystal Gap', 4, [plat(11, 2, 4), plat(12, 9, 12)], [[6, 2]]),
    ground('High Ice Bridge', 5, [plat(11, 0, 5), ladder(12)]),
    ground('Sentinel Hall', 6, [rect(12, 0, 13, 2), plat(11, 6, 9), plat(9, 10, 13)]),
    ground('Dark Hollow', 7, [plat(11, 5, 9)]),
    ground('Cavern Vault', 8, [plat(12, 3, 5)]),
    ground('Cavern Gate', 9, [plat(12, 1, 3), plat(11, 6, 10)]),
    ground('Frozen Run', 10, [plat(11, 6, 10), ladder(3)]),
    ground('Cavern Foot', 11, [plat(11, 6, 9), ladder(3)]),
    // upper row
    upper('Cavern Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Cavern Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Cavern Sky', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Cavern Sky', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Cavern Sky', 4, 1, sky(plat(6, 3, 7), plat(10, 9, 13))),
    upper('High Ice Bridge', 5, 1, [slab(0, 14), plat(10, 0, 14), ladderTop(12, 10, 1)]),
    upper('Sentinel Gallery', 6, 1, [slab(0, 14), plat(11, 5, 8)]),
    upper('Dark Hollow', 7, 1, [vaultEdits(), slab(0, 14)]),
    upper('Cavern Vault', 8, 1, [vaultEdits(), slab(0, 10)]),
    upper('Ice Shrine Approach', 9, 1, [slab(0, 14), plat(11, 4, 8), plat(10, 10, 13)]),
    upper('Frozen Stair Down', 10, 1, [slab(0, 14), ladderTop(3, 10, 1), plat(11, 7, 10)]),
    upper('Ice Shrine', 11, 1, [slab(0, 14), ladderTop(3, 10, 1), rect(0, 0, 1, 14)])
  ]
};

// ============================================================================
// Level 3: Blizzard Pass  (12 columns x 2 screens, 6 hard + 4 normal enemies)
// Parallel routes up the pass: the wind-blasted ground trail and the high
// snow shelf (ladder at col 5; wind gust, life pickup and checkpoint up top).
// Upper col 7 holds the dark hollow (generator on the same shelf), upper col 8
// the frost-vines vault and a drop back to the ground trail. Both routes meet
// at the ladder in col 9; the last climb at col 11 reaches the exit shrine.
// ============================================================================

const L3 = {
  id: 'w2-3',
  name: 'Blizzard Pass',
  backdrop: 'blizzard',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('pass-penguin', 'penguin-sledder', 'hard', px(1, 12), 224, { pathMinX: px(1, 10), pathMaxX: px(1, 14) }),
    foe('pass-roller', 'snow-roller', 'hard', px(2, 3), 224),
    foe('pass-owl', 'snow-owl', 'hard', px(3, 10), 112),
    foe('pass-crab', 'ice-crab', 'hard', px(4, 6), 224, { pathMinX: px(4, 5), pathMaxX: px(4, 8) }),
    foe('pass-wisp', 'chill-wisp', 'normal', px(4, 12), 112),
    foe('pass-sentinel', 'frozen-sentinel', 'normal', px(5, 7) + 2, 224),
    foe('pass-hail', 'hail-cloud', 'hard', px(6, 11), 104),
    foe('pass-bat', 'frozen-bat', 'hard', px(7, 11), 118),
    foe('pass-dropper', 'icicle-dropper', 'normal', px(8, 11) + 4, 86),
    foe('pass-snowman', 'snowman-turret', 'normal', px(9, 4), 224)
  ],
  hazards: [
    deepSnow(1, 2, 48),
    windGust(2, 4, 112, 0, { dir: -1 }),
    deepSnow(3, 11, 40),
    fallIcicle(3, 6), fallIcicle(3, 10),
    windGust(4, 6, 104, 0, { dir: -1 }),
    fallIcicle(6, 4),
    windGust(6, 6, 84, 1, { y: py(1, 110), h: 96, dir: 1 }),
    deepSnow(9, 1, 40),
    fallIcicle(9, 10)
  ],
  gadgets: [
    { id: 'gen-blizzard', type: 'generator', x: px(7, 11), feetY: py(1, 224), gates: [] },
    { id: 'dark-blizzard', type: 'dark-area', x: px(7, 1), y: py(1, 112), w: 80, h: 48, requires: ['gen-blizzard'] }
  ],
  barriers: [barrier('barrier-pass', 'frost-vines', 8, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('health-1', 'health', px(2, 13) + 3, 224),
    pickup('energy-2', 'weapon', px(5, 13) + 3, 224),
    pickup('life-1', 'life', px(6, 7), py(1, 160), { respawnSeconds: 0 }),
    pickup('health-dark-blizzard', 'health', px(7, 2) + 8, py(1, 160)),
    pickup('energy-3', 'weapon', px(8, 13) + 3, 224),
    gem('gem-8', 8, 1)
  ],
  checkpoints: [
    checkpoint('cp-3-a', px(3, 12) + 4, 224),
    checkpoint('cp-3-b', px(6, 1), py(1, 224)),
    checkpoint('cp-3-c', px(9, 1) + 8, 224)
  ],
  gates: [],
  exit: { id: 'exit-w2-3', x: px(11, 11), y: py(1, 176), w: 24, h: 48 },
  palette: BLIZZARD_PALETTE,
  sections: [
    // ground row
    ground('Pass Gate', 0, [plat(11, 9, 12)]),
    ground('Snowdrift Path', 1, [plat(11, 6, 9)]),
    ground('Windy Gully', 2, [plat(11, 2, 4), plat(12, 10, 12)]),
    ground('Blizzard Stairs', 3, [rect(12, 0, 13, 4), plat(11, 7, 10)]),
    ground('Ice Fall', 4, [plat(11, 2, 4)]),
    ground('Broken Pass', 5, [plat(11, 5, 7), ladder(12)], [[3, 2], [10, 2]]),
    ground('High Shelf', 6, [plat(11, 2, 5), plat(9, 8, 10), rect(12, 12, 13, 13)]),
    ground('Dark Hollow', 7, [plat(11, 5, 9)]),
    ground('Blizzard Landing', 8, [plat(12, 3, 5)]),
    ground('Ladder Shaft', 9, [plat(11, 6, 10), ladder(3)]),
    ground('Snow Run', 10, [plat(11, 4, 8), plat(12, 10, 12)]),
    ground('Pass Summit Foot', 11, [plat(11, 6, 9), ladder(3)]),
    // upper row
    upper('Pass Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Pass Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Pass Sky', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Pass Sky', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Pass Sky', 4, 1, sky(plat(6, 3, 7), plat(10, 9, 13))),
    upper('Pass Ridge', 5, 1, [slab(0, 14), ladderTop(12), plat(11, 2, 5)]),
    upper('High Shelf', 6, 1, [slab(0, 14), plat(12, 2, 4), plat(10, 6, 9)]),
    upper('Dark Hollow', 7, 1, [vaultEdits(), slab(0, 14)]),
    upper('Blizzard Vault', 8, 1, [vaultEdits(), slab(0, 10)]),
    upper('Pass Summit', 9, 1, [slab(0, 14), ladderTop(3, 10, 1), plat(11, 7, 10)]),
    upper('Summit Walk', 10, 1, [[14, 0, '##..###########'], [15, 0, '##..###########'], [16, 0, '##..###########'], plat(11, 6, 10)]),
    upper('Pass Summit', 11, 1, [slab(0, 14), ladderTop(3, 10, 1), rect(0, 0, 1, 14)])
  ]
};

// ============================================================================
// Level 4: Glacier Heart  (12 gameplay columns x 2 screens + Far Overlook and
// the two boss chamber sections copied from the test stage)
// All 10 enemies harder, ice floors, falling icicles, wind gust across the
// bridge in col 8, Kanu charged platforms (life pickup on the high block in
// col 2), the frost tunnel vault (generator on the upper floor, dark area),
// the optional spark terminal -> metal gate on the high bridge over col 8,
// the ice-wall gem vault on the upper screen (col 8), and the final drop back
// to the ground at col 7. Boss: Glacier Mammoth frees Cinder.
// ============================================================================

const testLevel = JSON.parse(readFileSync(new URL('../data/test-level.json', import.meta.url), 'utf8'));
const SHIFT = 5 * 240; // 12 gameplay columns -> Far Overlook at column 12 (was 7)

const L4 = {
  id: 'w2-4',
  name: 'Glacier Heart',
  backdrop: 'glacier',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 15 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('glacier-penguin', 'penguin-sledder', 'hard', px(1, 2), 224, { pathMinX: px(1, 1) + 4, pathMaxX: px(1, 8) }),
    foe('glacier-crab', 'ice-crab', 'hard', px(2, 1), 224, { pathMinX: px(2, 0) + 8, pathMaxX: px(2, 8) }),
    foe('glacier-roller', 'snow-roller', 'hard', px(3, 1), 224),
    foe('glacier-snowman', 'snowman-turret', 'hard', px(4, 1), 224),
    foe('glacier-sentinel', 'frozen-sentinel', 'hard', px(5, 11) + 2, 224),
    foe('glacier-wisp', 'chill-wisp', 'hard', px(6, 12), 112),
    foe('glacier-bat', 'frozen-bat', 'hard', px(7, 2), 118),
    foe('glacier-owl', 'snow-owl', 'hard', px(5, 9), py(1, 112)),
    foe('glacier-dropper', 'icicle-dropper', 'hard', px(9, 11) + 4, 86),
    foe('glacier-hail', 'hail-cloud', 'hard', px(10, 2), 104)
  ],
  hazards: [
    fallIcicle(0, 11),
    iceFloor(1, 10, 64),
    fallIcicle(3, 4), fallIcicle(3, 7), fallIcicle(3, 10),
    fallIcicle(4, 5), iceFloor(4, 8, 64),
    iceFloor(5, 8, 64),
    fallIcicle(7, 3), fallIcicle(7, 11),
    windGust(8, 2, 176, 0, { y: 80, h: 96, dir: 1, periodSeconds: 4.6, activeSeconds: 1.4, warnSeconds: 0.7, strength: 42 })
  ],
  gadgets: [
    { id: 'charged-a', type: 'charged-metal-platform', x: px(2, 2) + 8, y: 176, w: 48, h: 8 },
    { id: 'charged-b', type: 'charged-metal-platform', x: px(2, 6) + 8, y: 144, w: 48, h: 8 },
    { id: 'gen-glacier', type: 'generator', x: px(6, 11), feetY: py(1, 224), gates: [] },
    { id: 'dark-glacier', type: 'dark-area', x: px(6, 1), y: py(1, 112), w: 80, h: 48, requires: ['gen-glacier'] },
    { id: 'term-glacier', type: 'spark-terminal', x: px(7, 13), feetY: 224, gates: ['gate-glacier'] },
    { id: 'gate-glacier', type: 'metal-gate', x: px(8, 2), y: 112, w: 16, h: 64 }
  ],
  barriers: [barrier('barrier-glacier', 'ice-wall', 8, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('life-1', 'life', px(2, 11), 128, { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', px(5, 13) + 3, 224),
    pickup('health-dark-glacier', 'health', px(6, 2) + 8, py(1, 160)),
    pickup('health-1', 'health', px(7, 10) + 3, 224),
    pickup('boss-energy-a', 'weapon', 2008 + SHIFT, 224, { respawnSeconds: 2 }),
    pickup('boss-energy-b', 'weapon', 2320 + SHIFT, 224, { respawnSeconds: 2 }),
    gem('gem-9', 8, 1)
  ],
  checkpoints: [
    checkpoint('cp-4-a', px(2, 14) + 4, 224),
    checkpoint('cp-4-b', px(5, 1), py(1, 224)),
    checkpoint('cp-4-c', px(9, 12) + 4, 224)
  ],
  gates: [],
  exit: { id: 'exit-w2-4', x: 1896 + SHIFT, y: 176, w: 24, h: 48 },
  bossRoom: {
    bossId: 'glacier-mammoth',
    bossHomeX: 2168 + SHIFT,
    camera: { x: 1920 + SHIFT, section: 14, name: 'Boss Chamber' },
    arena: { left: 1952 + SHIFT, right: 2384 + SHIFT, floorY: 224, entryX: 1968 + SHIFT },
    door: { x: 1920 + SHIFT, y: 16, w: 16, h: 208 },
    entryDoor: { x: 1808 + SHIFT, y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: 1792 + SHIFT, y: 188 },
    theme: 'glacier'
  },
  palette: GLACIER_PALETTE,
  sections: [
    // ground row
    ground('Glacier Gate', 0, [plat(11, 9, 12)]),
    ground('Frozen Steps', 1, [plat(11, 4, 7)]),
    ground('Kanu Lift', 2, [rect(8, 9, 9, 13)]),
    ground('Icefall Alley', 3, [plat(11, 6, 9)]),
    ground('Frozen Flats', 4, [plat(11, 3, 5), ladder(12)]),
    ground('Glacier Stairs', 5, [plat(11, 0, 4)]),
    ground('Frost Tunnel', 6, [plat(11, 4, 8)]),
    ground('Frozen Gap', 7, [plat(12, 6, 9)]),
    ground('Bridge of Frost', 8, [plat(11, 0, 14)]),
    ground('Ladder Shaft', 9, [plat(11, 6, 10), ladder(3)]),
    ground('Snowdrift Run', 10, [plat(11, 4, 8), plat(12, 10, 13)]),
    ground('Last Gate', 11, [plat(11, 6, 9)]),
    { name: 'Far Overlook', col: 12, row: 0, tiles: [...testLevel.sections[7].tiles] },
    { name: 'Boss Chamber West', col: 13, row: 0, tiles: [...testLevel.sections[8].tiles] },
    { name: 'Boss Chamber East', col: 14, row: 0, tiles: [...testLevel.sections[9].tiles] },
    // upper row
    upper('Glacier Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Glacier Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Glacier Sky', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Glacier Sky', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Kanu Ascent', 4, 1, [slab(0, 14), ladderTop(12), plat(11, 2, 5)]),
    upper('Frozen Terrace', 5, 1, [slab(0, 14), plat(11, 5, 8)]),
    upper('Frost Tunnel', 6, 1, [vaultEdits(), slab(0, 14)]),
    upper('Frozen Gap', 7, 1, [slab(0, 10), plat(11, 3, 6)]),
    upper('Last Ascent', 8, 1, [vaultEdits(), slab(0, 14)]),
    upper('Summit Descent', 9, 1, [slab(0, 14), ladderTop(3, 10, 1), plat(11, 8, 11)]),
    upper('Glacier Sky East', 10, 1, sky(plat(7, 3, 8), plat(10, 9, 13))),
    upper('Glacier Sky East', 11, 1, sky(plat(6, 2, 6), plat(10, 8, 12))),
    upper('Glacier Sky East', 12, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Glacier Sky East', 13, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Glacier Sky East', 14, 1, sky(plat(6, 3, 8), plat(10, 9, 13)))
  ]
};

const LEVELS = [L1, L2, L3, L4];
const FILE_NAMES = {
  'w2-1': 'level1_pines.json',
  'w2-2': 'level2_cavern.json',
  'w2-3': 'level3_blizzard.json',
  'w2-4': 'level4_glacier.json'
};
const GROUND_TYPES = ['snow-roller', 'penguin-sledder', 'ice-crab', 'snowman-turret', 'frozen-sentinel'];

export { L1, L2, L3, L4, LEGEND, GROUND_TYPES };

if (import.meta.main) {
mkdirSync(new URL('../data/world2/', import.meta.url), { recursive: true });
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
  const file = new URL(`../data/world2/${FILE_NAMES[lv.id]}`, import.meta.url);
  writeFileSync(file, JSON.stringify(full, null, 2) + '\n');
  console.log(`${lv.id} ${lv.name}: ${stats.columns}x${stats.screenRows} screens, ${stats.width}x${stats.height}px, ${stats.reachableNodes} reachable spots, ${stats.enemies} enemies, ${stats.hazards} hazards, ${stats.gadgets} gadgets, ${stats.pickups} pickups, ${stats.barriers} barriers -> ${FILE_NAMES[lv.id]}`);
}
if (!ok) process.exit(1);
}
