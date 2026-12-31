// Builds data/test-level.json as a room maze for the Step 4 test stage
// ("Dunes Dojo").
//
// One room is exactly one screen: 480 x 272 px = 30 x 17 tiles of 16 px.
// Each room stores its own tile grid and the links to the rooms on each side
// (left, right, up, down). Room col/row is the room's cell on the room grid:
// col 0 = left, row 0 = the ground row, row 1 = the room above it.
//
// Run: bun tools/build-test-level-rooms.js
// The builder reads the current data/test-level.json for the shared parts
// (spawn, moving platforms, targets, enemies, checkpoints, gates, exit, boss
// room, pickups, legend, palette) and rewrites the rooms, links, and rooms'
// entities. Run it again after editing a room grid.
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../data/test-level.json', import.meta.url);
const COLS = 30;
const ROWS = 17;
const TILE = 16;
const ROOM_W = COLS * TILE; // 480 px
const ROOM_H = ROWS * TILE; // 272 px
const DOOR_ROWS = [10, 11, 12]; // open band above the floor on linked side edges
const SIDES = ['left', 'right', 'up', 'down'];
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };
// The r3 <-> r4 link is the boss door (press W at the stone door in r3), not a
// walking opening: both edges stay solid.
const BOSS_DOOR = new Set(['r3:right', 'r4:left']);

function blank() {
  return Array.from({ length: ROWS }, () => '.'.repeat(COLS));
}

function put(t, r, c, str) {
  if (r < 0 || r >= ROWS) throw new Error(`row ${r} is outside the room`);
  if (c < 0 || c + str.length > COLS) throw new Error(`cols ${c}..${c + str.length} are outside the room`);
  t[r] = t[r].slice(0, c) + str + t[r].slice(c + str.length);
  return t;
}

function box(t, r1, c1, r2, c2, ch = '#') {
  for (let r = r1; r <= r2; r++) put(t, r, c1, ch.repeat(c2 - c1 + 1));
  return t;
}

function isSolid(ch) {
  return ch === '#' || ch === '=';
}

// ---------------------------------------------------------------- rooms ----
// World x stays where it was in the flat test level:
// r0 = 0..480, r1 = 480..960, r2 = 960..1440, r3 = 1440..1920, r4 = 1920..2400.
// r5 sits above r2 (world x 960..1440, y -272..0).

// r0 "Dojo Steps" (old sections 0-1): spawn, patrol enemy, roll tunnel, lift
// over the floor pit, ladder wall with two ladders. Doorway right to r1.
function room0() {
  const t = blank();
  box(t, 14, 0, 16, 29); // floor
  box(t, 14, 25, 16, 27, '.'); // pit under the moving lift
  // old section 0 (cols 0..14)
  put(t, 7, 14, '=');
  put(t, 9, 10, '===');
  put(t, 11, 6, '===');
  put(t, 12, 8, '##'); // roll tunnel block
  // old section 1 (cols 15..29)
  put(t, 5, 19, '=#===');
  put(t, 6, 20, '#');
  put(t, 7, 15, '=====#');
  put(t, 7, 26, '===');
  for (let r = 8; r <= 13; r++) {
    put(t, r, 16, 'L');
    put(t, r, 20, '#');
    put(t, r, 28, 'L');
  }
  box(t, 0, 0, 13, 0); // left wall (no link)
  box(t, 0, 29, 9, 29); // right wall above the doorway
  return t;
}

// r1 "High Ledge" (old sections 2-3): health pickup, ladder to the high
// ledge, step, stairs. Doorways left to r0 and right to r2.
function room1() {
  const t = blank();
  box(t, 14, 0, 16, 29); // floor
  // old section 2 (cols 0..14)
  put(t, 10, 7, '======');
  for (let r = 11; r <= 13; r++) put(t, r, 10, 'L');
  put(t, 13, 1, '###'); // step, one tile in from the doorway
  // old section 3 (cols 15..29)
  put(t, 8, 20, '=====');
  put(t, 11, 21, '####');
  put(t, 12, 15, '############');
  box(t, 13, 15, 13, 29);
  box(t, 0, 0, 9, 0); // left wall above the doorway
  box(t, 0, 29, 9, 29); // right wall above the raised doorway
  return t;
}

// r2 "Sky Lift" (old sections 4-5): sky lift, dummy target, checkpoint, and
// the ladder up to the Sky Loft. Doorways left to r1, right to r3, up to r5.
function room2() {
  const t = blank();
  box(t, 14, 0, 16, 29); // floor
  // old section 4 (cols 0..14)
  put(t, 5, 10, '=====');
  put(t, 8, 8, '=======');
  put(t, 11, 2, '===');
  // old section 5 (cols 15..29)
  put(t, 8, 17, '====');
  put(t, 8, 23, '======');
  box(t, 11, 16, 13, 20); // block with the life pickup on top
  box(t, 11, 24, 13, 25);
  // full-height ladder to the Sky Loft
  box(t, 0, 15, 13, 15, 'L');
  box(t, 0, 0, 9, 0); // left wall above the doorway
  box(t, 0, 29, 9, 29); // right wall above the doorway
  return t;
}

