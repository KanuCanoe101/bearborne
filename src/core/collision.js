// Tile queries and simple AABB helpers shared by all gameplay systems.
export const TILE = Object.freeze({
  EMPTY: '.',
  SOLID: '#',
  ONEWAY: '=',
  LADDER: 'L'
});

// `row` is a world tile row: 0..16 is the ground screen, negative rows are
// the screens above it. level.rowOffset converts it to the grid row index.
export function tileAt(level, col, row) {
  // Side walls are solid so the player stays inside the map.
  if (col < 0 || col >= level.cols) return TILE.SOLID;
  // Above and below the map is open. Falling below the map resets the player.
  const gridRow = row + (level.rowOffset ?? 0);
  if (gridRow < 0 || gridRow >= level.rows) return TILE.EMPTY;
  return level.tiles[gridRow][col];
}

export function isSolid(level, col, row) {
  return tileAt(level, col, row) === TILE.SOLID;
}

export function isLadder(level, col, row) {
  return tileAt(level, col, row) === TILE.LADDER;
}

export function moveToward(value, target, maxDelta) {
  if (Math.abs(target - value) <= maxDelta) return target;
  return value + Math.sign(target - value) * maxDelta;
}

export function overlapX(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x;
}

export function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
