// Builds the four World 3 (Posey's World) level files for Step 8C from
// compact section blueprints and writes them to data/world3/. Run with:
//   bun tools/build-world3-levels.js
// Same 15 x 17 section grid as Worlds 1 and 2 (tileSize 16, section i at
// x = i*240, floor row 14 at y = 224).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import {
  X, Y, ground, upper, rect, slab, plat, ladder, ladderTop, vaultEdits, vaultBarrier, validateLevel
} from './level-kit.js';

const px = X;
const py = Y;
const G = 224; // ground floor feet y (world)

function foe(id, type, variant, x, feetY, extra = {}) {
  const def = { id, type, x, feetY, ...extra };
  if (variant === 'hard') def.variant = 'hard';
  return def;
}

// World 3 hazards (world coordinates; row 1 hazards use negative world y).
const belt = (col, localCol, w = 48, dir = 1, row = 0, extra = {}) => ({ type: 'conveyor-belt', x: px(col, localCol), y: py(row, 216), w, h: 8, dir, ...extra });
const steamBurst = (col, localCol, row = 0) => ({ type: 'steam-burst', x: px(col, localCol), w: 16, feetY: py(row, 224) });
// Pipe mouth at px(col, localCol); dir 1 sprays right from the mouth, -1 sprays left.
const pipeLeak = (col, localCol, y = 196, dir = 1, row = 0) => ({ type: 'pipe-leak', x: px(col, localCol), y: py(row, y), dir });
const sludgePool = (col, localCol, w = 48, row = 0) => ({ type: 'sludge-pool', x: px(col, localCol), y: py(row, 216), w, h: 8 });

const pickup = (id, kind, x, feetY, extra = {}) => ({ id, kind, x, feetY, respawnSeconds: 5, ...extra });
const gem = (id, col, row) => ({ id, kind: 'gem', gemId: 'w3', x: px(col, 2) + 4, feetY: py(row, 160), respawnSeconds: 0 });
const checkpoint = (id, x, feetY, respawnX = x) => ({ id, x, feetY, respawnX });
const barrier = (id, type, col, row) => vaultBarrier(id, type, col, row);
// Decorative upper sky: a lintel band high overhead plus cloud ledges.
const sky = (...p) => [rect(0, 0, 1, 14), ...p];

const LEGEND = {
  '#': 'solid ground',
  '=': 'one-way platform (jump up through, S + Space to drop)',
  'L': 'ladder',
  '^': 'spikes (25% max health damage per hit)',
  '.': 'empty'
};

// ---------- palettes (theme keys merged over the default palette) ----------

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
// Level 1: City Streets  (12 columns x 2 screens, 5 normal enemies)
// Street run to the neon rooftops: ladder up at col 2, street-level gem vault
// (chem-seal, col 4 upper), then a rooftop drop at col 5 back to the street.
// The second climb (col 7) reaches the rooftop sludge nook (Posey, col 8) and
// the exit on the upper screen, col 11.
// ============================================================================

