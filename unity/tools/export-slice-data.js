// Builds the Unity slice's StreamingAssets from the browser game's data and art.
// Run from the repo root with: bun unity/tools/export-slice-data.js
// Use --check to verify StreamingAssets without writing changes.
import { mkdtempSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PALETTE } from '../../src/render/default-palette.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..');
const projectRoot = resolve(here, '..', 'Bearborne');
const actualStreaming = join(projectRoot, 'Assets', 'StreamingAssets');
const checkOnly = process.argv.includes('--check');
const staging = mkdtempSync(join(tmpdir(), 'bearborne-unity-export-'));
let stagingRemoved = false;
function removeStaging() {
  if (stagingRemoved) return;
  stagingRemoved = true;
  try { rmSync(staging, { recursive: true, force: true }); } catch { /* temp cleanup is best effort */ }
}
process.on('exit', removeStaging);

// Always generate into a clean staging folder first. Normal runs sync the
// result into StreamingAssets; --check compares it without writing anything.
const streaming = staging;
const dataOut = join(streaming, 'data');
const levelsOut = join(dataOut, 'levels');
mkdirSync(levelsOut, { recursive: true });

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');

function walkFiles(root, dir = root, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(root, full, out);
    else if (entry.isFile()) out.push(relative(root, full).replace(/\\/g, '/'));
  }
  return out;
}

function compareStreaming(generatedRoot, actualRoot) {
  const problems = [];
  const generated = walkFiles(generatedRoot).sort();
  const generatedSet = new Set(generated);
  for (const rel of generated) {
    const src = join(generatedRoot, rel);
    const dst = join(actualRoot, rel);
    if (!existsSync(dst)) problems.push('missing ' + rel);
    else if (!readFileSync(src).equals(readFileSync(dst))) problems.push('changed ' + rel);
  }
  const generatedLower = new Set(generated.map((rel) => rel.toLowerCase()));
  for (const [sub, ext] of [['data', '.json'], ['audio', '.wav'], ['Bears', '.png']]) {
    const actualDir = join(actualRoot, sub);
    for (const rel of walkFiles(actualDir)) {
      if (rel.endsWith('.meta') || !rel.endsWith(ext)) continue;
      const fullRel = sub + '/' + rel;
      if (!generatedSet.has(fullRel)) {
        if (generatedLower.has(fullRel.toLowerCase())) problems.push('wrong case ' + fullRel);
        else problems.push('stale ' + fullRel);
      }
    }
  }
  if (existsSync(join(actualRoot, 'Kanu'))) problems.push('stale Kanu/ (old bear sprite folder)');
  if (existsSync(join(actualRoot, 'Kanu.meta'))) problems.push('stale Kanu.meta (old bear sprite meta)');
  return problems;
}

function syncStreaming(generatedRoot, actualRoot) {
  const generated = walkFiles(generatedRoot);
  const generatedSet = new Set(generated);
  // Windows paths are case-insensitive: delete stale files whose name differs
  // only by case (for example old gameOver.wav vs gameover.wav) so the copy
  // below creates the exact expected name.
  const generatedLower = new Map(generated.map((rel) => [rel.toLowerCase(), rel]));
  for (const [sub, ext] of [['data', '.json'], ['audio', '.wav'], ['Bears', '.png']]) {
    const actualDir = join(actualRoot, sub);
    for (const rel of walkFiles(actualDir)) {
      if (!rel.endsWith(ext)) continue;
      const fullRel = sub + '/' + rel;
      const wanted = generatedLower.get(fullRel.toLowerCase());
      if (wanted && wanted !== fullRel) {
        rmSync(join(actualDir, rel), { force: true });
        rmSync(join(actualDir, rel + '.meta'), { force: true });
      }
    }
  }
  for (const rel of generated) {
    const src = join(generatedRoot, rel);
    const dst = join(actualRoot, rel);
    mkdirSync(dirname(dst), { recursive: true });
    if (!existsSync(dst) || !readFileSync(src).equals(readFileSync(dst))) copyFileSync(src, dst);
  }
  for (const [sub, ext] of [['data', '.json'], ['audio', '.wav'], ['Bears', '.png']]) {
    const actualDir = join(actualRoot, sub);
    for (const rel of walkFiles(actualDir)) {
      if (rel.endsWith('.meta') || !rel.endsWith(ext)) continue;
      if (generatedSet.has(sub + '/' + rel)) continue;
      rmSync(join(actualDir, rel), { force: true });
    }
  }
  rmSync(join(actualRoot, 'Kanu'), { recursive: true, force: true });
  rmSync(join(actualRoot, 'Kanu.meta'), { force: true });
}

