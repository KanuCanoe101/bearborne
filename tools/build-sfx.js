// Builds the Step 9B sound effect files.
//   bun tools/build-sfx.js
// Reads data/sfx.json (sound list, file names, mix levels, game mappings),
// renders each sound with tools/sfx-synth.js from tools/sfx-recipes.js, writes
// assets/sfx/<id>.wav, updates the measured seconds in data/sfx.json, and
// checks that every required sound exists, is unique, and is mapped.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { renderSfx } from './sfx-synth.js';
import { encodeWav } from './music-synth.js';
import { RECIPES } from './sfx-recipes.js';

const ROOT = resolve(import.meta.dir, '..');
const SFX_JSON = resolve(ROOT, 'data/sfx.json');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const problems = [];
const warnings = [];

function fingerprint(bytes) {
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
  return (h >>> 0).toString(16);
}

const data = readJson(SFX_JSON);
const settings = readJson(resolve(ROOT, 'data/settings.json'));
const barriers = readJson(resolve(ROOT, 'data/barriers.json'));
const bosses = readJson(resolve(ROOT, 'data/bosses.json'));
const characters = readJson(resolve(ROOT, 'data/characters.json'));
const sampleRate = Number(data.sampleRate ?? 22050);
const sounds = data.sounds ?? {};

// ---------- required sounds from prompts/step_09b_sound_effects.txt ----------
const required = [
  'jump', 'land', 'footstep', 'wallSlide', 'wallJump', 'ladder', 'roll',
  'chargeCue1', 'chargeCue2',
  'shootLightning', 'chargeLightning', 'shootIce', 'chargeIce', 'shootFire', 'chargeFire', 'shootPlant', 'chargePlant',
  'shotHit', 'weakHit', 'shotWallLightning', 'shotWallIce', 'shotWallFire', 'shotWallPlant', 'enemyHit', 'enemyDefeat',
  'shieldOnLightning', 'shieldBlockLightning', 'shieldTouchLightning', 'shieldBreakLightning',
  'shieldOnIce', 'shieldBlockIce', 'shieldTouchIce', 'shieldBreakIce',
  'shieldOnFire', 'shieldBlockFire', 'shieldTouchFire', 'shieldBreakFire',
  'shieldOnPlant', 'shieldBlockPlant', 'shieldTouchPlant', 'shieldBreakPlant',
  'shieldOff', 'shieldReady',
  'hurt', 'loseLife', 'pickupLife', 'gameOver', 'continue', 'lowHealth',
  'enemyTellCharge', 'enemyTellDive', 'enemyTellShot', 'enemyShot', 'enemyShotIce', 'enemyShotFire',
  'bossDoorClose', 'bossDoorOpen', 'bossRoar', 'bossHit', 'bossPhase', 'bossDefeat', 'finalPhase2',
  'bossTellCharge', 'bossTellSpread', 'bossTellHazard', 'bossTellIcicles', 'bossTellBreath', 'bossTellSludge', 'bossTellSaw', 'bossTellGust',
  'bossCharge', 'bossShoot', 'bossHazard', 'bossReady',
  'pickupHealth', 'pickupWeapon', 'gem', 'gemCount', 'checkpoint', 'gateOpen',
  'generator', 'terminal', 'metalGate', 'lightsOn', 'metalPlatform',
  'freezeWater', 'coolPipes', 'extinguish', 'coolRoom', 'freezeSludge', 'burnSludge', 'purifySludge',
  'burnVines', 'burnWood', 'burnScrap', 'burnWaste', 'meltRock', 'meltGlass', 'meltIce', 'shatterIce',
  'rootBreak', 'freezeSeal', 'meltSeal', 'lightFire', 'lightFurnace', 'heatSwitch', 'growVines', 'sproutLeaf',
  'menuMove', 'menuConfirm', 'menuCancel', 'pause', 'pauseClose', 'save', 'stageClear', 'stageReady', 'stageIntro', 'transition',
  'switchKanu', 'switchCinder', 'switchLumi', 'switchPosey', 'locked'
];
for (const id of required) {
  if (!sounds[id]) problems.push(`missing required sound ${id}`);
  if (!RECIPES[id]) problems.push(`missing recipe for ${id}`);
}
for (const id of Object.keys(RECIPES)) {
  if (!sounds[id]) problems.push(`recipe ${id} is not listed in data/sfx.json`);
}

