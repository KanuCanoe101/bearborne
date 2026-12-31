// Turns section-based stage data into one continuous tile grid.
//
// A stage is a grid of screens. Each screen is 15 tiles wide and 17 tiles tall
// (240 x 272 px: half of the 480 px view wide, one view tall). Screens are
// listed in `sections` with `col` (0 = left) and `row` (0 = ground row, 1 =
// the screen above it, ...). Sections without col/row keep the flat layout:
// section index = col, row = 0, one screen row tall.
//
// World coordinates keep the ground row where it always was: world y 0..272,
// floor row 14 at y 224. Upper screens sit at negative world y: screen row r
// covers world y -r*272 .. -r*272 + 272. `rowOffset` is the grid row index of
// world row 0, so gridRow = worldRow + rowOffset and worldRow = gridRow -
// rowOffset.
export function loadSectionLevel(raw, sectionCfg = {}) {
  if (!Array.isArray(raw.sections) || raw.sections.length === 0) {
    throw new Error('Level data needs at least one section.');
  }
  const tileSize = raw.tileSize ?? 16;
  const screenTilesH = raw.sections[0].tiles.length;
  const screenTilesW = raw.sections[0].tiles[0].length;

  const placed = raw.sections.map((section, index) => {
    if (!Array.isArray(section.tiles) || section.tiles.length !== screenTilesH) {
      throw new Error(`Section ${index + 1} must have ${screenTilesH} tile rows.`);
    }
    for (let r = 0; r < screenTilesH; r++) {
      if (section.tiles[r].length !== screenTilesW) {
        throw new Error(`Section ${index + 1}, row ${r + 1}: expected ${screenTilesW} tiles, got ${section.tiles[r].length}.`);
      }
    }
    return {
      ...section,
      name: section.name ?? `Section ${index + 1}`,
      col: section.col ?? index,
      row: section.row ?? 0
    };
  });

  const columns = Math.max(...placed.map((s) => s.col)) + 1;
  const screenRows = Math.max(raw.screenRows ?? 1, ...placed.map((s) => s.row + 1));
  const cols = screenTilesW * columns;
  const rows = screenTilesH * screenRows;
  const rowOffset = screenTilesH * (screenRows - 1);

  // Empty cells stay open air. Authored screens overwrite their 15 x 17 cell.
  const grid = Array.from({ length: rows }, () => Array(cols).fill('.'));
  const taken = new Set();
  const sections = [];
  for (const s of placed) {
    const key = `${s.col},${s.row}`;
    if (taken.has(key)) throw new Error(`Two sections share column ${s.col}, row ${s.row}.`);
    taken.add(key);
    if (s.col < 0 || s.row < 0) throw new Error(`Section ${s.name} has a negative column or row.`);
    const topGridRow = (screenRows - 1 - s.row) * screenTilesH;
    const leftGridCol = s.col * screenTilesW;
    for (let r = 0; r < screenTilesH; r++) {
      for (let c = 0; c < screenTilesW; c++) {
        grid[topGridRow + r][leftGridCol + c] = s.tiles[r][c];
      }
    }
    sections.push({ ...s, index: sections.length });
  }
  const tiles = grid.map((row) => row.join(''));

  const byCell = new Map(sections.map((s) => [`${s.col},${s.row}`, s]));
  const level = {
    ...raw,
    tileSize,
    cols,
    rows,
    tiles,
    columns,
    screenRows,
    rowOffset,
    topRow: -rowOffset,
    bottomRow: screenTilesH - 1,
    bottomY: screenTilesH * tileSize,
    screenWidth: screenTilesW * tileSize,
    screenHeight: screenTilesH * tileSize,
    sectionWidth: screenTilesW * tileSize,
    pixelWidth: cols * tileSize,
    pixelHeight: rows * tileSize,
    sections,
    screenAt: (col, row) => byCell.get(`${col},${row}`) ?? null,
    movingPlatforms: raw.movingPlatforms ?? [],
    camera: {
      trigger: sectionCfg.trigger ?? 0.5,
      transitionSeconds: sectionCfg.transitionSeconds ?? 0.2,
      maxX: raw.cameraMaxX ?? null
    }
  };
  return level;
}
