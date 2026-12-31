// Builds the four World 3 (Posey's world) level files as room mazes. One room
// is exactly one screen (480 x 272 px = 30 x 17 tiles of 16 px, see
// tools/room-kit.js). Each room stores its own tile grid and links to the rooms
// on each side, so the camera snaps room by room and checkpoints remember the
// room they sit in.
//
// The four themes, enemies (normal and hard rosters), hazards, gadgets, secrets
// (Posey's sludge nooks and the rainbow gem vaults), barriers and the Miasma
// Mecha boss room of the old World 3 are kept. Every level has a main route to
// its exit room, another route that skips part of the main path, dead-end rooms
// with pickups or enemies, and one secret room with the world's rainbow gem
// behind a power barrier.
//
// Run: bun tools/build-world3-rooms.js
// (Do not run tools/build-world3-levels.js afterwards: that is the old flat
// World 3 builder and overwrites these files.)
import { writeFileSync, mkdirSync } from 'node:fs';
import {
  room, rect, plat, ladderUp, ladderTop, hole, RX, RY, RF, LEGEND, validateRoomLevel
} from './room-kit.js';

const G = 224; // ground floor feet y (world)

// ---------- enemy / hazard / pickup / gadget helpers ----------

function foe(id, type, variant, x, feetY, extra = {}) {
  const def = { id, type, x, feetY, ...extra };
  if (variant === 'hard') def.variant = 'hard';
  return def;
}
const belt = (r, c, w, dir = 1, extra = {}) => ({ type: 'conveyor-belt', x: RX(r, c), y: RY(r, 216), w, h: 8, dir, ...extra });
const steamBurst = (r, c) => ({ type: 'steam-burst', x: RX(r, c), w: 16, feetY: RF(r) });
const pipeLeak = (r, c, dir = 1, localY = 196) => ({ type: 'pipe-leak', x: RX(r, c), y: RY(r, localY), dir });
const sludgePool = (r, c, w = 48) => ({ type: 'sludge-pool', x: RX(r, c), y: RY(r, 216), w, h: 8 });
const pickup = (id, kind, x, feetY, extra = {}) => ({ id, kind, x, feetY, respawnSeconds: 5, ...extra });
const gemPickup = (id, gemId, x, feetY) => ({ id, kind: 'gem', gemId, x, feetY, respawnSeconds: 0 });
const checkpoint = (id, x, feetY) => ({ id, x, feetY, respawnX: x });

// Power barrier in the doorway edge of the room that leads to the secret
// room: side is the edge of the entrance room (where the barrier stands).
function doorBarrier(id, type, entrance, side) {
  if (side === 'left') return { id, type, x: RX(entrance, 0), y: RY(entrance, 160), w: 16, h: 64 };
  return { id, type, x: RX(entrance, 29), y: RY(entrance, 160), w: 16, h: 64 };
}

// Secret vault / nook room: one-tile dais between two short pillars.
const vaultEdits = () => [rect(13, 12, 13, 17), rect(12, 10, 13, 10), rect(12, 18, 13, 18)];

