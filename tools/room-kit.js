// Shared building blocks for room-maze level builders.
//
// One room is exactly one screen: 480 x 272 px = 30 x 17 tiles of 16 px
// (data/settings.json `room`). Rooms sit on a room grid:
//   col 0 = left, growing right        -> world x = col * 480
//   row 0 = ground row, row 1 above, 2 -> world y = -row * 272 + localY
// Room-local tile rows are 0..16 from top to bottom; local row 14 is the floor
// (y 224 local: world y 224 on row 0, -48 on row 1, -320 on row 2).
//
// Each room stores its own 30 x 17 tile grid and `links` to the rooms on each
// side (left/right/up/down). Two kinds of vertical links:
//   ladder  both rooms link each other (up + down): a full ladder at a column
//           in the lower room meets a ladder hole and landing in the upper.
//   drop    a one-way hole in the upper room's floor (down only, no up link).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadSectionLevel } from '../src/world/level-loader.js';

export const RW = 30;            // tiles per room width
export const RH = 17;            // tiles per room height
export const RT = 16;            // tile size in px
export const ROOM_W = RW * RT;   // 480 px
export const ROOM_H = RH * RT;   // 272 px
export const FLOOR = 14;         // room-local floor row
export const FLOOR_Y = FLOOR * RT; // 224 local px
// Room config with the slide times from data/settings.json, so validation and
// camera checks use the same numbers as the game.
const ROOM_SETTINGS = JSON.parse(readFileSync(new URL('../data/settings.json', import.meta.url), 'utf8')).room ?? {};
export const ROOM_CFG = {
  width: ROOM_W,
  height: ROOM_H,
  tileSize: RT,
  tilesWide: RW,
  tilesHigh: RH,
  slideSeconds: ROOM_SETTINGS.slideSeconds ?? 0.12,
  verticalSlideSeconds: ROOM_SETTINGS.verticalSlideSeconds ?? 0.2
};
export const SIDES = ['left', 'right', 'up', 'down'];
export const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

// ---------- tile helpers (each returns an edit list) ----------

export function rect(r1, c1, r2, c2, ch = '#') {
  const out = [];
  for (let r = r1; r <= r2; r++) out.push([r, c1, ch.repeat(c2 - c1 + 1)]);
  return out;
}

export const plat = (r, c1, c2) => [[r, c1, '='.repeat(c2 - c1 + 1)]];
export const spikes = (r, c1, c2) => [[r, c1, '^'.repeat(c2 - c1 + 1)]];

// Full ladder from the floor up through the room's top edge (lower room).
export const ladderUp = (c) => rect(0, c, 13, c, 'L');

// Ladder hole through the floor plus a one-way landing over the ladder top
// (upper room). The landing is at `landing`, cols c-half..c+half.
export const ladderTop = (c, landing = 10, half = 1) => [
  [landing, c - half, '='.repeat(half * 2 + 1)],
  ...rect(landing + 1, c, 16, c, 'L')
];

// Open floor hole (upper room drop, or a pit in a floor row).
export const hole = (c1, c2) => rect(FLOOR, c1, 16, c2, '.');

function put(rows, r, c, str) {
  const s = String(str);
  if (!Number.isInteger(r) || r < 0 || r >= RH) throw new Error(`put row ${r} is outside the room`);
  if (!Number.isInteger(c) || c < 0 || c + s.length > RW) throw new Error(`put cols ${c}..${c + s.length} are outside the room (30 wide)`);
  rows[r] = rows[r].slice(0, c) + s + rows[r].slice(c + s.length);
  return rows;
}

// Standard room shell:
//   floor rows 14..16 solid
//   linked left/right edge: wall rows 0..9, doorway rows 10..13 open
//   unlinked left/right edge: full wall rows 0..13
//   rooms above the ground row get a solid ceiling row 0
export function shell(links, row) {
  return [
    ...rect(FLOOR, 0, RH - 1, RW - 1),
    ...(links.left ? rect(0, 0, 9, 0) : rect(0, 0, 13, 0)),
    ...(links.right ? rect(0, RW - 1, 9, RW - 1) : rect(0, RW - 1, 13, RW - 1)),
    ...(row > 0 ? rect(0, 0, 0, RW - 1) : [])
  ];
}

