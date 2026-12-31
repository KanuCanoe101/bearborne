// Builds the Step 9A music files.
//   bun tools/build-music.js
// Reads data/music.json (track list, file names, instruments, mappings) and
// data/music/<id>.json (scores), renders each track with tools/music-synth.js,
// writes assets/music/<id>.wav, updates the printed seconds in data/music.json,
// and checks that every required track exists and is unique.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { renderScore, encodeWav, parseTokens } from './music-synth.js';

const ROOT = resolve(import.meta.dir, '..');
const MUSIC_JSON = resolve(ROOT, 'data/music.json');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function fingerprint(bytes) {
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
  return (h >>> 0).toString(16);
}

const data = readJson(MUSIC_JSON);
const format = data.format ?? {};
const sampleRate = format.sampleRate ?? 22050;
const instruments = data.instruments ?? {};
const tracks = data.tracks ?? {};
const problems = [];
const warnings = [];
const rows = [];
const hashes = new Map();

for (const [id, track] of Object.entries(tracks)) {
  const scorePath = track.score ? resolve(ROOT, track.score) : null;
  if (!scorePath || !existsSync(scorePath)) {
    problems.push(`${id}: missing score file ${track.score}`);
    continue;
  }
  const score = { ...readJson(scorePath), id };
  const loop = track.loop !== false;
  const result = renderScore(score, instruments, { sampleRate, loop, peak: track.peak });
  warnings.push(...result.warnings);
  const wav = encodeWav(result.samples, sampleRate);
  const outPath = resolve(ROOT, track.file);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, wav);

  const hash = fingerprint(wav);
  if (hashes.has(hash)) problems.push(`${id}: same audio as ${hashes.get(hash)}`);
  hashes.set(hash, id);

  track.seconds = +result.seconds.toFixed(2);
  track.loopSeconds = +result.loopSeconds.toFixed(2);
  track.samples = result.usedN;
  track.bpm = score.bpm;
  track.bars = score.bars;
  track.wave = format.container ?? 'wav';

  if (loop) {
    // Seam jump should look like any other sample step, not one big click.
    const ratio = result.seam / Math.max(1e-6, result.typicalStep);
    if (ratio > 14) problems.push(`${id}: loop seam jump ${result.seam.toFixed(3)} (ratio ${ratio.toFixed(1)})`);
    rows.push({ id, sec: result.seconds, rms: result.rms, seam: result.seam, typ: result.typicalStep, ratio, bytes: wav.length, loop });
  } else {
    rows.push({ id, sec: result.seconds, rms: result.rms, seam: 0, typ: 0, ratio: 0, bytes: wav.length, loop });
  }
  const stepsPerBar = (score.stepsPerBeat ?? 4) * (score.beatsPerBar ?? 4);
  for (const ch of score.channels ?? []) {
    const n = parseTokens(ch.notes).length;
    if (n > 0 && n % stepsPerBar !== 0) warnings.push(`${id}: channel ${ch.inst} has ${n} steps`);
  }
}

// ---------- checks ----------
const required = [
  'title', 'select', 'gameover', 'ending', 'credits',
  'stage-w1-1', 'stage-w1-2', 'stage-w1-3', 'stage-w1-4',
  'stage-w2-1', 'stage-w2-2', 'stage-w2-3', 'stage-w2-4',
  'stage-w3-1', 'stage-w3-2', 'stage-w3-3', 'stage-w3-4',
  'boss-scorch-sphinx', 'boss-glacier-mammoth', 'boss-miasma-mecha', 'boss-rift-warden'
];
for (const id of required) {
  if (!tracks[id]) problems.push(`missing required track ${id}`);
}
const files = new Set();
const names = new Set();
for (const [id, t] of Object.entries(tracks)) {
  if (!t.file) problems.push(`${id}: no file`);
  if (files.has(t.file)) problems.push(`${id}: file ${t.file} is used twice`);
  files.add(t.file);
  if (!t.name) problems.push(`${id}: no name`);
  if (names.has(t.name)) problems.push(`${id}: name "${t.name}" is used twice`);
  names.add(t.name);
  if (t.role === 'stage' || t.role === 'boss' || t.role === 'menu') {
    if (!t.mood) problems.push(`${id}: no mood note`);
  }
}
const worlds = { world1: [], world2: [], world3: [] };
for (const id of required) {
  if (id.startsWith('stage-w1')) worlds.world1.push(id);
  if (id.startsWith('stage-w2')) worlds.world2.push(id);
  if (id.startsWith('stage-w3')) worlds.world3.push(id);
}
for (const [w, list] of Object.entries(worlds)) {
  if (list.length !== 4) problems.push(`${w}: expected 4 stage tracks, found ${list.length}`);
}
for (const [levelId, trackId] of Object.entries(data.levelTracks ?? {})) {
  if (!tracks[trackId]) problems.push(`levelTracks.${levelId}: unknown track ${trackId}`);
}
for (const [bossId, trackId] of Object.entries(data.bossTracks ?? {})) {
  if (!tracks[trackId]) problems.push(`bossTracks.${bossId}: unknown track ${trackId}`);
}
for (const [screen, trackId] of Object.entries(data.screenTracks ?? {})) {
  if (!tracks[trackId]) problems.push(`screenTracks.${screen}: unknown track ${trackId}`);
}
const stageTrackIds = Object.values(data.levelTracks ?? {});
const bossTrackIds = Object.values(data.bossTracks ?? {});
const sharedStage = stageTrackIds.filter((id) => id !== 'stage-w1-test' && stageTrackIds.indexOf(id) !== stageTrackIds.lastIndexOf(id));
if (sharedStage.length) problems.push(`level tracks shared: ${[...new Set(sharedStage)].join(', ')}`);
const sharedBoss = bossTrackIds.filter((id, i) => bossTrackIds.indexOf(id) !== i);
if (sharedBoss.length) problems.push(`boss tracks shared: ${[...new Set(sharedBoss)].join(', ')}`);
for (const [id, t] of Object.entries(tracks)) {
  for (const layer of t.layers ?? []) {
    if (!tracks[layer.track]) problems.push(`${id}: unknown layer track ${layer.track}`);
    else if (tracks[layer.track].loopSeconds !== t.loopSeconds) problems.push(`${id}: layer ${layer.track} length differs`);
  }
}

// Write the measured seconds back into the music data file.
writeFileSync(MUSIC_JSON, JSON.stringify(data, null, 2) + '\n');

for (const r of rows) {
  console.log(
    `${r.id.padEnd(26)} ${r.sec.toFixed(2).padStart(6)}s  ${(r.bytes / 1024).toFixed(0).padStart(5)} KB  rms ${r.rms.toFixed(3)}` +
    (r.loop ? `  seam ${r.seam.toFixed(4)} / step ${r.typ.toFixed(4)} (x${r.ratio.toFixed(1)})` : '  jingle')
  );
}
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
const totalMb = rows.reduce((a, r) => a + r.bytes, 0) / (1024 * 1024);
console.log(`\nOK: ${rows.length} unique tracks, ${totalSec.toFixed(1)} s, ${totalMb.toFixed(1)} MB, ${sampleRate} Hz 16-bit mono WAV.`);
