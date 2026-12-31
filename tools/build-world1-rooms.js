// Builds the four World 1 level files as room mazes. One room is exactly one
// screen (480 x 272 px = 30 x 17 tiles of 16 px, see tools/room-kit.js). Each
// room stores its own tile grid and links to the rooms on each side, so the
// camera snaps room by room and checkpoints remember the room they sit in.
//
// The four themes, enemies, hazards, secrets, gadgets, sister power barriers
// and the Scorch Sphinx boss room of the old World 1 are kept. Every level has
// a main route to its exit room, another route that skips part of the main
// path, dead-end rooms with pickups or enemies, and one secret room with the
// world's rainbow gem behind a sister power barrier.
//
// Run: bun tools/build-world1-rooms.js
// (Do not run tools/build-world1-levels.js afterwards: that is the old flat
// World 1 builder and overwrites these files.)
import { writeFileSync, mkdirSync } from 'node:fs';
import {
  room, rect, plat, ladderUp, ladderTop, hole, RX, RY, RF, LEGEND, ROOM_CFG, validateRoomLevel
} from './room-kit.js';

const G = 224; // ground floor feet y (world)

// ---------- enemy / hazard / pickup / gadget helpers ----------

function foe(id, type, variant, x, feetY, extra = {}) {
  const def = { id, type, x, feetY, ...extra };
  if (variant === 'hard') def.variant = 'hard';
  return def;
}
const vent = (x, feetY = G, phase = 0) => ({ type: 'steam-vent', x, w: 16, feetY, phase });
const ashPool = (x, y = 216, w = 48) => ({ type: 'sinking-ash', x, y, w, h: 8 });
const lavaPool = (x, y = 216, w = 32) => ({ type: 'lava', x, y, w, h: 8 });
const rock = (x, topY = 80, floorY = G) => ({ type: 'falling-rock', x, span: 16, topY, floorY });
const haze = (x, y, w, h) => ({ type: 'heat-haze', x, y, w, h });
const pickup = (id, kind, x, feetY, extra = {}) => ({ id, kind, x, feetY, respawnSeconds: 5, ...extra });
const gemPickup = (id, gemId, x, feetY) => ({ id, kind: 'gem', gemId, x, feetY, respawnSeconds: 0 });
const checkpoint = (id, x, feetY) => ({ id, x, feetY, respawnX: x });

// Power barrier in the doorway edge of the room that leads to the secret
// room: side is the edge of the entrance room (where the barrier stands).
function doorBarrier(id, type, entrance, side) {
  if (side === 'left') return { id, type, x: RX(entrance, 0), y: RY(entrance, 160), w: 16, h: 64 };
  return { id, type, x: RX(entrance, 29), y: RY(entrance, 160), w: 16, h: 64 };
}

// Secret gem room: one-tile dais between two short pillars.
const vaultEdits = () => [rect(13, 12, 13, 17), rect(12, 10, 13, 10), rect(12, 18, 13, 18)];

// Ladder landing (right side, col 26) with a step-down platform chain to the
// left doorway. The chain reaches local row 11/12; the floor below is open.
const LANDING_26_LEFT_CHAIN = [
  plat(11, 20, 23), plat(12, 16, 18), plat(11, 11, 13), plat(12, 7, 9), plat(11, 2, 4)
];