const L1 = {
  id: 'w3-1',
  name: 'City Streets',
  backdrop: 'city',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('city-trash', 'trash-can-bot', 'normal', px(1, 11), 224),
    foe('city-rat', 'sewer-rat', 'normal', px(2, 4), 224, { pathMinX: px(2, 4), pathMaxX: px(2, 10) }),
    foe('city-light', 'traffic-light-turret', 'normal', px(3, 12), 224),
    foe('city-pigeon', 'scrap-pigeon', 'normal', px(5, 10), 112, { pathW: 56 }),
    foe('city-drum', 'roller-drum', 'normal', px(6, 3), 224, { pathMinX: px(6, 1), pathMaxX: px(6, 13) })
  ],
  hazards: [
    steamBurst(2, 6),
    steamBurst(3, 6),
    steamBurst(7, 7)
  ],
  gadgets: [],
  barriers: [
    barrier('barrier-city', 'chem-seal', 4, 1),
    barrier('nook-city', 'sludge-block', 8, 1)
  ],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 11) + 3, 224),
    pickup('health-1', 'health', px(1, 13) + 3, 224),
    pickup('life-1', 'life', px(8, 2), py(1, 160), { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', px(7, 13) + 3, 224),
    gem('gem-4', 4, 1)
  ],
  checkpoints: [
    checkpoint('cp-1-a', px(3, 1), 224),
    checkpoint('cp-1-b', px(8, 1), 224)
  ],
  gates: [],
  exit: { id: 'exit-w3-1', x: px(11, 11), y: py(1, 176), w: 24, h: 48 },
  palette: CITY_PALETTE,
  sections: [
    // ground row
    ground('City Gate', 0, [plat(11, 8, 10)]),
    ground('Trash Alley', 1, [plat(11, 3, 6)]),
    ground('Rat Run', 2, [rect(12, 0, 13, 2), plat(11, 6, 9), ladder(12)]),
    ground('Neon Corner', 3, [plat(11, 2, 4), plat(9, 7, 10), rect(3, 8, 3, 10)]),
    ground('Street Pit', 4, [plat(11, 2, 4)], [[6, 2]]),
    ground('Pigeon Gap', 5, [plat(11, 2, 4), plat(12, 7, 9)]),
    ground('Drum Street', 6, [plat(11, 4, 8)]),
    ground('Twin Ledges', 7, [plat(11, 1, 5), ladder(3)], [[10, 2]]),
    ground('Sludge Nook Foot', 8, [plat(11, 5, 9)]),
    ground('Drum Run', 9, [plat(11, 3, 7), plat(12, 9, 12)]),
    ground('Neon Row', 10, [plat(11, 6, 10)]),
    ground('City Exit Foot', 11, [plat(11, 2, 6)]),
    // upper row
    upper('City Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('City Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Rooftop Start', 2, 1, [slab(0, 14), ladderTop(12), plat(11, 2, 5)]),
    upper('Neon Rooftops', 3, 1, [slab(0, 14), plat(12, 2, 4), plat(9, 6, 9)]),
    upper('Street Vault', 4, 1, [vaultEdits(), slab(0, 14)]),
    upper('Rooftop Gap', 5, 1, [slab(0, 10), plat(12, 2, 5)]),
    upper('City Sky', 6, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Second Climb', 7, 1, [slab(0, 14), ladderTop(3), plat(11, 6, 9)]),
    upper('Sludge Nook', 8, 1, [vaultEdits(), slab(0, 14)]),
    upper('Rooftop Run', 9, 1, [slab(0, 14), plat(11, 4, 8), plat(12, 10, 12)]),
    upper('Neon Walk', 10, 1, [slab(0, 14), plat(12, 1, 4), plat(10, 7, 10)]),
    upper('City Exit', 11, 1, [slab(0, 14), rect(0, 0, 1, 14)])
  ]
};

// ============================================================================
// Level 2: Factory  (12 columns x 2 screens, all 10 normal enemies)
// Machine floor + catwalk route: ladder at col 5 (upper screen 5), dark nook
// at col 6 (generator on the catwalk), chem-tank vault at col 7, drop back to
// the floor at col 8. Kanu's spark terminal (under the catwalk in col 5) opens
// the metal gate on the high catwalk (col 5 upper) that guards an energy
// refill. The Posey sludge nook is upstairs in col 9; exit on upper col 11.
// ============================================================================

const L2 = {
  id: 'w3-2',
  name: 'Factory',
  backdrop: 'factory',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('factory-trash', 'trash-can-bot', 'normal', px(1, 11), 224),
    foe('factory-snake', 'pipe-snake', 'normal', px(2, 3), 224, { pathMinX: px(2, 1), pathMaxX: px(2, 6) }),
    foe('factory-drum', 'roller-drum', 'normal', px(3, 10), 224, { pathMinX: px(3, 9), pathMaxX: px(3, 13) }),
    foe('factory-light', 'traffic-light-turret', 'normal', px(4, 12), 224),
    foe('factory-neon', 'neon-sign', 'normal', px(4, 4), 112),
    foe('factory-pigeon', 'scrap-pigeon', 'normal', px(4, 8), 112, { pathW: 56 }),
    foe('factory-valve', 'steam-valve', 'normal', px(5, 10), 224),
    foe('factory-blob', 'sludge-blob', 'normal', px(6, 10), 116),
    foe('factory-drone', 'patrol-drone', 'normal', px(7, 10), 112, { pathW: 48 }),
    foe('factory-rat', 'sewer-rat', 'normal', px(8, 6), 224, { pathMinX: px(8, 5), pathMaxX: px(8, 13) })
  ],
  hazards: [
    belt(1, 7, 64, 1),
    steamBurst(2, 10),
    belt(3, 2, 96, 1),
    steamBurst(5, 5),
    belt(8, 1, 48, -1),
    sludgePool(9, 4, 32)
  ],
  gadgets: [
    { id: 'term-factory', type: 'spark-terminal', x: px(5, 7), feetY: py(1, 224), gates: ['gate-factory'] },
    { id: 'gate-factory', type: 'metal-gate', x: px(5, 8), y: py(1, 96), w: 16, h: 64 },
    { id: 'gen-factory', type: 'generator', x: px(6, 11), feetY: py(1, 224), gates: [] },
    { id: 'dark-factory', type: 'dark-area', x: px(6, 1), y: py(1, 112), w: 80, h: 48, requires: ['gen-factory'] }
  ],
  barriers: [
    barrier('barrier-factory', 'chem-tank', 7, 1),
    barrier('nook-factory', 'sludge-block', 9, 1)
  ],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('health-1', 'health', px(3, 13) + 3, 224),
    pickup('life-1', 'life', px(5, 13), 176, { respawnSeconds: 0 }),
    pickup('energy-2', 'weapon', px(5, 6) + 3, py(1, 160)),
    pickup('health-dark-factory', 'health', px(6, 2) + 8, py(1, 160)),
    pickup('health-nook-factory', 'health', px(9, 2), py(1, 160)),
    pickup('energy-nook-factory', 'weapon', px(9, 4), py(1, 160)),
    gem('gem-7', 7, 1)
  ],
  checkpoints: [
    checkpoint('cp-2-a', px(1, 1), 224),
    checkpoint('cp-2-b', px(5, 8), 224),
    checkpoint('cp-2-c', px(9, 1), 224)
  ],
  gates: [],
  exit: { id: 'exit-w3-2', x: px(11, 11), y: py(1, 176), w: 24, h: 48 },
  palette: FACTORY_PALETTE,
  sections: [
    // ground row
    ground('Factory Gate', 0, [plat(11, 9, 12)]),
    ground('Trash Yard', 1, [plat(11, 4, 7)]),
    ground('Pipe Gallery', 2, [plat(11, 2, 4), plat(12, 9, 12)]),
    ground('Conveyor Row', 3, [plat(11, 0, 4), plat(12, 9, 12)]),
    ground('Signal Corner', 4, [plat(11, 3, 6)]),
    ground('Steam Line', 5, [plat(11, 4, 8), plat(11, 13, 14), ladder(12)]),
    ground('Dark Nook Foot', 6, [plat(11, 4, 8)]),
    ground('Vault Row Foot', 7, [plat(11, 5, 9)]),
    ground('Rat Run', 8, [plat(12, 2, 4), plat(11, 7, 10)]),
    ground('Sludge Nook Foot', 9, [plat(12, 6, 9), ladder(13)]),
    ground('Pipe Run', 10, [plat(11, 5, 9)]),
    ground('Factory Back', 11, [plat(11, 2, 5)]),
    // upper row
    upper('Factory Roof', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Factory Roof', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Factory Roof', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Factory Roof', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Factory Roof', 4, 1, sky(plat(6, 3, 7), plat(10, 9, 13))),
    upper('Catwalk Start', 5, 1, [slab(0, 14), plat(10, 6, 11), ladderTop(12, 10, 1)]),
    upper('Dark Nook', 6, 1, [vaultEdits(), slab(0, 14)]),
    upper('Vault Row', 7, 1, [vaultEdits(), slab(0, 14)]),
    upper('Catwalk Drop', 8, 1, [slab(0, 10), plat(12, 2, 4)]),
    upper('Sludge Nook', 9, 1, [vaultEdits(), slab(0, 14), ladderTop(13, 10, 1)]),
    upper('Pipe Walk', 10, 1, [slab(0, 14), plat(11, 4, 8), plat(12, 10, 12)]),
    upper('Factory Exit', 11, 1, [slab(0, 14), rect(0, 0, 1, 14)])
  ]
};

