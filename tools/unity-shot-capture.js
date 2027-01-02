// Captures deterministic 480x272 web reference screenshots for the Unity
// screenshot comparison. Requires Bun and a Chromium browser (Edge or Chrome).
// Usage: bun tools/unity-shot-capture.js [--only title,options-before]
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(TOOLS_DIR, '..');
const MANIFEST_PATH = join(TOOLS_DIR, 'unity-shot-manifest.json');
const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
const referenceDir = resolve(REPO_ROOT, manifest.referenceDir ?? 'unity/reference-shots');
const width = manifest.capture?.width ?? 480;
const height = manifest.capture?.height ?? 272;
const budget = manifest.capture?.virtualTimeBudgetMs ?? 6000;

const args = process.argv.slice(2);
let only = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--only' && i + 1 < args.length) only = new Set(args[++i].split(',').map((s) => s.trim()).filter(Boolean));
}

function findBrowser() {
  const env = process.env.BROWSER_PATH || process.env.EDGE_PATH || process.env.CHROME_PATH;
  const candidates = [];
  if (env) candidates.push(env);
  if (process.platform === 'win32') {
    candidates.push(
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    );
  } else {
    candidates.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge');
  }
  for (const path of candidates) {
    if (path && existsSync(path)) return path;
  }
  return null;
}

function mimeFor(filePath) {
  switch (extname(filePath).toLowerCase()) {
    case '.html': return 'text/html; charset=utf-8';
    case '.js': return 'text/javascript; charset=utf-8';
    case '.json': return 'application/json; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    case '.png': return 'image/png';
    case '.wav': return 'audio/wav';
    case '.svg': return 'image/svg+xml';
    default: return 'application/octet-stream';
  }
}

function readPngSize(path) {
  const bytes = readFileSync(path);
  if (bytes.length < 24 || bytes.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bytes: bytes.length };
}

const browser = findBrowser();
if (!browser) {
  console.error('No Chromium browser found. Set BROWSER_PATH or EDGE_PATH to Edge/Chrome.');
  process.exit(2);
}

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  async fetch(request) {
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url).pathname); }
    catch { return new Response('Bad request', { status: 400 }); }
    if (pathname === '/') pathname = '/index.html';
    const filePath = resolve(REPO_ROOT, `.${pathname}`);
    if (filePath !== REPO_ROOT && !filePath.startsWith(REPO_ROOT + sep)) return new Response('Forbidden', { status: 403 });
    const file = Bun.file(filePath);
    if (!(await file.exists())) return new Response('Not found', { status: 404 });
    return new Response(file, { headers: { 'Cache-Control': 'no-store', 'Content-Type': mimeFor(filePath) } });
  }
});

mkdirSync(referenceDir, { recursive: true });
const baseUrl = `http://127.0.0.1:${server.port}/tools/unity-shot-harness.html`;
const screens = (manifest.screens ?? []).filter((s) => !only || only.has(s.name));
if (screens.length === 0) {
  console.error('No screens selected. Check --only or tools/unity-shot-manifest.json.');
  server.stop(true);
  process.exit(2);
}

let failed = 0;
for (const screen of screens) {
  const outPath = join(referenceDir, `${screen.name}.png`);
  const tmpDir = mkdtempSync(join(tmpdir(), 'bearborne-shot-'));
  try {
    rmSync(outPath, { force: true });
    const url = `${baseUrl}?${screen.query ?? `screen=${screen.name}`}`;
    const nativeOut = resolve(outPath).replace(/\\/g, '/');
    const browserArgs = [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--force-device-scale-factor=1',
      `--window-size=${width},${height}`,
      `--user-data-dir=${resolve(tmpDir).replace(/\\/g, '/')}`,
      `--virtual-time-budget=${budget}`,
      `--screenshot=${nativeOut}`,
      url
    ];
    // Spawn asynchronously so Bun's static server keeps answering the
    // browser's data and sprite requests while the browser runs.
    const proc = Bun.spawn([browser, ...browserArgs], {
      cwd: REPO_ROOT,
      stdout: 'ignore',
      stderr: 'pipe'
    });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { proc.kill(); } catch {}
      if (process.platform === 'win32') {
        try { Bun.spawnSync(['taskkill', '/PID', String(proc.pid), '/T', '/F'], { stdout: 'ignore', stderr: 'ignore' }); } catch {}
      }
    }, 60000);
    const exitCode = await proc.exited;
    clearTimeout(timer);
    const stderr = await new Response(proc.stderr).text();
    const size = existsSync(outPath) ? readPngSize(outPath) : null;
    if (timedOut || !size || size.width !== width || size.height !== height) {
      failed++;
      console.error(`FAIL ${screen.name}: exit=${exitCode}${timedOut ? ' timeout' : ''} ` +
        (size ? `size=${size.width}x${size.height}; ` : 'no PNG; ') + `stderr=${stderr.slice(0, 300)}`);
    } else {
      console.log(`OK   ${screen.name}: ${size.width}x${size.height}, ${size.bytes} bytes`);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

server.stop(true);
if (failed > 0) {
  console.error(`${failed} screen(s) failed to capture.`);
  process.exit(1);
}
console.log(`Captured ${screens.length} reference screenshot(s) in ${referenceDir}`);