function makeLevel(def) {
  const lv = {
    id: def.id,
    name: def.name,
    backdrop: def.backdrop,
    tileSize: 16,
    roomSize: { cols: 30, rows: 17 },
    startRoom: def.startRoom ?? 'r0',
    spawn: def.spawn ?? { x: 44, y: 188, facing: 1 },
    movingPlatforms: [],
    enemies: def.enemies ?? [],
    hazards: def.hazards ?? [],
    gadgets: def.gadgets ?? [],
    barriers: def.barriers ?? [],
    pickups: def.pickups ?? [],
    checkpoints: def.checkpoints ?? [],
    gates: []
  };
  if (def.exit) lv.exit = def.exit;
  if (def.bossRoom) lv.bossRoom = def.bossRoom;
  lv.palette = def.palette;
  lv.legend = LEGEND;
  lv.rooms = def.rooms;
  return lv;
}
const byId = (rooms) => Object.fromEntries(rooms.map((r) => [r.id, r]));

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
// Level 1: Sunbaked Dunes  (7 columns x 2 rows, 12 rooms, 5 normal enemies)
// Ground route: Dune Gate > Crawler Sands > Step Ridge > Needle Gap > Cactus
// Row > Ladder Shaft > Dune Hollow (dead-end: health, sand-hopper).
// Ridge route: from Step Ridge the ladder at col 26 climbs to Dune Ridge;
// Dune Ridge leads left to the Gem Alcove (secret, rainbow gem behind the
// vines barrier) and right across High Terrace and Sentry Shelf (life pickup,
// sandstone sentry) to the Dune Shrine, the exit room, which also has the
// ladder down to Ladder Shaft.
// ============================================================================

const L1_ROOMS = [
  room('r0', 'Dune Gate', 0, 0, { right: 'r1' }),
  room('r1', 'Crawler Sands', 1, 0, { left: 'r0', right: 'r2' }),
  room('r2', 'Step Ridge', 2, 0, { left: 'r1', right: 'r3', up: 'u2' }, [
    rect(13, 1, 13, 2), rect(12, 3, 13, 6), ladderUp(26)
  ]),
  room('r3', 'Needle Gap', 3, 0, { left: 'r2', right: 'r4' }, [
    hole(8, 10), plat(11, 4, 7), plat(9, 12, 15)
  ]),
  room('r4', 'Cactus Row', 4, 0, { left: 'r3', right: 'r5' }, [
    hole(10, 11), rect(11, 15, 13, 21)
  ]),
  room('r5', 'Ladder Shaft', 5, 0, { left: 'r4', right: 'r6', up: 'u5' }, [ladderUp(20)]),
  room('r6', 'Dune Hollow', 6, 0, { left: 'r5' }, [plat(11, 8, 11), plat(9, 14, 17)]),
  room('u1', 'Gem Alcove', 1, 1, { right: 'u2' }, [...vaultEdits()]),
  room('u2', 'Dune Ridge', 2, 1, { left: 'u1', right: 'u3', down: 'r2' }, [
    ladderTop(26), ...LANDING_26_LEFT_CHAIN
  ]),
  room('u3', 'High Terrace', 3, 1, { left: 'u2', right: 'u4' }, [
    plat(11, 5, 8), plat(9, 11, 14), plat(11, 18, 21)
  ]),
  room('u4', 'Sentry Shelf', 4, 1, { left: 'u3', right: 'u5' }, [plat(11, 8, 11)]),
  room('u5', 'Dune Shrine', 5, 1, { left: 'u4', down: 'r5' }, [ladderTop(20)])
];
const L1R = byId(L1_ROOMS);