export function room(id, name, col, row, links = {}, edits = []) {
  const l = { left: null, right: null, up: null, down: null, ...links };
  const rows = Array.from({ length: RH }, () => '.'.repeat(RW));
  // Edits are tile-run lists (rect, plat, ladderTop, ...) or lists of those;
  // flat() turns both into [row, col, chars] triples.
  for (const [r, c, chars] of [...shell(l, row), ...edits.flat()]) put(rows, r, c, chars);
  return { id, name, col, row, links: l, tiles: rows };
}

// World coordinates from a room object and room-local tile coordinates.
export const RX = (r, c = 0) => r.col * ROOM_W + c * RT;
export const RY = (r, localY = 0) => localY - r.row * ROOM_H;
export const RF = (r) => RY(r, FLOOR_Y); // floor top (feet y) of a room

// ---------- level builder helpers ----------

export const byId = (rooms) => Object.fromEntries(rooms.map((r) => [r.id, r]));

// Enemy record. A hard foe passes `variant: 'hard'` in extra; the variant is
// kept as the last key so the built JSON keeps a steady shape.
export function foe(id, type, x, feetY, extra = {}) {
  const { variant, ...rest } = extra;
  const def = { id, type, x, feetY, ...rest };
  if (variant) def.variant = variant;
  return def;
}

export const pickup = (id, kind, x, feetY, extra = {}) => ({ id, kind, x, feetY, respawnSeconds: 5, ...extra });
export const gemPickup = (id, gemId, x, feetY) => ({ id, kind: 'gem', gemId, x, feetY, respawnSeconds: 0 });
export const checkpoint = (id, x, feetY) => ({ id, x, feetY, respawnX: x });

// Power barrier in the doorway edge of the room that leads to the secret
// room: side is the edge of the entrance room (where the barrier stands).
export function doorBarrier(id, type, entrance, side) {
  if (side === 'left') return { id, type, x: RX(entrance, 0), y: RY(entrance, 160), w: 16, h: 64 };
  return { id, type, x: RX(entrance, 29), y: RY(entrance, 160), w: 16, h: 64 };
}

// Secret gem room / nook: one-tile dais between two short pillars.
export const vaultEdits = () => [rect(13, 12, 13, 17), rect(12, 10, 13, 10), rect(12, 18, 13, 18)];

// Ladder landing (right side, col 26) with a step-down platform chain to the
// left doorway. The chain reaches local row 11/12; the floor below is open.
export const LANDING_26_LEFT_CHAIN = [
  plat(11, 20, 23), plat(12, 16, 18), plat(11, 11, 13), plat(12, 7, 9), plat(11, 2, 4)
];

// One-room boss chamber at the right end of the ground row. Its left wall is
// the boss door and stays solid; the stone door in the overlook room opens it.
export function bossRoomDef(chamber, overlook, { bossId, theme = null, name = 'Boss Chamber' } = {}) {
  return {
    bossId,
    ...(theme ? { theme } : {}),
    bossHomeX: RX(chamber, 0) + 248,
    camera: { x: RX(chamber, 0), name },
    arena: { left: RX(chamber, 2), right: RX(chamber, 29), floorY: FLOOR_Y, entryX: RX(chamber, 3) },
    door: { x: RX(chamber, 0), y: 16, w: 16, h: 208 },
    entryDoor: { x: RX(overlook, 23), y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: RX(overlook, 22), y: 188 }
  };
}