// r3 "Far Overlook" (old sections 6-7): spikes, floor pit with the bridge
// lift, turret and its gate, stone boss door, exit arch in the right wall.
// Doorway left to r2. The right wall is solid: the boss door (W) enters r4.
function room3() {
  const t = blank();
  box(t, 14, 0, 16, 29); // floor
  box(t, 14, 7, 16, 10, '.'); // floor pit under the bridge lift
  // old section 6 (cols 0..14)
  put(t, 11, 2, '====');
  put(t, 13, 2, '^^'); // spikes, two tiles in from the doorway
  // old section 7 (cols 15..29)
  put(t, 5, 25, '====');
  put(t, 8, 22, '======');
  put(t, 11, 17, '=====');
  for (let r = 12; r <= 13; r++) put(t, r, 19, 'L');
  put(t, 12, 24, '##');
  box(t, 0, 0, 9, 0); // left wall above the doorway
  box(t, 0, 29, 13, 29); // right wall (exit arch sits here)
  return t;
}

// r4 "Boss Chamber": one room, Scorch Sphinx. Entered through the stone door
// in r3 (W); the boss door and the exit are handled by the boss system.
function room4() {
  const t = blank();
  box(t, 0, 0, 0, 29); // ceiling
  box(t, 14, 0, 16, 29); // floor
  box(t, 1, 0, 13, 0); // left wall (boss door)
  box(t, 1, 29, 13, 29); // right wall
  return t;
}

// r5 "Sky Loft" (above r2): dead-end room with the ladder up from r2, a
// landing, and a platform with a weapon pickup.
function room5() {
  const t = blank();
  box(t, 0, 0, 0, 29); // ceiling
  box(t, 14, 0, 16, 29); // floor
  box(t, 1, 0, 13, 0); // left wall
  box(t, 1, 29, 13, 29); // right wall
  for (let r = 11; r <= 16; r++) put(t, r, 15, 'L'); // ladder hole in the floor
  put(t, 10, 14, '==='); // landing over the ladder top
  put(t, 11, 20, '====='); // platform with the weapon pickup
  return t;
}

const rooms = [
  {
    id: 'r0', name: 'Dojo Steps', col: 0, row: 0,
    links: { left: null, right: 'r1', up: null, down: null },
    tiles: room0()
  },
  {
    id: 'r1', name: 'High Ledge', col: 1, row: 0,
    links: { left: 'r0', right: 'r2', up: null, down: null },
    tiles: room1()
  },
  {
    id: 'r2', name: 'Sky Lift', col: 2, row: 0,
    links: { left: 'r1', right: 'r3', up: 'r5', down: null },
    tiles: room2()
  },
  {
    id: 'r3', name: 'Far Overlook', col: 3, row: 0,
    links: { left: 'r2', right: 'r4', up: null, down: null },
    tiles: room3()
  },
  {
    id: 'r4', name: 'Boss Chamber', col: 4, row: 0,
    links: { left: 'r3', right: null, up: null, down: null },
    tiles: room4()
  },
  {
    id: 'r5', name: 'Sky Loft', col: 2, row: 1,
    links: { left: null, right: null, up: null, down: 'r2' },
    tiles: room5()
  }
];