// Config files the Unity runtime reads directly.
copyFileSync(join(repoRoot, 'data', 'settings.json'), join(dataOut, 'settings.json'));
const charactersRaw = readJson(join(repoRoot, 'data', 'characters.json'));
const charactersOut = JSON.parse(JSON.stringify(charactersRaw));
for (const ch of Object.values(charactersOut.characters ?? {})) {
  if (ch?.sounds && ch.sounds.switch != null && ch.sounds.switchSound == null) ch.sounds.switchSound = ch.sounds.switch;
}
writeJson(join(dataOut, 'characters.json'), charactersOut);
copyFileSync(join(repoRoot, 'data', 'menus.json'), join(dataOut, 'menus.json'));
copyFileSync(join(repoRoot, 'data', 'music.json'), join(dataOut, 'music.json'));
const worldsRaw = readJson(join(repoRoot, 'data', 'worlds.json'));
const flattenCard = (card) => {
  if (!card) return card;
  const icon = card.bossIcon ?? {};
  const chars = Object.keys(icon.palette ?? {});
  return {
    ...card,
    iconChars: chars,
    iconColors: chars.map((ch) => icon.palette[ch]),
    iconRows: icon.rows ?? []
  };
};
writeJson(join(dataOut, 'worlds.json'), {
  ...worldsRaw,
  worlds: (worldsRaw.worlds ?? []).map(flattenCard),
  finalBoss: flattenCard(worldsRaw.finalBoss)
});
const weaponsRaw = readJson(join(repoRoot, 'data', 'weapons.json'));
writeJson(join(dataOut, 'weapons.json'), {
  weapons: Object.entries(weaponsRaw.weapons ?? {}).map(([id, w]) => ({ ...w, id }))
});

const settings = readJson(join(repoRoot, 'data', 'settings.json'));
const bossesData = readJson(join(repoRoot, 'data', 'bosses.json'));
const weaknessTable = readJson(join(repoRoot, 'data', 'weakness-table.json'));
const animations = readJson(join(repoRoot, 'data', 'animations.json'));
const font = readJson(join(repoRoot, 'data', 'pixel-font.json'));
const roomWidth = settings.room.width;
const roomHeight = settings.room.height;

// World 1 levels: Sunbaked Dunes plus the three stages that follow it.
const LEVELS = [
  { id: 'w1-1', file: 'level1_dunes.json', music: 'stage-w1-1', practice: true },
  { id: 'w1-2', file: 'level2_canyon.json', music: 'stage-w1-2', practice: false },
  { id: 'w1-3', file: 'level3_ashfall.json', music: 'stage-w1-3', practice: false },
  { id: 'w1-4', file: 'level4_volcano.json', music: 'stage-w1-4', practice: false },
  { id: 'w2-1', file: 'level1_pines.json', world: 'world2', music: 'stage-w2-1', practice: false },
  { id: 'w2-2', file: 'level2_cavern.json', world: 'world2', music: 'stage-w2-2', practice: false },
  { id: 'w2-3', file: 'level3_blizzard.json', world: 'world2', music: 'stage-w2-3', practice: false },
  { id: 'w2-4', file: 'level4_glacier.json', world: 'world2', music: 'stage-w2-4', practice: false },
  { id: 'w3-1', file: 'level1_city.json', world: 'world3', music: 'stage-w3-1', practice: false },
  { id: 'w3-2', file: 'level2_factory.json', world: 'world3', music: 'stage-w3-2', practice: false },
  { id: 'w3-3', file: 'level3_chemplant.json', world: 'world3', music: 'stage-w3-3', practice: false },
  { id: 'w3-4', file: 'level4_toxicdump.json', world: 'world3', music: 'stage-w3-4', practice: false },
  { id: 'w4-final', file: 'level_final.json', world: 'final', music: 'stage-w4-final', practice: false }
];

