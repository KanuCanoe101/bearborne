// Turns level data into one continuous tile grid.
//
// Two layouts are supported:
//
// Rooms (maze levels, `rooms` array): one room is exactly one screen
// (480 x 272 px = 30 x 17 tiles of 16 px, written in data/settings.json under
// `room`). Each room stores its own tile grid, its cell on the room grid
// (`col`, 0 = left; `row`, 0 = ground row, 1 = the room above it, ...) and
// `links` to the rooms on each side: { left, right, up, down } (room id or
// null). Room col c, row r covers world x c*480 .. c*480+480 and world y
// -r*272 .. -r*272+272, so the ground row stays where it always was (world
// y 0..272, floor row 14 at y 224) and upper rooms sit at negative world y.
// Rooms only touch the rooms on the grid cells beside them, so a link that
// points to a neighbouring cell keeps the player's world position.
//
// Sections (older levels, `sections` array): a stage is a grid of screens,
// each 15 tiles wide and 17 tiles tall (240 x 272 px, half of the 480 px view
// wide). Sections without col/row keep the flat layout.
//
// `rowOffset` is the grid row index of world row 0, so gridRow = worldRow +
// rowOffset and worldRow = gridRow - rowOffset.
const ROOM_SIDES = ['left', 'right', 'up', 'down'];