// ---------- render ----------
const rows = [];
const hashes = new Map();
const files = new Set();
const names = new Set();
for (const [id, snd] of Object.entries(sounds)) {
  const recipe = RECIPES[id];
  if (!recipe) { problems.push(`${id}: no recipe`); continue; }
  const expectedFile = `assets/sfx/${id}.wav`;
  if (snd.file !== expectedFile) problems.push(`${id}: file should be ${expectedFile}`);
  if (files.has(snd.file)) problems.push(`${id}: file ${snd.file} is used twice`);
  files.add(snd.file);
  if (!snd.name) problems.push(`${id}: no name`);
  if (names.has(snd.name)) problems.push(`${id}: name "${snd.name}" is used twice`);
  names.add(snd.name);
  if (!(snd.volume > 0 && snd.volume <= 1)) problems.push(`${id}: volume out of 0..1`);

  let result;
  try {
    result = renderSfx(recipe, { sampleRate, id });
  } catch (err) {
    problems.push(`${id}: render failed (${err?.message ?? err})`);
    continue;
  }
  const wav = encodeWav(result.samples, sampleRate);
  const outPath = resolve(ROOT, expectedFile);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, wav);

  const hash = fingerprint(wav);
  if (hashes.has(hash)) problems.push(`${id}: same audio as ${hashes.get(hash)}`);
  hashes.set(hash, id);

  if (result.seconds > 1.1) problems.push(`${id}: too long (${result.seconds.toFixed(2)} s)`);
  else if (result.seconds > 0.95) warnings.push(`${id}: long sound (${result.seconds.toFixed(2)} s)`);
  if (result.rms < 0.03) problems.push(`${id}: too quiet (rms ${result.rms.toFixed(3)})`);
  if (result.seam > 0.02) problems.push(`${id}: edge jump ${result.seam.toFixed(3)}`);
  const first = Math.abs(result.samples[0]);
  const last = Math.abs(result.samples[result.samples.length - 1]);
  if (first > 0.01 || last > 0.01) problems.push(`${id}: does not start or end at zero`);

  snd.seconds = +result.seconds.toFixed(3);
  snd.rms = +result.rms.toFixed(3);
  snd.bytes = wav.length;
  rows.push({ id, sec: result.seconds, rms: result.rms, bytes: wav.length, category: snd.category ?? 'misc' });
}