const animEntries = Object.entries(animations.actions).map(([name, meta]) => ({
  name,
  frames: meta.frames,
  fps: meta.fps,
  loop: Boolean(meta.loop),
  anchorX: meta.anchorX ?? settings.sprite.defaultAnchorX,
  anchorXWest: meta.anchorXWest ?? meta.anchorX ?? settings.sprite.defaultAnchorX
}));

const glyphs = Object.entries(font.glyphs).map(([ch, rows]) => ({ ch, rows }));
if (!glyphs.some((g) => g.ch === '×')) {
  glyphs.push({ ch: '×', rows: ['00000', '10001', '01010', '00100', '01010', '10001', '00000'] });
}

const ec = settings.enemies;
const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const enemyType = (key, hard) => {
  const src = { ...ec[key] };
  if (hard && src.hard) {
    const over = src.hard;
    delete src.hard;
    for (const [k, v] of Object.entries(over)) {
      if (isObj(v) && isObj(src[k])) src[k] = { ...src[k], ...v };
      else src[k] = v;
    }
  } else {
    delete src.hard;
  }
  if (typeof src.split === 'boolean') {
    src.canSplit = src.split;
    delete src.split;
  }
  return src;
};
const ENEMY_KEYS = [
  ['sand-hopper', 'sandHopper'], ['dune-crawler', 'duneCrawler'], ['sun-beetle', 'sunBeetle'],
  ['cactoid-turret', 'cactoidTurret'], ['sandstone-sentry', 'sandstoneSentry'], ['tar-pot', 'tarPot'],
  ['vulture-drone', 'vultureDrone'], ['mirage-wisp', 'mirageWisp'], ['dust-devil', 'dustDevil'],
  ['cinder-moth', 'cinderMoth'],
  ['snow-roller', 'snowRoller'], ['penguin-sledder', 'penguinSledder'], ['ice-crab', 'iceCrab'],
  ['icicle-dropper', 'icicleDropper'], ['snowman-turret', 'snowmanTurret'], ['frozen-sentinel', 'frozenSentinel'],
  ['snow-owl', 'snowOwl'], ['frozen-bat', 'frozenBat'], ['chill-wisp', 'chillWisp'], ['hail-cloud', 'hailCloud'],
  ['trash-can-bot', 'trashCanBot'], ['pipe-snake', 'pipeSnake'], ['sewer-rat', 'sewerRat'],
  ['roller-drum', 'rollerDrum'], ['traffic-light-turret', 'trafficLightTurret'], ['neon-sign', 'neonSign'],
  ['steam-valve', 'steamValve'], ['scrap-pigeon', 'scrapPigeon'], ['patrol-drone', 'patrolDrone'],
  ['sludge-blob', 'sludgeBlob']
];
const enemyConfig = {
  hitFlashSeconds: ec.hitFlashSeconds,
  defeatFlashSeconds: ec.defeatFlashSeconds,
  tellFlashSeconds: ec.tellFlashSeconds
};
for (const [key, prop] of ENEMY_KEYS) {
  enemyConfig[prop] = enemyType(key, false);
  enemyConfig[prop + 'Hard'] = enemyType(key, true);
}

