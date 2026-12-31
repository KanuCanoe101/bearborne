// Shared building blocks for the multi-screen level builders (vertical rework).
//
// A stage is a grid of 15 x 17 tile screens:
//   col 0 = left column of screens, growing to the right
//   row 0 = ground screen (world y 0..272, floor row 14 at y 224)
//   row 1 = the screen above it (world y -272..0), row 2 = two above, ...
// Screen-local tile rows are 0..16 from top to bottom. The world tile row for
// screen row R and local row L is L - 17 * R, and the world y is L * 16 - R * 272.
//
// Entities are authored in screen-local coordinates and converted with X()/Y().
import { loadSectionLevel } from '../src/world/level-loader.js';
import { tileAt } from '../src/core/collision.js';

export const SW = 15;            // tiles per screen column
export const SH = 17;            // tiles per screen row
export const T = 16;             // tile size in px
export const SCREEN_W = SW * T;  // 240 px
export const SCREEN_H = SH * T;  // 272 px
export const FLOOR = 14;         // local floor row of the ground screen (224 px)
export const FLOOR_Y = FLOOR * T;

// ---------- tile helpers ----------

export function blankScreen(row = 0) {
  const rows = [];
  for (let r = 0; r < SH; r++) rows.push(row === 0 && r >= FLOOR ? '#'.repeat(SW) : '.'.repeat(SW));
  return rows;
}

export function put(rows, r, c, str) {
  const s = String(str);
  if (!Number.isInteger(r) || r < 0 || r >= SH) throw new Error(`put row ${r} is outside the screen`);
  if (!Number.isInteger(c) || c < 0 || c + s.length > SW) throw new Error(`put cols ${c}..${c + s.length} are outside the screen (15 wide)`);
  rows[r] = rows[r].slice(0, c) + s + rows[r].slice(c + s.length);
  return rows;
}

export function box(rows, r1, c1, r2, c2, ch = '#') {
  for (let r = r1; r <= r2; r++) put(rows, r, c1, ch.repeat(c2 - c1 + 1));
  return rows;
}

function flatten(edits) {
  const out = [];
  for (const e of edits) {
    if (!e) continue;
    if (Array.isArray(e) && typeof e[0] === 'number') out.push(e);
    else if (Array.isArray(e)) out.push(...flatten(e));
  }
  return out;
}

export function screen(name, col, row, edits = []) {
  const rows = blankScreen(row);
  for (const e of flatten(edits)) put(rows, e[0], e[1], e[2]);
  return { name, col, row, tiles: rows };
}

// Ground screen (row 0): floor rows 14..16, optional gaps [col, width].
export function ground(name, col, edits = [], gaps = []) {
  const rows = blankScreen(0);
  for (const [c, w] of gaps) box(rows, FLOOR, c, SH - 1, c + w - 1, '.');
  for (const e of flatten(edits)) put(rows, e[0], e[1], e[2]);
  return { name, col, row: 0, tiles: rows };
}

// Upper screen (row defaults to 1). Empty air unless edited.
export function upper(name, col, row = 1, edits = []) {
  return screen(name, col, row, edits);
}

// ---------- edit-list modules (use inside screen()/ground()/upper()) ----------

// Solid block from row r1..r2, cols c1..c2.
export function rect(r1, c1, r2, c2, ch = '#') {
  const out = [];
  for (let r = r1; r <= r2; r++) out.push([r, c1, ch.repeat(c2 - c1 + 1)]);
  return out;
}

// Floor slab in an upper screen: rows top..16, cols c1..c2.
export const slab = (c1, c2, top = 14) => rect(top, c1, SH - 1, c2);

// One-way platform run at row r, cols c1..c2.
export const plat = (r, c1, c2) => [[r, c1, '='.repeat(c2 - c1 + 1)]];

// Spikes at row r, cols c1..c2.
export const spikes = (r, c1, c2) => [[r, c1, '^'.repeat(c2 - c1 + 1)]];

// Ladder column on a ground screen: local rows top..bottom. Default top is
// local row 0 (the top of the screen) so the ladder continues into the screen
// above; default bottom is the last row above the floor.
export function ladder(c, top = 0, bottom = FLOOR - 1) {
  const out = [];
  for (let r = top; r <= bottom; r++) out.push([r, c, 'L']);
  return out;
}

