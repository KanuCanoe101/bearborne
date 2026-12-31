// Builds the four World 2 (Cinder's World) level files as room mazes. One
// room is exactly one screen (480 x 272 px = 30 x 17 tiles of 16 px, see
// tools/room-kit.js). Each room stores its own tile grid and links to the
// rooms on each side, so the camera snaps room by room and checkpoints
// remember the room they sit in.
//
// The themes, enemies, hazards, secrets, gadgets, sister power barriers and
// the Glacier Mammoth boss room of the old World 2 are kept (see
// tools/build-world2-levels.js for the old flat builder). Every level has a
// main route to its exit room, another route that skips part of the main
// path, dead-end rooms with pickups or enemies, and one secret room with the
// world's rainbow gem behind a power barrier.
//
// Run: bun tools/build-world2-rooms.js
// (Do not run tools/build-world2-levels.js afterwards: that is the old flat
// World 2 builder and overwrites these files.)
import { writeFileSync, mkdirSync } from 'node:fs';
import {
  room, rect, plat, ladderUp, ladderTop, hole, RX, RY, RF, LEGEND, validateRoomLevel
} from './room-kit.js';

const G = 224; // ground floor feet y (world)

// ---------- enemy / hazard / pickup / gadget helpers ----------

function foe(id, type, variant, x, feetY, extra = {}) {
  const def = { id, type, x, feetY, ...extra };
  if (variant === 'hard') def.variant = 'hard';
  return def;
}
const iceFloor = (r, c, w = 48) => ({ type: 'ice-floor', x: RX(r, c), y: RY(r, 216), w, h: 8 });
const deepSnow = (r, c, w = 48) => ({ type: 'deep-snow', x: RX(r, c), y: RY(r, 216), w, h: 8 });
const windGust = (r, c, w, extra = {}) => ({ type: 'wind-gust', x: RX(r, c), w, y: RY(r, 96), h: 128, dir: 1, ...extra });
const fallIcicle = (r, c) => ({ type: 'falling-icicle', x: RX(r, c), span: 16, topY: RY(r, 16), floorY: RF(r) });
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

// Boss room block shared by Glacier Heart (World 2 level 4): the boss chamber
// is the rightmost room on the ground row, its left wall is the boss door.
function bossRoomDef(chamber, overlook, extra = {}) {
  return {
    bossId: extra.bossId,
    bossHomeX: RX(chamber, 0) + 248,
    camera: { x: RX(chamber, 0), name: 'Boss Chamber' },
    arena: { left: RX(chamber, 2), right: RX(chamber, 29), floorY: 224, entryX: RX(chamber, 3) },
    door: { x: RX(chamber, 0), y: 16, w: 16, h: 208 },
    entryDoor: { x: RX(overlook, 23), y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: RX(overlook, 22), y: 188 },
    theme: extra.theme
  };
}

// ---------- palettes (only theme keys; merged over the default palette) ----------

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
// Level 1: Frosted Pines  (8 columns x 2 rows, 12 rooms, 5 normal enemies)
// Ground route: Frost Gate > Pine Run > Snowbank Steps > Icicle Ledge > Frost
// Hollow > Frozen Lake > Cold Deep > Pines Exit (exit). The ladder at Frost
// Hollow (col 26) climbs to Frost Rise; its left doorway (behind the
// frost-vines barrier) opens the Frost Vault gem room, and the right route
// crosses Owl Ridge (life pickup, snow owl) to Twin Drifts, whose ladder at
// col 26 drops back to Cold Deep, skipping the Frozen Lake.
// ============================================================================