function exportLevel(def) {
  const level = readJson(join(repoRoot, 'data', def.world ?? 'world1', def.file));
  const roomIds = new Set(level.rooms.map((r) => r.id));

  const rooms = level.rooms.map((source, index) => {
    const raw = source.links ?? {};
    const link = (id) => (id && roomIds.has(id) ? id : null);
    return {
      id: source.id,
      name: source.name,
      col: source.col ?? index,
      row: source.row ?? 0,
      links: { left: link(raw.left), right: link(raw.right), up: link(raw.up), down: link(raw.down) },
      tileSize: level.tileSize,
      cols: source.tiles[0].length,
      rows: source.tiles.length,
      tiles: source.tiles,
      bottomY: roomHeight
    };
  });

  const toLocal = (worldX, worldY, w = 0, h = 0) => {
    const cx = worldX + w * 0.5;
    const cy = worldY + h * 0.5;
    const col = Math.floor(cx / roomWidth);
    const row = Math.floor((roomHeight - cy - 0.0001) / roomHeight);
    const room = level.rooms.find((r) => r.col === col && r.row === row);
    if (!room) throw new Error(`No room at grid cell ${col},${row} for world point ${worldX},${worldY}`);
    const originX = room.col * roomWidth;
    const originY = -room.row * roomHeight;
    return { room: room.id, x: worldX - originX, y: worldY - originY, originX, originY };
  };

  const pickups = [];
  if (def.practice) {
    pickups.push({ id: 'pickup-weapon', room: 'r0', kind: 'weapon', gemId: '', x: 150, feetY: 224 });
  }
  for (const p of level.pickups ?? []) {
    const loc = toLocal(p.x, p.feetY);
    pickups.push({ id: p.id, room: loc.room, kind: p.kind, gemId: p.gemId ?? '', x: loc.x, feetY: loc.y });
  }

  const checkpoints = (level.checkpoints ?? []).map((cp) => {
    const loc = toLocal(cp.x, cp.feetY);
    return {
      id: cp.id,
      room: loc.room,
      x: loc.x,
      feetY: loc.y,
      respawnX: (cp.respawnX ?? cp.x) - loc.originX
    };
  });

  const barriers = (level.barriers ?? []).map((b) => {
    const loc = toLocal(b.x, b.y, b.w, b.h);
    return { id: b.id, type: b.type, room: loc.room, x: loc.x, y: loc.y, w: b.w, h: b.h };
  });

  let exit = null;
  if (level.exit) {
    const loc = toLocal(level.exit.x, level.exit.y, level.exit.w, level.exit.h);
    exit = { id: level.exit.id, room: loc.room, x: loc.x, y: loc.y, w: level.exit.w, h: level.exit.h };
  }

  let boss = null;
  if (level.bossRoom) {
    const br = level.bossRoom;
    const bdef = bossesData.bosses?.[br.bossId];
    if (bdef) {
      const arenaLoc = toLocal(br.arena.left, br.arena.floorY - 1);
      const doorLoc = toLocal(br.door.x, br.door.y, br.door.w, br.door.h);
      const entryLoc = toLocal(br.entryDoor.x, br.entryDoor.y, br.entryDoor.w, br.entryDoor.h);
      const returnLoc = toLocal(br.return.x, br.return.y);
      const phaseList = (bdef.phases ?? []).map((ph) => ({
        name: ph.name ?? '',
        segments: ph.segments ?? bdef.segments ?? 1,
        hitsPerSegment: ph.hitsPerSegment ?? bdef.hitsPerSegment ?? 1,
        tempo: ph.tempo ?? 1,
        attackOrder: ph.attackOrder ?? []
      }));
      const patternNames = [...new Set([
        ...(bdef.attackOrder ?? []),
        ...phaseList.flatMap((ph) => ph.attackOrder),
        ...Object.keys(bdef.patterns ?? {})
      ])];
      const patterns = patternNames.map((name) => {
        const pattern = { ...(bdef.patterns?.[name] ?? {}) };
        delete pattern.label;
        return { name, ...pattern };
      });
      const ease = bdef.gemEase ?? null;
      const weakTable = weaknessTable.bosses?.[br.bossId] ?? {};
      const weakDef = bdef.weakness ?? {};
      const weakness = {
        weaponId: weakTable.weaponId ?? weakDef.weaponId ?? '',
        weaponName: weakTable.weaponName ?? weakDef.weaponName ?? '',
        bonusHits: weakTable.bonusHits ?? weakDef.bonusHits ?? 1
      };
      const mergedPalette = { ...DEFAULT_PALETTE, ...(level.palette ?? {}) };
      const artDef = bossesData.art?.[bdef.artId] ?? bossesData.art?.[br.bossId];
      let art = null;
      if (artDef) {
        const chart = artDef.palette ?? {};
        const chars = Object.keys(chart);
        art = {
          scale: artDef.scale ?? 2,
          offsetX: artDef.offsetX ?? 0,
          offsetY: artDef.offsetY ?? 0,
          paletteChars: chars,
          paletteColors: chars.map((ch) => mergedPalette[chart[ch]] ?? mergedPalette[ch] ?? '#ff00ff'),
          frames: Object.entries(artDef.frames ?? {}).map(([name, rows]) => ({ name, rows }))
        };
      }
      boss = {
        bossId: br.bossId,
        name: bdef.name ?? br.bossId,
        subtitle: bdef.subtitle ?? '',
        theme: br.theme ?? '',
        arenaRoom: arenaLoc.room,
        arenaLeft: br.arena.left - arenaLoc.originX,
        arenaRight: br.arena.right - arenaLoc.originX,
        arenaFloorY: br.arena.floorY - arenaLoc.originY,
        arenaEntryX: br.arena.entryX - arenaLoc.originX,
        bossHomeX: (br.bossHomeX ?? bdef.spawn?.x ?? 0) - arenaLoc.originX,
        width: bdef.width ?? 48,
        height: bdef.height ?? 44,
        segments: bdef.segments ?? 9,
        hitsPerSegment: bdef.hitsPerSegment ?? 5,
        contactDamage: bdef.contactDamage ?? 10,
        entryRoom: entryLoc.room,
        entryDoorX: entryLoc.x,
        entryDoorY: entryLoc.y,
        entryDoorW: br.entryDoor.w,
        entryDoorH: br.entryDoor.h,
        entryPadX: br.entryDoor.triggerPadX ?? 8,
        entryPadY: br.entryDoor.triggerPadY ?? 4,
        doorX: doorLoc.x,
        doorY: doorLoc.y,
        doorW: br.door.w,
        doorH: br.door.h,
        returnX: br.return.x - returnLoc.originX,
        returnY: br.return.y - returnLoc.originY,
        introNameSeconds: bdef.timings?.introNameSeconds ?? 1.6,
        introReadySeconds: bdef.timings?.introReadySeconds ?? 1,
        firstAttackDelaySeconds: bdef.timings?.firstAttackDelaySeconds ?? 0.5,
        patternGapSeconds: bdef.timings?.patternGapSeconds ?? 0.45,
        defeatSeconds: bdef.timings?.defeatSeconds ?? 1.8,
        phaseShiftSeconds: bdef.timings?.phaseShiftSeconds ?? 1.1,
        unlockSister: bdef.unlock?.sister ?? '',
        weakness,
        attackOrder: bdef.attackOrder ?? [],
        phases: phaseList,
        gemEaseRequired: ease?.requiredGems ?? 0,
        gemEaseSegments: ease?.segments ?? 0,
        gemEaseSecondTempo: ease?.secondPhaseTempo ?? 0,
        patterns,
        art
      };
    }
  }

  const enemies = (level.enemies ?? []).map((e) => {
    const loc = toLocal(e.x, e.feetY);
    const hasRange = e.rangeMinX != null || e.rangeMaxX != null;
    const hasPath = e.pathMinX != null || e.pathMaxX != null;
    return {
      id: e.id,
      type: e.type,
      room: loc.room,
      x: loc.x,
      feetY: loc.y,
      variant: e.variant ?? '',
      pathW: e.pathW ?? 0,
      pathH: e.pathH ?? 0,
      rangeSet: hasRange,
      rangeMinX: e.rangeMinX != null ? e.rangeMinX - loc.originX : 0,
      rangeMaxX: e.rangeMaxX != null ? e.rangeMaxX - loc.originX : 0,
      pathSet: hasPath,
      pathMinX: e.pathMinX != null ? e.pathMinX - loc.originX : 0,
      pathMaxX: e.pathMaxX != null ? e.pathMaxX - loc.originX : 0,
      driftRange: e.driftRange ?? 0
    };
  });

  const hazards = (level.hazards ?? []).map((h, index) => {
    const id = h.id ?? `hazard-${index}`;
    if (h.type === 'heat-haze') {
      const loc = toLocal(h.x, h.y, h.w, h.h);
      return { id, type: h.type, room: loc.room, x: loc.x, y: loc.y, w: h.w, h: h.h };
    }
    if (h.type === 'steam-vent') {
      const w = h.w ?? 16;
      const height = h.height ?? 64;
      const feetY = h.feetY ?? 224;
      const cxWorld = h.x + w / 2;
      const loc = toLocal(cxWorld, feetY - height / 2, 0, 0);
      return {
        id, type: h.type, room: loc.room, w, h: height,
        cx: cxWorld - loc.originX, feetY: feetY - loc.originY, y: (feetY - height) - loc.originY,
        phase: h.phase ?? 0
      };
    }
    if (h.type === 'sinking-ash' || h.type === 'lava') {
      const loc = toLocal(h.x, h.y, h.w ?? 32, h.h ?? 8);
      return { id, type: h.type, room: loc.room, x: loc.x, y: loc.y, w: h.w ?? 32, h: h.h ?? 8 };
    }
    if (h.type === 'ice-floor' || h.type === 'deep-snow') {
      const loc = toLocal(h.x, h.y, h.w ?? 48, h.h ?? 8);
      return { id, type: h.type, room: loc.room, x: loc.x, y: loc.y, w: h.w ?? 48, h: h.h ?? 8 };
    }
    if (h.type === 'wind-gust') {
      const base = settings.hazards?.['wind-gust'] ?? {};
      const merged = { ...base, ...h };
      const w = merged.w ?? 96;
      const height = merged.h ?? merged.height ?? 128;
      const y = merged.y ?? 96;
      const loc = toLocal(merged.x, y, w, height);
      return {
        id, type: h.type, room: loc.room, x: loc.x, y: loc.y, w, h: height,
        dir: merged.dir ?? 1, periodSeconds: merged.periodSeconds ?? 4.4,
        activeSeconds: merged.activeSeconds ?? 1.5, warnSeconds: merged.warnSeconds ?? 0.7,
        strength: merged.strength ?? 46
      };
    }
    if (h.type === 'falling-icicle') {
      const base = settings.hazards?.['falling-icicle'] ?? {};
      const merged = { ...base, ...h };
      const w = merged.width ?? 10;
      const height = merged.height ?? 18;
      const span = merged.span ?? 16;
      const cxWorld = merged.x + span / 2;
      const floorY = merged.floorY ?? 224;
      const loc = toLocal(cxWorld, floorY - height / 2, 0, 0);
      return {
        id, type: h.type, room: loc.room, w, h: height, cx: cxWorld - loc.originX,
        topY: (merged.topY ?? 16) - loc.originY, floorY: floorY - loc.originY,
        periodSeconds: merged.periodSeconds ?? 4, warnSeconds: merged.warnSeconds ?? 0.6,
        fallSpeed: merged.fallSpeed ?? 250, damage: merged.damage ?? 10,
        triggerRangeX: merged.triggerRangeX ?? 100, impactSeconds: merged.impactSeconds ?? 0.3,
        restSeconds: merged.restSeconds ?? 0.6
      };
    }
    if (h.type === 'steam-burst') {
      const base = { ...(settings.hazards?.['steam-burst'] ?? {}), ...h };
      const w = base.w ?? base.width ?? 16;
      const height = base.height ?? 56;
      const feetY = base.feetY ?? 224;
      const cxWorld = base.x + w / 2;
      const loc = toLocal(cxWorld, feetY - height / 2, 0, 0);
      return {
        id, type: h.type, room: loc.room, w, h: height,
        cx: cxWorld - loc.originX, feetY: feetY - loc.originY, y: (feetY - height) - loc.originY,
        phase: base.phase ?? 0, periodSeconds: base.periodSeconds ?? 3.2,
        activeSeconds: base.activeSeconds ?? 0.9, warnSeconds: base.warnSeconds ?? 0.5,
        damage: base.damage ?? 10
      };
    }
    if (h.type === 'conveyor-belt') {
      const base = { ...(settings.hazards?.['conveyor-belt'] ?? {}), ...h };
      const w = base.w ?? 48;
      const height = base.h ?? base.height ?? 8;
      const y = base.y ?? 216;
      const loc = toLocal(base.x, y, w, height);
      return {
        id, type: h.type, room: loc.room, x: base.x - loc.originX, y: base.y - loc.originY,
        w, h: height, dir: base.dir ?? 1, speed: base.speed ?? 44
      };
    }
    if (h.type === 'pipe-leak') {
      const base = { ...(settings.hazards?.['pipe-leak'] ?? {}), ...h };
      const loc = toLocal(base.x, base.y, 0, 0);
      return {
        id, type: h.type, room: loc.room, x: base.x - loc.originX, y: base.y - loc.originY,
        dir: base.dir ?? 1, length: base.length ?? 44, thickness: base.thickness ?? 10,
        phase: base.phase ?? 0, periodSeconds: base.periodSeconds ?? 3.4,
        activeSeconds: base.activeSeconds ?? 0.9, warnSeconds: base.warnSeconds ?? 0.55,
        damage: base.damage ?? 9
      };
    }
    if (h.type === 'sludge-pool') {
      const base = { ...(settings.hazards?.['sludge-pool'] ?? {}), ...h };
      const loc = toLocal(base.x, base.y, base.w ?? 32, base.h ?? 8);
      return {
        id, type: h.type, room: loc.room, x: base.x - loc.originX, y: base.y - loc.originY,
        w: base.w ?? 32, h: base.h ?? 8, damage: base.damage ?? 7, tickSeconds: base.tickSeconds ?? 0.5
      };
    }
    if (h.type === 'falling-rock') {
      const w = h.width ?? 14;
      const height = h.height ?? 14;
      const span = h.span ?? 32;
      const cxWorld = h.x + span / 2;
      const floorY = h.floorY ?? 224;
      const loc = toLocal(cxWorld, floorY - height / 2, 0, 0);
      return {
        id, type: h.type, room: loc.room, w, h: height,
        cx: cxWorld - loc.originX,
        topY: (h.topY ?? 0) - loc.originY,
        floorY: floorY - loc.originY
      };
    }
    return { id, type: h.type, room: 'r0' };
  });

  const gadgets = (level.gadgets ?? []).map((g, index) => {
    const id = g.id ?? `gadget-${index}`;
    const gates = g.gates ?? [];
    const requires = g.requires ?? [];
    const base = { id, type: g.type, gates, requires };
    if (g.type === 'generator' || g.type === 'spark-terminal') {
      const w = g.w ?? (g.type === 'generator' ? 16 : 16);
      const h = g.h ?? (g.type === 'generator' ? 20 : 22);
      const feetY = g.feetY ?? 224;
      const loc = toLocal(g.x + w / 2, feetY - h / 2, 0, 0);
      return { ...base, room: loc.room, x: g.x - loc.originX, y: (feetY - h) - loc.originY, w, h };
    }
    if (g.type === 'metal-gate') {
      const w = g.w ?? 16;
      const h = g.h ?? 64;
      const loc = toLocal(g.x, g.y, w, h);
      return { ...base, room: loc.room, x: loc.x, y: loc.y, w, h };
    }
    if (g.type === 'dark-area' || g.type === 'charged-metal-platform') {
      const w = g.w ?? 48;
      const h = g.h ?? (g.type === 'dark-area' ? 112 : 8);
      const loc = toLocal(g.x, g.y, w, h);
      return { ...base, room: loc.room, x: loc.x, y: loc.y, w, h };
    }
    return base;
  });

  const targets = def.practice ? [{ id: 'target-a', room: 'r0', x: 332, feetY: 224 }] : [];

  return {
    levelId: def.id,
    levelName: level.name,
    backdrop: level.backdrop ?? 'dunes',
    music: def.music,
    rooms,
    startRoom: level.startRoom || 'r0',
    spawn: level.spawn,
    palette: { ...DEFAULT_PALETTE, ...(level.palette ?? {}) },
    targets,
    pickups,
    checkpoints,
    barriers,
    exit,
    boss,
    enemies,
    hazards,
    gadgets,
    enemyConfig,
    animations: animEntries,
    walkToRunSpeed: animations.walkToRunSpeed,
    font: {
      glyphWidth: font.glyphWidth,
      glyphHeight: font.glyphHeight,
      glyphs
    }
  };
}

