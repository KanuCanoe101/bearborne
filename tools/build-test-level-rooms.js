// Builds data/test-level.json as a room maze for the Step 4 test stage
// ("Dunes Dojo"), using the shared room helpers in tools/room-kit.js.
//
// One room is exactly one screen: 480 x 272 px = 30 x 17 tiles of 16 px.
// Each room stores its own tile grid and the links to the rooms on each side
// (left, right, up, down). Room col/row is the room's cell on the room grid:
// col 0 = left, row 0 = the ground row, row 1 = the room above it.
//
// Run: bun tools/build-test-level-rooms.js
// The builder reads the current data/test-level.json for the shared parts
// (spawn, moving platforms, targets, enemies, checkpoints, gates, exit, boss
// room, pickups, palette) and rewrites the rooms, links, and rooms' entities,
// then checks the result with validateRoomLevel().
import { readFileSync, writeFileSync } from 'node:fs';
import {
  room, rect, plat, RX, RY, RH, RW, RT, validateRoomLevel
} from './room-kit.js';

const FILE = new URL('../data/test-level.json', import.meta.url);
export const GROUND_TYPES = ['patrol', 'turret'];
// data/settings.json enemies.flyer.height: a flyer record's feetY is y + height.
const FLYER_HEIGHT = 16;

// One tile-run edit: [row, col, chars].
const str = (r, c, s) => [[r, c, s]];

// ---------------------------------------------------------------- rooms ----
// World x stays where it was in the flat test level:
// r0 = 0..480, r1 = 480..960, r2 = 960..1440, r3 = 1440..1920, r4 = 1920..2400.
// r5 (Sky Loft) sits above r2, r6 (Sky Drop) sits above r3.

// r0 "Dojo Steps": spawn, patrol enemy, roll tunnel, lift over the floor pit,
// ladder walls. Doorway right to r1.
function room0() {
  return room('r0', 'Dojo Steps', 0, 0, { right: 'r1' }, [
    rect(14, 25, 16, 27, '.'),          // pit under the moving lift
    plat(7, 14, 14),
    plat(9, 10, 12),
    plat(11, 6, 8),
    rect(12, 8, 12, 9),                 // roll tunnel block
    str(5, 19, '=#==='),
    str(6, 20, '#'),
    str(7, 15, '=====#'),
    plat(7, 26, 28),
    rect(8, 16, 13, 16, 'L'),
    rect(8, 20, 13, 20, '#'),
    rect(8, 28, 13, 28, 'L')
  ]);
}

// r1 "High Ledge": health pickup, ladder to the high ledge, step, stairs.
// The ledge stops at col 26 so the right doorway stays open at floor level.
// Doorways left to r0 and right to r2.
function room1() {
  return room('r1', 'High Ledge', 1, 0, { left: 'r0', right: 'r2' }, [
    plat(10, 7, 12),
    rect(11, 10, 13, 10, 'L'),
    rect(13, 1, 13, 3),                 // step, one tile in from the doorway
    plat(8, 20, 24),
    rect(11, 21, 11, 24),
    rect(12, 15, 12, 26),
    rect(13, 15, 13, 26)
  ]);
}

// r2 "Sky Lift": sky lift, dummy target, checkpoint, and the ladder up to the
// Sky Loft. Doorways left to r1, right to r3, up to r5.
function room2() {
  return room('r2', 'Sky Lift', 2, 0, { left: 'r1', right: 'r3', up: 'r5' }, [
    plat(5, 10, 14),
    plat(8, 8, 14),
    plat(11, 2, 4),
    plat(8, 17, 20),
    plat(8, 23, 28),
    rect(11, 16, 13, 20),               // block with the life pickup on top
    rect(11, 24, 13, 25),
    rect(0, 15, 13, 15, 'L')            // full-height ladder to the Sky Loft
  ]);
}