// ---------- mapping checks ----------
const has = (id) => Boolean(sounds[id]);
// Characters: every sound hook points at a real sound id.
for (const [cid, def] of Object.entries(characters.characters ?? {})) {
  for (const key of ['shoot', 'charged', 'shieldOn', 'shieldBlock', 'shieldTouch', 'shieldBreak', 'shieldOff', 'shieldReady', 'switch', 'locked']) {
    const ref = def.sounds?.[key];
    if (typeof ref !== 'string') problems.push(`characters.${cid}.sounds.${key}: expected a sound id`);
    else if (!has(ref)) problems.push(`characters.${cid}.sounds.${key}: unknown sound ${ref}`);
  }
}
// Barrier types and powers.
for (const [type, def] of Object.entries(barriers.types ?? {})) {
  for (const power of Object.keys(def.powers ?? {})) {
    const ref = data.barrierSounds?.[type]?.[power];
    if (!ref) problems.push(`barrierSounds.${type}.${power}: no sound`);
    else if (!has(ref)) problems.push(`barrierSounds.${type}.${power}: unknown sound ${ref}`);
  }
  for (const [power, ref] of Object.entries(data.barrierSounds?.[type] ?? {})) {
    if (power !== 'default' && !(def.powers ?? {})[power]) problems.push(`barrierSounds.${type}.${power}: barrier has no such power`);
    if (!has(ref)) problems.push(`barrierSounds.${type}.${power}: unknown sound ${ref}`);
  }
}
for (const type of Object.keys(data.barrierSounds ?? {})) {
  if (!barriers.types?.[type]) problems.push(`barrierSounds.${type}: unknown barrier type`);
}
// Boss pattern types.
const bossPatternTypes = new Set();
for (const boss of Object.values(bosses.bosses ?? {})) {
  for (const pattern of Object.values(boss.patterns ?? {})) bossPatternTypes.add(pattern.type);
}
for (const type of bossPatternTypes) {
  const ref = data.bossTells?.[type];
  if (!ref) problems.push(`bossTells.${type}: no sound`);
  else if (!has(ref)) problems.push(`bossTells.${type}: unknown sound ${ref}`);
}
for (const [type, ref] of Object.entries(data.bossTells ?? {})) {
  if (!bossPatternTypes.has(type)) problems.push(`bossTells.${type}: no boss uses this pattern type`);
  if (!has(ref)) problems.push(`bossTells.${type}: unknown sound ${ref}`);
}
// Enemy attack tell families and projectile families.
const enemyTypes = Object.keys(settings.enemies ?? {}).filter((k) => settings.enemies[k] && typeof settings.enemies[k] === 'object' && ('maxHealth' in settings.enemies[k] || 'width' in settings.enemies[k]));
const seenTell = new Map();
for (const [tellId, types] of Object.entries(data.enemyTells ?? {})) {
  if (!has(tellId)) problems.push(`enemyTells.${tellId}: unknown sound`);
  for (const type of types) {
    if (seenTell.has(type)) problems.push(`enemyTells: ${type} listed under ${seenTell.get(type)} and ${tellId}`);
    seenTell.set(type, tellId);
  }
}
for (const type of enemyTypes) {
  if (!seenTell.has(type)) problems.push(`enemyTells: enemy type ${type} has no attack tell`);
}
for (const type of seenTell.keys()) {
  if (!enemyTypes.includes(type)) problems.push(`enemyTells: unknown enemy type ${type}`);
}
if (!has(data.defaultEnemyTell)) problems.push(`defaultEnemyTell: unknown sound ${data.defaultEnemyTell}`);
const shotFamily = new Map();
for (const [id, types] of Object.entries(data.enemyShotFamilies ?? {})) {
  if (!has(id)) problems.push(`enemyShotFamilies.${id}: unknown sound`);
  for (const type of types) {
    if (!enemyTypes.includes(type)) problems.push(`enemyShotFamilies.${id}: unknown enemy type ${type}`);
    if (shotFamily.has(type)) problems.push(`enemyShotFamilies: ${type} listed twice`);
    shotFamily.set(type, id);
  }
}
if (!has(data.defaultEnemyShot)) problems.push(`defaultEnemyShot: unknown sound ${data.defaultEnemyShot}`);
// Gadget types, power suffixes, charge tones.
const gadgetTypes = ['generator', 'spark-terminal', 'metal-gate', 'dark-area', 'charged-metal-platform'];
for (const type of gadgetTypes) {
  const ref = data.gadgetSounds?.[type];
  if (!ref) problems.push(`gadgetSounds.${type}: no sound`);
  else if (!has(ref)) problems.push(`gadgetSounds.${type}: unknown sound ${ref}`);
}
for (const key of ['lightning', 'ice', 'fire', 'plant']) {
  const suffix = data.powerSuffix?.[key];
  if (!suffix || !has(`shotWall${suffix}`)) problems.push(`powerSuffix.${key}: no shotWall sound`);
  const tone = data.chargeTone?.[key];
  if (!tone || !(tone.f0 > 0) || !(tone.f1 > tone.f0) || !(tone.dur > 0)) problems.push(`chargeTone.${key}: missing or invalid`);
}
if (!(Number(settings.audio?.sfxMaster) > 0)) problems.push('settings.audio.sfxMaster is missing');

// Write the measured seconds back into the sound data file.
writeFileSync(SFX_JSON, JSON.stringify(data, null, 2) + '\n');

// ---------- report ----------
const byCat = {};
for (const r of rows) {
  byCat[r.category] = byCat[r.category] ?? { n: 0, sec: 0, bytes: 0 };
  byCat[r.category].n += 1;
  byCat[r.category].sec += r.sec;
  byCat[r.category].bytes += r.bytes;
}
for (const [cat, info] of Object.entries(byCat)) {
  console.log(`${cat.padEnd(12)} ${String(info.n).padStart(3)} sounds  ${info.sec.toFixed(2).padStart(6)} s  ${(info.bytes / 1024).toFixed(0).padStart(4)} KB`);
}
const longest = rows.slice().sort((a, b) => b.sec - a.sec).slice(0, 3);
console.log('Longest:', longest.map((r) => `${r.id} ${r.sec.toFixed(2)}s`).join(', '));
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log('  - ' + w);
}
if (problems.length) {
  console.log(`\nPROBLEMS (${problems.length}):`);
  for (const p of problems) console.log('  - ' + p);
  process.exit(1);
}
const totalSec = rows.reduce((a, r) => a + r.sec, 0);
const totalKb = rows.reduce((a, r) => a + r.bytes, 0) / 1024;
console.log(`\nOK: ${rows.length} unique sounds, ${totalSec.toFixed(1)} s, ${totalKb.toFixed(0)} KB, ${sampleRate} Hz 16-bit mono WAV.`);
