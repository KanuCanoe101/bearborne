// Debug helper: reachability report for one room level, read from data/.
//   bun tools/debug-reach.js w1-2 [fromCol] [toCol]
// Any level id from data/worlds.json works (w1-1..w1-4, w1-test, w2-1..w2-4,
// w3-1..w3-4, w4-final). Prints the stats, the problems, then one line per
// world tile column: X marks a reachable standing spot.
import { readFileSync } from 'node:fs';
import { validateRoomLevel } from './room-kit.js';
import { GROUND_TYPES as W1_GROUND_TYPES } from './build-world1-rooms.js';
import { GROUND_TYPES as W2_GROUND_TYPES } from './build-world2-rooms.js';
import { GROUND_TYPES as W3_GROUND_TYPES } from './build-world3-rooms.js';

const GROUND_TYPES = [...W1_GROUND_TYPES, ...W2_GROUND_TYPES, ...W3_GROUND_TYPES];

const id = process.argv[2] ?? 'w1-2';
const worlds = JSON.parse(readFileSync(new URL('../data/worlds.json', import.meta.url), 'utf8'));
const entries = [...worlds.worlds.flatMap((w) => w.levels ?? []), worlds.finalBoss?.level].filter(Boolean);
const entry = entries.find((l) => l.id === id);
if (!entry) {
  console.error(`unknown level id "${id}". Known ids: ${entries.map((l) => l.id).join(', ')}`);
  process.exit(1);
}
const lv = JSON.parse(readFileSync(new URL(`../${entry.levelData}`, import.meta.url), 'utf8'));

const res = validateRoomLevel(lv, { groundTypes: GROUND_TYPES });
console.log('stats', res.stats);
console.log('problems', res.problems);
if (!res.loaded) process.exit(1);

const { loaded, visited } = res;
const tile = (c, r) => {
  if (c < 0 || c >= loaded.cols) return '#';
  if (r < loaded.topRow || r > loaded.bottomRow) return '.';
  return loaded.tiles[r + loaded.rowOffset][c];
};
const from = Number(process.argv[3] ?? 0);
const to = Number(process.argv[4] ?? loaded.cols - 1);
for (let c = from; c <= to; c++) {
  let s = '';
  for (let r = loaded.topRow; r <= loaded.bottomRow; r++) s += visited.has(`${c},${r}`) ? 'X' : tile(c, r);
  console.log(String(c).padStart(3), `room${Math.floor(c / 30)} c${String(c % 30).padStart(2, '0')}`, s);
}