const L1_ROOMS = [
  room('r0', 'Frost Gate', 0, 0, { right: 'r1' }, [plat(11, 9, 12)]),
  room('r1', 'Pine Run', 1, 0, { left: 'r0', right: 'r2' }, [plat(11, 4, 7)]),
  room('r2', 'Snowbank Steps', 2, 0, { left: 'r1', right: 'r3' }, [rect(12, 1, 13, 2), plat(11, 5, 9)]),
  room('r3', 'Icicle Ledge', 3, 0, { left: 'r2', right: 'r4' }, [plat(11, 2, 4), plat(12, 6, 8)]),
  room('r4', 'Frost Hollow', 4, 0, { left: 'r3', right: 'r5', up: 'u4' }, [plat(11, 2, 4), ladderUp(26)]),
  room('r5', 'Frozen Lake', 5, 0, { left: 'r4', right: 'r6' }),
  room('r6', 'Cold Deep', 6, 0, { left: 'r5', right: 'r7', up: 'u6' }, [ladderUp(26)]),
  room('r7', 'Pines Exit', 7, 0, { left: 'r6' }, [plat(11, 6, 9)]),
  room('u3', 'Frost Vault', 3, 1, { right: 'u4' }, [...vaultEdits()]),
  room('u4', 'Frost Rise', 4, 1, { left: 'u3', right: 'u5', down: 'r4' }, [ladderTop(26), ...LANDING_26_LEFT_CHAIN]),
  room('u5', 'Owl Ridge', 5, 1, { left: 'u4', right: 'u6' }, [plat(12, 2, 4), plat(10, 7, 10)]),
  room('u6', 'Twin Drifts', 6, 1, { left: 'u5', down: 'r6' }, [ladderTop(26), plat(11, 5, 9), plat(12, 11, 13)])
];
const L1R = byId(L1_ROOMS);

const L1 = makeLevel({
  id: 'w2-1', name: 'Frosted Pines', backdrop: 'pines', palette: PINES_PALETTE, rooms: L1_ROOMS,
  enemies: [
    foe('pine-roller', 'snow-roller', 'normal', RX(L1R.r1, 9), G),
    foe('pine-penguin', 'penguin-sledder', 'normal', RX(L1R.r2, 11), G, { pathMinX: RX(L1R.r2, 4), pathMaxX: RX(L1R.r2, 14) }),
    foe('pine-dropper', 'icicle-dropper', 'normal', RX(L1R.r3, 9) + 4, 86),
    foe('pine-owl', 'snow-owl', 'normal', RX(L1R.u5, 9), RY(L1R.u5, 112)),
    foe('pine-snowman', 'snowman-turret', 'normal', RX(L1R.r6, 14), G)
  ],
  hazards: [
    iceFloor(L1R.r1, 5, 96),
    iceFloor(L1R.r5, 2, 96),
    iceFloor(L1R.r5, 18, 64),
    deepSnow(L1R.r2, 9, 48),
    deepSnow(L1R.r6, 9, 48)
  ],
  gadgets: [],
  barriers: [doorBarrier('barrier-pines', 'frost-vines', L1R.u4, 'left')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L1R.r0, 11) + 3, G),
    pickup('health-1', 'health', RX(L1R.r4, 11) + 3, G),
    pickup('life-1', 'life', RX(L1R.u5, 8), RY(L1R.u5, 160), { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', RX(L1R.u6, 12) + 3, RY(L1R.u6, 192)),
    gemPickup('gem-4', 'w2', RX(L1R.u3, 14) + 4, RY(L1R.u3, 208))
  ],
  checkpoints: [
    checkpoint('cp-1-a', RX(L1R.r4, 8), G),
    checkpoint('cp-1-b', RX(L1R.r6, 6), G)
  ],
  exit: { id: 'exit-w2-1', x: RX(L1R.r7, 20), y: 176, w: 24, h: 48 }
});

// ============================================================================
// Level 2: Ice Caverns  (9 columns x 2 rows, 13 rooms, all 10 normal foes)
// Ground route: Cavern Mouth > Ice Wall Walk > Slick Flats > Frozen Stairs >
// Crystal Gap > High Ice Bridge > Sentinel Hall > Cavern Foot > Ice Shrine
// (exit, reached by the ladder at Cavern Foot col 3). Cavern Foot also opens
// right to Dark Hollow (generator, dark area, health). The ladder at High Ice
// Bridge (col 12) climbs to the upper High Ice Bridge: a spark terminal on
// the floor opens the metal gate on the high bridge (energy-2 behind it), the
// left doorway (behind the ice-wall barrier) opens Cavern Vault, and the
// right route crosses Sentinel Gallery to the Ice Shrine, skipping Sentinel
// Hall and Cavern Foot.
// ============================================================================

