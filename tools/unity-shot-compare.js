// Compares Unity playtest/selftest screenshots with the browser reference
// screenshots captured by tools/unity-shot-capture.js. Uses only Bun/Node
// built-ins (zlib) to decode 8-bit PNG files, so it works in CI without npm.
// Usage: bun tools/unity-shot-compare.js --unity <screenshot-dir> [--refs <dir>]
//        [--only name1,name2] [--threshold 40] [--allow-missing] [--json]
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const TOOLS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(TOOLS_DIR, '..');

function fail(message) {
  console.error('ERROR: ' + message);
  process.exit(2);
}

function parseArgs(argv) {
  const opts = {
    unityDir: null,
    refsDir: null,
    manifest: join(TOOLS_DIR, 'unity-shot-manifest.json'),
    only: null,
    threshold: null,
    allowMissing: false,
    json: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--unity' && i + 1 < argv.length) opts.unityDir = argv[++i];
    else if (arg === '--refs' && i + 1 < argv.length) opts.refsDir = argv[++i];
    else if (arg === '--manifest' && i + 1 < argv.length) opts.manifest = resolve(argv[++i]);
    else if (arg === '--only' && i + 1 < argv.length) opts.only = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    else if (arg === '--threshold' && i + 1 < argv.length) opts.threshold = Number(argv[++i]);
    else if (arg === '--allow-missing') opts.allowMissing = true;
    else if (arg === '--json') opts.json = true;
    else if (!arg.startsWith('-') && !opts.unityDir) opts.unityDir = arg;
    else fail('Unknown argument: ' + arg);
  }
  if (!opts.unityDir) fail('Missing Unity screenshot directory. Usage: bun tools/unity-shot-compare.js --unity <dir>');
  return opts;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(path) {
  const bytes = readFileSync(path);
  if (bytes.length < 33) throw new Error('PNG too short');
  if (bytes[0] !== 0x89 || bytes.toString('ascii', 1, 4) !== 'PNG') throw new Error('Not a PNG file');
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat = [];
  let pos = 8;
  while (pos + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(pos);
    const type = bytes.toString('ascii', pos + 4, pos + 8);
    const body = pos + 8;
    if (body + length + 4 > bytes.length) throw new Error('Invalid PNG chunk');
    if (type === 'IHDR') {
      width = bytes.readUInt32BE(body);
      height = bytes.readUInt32BE(body + 4);
      bitDepth = bytes[body + 8];
      colorType = bytes[body + 9];
      interlace = bytes[body + 12];
    } else if (type === 'IDAT') {
      idat.push(bytes.subarray(body, body + length));
    } else if (type === 'IEND') {
      break;
    }
    pos = body + length + 4;
  }
  if (!width || !height) throw new Error('Missing PNG header');
  if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth ${bitDepth}`);
  if (interlace !== 0) throw new Error('Interlaced PNG is not supported');
  const channels = colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 6 ? 4 : 0;
  if (!channels) throw new Error(`Unsupported PNG color type ${colorType}`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const expected = height * (stride + 1);
  if (raw.length < expected) throw new Error('PNG pixel data is shorter than expected');
  const rgba = new Uint8Array(width * height * 4);
  let prev = new Uint8Array(stride);
  let cur = new Uint8Array(stride);
  let rp = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[rp++];
    for (let i = 0; i < stride; i++) {
      const value = raw[rp++];
      const a = i >= channels ? cur[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      let out;
      if (filter === 0) out = value;
      else if (filter === 1) out = value + a;
      else if (filter === 2) out = value + b;
      else if (filter === 3) out = value + ((a + b) >> 1);
      else if (filter === 4) out = value + paeth(a, b, c);
      else throw new Error('Unknown PNG filter ' + filter);
      cur[i] = out & 255;
    }
    let dst = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (channels === 4) {
        rgba[dst++] = cur[x * 4];
        rgba[dst++] = cur[x * 4 + 1];
        rgba[dst++] = cur[x * 4 + 2];
        rgba[dst++] = cur[x * 4 + 3];
      } else if (channels === 3) {
        rgba[dst++] = cur[x * 3];
        rgba[dst++] = cur[x * 3 + 1];
        rgba[dst++] = cur[x * 3 + 2];
        rgba[dst++] = 255;
      } else if (channels === 2) {
        const g = cur[x * 2];
        rgba[dst++] = g;
        rgba[dst++] = g;
        rgba[dst++] = g;
        rgba[dst++] = cur[x * 2 + 1];
      } else {
        const g = cur[x];
        rgba[dst++] = g;
        rgba[dst++] = g;
        rgba[dst++] = g;
        rgba[dst++] = 255;
      }
    }
    const swap = prev;
    prev = cur;
    cur = swap;
  }
  return { width, height, rgba };
}

function compareImages(ref, unity, threshold) {
  if (ref.width !== unity.width || ref.height !== unity.height) {
    return { error: `size ${unity.width}x${unity.height} != ${ref.width}x${ref.height}` };
  }
  const total = ref.width * ref.height;
  let changed = 0;
  let sumAbs = 0;
  let minX = ref.width, minY = ref.height, maxX = -1, maxY = -1;
  for (let y = 0; y < ref.height; y++) {
    for (let x = 0; x < ref.width; x++) {
      const i = (y * ref.width + x) * 4;
      const dr = Math.abs(ref.rgba[i] - unity.rgba[i]);
      const dg = Math.abs(ref.rgba[i + 1] - unity.rgba[i + 1]);
      const db = Math.abs(ref.rgba[i + 2] - unity.rgba[i + 2]);
      sumAbs += dr + dg + db;
      if (Math.max(dr, dg, db) > threshold) {
        changed++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return {
    changed,
    total,
    diffPercent: changed / total * 100,
    meanAbs: sumAbs / (total * 3),
    bbox: changed > 0 ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null
  };
}

const opts = parseArgs(process.argv.slice(2));
let manifest;
try { manifest = JSON.parse(readFileSync(opts.manifest, 'utf8')); }
catch (error) { fail('Could not read manifest: ' + error.message); }
const refsDir = opts.refsDir ? resolve(opts.refsDir) : resolve(REPO_ROOT, manifest.referenceDir ?? 'unity/reference-shots');
const unityDir = resolve(opts.unityDir);
const pairs = (manifest.pairs ?? []).filter((p) => !opts.only || opts.only.has(p.unity));
if (pairs.length === 0) fail('No screenshot pairs selected.');

const results = [];
let failed = 0;
for (const pair of pairs) {
  const refPath = join(refsDir, `${pair.ref}.png`);
  const unityPath = join(unityDir, `${pair.unity}.png`);
  const threshold = opts.threshold != null && Number.isFinite(opts.threshold) ? opts.threshold : (pair.threshold ?? 40);
  const maxDiff = pair.maxDiffPercent ?? 8;
  if (!existsSync(refPath)) {
    failed++;
    results.push({ pair, ok: false, detail: `missing reference ${refPath}` });
    continue;
  }
  if (!existsSync(unityPath)) {
    if (opts.allowMissing) {
      results.push({ pair, skipped: true, detail: 'missing Unity shot (allowed)' });
      continue;
    }
    failed++;
    results.push({ pair, ok: false, detail: 'missing Unity shot ' + unityPath });
    continue;
  }
  try {
    const ref = decodePng(refPath);
    const unity = decodePng(unityPath);
    const metric = compareImages(ref, unity, threshold);
    if (metric.error) {
      failed++;
      results.push({ pair, ok: false, detail: metric.error });
    } else {
      const ok = metric.diffPercent <= maxDiff;
      if (!ok) failed++;
      results.push({
        pair, ok, skipped: false,
        detail: `diff=${metric.diffPercent.toFixed(2)}% mean=${metric.meanAbs.toFixed(2)} ` +
          `limit=${maxDiff}% threshold=${threshold}` +
          (metric.bbox ? ` bbox=${metric.bbox.x},${metric.bbox.y},${metric.bbox.w},${metric.bbox.h}` : '')
      });
    }
  } catch (error) {
    failed++;
    results.push({ pair, ok: false, detail: error.message });
  }
}

if (opts.json) {
  console.log(JSON.stringify({ ok: failed === 0, failed, results }, null, 2));
} else {
  for (const r of results) {
    if (r.skipped) console.log(`SKIP ${r.pair.unity} vs ${r.pair.ref}: ${r.detail}`);
    else console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.pair.unity} vs ${r.pair.ref}: ${r.detail}`);
  }
  console.log(`Screenshot comparison: ${results.length - failed - results.filter((r) => r.skipped).length} passed, ${failed} failed` +
    (results.some((r) => r.skipped) ? `, ${results.filter((r) => r.skipped).length} skipped` : ''));
}
process.exit(failed === 0 ? 0 : 1);