const L1 = makeLevel({
  id: 'w1-1', name: 'Sunbaked Dunes', backdrop: 'dunes', palette: DUNES_PALETTE, rooms: L1_ROOMS,
  enemies: [
    foe('hop-1', 'sand-hopper', 'normal', RX(L1R.r6, 6), G, { rangeMinX: RX(L1R.r6, 3), rangeMaxX: RX(L1R.r6, 26) }),
    foe('crawl-1', 'dune-crawler', 'normal', RX(L1R.r1, 11), G, { rangeMinX: RX(L1R.r1, 4), rangeMaxX: RX(L1R.r1, 25) }),
    foe('beetle-1', 'sun-beetle', 'normal', RX(L1R.r2, 14) + 8, G, { pathMinX: RX(L1R.r2, 12), pathMaxX: RX(L1R.r2, 24) }),
    foe('cactus-1', 'cactoid-turret', 'normal', RX(L1R.r4, 17) + 2, RY(L1R.r4, 176)),
    foe('sentry-1', 'sandstone-sentry', 'normal', RX(L1R.u4, 22) + 2, RF(L1R.u4))
  ],
  hazards: [],
  gadgets: [],
  barriers: [doorBarrier('barrier-dunes', 'vines', L1R.u2, 'left')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L1R.r0, 11) + 3, G),
    pickup('energy-2', 'weapon', RX(L1R.u5, 12) + 3, RF(L1R.u5)),
    pickup('health-1', 'health', RX(L1R.r6, 14) + 3, RY(L1R.r6, 144)),
    pickup('life-1', 'life', RX(L1R.u4, 8), RY(L1R.u4, 176), { respawnSeconds: 0 }),
    gemPickup('gem-4', 'w1', RX(L1R.u1, 14) + 4, RY(L1R.u1, 208))
  ],
  checkpoints: [
    checkpoint('cp-1-a', RX(L1R.r2, 9), G),
    checkpoint('cp-1-b', RX(L1R.r5, 5), G)
  ],
  exit: { id: 'exit-w1-1', x: RX(L1R.u5, 24), y: RY(L1R.u5, 176), w: 24, h: 48 }
});

// ============================================================================
// Level 2: Red Rock Canyon  (8 columns x 3 rows, 13 rooms, all 10 normal foes)
// Ground route: Canyon Mouth > Rock Arch > Heat Flats > Burrow Rise > Tar Pit
// Lookout (spark terminal for the metal gate in Cliff Walk). Burrow Rise and
// Tar Pit Lookout both climb ladders to the cliff. Cliff Walk holds the gated
// ladder to Cliff Overlook (dead-end: health) and links Mirage Shelf > Canyon
// Gate (life, dust devil, moth), then the ladder at col 8 drops to Canyon
// Floor (checkpoint, sentry) > Canyon Exit. Cliff Rise also links left to
// Canyon Secret (gem behind the weak-wall barrier).
// ============================================================================

const L2_ROOMS = [
  room('r0', 'Canyon Mouth', 0, 0, { right: 'r1' }),
  room('r1', 'Rock Arch', 1, 0, { left: 'r0', right: 'r2' }),
  room('r2', 'Heat Flats', 2, 0, { left: 'r1', right: 'r3' }, [hole(24, 25)]),
  room('r3', 'Burrow Rise', 3, 0, { left: 'r2', right: 'r4', up: 'u3' }, [
    rect(12, 1, 13, 3), plat(11, 5, 9), ladderUp(26)
  ]),
  room('r4', 'Tar Pit Lookout', 4, 0, { left: 'r3', up: 'u4' }, [
    ladderUp(26), hole(6, 7), rect(12, 9, 13, 11)
  ]),
  room('r6', 'Canyon Floor', 6, 0, { right: 'r7', up: 'u6' }, [ladderUp(8)]),
  room('r7', 'Canyon Exit', 7, 0, { left: 'r6' }),
  room('u2', 'Canyon Secret', 2, 1, { right: 'u3' }, [...vaultEdits()]),
  room('u3', 'Cliff Rise', 3, 1, { left: 'u2', right: 'u4', down: 'r3' }, [
    ladderTop(26), ...LANDING_26_LEFT_CHAIN
  ]),
  room('u4', 'Cliff Walk', 4, 1, { left: 'u3', right: 'u5', up: 'u4b', down: 'r4' }, [
    ladderTop(26), ladderUp(8), plat(11, 10, 14)
  ]),
  room('u4b', 'Cliff Overlook', 4, 2, { down: 'u4' }, [ladderTop(8)]),
  room('u5', 'Mirage Shelf', 5, 1, { left: 'u4', right: 'u6' }, [
    rect(11, 6, 13, 10), plat(11, 18, 22)
  ]),
  room('u6', 'Canyon Gate', 6, 1, { left: 'u5', down: 'r6' }, [ladderTop(8), plat(11, 14, 17)])
];
const L2R = byId(L2_ROOMS);