const L2_ROOMS = [
  room('r0', 'Cavern Mouth', 0, 0, { right: 'r1' }, [plat(11, 9, 12)]),
  room('r1', 'Ice Wall Walk', 1, 0, { left: 'r0', right: 'r2' }, [plat(11, 4, 8)]),
  room('r2', 'Slick Flats', 2, 0, { left: 'r1', right: 'r3' }, [plat(11, 2, 4), plat(12, 10, 12)]),
  room('r3', 'Frozen Stairs', 3, 0, { left: 'r2', right: 'r4' }, [rect(12, 1, 13, 2), plat(10, 5, 9)]),
  room('r4', 'Crystal Gap', 4, 0, { left: 'r3', right: 'r5' }, [plat(11, 2, 4), plat(12, 9, 12)]),
  room('r5', 'High Ice Bridge', 5, 0, { left: 'r4', right: 'r6', up: 'u5' }, [plat(11, 2, 5), ladderUp(12)]),
  room('r6', 'Sentinel Hall', 6, 0, { left: 'r5', right: 'r7' }, [rect(12, 1, 13, 2), plat(11, 6, 9), plat(9, 10, 13)]),
  room('r7', 'Cavern Foot', 7, 0, { left: 'r6', right: 'r8', up: 'u7' }, [ladderUp(3), plat(11, 6, 9)]),
  room('r8', 'Dark Hollow', 8, 0, { left: 'r7' }),
  room('u4', 'Cavern Vault', 4, 1, { right: 'u5' }, [...vaultEdits()]),
  room('u5', 'High Ice Bridge', 5, 1, { left: 'u4', right: 'u6', down: 'r5' }, [ladderTop(12), plat(10, 9, 13), plat(10, 2, 7)]),
  room('u6', 'Sentinel Gallery', 6, 1, { left: 'u5', right: 'u7' }, [plat(11, 5, 8)]),
  room('u7', 'Ice Shrine', 7, 1, { left: 'u6', down: 'r7' }, [ladderTop(3)])
];
const L2R = byId(L2_ROOMS);

const L2 = makeLevel({
  id: 'w2-2', name: 'Ice Caverns', backdrop: 'cavern', palette: CAVERN_PALETTE, rooms: L2_ROOMS,
  enemies: [
    foe('cavern-crab', 'ice-crab', 'normal', RX(L2R.r1, 11), G, { pathMinX: RX(L2R.r1, 6), pathMaxX: RX(L2R.r1, 14) }),
    foe('cavern-penguin', 'penguin-sledder', 'normal', RX(L2R.r2, 3), G, { pathMinX: RX(L2R.r2, 1), pathMaxX: RX(L2R.r2, 6) }),
    foe('cavern-roller', 'snow-roller', 'normal', RX(L2R.r3, 11), G),
    foe('cavern-snowman', 'snowman-turret', 'normal', RX(L2R.r4, 2), G),
    foe('cavern-owl', 'snow-owl', 'normal', RX(L2R.u5, 8), RY(L2R.u5, 118)),
    foe('cavern-sentinel', 'frozen-sentinel', 'normal', RX(L2R.r6, 1) + 2, 192),
    foe('cavern-dropper', 'icicle-dropper', 'normal', RX(L2R.u6, 9) + 1, RY(L2R.u6, 86)),
    foe('cavern-wisp', 'chill-wisp', 'normal', RX(L2R.u7, 15), RY(L2R.u7, 112)),
    foe('cavern-bat', 'frozen-bat', 'normal', RX(L2R.u6, 20), RY(L2R.u6, 118)),
    foe('cavern-hail', 'hail-cloud', 'normal', RX(L2R.r4, 16), 104)
  ],
  hazards: [
    iceFloor(L2R.r2, 5, 96),
    fallIcicle(L2R.r2, 17), fallIcicle(L2R.r3, 6), fallIcicle(L2R.r3, 12),
    fallIcicle(L2R.r4, 15),
    iceFloor(L2R.r5, 9, 80),
    fallIcicle(L2R.r6, 5), fallIcicle(L2R.r6, 10),
    iceFloor(L2R.r6, 20, 64)
  ],
  gadgets: [
    { id: 'term-cavern', type: 'spark-terminal', x: RX(L2R.u5, 6), feetY: RF(L2R.u5), gates: ['gate-cavern'] },
    { id: 'gate-cavern', type: 'metal-gate', x: RX(L2R.u5, 8), y: RY(L2R.u5, 96), w: 16, h: 64 },
    { id: 'gen-cavern', type: 'generator', x: RX(L2R.r8, 15), feetY: G, gates: [] },
    { id: 'dark-cavern', type: 'dark-area', x: RX(L2R.r8, 1), y: RY(L2R.r8, 104), w: 208, h: 120, requires: ['gen-cavern'] }
  ],
  barriers: [doorBarrier('barrier-cavern', 'ice-wall', L2R.u5, 'left')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L2R.r0, 10) + 3, G),
    pickup('health-1', 'health', RX(L2R.r5, 13) + 3, G),
    pickup('life-1', 'life', RX(L2R.r3, 8), RY(L2R.r3, 160), { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', RX(L2R.u5, 5) + 3, RY(L2R.u5, 160)),
    pickup('health-dark-cavern', 'health', RX(L2R.r8, 4) + 8, G),
    gemPickup('gem-8', 'w2', RX(L2R.u4, 14) + 4, RY(L2R.u4, 208))
  ],
  checkpoints: [
    checkpoint('cp-2-a', RX(L2R.r3, 1), 192),
    checkpoint('cp-2-b', RX(L2R.r5, 8), G),
    checkpoint('cp-2-c', RX(L2R.u6, 1), RF(L2R.u6))
  ],
  exit: { id: 'exit-w2-2', x: RX(L2R.u7, 24), y: RY(L2R.u7, 176), w: 24, h: 48 }
});

