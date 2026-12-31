// Repeatable room checks for every room level listed in data/worlds.json.
//   bun tools/check-rooms.js          all levels
//   bun tools/check-rooms.js w1-2     one level
// Each level runs three checks:
//   data    validateRoomLevel(): room size, links, doorways, entity seats,
//           maze rules (main path, second path, secret gem rooms, dead ends),
//           and reachability with the real jump, drop, and ladder limits
//   doors   doorway walk test: a standing player (16 x 36, feet on the floor)
//           fits through every linked side doorway in both directions
//   camera  slide sampling: SectionCamera slides to the new room origin in the
//           expected time (side slideSeconds, vertical verticalSlideSeconds)
//           and the view only ever shows the source or the target room
// Exits 1 when any check fails; prints each failure under its level.
import { readFileSync } from 'node:fs';
import { validateRoomLevel } from './room-kit.js';
import { SectionCamera } from '../src/camera/camera.js';
import { GROUND_TYPES as W1_GROUND_TYPES } from './build-world1-rooms.js';
import { GROUND_TYPES as W2_GROUND_TYPES } from './build-world2-rooms.js';
import { GROUND_TYPES as W3_GROUND_TYPES } from './build-world3-rooms.js';
import { GROUND_TYPES as TEST_GROUND_TYPES } from './build-test-level-rooms.js';

const GROUND_TYPES = [...W1_GROUND_TYPES, ...W2_GROUND_TYPES, ...W3_GROUND_TYPES, ...TEST_GROUND_TYPES];
const ROOM_W = 480;
const ROOM_H = 272;
const SCREEN = { width: ROOM_W, height: ROOM_H };
const PLAYER_W = 16;
const PLAYER_H = 36;
const FLOOR = 14;
const SIDES = ['left', 'right', 'up', 'down'];
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };
const DT = 1 / 120; // fixed game step
const wall = (ch) => ch === '#'; // '=' one-way platforms never block a walking body

const worlds = JSON.parse(readFileSync(new URL('../data/worlds.json', import.meta.url), 'utf8'));
const entries = [...worlds.worlds.flatMap((w) => w.levels ?? []), worlds.finalBoss?.level].filter(Boolean);
const only = process.argv[2] ?? null;
if (only && !entries.some((e) => e.id === only)) {
  console.error(`unknown level id "${only}". Known ids: ${entries.map((e) => e.id).join(', ')}`);
  process.exit(1);
}