const L2 = makeLevel({
  id: 'w1-2', name: 'Red Rock Canyon', backdrop: 'canyon', palette: CANYON_PALETTE, rooms: L2_ROOMS,
  enemies: [
    foe('canyon-hop', 'sand-hopper', 'normal', RX(L2R.r1, 11), G, { rangeMinX: RX(L2R.r1, 6), rangeMaxX: RX(L2R.r1, 26) }),
    foe('canyon-beetle', 'sun-beetle', 'normal', RX(L2R.r1, 3), G, { pathMinX: RX(L2R.r1, 1), pathMaxX: RX(L2R.r1, 7) }),
    foe('canyon-crawler', 'dune-crawler', 'normal', RX(L2R.r2, 8), G, { rangeMinX: RX(L2R.r2, 2), rangeMaxX: RX(L2R.r2, 22) }),
    foe('canyon-tarpot', 'tar-pot', 'normal', RX(L2R.r4, 16), G),
    foe('canyon-vulture', 'vulture-drone', 'normal', RX(L2R.u4, 14), RY(L2R.u4, 118), { pathW: 56 }),
    foe('canyon-cactus', 'cactoid-turret', 'normal', RX(L2R.u5, 8) + 2, RY(L2R.u5, 176)),
    foe('canyon-wisp', 'mirage-wisp', 'normal', RX(L2R.u5, 14), RY(L2R.u5, 112)),
    foe('canyon-devil', 'dust-devil', 'normal', RX(L2R.u6, 22), RY(L2R.u6, 112)),
    foe('canyon-moth', 'cinder-moth', 'normal', RX(L2R.u6, 14), RY(L2R.u6, 104)),
    foe('canyon-sentry', 'sandstone-sentry', 'normal', RX(L2R.r6, 20) + 2, G)
  ],
  hazards: [
    haze(RX(L2R.r2, 2), 150, 176, 70),
    haze(RX(L2R.r4, 8), 120, 104, 70),
    haze(RX(L2R.u5, 8), RY(L2R.u5, 140), 160, 70)
  ],
  gadgets: [
    { id: 'term-canyon', type: 'spark-terminal', x: RX(L2R.r4, 10), feetY: 192, gates: ['gate-canyon'] },
    { id: 'gate-canyon', type: 'metal-gate', x: RX(L2R.u4, 8), y: RY(L2R.u4, 160), w: 16, h: 64 }
  ],
  barriers: [doorBarrier('barrier-canyon', 'weak-wall', L2R.u3, 'left')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L2R.r0, 10) + 3, G),
    pickup('health-1', 'health', RX(L2R.u4b, 14) + 3, RF(L2R.u4b)),
    pickup('energy-2', 'weapon', RX(L2R.u5, 19) + 3, RY(L2R.u5, 176)),
    pickup('life-1', 'life', RX(L2R.u6, 14), RY(L2R.u6, 176), { respawnSeconds: 0 }),
    gemPickup('gem-8', 'w1', RX(L2R.u2, 14) + 4, RY(L2R.u2, 208))
  ],
  checkpoints: [
    checkpoint('cp-2-a', RX(L2R.r3, 10), G),
    checkpoint('cp-2-b', RX(L2R.u4, 20), RF(L2R.u4)),
    checkpoint('cp-2-c', RX(L2R.r6, 4), G)
  ],
  exit: { id: 'exit-w1-2', x: RX(L2R.r7, 20), y: 176, w: 24, h: 48 }
});

// ============================================================================
// Level 3: Ashfall Ridge  (9 columns x 2 rows, 14 rooms, 6 hard + 4 normal)
// Ground route: Ash Gate > Cinder Path > Sinking Flats > Steam Stairs > Ash
// Whirl > Generator Run (generator for the dark hollow) > Ash Landing > Ladder
// Shaft > Ash Run (dead-end: mirage wisp); the ladder at col 26 climbs to Ash
// Summit (exit). The other route climbs at Ash Whirl (col 26) to Smoke Stair,
// crosses Ash Ridge Top (life, cactus; ladder down to Generator Run at col 22;
// cracked-rock barrier to the Ash Vault gem room) and its left doorway leads
// to Dark Hollow (dead-end: health in the dark area). Smoke Stair has a
// platform chain back down to its left doorway.
// ============================================================================