// ============================================================================
// Level 3: Blizzard Pass  (9 columns x 2 rows, 14 rooms, 6 hard + 4 normal)
// Ground route: Pass Gate > Snowdrift Path > Windy Gully > Blizzard Stairs >
// Ice Fall > Broken Pass > High Shelf > Snow Run > Pass Summit Foot, then the
// ladder at col 3 climbs to Pass Summit (exit). The ladder at Broken Pass
// (col 12) starts the upper route: Pass Ridge > High Shelf (life pickup,
// wind gust) > Dark Hollow (generator, dark area, health) > Pass Summit,
// skipping High Shelf, Snow Run and Pass Summit Foot. Pass Ridge's left
// doorway (behind the frost-vines barrier) opens the Blizzard Vault gem room.
// ============================================================================

const L3_ROOMS = [
  room('r0', 'Pass Gate', 0, 0, { right: 'r1' }, [plat(11, 9, 12)]),
  room('r1', 'Snowdrift Path', 1, 0, { left: 'r0', right: 'r2' }, [plat(11, 6, 9)]),
  room('r2', 'Windy Gully', 2, 0, { left: 'r1', right: 'r3' }, [plat(11, 2, 4), plat(12, 10, 12)]),
  room('r3', 'Blizzard Stairs', 3, 0, { left: 'r2', right: 'r4' }, [rect(13, 1, 13, 2), rect(12, 4, 13, 5), plat(11, 7, 10)]),
  room('r4', 'Ice Fall', 4, 0, { left: 'r3', right: 'r5' }, [plat(11, 2, 4)]),
  room('r5', 'Broken Pass', 5, 0, { left: 'r4', right: 'r6', up: 'u5' }, [ladderUp(12), plat(11, 5, 7)]),
  room('r6', 'High Shelf', 6, 0, { left: 'r5', right: 'r7' }, [plat(11, 2, 5), plat(9, 8, 10), rect(12, 12, 13, 13)]),
  room('r7', 'Snow Run', 7, 0, { left: 'r6', right: 'r8' }, [plat(11, 4, 8), plat(12, 10, 12)]),
  room('r8', 'Pass Summit Foot', 8, 0, { left: 'r7', up: 'u8' }, [ladderUp(3), plat(11, 6, 9)]),
  room('u4', 'Blizzard Vault', 4, 1, { right: 'u5' }, [...vaultEdits()]),
  room('u5', 'Pass Ridge', 5, 1, { left: 'u4', right: 'u6', down: 'r5' }, [ladderTop(12), plat(11, 2, 5)]),
  room('u6', 'High Shelf', 6, 1, { left: 'u5', right: 'u7' }, [plat(12, 2, 4), plat(10, 6, 9)]),
  room('u7', 'Dark Hollow', 7, 1, { left: 'u6', right: 'u8' }),
  room('u8', 'Pass Summit', 8, 1, { left: 'u7', down: 'r8' }, [ladderTop(3), plat(11, 7, 10)])
];
const L3R = byId(L3_ROOMS);