// ------------------------------------------------------------ validation ----
function validate(level) {
  const problems = [];
  const byId = new Map();
  const cells = new Map();
  for (const room of rooms) {
    if (room.tiles.length !== ROWS) problems.push(`${room.id}: ${room.tiles.length} tile rows, expected ${ROWS}`);
    room.tiles.forEach((line, r) => {
      if (line.length !== COLS) problems.push(`${room.id} row ${r}: ${line.length} tiles, expected ${COLS}`);
    });
    if (byId.has(room.id)) problems.push(`room id ${room.id} is used twice`);
    byId.set(room.id, room);
    const key = `${room.col},${room.row}`;
    if (cells.has(key)) problems.push(`grid cell ${key} is used by ${cells.get(key)} and ${room.id}`);
    cells.set(key, room.id);
  }
  for (const room of rooms) {
    for (const side of SIDES) {
      const targetId = room.links[side];
      if (!targetId) continue;
      const target = byId.get(targetId);
      if (!target) {
        problems.push(`${room.id} links ${side} to unknown room ${targetId}`);
        continue;
      }
      const want = {
        left: [room.col - 1, room.row],
        right: [room.col + 1, room.row],
        up: [room.col, room.row + 1],
        down: [room.col, room.row - 1]
      }[side];
      if (target.col !== want[0] || target.row !== want[1]) {
        problems.push(`${room.id} link ${side} -> ${targetId} is not on the grid cell beside it`);
      }
      if (target.links[OPPOSITE[side]] !== room.id) {
        problems.push(`${target.id} does not link ${OPPOSITE[side]} back to ${room.id}`);
      }
      if (side === 'left' || side === 'right') {
        const cSelf = side === 'right' ? COLS - 1 : 0;
        const cTarget = side === 'right' ? 0 : COLS - 1;
        if (BOSS_DOOR.has(`${room.id}:${side}`)) {
          for (let r = 0; r <= 13; r++) {
            if (!isSolid(room.tiles[r][cSelf])) problems.push(`${room.id} ${side} boss door edge must stay solid at row ${r}`);
          }
          continue;
        }
        for (const r of DOOR_ROWS) {
          if (isSolid(room.tiles[r][cSelf])) problems.push(`${room.id} ${side} doorway is blocked at row ${r}`);
          if (isSolid(target.tiles[r][cTarget])) problems.push(`${target.id} ${OPPOSITE[side]} doorway is blocked at row ${r}`);
        }
        if (!isSolid(room.tiles[14][cSelf]) || !isSolid(target.tiles[14][cTarget])) {
          problems.push(`${room.id} <-> ${target.id}: doorway needs a floor at row 14 on both edges`);
        }
        // The wall above the doorway covers rows 0..9, so the opening is the
        // doorway band (rows 10..12) plus the floor row 13 (or air).
        for (let r = 0; r <= 9; r++) {
          if (!isSolid(room.tiles[r][cSelf])) problems.push(`${room.id} ${side} edge is open above the doorway at row ${r}`);
          if (!isSolid(target.tiles[r][cTarget])) problems.push(`${target.id} ${OPPOSITE[side]} edge is open above the doorway at row ${r}`);
        }
      } else {
        // Vertical links need at least one open column on both room edges.
        const ownRow = side === 'up' ? 0 : ROWS - 1;
        const targetRow = side === 'up' ? ROWS - 1 : 0;
        let open = 0;
        for (let c = 0; c < COLS; c++) {
          if (!isSolid(room.tiles[ownRow][c]) && !isSolid(target.tiles[targetRow][c])) open++;
        }
        if (open === 0) problems.push(`${room.id} ${side} -> ${target.id}: no open column on the shared edge`);
      }
    }
  }

  // Spawn stands in the start room on a solid floor.
  const start = byId.get(level.startRoom);
  if (!start) problems.push(`startRoom ${level.startRoom} is not a room`);
  else {
    const sx = level.spawn.x;
    const sy = level.spawn.y;
    const c = Math.floor(sx / TILE);
    for (let r = Math.floor(sy / TILE); r <= 13; r++) {
      if (isSolid(start.tiles[r][c])) problems.push(`spawn is inside a solid tile at row ${r}, col ${c}`);
    }
    if (!isSolid(start.tiles[14][c]) && !isSolid(start.tiles[13][c])) problems.push('spawn has no floor under it');
  }

  // Everything in the level must sit inside the room grid.
  const maxCol = Math.max(...rooms.map((r) => r.col));
  const maxRow = Math.max(...rooms.map((r) => r.row));
  const levelW = (maxCol + 1) * ROOM_W;
  const top = -maxRow * ROOM_H;
  const inBounds = (x, y, what) => {
    if (!(x >= 0 && x < levelW && y >= top && y <= ROOM_H)) problems.push(`${what} at ${x},${y} is outside the room grid`);
  };
  for (const p of level.movingPlatforms ?? []) inBounds(p.x, p.y, `moving platform ${p.id}`);
  for (const p of level.pickups ?? []) inBounds(p.x, p.feetY, `pickup ${p.id}`);
  for (const cp of level.checkpoints ?? []) inBounds(cp.x, cp.feetY, `checkpoint ${cp.id}`);

  return problems;
}

// ---------------------------------------------------------------- write ----
const old = JSON.parse(readFileSync(FILE, 'utf8'));
const pickups = (old.pickups ?? []).filter((p) => p.id !== 'loft-energy');
pickups.push({ id: 'loft-energy', kind: 'weapon', x: 1312, feetY: -96, respawnSeconds: 5 });

const out = {
  id: old.id,
  name: old.name,
  tileSize: TILE,
  roomSize: { cols: COLS, rows: ROWS },
  startRoom: 'r0',
  spawn: old.spawn,
  movingPlatforms: old.movingPlatforms ?? [],
  testTargets: old.testTargets ?? [],
  enemies: old.enemies ?? [],
  checkpoints: old.checkpoints ?? [],
  gates: old.gates ?? [],
  exit: old.exit,
  bossRoom: {
    ...old.bossRoom,
    camera: { x: 1920, name: 'Boss Chamber' }
  },
  pickups,
  legend: old.legend,
  palette: old.palette,
  rooms
};

const problems = validate(out);
if (problems.length) {
  console.error('test level room validation failed:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

writeFileSync(FILE, `${JSON.stringify(out, null, 2)}\n`);
console.log(`Wrote data/test-level.json: ${rooms.length} rooms, each ${COLS} x ${ROWS} tiles (${ROOM_W} x ${ROOM_H} px).`);
for (const room of rooms) {
  const links = SIDES.filter((s) => room.links[s]).map((s) => `${s}->${room.links[s]}`).join(' ') || 'none';
  console.log(`  ${room.id} "${room.name}" col ${room.col} row ${room.row}: ${links}`);
}