// Ladder top on an upper screen: the ladder comes up through the floor hole
// at col c (rows landing+1..16) and ends under a small one-way landing at row
// `landing` (cols c-half..c+half). Climb up -> step onto the landing.
export function ladderTop(c, landing = 10, half = 1) {
  const out = [];
  for (let r = landing + 1; r < SH; r++) out.push([r, c, 'L']);
  out.push([landing, c - half, '='.repeat(half * 2 + 1)]);
  return out;
}

// Full-height ladder well through the whole screen column (sky shafts).
export const ladderAll = (c, top = 0, bottom = SH - 1) => ladder(c, top, bottom);

// A sealed vault room (rainbow gem / secret room) for one screen, authored in
// screen-local tiles. Floor row 10 cols 0..5, roof row 6, back wall col 0,
// doorway col 5 rows 7..9 (the power barrier sits there), bridge row 10 cols
// 6..8 (one-way), step row 12 cols 6..7.
export function vaultEdits() {
  return [
    [6, 0, '######'],
    [7, 0, '#'],
    [8, 0, '#'],
    [9, 0, '#'],
    [10, 0, '######==='],
    [12, 6, '==']
  ];
}

// ---------- world coordinates ----------

export const X = (col, localCol = 0) => col * SCREEN_W + localCol * T;
export const Y = (row, localY) => localY - row * SCREEN_H;

// Convert a screen-local barrier placed at the vault doorway (col 5, local
// rows 7..9) into world data for a screen at (col, row).
export function vaultBarrier(id, type, col, row) {
  return { id, type, x: X(col, 5), y: Y(row, 7 * T), w: 16, h: 3 * T };
}

// ---------- validation + reachability ----------