function overlapRect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Doorway walk test: for each linked left/right edge (except the boss chamber
// edges, which are the stone boss door), a standing player on the floor has
// body rows 11..13 and needs those rows open on the edge column of both rooms
// plus a solid floor tile at row 14 under the edge. Counts each direction.
function checkDoors(lv, loaded, problems) {
  let walks = 0;
  const boss = lv.bossRoom ?? null;
  const bossX = boss?.camera ? boss.camera.x : null;
  const bossRow = boss?.camera?.row ?? 0;
  const isBossRoom = (r) => bossX != null && r.x === bossX && r.row === bossRow;
  for (const r of loaded.rooms) {
    for (const side of ['left', 'right']) {
      const tid = r.links[side];
      if (!tid) continue;
      const t = loaded.roomById.get(tid);
      if (!t) continue; // validateRoomLevel reports the bad link
      if (boss && (isBossRoom(r) || isBossRoom(t))) continue;
      const srcCol = side === 'right' ? 29 : 0;
      const dstCol = side === 'right' ? 0 : 29;
      const label = `${r.id} ${side} -> ${t.id}`;
      for (const [roomSide, room, col] of [['edge', r, srcCol], ['entry', t, dstCol]]) {
        for (let row = 11; row <= 13; row++) {
          if (wall(room.tiles[row][col])) problems.push(`doorway ${label}: ${room.id} ${roomSide} is blocked at body row ${row}`);
        }
        if (!wall(room.tiles[FLOOR][col])) problems.push(`doorway ${label}: ${room.id} ${roomSide} has no floor at row ${FLOOR}`);
      }
      walks++;
    }
  }
  return walks;
}

// Camera slide sampling: start on each room and move to every linked room.
// Checks the slide time, the end position, and that the 480 x 272 view never
// overlaps a room other than the source and the target during the slide.
function checkCamera(lv, loaded, problems) {
  const camera = new SectionCamera(loaded, SCREEN);
  const sideDur = loaded.camera.roomSlideSeconds;
  const vertDur = loaded.camera.roomVerticalSlideSeconds;
  let slides = 0;
  if (!(sideDur >= 0)) problems.push(`camera: side slide time ${sideDur} is invalid`);
  if (!(vertDur >= 0)) problems.push(`camera: vertical slide time ${vertDur} is invalid`);
  // Vertical moves cover 272 px, not 480 px: they must not be faster than a
  // side slide (a zero vertical time is an instant cut).
  if (vertDur > 0 && vertDur < sideDur) {
    problems.push(`camera: vertical slide ${vertDur}s is faster than the side slide ${sideDur}s`);
  }
  for (const r of loaded.rooms) {
    for (const side of SIDES) {
      const tid = r.links[side];
      if (!tid) continue;
      const t = loaded.roomById.get(tid);
      if (!t) continue;
      const label = `camera ${r.id} ${side} -> ${t.id}`;
      if (t.x === r.x && t.y === r.y) continue;
      camera.reset(r.x + ROOM_W / 2, r.y + ROOM_H / 2, r.id);
      const start = camera.debugState();
      if (start.roomId !== r.id || start.x !== r.x || start.y !== r.y) {
        problems.push(`${label}: reset put the view at ${start.x},${start.y} (${start.roomId}), expected ${r.id} at ${r.x},${r.y}`);
        continue;
      }
      const vertical = t.x === r.x;
      const expected = vertical ? vertDur : sideDur;
      camera.showRoom(t);
      const state = camera.debugState();
      if (expected <= 0) {
        if (state.moving || state.x !== t.x || state.y !== t.y) problems.push(`${label}: zero-time cut did not reach the target at once`);
        slides++;
        continue;
      }
      if (!state.moving) {
        problems.push(`${label}: slide did not start`);
        continue;
      }
      if (Math.abs(state.activeSlideSeconds - expected) > 1e-6) {
        problems.push(`${label}: slide time is ${state.activeSlideSeconds}s, expected ${expected}s`);
      }
      const loX = Math.min(r.x, t.x);
      const hiX = Math.max(r.x, t.x);
      const loY = Math.min(r.y, t.y);
      const hiY = Math.max(r.y, t.y);
      const maxSteps = Math.ceil(2 / DT);
      let steps = 0;
      let cur = state;
      let broke = false;
      while (camera.moving && steps < maxSteps) {
        camera.update(DT, 0, 0);
        steps++;
        cur = camera.debugState();
        const view = { x: cur.x, y: cur.y, w: ROOM_W, h: ROOM_H };
        for (const o of loaded.rooms) {
          if (o === r || o === t) continue;
          if (overlapRect(view, { x: o.x, y: o.y, w: ROOM_W, h: ROOM_H })) {
            problems.push(`${label}: the view shows room ${o.id} during the slide`);
            broke = true;
            break;
          }
        }
        if (broke) break;
        if (cur.x < loX - 1e-6 || cur.x > hiX + 1e-6 || cur.y < loY - 1e-6 || cur.y > hiY + 1e-6) {
          problems.push(`${label}: the view left the path between the rooms at ${cur.x},${cur.y}`);
          broke = true;
          break;
        }
      }
      if (broke) continue;
      if (camera.moving) {
        problems.push(`${label}: slide did not finish within 2 s`);
        continue;
      }
      if (cur.x !== t.x || cur.y !== t.y) {
        problems.push(`${label}: slide ended at ${cur.x},${cur.y}, expected ${t.x},${t.y}`);
      }
      const elapsed = steps * DT;
      if (elapsed + 1e-9 < expected || elapsed > expected + DT + 1e-6) {
        problems.push(`${label}: slide took ${elapsed.toFixed(3)}s, expected ${expected}s plus at most one ${DT.toFixed(3)}s tick`);
      }
      slides++;
    }
  }
  return { slides, sideDur, vertDur };
}

let failed = 0;
let checked = 0;
for (const entry of entries) {
  if (only && entry.id !== only) continue;
  checked++;
  const lv = JSON.parse(readFileSync(new URL(`../${entry.levelData}`, import.meta.url), 'utf8'));
  const res = validateRoomLevel(lv, { groundTypes: GROUND_TYPES });
  const dataProblems = [...res.problems];
  const doorProblems = [];
  const camProblems = [];
  let walks = 0;
  let cam = null;
  if (res.loaded) {
    walks = checkDoors(lv, res.loaded, doorProblems);
    cam = checkCamera(lv, res.loaded, camProblems);
  } else {
    doorProblems.push('skipped: level did not load');
    camProblems.push('skipped: level did not load');
  }
  const problems = [...dataProblems, ...doorProblems, ...camProblems];
  const pass = (n) => (n === 0 ? 'PASS' : 'FAIL');
  const camText = cam
    ? `${cam.slides} slides, side ${cam.sideDur}s, vertical ${cam.vertDur}s`
    : 'no camera data';
  console.log(`${pass(problems.length).padEnd(5)} ${entry.id.padEnd(9)} ${String(lv.name ?? '').padEnd(22)} data ${pass(dataProblems.length)}  doors ${pass(doorProblems.length)} (${walks} walks)  camera ${pass(camProblems.length)} (${camText})  rooms ${res.stats?.rooms ?? 0}  path ${res.stats?.mainPath ?? '-'}`);
  if (problems.length) {
    failed++;
    for (const p of problems) console.log(`   - ${p}`);
  }
}

if (failed) {
  console.log(`\n${failed} of ${checked} level(s) failed.`);
  process.exit(1);
}
console.log(`\nAll room checks passed for ${checked} level(s).`);