const L3 = makeLevel({
  id: 'w2-3', name: 'Blizzard Pass', backdrop: 'blizzard', palette: BLIZZARD_PALETTE, rooms: L3_ROOMS,
  enemies: [
    foe('pass-penguin', 'penguin-sledder', 'hard', RX(L3R.r1, 10), G, { pathMinX: RX(L3R.r1, 6), pathMaxX: RX(L3R.r1, 14) }),
    foe('pass-roller', 'snow-roller', 'hard', RX(L3R.r2, 3), G),
    foe('pass-owl', 'snow-owl', 'hard', RX(L3R.r3, 16), 112),
    foe('pass-crab', 'ice-crab', 'hard', RX(L3R.r4, 6), G, { pathMinX: RX(L3R.r4, 5), pathMaxX: RX(L3R.r4, 8) }),
    foe('pass-wisp', 'chill-wisp', 'normal', RX(L3R.r4, 12), 112),
    foe('pass-sentinel', 'frozen-sentinel', 'normal', RX(L3R.r5, 8) + 2, G),
    foe('pass-hail', 'hail-cloud', 'hard', RX(L3R.r6, 16), 104),
    foe('pass-dropper', 'icicle-dropper', 'normal', RX(L3R.r6, 12) + 4, 86),
    foe('pass-bat', 'frozen-bat', 'hard', RX(L3R.u7, 16), RY(L3R.u7, 118)),
    foe('pass-snowman', 'snowman-turret', 'normal', RX(L3R.r7, 14), G)
  ],
  hazards: [
    deepSnow(L3R.r1, 2, 48),
    windGust(L3R.r2, 4, 112, { dir: -1 }),
    deepSnow(L3R.r3, 11, 40),
    fallIcicle(L3R.r3, 6), fallIcicle(L3R.r3, 10),
    windGust(L3R.r4, 6, 104, { dir: -1 }),
    fallIcicle(L3R.r6, 4),
    windGust(L3R.u6, 6, 84, { y: RY(L3R.u6, 110), h: 96, dir: 1 }),
    deepSnow(L3R.r7, 1, 40),
    fallIcicle(L3R.r7, 16)
  ],
  gadgets: [
    { id: 'gen-blizzard', type: 'generator', x: RX(L3R.u7, 24), feetY: RF(L3R.u7), gates: [] },
    { id: 'dark-blizzard', type: 'dark-area', x: RX(L3R.u7, 1), y: RY(L3R.u7, 104), w: 192, h: 120, requires: ['gen-blizzard'] }
  ],
  barriers: [doorBarrier('barrier-pass', 'frost-vines', L3R.u5, 'left')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L3R.r0, 10) + 3, G),
    pickup('health-1', 'health', RX(L3R.r2, 15) + 3, G),
    pickup('energy-2', 'weapon', RX(L3R.r5, 16) + 3, G),
    pickup('life-1', 'life', RX(L3R.u6, 7), RY(L3R.u6, 160), { respawnSeconds: 0 }),
    pickup('health-dark-blizzard', 'health', RX(L3R.u7, 4) + 8, RF(L3R.u7)),
    pickup('energy-3', 'weapon', RX(L3R.r8, 13) + 3, G),
    gemPickup('gem-8', 'w2', RX(L3R.u4, 14) + 4, RY(L3R.u4, 208))
  ],
  checkpoints: [
    checkpoint('cp-3-a', RX(L3R.r3, 20), G),
    checkpoint('cp-3-b', RX(L3R.u6, 1), RF(L3R.u6)),
    checkpoint('cp-3-c', RX(L3R.r7, 20), G)
  ],
  exit: { id: 'exit-w2-3', x: RX(L3R.u8, 24), y: RY(L3R.u8, 176), w: 24, h: 48 }
});