function overlapRect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Validate level structure, entity placement, and that every important spot
// can be reached on foot with the real movement limits:
//   - jump up to 3 tiles high (2 tiles across at 3 high, 3 at 2 high, 4 at 1)
//   - same-level jumps up to 4 tiles across, drops up to 4 tiles across
//   - drop through a one-way platform (S + Space)
//   - ladders (climb up/down; top exit needs '=' or '#' right above the top)
// Kanu gadget objects are optional (never needed for the main path): their
// cells are treated as open for the walk, and the powered/charged spots are
// checked separately. Power barriers are treated as open too (geometry must
// lead to the doorway).
export function validateLevel(lv, { groundTypes = [], quiet = false } = {}) {
  const problems = [];
  const warn = [];
  const fail = (m) => problems.push(m);
  let loaded;
  try {
    loaded = loadSectionLevel(lv, {});
  } catch (err) {
    return { problems: [`load failed: ${err.message}`], warnings: [], loaded: null, stats: null };
  }
  const { cols, rows, tileSize: TS, topRow, bottomRow, rowOffset, screenRows, columns, pixelWidth } = loaded;
  const CHARS = new Set(['#', '=', 'L', '^', '.']);

  // ---- structure ----
  for (let r = 0; r < screenRows; r++) {
    for (let c = 0; c < columns; c++) {
      if (!loaded.screenAt(c, r)) fail(`missing screen at col ${c}, row ${r}`);
    }
  }
  for (const s of loaded.sections) {
    for (let r = 0; r < SH; r++) {
      for (let c = 0; c < SW; c++) {
        if (!CHARS.has(s.tiles[r][c])) { fail(`screen "${s.name}" (col ${s.col} row ${s.row}) has unknown tile "${s.tiles[r][c]}" at row ${r} col ${c}`); break; }
      }
    }
  }
  if (lv.cameraMaxX !== columns * SCREEN_W - 480) fail(`cameraMaxX ${lv.cameraMaxX} != ${columns * SCREEN_W - 480}`);

  // ---- charged metal platforms count as standable (when active) ----
  const chargedCells = new Set();
  for (const g of lv.gadgets ?? []) {
    if (g.type !== 'charged-metal-platform') continue;
    const gw = g.w ?? 48, gh = g.h ?? 8;
    for (let r = Math.floor(g.y / TS); r <= Math.floor((g.y + gh - 0.01) / TS); r++) {
      for (let c = Math.floor(g.x / TS); c <= Math.floor((g.x + gw - 0.01) / TS); c++) chargedCells.add(`${c},${r}`);
    }
  }
  const tile = (c, r) => {
    if (c < 0 || c >= cols) return '#';
    if (r < topRow || r > bottomRow) return '.';
    if (chargedCells.has(`${c},${r}`)) return '=';
    return loaded.tiles[r + rowOffset][c];
  };
  const solidAt = (x, y) => {
    const t = tile(Math.floor(x / TS), Math.floor(y / TS));
    return t === '#' || t === '=';
  };
  const inBoundsX = (x) => x >= 0 && x <= pixelWidth - 8;

  // ---- entities ----
  for (const e of lv.enemies ?? []) {
    if (!inBoundsX(e.x)) fail(`enemy ${e.id} out of x bounds (${e.x})`);
    if (e.feetY < topRow * TS || e.feetY > loaded.bottomY + 8) fail(`enemy ${e.id} feetY out of map (${e.feetY})`);
    if (groundTypes.includes(e.type) && !solidAt(e.x + 8, e.feetY)) fail(`ground enemy ${e.id} (${e.type}) is not on ground at ${e.x},${e.feetY}`);
  }
  for (const p of lv.pickups ?? []) {
    if (!inBoundsX(p.x)) fail(`pickup ${p.id} out of x bounds (${p.x})`);
    if (!solidAt(p.x + 5, p.feetY)) fail(`pickup ${p.id} not on ground at ${p.x},${p.feetY}`);
  }
  for (const c of lv.checkpoints ?? []) {
    if (!inBoundsX(c.x)) fail(`checkpoint ${c.id} out of x bounds`);
    if (!solidAt(c.x + 6, c.feetY)) fail(`checkpoint ${c.id} not on ground at ${c.x},${c.feetY}`);
  }
  for (const b of lv.barriers ?? []) {
    let open = true;
    for (let r = Math.floor(b.y / TS); r <= Math.floor((b.y + b.h - 0.01) / TS); r++) {
      for (let c = Math.floor(b.x / TS); c <= Math.floor((b.x + b.w - 0.01) / TS); c++) {
        if (tile(c, r) === '#') open = false;
      }
    }
    if (!open) fail(`barrier ${b.id} doorway is not open (solid tiles inside its box)`);
  }
  if (lv.exit && lv.exit.x > pixelWidth - 24) fail('exit out of bounds');
  if (lv.bossRoom) {
    const room = lv.bossRoom;
    if (room.door.x !== room.camera.x) fail('boss door must be at the chamber camera x');
    if (room.camera.x !== pixelWidth - 480) fail('boss camera x must be at the end of the map');
    if (room.camera.section !== columns - 1) fail(`boss camera section ${room.camera.section} != last column ${columns - 1}`);
    if (!solidAt(room.entryDoor.x + room.entryDoor.w / 2, room.entryDoor.y + room.entryDoor.h)) fail('boss entry door is not on ground');
    if (!solidAt(room.arena.entryX + 8, room.arena.floorY)) fail('boss arena entry is not on ground');
  }

  // ---- reachability ----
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
      for (let k = 1; k <= 3; k++) {
        if (tile(c, r - k) === '#') { ok = false; break; }
      }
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
    // intermediate columns: the body corridor between the two heights
    const lo = Math.min(r - 3, r2 - 3);
    const hi = Math.max(r - 1, r2 - 1);
    for (let cc = c + sign; cc !== c2; cc += sign) {
      for (let rr = lo; rr <= hi; rr++) {
        if (tile(cc, rr) === '#') return false;
      }
    }
    // falling: nothing to land on or bump into between the two heights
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
  if (!node(spawnCol, spawnRow)) fail(`spawn is not on a standable tile (col ${spawnCol}, row ${spawnRow})`);
  push(spawnCol, spawnRow);
  for (let qi = 0; qi < queue.length; qi++) {
    const [c, r] = queue[qi];
    // walking
    push(c - 1, r);
    push(c + 1, r);
    // jumps and falls
    for (let dc = -6; dc <= 6; dc++) {
      if (dc === 0) continue;
      // dr up to 30 tiles covers a full drop from an upper screen to the ground
      for (let dr = -3; dr <= 30; dr++) {
        const c2 = c + dc, r2 = r + dr;
        if (!node(c2, r2)) continue;
        if (jumpOk(c, r, c2, r2)) push(c2, r2);
      }
    }
    if (tile(c, r) === '=') {
      for (let dr = 4; dr <= 30; dr++) {
        const r2 = r + dr;
        if (node(c, r2) && jumpOk(c, r, c, r2)) push(c, r2);
      }
    }
    // ladders in this column
    for (const run of runsByCol.get(c) ?? []) {
      const topNode = run.top - 1;
      if (node(c, topNode)) {
        // standing at the top landing <-> ladder <-> any standable spot in the run
        if (r === topNode) {
          for (let rr = run.top + 1; rr <= run.bottom + 1; rr++) push(c, rr);
        } else if (r >= run.top + 1 && r <= run.bottom + 1) {
          push(c, topNode);
        }
      }
    }
  }

  const reachBox = (box, pad = 2) => {
    const probe = { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 };
    for (const key of visited) {
      const [c, r] = key.split(',').map(Number);
      if (overlapRect({ x: c * TS, y: r * TS - 36, w: TS, h: 36 }, probe)) return true;
    }
    return false;
  };
  const reachAt = (x, y, w, h) => reachBox({ x, y, w, h }, 0);

  const inBossArena = (x) => {
    if (!lv.bossRoom) return false;
    const arena = lv.bossRoom.arena;
    return arena && x >= arena.left && x <= arena.right;
  };
  for (const p of lv.pickups ?? []) {
    if (inBossArena(p.x)) continue; // boss arena pickups open up with the boss door
    const w = p.kind === 'gem' ? 16 : 10;
    const h = p.kind === 'gem' ? 22 : 14;
    if (!reachAt(p.x, p.feetY - h, w, h)) fail(`pickup ${p.id} (${p.kind}) is not reachable at ${p.x},${p.feetY}`);
  }
  for (const cp of lv.checkpoints ?? []) {
    if (!reachAt(cp.x, cp.feetY - 28, 12, 28)) fail(`checkpoint ${cp.id} is not reachable at ${cp.x},${cp.feetY}`);
  }
  if (lv.exit && !reachBox(lv.exit, 4)) fail('exit is not reachable');
  for (const b of lv.barriers ?? []) {
    if (!reachBox(b, 28)) fail(`barrier ${b.id} cannot be reached from the playable path`);
  }
  for (const g of lv.gadgets ?? []) {
    if (g.type === 'metal-gate' || g.type === 'dark-area') continue;
    if (g.type === 'charged-metal-platform') {
      if (!reachBox({ x: g.x, y: g.y - 36, w: g.w ?? 48, h: (g.h ?? 8) + 36 }, 4)) fail(`charged platform ${g.id} is not reachable`);
      continue;
    }
    const gy = g.y ?? (g.feetY - 20);
    const box = g.type === 'generator' || g.type === 'spark-terminal'
      ? { x: g.x - 150, y: gy - 24, w: 316, h: 72 }
      : { x: g.x - 12, y: g.y - 12, w: 40, h: 40 };
    if (!reachBox(box, 0)) fail(`gadget ${g.id} (${g.type}) cannot be reached from the playable path`);
  }
  if (lv.bossRoom) {
    const ed = lv.bossRoom.entryDoor;
    if (!reachBox({ x: ed.x - 28, y: ed.y + ed.h - 52, w: ed.w + 56, h: 76 }, 0)) fail('boss entry door cannot be reached');
  }
  // Screens with no reachable standing spot at all are only a warning.
  const usedCols = new Set();
  for (const key of visited) {
    const [c, r] = key.split(',').map(Number);
    const sc = Math.floor(c / SW);
    const sr = Math.max(0, Math.min(screenRows - 1, Math.ceil(-r / SH)));
    usedCols.add(`${sc},${sr}`);
  }
  for (const s of loaded.sections) {
    if (!usedCols.has(`${s.col},${s.row}`)) warn.push(`screen "${s.name}" (col ${s.col}, row ${s.row}) has no reachable spot`);
  }

  const stats = {
    columns,
    screenRows,
    screens: loaded.sections.length,
    width: pixelWidth,
    height: loaded.pixelHeight,
    reachableNodes: visited.size,
    enemies: (lv.enemies ?? []).length,
    hazards: (lv.hazards ?? []).length,
    gadgets: (lv.gadgets ?? []).length,
    pickups: (lv.pickups ?? []).length,
    barriers: (lv.barriers ?? []).length,
    checkpoints: (lv.checkpoints ?? []).length
  };
  if (!quiet) {
    for (const w of warn) console.warn(`  warn: ${w}`);
  }
  return { problems, warnings: warn, loaded, stats, visited };
}