// ============================================================================
// Level 3: Chemical Plant  (12 columns x 2 screens, 6 hard + 4 normal enemies)
// Leaking pipes and sludge on the plant floor, catwalks above: ladder at col 4
// (upper col 4 tank top), chem-seal gem vault (col 6 upper), dark nook with
// generator (col 7 upper), Posey sludge nook with a drop back to the floor
// (col 8 upper). The floor route continues under catwalk cols 5-8; both meet
// at the ladder in col 9, and the last climb at col 11 reaches the exit.
// ============================================================================

const L3 = {
  id: 'w3-3',
  name: 'Chemical Plant',
  backdrop: 'chemplant',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 12 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('plant-trash', 'trash-can-bot', 'normal', px(1, 11), 224),
    foe('plant-snake', 'pipe-snake', 'hard', px(2, 3), 224, { pathMinX: px(2, 1), pathMaxX: px(2, 6) }),
    foe('plant-drum', 'roller-drum', 'hard', px(3, 6), 224, { pathMinX: px(3, 1), pathMaxX: px(3, 8) }),
    foe('plant-valve', 'steam-valve', 'hard', px(4, 5), 224),
    foe('plant-light', 'traffic-light-turret', 'normal', px(4, 11), 224),
    foe('plant-neon', 'neon-sign', 'normal', px(5, 4), 112),
    foe('plant-blob', 'sludge-blob', 'hard', px(6, 10), 116),
    foe('plant-pigeon', 'scrap-pigeon', 'normal', px(7, 10), 112, { pathW: 48 }),
    foe('plant-drone', 'patrol-drone', 'hard', px(8, 12), 112, { pathW: 48 }),
    foe('plant-rat', 'sewer-rat', 'hard', px(9, 8), 224, { pathMinX: px(9, 6), pathMaxX: px(9, 11) })
  ],
  hazards: [
    sludgePool(1, 4, 48),
    pipeLeak(2, 8, 196, 1),
    pipeLeak(2, 13, 196, -1),
    sludgePool(3, 10, 48),
    steamBurst(4, 9),
    pipeLeak(5, 10, 196, 1),
    sludgePool(8, 5, 32),
    sludgePool(9, 4, 32)
  ],
  gadgets: [
    { id: 'gen-chem', type: 'generator', x: px(7, 11), feetY: py(1, 224), gates: [] },
    { id: 'dark-chem', type: 'dark-area', x: px(7, 1), y: py(1, 112), w: 80, h: 48, requires: ['gen-chem'] }
  ],
  barriers: [
    barrier('barrier-chem', 'chem-seal', 6, 1),
    barrier('nook-chem', 'sludge-block', 8, 1)
  ],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('health-1', 'health', px(1, 13) + 3, 224),
    pickup('energy-2', 'weapon', px(5, 13) + 3, 224),
    pickup('health-dark-chem', 'health', px(7, 2) + 8, py(1, 160)),
    pickup('health-nook-chem', 'health', px(8, 2), py(1, 160)),
    pickup('energy-nook-chem', 'weapon', px(8, 4), py(1, 160)),
    pickup('energy-3', 'weapon', px(9, 13) + 3, 224),
    gem('gem-6', 6, 1)
  ],
  checkpoints: [
    checkpoint('cp-3-a', px(1, 1), 224),
    checkpoint('cp-3-b', px(5, 1), 224),
    checkpoint('cp-3-c', px(9, 1) + 10, 224)
  ],
  gates: [],
  exit: { id: 'exit-w3-3', x: px(11, 11), y: py(1, 176), w: 24, h: 48 },
  palette: CHEMPLANT_PALETTE,
  sections: [
    // ground row
    ground('Plant Gate', 0, [plat(11, 9, 12)]),
    ground('Tank Yard', 1, [plat(11, 8, 11)]),
    ground('Leak Row', 2, [plat(11, 2, 4)]),
    ground('Slick Catwalk', 3, [plat(11, 2, 4), plat(12, 10, 12)]),
    ground('Valve Stack', 4, [rect(12, 0, 13, 2), plat(11, 5, 9), ladder(13)]),
    ground('Spill Row', 5, [plat(11, 2, 4), plat(12, 9, 12)], [[6, 2]]),
    ground('Hard Vault Foot', 6, [plat(11, 5, 9)]),
    ground('Dark Nook Foot', 7, [plat(11, 2, 6), rect(12, 12, 13, 13)]),
    ground('Sludge Landing', 8, [plat(12, 3, 5)]),
    ground('Ladder Shaft', 9, [plat(11, 6, 10), ladder(3)]),
    ground('Plant Run', 10, [plat(11, 4, 8), plat(12, 10, 12)]),
    ground('Plant Summit Foot', 11, [plat(11, 6, 9), ladder(3)]),
    // upper row
    upper('Plant Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Plant Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Plant Sky', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Plant Sky', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Tank Top', 4, 1, [slab(0, 14), ladderTop(13, 10, 1), plat(11, 3, 6)]),
    upper('Catwalk', 5, 1, [slab(0, 14), plat(11, 5, 8)]),
    upper('Hard Vault', 6, 1, [vaultEdits(), slab(0, 14)]),
    upper('Dark Nook', 7, 1, [vaultEdits(), slab(0, 14)]),
    upper('Sludge Nook', 8, 1, [vaultEdits(), slab(0, 10)]),
    upper('Summit Climb', 9, 1, [slab(0, 14), ladderTop(3, 10, 1), plat(11, 8, 11)]),
    upper('Summit Walk', 10, 1, [[14, 0, '##..###########'], [15, 0, '##..###########'], [16, 0, '##..###########'], plat(11, 6, 10)]),
    upper('Plant Summit', 11, 1, [slab(0, 14), ladderTop(3, 10, 1), rect(0, 0, 1, 14)])
  ]
};