// ============================================================================
// Level 4: Glacier Heart  (10 columns x 2 rows, 15 rooms, all 10 hard foes)
// Ground route: Glacier Gate > Frozen Steps > Kanu Lift (charged platforms,
// life pickup on the high block) > Icefall Alley > Frozen Flats > Glacier
// Stairs > Frost Tunnel > Frozen Gap (spark terminal for the metal gate at
// the Far Overlook doorway) > Far Overlook (exit arch and the boss door) >
// Boss Chamber. The ladder at Frozen Flats (col 12) starts the upper route:
// Kanu Ascent > Frozen Terrace > Frost Tunnel (generator, dark area, health)
// > Frozen Gap, which drops through its floor hole to ground Frozen Gap,
// skipping Glacier Stairs and ground Frost Tunnel. Frozen Gap upper's right
// doorway (behind the ice-wall barrier) opens Last Ascent, the gem room.
// Boss Chamber is one room; its left wall is the boss door and stays solid.
// ============================================================================

const L4_ROOMS = [
  room('r0', 'Glacier Gate', 0, 0, { right: 'r1' }, [plat(11, 4, 7)]),
  room('r1', 'Frozen Steps', 1, 0, { left: 'r0', right: 'r2' }, [plat(11, 4, 7)]),
  room('r2', 'Kanu Lift', 2, 0, { left: 'r1', right: 'r3' }, [rect(8, 9, 9, 13)]),
  room('r3', 'Icefall Alley', 3, 0, { left: 'r2', right: 'r4' }, [plat(11, 6, 9)]),
  room('r4', 'Frozen Flats', 4, 0, { left: 'r3', right: 'r5', up: 'u4' }, [plat(11, 3, 5), ladderUp(12)]),
  room('r5', 'Glacier Stairs', 5, 0, { left: 'r4', right: 'r6' }, [plat(11, 2, 5)]),
  room('r6', 'Frost Tunnel', 6, 0, { left: 'r5', right: 'r7' }, [plat(11, 4, 8)]),
  room('r7', 'Frozen Gap', 7, 0, { left: 'r6', right: 'r8' }, [plat(12, 6, 9)]),
  room('r8', 'Far Overlook', 8, 0, { left: 'r7', right: 'r9' }, [rect(10, 29, 13, 29)]),
  room('r9', 'Boss Chamber', 9, 0, { left: 'r8' }, [rect(0, 0, 0, 29), rect(10, 0, 13, 0)]),
  room('u4', 'Kanu Ascent', 4, 1, { down: 'r4', right: 'u5' }, [ladderTop(12), plat(11, 2, 5)]),
  room('u5', 'Frozen Terrace', 5, 1, { left: 'u4', right: 'u6' }, [plat(11, 5, 8)]),
  room('u6', 'Frost Tunnel', 6, 1, { left: 'u5', right: 'u7' }),
  room('u7', 'Frozen Gap', 7, 1, { left: 'u6', right: 'u8', down: 'r7' }, [hole(20, 22), plat(11, 3, 6)]),
  room('u8', 'Last Ascent', 8, 1, { left: 'u7' }, [...vaultEdits()])
];
const L4R = byId(L4_ROOMS);