for (const def of LEVELS) {
  const slice = exportLevel(def);
  writeJson(join(levelsOut, `${def.id}.json`), slice);
  if (def.id === 'w1-1') writeJson(join(dataOut, 'slice-data.json'), slice);
  if (!checkOnly) console.log(`${def.id} ${slice.levelName}: ${slice.rooms.length} rooms, ${slice.enemies.length} enemies, ${slice.hazards.length} hazards, ${slice.gadgets.length} gadgets, ${slice.barriers.length} barriers`);
}

// Copy sound effects and every music cue into StreamingAssets/audio.
const audioOut = join(streaming, 'audio');
mkdirSync(audioOut, { recursive: true });
const sfxDir = join(repoRoot, 'assets', 'sfx');
const musicDir = join(repoRoot, 'assets', 'music');
const musicNames = new Set(readdirSync(musicDir).filter((f) => f.endsWith('.wav')).map((f) => f.toLowerCase()));
for (const file of readdirSync(sfxDir)) {
  if (!file.endsWith('.wav')) continue;
  // Avoid case-only collisions with music cues on Windows (gameOver vs gameover).
  const outName = musicNames.has(file.toLowerCase()) ? 'sfx-' + file : file;
  copyFileSync(join(sfxDir, file), join(audioOut, outName));
}
for (const file of readdirSync(musicDir)) {
  if (file.endsWith('.wav')) copyFileSync(join(musicDir, file), join(audioOut, file));
}