// Level record: the shared fields plus the room list. Empty lists stay in the
// file so every room level has the same shape.
export function makeRoomLevel(def) {
  const lv = {
    id: def.id,
    name: def.name,
    backdrop: def.backdrop,
    tileSize: RT,
    roomSize: { cols: RW, rows: RH },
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
  lv.rooms = def.rooms;
  return lv;
}

// ---------- validation + reachability ----------

const isSolid = (ch) => ch === '#' || ch === '=';

function overlapRect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Validate a room level: structure, links, doorways, entity placement, the maze
// rules (main path, another path, gem in a secret room, dead-end rooms with
// pickups or enemies), and reachability with the real movement limits:
//   jump up to 3 tiles high (2 across at 3 high, 3 at 2 high, 4 at 1)
//   same-level jumps up to 4 tiles across, drops up to 4 tiles across
//   drop through a one-way platform (S + Space), ladders
// Kanu gadget objects are optional: charged metal platforms count as
// standable, power barriers are opened for the main reach check and closed for
// the secret-room check.
export function validateRoomLevel(lv, { groundTypes = [] } = {}) {
  const problems = [];
  const fail = (m) => problems.push(m);
  let loaded;
  try {
    loaded = loadSectionLevel(lv, {}, ROOM_CFG);
  } catch (err) {
    return { problems: [`load failed: ${err.message}`], loaded: null, stats: null };
  }
  const rooms = loaded.rooms;
  const byId = loaded.roomById;
  const { cols, tileSize: TS, topRow, bottomRow, rowOffset } = loaded;
  const CHARS = new Set(['#', '=', 'L', '^', '.']);

  // ---- structure ----
  if (loaded.roomCols !== RW || loaded.roomRows !== RH || loaded.tileSize !== RT) {
    fail(`room size is ${loaded.roomCols}x${loaded.roomRows} tiles of ${loaded.tileSize}px, expected ${RW}x${RH} of ${RT}px`);
  }
  for (const r of rooms) {
    for (let rr = 0; rr < RH; rr++) {
      for (let c = 0; c < RW; c++) {
        if (!CHARS.has(r.tiles[rr][c])) { fail(`room ${r.id} has unknown tile "${r.tiles[rr][c]}" at row ${rr} col ${c}`); break; }
      }
    }
    if (r.row > 0 && !r.links.up) {
      for (let c = 0; c < RW; c++) if (r.tiles[0][c] !== '#') { fail(`room ${r.id} (row ${r.row}) has no ceiling at col ${c}`); break; }
    }
  }

  // ---- links and doorways ----
  // The boss chamber (the room at bossRoom.camera.x, e.g. the Scorch Sphinx
  // arena) has no walking doorway: its edge to the room before it stays a
  // solid wall and the boss system handles the stone door (W at entryDoor).
  const bossChamber = (lv.bossRoom && lv.bossRoom.camera)
    ? rooms.find((rm) => rm.x === lv.bossRoom.camera.x && rm.row === (lv.bossRoom.camera.row ?? 0))
    : null;
  for (const r of rooms) {
    for (const side of SIDES) {
      const tid = r.links[side];
      if (!tid) continue;
      const t = byId.get(tid);
      if (side === 'left' || side === 'right') {
        const dc = side === 'right' ? 1 : -1;
        if (t.col !== r.col + dc || t.row !== r.row) { fail(`${r.id} ${side} link -> ${tid} is not the next room over`); continue; }
        if (t.links[OPPOSITE[side]] !== r.id) fail(`${tid} does not link ${OPPOSITE[side]} back to ${r.id}`);
        const cSelf = side === 'right' ? RW - 1 : 0;
        const cT = side === 'right' ? 0 : RW - 1;
        if (bossChamber && (r === bossChamber || t === bossChamber)) {
          for (let rr = 0; rr <= 13; rr++) {
            if (r.tiles[rr][cSelf] !== '#') { fail(`${r.id} ${side} boss-door edge must stay solid at local row ${rr}`); break; }
            if (t.tiles[rr][cT] !== '#') { fail(`${tid} ${OPPOSITE[side]} boss-door edge must stay solid at local row ${rr}`); break; }
          }
          continue;
        }
        for (let rr = 0; rr <= 9; rr++) {
          if (r.tiles[rr][cSelf] !== '#') fail(`${r.id} ${side} edge is open above the doorway at local row ${rr}`);
          if (t.tiles[rr][cT] !== '#') fail(`${tid} ${OPPOSITE[side]} edge is open above the doorway at local row ${rr}`);
        }
        for (let rr = 10; rr <= 12; rr++) {
          if (isSolid(r.tiles[rr][cSelf])) fail(`${r.id} ${side} doorway is blocked at local row ${rr}`);
        }
        for (let rr = 10; rr <= 13; rr++) {
          if (isSolid(t.tiles[rr][cT])) fail(`${tid} ${OPPOSITE[side]} entry is blocked at local row ${rr}`);
        }
        if (r.tiles[14][cSelf] !== '#') fail(`${r.id} ${side} doorway has no floor at local row 14`);
        if (t.tiles[14][cT] !== '#') fail(`${tid} ${OPPOSITE[side]} entry has no floor at local row 14`);
      } else if (side === 'up') {
        if (t.col !== r.col || t.row !== r.row + 1) { fail(`${r.id} up link -> ${tid} is not the room above`); continue; }
        if (t.links.down !== r.id) fail(`${tid} does not link down back to ${r.id}`);
        let found = 0;
        for (let c = 1; c < RW - 1; c++) {
          let okLadder = true;
          for (let rr = 0; rr <= 13; rr++) if (r.tiles[rr][c] !== 'L') { okLadder = false; break; }
          if (!okLadder) continue;
          for (let rr = 11; rr <= 16; rr++) if (t.tiles[rr][c] !== 'L') okLadder = false;
          if (okLadder && (t.tiles[10][c - 1] !== '=' || t.tiles[10][c] !== '=' || t.tiles[10][c + 1] !== '=')) okLadder = false;
          if (okLadder) found++;
        }
        if (!found) fail(`${r.id} up -> ${tid}: needs a full ladder (local rows 0..13) under a ladder hole and landing in ${tid}`);
      } else {
        // down
        if (t.col !== r.col || t.row !== r.row - 1) { fail(`${r.id} down link -> ${tid} is not the room below`); continue; }
        if (t.links.up === r.id) continue; // ladder pair, checked by the up link
        if (t.links.up) { fail(`${r.id} down -> ${tid} is a drop, but ${tid} links up to ${t.links.up}`); continue; }
        let run = 0;
        let best = 0;
        for (let c = 0; c < RW; c++) {
          const open = !isSolid(r.tiles[14][c]) && !isSolid(r.tiles[15][c]) && !isSolid(r.tiles[16][c])
            && !isSolid(t.tiles[0][c]) && !isSolid(t.tiles[1][c]) && !isSolid(t.tiles[2][c]);
          run = open ? run + 1 : 0;
          if (run > best) best = run;
        }
        if (best < 2) fail(`${r.id} down -> ${tid}: drop hole needs 2+ open floor columns with clear tiles above them in ${tid}`);
      }
    }
    // Outer edges: no link means a solid wall (rows 0..13) on the sides.
    if (!r.links.left) for (let rr = 0; rr <= 13; rr++) if (r.tiles[rr][0] !== '#') { fail(`${r.id} left edge is open without a link at row ${rr}`); break; }
    if (!r.links.right) for (let rr = 0; rr <= 13; rr++) if (r.tiles[rr][RW - 1] !== '#') { fail(`${r.id} right edge is open without a link at row ${rr}`); break; }
  }

  // ---- reachability helpers ----
  const barrierBoxes = (lv.barriers ?? []).map((b) => ({ x: b.x, y: b.y, w: b.w ?? 16, h: b.h ?? 16 }));
  const chargedCells = new Set();
  for (const g of lv.gadgets ?? []) {
    if (g.type !== 'charged-metal-platform') continue;
    const gw = g.w ?? 48, gh = g.h ?? 8;
    for (let r = Math.floor(g.y / TS); r <= Math.floor((g.y + gh - 0.01) / TS); r++) {
      for (let c = Math.floor(g.x / TS); c <= Math.floor((g.x + gw - 0.01) / TS); c++) chargedCells.add(`${c},${r}`);
    }
  }

  function computeReach(blockBarriers) {
    const barrierCells = new Set();
    if (blockBarriers) {
      for (const b of barrierBoxes) {
        for (let r = Math.floor(b.y / TS); r <= Math.floor((b.y + b.h - 0.01) / TS); r++) {
          for (let c = Math.floor(b.x / TS); c <= Math.floor((b.x + b.w - 0.01) / TS); c++) barrierCells.add(`${c},${r}`);
        }
      }
    }
    const tile = (c, r) => {
      if (c < 0 || c >= cols) return '#';
      if (r < topRow || r > bottomRow) return '.';
      if (barrierCells.has(`${c},${r}`)) return '#';
      if (chargedCells.has(`${c},${r}`)) return '=';
      return loaded.tiles[r + rowOffset][c];
    };
    const nodeMemo = new Map();
    const node = (c, r) => {
      if (c < 0 || c >= cols || r < topRow + 1 || r > bottomRow) return false;
      const key = `${c},${r}`;
      const memo = nodeMemo.get(key);
      if (memo !== undefined) return memo;
      let ok = false;
      const t = tile(c, r);
      if (t === '#' || t === '=') {
        ok = true;
        for (let k = 1; k <= 3; k++) if (tile(c, r - k) === '#') { ok = false; break; }
      }
      nodeMemo.set(key, ok);
      return ok;
    };
    const jumpOk = (c, r, c2, r2) => {
      const dc = c2 - c;
      const dr = r2 - r;
      const d = Math.abs(dc);
      if (d === 0) {
        if (dr <= 0) return false;
        if (tile(c, r) !== '=') return false;
        for (let rr = r; rr <= r2 - 1; rr++) if (tile(c, rr) === '#') return false;
        return true;
      }
      let maxD;
      if (dr >= 0) maxD = dr <= 6 ? 4 : 6;
      else if (dr === -1) maxD = 4;
      else if (dr === -2) maxD = 3;
      else if (dr === -3) maxD = 2;
      else return false;
      if (d > maxD) return false;
      const sign = Math.sign(dc);
      const lo = Math.min(r - 3, r2 - 3);
      const hi = Math.max(r - 1, r2 - 1);
      for (let cc = c + sign; cc !== c2; cc += sign) {
        for (let rr = lo; rr <= hi; rr++) if (tile(cc, rr) === '#') return false;
      }
      if (dr > 0) {
        for (let cc = c + sign; cc !== c2 + sign; cc += sign) {
          for (let rr = r - 1; rr <= r2 - 1; rr++) {
            const t = tile(cc, rr);
            if (t === '#' || t === '=') return false;
          }
        }
      }
      return true;
    };
    // ladder runs
    const runsByCol = new Map();
    for (let c = 0; c < cols; c++) {
      const runs = [];
      let r = topRow;
      while (r <= bottomRow) {
        if (tile(c, r) === 'L') {
          let e = r;
          while (e + 1 <= bottomRow && tile(c, e + 1) === 'L') e++;
          runs.push({ top: r, bottom: e });
          r = e + 1;
        } else r++;
      }
      if (runs.length) runsByCol.set(c, runs);
    }
    const spawnCol = Math.floor((lv.spawn.x + 8) / TS);
    const spawnRow = Math.floor((lv.spawn.y + 36) / TS);
    const visited = new Set();
    const queue = [];
    const push = (c, r) => {
      const key = `${c},${r}`;
      if (visited.has(key) || !node(c, r)) return;
      visited.add(key);
      queue.push([c, r]);
    };
    if (!blockBarriers && !node(spawnCol, spawnRow)) fail(`spawn is not on a standable tile (col ${spawnCol}, row ${spawnRow})`);
    push(spawnCol, spawnRow);
    for (let qi = 0; qi < queue.length; qi++) {
      const [c, r] = queue[qi];
      push(c - 1, r);
      push(c + 1, r);
      for (let dc = -6; dc <= 6; dc++) {
        if (dc === 0) continue;
        for (let dr = -3; dr <= 40; dr++) {
          const c2 = c + dc, r2 = r + dr;
          if (!node(c2, r2)) continue;
          if (jumpOk(c, r, c2, r2)) push(c2, r2);
        }
      }
      if (tile(c, r) === '=') {
        for (let dr = 4; dr <= 40; dr++) {
          const r2 = r + dr;
          if (node(c, r2) && jumpOk(c, r, c, r2)) push(c, r2);
        }
      }
      for (const run of runsByCol.get(c) ?? []) {
        const topNode = run.top - 1;
        if (node(c, topNode)) {
          if (r === topNode) {
            for (let rr = run.top + 1; rr <= run.bottom + 1; rr++) push(c, rr);
          } else if (r >= run.top + 1 && r <= run.bottom + 1) {
            push(c, topNode);
          }
        }
      }
    }
    return visited;
  }

  const openReach = computeReach(false);
  const blockedReach = computeReach(true);

  const makeReachBox = (visited, pad = 2) => (box) => {
    const probe = { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 };
    for (const key of visited) {
      const [c, r] = key.split(',').map(Number);
      if (overlapRect({ x: c * TS, y: r * TS - 36, w: TS, h: 36 }, probe)) return true;
    }
    return false;
  };
  const reachBoxOpen = makeReachBox(openReach, 0);
  const reachBoxBlocked = makeReachBox(blockedReach, 0);
  const paddedOpen = makeReachBox(openReach, 2);

  // No standable spot in the top 4 tile rows of any room: jumping could cross
  // the room's top edge away from a ladder hole.
  for (const key of openReach) {
    const [c, r] = key.split(',').map(Number);
    const topY = r * TS;
    const room = loaded.roomAtPoint(c * TS + 8, topY - TS * 0.05);
    if (!room) { fail(`reachable spot at ${c * TS},${topY} is not inside a room`); continue; }
    const localRow = r + room.row * RH;
    if (localRow < 4) fail(`room ${room.id} has a reachable spot at local row ${localRow} (top 4 rows must stay clear)`);
  }

  // ---- tiles / entities ----
  const tileAt = (c, r) => {
    if (c < 0 || c >= cols || r < topRow || r > bottomRow) return '#';
    return loaded.tiles[r + rowOffset][c];
  };
  const solidAt = (x, y) => isSolid(tileAt(Math.floor(x / TS), Math.floor(y / TS)));
  const inMap = (x, y) => x >= 0 && x <= loaded.pixelWidth - 8 && y >= topRow * TS && y <= loaded.bottomY + 8 && y >= -loaded.pixelHeight + TS;

  const boss = lv.bossRoom ?? null;
  const inBossArena = (x) => Boolean(boss && boss.arena && x >= boss.arena.left && x <= boss.arena.right);

  for (const e of lv.enemies ?? []) {
    if (!inMap(e.x, e.feetY)) fail(`enemy ${e.id} is out of the map at ${e.x},${e.feetY}`);
    if (groundTypes.includes(e.type) && !solidAt(e.x + 8, e.feetY)) fail(`ground enemy ${e.id} (${e.type}) is not on ground at ${e.x},${e.feetY}`);
  }
  for (const p of lv.pickups ?? []) {
    if (!inMap(p.x, p.feetY)) fail(`pickup ${p.id} is out of the map at ${p.x},${p.feetY}`);
    if (!solidAt(p.x + 5, p.feetY)) fail(`pickup ${p.id} not on ground at ${p.x},${p.feetY}`);
  }
  for (const c of lv.checkpoints ?? []) {
    if (!inMap(c.x, c.feetY)) fail(`checkpoint ${c.id} is out of the map at ${c.x},${c.feetY}`);
    if (!solidAt(c.x + 6, c.feetY)) fail(`checkpoint ${c.id} not on ground at ${c.x},${c.feetY}`);
  }
  for (const b of lv.barriers ?? []) {
    let open = true;
    for (let r = Math.floor(b.y / TS); r <= Math.floor((b.y + (b.h ?? 16) - 0.01) / TS); r++) {
      for (let c = Math.floor(b.x / TS); c <= Math.floor((b.x + (b.w ?? 16) - 0.01) / TS); c++) {
        if (tileAt(c, r) === '#') open = false;
      }
    }
    if (!open) fail(`barrier ${b.id} doorway has solid tiles inside its box`);
  }
  for (const g of lv.gadgets ?? []) {
    if (g.type === 'dark-area') continue;
    const h = g.h ?? (g.type === 'metal-gate' ? 64 : g.type === 'generator' ? 26 : g.type === 'spark-terminal' ? 28 : 8);
    const w = g.w ?? 16;
    const y = g.y ?? ((g.feetY ?? 224) - h);
    let open = true;
    for (let r = Math.floor(y / TS); r <= Math.floor((y + h - 0.01) / TS); r++) {
      for (let c = Math.floor(g.x / TS); c <= Math.floor((g.x + w - 0.01) / TS); c++) {
        if (tileAt(c, r) === '#') open = false;
      }
    }
    if (g.type !== 'charged-metal-platform' && !open) fail(`gadget ${g.id} (${g.type}) has solid tiles inside its box`);
  }
  if (lv.exit) {
    if (lv.exit.x < 0 || lv.exit.x + lv.exit.w > loaded.pixelWidth) fail('exit out of bounds');
  }
  if (boss) {
    if (boss.door && boss.camera && boss.door.x !== boss.camera.x) fail('boss door must be at the boss camera x');
    if (boss.camera && boss.camera.x !== loaded.pixelWidth - ROOM_W) fail('boss camera x must be at the right end of the map');
    if (boss.camera && !loaded.rooms.some((r) => r.x === boss.camera.x && r.y === -(boss.camera.row ?? 0) * ROOM_H)) {
      // the camera x must line up with a room origin on the ground row
      fail('boss camera x is not a room origin');
    }
    if (boss.entryDoor && !solidAt(boss.entryDoor.x + boss.entryDoor.w / 2, boss.entryDoor.y + boss.entryDoor.h)) fail('boss entry door is not on ground');
    if (boss.arena && !solidAt(boss.arena.entryX + 8, boss.arena.floorY)) fail('boss arena entry is not on ground');
    if (boss.arena) {
      const room = loaded.roomAtPoint(boss.arena.left + 8, boss.arena.floorY - 40);
      if (!room || boss.arena.right > room.right || boss.arena.left < room.left) fail('boss arena must sit inside one room');
      else if (boss.arena.floorY !== room.top + FLOOR_Y) fail('boss arena floor must be the room floor');
    }
  }

  // ---- reach checks (barriers open) ----
  for (const p of lv.pickups ?? []) {
    if (p.kind === 'gem' || inBossArena(p.x)) continue;
    if (!reachBoxOpen({ x: p.x, y: p.feetY - 14, w: 10, h: 14 })) fail(`pickup ${p.id} (${p.kind}) is not reachable at ${p.x},${p.feetY}`);
  }
  for (const cp of lv.checkpoints ?? []) {
    if (!reachBoxOpen({ x: cp.x, y: cp.feetY - 28, w: 12, h: 28 })) fail(`checkpoint ${cp.id} is not reachable at ${cp.x},${cp.feetY}`);
  }
  if (lv.exit && !paddedOpen(lv.exit)) fail('exit is not reachable');
  for (const b of lv.barriers ?? []) {
    if (!paddedOpen(b)) fail(`barrier ${b.id} cannot be reached from the playable path`);
  }
  for (const g of lv.gadgets ?? []) {
    if (g.type === 'dark-area') continue;
    if (g.type === 'metal-gate') {
      if (!paddedOpen({ x: g.x, y: g.y, w: g.w ?? 16, h: g.h ?? 64 })) fail(`metal gate ${g.id} cannot be reached`);
      continue;
    }
    if (g.type === 'charged-metal-platform') {
      // charged platforms are only standable when the player can get to them
      if (!paddedOpen({ x: g.x, y: g.y - 36, w: g.w ?? 48, h: (g.h ?? 8) + 36 })) fail(`charged platform ${g.id} is not reachable`);
      continue;
    }
    const gy = g.y ?? ((g.feetY ?? 224) - 24);
    const box = (g.type === 'generator' || g.type === 'spark-terminal')
      ? { x: g.x - 150, y: gy - 24, w: 316, h: 72 }
      : { x: g.x - 12, y: gy - 12, w: 40, h: 40 };
    if (!paddedOpen(box)) fail(`gadget ${g.id} (${g.type}) cannot be reached from the playable path`);
  }
  if (boss) {
    const ed = boss.entryDoor;
    if (ed && !reachBoxOpen({ x: ed.x - 28, y: ed.y + ed.h - 52, w: ed.w + 56, h: 76 })) fail('boss entry door cannot be reached');
  }

  // ---- room graph: main path, another path, secret room, dead ends ----
  const linksOf = (id) => SIDES.map((s) => byId.get(id).links[s]).filter(Boolean);
  // Two-way neighbours for the "another path" check: a one-way drop link
  // still joins its two rooms there.
  const neighbors = new Map(rooms.map((r) => [r.id, new Set()]));
  for (const r of rooms) {
    for (const t of linksOf(r.id)) {
      neighbors.get(r.id).add(t);
      neighbors.get(t).add(r.id);
    }
  }
  const linkCount = (r) => SIDES.filter((s) => r.links[s]).length;
  const startRoom = byId.get(lv.startRoom);
  const { roomAtPoint } = loaded;
  const exitRoom = lv.exit ? roomAtPoint(lv.exit.x + 4, lv.exit.y + lv.exit.h - 4) : null;
  const gemPickups = (lv.pickups ?? []).filter((p) => p.kind === 'gem');
  const gemRooms = gemPickups.map((p) => roomAtPoint(p.x + 4, p.feetY - 4)).filter(Boolean);
  const bossRoom = boss && boss.camera ? rooms.find((r) => r.x <= boss.camera.x && boss.camera.x < r.right && r.row === (boss.camera.row ?? 0)) : null;
  const hasPickup = (r) => (lv.pickups ?? []).some((p) => { const pr = roomAtPoint(p.x + 4, p.feetY - 4); return pr === r; });
  const hasEnemy = (r) => (lv.enemies ?? []).some((e) => {
    const y = e.feetY != null ? e.feetY - 8 : (e.y ?? 0) + 8;
    return roomAtPoint(e.x + 8, y) === r;
  });

  let mainPath = null;
  if (!startRoom) fail(`startRoom ${lv.startRoom} is not a room`);
  if (exitRoom) {
    const prev = new Map([[startRoom.id, null]]);
    const q = [startRoom.id];
    for (let i = 0; i < q.length && !prev.has(exitRoom.id); i++) {
      for (const n of linksOf(q[i])) if (!prev.has(n)) { prev.set(n, q[i]); q.push(n); }
    }
    if (prev.has(exitRoom.id)) {
      mainPath = [];
      for (let cur = exitRoom.id; cur; cur = prev.get(cur)) mainPath.unshift(cur);
    } else {
      fail(`exit room ${exitRoom.id} cannot be reached from start room ${startRoom.id} through room links`);
    }
  }
  if (mainPath) {
    // Another path: remove the main-path edges. If a connected group of the
    // rest still holds two main-path rooms, the level has a second route.
    const mainSet = new Set(mainPath);
    const mainEdges = new Set();
    for (let i = 0; i + 1 < mainPath.length; i++) {
      mainEdges.add(`${mainPath[i]}>${mainPath[i + 1]}`);
      mainEdges.add(`${mainPath[i + 1]}>${mainPath[i]}`);
    }
    const seen = new Set();
    let alt = false;
    for (const r of rooms) {
      if (seen.has(r.id)) continue;
      const comp = [];
      const stack = [r.id];
      seen.add(r.id);
      while (stack.length) {
        const cur = stack.pop();
        comp.push(cur);
        for (const n of neighbors.get(cur)) {
          if (seen.has(n) || mainEdges.has(`${cur}>${n}`)) continue;
          seen.add(n);
          stack.push(n);
        }
      }
      if (comp.filter((id) => mainSet.has(id)).length >= 2) alt = true;
    }
    if (!alt) fail('no other path: every route follows the main path only');
  }
  for (const r of rooms) {
    if (linkCount(r) === 1) {
      const exempt = r === exitRoom || r === bossRoom;
      if (!exempt && !hasPickup(r) && !hasEnemy(r)) fail(`dead-end room ${r.id} has no pickup or enemy`);
    }
  }
  for (const gr of gemRooms) {
    if (linkCount(gr) !== 1) fail(`gem room ${gr.id} is not a secret (dead-end) room`);
    if (gr === startRoom || gr === exitRoom) fail(`gem room ${gr.id} must not be the start or exit room`);
  }
  for (const p of gemPickups) {
    const box = { x: p.x, y: p.feetY - 22, w: 16, h: 22 };
    if (reachBoxBlocked(box)) fail(`gem pickup ${p.id} is reachable while the power barriers are closed`);
    if (!reachBoxOpen(box)) fail(`gem pickup ${p.id} is not reachable when the power barriers are open`);
  }
  for (const r of rooms) {
    if (r === bossRoom) continue; // the boss chamber is entered through the stone door, not on foot
    let used = false;
    for (const key of openReach) {
      const [c, rr] = key.split(',').map(Number);
      const topY = rr * TS;
      if (roomAtPoint(c * TS + 8, topY - 2) === r) { used = true; break; }
    }
    if (!used) fail(`room ${r.id} ("${r.name}") has no reachable spot`);
  }

  const stats = {
    rooms: rooms.length,
    columns: loaded.columns,
    screenRows: loaded.screenRows,
    width: loaded.pixelWidth,
    height: loaded.pixelHeight,
    reachable: openReach.size,
    enemies: (lv.enemies ?? []).length,
    hazards: (lv.hazards ?? []).length,
    gadgets: (lv.gadgets ?? []).length,
    pickups: (lv.pickups ?? []).length,
    barriers: (lv.barriers ?? []).length,
    checkpoints: (lv.checkpoints ?? []).length,
    mainPath: mainPath ? mainPath.join(' > ') : null
  };
  return { problems, loaded, stats, mainPath, exitRoom, startRoom, gemRooms, visited: openReach };
}

// Validate each level and write it to data/<world>/<file>.json. Stops the
// process when any level is invalid.
export function writeRoomLevels(levels, { dir, files = {}, groundTypes = [] }) {
  mkdirSync(dir, { recursive: true });
  let ok = true;
  for (const lv of levels) {
    const { problems, stats } = validateRoomLevel(lv, { groundTypes });
    if (problems.length) {
      ok = false;
      console.error(`INVALID ${lv.id} (${lv.name}):`);
      for (const p of problems) console.error(`  - ${p}`);
      continue;
    }
    const filename = files[lv.id] ?? `${lv.id}.json`;
    writeFileSync(new URL(filename, dir), JSON.stringify(lv, null, 2) + '\n');
    console.log(`${lv.id} ${lv.name}: ${stats.rooms} rooms (${stats.columns}x${stats.screenRows}), ${stats.width}x${stats.height}px, ${stats.reachable} reachable spots, ${stats.enemies} enemies, ${stats.hazards} hazards, ${stats.gadgets} gadgets, ${stats.pickups} pickups, ${stats.barriers} barriers, ${stats.checkpoints} checkpoints -> ${filename}`);
    console.log(`  main path: ${stats.mainPath}`);
  }
  if (!ok) process.exit(1);
}