const L4 = makeLevel({
  id: 'w2-4', name: 'Glacier Heart', backdrop: 'glacier', palette: GLACIER_PALETTE, rooms: L4_ROOMS,
  enemies: [
    foe('glacier-penguin', 'penguin-sledder', 'hard', RX(L4R.r1, 3), G, { pathMinX: RX(L4R.r1, 1) + 4, pathMaxX: RX(L4R.r1, 8) }),
    foe('glacier-crab', 'ice-crab', 'hard', RX(L4R.r2, 3), G, { pathMinX: RX(L4R.r2, 1), pathMaxX: RX(L4R.r2, 8) }),
    foe('glacier-roller', 'snow-roller', 'hard', RX(L4R.r3, 2), G),
    foe('glacier-snowman', 'snowman-turret', 'hard', RX(L4R.r5, 8), G),
    foe('glacier-sentinel', 'frozen-sentinel', 'hard', RX(L4R.r6, 10) + 2, G),
    foe('glacier-wisp', 'chill-wisp', 'hard', RX(L4R.r6, 14), 112),
    foe('glacier-bat', 'frozen-bat', 'hard', RX(L4R.r7, 16), 118),
    foe('glacier-owl', 'snow-owl', 'hard', RX(L4R.u5, 9), RY(L4R.u5, 112)),
    foe('glacier-dropper', 'icicle-dropper', 'hard', RX(L4R.u6, 9) + 4, RY(L4R.u6, 86)),
    foe('glacier-hail', 'hail-cloud', 'hard', RX(L4R.r5, 18), 104)
  ],
  hazards: [
    fallIcicle(L4R.r0, 11),
    iceFloor(L4R.r1, 10, 64),
    fallIcicle(L4R.r3, 4), fallIcicle(L4R.r3, 7), fallIcicle(L4R.r3, 10),
    fallIcicle(L4R.r4, 5), iceFloor(L4R.r4, 8, 64),
    iceFloor(L4R.r5, 8, 64),
    fallIcicle(L4R.r7, 3), fallIcicle(L4R.r7, 11),
    windGust(L4R.r7, 2, 176, {
      y: RY(L4R.r7, 80), h: 96, dir: 1,
      periodSeconds: 4.6, activeSeconds: 1.4, warnSeconds: 0.7, strength: 42
    })
  ],
  gadgets: [
    { id: 'charged-a', type: 'charged-metal-platform', x: RX(L4R.r2, 2) + 8, y: RY(L4R.r2, 176), w: 48, h: 8 },
    { id: 'charged-b', type: 'charged-metal-platform', x: RX(L4R.r2, 6) + 8, y: RY(L4R.r2, 144), w: 48, h: 8 },
    { id: 'gen-glacier', type: 'generator', x: RX(L4R.u6, 14), feetY: RF(L4R.u6), gates: [] },
    { id: 'dark-glacier', type: 'dark-area', x: RX(L4R.u6, 1), y: RY(L4R.u6, 112), w: 144, h: 112, requires: ['gen-glacier'] },
    { id: 'term-glacier', type: 'spark-terminal', x: RX(L4R.r7, 24), feetY: G, gates: ['gate-glacier'] },
    { id: 'gate-glacier', type: 'metal-gate', x: RX(L4R.r8, 0), y: RY(L4R.r8, 160), w: 16, h: 64 }
  ],
  barriers: [doorBarrier('barrier-glacier', 'ice-wall', L4R.u7, 'right')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L4R.r0, 10) + 3, G),
    pickup('life-1', 'life', RX(L4R.r2, 11), RY(L4R.r2, 128), { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', RX(L4R.r5, 13) + 3, G),
    pickup('health-dark-glacier', 'health', RX(L4R.u6, 4) + 8, RF(L4R.u6)),
    pickup('health-1', 'health', RX(L4R.r7, 10) + 3, G),
    pickup('boss-energy-a', 'weapon', RX(L4R.r9, 5) + 8, G, { respawnSeconds: 2 }),
    pickup('boss-energy-b', 'weapon', RX(L4R.r9, 25), G, { respawnSeconds: 2 }),
    gemPickup('gem-9', 'w2', RX(L4R.u8, 14) + 4, RY(L4R.u8, 208))
  ],
  checkpoints: [
    checkpoint('cp-4-a', RX(L4R.r2, 16), G),
    checkpoint('cp-4-b', RX(L4R.u5, 1), RF(L4R.u5)),
    checkpoint('cp-4-c', RX(L4R.r7, 15) + 4, G)
  ],
  exit: { id: 'exit-w2-4', x: RX(L4R.r8, 28) + 8, y: 176, w: 24, h: 48 },
  bossRoom: bossRoomDef(L4R.r9, L4R.r8, { bossId: 'glacier-mammoth', theme: 'glacier' })
});

// ---------- validate and write ----------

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
    const { problems, stats } = validateRoomLevel(lv, { groundTypes: GROUND_TYPES });
    if (problems.length) {
      ok = false;
      console.error(`INVALID ${lv.id} (${lv.name}):`);
      for (const p of problems) console.error(`  - ${p}`);
      continue;
    }
    const file = new URL(`../data/world2/${FILE_NAMES[lv.id]}`, import.meta.url);
    writeFileSync(file, JSON.stringify(lv, null, 2) + '\n');
    console.log(`${lv.id} ${lv.name}: ${stats.rooms} rooms (${stats.columns}x${stats.screenRows}), ${stats.width}x${stats.height}px, ${stats.reachable} reachable spots, ${stats.enemies} enemies, ${stats.hazards} hazards, ${stats.gadgets} gadgets, ${stats.pickups} pickups, ${stats.barriers} barriers, ${stats.checkpoints} checkpoints -> ${FILE_NAMES[lv.id]}`);
    console.log(`  main path: ${stats.mainPath}`);
  }
  if (!ok) process.exit(1);
}
