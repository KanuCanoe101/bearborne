// Builds the Step 8D final boss data (Rift Warden) and its two pixel-art
// frames, then writes them into data/bosses.json. Run with:
//   bun tools/build-final-boss.js
// All tunable fight numbers (segments, phases, tempo, gem ease, attacks) stay
// in the saved JSON; this tool only draws the 32 x 28 pixel maps.
import { readFileSync, writeFileSync } from 'node:fs';

const BOSSES_PATH = new URL('../data/bosses.json', import.meta.url);
const data = JSON.parse(readFileSync(BOSSES_PATH, 'utf8'));

const FINAL_BOSS = {
  id: 'final-boss',
  name: 'RIFT WARDEN',
  subtitle: 'HEART OF THE RIFT',
  artId: 'final-boss',
  width: 64,
  height: 56,
  spawn: { x: 488, feetY: 224 },
  segments: 12,
  hitsPerSegment: 5,
  contactDamage: 10,
  weakness: { weaponId: 'spark-shot', bonusHits: 1 },
  // Two health bars. Phase 2 uses a larger tempo, so every attack is faster.
  phases: [
    {
      name: 'PHASE 1',
      segments: 12,
      hitsPerSegment: 5,
      tempo: 1,
      attackOrder: ['sand-gust', 'lava-spread', 'icicle-rain', 'ice-beam', 'sludge-wave', 'spinning-saw']
    },
    {
      name: 'PHASE 2',
      segments: 10,
      hitsPerSegment: 5,
      tempo: 1.4,
      attackOrder: ['lava-spread', 'spinning-saw', 'ice-beam', 'sludge-wave', 'icicle-rain', 'sand-gust']
    }
  ],
  // All 3 rainbow gems: fewer health segments and a slower second phase.
  gemEase: { requiredGems: 3, segments: 9, secondPhaseTempo: 0.85 },
  timings: {
    introNameSeconds: 1.8,
    introReadySeconds: 1.0,
    firstAttackDelaySeconds: 0.5,
    patternGapSeconds: 0.45,
    phaseShiftSeconds: 1.1,
    defeatSeconds: 2.2
  },
  // Attacks borrowed from all three worlds: sand and lava (World 1), ice and
  // falling icicles (World 2), toxic sludge and saws (World 3).
  patterns: {
    'sand-gust': {
      type: 'sand-gust',
      label: 'SAND GUST',
      tellSeconds: 0.55,
      count: 2,
      width: 34,
      height: 56,
      speed: 150,
      push: 95,
      damage: 9,
      lifeSeconds: 3.6,
      recoverSeconds: 0.6
    },
    'lava-spread': {
      type: 'spread',
      style: 'lava',
      label: 'LAVA BOMB SPREAD',
      tellSeconds: 0.55,
      projectileCount: 5,
      spreadDegrees: 80,
      speed: 112,
      damage: 10,
      width: 8,
      height: 8,
      lifetimeSeconds: 3.2,
      recoverSeconds: 0.55
    },
    'icicle-rain': {
      type: 'icicles',
      label: 'FALLING ICICLES',
      tellSeconds: 0.55,
      count: 5,
      spacing: 48,
      width: 10,
      height: 22,
      topY: 28,
      warnSeconds: 0.4,
      fallSpeed: 250,
      damage: 10,
      recoverSeconds: 0.6
    },
    'ice-beam': {
      type: 'freeze-breath',
      label: 'ICE BEAM',
      tellSeconds: 0.6,
      breathSeconds: 0.95,
      rangeX: 320,
      height: 44,
      damage: 8,
      slowSeconds: 2.0,
      slowFactor: 0.55,
      wallCount: 0,
      recoverSeconds: 0.65
    },
    'sludge-wave': {
      type: 'sludge-wave',
      label: 'TOXIC SLUDGE WAVE',
      tellSeconds: 0.55,
      count: 2,
      speed: 140,
      width: 28,
      height: 22,
      damage: 10,
      lifeSeconds: 4.5,
      recoverSeconds: 0.6
    },
    'spinning-saw': {
      type: 'saw',
      label: 'SPINNING SAWS',
      tellSeconds: 0.55,
      count: 2,
      size: 20,
      speed: 130,
      spreadDegrees: 28,
      damage: 10,
      lifetimeSeconds: 3.2,
      bounces: 1,
      recoverSeconds: 0.55
    }
  }
};

// ---------- pixel art (32 x 28 at scale 2 = 64 x 56, matches width/height) ----------

const GW = 32;
const GH = 28;