const L3_ROOMS = [
  room('r0', 'Ash Gate', 0, 0, { right: 'r1' }),
  room('r1', 'Cinder Path', 1, 0, { left: 'r0', right: 'r2' }),
  room('r2', 'Sinking Flats', 2, 0, { left: 'r1', right: 'r3' }),
  room('r3', 'Steam Stairs', 3, 0, { left: 'r2', right: 'r4' }, [rect(13, 1, 13, 3), rect(12, 4, 13, 7)]),
  room('r4', 'Ash Whirl', 4, 0, { left: 'r3', right: 'r5', up: 'u4' }, [ladderUp(26), plat(11, 2, 5)]),
  room('r5', 'Generator Run', 5, 0, { left: 'r4', right: 'r6', up: 'u5' }, [ladderUp(22), plat(11, 5, 9)]),
  room('r6', 'Ash Landing', 6, 0, { left: 'r5', right: 'r7' }, [plat(12, 3, 5)]),
  room('r7', 'Ladder Shaft', 7, 0, { left: 'r6', right: 'r8', up: 'u7' }, [ladderUp(26)]),
  room('r8', 'Ash Run', 8, 0, { left: 'r7' }, [plat(11, 4, 8), plat(12, 10, 12)]),
  room('u3', 'Dark Hollow', 3, 1, { right: 'u4' }, [plat(11, 4, 7)]),
  room('u4', 'Smoke Stair', 4, 1, { left: 'u3', right: 'u5', down: 'r4' }, [
    ladderTop(26), plat(11, 20, 23), plat(12, 15, 17), plat(11, 10, 14)
  ]),
  room('u5', 'Ash Ridge Top', 5, 1, { left: 'u4', right: 'u6', down: 'r5' }, [
    ladderTop(22), plat(11, 10, 13), rect(11, 14, 13, 19)
  ]),
  room('u6', 'Ash Vault', 6, 1, { left: 'u5' }, [...vaultEdits()]),
  room('u7', 'Ash Summit', 7, 1, { down: 'r7' }, [ladderTop(26)])
];
const L3R = byId(L3_ROOMS);

