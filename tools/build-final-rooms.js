// Builds the final boss stage (Heart of the Rift, w4-final) as a room maze
// and writes it to data/final/level_final.json. One room is exactly one screen
// (480 x 272 px = 30 x 17 tiles of 16 px, see tools/room-kit.js). Each room
// stores its own tile grid and links to the rooms on each side, so the camera
// snaps room by room.
//
// The short rift approach of the old final level is kept: Rift Entry > Rift
// Ascent > Rift Hollow > Rift Foot > Rift Gate > Rift Threshold (exit arch and
// the Rift Warden stone door). The upper route (Rift Ledge > Rift Walk > Rift
// Overhang) climbs the ladder at Rift Ascent and drops back into Rift Foot,
// skipping Rift Hollow. The one-room Rift Chamber sits behind the stone door;
// its left wall is the boss door and stays solid. Boss: Rift Warden (two
// phases, weak to Spark Shot).
//
// Run: bun tools/build-final-rooms.js
// (Do not run tools/build-final-level.js afterwards: that is the old flat
// final level builder and overwrites this file.)
import { writeFileSync, mkdirSync } from 'node:fs';
import {
  room, rect, plat, ladderUp, ladderTop, hole, RX, RY, LEGEND, validateRoomLevel
} from './room-kit.js';

const G = 224; // ground floor feet y (world)

const RIFT_PALETTE = {
  // Rift void colors for the approach before the boss door.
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

// ---------- rooms (7 columns x 2 rows, 10 rooms) ----------
// Ground route: Rift Entry > Rift Ascent > Rift Hollow > Rift Foot > Rift Gate
// > Rift Threshold (exit arch and boss door) > Rift Chamber (boss room).
// Upper route: the ladder at Rift Ascent (col 12) climbs to Rift Ledge, then
// Rift Walk and Rift Overhang; the floor hole in Rift Overhang drops back
// into Rift Foot, skipping Rift Hollow.

const ROOMS = [
  room('r0', 'Rift Entry', 0, 0, { right: 'r1' }),
  room('r1', 'Rift Ascent', 1, 0, { left: 'r0', right: 'r2', up: 'u1' }, [
    rect(13, 1, 13, 2), plat(11, 5, 8), ladderUp(12)
  ]),
  room('r2', 'Rift Hollow', 2, 0, { left: 'r1', right: 'r3' }, [
    plat(11, 3, 6), plat(12, 9, 12)
  ]),
  room('r3', 'Rift Foot', 3, 0, { left: 'r2', right: 'r4' }, [plat(11, 5, 9)]),
  room('r4', 'Rift Gate', 4, 0, { left: 'r3', right: 'r5' }, [
    plat(11, 2, 6), plat(12, 8, 11)
  ]),
  // The right edge stays solid: the Rift Warden's stone door stands here and
  // the boss system handles entry (W) and the exit lock.
  room('r5', 'Rift Threshold', 5, 0, { left: 'r4', right: 'r6' }, [rect(10, 29, 13, 29)]),
  // One-room boss chamber. Its left wall is the boss door and stays solid.
  room('r6', 'Rift Chamber', 6, 0, { left: 'r5' }, [rect(0, 0, 0, 29), rect(10, 0, 13, 0)]),
  room('u1', 'Rift Ledge', 1, 1, { down: 'r1', right: 'u2' }, [ladderTop(12), plat(11, 2, 5)]),
  room('u2', 'Rift Walk', 2, 1, { left: 'u1', right: 'u3' }, [plat(11, 5, 8), plat(9, 11, 14)]),
  room('u3', 'Rift Overhang', 3, 1, { left: 'u2', down: 'r3' }, [plat(12, 2, 4), hole(8, 10)])
];
const R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));

const level = {
  id: 'w4-final',
  name: 'Heart of the Rift',
  backdrop: 'rift',
  tileSize: 16,
  roomSize: { cols: 30, rows: 17 },
  startRoom: 'r0',
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [],
  hazards: [],
  gadgets: [],
  barriers: [],
  pickups: [
    { id: 'energy-1', kind: 'weapon', x: RX(R.r0, 5) + 8, feetY: G, respawnSeconds: 4 },
    { id: 'boss-energy-a', kind: 'weapon', x: RX(R.r6, 5) + 8, feetY: G, respawnSeconds: 2 },
    { id: 'boss-energy-b', kind: 'weapon', x: RX(R.r6, 25), feetY: G, respawnSeconds: 2 }
  ],
  checkpoints: [
    { id: 'cp-final', x: RX(R.r0, 6) + 4, feetY: G, respawnX: RX(R.r0, 6) + 4 }
  ],
  gates: [],
  exit: { id: 'exit-final', x: RX(R.r5, 28) + 8, y: 176, w: 24, h: 48 },
  bossRoom: {
    bossId: 'final-boss',
    theme: 'rift',
    bossHomeX: RX(R.r6, 0) + 248,
    camera: { x: RX(R.r6, 0), name: 'Rift Chamber' },
    arena: { left: RX(R.r6, 2), right: RX(R.r6, 29), floorY: G, entryX: RX(R.r6, 3) },
    door: { x: RX(R.r6, 0), y: 16, w: 16, h: 208 },
    entryDoor: { x: RX(R.r5, 23), y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: RX(R.r5, 22), y: 188 }
  },
  palette: RIFT_PALETTE,
  legend: LEGEND,
  rooms: ROOMS
};

export { level };

if (import.meta.main) {
  const { problems, stats } = validateRoomLevel(level, { groundTypes: [] });
  if (problems.length) {
    console.error(`INVALID ${level.id} (${level.name}):`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  mkdirSync(new URL('../data/final/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../data/final/level_final.json', import.meta.url), JSON.stringify(level, null, 2) + '\n');
  console.log(`${level.id} ${level.name}: ${stats.rooms} rooms (${stats.columns}x${stats.screenRows}), ${stats.width}x${stats.height}px, ${stats.reachable} reachable spots, ${stats.enemies} enemies, ${stats.hazards} hazards, ${stats.gadgets} gadgets, ${stats.pickups} pickups, ${stats.barriers} barriers, ${stats.checkpoints} checkpoints -> level_final.json`);
  console.log(`  main path: ${stats.mainPath}`);
  console.log(`  exit: ${level.exit.id} at ${level.exit.x},${level.exit.y}; boss door: ${level.bossRoom.entryDoor.x},${level.bossRoom.entryDoor.y}; chamber: ${level.bossRoom.camera.x}; arena: ${level.bossRoom.arena.left}-${level.bossRoom.arena.right}; boss home: ${level.bossRoom.bossHomeX}; return: ${level.bossRoom.return.x},${level.bossRoom.return.y}`);
}
