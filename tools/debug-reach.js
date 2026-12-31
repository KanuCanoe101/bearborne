// Debug helper: reachability report for one in-memory W1 level.
//   bun tools/debug-reach.js w1-2 [fromCol] [toCol]
import { validateLevel } from './level-kit.js';
import { L1, L2, L3, L4, LEGEND, GROUND_TYPES } from './build-world1-levels.js';

const id = process.argv[2] ?? 'w1-2';
const lv = [L1, L2, L3, L4].find((l) => l.id === id);
const full = { ...lv, legend: LEGEND };
const res = validateLevel(full, { groundTypes: GROUND_TYPES, quiet: true });
console.log('stats', res.stats);
console.log('problems', res.problems);

const loaded = res.loaded;
const visited = res.visited;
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
  console.log(String(c).padStart(3), `g${Math.floor(c / 15)}l${c % 15}`, s);
}