const L3 = makeLevel({
  id: 'w1-3', name: 'Ashfall Ridge', backdrop: 'ashfall', palette: ASHFALL_PALETTE, rooms: L3_ROOMS,
  enemies: [
    foe('ash-hop', 'sand-hopper', 'hard', RX(L3R.r1, 12), G, { rangeMinX: RX(L3R.r1, 7), rangeMaxX: RX(L3R.r1, 27) }),
    foe('ash-beetle', 'sun-beetle', 'hard', RX(L3R.r1, 3), G, { pathMinX: RX(L3R.r1, 1), pathMaxX: RX(L3R.r1, 6) }),
    foe('ash-vulture', 'vulture-drone', 'hard', RX(L3R.r3, 16), 118, { pathW: 64 }),
    foe('ash-devil', 'dust-devil', 'hard', RX(L3R.r4, 10), 112),
    foe('ash-crawler', 'dune-crawler', 'normal', RX(L3R.r2, 11), G, { rangeMinX: RX(L3R.r2, 2), rangeMaxX: RX(L3R.r2, 27) }),
    foe('ash-tarpot', 'tar-pot', 'normal', RX(L3R.r5, 3), G),
    foe('ash-wisp', 'mirage-wisp', 'normal', RX(L3R.r8, 15), 112),
    foe('ash-cactus', 'cactoid-turret', 'hard', RX(L3R.u5, 16) + 2, RY(L3R.u5, 176)),
    foe('ash-moth', 'cinder-moth', 'hard', RX(L3R.u4, 14), RY(L3R.u4, 104)),
    foe('ash-sentry', 'sandstone-sentry', 'normal', RX(L3R.r7, 12) + 2, G)
  ],
  hazards: [
    vent(RX(L3R.r1, 8), G, 0.12), vent(RX(L3R.r1, 20), G, 0.58),
    ashPool(RX(L3R.r2, 4)), ashPool(RX(L3R.r2, 16)),
    vent(RX(L3R.r3, 5), 192, 0.3), vent(RX(L3R.r3, 6), 192, 0.74),
    ashPool(RX(L3R.r4, 12)),
    vent(RX(L3R.r5, 17), G, 0.47),
    ashPool(RX(L3R.r6, 9))
  ],
  gadgets: [
    { id: 'gen-ash', type: 'generator', x: RX(L3R.r5, 12), feetY: G, gates: [] },
    { id: 'dark-ash', type: 'dark-area', x: RX(L3R.u3, 1), y: RY(L3R.u3, 112), w: 208, h: 112, requires: ['gen-ash'] }
  ],
  barriers: [doorBarrier('barrier-ash', 'cracked-rock', L3R.u5, 'right')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L3R.r0, 10) + 3, G),
    pickup('health-1', 'health', RX(L3R.r2, 13) + 3, G),
    pickup('energy-2', 'weapon', RX(L3R.r6, 14) + 3, G),
    pickup('life-1', 'life', RX(L3R.u5, 10), RY(L3R.u5, 176), { respawnSeconds: 0 }),
    pickup('health-dark-ash', 'health', RX(L3R.u3, 4) + 8, RY(L3R.u3, 176)),
    pickup('energy-3', 'weapon', RX(L3R.u7, 12) + 3, RF(L3R.u7)),
    gemPickup('gem-8', 'w1', RX(L3R.u6, 14) + 4, RY(L3R.u6, 208))
  ],
  checkpoints: [
    checkpoint('cp-3-a', RX(L3R.r3, 12) + 4, G),
    checkpoint('cp-3-b', RX(L3R.u4, 4), RF(L3R.u4)),
    checkpoint('cp-3-c', RX(L3R.r7, 3) + 8, G)
  ],
  exit: { id: 'exit-w1-3', x: RX(L3R.u7, 22), y: RY(L3R.u7, 176), w: 24, h: 48 }
});

// ============================================================================
// Level 4: Volcano Core  (9 columns x 2 rows, 14 rooms, all 10 hard foes)
// Ground route: Volcano Gate > Ember Steps > Kanu Lift (charged platforms and
// the life pickup on the high block) > Rockfall Alley (spark terminal for the
// metal gate in Steam Cracks) > Magma Flats > Steam Cracks > Smoke Tunnel >
// Far Overlook (exit arch and the Scorch Sphinx stone door) > Boss Chamber.
// The other route climbs at Magma Flats (col 26) to Kanu Ascent, crosses
// Smoke Tunnel (generator for its dark area, health in the dark) and High
// Ascent (wood-barrier to the Last Ascent gem room), then drops through the
// floor hole to ground Smoke Tunnel. Ember Shelf is a dead-end off Kanu
// Ascent (health, cinder moth).  Boss Chamber is one room; its left wall is
// the boss door and stays solid.
// ============================================================================