export function loadSectionLevel(raw, sectionCfg = {}, roomCfg = {}) {
  if (Array.isArray(raw.rooms) && raw.rooms.length > 0) {
    return loadRoomLevel(raw, sectionCfg, roomCfg);
  }
  if (!Array.isArray(raw.sections) || raw.sections.length === 0) {
    throw new Error('Level data needs at least one section or room.');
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

function loadRoomLevel(raw, sectionCfg = {}, roomCfg = {}) {
  const tileSize = raw.tileSize ?? 16;
  const roomTilesH = raw.rooms[0].tiles?.length ?? 0;
  const roomTilesW = raw.rooms[0].tiles?.[0]?.length ?? 0;
  if (!roomTilesH || !roomTilesW) throw new Error('Room 1 needs a tile grid.');
  if (raw.roomSize && (raw.roomSize.cols !== roomTilesW || raw.roomSize.rows !== roomTilesH)) {
    throw new Error(`Room size ${raw.roomSize.cols}x${raw.roomSize.rows} does not match the ${roomTilesW}x${roomTilesH} tile grid.`);
  }
  if (roomCfg.width && roomCfg.width !== roomTilesW * tileSize) {
    throw new Error(`Room width ${roomTilesW * tileSize} px does not match the screen width ${roomCfg.width} px.`);
  }
  if (roomCfg.height && roomCfg.height !== roomTilesH * tileSize) {
    throw new Error(`Room height ${roomTilesH * tileSize} px does not match the screen height ${roomCfg.height} px.`);
  }

  const placed = raw.rooms.map((room, index) => {
    if (!room.id) throw new Error(`Room ${index + 1} needs an id.`);
    if (!Array.isArray(room.tiles) || room.tiles.length !== roomTilesH) {
      throw new Error(`Room ${room.id} must have ${roomTilesH} tile rows.`);
    }
    for (let r = 0; r < roomTilesH; r++) {
      if (typeof room.tiles[r] !== 'string' || room.tiles[r].length !== roomTilesW) {
        throw new Error(`Room ${room.id}, row ${r + 1}: expected ${roomTilesW} tiles, got ${room.tiles[r].length}.`);
      }
    }
    const col = room.col ?? index;
    const row = room.row ?? 0;
    if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0) {
      throw new Error(`Room ${room.id} needs a col and row of 0 or more.`);
    }
    return { ...room, name: room.name ?? `Room ${index + 1}`, col, row };
  });

  const roomWidth = roomTilesW * tileSize;
  const roomHeight = roomTilesH * tileSize;
  const rooms = placed.map((room, index) => ({
    ...room,
    index,
    x: room.col * roomWidth,
    y: -room.row * roomHeight,
    width: roomWidth,
    height: roomHeight,
    left: room.col * roomWidth,
    right: (room.col + 1) * roomWidth,
    top: -room.row * roomHeight,
    bottom: -room.row * roomHeight + roomHeight
  }));

  const byId = new Map();
  for (const room of rooms) {
    if (byId.has(room.id)) throw new Error(`Two rooms share the id "${room.id}".`);
    byId.set(room.id, room);
  }
  for (const room of rooms) {
    const links = { left: null, right: null, up: null, down: null, ...(room.links ?? {}) };
    for (const side of ROOM_SIDES) {
      const target = links[side] ?? null;
      if (target !== null && !byId.has(target)) {
        throw new Error(`Room ${room.id} links ${side} to unknown room "${target}".`);
      }
      if (target === room.id) throw new Error(`Room ${room.id} links ${side} to itself.`);
    }
    room.links = links;
  }

  const columns = Math.max(...rooms.map((r) => r.col)) + 1;
  const screenRows = Math.max(1, ...rooms.map((r) => r.row + 1));
  const cols = roomTilesW * columns;
  const rows = roomTilesH * screenRows;
  const rowOffset = roomTilesH * (screenRows - 1);

  // Empty cells stay open air. Each room overwrites its own tile grid cell.
  const grid = Array.from({ length: rows }, () => Array(cols).fill('.'));
  const taken = new Set();
  for (const room of rooms) {
    const key = `${room.col},${room.row}`;
    if (taken.has(key)) throw new Error(`Two rooms share grid cell ${room.col}, ${room.row}.`);
    taken.add(key);
    const topGridRow = (screenRows - 1 - room.row) * roomTilesH;
    const leftGridCol = room.col * roomTilesW;
    for (let r = 0; r < roomTilesH; r++) {
      for (let c = 0; c < roomTilesW; c++) {
        grid[topGridRow + r][leftGridCol + c] = room.tiles[r][c];
      }
    }
  }
  const tiles = grid.map((row) => row.join(''));

  const byCell = new Map(rooms.map((r) => [`${r.col},${r.row}`, r]));
  const roomAtPoint = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const col = Math.floor(x / roomWidth);
    const row = Math.floor((roomHeight - y - 0.0001) / roomHeight);
    return byCell.get(`${col},${row}`) ?? null;
  };
  let startRoom = rooms[0];
  if (raw.startRoom) {
    startRoom = byId.get(raw.startRoom);
    if (!startRoom) throw new Error(`startRoom "${raw.startRoom}" is not a room.`);
  }

  return {
    ...raw,
    tileSize,
    roomMode: true,
    cols,
    rows,
    tiles,
    columns,
    screenRows,
    rowOffset,
    topRow: -rowOffset,
    bottomRow: roomTilesH - 1,
    bottomY: roomHeight,
    screenWidth: roomWidth,
    screenHeight: roomHeight,
    sectionWidth: roomWidth,
    pixelWidth: cols * tileSize,
    pixelHeight: rows * tileSize,
    roomCols: roomTilesW,
    roomRows: roomTilesH,
    roomWidth,
    roomHeight,
    rooms,
    roomById: byId,
    startRoomId: startRoom.id,
    roomAt: (col, row) => byCell.get(`${col},${row}`) ?? null,
    roomAtPoint,
    sections: [],
    screenAt: null,
    movingPlatforms: raw.movingPlatforms ?? [],
    camera: {
      trigger: 0,
      transitionSeconds: 0,
      roomSlideSeconds: raw.roomSlideSeconds ?? roomCfg.slideSeconds ?? 0.12,
      roomVerticalSlideSeconds: raw.roomVerticalSlideSeconds ?? roomCfg.verticalSlideSeconds ?? 0.2,
      maxX: null
    }
  };
}