function makeLevel(def) {
  const lv = {
    id: def.id,
    name: def.name,
    backdrop: def.backdrop,
    tileSize: 16,
    roomSize: { cols: 30, rows: 17 },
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
  lv.legend = LEGEND;
  lv.rooms = def.rooms;
  return lv;
}
const byId = (rooms) => Object.fromEntries(rooms.map((r) => [r.id, r]));

// ---------- palettes (only theme keys; merged over the default palette) ----------

const CITY_PALETTE = {
  skyTop: '#231b47', skyMid: '#4a2a66', skyLow: '#a04a6a', skyGlow: '#f2a45c',
  sun: '#ffd08a', sunRing: '#ffb46a',
  buildingFar: '#2c2548', buildingFarDark: '#1e1936',
  buildingMid: '#5c3040', buildingMidDark: '#3e2030', buildingMidLight: '#7c4558',
  windowA: '#ffe28a', windowB: '#ffb86a', windowC: '#7fe8ff', glassDark: '#2a2f4c',
  neonA: '#ff5bd1', neonB: '#39e8ff', neonC: '#ffe66b',
  rooftopNear: '#191524', rooftopEdge: '#2c2740',
  tile: '#5a3a52', tileTop: '#d8c8d0', tileLight: '#7a546e', tileDark: '#38243a', tileDeep: '#241628',
  chasm: '#140f22', chasmLight: '#201a32', chasmDark: '#0a0712', speck: '#8a6a86',
  platformTop: '#ffe2c4', platformBody: '#8c5a6a', platformDark: '#4c2c40',
  ladderRail: '#7a546e', ladderLight: '#ffe2c4',
  chasmTint: 'rgba(60, 40, 80, 0.16)'
};

const FACTORY_PALETTE = {
  steelTop: '#1c2028', steelFar: '#343a46', steelLow: '#444c5a', steelGlow: '#5a6272',
  steelPanel: '#3c4452', steelPanelDark: '#2b313c', steelRivet: '#7f8a9c',
  steelBeam: '#566070', steelBeamDark: '#262c36', steelBeamLight: '#7f8a9c',
  warnYellow: '#ffb347', warnDark: '#1c1e26', lampOrange: '#ff9a3c', steam: '#dfe8ee',
  pipeA: '#8a6a4a', pipeADark: '#4f3a28', pipeB: '#6a7a8c', pipeBDark: '#3a4654',
  belt: '#3a4250', beltDark: '#181c24', beltRoller: '#8a96a6',
  boxBody: '#b08048', boxLight: '#e0b070', boxTape: '#f2d9a0',
  machineDark: '#1e232c', machineLight: '#3c4656',
  tile: '#4a5262', tileTop: '#c6d0dc', tileLight: '#687488', tileDark: '#2a303c', tileDeep: '#1a1f28',
  chasm: '#10131a', chasmLight: '#1c212c', chasmDark: '#080a0e', speck: '#7f8a9c',
  platformTop: '#ffe2a8', platformBody: '#6a7688', platformDark: '#3a4352',
  ladderRail: '#687488', ladderLight: '#c6d0dc'
};

const CHEMPLANT_PALETTE = {
  chemTop: '#132018', chemFar: '#22362a', chemLow: '#314830', chemGlow: '#445c38',
  chemPanelDark: '#1a2a1e', glow: '#b6ff5a',
  warnSign: '#ffd23d',
  tankBody: '#7a8f62', tankLight: '#b6c98a', tankDark: '#2a3a30', tankRib: '#4a5c40',
  pipeBody: '#5c7a5a', pipeDark: '#2c3a30', pipeLight: '#9fc48a',
  sludge: '#6fd83a', sludgeLight: '#c8ff8a', sludgeDark: '#2c5a24',
  tile: '#3e5238', tileTop: '#d2e0b0', tileLight: '#5c7450', tileDark: '#243220', tileDeep: '#141e12',
  chasm: '#0c140c', chasmLight: '#172216', chasmDark: '#050a05', speck: '#7a9068',
  platformTop: '#e8f2c0', platformBody: '#5a7050', platformDark: '#31422c',
  ladderRail: '#5c7450', ladderLight: '#d2e0b0'
};

const TOXIC_PALETTE = {
  smogTop: '#2a2814', smogMid: '#494420', smogLow: '#6a6428', smogGlow: '#8c8a36', smogSun: '#e8e06a',
  smogBankA: '#5a5626', smogBankB: '#3c3a1c', smogBankC: '#767030',
  ruinFar: '#46421e', ruinFarDark: '#2e2c14', ruinWindow: '#1c1a0e',
  riverDark: '#2a5a1e', sludge: '#6fd83a', sludgeLight: '#c8ff8a',
  machineDark: '#262414', machineBody: '#4a4830',
  tankBroken: '#5c6a3a', tankBrokenLight: '#8a9a5a',
  warnYellow: '#ffb347',
  tile: '#524a2c', tileTop: '#d0cc8e', tileLight: '#746a40', tileDark: '#2e2a16', tileDeep: '#1a180c',
  chasm: '#12100a', chasmLight: '#201c12', chasmDark: '#080604', speck: '#8a8250',
  platformTop: '#eae2a8', platformBody: '#6e6538', platformDark: '#3c361c',
  ladderRail: '#746a40', ladderLight: '#d0cc8e',
  // Boss chamber palette (Miasma Mecha reactor room matches the dump look).
  bossOutline: '#10140e', bossStone: '#7c8a78', bossStoneLight: '#c8d4c0', bossStoneDark: '#3a463a',
  bossGold: '#ffcf4a', bossGoldLight: '#fff2b5',
  bossCore: '#7fd83a', bossCoreLight: '#d8ff9a', bossCoreDark: '#2a5a1c', bossEye: '#ff5b4a',
  bossDoor: '#5c6a58', bossDoorLight: '#a8b6a0', bossDoorDark: '#26302a',
  bossShot: '#9be05a', bossShotDark: '#3a6a24', bossShotCore: '#e8ffb0',
  bossHazard: '#7fd83a', bossHazardCore: '#d8ff9a', bossHazardWarn: '#ffd45e',
  bossTorch: '#ff9a3c', bossTorchCore: '#fff0a8',
  bossBanner: '#4a6a3a', bossBannerDark: '#2a4022',
  bossWall: '#33402f', bossWallDark: '#1a241a', bossWallLight: '#54684e'
};

// ============================================================================
// Level 1: City Streets  (8 columns x 2 rows, 14 rooms, 5 normal enemies)
// Ground route: City Gate > Trash Alley > Rat Run > Neon Corner > Street Pit >
// Pigeon Gap > Drum Street (ladder up to Second Climb) > Second Climb > City
// Exit. Rooftop route: from Rat Run the ladder climbs to Rooftop Start, which
// links left to the Street Vault (gem behind the chem-seal barrier) and right
// across Neon Rooftops to Rooftop Gap, a drop hole back to Street Pit. Second
// Climb links left to the Sludge Nook (life pickup behind the sludge-block).
// ============================================================================

const L1_ROOMS = [
  room('r0', 'City Gate', 0, 0, { right: 'r1' }),
  room('r1', 'Trash Alley', 1, 0, { left: 'r0', right: 'r2' }),
  room('r2', 'Rat Run', 2, 0, { left: 'r1', right: 'r3', up: 'u2' }, [ladderUp(26)]),
  room('r3', 'Neon Corner', 3, 0, { left: 'r2', right: 'r4' }),
  room('r4', 'Street Pit', 4, 0, { left: 'r3', right: 'r5' }),
  room('r5', 'Pigeon Gap', 5, 0, { left: 'r4', right: 'r6' }),
  room('r6', 'Drum Street', 6, 0, { left: 'r5', up: 'u6' }, [ladderUp(26)]),
  room('u1', 'Street Vault', 1, 1, { right: 'u2' }, [...vaultEdits()]),
  room('u2', 'Rooftop Start', 2, 1, { left: 'u1', right: 'u3', down: 'r2' }, [ladderTop(26)]),
  room('u3', 'Neon Rooftops', 3, 1, { left: 'u2', right: 'u4' }, [
    plat(11, 5, 8), plat(9, 12, 15), plat(11, 18, 21)
  ]),
  room('u4', 'Rooftop Gap', 4, 1, { left: 'u3', down: 'r4' }, [hole(12, 14)]),
  room('u5', 'Sludge Nook', 5, 1, { right: 'u6' }, [...vaultEdits()]),
  room('u6', 'Second Climb', 6, 1, { left: 'u5', right: 'u7', down: 'r6' }, [ladderTop(26)]),
  room('u7', 'City Exit', 7, 1, { left: 'u6' })
];
const L1R = byId(L1_ROOMS);

const L1 = makeLevel({
  id: 'w3-1', name: 'City Streets', backdrop: 'city', palette: CITY_PALETTE, rooms: L1_ROOMS,
  enemies: [
    foe('city-trash', 'trash-can-bot', 'normal', RX(L1R.r1, 11), G),
    foe('city-rat', 'sewer-rat', 'normal', RX(L1R.r2, 9), G, { pathMinX: RX(L1R.r2, 4), pathMaxX: RX(L1R.r2, 20) }),
    foe('city-light', 'traffic-light-turret', 'normal', RX(L1R.r3, 20), G),
    foe('city-pigeon', 'scrap-pigeon', 'normal', RX(L1R.r5, 10), RY(L1R.r5, 112), { pathW: 56 }),
    foe('city-drum', 'roller-drum', 'normal', RX(L1R.r6, 8), G, { pathMinX: RX(L1R.r6, 2), pathMaxX: RX(L1R.r6, 22) })
  ],
  hazards: [
    steamBurst(L1R.r2, 6), steamBurst(L1R.r3, 6), steamBurst(L1R.r6, 14)
  ],
  gadgets: [],
  barriers: [
    doorBarrier('barrier-city', 'chem-seal', L1R.u2, 'left'),
    doorBarrier('nook-city', 'sludge-block', L1R.u6, 'left')
  ],
  pickups: [
    pickup('energy-1', 'weapon', RX(L1R.r0, 11) + 3, G),
    pickup('health-1', 'health', RX(L1R.r1, 13) + 3, G),
    pickup('life-1', 'life', RX(L1R.u5, 14) + 3, RY(L1R.u5, 208), { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', RX(L1R.r4, 14) + 3, G),
    gemPickup('gem-4', 'w3', RX(L1R.u1, 14) + 4, RY(L1R.u1, 208))
  ],
  checkpoints: [
    checkpoint('cp-1-a', RX(L1R.r3, 3), G),
    checkpoint('cp-1-b', RX(L1R.u6, 4), RF(L1R.u6))
  ],
  exit: { id: 'exit-w3-1', x: RX(L1R.u7, 24), y: RY(L1R.u7, 176), w: 24, h: 48 }
});

// ============================================================================
// Level 2: Factory  (11 columns x 2 rows, 17 rooms, all 10 normal foes)
// Ground route: Factory Gate > Trash Yard > Pipe Gallery > Conveyor Row >
// Signal Corner > Steam Line (spark terminal, ladder up to Catwalk Start) >
// Dark Nook Foot > Vault Row Foot > Sludge Nook Foot > Factory Back (ladder up
// to Factory Exit). Catwalk route: Catwalk Start links left through the metal
// gate to Catwalk Refill (energy refill) and right across the Dark Nook
// (generator, dark area) to Catwalk Drop, a drop hole back to Vault Row Foot.
// Vault Row holds the gem behind the chem-tank barrier; Sludge Nook holds the
// two Posey nook pickups behind the sludge-block barrier.
// ============================================================================

const L2_ROOMS = [
  room('r0', 'Factory Gate', 0, 0, { right: 'r1' }),
  room('r1', 'Trash Yard', 1, 0, { left: 'r0', right: 'r2' }),
  room('r2', 'Pipe Gallery', 2, 0, { left: 'r1', right: 'r3' }),
  room('r3', 'Conveyor Row', 3, 0, { left: 'r2', right: 'r4' }),
  room('r4', 'Signal Corner', 4, 0, { left: 'r3', right: 'r5' }),
  room('r5', 'Steam Line', 5, 0, { left: 'r4', right: 'r6', up: 'u5' }, [
    ladderUp(26), rect(11, 12, 13, 15)
  ]),
  room('r6', 'Dark Nook Foot', 6, 0, { left: 'r5', right: 'r7' }),
  room('r7', 'Vault Row Foot', 7, 0, { left: 'r6', right: 'r8' }),
  room('r8', 'Sludge Nook Foot', 8, 0, { left: 'r7', right: 'r9' }),
  room('r9', 'Factory Back', 9, 0, { left: 'r8', up: 'u9' }, [ladderUp(26)]),
  room('u4', 'Catwalk Refill', 4, 1, { right: 'u5' }),
  room('u5', 'Catwalk Start', 5, 1, { left: 'u4', right: 'u6', down: 'r5' }, [ladderTop(26)]),
  room('u6', 'Dark Nook', 6, 1, { left: 'u5', right: 'u7' }),
  room('u7', 'Catwalk Drop', 7, 1, { left: 'u6', right: 'u8', down: 'r7' }, [hole(12, 14)]),
  room('u8', 'Vault Row', 8, 1, { left: 'u7' }, [...vaultEdits()]),
  room('u9', 'Factory Exit', 9, 1, { down: 'r9', right: 'u10' }, [ladderTop(26)]),
  room('u10', 'Sludge Nook', 10, 1, { left: 'u9' }, [...vaultEdits()])
];
const L2R = byId(L2_ROOMS);

const L2 = makeLevel({
  id: 'w3-2', name: 'Factory', backdrop: 'factory', palette: FACTORY_PALETTE, rooms: L2_ROOMS,
  enemies: [
    foe('factory-trash', 'trash-can-bot', 'normal', RX(L2R.r1, 11), G),
    foe('factory-snake', 'pipe-snake', 'normal', RX(L2R.r2, 3), G, { pathMinX: RX(L2R.r2, 1), pathMaxX: RX(L2R.r2, 24) }),
    foe('factory-drum', 'roller-drum', 'normal', RX(L2R.r3, 10), G, { pathMinX: RX(L2R.r3, 2), pathMaxX: RX(L2R.r3, 24) }),
    foe('factory-light', 'traffic-light-turret', 'normal', RX(L2R.r4, 12), G),
    foe('factory-neon', 'neon-sign', 'normal', RX(L2R.r4, 4), RY(L2R.r4, 112)),
    foe('factory-pigeon', 'scrap-pigeon', 'normal', RX(L2R.r4, 8), RY(L2R.r4, 112), { pathW: 56 }),
    foe('factory-valve', 'steam-valve', 'normal', RX(L2R.r5, 10), G),
    foe('factory-blob', 'sludge-blob', 'normal', RX(L2R.r6, 10), RY(L2R.r6, 116)),
    foe('factory-drone', 'patrol-drone', 'normal', RX(L2R.r7, 10), RY(L2R.r7, 112), { pathW: 48 }),
    foe('factory-rat', 'sewer-rat', 'normal', RX(L2R.r8, 6), G, { pathMinX: RX(L2R.r8, 5), pathMaxX: RX(L2R.r8, 22) })
  ],
  hazards: [
    belt(L2R.r1, 7, 64, 1),
    steamBurst(L2R.r2, 10),
    belt(L2R.r3, 2, 96, 1),
    steamBurst(L2R.r5, 5),
    belt(L2R.r8, 1, 48, -1),
    sludgePool(L2R.r9, 4, 32)
  ],
  gadgets: [
    { id: 'term-factory', type: 'spark-terminal', x: RX(L2R.r5, 8), feetY: G, gates: ['gate-factory'] },
    { id: 'gate-factory', type: 'metal-gate', x: RX(L2R.u5, 0), y: RY(L2R.u5, 160), w: 16, h: 64 },
    { id: 'gen-factory', type: 'generator', x: RX(L2R.u6, 22), feetY: RF(L2R.u6), gates: [] },
    { id: 'dark-factory', type: 'dark-area', x: RX(L2R.u6, 1), y: RY(L2R.u6, 112), w: 192, h: 112, requires: ['gen-factory'] }
  ],
  barriers: [
    doorBarrier('barrier-factory', 'chem-tank', L2R.u7, 'right'),
    doorBarrier('nook-factory', 'sludge-block', L2R.u9, 'right')
  ],
  pickups: [
    pickup('energy-1', 'weapon', RX(L2R.r0, 10) + 3, G),
    pickup('health-1', 'health', RX(L2R.r3, 13) + 3, G),
    pickup('life-1', 'life', RX(L2R.r5, 13) + 3, RY(L2R.r5, 176), { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', RX(L2R.u4, 14) + 3, RF(L2R.u4)),
    pickup('health-dark-factory', 'health', RX(L2R.u6, 4) + 8, RF(L2R.u6)),
    pickup('health-nook-factory', 'health', RX(L2R.u10, 12) + 4, RY(L2R.u10, 208)),
    pickup('energy-nook-factory', 'weapon', RX(L2R.u10, 15) + 6, RY(L2R.u10, 208)),
    gemPickup('gem-7', 'w3', RX(L2R.u8, 14) + 4, RY(L2R.u8, 208))
  ],
  checkpoints: [
    checkpoint('cp-2-a', RX(L2R.r1, 1), G),
    checkpoint('cp-2-b', RX(L2R.r5, 3), G),
    checkpoint('cp-2-c', RX(L2R.r9, 1), G)
  ],
  exit: { id: 'exit-w3-2', x: RX(L2R.u9, 20), y: RY(L2R.u9, 176), w: 24, h: 48 }
});

// ============================================================================
// Level 3: Chemical Plant  (11 columns x 2 rows, 18 rooms, 6 hard + 4 normal)
// Ground route: Plant Gate > Tank Yard > Leak Row > Slick Catwalk > Valve
// Stack (ladder up to Tank Top) > Spill Row > Hard Vault Foot > Dark Nook Foot
// > Sludge Landing > Ladder Shaft (ladder up to Summit Climb > Plant Summit,
// the exit). Catwalk route: Tank Top links left to the Hard Vault (gem behind
// the chem-seal barrier) and right across Catwalk and the Dark Nook (generator,
// dark area) to Catwalk Drop, a drop hole back to Dark Nook Foot. Catwalk Drop
// also links right to the Sludge Nook (two pickups behind the sludge-block).
// ============================================================================

const L3_ROOMS = [
  room('r0', 'Plant Gate', 0, 0, { right: 'r1' }),
  room('r1', 'Tank Yard', 1, 0, { left: 'r0', right: 'r2' }),
  room('r2', 'Leak Row', 2, 0, { left: 'r1', right: 'r3' }),
  room('r3', 'Slick Catwalk', 3, 0, { left: 'r2', right: 'r4' }),
  room('r4', 'Valve Stack', 4, 0, { left: 'r3', right: 'r5', up: 'u4' }, [ladderUp(26)]),
  room('r5', 'Spill Row', 5, 0, { left: 'r4', right: 'r6' }),
  room('r6', 'Hard Vault Foot', 6, 0, { left: 'r5', right: 'r7' }),
  room('r7', 'Dark Nook Foot', 7, 0, { left: 'r6', right: 'r8' }),
  room('r8', 'Sludge Landing', 8, 0, { left: 'r7', right: 'r9' }),
  room('r9', 'Ladder Shaft', 9, 0, { left: 'r8', up: 'u9' }, [ladderUp(26)]),
  room('u3', 'Hard Vault', 3, 1, { right: 'u4' }, [...vaultEdits()]),
  room('u4', 'Tank Top', 4, 1, { left: 'u3', right: 'u5', down: 'r4' }, [ladderTop(26)]),
  room('u5', 'Catwalk', 5, 1, { left: 'u4', right: 'u6' }, [plat(11, 5, 8), plat(12, 12, 15)]),
  room('u6', 'Dark Nook', 6, 1, { left: 'u5', right: 'u7' }),
  room('u7', 'Catwalk Drop', 7, 1, { left: 'u6', right: 'u8', down: 'r7' }, [hole(12, 14)]),
  room('u8', 'Sludge Nook', 8, 1, { left: 'u7' }, [...vaultEdits()]),
  room('u9', 'Summit Climb', 9, 1, { down: 'r9', right: 'u10' }, [ladderTop(26)]),
  room('u10', 'Plant Summit', 10, 1, { left: 'u9' })
];
const L3R = byId(L3_ROOMS);

const L3 = makeLevel({
  id: 'w3-3', name: 'Chemical Plant', backdrop: 'chemplant', palette: CHEMPLANT_PALETTE, rooms: L3_ROOMS,
  enemies: [
    foe('plant-trash', 'trash-can-bot', 'normal', RX(L3R.r1, 11), G),
    foe('plant-snake', 'pipe-snake', 'hard', RX(L3R.r2, 3), G, { pathMinX: RX(L3R.r2, 1), pathMaxX: RX(L3R.r2, 24) }),
    foe('plant-drum', 'roller-drum', 'hard', RX(L3R.r3, 6), G, { pathMinX: RX(L3R.r3, 2), pathMaxX: RX(L3R.r3, 24) }),
    foe('plant-valve', 'steam-valve', 'hard', RX(L3R.r4, 5), G),
    foe('plant-light', 'traffic-light-turret', 'normal', RX(L3R.r4, 11), G),
    foe('plant-neon', 'neon-sign', 'normal', RX(L3R.r5, 4), RY(L3R.r5, 112)),
    foe('plant-blob', 'sludge-blob', 'hard', RX(L3R.r6, 10), RY(L3R.r6, 116)),
    foe('plant-pigeon', 'scrap-pigeon', 'normal', RX(L3R.r7, 10), RY(L3R.r7, 112), { pathW: 48 }),
    foe('plant-drone', 'patrol-drone', 'hard', RX(L3R.r8, 12), RY(L3R.r8, 112), { pathW: 48 }),
    foe('plant-rat', 'sewer-rat', 'hard', RX(L3R.r9, 8), G, { pathMinX: RX(L3R.r9, 6), pathMaxX: RX(L3R.r9, 20) })
  ],
  hazards: [
    sludgePool(L3R.r1, 4, 48),
    pipeLeak(L3R.r2, 8, 1),
    pipeLeak(L3R.r2, 13, -1),
    sludgePool(L3R.r3, 10, 48),
    steamBurst(L3R.r4, 9),
    pipeLeak(L3R.r5, 10, 1),
    sludgePool(L3R.r8, 5, 32),
    sludgePool(L3R.r9, 4, 32)
  ],
  gadgets: [
    { id: 'gen-chem', type: 'generator', x: RX(L3R.u6, 22), feetY: RF(L3R.u6), gates: [] },
    { id: 'dark-chem', type: 'dark-area', x: RX(L3R.u6, 1), y: RY(L3R.u6, 112), w: 192, h: 112, requires: ['gen-chem'] }
  ],
  barriers: [
    doorBarrier('barrier-chem', 'chem-seal', L3R.u4, 'left'),
    doorBarrier('nook-chem', 'sludge-block', L3R.u7, 'right')
  ],
  pickups: [
    pickup('energy-1', 'weapon', RX(L3R.r0, 10) + 3, G),
    pickup('health-1', 'health', RX(L3R.r1, 13) + 3, G),
    pickup('energy-2', 'weapon', RX(L3R.r5, 13) + 3, G),
    pickup('health-dark-chem', 'health', RX(L3R.u6, 3) + 8, RF(L3R.u6)),
    pickup('health-nook-chem', 'health', RX(L3R.u8, 12) + 4, RY(L3R.u8, 208)),
    pickup('energy-nook-chem', 'weapon', RX(L3R.u8, 15) + 6, RY(L3R.u8, 208)),
    pickup('energy-3', 'weapon', RX(L3R.r9, 13) + 3, G),
    gemPickup('gem-6', 'w3', RX(L3R.u3, 14) + 4, RY(L3R.u3, 208))
  ],
  checkpoints: [
    checkpoint('cp-3-a', RX(L3R.r1, 1), G),
    checkpoint('cp-3-b', RX(L3R.r5, 1), G),
    checkpoint('cp-3-c', RX(L3R.r9, 1), G)
  ],
  exit: { id: 'exit-w3-3', x: RX(L3R.u10, 16), y: RY(L3R.u10, 176), w: 24, h: 48 }
});

// ============================================================================
// Level 4: Toxic Waste Dump  (13 columns x 3 rows, 19 rooms, all 10 hard foes)
// Ground route: Dump Gate > Toxic Front (bridge with Kanu's spark terminal and
// the guarded energy-gate pen) > Broken Pipes > Sludge Channel > Warning Row >
// Valve Stairs (ladder up to Toxic Overlook) > Blob Yard > Dark Nook Foot >
// Charged Run (Kanu's charged platforms and the life pickup on the high block)
// > Last Vault Foot > Pipe Run > Far Overlook (exit arch and the Miasma Mecha
// stone door) > Boss Chamber. The other route climbs at Valve Stairs to Toxic
// Overlook, crosses Toxic Ridge and the Dark Nook (generator, dark area), then
// drops through the hole in Dark Nook to Dark Nook Foot; Dark Nook also links
// right to the Last Vault (gem behind the chem-tank barrier). Boss Chamber is
// one room; its left wall is the boss door and stays solid.
// ============================================================================

const L4_ROOMS = [
  room('r0', 'Dump Gate', 0, 0, { right: 'r1' }),
  room('r1', 'Toxic Front', 1, 0, { left: 'r0', right: 'r2', up: 'u1' }, [
    plat(11, 1, 10), ladderUp(26)
  ]),
  room('r2', 'Broken Pipes', 2, 0, { left: 'r1', right: 'r3' }),
  room('r3', 'Sludge Channel', 3, 0, { left: 'r2', right: 'r4' }),
  room('r4', 'Warning Row', 4, 0, { left: 'r3', right: 'r5' }),
  room('r5', 'Valve Stairs', 5, 0, { left: 'r4', right: 'r6', up: 'u5' }, [ladderUp(26)]),
  room('r6', 'Blob Yard', 6, 0, { left: 'r5', right: 'r7' }),
  room('r7', 'Dark Nook Foot', 7, 0, { left: 'r6', right: 'r8' }),
  room('r8', 'Charged Run', 8, 0, { left: 'r7', right: 'r9' }, [rect(8, 9, 13, 13)]),
  room('r9', 'Last Vault Foot', 9, 0, { left: 'r8', right: 'r10' }),
  room('r10', 'Pipe Run', 10, 0, { left: 'r9', right: 'r11' }),
  room('r11', 'Far Overlook', 11, 0, { left: 'r10', right: 'r12' }, [rect(10, 29, 13, 29)]),
  room('r12', 'Boss Chamber', 12, 0, { left: 'r11' }, [rect(0, 0, 0, 29), rect(10, 0, 13, 0)]),
  room('u1', 'Toxic Cache', 1, 1, { down: 'r1', up: 'u1b' }, [ladderTop(26), ladderUp(8)]),
  room('u1b', 'Toxic Shelf', 1, 2, { down: 'u1' }, [ladderTop(8)]),
  room('u5', 'Toxic Overlook', 5, 1, { down: 'r5', right: 'u6' }, [ladderTop(26)]),
  room('u6', 'Toxic Ridge', 6, 1, { left: 'u5', right: 'u7' }, [plat(11, 5, 8), plat(9, 12, 15), plat(11, 18, 21)]),
  room('u7', 'Dark Nook', 7, 1, { left: 'u6', right: 'u8', down: 'r7' }, [hole(12, 14)]),
  room('u8', 'Last Vault', 8, 1, { left: 'u7' }, [...vaultEdits()])
];
const L4R = byId(L4_ROOMS);

const L4 = makeLevel({
  id: 'w3-4', name: 'Toxic Waste Dump', backdrop: 'toxicdump', palette: TOXIC_PALETTE, rooms: L4_ROOMS,
  enemies: [
    foe('dump-trash', 'trash-can-bot', 'hard', RX(L4R.r1, 8), G),
    foe('dump-snake', 'pipe-snake', 'hard', RX(L4R.r2, 3), G, { pathMinX: RX(L4R.r2, 1), pathMaxX: RX(L4R.r2, 24) }),
    foe('dump-drum', 'roller-drum', 'hard', RX(L4R.r3, 2), G, { pathMinX: RX(L4R.r3, 1), pathMaxX: RX(L4R.r3, 8) }),
    foe('dump-rat', 'sewer-rat', 'hard', RX(L4R.r3, 11), G, { pathMinX: RX(L4R.r3, 11), pathMaxX: RX(L4R.r3, 13) }),
    foe('dump-light', 'traffic-light-turret', 'hard', RX(L4R.r4, 12), G),
    foe('dump-neon', 'neon-sign', 'hard', RX(L4R.r4, 4), RY(L4R.r4, 112)),
    foe('dump-pigeon', 'scrap-pigeon', 'hard', RX(L4R.r4, 7), RY(L4R.r4, 112), { pathW: 56 }),
    foe('dump-valve', 'steam-valve', 'hard', RX(L4R.r5, 10), G),
    foe('dump-drone', 'patrol-drone', 'hard', RX(L4R.r6, 5), RY(L4R.r6, 112), { pathW: 72 }),
    foe('dump-blob', 'sludge-blob', 'hard', RX(L4R.r6, 11), RY(L4R.r6, 120))
  ],
  hazards: [
    sludgePool(L4R.r1, 4, 48),
    sludgePool(L4R.r2, 8, 48),
    sludgePool(L4R.r3, 8, 48),
    pipeLeak(L4R.r4, 10, -1),
    sludgePool(L4R.r5, 4, 48),
    steamBurst(L4R.r5, 8),
    pipeLeak(L4R.r6, 12, -1),
    sludgePool(L4R.r6, 2, 48),
    sludgePool(L4R.r7, 8, 48),
    steamBurst(L4R.r9, 7)
  ],
  gadgets: [
    { id: 'term-toxic', type: 'spark-terminal', x: RX(L4R.r1, 3), feetY: RY(L4R.r1, 176), gates: ['gate-toxic'] },
    { id: 'gate-toxic', type: 'metal-gate', x: RX(L4R.u1, 8), y: RY(L4R.u1, 160), w: 16, h: 64 },
    { id: 'gen-toxic', type: 'generator', x: RX(L4R.u7, 21), feetY: RF(L4R.u7), gates: [] },
    { id: 'dark-toxic', type: 'dark-area', x: RX(L4R.u7, 1), y: RY(L4R.u7, 112), w: 160, h: 112, requires: ['gen-toxic'] },
    { id: 'charged-a', type: 'charged-metal-platform', x: RX(L4R.r8, 2) + 8, y: RY(L4R.r8, 176), w: 48, h: 8 },
    { id: 'charged-b', type: 'charged-metal-platform', x: RX(L4R.r8, 6) + 8, y: RY(L4R.r8, 144), w: 48, h: 8 }
  ],
  barriers: [doorBarrier('barrier-toxic', 'chem-tank', L4R.u7, 'right')],
  pickups: [
    pickup('energy-1', 'weapon', RX(L4R.r0, 10) + 3, G),
    pickup('energy-gate', 'weapon', RX(L4R.u1b, 14) + 3, RF(L4R.u1b)),
    pickup('health-1', 'health', RX(L4R.r5, 13) + 3, G),
    pickup('energy-2', 'weapon', RX(L4R.r6, 16) + 3, G),
    pickup('health-dark-toxic', 'health', RX(L4R.u7, 3) + 8, RF(L4R.u7)),
    pickup('life-1', 'life', RX(L4R.r8, 11), RY(L4R.r8, 128), { respawnSeconds: 0 }),
    pickup('boss-energy-a', 'weapon', RX(L4R.r12, 5) + 8, G, { respawnSeconds: 2 }),
    pickup('boss-energy-b', 'weapon', RX(L4R.r12, 25), G, { respawnSeconds: 2 }),
    gemPickup('gem-9', 'w3', RX(L4R.u8, 14) + 4, RY(L4R.u8, 208))
  ],
  checkpoints: [
    checkpoint('cp-4-a', RX(L4R.r2, 14) + 4, G),
    checkpoint('cp-4-b', RX(L4R.u5, 1), RF(L4R.u5)),
    checkpoint('cp-4-c', RX(L4R.r9, 11) + 4, G)
  ],
  exit: { id: 'exit-w3-4', x: RX(L4R.r11, 28) + 8, y: 176, w: 24, h: 48 },
  bossRoom: {
    bossId: 'miasma-mecha',
    theme: 'reactor',
    bossHomeX: RX(L4R.r12, 0) + 248,
    camera: { x: RX(L4R.r12, 0), name: 'Boss Chamber' },
    arena: { left: RX(L4R.r12, 2), right: RX(L4R.r12, 29), floorY: 224, entryX: RX(L4R.r12, 3) },
    door: { x: RX(L4R.r12, 0), y: 16, w: 16, h: 208 },
    entryDoor: { x: RX(L4R.r11, 23), y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: RX(L4R.r11, 22), y: 188 }
  }
});

// ---------- validate and write ----------

const LEVELS = [L1, L2, L3, L4];
const FILE_NAMES = {
  'w3-1': 'level1_city.json',
  'w3-2': 'level2_factory.json',
  'w3-3': 'level3_chemplant.json',
  'w3-4': 'level4_toxicdump.json'
};
const GROUND_TYPES = ['trash-can-bot', 'pipe-snake', 'sewer-rat', 'roller-drum', 'traffic-light-turret', 'steam-valve'];

export { L1, L2, L3, L4 };

if (import.meta.main) {
  mkdirSync(new URL('../data/world3/', import.meta.url), { recursive: true });
  let ok = true;
  for (const lv of LEVELS) {
    const { problems, stats } = validateRoomLevel(lv, { groundTypes: GROUND_TYPES });
    if (problems.length) {
      ok = false;
      console.error(`INVALID ${lv.id} (${lv.name}):`);
      for (const p of problems) console.error(`  - ${p}`);
      continue;
    }
    const file = new URL(`../data/world3/${FILE_NAMES[lv.id]}`, import.meta.url);
    writeFileSync(file, JSON.stringify(lv, null, 2) + '\n');
    console.log(`${lv.id} ${lv.name}: ${stats.rooms} rooms (${stats.columns}x${stats.screenRows}), ${stats.width}x${stats.height}px, ${stats.reachable} reachable spots, ${stats.enemies} enemies, ${stats.hazards} hazards, ${stats.gadgets} gadgets, ${stats.pickups} pickups, ${stats.barriers} barriers, ${stats.checkpoints} checkpoints -> ${FILE_NAMES[lv.id]}`);
    console.log(`  main path: ${stats.mainPath}`);
  }
  if (!ok) process.exit(1);
}