const L4_ROOMS = [
  room('r0', 'Volcano Gate', 0, 0, { right: 'r1' }),
  room('r1', 'Ember Steps', 1, 0, { left: 'r0', right: 'r2' }, [plat(11, 4, 7)]),
  room('r2', 'Kanu Lift', 2, 0, { left: 'r1', right: 'r3' }, [rect(8, 9, 13, 13)]),
  room('r3', 'Rockfall Alley', 3, 0, { left: 'r2', right: 'r4' }, [plat(11, 6, 9)]),
  room('r4', 'Magma Flats', 4, 0, { left: 'r3', right: 'r5', up: 'u4' }, [ladderUp(26), plat(11, 3, 5)]),
  room('r5', 'Steam Cracks', 5, 0, { left: 'r4', right: 'r6' }, [plat(11, 2, 24)]),
  room('r6', 'Smoke Tunnel', 6, 0, { left: 'r5', right: 'r7' }, [plat(11, 4, 8), plat(9, 24, 27)]),
  room('r7', 'Far Overlook', 7, 0, { left: 'r6', right: 'r8' }, [rect(10, 29, 13, 29)]),
  room('r8', 'Boss Chamber', 8, 0, { left: 'r7' }, [rect(0, 0, 0, 29), rect(10, 0, 13, 0)]),
  room('u3', 'Ember Shelf', 3, 1, { right: 'u4' }, [plat(11, 4, 8)]),
  room('u4', 'Kanu Ascent', 4, 1, { left: 'u3', right: 'u5', down: 'r4' }, [
    ladderTop(26), plat(11, 6, 9), plat(9, 14, 17)
  ]),
  room('u5', 'Smoke Tunnel', 5, 1, { left: 'u4', right: 'u6' }, [plat(11, 5, 9)]),
  room('u6', 'High Ascent', 6, 1, { left: 'u5', right: 'u7', down: 'r6' }, [hole(20, 22), plat(11, 3, 6)]),
  room('u7', 'Last Ascent', 7, 1, { left: 'u6' }, [...vaultEdits()])
];
const L4R = byId(L4_ROOMS);

const L4 = makeLevel({
  id: 'w1-4', name: 'Volcano Core', backdrop: 'volcano', palette: VOLCANO_PALETTE, rooms: L4_ROOMS,
  enemies: [
    foe('vol-hop', 'sand-hopper', 'hard', RX(L4R.r1, 2), G, { rangeMinX: 500, rangeMaxX: 608 }),
    foe('vol-crawler', 'dune-crawler', 'hard', RX(L4R.r2, 17), G, { rangeMinX: 1184, rangeMaxX: 1408 }),
    foe('vol-beetle', 'sun-beetle', 'hard', RX(L4R.r3, 2) + 8, G, { pathMinX: 1462, pathMaxX: 1540 }),
    foe('vol-tarpot', 'tar-pot', 'hard', RX(L4R.r4, 2), G),
    foe('vol-cactus', 'cactoid-turret', 'hard', RX(L4R.r5, 21) + 2, G),
    foe('vol-vulture', 'vulture-drone', 'hard', RX(L4R.r5, 12), 118, { pathW: 64 }),
    foe('vol-wisp', 'mirage-wisp', 'hard', RX(L4R.r6, 12), 112),
    foe('vol-devil', 'dust-devil', 'hard', RX(L4R.u4, 14), RY(L4R.u4, 112)),
    foe('vol-moth', 'cinder-moth', 'hard', RX(L4R.u3, 18), RY(L4R.u3, 104)),
    foe('vol-sentry', 'sandstone-sentry', 'hard', RX(L4R.r6, 14) + 2, G)
  ],
  hazards: [
    lavaPool(RX(L4R.r1, 9)), rock(RX(L4R.r1, 11)),
    rock(RX(L4R.r3, 4)), rock(RX(L4R.r3, 12)), rock(RX(L4R.r3, 20)),
    lavaPool(RX(L4R.r4, 8)), lavaPool(RX(L4R.r4, 18)), rock(RX(L4R.r4, 14)),
    lavaPool(RX(L4R.r5, 10)), lavaPool(RX(L4R.r5, 16)), rock(RX(L4R.r5, 13)), rock(RX(L4R.r5, 24)),
    rock(RX(L4R.r6, 16))
  ],
  gadgets: [
    { id: 'charged-a', type: 'charged-metal-platform', x: RX(L4R.r2, 2) + 8, y: 176, w: 48, h: 8 },
    { id: 'charged-b', type: 'charged-metal-platform', x: 1064, y: 144, w: 48, h: 8 },
    { id: 'gen-volcano', type: 'generator', x: RX(L4R.u5, 22), feetY: RF(L4R.u5), gates: [] },
    { id: 'dark-volcano', type: 'dark-area', x: RX(L4R.u5, 1), y: RY(L4R.u5, 112), w: 208, h: 112, requires: ['gen-volcano'] },
    { id: 'term-volcano', type: 'spark-terminal', x: RX(L4R.r3, 26), feetY: G, gates: ['gate-volcano'] },
    { id: 'gate-volcano', type: 'metal-gate', x: RX(L4R.r5, 6), y: 112, w: 16, h: 64 }
  ],
  barriers: [doorBarrier('barrier-volcano', 'wood-barrier', L4R.u6, 'right')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L4R.r0, 10) + 3, G),
    pickup('life-1', 'life', RX(L4R.r2, 11), RY(L4R.r2, 128), { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', RX(L4R.r5, 4) + 3, G),
    pickup('health-dark-volcano', 'health', RX(L4R.u5, 2) + 8, RF(L4R.u5)),
    pickup('health-1', 'health', RX(L4R.u3, 4) + 3, RY(L4R.u3, 176)),
    pickup('boss-energy-a', 'weapon', 3928, G, { respawnSeconds: 2 }),
    pickup('boss-energy-b', 'weapon', 4240, G, { respawnSeconds: 2 }),
    gemPickup('gem-9', 'w1', RX(L4R.u7, 14) + 4, RY(L4R.u7, 208))
  ],
  checkpoints: [
    checkpoint('cp-4-a', RX(L4R.r2, 20) + 4, G),
    checkpoint('cp-4-b', RX(L4R.u4, 5), RF(L4R.u4)),
    checkpoint('cp-4-c', RX(L4R.r6, 26) + 4, G)
  ],
  exit: { id: 'exit-w1-4', x: 3816, y: 176, w: 24, h: 48 },
  bossRoom: {
    bossId: 'scorch-sphinx',
    bossHomeX: 4088,
    camera: { x: 3840, name: 'Boss Chamber' },
    arena: { left: 3872, right: 4304, floorY: 224, entryX: 3888 },
    door: { x: 3840, y: 16, w: 16, h: 208 },
    entryDoor: { x: 3728, y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: 3712, y: 188 }
  }
});