// r3 "Far Overlook": spikes, floor pit with the bridge lift, turret and its
// gate, stone boss door, exit arch in the right wall. The floor hole is 3
// tiles wide so the room can be crossed without the lift. Doorway left to r2;
// the right edge stays a solid wall (the boss door enters r4).
function room3() {
  return room('r3', 'Far Overlook', 3, 0, { left: 'r2', right: 'r4' }, [
    rect(14, 7, 16, 9, '.'),            // floor pit under the bridge lift
    plat(11, 2, 5),
    rect(13, 2, 13, 3, '^'),            // spikes, two tiles in from the doorway
    plat(5, 25, 28),
    plat(8, 22, 27),
    plat(11, 17, 21),
    rect(12, 19, 13, 19, 'L'),
    rect(12, 24, 12, 25),
    rect(0, 29, 13, 29)                 // right wall: boss door and exit arch
  ]);
}

// r4 "Boss Chamber": one room, Scorch Sphinx. Entered through the stone door
// in r3 (W); the boss door and the exit are handled by the boss system. Its
// left edge stays solid.
function room4() {
  return room('r4', 'Boss Chamber', 4, 0, { left: 'r3' }, [
    rect(10, 0, 13, 0)
  ]);
}

// r5 "Sky Loft" (above r2): ladder up from r2, a landing, a platform with a
// weapon pickup, and a doorway right to r6.
function room5() {
  return room('r5', 'Sky Loft', 2, 1, { right: 'r6', down: 'r2' }, [
    rect(11, 15, 16, 15, 'L'),          // ladder hole in the floor
    plat(10, 14, 16),                   // landing over the ladder top
    plat(11, 20, 24)                    // platform with the weapon pickup
  ]);
}

// r6 "Sky Drop" (above r3): the upper route out of the Sky Loft. Walk in from
// the left and drop through the hole in the floor into Far Overlook.
function room6() {
  return room('r6', 'Sky Drop', 3, 1, { left: 'r5', down: 'r3' }, [
    rect(14, 12, 16, 14, '.'),          // drop hole down into Far Overlook
    plat(11, 4, 7)
  ]);
}

export function buildTestLevel() {
  const old = JSON.parse(readFileSync(FILE, 'utf8'));
  const rooms = [room0(), room1(), room2(), room3(), room4(), room5(), room6()];
  const r5 = rooms[5];

  // Flyer records use feetY like every other enemy; y was the top edge.
  const enemies = (old.enemies ?? []).map((e) => {
    if (e.type !== 'flyer' || e.feetY != null) return e;
    const out = {};
    for (const key of Object.keys(e)) {
      if (key === 'y') out.feetY = e.y + FLYER_HEIGHT;
      else out[key] = e[key];
    }
    return out;
  });

  const pickups = (old.pickups ?? []).filter((p) => p.id !== 'loft-energy');
  pickups.push({ id: 'loft-energy', kind: 'weapon', x: RX(r5, 22), feetY: RY(r5, 176), respawnSeconds: 5 });

  return {
    id: old.id,
    name: old.name,
    tileSize: RT,
    roomSize: { cols: RW, rows: RH },
    startRoom: 'r0',
    spawn: old.spawn,
    movingPlatforms: old.movingPlatforms ?? [],
    testTargets: old.testTargets ?? [],
    enemies,
    checkpoints: old.checkpoints ?? [],
    gates: old.gates ?? [],
    exit: old.exit,
    bossRoom: {
      ...old.bossRoom,
      camera: { x: RX(rooms[4]), name: 'Boss Chamber' }
    },
    pickups,
    palette: old.palette,
    rooms
  };
}

// ---------------------------------------------------------------- write ----
if (import.meta.main) {
  const out = buildTestLevel();
  const { problems, stats } = validateRoomLevel(out, { groundTypes: GROUND_TYPES });
  if (problems.length) {
    console.error('test level room validation failed:');
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  writeFileSync(FILE, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Wrote data/test-level.json: ${stats.rooms} rooms (${stats.columns}x${stats.screenRows}), ${stats.width}x${stats.height}px, ${stats.reachable} reachable spots, main path ${stats.mainPath}.`);
  for (const r of out.rooms) {
    const links = ['left', 'right', 'up', 'down'].filter((s) => r.links[s]).map((s) => `${s}->${r.links[s]}`).join(' ') || 'none';
    console.log(`  ${r.id} "${r.name}" col ${r.col} row ${r.row}: ${links}`);
  }
}