// ============================================================================
// Level 4: Toxic Waste Dump  (12 gameplay columns x 2 screens + Far Overlook
// and the two boss chamber sections copied from the test stage)
// All 10 enemies harder, sludge pools, leaking pipes and steam bursts on the
// dump floor. Kanu's spark terminal sits on the toxic front bridge (col 1, row
// 11) and opens the metal gate that guards the energy-gate pickup. The upper
// tier (ladder at col 5) holds the dark nook (generator on the upper floor)
// and drops at col 8 onto the Charged Run bridge, where the charged platforms
// climb to the life pickup. The chem-tank vault is upstairs in col 9 (ladder
// from the dump floor), and the climb at col 11 reaches the upper summit
// screens above Far Overlook. Boss: Miasma Mecha frees Posey.
// ============================================================================

const testLevel = JSON.parse(readFileSync(new URL('../data/test-level.json', import.meta.url), 'utf8'));
const SHIFT = 5 * 240; // 12 gameplay columns -> Far Overlook at column 12 (was 7)

const L4 = {
  id: 'w3-4',
  name: 'Toxic Waste Dump',
  backdrop: 'toxicdump',
  tileSize: 16,
  screenRows: 2,
  cameraMaxX: 15 * 240 - 480,
  spawn: { x: 44, y: 188, facing: 1 },
  movingPlatforms: [],
  enemies: [
    foe('dump-trash', 'trash-can-bot', 'hard', px(1, 9), 224),
    foe('dump-snake', 'pipe-snake', 'hard', px(2, 3), 224, { pathMinX: px(2, 1), pathMaxX: px(2, 6) }),
    foe('dump-drum', 'roller-drum', 'hard', px(3, 2), 224, { pathMinX: px(3, 0) + 8, pathMaxX: px(3, 7) }),
    foe('dump-rat', 'sewer-rat', 'hard', px(3, 11), 224, { pathMinX: px(3, 11), pathMaxX: px(3, 13) }),
    foe('dump-light', 'traffic-light-turret', 'hard', px(4, 12), 224),
    foe('dump-neon', 'neon-sign', 'hard', px(4, 4), 112),
    foe('dump-pigeon', 'scrap-pigeon', 'hard', px(4, 7), 112, { pathW: 56 }),
    foe('dump-valve', 'steam-valve', 'hard', px(5, 10), 224),
    foe('dump-drone', 'patrol-drone', 'hard', px(6, 5), 112, { pathW: 72 }),
    foe('dump-blob', 'sludge-blob', 'hard', px(6, 11), 120)
  ],
  hazards: [
    sludgePool(1, 4, 48),
    sludgePool(2, 8, 48),
    sludgePool(3, 8, 48),
    pipeLeak(4, 10, 196, -1),
    sludgePool(5, 4, 48),
    steamBurst(5, 8),
    pipeLeak(6, 12, 196, -1),
    sludgePool(6, 2, 48),
    sludgePool(7, 8, 48),
    steamBurst(9, 7)
  ],
  gadgets: [
    { id: 'term-toxic', type: 'spark-terminal', x: px(1, 3), feetY: 176, gates: ['gate-toxic'] },
    { id: 'gate-toxic', type: 'metal-gate', x: px(1, 11), y: 112, w: 16, h: 64 },
    { id: 'gen-toxic', type: 'generator', x: px(7, 11), feetY: py(1, 224), gates: [] },
    { id: 'dark-toxic', type: 'dark-area', x: px(7, 1), y: py(1, 112), w: 80, h: 48, requires: ['gen-toxic'] },
    { id: 'charged-a', type: 'charged-metal-platform', x: px(8, 2), y: 144, w: 48, h: 8 },
    { id: 'charged-b', type: 'charged-metal-platform', x: px(8, 7), y: 112, w: 48, h: 8 }
  ],
  barriers: [barrier('barrier-toxic', 'chem-tank', 9, 1)],
  pickups: [
    pickup('energy-1', 'weapon', px(0, 10) + 3, 224),
    pickup('energy-gate', 'weapon', px(1, 13) + 3, 176),
    pickup('health-1', 'health', px(5, 13) + 3, 224),
    pickup('energy-2', 'weapon', px(6, 14) + 3, 224),
    pickup('health-dark-toxic', 'health', px(7, 2) + 8, py(1, 160)),
    pickup('life-1', 'life', px(8, 10), 112, { respawnSeconds: 0 }),
    pickup('boss-energy-a', 'weapon', 2008 + SHIFT, 224, { respawnSeconds: 2 }),
    pickup('boss-energy-b', 'weapon', 2320 + SHIFT, 224, { respawnSeconds: 2 }),
    gem('gem-9', 9, 1)
  ],
  checkpoints: [
    checkpoint('cp-4-a', px(2, 14) + 4, 224),
    checkpoint('cp-4-b', px(5, 1), py(1, 224)),
    checkpoint('cp-4-c', px(9, 11) + 4, 224)
  ],
  gates: [],
  exit: { id: 'exit-w3-4', x: 1896 + SHIFT, y: 176, w: 24, h: 48 },
  bossRoom: {
    bossId: 'miasma-mecha',
    bossHomeX: 2168 + SHIFT,
    camera: { x: 1920 + SHIFT, section: 14, name: 'Boss Chamber' },
    arena: { left: 1952 + SHIFT, right: 2384 + SHIFT, floorY: 224, entryX: 1968 + SHIFT },
    door: { x: 1920 + SHIFT, y: 16, w: 16, h: 208 },
    entryDoor: { x: 1808 + SHIFT, y: 176, w: 16, h: 48, triggerPadX: 8, triggerPadY: 4 },
    return: { x: 1792 + SHIFT, y: 188 },
    theme: 'reactor'
  },
  palette: TOXIC_PALETTE,
  sections: [
    // ground row
    ground('Dump Gate', 0, [plat(11, 9, 12)]),
    ground('Toxic Front', 1, [plat(11, 0, 14)]),
    ground('Broken Pipes', 2, [plat(11, 2, 4), plat(10, 10, 12)]),
    ground('Sludge Channel', 3, [plat(11, 5, 8)]),
    ground('Warning Row', 4, [plat(11, 3, 6)]),
    ground('Valve Stairs', 5, [rect(12, 0, 13, 2), plat(11, 6, 9), ladder(12)]),
    ground('Blob Yard', 6, [plat(11, 4, 8)]),
    ground('Dark Nook Foot', 7, [plat(11, 5, 9)]),
    ground('Charged Run', 8, [plat(11, 0, 14), plat(7, 10, 13)]),
    ground('Last Vault Foot', 9, [plat(11, 6, 10), ladder(13)]),
    ground('Pipe Run', 10, [plat(11, 4, 8), plat(12, 10, 12)]),
    ground('Dump Summit Foot', 11, [plat(11, 6, 9), ladder(3)]),
    { name: 'Far Overlook', col: 12, row: 0, tiles: [...testLevel.sections[7].tiles] },
    { name: 'Boss Chamber West', col: 13, row: 0, tiles: [...testLevel.sections[8].tiles] },
    { name: 'Boss Chamber East', col: 14, row: 0, tiles: [...testLevel.sections[9].tiles] },
    // upper row
    upper('Dump Sky', 0, 1, sky(plat(6, 3, 8), plat(10, 9, 13))),
    upper('Dump Sky', 1, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Dump Sky', 2, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Dump Sky', 3, 1, sky(plat(6, 8, 12), plat(10, 2, 6))),
    upper('Dump Sky', 4, 1, sky(plat(6, 3, 7), plat(10, 9, 13))),
    upper('Toxic Overlook', 5, 1, [slab(0, 14), ladderTop(12), plat(11, 2, 5)]),
    upper('Toxic Ridge', 6, 1, [slab(0, 14), plat(11, 4, 8), plat(12, 10, 12)]),
    upper('Dark Nook', 7, 1, [vaultEdits(), slab(0, 14)]),
    upper('Ridge Drop', 8, 1, [slab(0, 10), plat(11, 3, 6)]),
    upper('Last Vault', 9, 1, [vaultEdits(), slab(0, 14), ladderTop(13, 10, 1)]),
    upper('Summit Path', 10, 1, [slab(0, 14), plat(11, 5, 9), plat(12, 11, 13)]),
    upper('Dump Summit', 11, 1, [slab(0, 14), ladderTop(3, 10, 1), rect(0, 0, 1, 14)]),
    upper('Dump Sky East', 12, 1, sky(plat(6, 4, 9), plat(10, 1, 5))),
    upper('Dump Sky East', 13, 1, sky(plat(7, 2, 6), plat(10, 8, 12))),
    upper('Dump Sky East', 14, 1, sky(plat(6, 3, 8), plat(10, 9, 13)))
  ]
};