// ---------- validate and write ----------

const LEVELS = [L1, L2, L3, L4];
const FILE_NAMES = {
  'w1-1': 'level1_dunes.json',
  'w1-2': 'level2_canyon.json',
  'w1-3': 'level3_ashfall.json',
  'w1-4': 'level4_volcano.json'
};
const GROUND_TYPES = ['sand-hopper', 'sun-beetle', 'dune-crawler', 'tar-pot', 'cactoid-turret', 'sandstone-sentry'];

export { L1, L2, L3, L4 };

if (import.meta.main) {
  mkdirSync(new URL('../data/world1/', import.meta.url), { recursive: true });
  let ok = true;
  for (const lv of LEVELS) {
    const { problems, stats } = validateRoomLevel(lv, { groundTypes: GROUND_TYPES });
    if (problems.length) {
      ok = false;
      console.error(`INVALID ${lv.id} (${lv.name}):`);
      for (const p of problems) console.error(`  - ${p}`);
      continue;
    }
    const file = new URL(`../data/world1/${FILE_NAMES[lv.id]}`, import.meta.url);
    writeFileSync(file, JSON.stringify(lv, null, 2) + '\n');
    console.log(`${lv.id} ${lv.name}: ${stats.rooms} rooms (${stats.columns}x${stats.screenRows}), ${stats.width}x${stats.height}px, ${stats.reachable} reachable spots, ${stats.enemies} enemies, ${stats.hazards} hazards, ${stats.gadgets} gadgets, ${stats.pickups} pickups, ${stats.barriers} barriers, ${stats.checkpoints} checkpoints -> ${FILE_NAMES[lv.id]}`);
    console.log(`  main path: ${stats.mainPath}`);
  }
  if (!ok) process.exit(1);
}