// Copy every bear's sprite sheets the animation list needs.
const bearIds = ['kanu', 'cinder', 'lumi', 'posey'];
for (const bear of bearIds) {
  for (const anim of animEntries) {
    for (const dir of ['east', 'west']) {
      const src = join(repoRoot, 'assets', 'bears', bear, 'animations', dir, `${anim.name}.png`);
      if (!existsSync(src)) throw new Error(`Missing ${bear} sprite sheet: ${src}`);
      const dstDir = join(streaming, 'Bears', bear, dir);
      mkdirSync(dstDir, { recursive: true });
      copyFileSync(src, join(dstDir, `${anim.name}.png`));
    }
  }
}

if (checkOnly) {
  const problems = compareStreaming(staging, actualStreaming);
  removeStaging();
  if (problems.length > 0) {
    console.error('Unity StreamingAssets are out of date. Run: bun unity/tools/export-slice-data.js');
    for (const problem of problems.slice(0, 40)) console.error('  ' + problem);
    if (problems.length > 40) console.error(`  ... and ${problems.length - 40} more`);
    process.exit(1);
  }
  console.log('Unity StreamingAssets are up to date.');
} else {
  syncStreaming(staging, actualStreaming);
  removeStaging();
  console.log(`Unity world data written to ${join(actualStreaming, 'data')}`);
}