const LEVELS = [L1, L2, L3, L4];
const FILE_NAMES = {
  'w3-1': 'level1_city.json',
  'w3-2': 'level2_factory.json',
  'w3-3': 'level3_chemplant.json',
  'w3-4': 'level4_toxicdump.json'
};
const GROUND_TYPES = ['trash-can-bot', 'pipe-snake', 'sewer-rat', 'roller-drum', 'traffic-light-turret', 'steam-valve'];

export { L1, L2, L3, L4, LEGEND, GROUND_TYPES };

if (import.meta.main) {
mkdirSync(new URL('../data/world3/', import.meta.url), { recursive: true });
let ok = true;
for (const lv of LEVELS) {
  const full = { ...lv, legend: LEGEND };
  const { problems, warnings, stats } = validateLevel(full, { groundTypes: GROUND_TYPES, quiet: true });
  for (const w of warnings) console.log(`  ${lv.id} note: ${w}`);
  if (problems.length) {
    ok = false;
    console.error(`INVALID ${lv.id}:`);
    for (const p of problems) console.error(`  - ${p}`);
    continue;
  }
  const file = new URL(`../data/world3/${FILE_NAMES[lv.id]}`, import.meta.url);
  writeFileSync(file, JSON.stringify(full, null, 2) + '\n');
  console.log(`${lv.id} ${lv.name}: ${stats.columns}x${stats.screenRows} screens, ${stats.width}x${stats.height}px, ${stats.reachableNodes} reachable spots, ${stats.enemies} enemies, ${stats.hazards} hazards, ${stats.gadgets} gadgets, ${stats.pickups} pickups, ${stats.barriers} barriers -> ${FILE_NAMES[lv.id]}`);
}
if (!ok) process.exit(1);
}