function makeFrame(tell) {
  const g = Array.from({ length: GH }, () => Array(GW).fill('.'));
  const set = (x, y, ch) => { if (x >= 0 && x < GW && y >= 0 && y < GH) g[y][x] = ch; };
  const rect = (x, y, w, h, ch) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, ch);
  };
  const symRect = (x, y, w, h, ch) => { rect(x, y, w, h, ch); rect(GW - x - w, y, w, h, ch); };
  const ell = (cx, cy, rx, ry, ch) => {
    for (let yy = Math.floor(cy - ry); yy <= Math.ceil(cy + ry); yy++) {
      for (let xx = Math.floor(cx - rx); xx <= Math.ceil(cx + rx); xx++) {
        const dx = (xx - cx) / rx;
        const dy = (yy - cy) / ry;
        if (dx * dx + dy * dy <= 1) set(xx, yy, ch);
      }
    }
  };
  const disc = (cx, cy, r, ch) => ell(cx, cy, r, r, ch);

  const horn = tell ? 'Y' : 'G';
  const hornHi = tell ? 'W' : 'Y';
  const head = tell ? 'C' : 'S';
  const headHi = tell ? 'W' : 'L';
  const eye = tell ? 'W' : 'E';

  // Horns and crown crystal.
  symRect(5, 0, 2, 2, 'K');
  symRect(3, 2, 4, 5, 'K');
  set(6, 0, hornHi); set(25, 0, hornHi);
  set(6, 1, horn); set(25, 1, horn);
  symRect(4, 2, 3, 4, horn);
  set(5, 2, hornHi); set(26, 2, hornHi);
  set(5, 3, hornHi); set(26, 3, hornHi);
  rect(9, 4, 14, 3, 'K');
  rect(10, 4, 12, 2, horn);
  rect(12, 4, 8, 1, hornHi);
  rect(14, 1, 4, 4, 'K');
  rect(15, 2, 2, 2, 'C');
  set(15, 2, 'W');

  // Floating tail with a pink core under the torso.
  ell(15.5, 24, 6, 4, 'K');
  ell(15.5, 24, 5, 3, 'D');
  ell(15.5, 24, 5, 1.4, 'S');
  rect(14, 25, 4, 2, 'C');
  rect(15, 25, 2, 1, 'W');

  // Armored torso with gold shoulder pads.
  ell(15.5, 18, 12, 6.5, 'K');
  ell(15.5, 18, 11, 5.5, 'S');
  rect(6, 14, 2, 5, headHi);
  rect(8, 21, 16, 2, 'D');
  symRect(3, 13, 5, 4, 'K');
  symRect(4, 14, 3, 2, horn);
  set(5, 14, hornHi); set(26, 14, hornHi);

  // Three power orbs across the chest: lava, rift core, toxic.
  rect(12, 15, 1, 6, 'D');
  rect(19, 15, 1, 6, 'D');
  disc(9, 18, 3, 'K');
  disc(9, 18, 2, 'R');
  set(8, 17, 'Y');
  disc(22, 18, 3, 'K');
  disc(22, 18, 2, 'N');
  set(21, 17, 'Y');
  disc(15.5, 18, 4, 'K');
  disc(15.5, 18, 3, 'C');
  rect(15, 17, 2, 2, 'W');

  // Head: mask with two bright eyes and a grille mouth.
  ell(15.5, 8, 8, 5, 'K');
  ell(15.5, 8, 7, 4, head);
  rect(10, 6, 4, 1, headHi);
  rect(18, 6, 4, 1, headHi);
  rect(10, 7, 5, 3, 'K');
  rect(17, 7, 5, 3, 'K');
  rect(11, 7, 3, 2, eye);
  rect(18, 7, 3, 2, eye);
  rect(13, 10, 7, 2, 'K');
  rect(14, 10, 1, 2, horn);
  rect(16, 10, 1, 2, horn);
  rect(18, 10, 1, 2, horn);

  // Hanging arms with gold claws.
  symRect(0, 15, 4, 9, 'K');
  symRect(1, 16, 2, 7, 'S');
  symRect(0, 24, 2, 2, hornHi);
  symRect(3, 25, 2, 2, horn);

  return g.map((row) => row.join(''));
}

const frames = { idle: makeFrame(false), tell: makeFrame(true) };

let ok = true;
for (const [name, frame] of Object.entries(frames)) {
  if (frame.length !== GH) { console.error(`${name}: expected ${GH} rows, got ${frame.length}`); ok = false; }
  frame.forEach((row, i) => {
    if (row.length !== GW) { console.error(`${name} row ${i}: expected ${GW} cols, got ${row.length}`); ok = false; }
  });
}
if (!ok) process.exit(1);

data.bosses['final-boss'] = FINAL_BOSS;
data.art['final-boss'] = {
  scale: 2,
  offsetX: 0,
  offsetY: 0,
  palette: {
    K: 'bossOutline',
    S: 'bossStone',
    L: 'bossStoneLight',
    D: 'bossStoneDark',
    G: 'bossGold',
    Y: 'bossGoldLight',
    C: 'bossCore',
    W: 'bossCoreLight',
    E: 'bossEye',
    R: 'bossRiftOrange',
    N: 'bossRiftGreen'
  },
  frames
};
writeFileSync(BOSSES_PATH, JSON.stringify(data, null, 2) + '\n');
console.log(`final-boss: ${FINAL_BOSS.name}, ${FINAL_BOSS.phases.length} phases, ${FINAL_BOSS.phases.map((p) => p.segments).join('+')} segments, tempo ${FINAL_BOSS.phases.map((p) => p.tempo).join('/')}, art ${GW}x${GH} -> data/bosses.json`);
console.log(frames.idle.join('\n'));
