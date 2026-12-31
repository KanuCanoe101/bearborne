// Repeatable room checks for every room level listed in data/worlds.json.
//   bun tools/check-rooms.js          all levels
//   bun tools/check-rooms.js w1-2     one level
// Each level runs three checks:
//   data    validateRoomLevel(): room size, links, doorways, entity seats,
//           maze rules (main path, second path, secret gem rooms, dead ends),
//           and reachability with the real jump, drop, and ladder limits
//   doors   doorway walk test: a standing player (16 x 36, feet on the floor)
//           fits through every linked side doorway in both directions
//   camera  fade sampling: SectionCamera fades to black, cuts to the new room,
//           and fades in, all within the expected time; at every tick the view
//           sits on one room origin and never shows two rooms at once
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

// Camera fade sampling: start on each room and move to every linked room.
// Checks every tick of the transition: the 480 x 272 view must sit exactly on
// one room origin (never between rooms, so never two rooms at once), the cut
// to the target room must happen at full black, and the whole fade must end
// on the target room within the expected time.
function checkCamera(lv, loaded, problems) {
  const camera = new SectionCamera(loaded, SCREEN);
  const fadeDur = loaded.camera.roomFadeSeconds;
  let fades = 0;
  if (!(fadeDur >= 0)) problems.push(`camera: fade time ${fadeDur} is invalid`);
  const originRoom = (x, y) => loaded.rooms.find((o) => o.x === Math.round(x) && o.y === Math.round(y)) ?? null;
  for (const r of loaded.rooms) {
    for (const side of SIDES) {
      const tid = r.links[side];
      if (!tid) continue;
      const t = loaded.roomById.get(tid);
      if (!t) continue;
      if (t.x === r.x && t.y === r.y) continue;
      const label = `camera ${r.id} ${side} -> ${t.id}`;
      camera.reset(r.x + ROOM_W / 2, r.y + ROOM_H / 2, r.id);
      const start = camera.debugState();
      if (start.roomId !== r.id || start.x !== r.x || start.y !== r.y || start.fade?.active) {
        problems.push(`${label}: reset put the view at ${start.x},${start.y} (${start.roomId}), expected ${r.id} at ${r.x},${r.y}`);
        continue;
      }
      camera.showRoom(t);
      const first = camera.debugState();
      if (fadeDur <= 0) {
        // A zero fade time is an instant cut.
        if (first.x !== t.x || first.y !== t.y || first.fade?.active) problems.push(`${label}: instant cut did not reach the target at once`);
        fades++;
        continue;
      }
      const maxSteps = Math.ceil(2 / DT);
      let steps = 0;
      let cur = first;
      let cutAt = -1;
      let broke = false;
      while (steps < maxSteps) {
        camera.update(DT, 0, 0);
        steps++;
        cur = camera.debugState();
        // The view must sit exactly on a room origin: never between rooms.
        const shown = originRoom(cur.x, cur.y);
        if (!shown) {
          problems.push(`${label}: view at ${cur.x},${cur.y} is between room origins (two rooms on screen)`);
          broke = true;
          break;
        }
        if (shown !== r && shown !== t) {
          problems.push(`${label}: view shows room ${shown.id}, expected ${r.id} or ${t.id}`);
          broke = true;
          break;
        }
        // No other room may overlap the 480 x 272 view.
        const view = { x: cur.x, y: cur.y, w: ROOM_W, h: ROOM_H };
        for (const o of loaded.rooms) {
          if (o === shown) continue;
          if (overlapRect(view, { x: o.x, y: o.y, w: ROOM_W, h: ROOM_H })) {
            problems.push(`${label}: the view shows rooms ${shown.id} and ${o.id} at the same time`);
            broke = true;
            break;
          }
        }
        if (broke) break;
        const fade = cur.fade;
        if (shown === t && cutAt < 0) {
          cutAt = steps;
          // The cut must happen at full black, then fade in on the new room.
          if (!fade?.active || fade.phase !== 'in' || fade.alpha < 0.99) {
            problems.push(`${label}: view cut to ${t.id} without a full black screen (alpha ${fade?.alpha})`);
          }
        } else if (cutAt < 0 && shown !== r) {
          problems.push(`${label}: view changed to ${shown.id} before the cut`);
          broke = true;
          break;
        } else if (cutAt >= 0 && shown !== t) {
          problems.push(`${label}: view went back to ${shown.id} after the cut`);
          broke = true;
          break;
        }
        if (!fade?.active) break;
      }
      if (broke) continue;
      if (cur.fade?.active) {
        problems.push(`${label}: fade did not finish within 2 s`);
        continue;
      }
      if (cur.x !== t.x || cur.y !== t.y) {
        problems.push(`${label}: transition ended at ${cur.x},${cur.y}, expected ${t.x},${t.y}`);
        continue;
      }
      const elapsed = steps * DT;
      if (elapsed + 1e-9 < fadeDur || elapsed > fadeDur + DT + 1e-6) {
        problems.push(`${label}: fade took ${elapsed.toFixed(3)}s, expected ${fadeDur}s plus at most one ${DT.toFixed(3)}s tick`);
      }
      fades++;
    }
  }
  return { fades, fadeSeconds: fadeDur };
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
  const camText = cam ? `${cam.fades} fades, ${cam.fadeSeconds}s each` : 'no camera data';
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
