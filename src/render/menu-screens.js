// Step 7 screen rendering: title, intro, stage select, save/load files,
// options, ending, credits, game over, stage clear, and pixel-wipe
// transitions. Menus use the bitmap font from data/pixel-font.json; character
// art is always the copied bear sprite sheets.
import { OPTION_ROWS } from '../flow/flow-system.js';

const RAINBOW = ['#ff6b6b', '#ffb347', '#ffe14a', '#6fd85a', '#39e6ff', '#b07cff'];
const GEM_ROWS = [
  '....1....',
  '...121...',
  '..12321..',
  '.1234321.',
  '123454321',
  '123454321',
  '.2345432.',
  '..23432..',
  '...343...',
  '....4....'
];
const GEM_DIM = ['#3a3358', '#342e52', '#2e284a', '#292342', '#241f3c', '#1f1b36'];

// ---------- small pixel helpers ----------

function hash32(n) {
  let x = (n + 0x7ed55d16) >>> 0;
  x = (x ^ (x << 13)) >>> 0;
  x = (x ^ (x >>> 17)) >>> 0;
  x = (x ^ (x << 5)) >>> 0;
  return x >>> 0;
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function panel(ctx, x, y, w, h, { fill = '#17122e', border = '#55467f', inner = null } = {}) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (inner) {
    ctx.fillStyle = inner;
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillRect(x + 1, y + 1, 1, h - 2);
  }
  ctx.fillStyle = border;
  ctx.fillRect(x, y, w, 1);
  ctx.fillRect(x, y + h - 1, w, 1);
  ctx.fillRect(x, y, 1, h);
  ctx.fillRect(x + w - 1, y, 1, h);
}

export function drawGem(ctx, cx, cy, collected, scale = 1) {
  const colors = collected ? RAINBOW : GEM_DIM;
  const rows = GEM_ROWS.length;
  const cols = GEM_ROWS[0].length;
  const x0 = Math.round(cx - (cols * scale) / 2);
  const y0 = Math.round(cy - (rows * scale) / 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = GEM_ROWS[r][c];
      if (ch === '.') continue;
      ctx.fillStyle = colors[Number(ch) - 1] ?? RAINBOW[0];
      ctx.fillRect(x0 + c * scale, y0 + r * scale, scale, scale);
    }
  }
  if (collected) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x0 + 3 * scale, y0 + 2 * scale, scale, scale);
    ctx.fillRect(x0 + 4 * scale, y0 + 1 * scale, scale, scale);
  }
}

function drawBossIcon(ctx, icon, x, y, scale) {
  if (!icon?.rows) return 16 * scale;
  const palette = icon.palette ?? {};
  for (let r = 0; r < icon.rows.length; r++) {
    const row = icon.rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
    }
  }
  return icon.rows[0].length * scale;
}

function drawBear(ctx, view, bear, action, frame, cx, bottomY, size, alpha = 1) {
  const image = view.assets?.get(bear, 'east', action);
  const destX = Math.round(cx - size / 2);
  const destY = Math.round(bottomY - size);
  if (!image) {
    ctx.save();
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = '#7561aa';
    ctx.fillRect(destX + size * 0.25, destY + size * 0.25, size * 0.5, size * 0.5);
    ctx.restore();
    return;
  }
  const cell = 64;
  const f = Math.max(0, frame | 0);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, f * cell, 0, cell, cell, destX, destY, size, size);
  ctx.restore();
}

function bearFrame(view, action, time, fps = 8, loop = true) {
  const meta = view.animations?.actions?.[action];
  if (!meta) return 0;
  const raw = Math.floor(time * (meta.fps ?? fps));
  return loop ? raw % meta.frames : Math.min(raw, meta.frames - 1);
}

function drawPadlock(ctx, x, y, scale = 1, color = '#9b93b4', body = '#5b5478') {
  // 9 x 11 padlock at scale 1.
  ctx.fillStyle = color;
  ctx.fillRect(x + 2 * scale, y, 5 * scale, 1 * scale);
  ctx.fillRect(x + 1 * scale, y + 1 * scale, 2 * scale, 1 * scale);
  ctx.fillRect(x + 6 * scale, y + 1 * scale, 2 * scale, 1 * scale);
  ctx.fillRect(x, y + 2 * scale, 1 * scale, 5 * scale);
  ctx.fillRect(x + 8 * scale, y + 2 * scale, 1 * scale, 5 * scale);
  ctx.fillStyle = body;
  ctx.fillRect(x, y + 6 * scale, 9 * scale, 5 * scale);
  ctx.fillStyle = '#241d36';
  ctx.fillRect(x + 4 * scale, y + 8 * scale, 1 * scale, 2 * scale);
  ctx.fillRect(x + 3 * scale, y + 8 * scale, 3 * scale, 1 * scale);
}

function drawBoltCursor(ctx, x, y, color, scale = 1) {
  // Small lightning bolt cursor, 7 x 10 at scale 1.
  ctx.fillStyle = color;
  ctx.fillRect(x + 3 * scale, y, 3 * scale, 2 * scale);
  ctx.fillRect(x + 2 * scale, y + 2 * scale, 3 * scale, 2 * scale);
  ctx.fillRect(x + 1 * scale, y + 4 * scale, 5 * scale, 2 * scale);
  ctx.fillRect(x + 2 * scale, y + 6 * scale, 3 * scale, 2 * scale);
  ctx.fillRect(x + 1 * scale, y + 8 * scale, 2 * scale, 2 * scale);
}

function drawBolt(ctx, points, color, thick = 2, glow = null) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const steps = Math.max(1, Math.round(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(x1 + ((x2 - x1) * s) / steps);
      const y = Math.round(y1 + ((y2 - y1) * s) / steps);
      if (glow) {
        ctx.fillStyle = glow;
        ctx.fillRect(x - thick - 1, y - thick - 1, thick * 2 + 2, thick * 2 + 2);
      }
    }
  }
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const steps = Math.max(1, Math.round(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(x1 + ((x2 - x1) * s) / steps);
      const y = Math.round(y1 + ((y2 - y1) * s) / steps);
      ctx.fillStyle = color;
      ctx.fillRect(x - 1, y - 1, thick, thick);
    }
  }
}

function drawStars(ctx, W, t, count, maxY, alpha = 1) {
  for (let i = 0; i < count; i++) {
    const h = hash32(i * 17 + 3);
    const x = h % W;
    const y = (h >> 9) % maxY;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (1.2 + (i % 5) * 0.35) + i));
    const size = (h >> 17) % 7 === 0 ? 2 : 1;
    ctx.globalAlpha = alpha * tw;
    ctx.fillStyle = i % 9 === 0 ? '#ffe66b' : (i % 4 === 0 ? '#9fdcff' : '#fff6e0');
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;
}

function drawDuneStrip(ctx, W, H, baseY, amp, freq, phase, color, shade = null) {
  for (let x = 0; x < W; x += 4) {
    const wave = Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase * 1.7) * amp * 0.3;
    const y = Math.round(baseY + wave);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 4, H - y);
    if (shade) {
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 4, 2);
    }
  }
}

function drawLockedNote(ctx, flow, text, W, y, font) {
  if (!text) return false;
  const color = flow.messageKind === 'warn' ? '#ff9b6a' : (flow.messageKind === 'ok' ? '#9be05a' : '#ffe66b');
  font.draw(ctx, text, W / 2, y, { align: 'center', color, outline: '#120c28' });
  return true;
}

// ---------- shared background bits ----------

function drawNightSky(ctx, W, H, t, top = '#0e0a24', mid = '#25164a') {
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = mid;
  ctx.fillRect(0, 104, W, 64);
  ctx.fillStyle = '#3c1f5c';
  ctx.fillRect(0, 168, W, 30);
  drawStars(ctx, W, t, 46, 150);
}

// ---------- title ----------

function drawTitle(ctx, game, W, H, view) {
  const flow = game.flow;
  const menus = game.menus.title ?? {};
  const font = game.font;
  const t = flow.time;

  // Night sky bands, sunset glow, and stars.
  ctx.fillStyle = '#0e0a24';
  ctx.fillRect(0, 0, W, 126);
  ctx.fillStyle = '#25164a';
  ctx.fillRect(0, 126, W, 40);
  ctx.fillStyle = '#5b2a63';
  ctx.fillRect(0, 166, W, 30);
  ctx.fillStyle = '#c2544f';
  ctx.fillRect(0, 196, W, 18);
  ctx.fillStyle = '#ff9a4a';
  ctx.fillRect(0, 214, W, 14);
  drawStars(ctx, W, t, 54, 132);

  // Crescent moon.
  ctx.fillStyle = '#fff0c0';
  for (let y = -15; y <= 15; y++) {
    for (let x = -15; x <= 15; x++) {
      if (x * x + y * y <= 225) ctx.fillRect(44 + x, 44 + y, 1, 1);
    }
  }
  ctx.fillStyle = '#0e0a24';
  for (let y = -14; y <= 14; y++) {
    for (let x = -14; x <= 14; x++) {
      if (x * x + y * y <= 196) ctx.fillRect(52 + x, 40 + y, 1, 1);
    }
  }

  // Lightning flash behind the logo every few seconds.
  const flashPhase = t % 3.4;
  const flashing = flashPhase < 0.16 || (flashPhase > 0.24 && flashPhase < 0.32);
  if (flashing) {
    ctx.fillStyle = 'rgba(255, 240, 150, 0.12)';
    ctx.fillRect(0, 0, W, 214);
    const jag = [[62, 0], [84, 34], [66, 38], [96, 78], [80, 82], [108, 128]];
    drawBolt(ctx, jag, '#fff8c0', 3, 'rgba(255, 225, 74, 0.35)');
    const jag2 = [[430, 8], [414, 30], [428, 34], [408, 62]];
    drawBolt(ctx, jag2, '#fff8c0', 2, 'rgba(255, 225, 74, 0.3)');
  }

  // Distant ruins and dunes.
  ctx.fillStyle = '#1d1238';
  ctx.fillRect(24, 180, 12, 44);
  ctx.fillRect(40, 172, 14, 52);
  ctx.fillRect(18, 174, 42, 8);
  ctx.fillRect(446, 184, 12, 40);
  ctx.fillRect(430, 190, 12, 34);
  drawDuneStrip(ctx, W, H, 232, 5, 0.021, 0.6, '#241544', '#3a2258');
  drawDuneStrip(ctx, W, H, 246, 4, 0.03, 2.2, '#180f30', '#2a1a48');

  // Copy of Kanu's own idle-front sprite, enlarged, with a spark aura.
  const aura = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.globalAlpha = 0.25 + aura * 0.35;
  ctx.fillStyle = '#39e6ff';
  ctx.fillRect(384 - 34, 150, 3, 3);
  ctx.fillRect(384 + 30, 130, 3, 3);
  ctx.fillRect(384 - 40, 190, 2, 2);
  ctx.fillRect(384 + 20, 104, 2, 2);
  ctx.fillStyle = '#ffe14a';
  ctx.fillRect(384 - 24, 118, 2, 2);
  ctx.fillRect(384 + 36, 172, 2, 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(10, 6, 24, 0.45)';
  ctx.fillRect(356, 226, 60, 5);
  const frame = bearFrame(view, 'idle-front', t);
  drawBear(ctx, view, 'kanu', 'idle-front', frame, 384, 236, 128);

  // Logo: outlined pixel letters with a gold two-tone fill.
  font.draw(ctx, menus.name ?? 'BEARBORNE', W / 2, 18, {
    scale: 5, align: 'center', outline: '#120a2a', shadow: '#3c1f5c', shadowOffset: 1,
    gradient: { top: '#fff3a8', bottom: '#ffb02e', split: 3 }
  });
  // Small highlight line under the logo.
  ctx.fillStyle = '#ffd45e';
  ctx.fillRect(W / 2 - 138, 57, 276, 1);
  ctx.fillStyle = '#3a1f5c';
  ctx.fillRect(W / 2 - 132, 58, 264, 1);

  font.draw(ctx, menus.subtitle ?? 'LIGHTNING QUEST', W / 2, 64, {
    scale: 2, align: 'center', outline: '#120a2a', color: '#39e6ff', shadow: '#0c1930', shadowOffset: 1
  });
  font.draw(ctx, menus.tagline ?? '', W / 2, 86, {
    scale: 1, align: 'center', color: '#cfc6e4', outline: '#120a2a'
  });

  // Title menu.
  panel(ctx, 58, 106, 214, 122, { fill: 'rgba(20, 13, 44, 0.86)', border: '#6a55a0', inner: 'rgba(255, 255, 255, 0.06)' });
  flow.titleItems.forEach((item, i) => {
    const y = 118 + i * 20;
    const selected = i === flow.titleCursor;
    const color = selected
      ? (item.enabled ? '#ffe66b' : '#b08a8f')
      : (item.enabled ? '#fff3cf' : '#5f5878');
    if (selected) {
      drawBoltCursor(ctx, 70, y - 1, item.enabled ? '#ffe66b' : '#b08a8f', 1);
      ctx.fillStyle = 'rgba(255, 212, 94, 0.10)';
      ctx.fillRect(84, y - 4, 180, 17);
    }
    font.draw(ctx, item.label, 92, y, { scale: 2, color, shadow: '#120a2a', shadowOffset: 1 });
    if (!item.enabled) drawPadlock(ctx, 242, y + 2, 1, '#7d7499', '#4a4463');
  });

  // Bottom note strip: message, disabled-item note, or the footer hint.
  const selected = flow.titleItems[flow.titleCursor];
  const note = flow.message ?? (!selected?.enabled ? menus.disabledNote?.[selected?.id] : null);
  if (note) {
    const warn = flow.message ? flow.messageKind : 'warn';
    const color = warn === 'warn' ? '#ff9b6a' : (warn === 'ok' ? '#9be05a' : '#ffe66b');
    font.draw(ctx, note, W / 2, 238, { align: 'center', color, outline: '#120a2a' });
  }
  font.draw(ctx, menus.footer ?? 'W/S SELECT   J CONFIRM', W / 2, 252, {
    align: 'center', color: '#b9afd2', outline: '#120a2a'
  });
}

// ---------- intro ----------

function drawIntroArt(ctx, game, W, H, view, art, t) {
  const cx = W / 2;
  if (art === 'sisters') {
    const sisters = [
      { bear: 'lumi', color: '#7fd8ff', x: 128 },
      { bear: 'cinder', color: '#ff7a2e', x: 240 },
      { bear: 'posey', color: '#6fd85a', x: 352 }
    ];
    for (const s of sisters) {
      ctx.fillStyle = '#120c28';
      ctx.fillRect(s.x - 40, 118, 80, 6);
      drawBear(ctx, view, s.bear, 'idle-front', bearFrame(view, 'idle-front', t), s.x, 122, 96);
      // Translucent crystal cage in the sister's power color.
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 36, 34, 72, 88);
      ctx.globalAlpha = 0.85;
      for (let bx = s.x - 34; bx <= s.x + 30; bx += 16) ctx.fillRect(bx, 32, 3, 90);
      ctx.globalAlpha = 0.5;
      ctx.fillRect(s.x - 38, 56, 76, 3);
      ctx.fillRect(s.x - 38, 96, 76, 3);
      ctx.globalAlpha = 1;
      drawPadlock(ctx, s.x - 6, 26, 2, '#c9c2de', '#4a4463');
    }
  } else if (art === 'kanu') {
    const glow = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.globalAlpha = 0.14 + glow * 0.12;
    ctx.fillStyle = '#39e6ff';
    ctx.fillRect(cx - 70, 30, 140, 96);
    ctx.globalAlpha = 1;
    drawBear(ctx, view, 'kanu', 'idle-front', bearFrame(view, 'idle-front', t), cx, 124, 128);
    const flick = Math.floor(t * 10) % 2;
    drawBolt(ctx, [[cx - 78, 34], [cx - 62, 54], [cx - 74, 58], [cx - 58, 86]], '#ffe14a', 2, 'rgba(57,230,255,0.4)');
    drawBolt(ctx, [[cx + 78, 30], [cx + 62, 50], [cx + 76, 56], [cx + 58, 90]], '#39e6ff', 2, 'rgba(255,225,74,0.4)');
    if (flick) {
      ctx.fillStyle = '#fff8c0';
      ctx.fillRect(cx - 92, 66, 3, 3);
      ctx.fillRect(cx + 88, 44, 3, 3);
    }
  } else {
    // Three large rainbow gems floating in a dark cave glow.
    const bob = Math.sin(t * 2.2) * 3;
    const xs = [150, 240, 330];
    for (let i = 0; i < 3; i++) {
      const gy = 78 + Math.sin(t * 2.2 + i * 1.3) * 4 + bob * 0.2;
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = RAINBOW[i * 2];
      ctx.fillRect(xs[i] - 26, gy - 26, 52, 52);
      ctx.globalAlpha = 1;
      drawGem(ctx, xs[i], gy, true, 4);
      const sp = (t * 3 + i * 1.7) % 3;
      if (sp < 1) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(xs[i] - 24 + ((i * 13 + Math.floor(t * 12)) % 30), gy - 24 + ((i * 7 + Math.floor(t * 9)) % 30), 2, 2);
      }
    }
  }
}

function drawIntro(ctx, game, W, H, view) {
  const flow = game.flow;
  const data = game.menus.intro ?? {};
  const slides = data.slides ?? [];
  const slide = slides[clamp(flow.introIndex, 0, slides.length - 1)] ?? { heading: '', lines: [], art: 'gems' };
  const font = game.font;
  const t = flow.time;

  drawNightSky(ctx, W, H, t);
  drawDuneStrip(ctx, W, H, 150, 4, 0.03, 1.4, '#170f30', '#2b1a4c');

  // Slide art panel and caption.
  font.draw(ctx, 'INTRO', 12, 8, { color: '#756c94', outline: '#120a2a' });
  drawIntroArt(ctx, game, W, H, view, slide.art, t);

  panel(ctx, 34, 150, W - 68, 78, { fill: 'rgba(16, 11, 36, 0.92)', border: '#6a55a0', inner: 'rgba(255,255,255,0.06)' });
  font.draw(ctx, slide.heading, W / 2, 161, { scale: 2, align: 'center', color: '#ffe66b', shadow: '#3a1f5c', shadowOffset: 1 });
  (slide.lines ?? []).forEach((line, i) => {
    font.draw(ctx, line, W / 2, 185 + i * 12, { align: 'center', color: '#f4efe4' });
  });

  // Slide dots and hints.
  slides.forEach((_, i) => {
    const x = W / 2 - (slides.length * 10) / 2 + i * 10 + 3;
    ctx.fillStyle = i === flow.introIndex ? '#ffe66b' : '#55467f';
    ctx.fillRect(x, 240, 5, 5);
  });
  font.draw(ctx, data.skipHint ?? 'J: NEXT   K: SKIP', W / 2, 254, { align: 'center', color: '#b9afd2', outline: '#120a2a' });
}

// ---------- stage select ----------

function drawWorldCard(ctx, game, view, world, x, y, w, h, selected, t) {
  const flow = game.flow;
  const menus = game.menus.select ?? {};
  const font = game.font;
  const c = world.colors ?? {};
  const cleared = flow.worldCleared(world);
  const free = flow.sisterUnlocked(world.sister);
  const collected = flow.gemCollected(world.gemId ?? world.id);
  const level = (world.levels ?? [])[0];
  const playable = (world.levels ?? []).filter((l) => !l.test);

  // Card background in the world's theme colors.
  panel(ctx, x, y, w, h, {
    fill: '#150f2c',
    border: selected ? '#ffe66b' : (cleared ? '#75f0a4' : '#55467f'),
    inner: selected ? 'rgba(255, 230, 107, 0.35)' : 'rgba(255,255,255,0.05)'
  });
  ctx.fillStyle = c.sky ?? '#241a44';
  ctx.fillRect(x + 2, y + 2, w - 4, 38);
  ctx.fillStyle = c.mid ?? '#4a3a78';
  ctx.globalAlpha = 0.55;
  ctx.fillRect(x + 2, y + 26, w - 4, 22);
  ctx.globalAlpha = 1;
  // Theme silhouettes: dunes, ice peaks, or skyline.
  ctx.fillStyle = c.accent ?? '#ffd45e';
  ctx.globalAlpha = 0.3;
  if (world.id === 'w1') {
    for (let dx = 0; dx < w - 4; dx += 4) {
      const dy = Math.round(10 + Math.sin(dx * 0.07 + 0.5) * 4);
      ctx.fillRect(x + 2 + dx, y + 2 + 20 - dy + 12, 4, 40);
    }
  } else if (world.id === 'w2') {
    for (let i = 0; i < 5; i++) {
      const px = x + 100 + i * 26;
      const ph = 14 + (i % 3) * 7;
      for (let k = 0; k < ph; k++) ctx.fillRect(px - k + ph, y + 28 - k + 12, (k * 2) + 1, 1);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const bx = x + 146 + i * 13;
      const bh = 10 + ((i * 7) % 13);
      ctx.fillRect(bx, y + 40 - bh, 9, bh);
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = c.ground ?? '#3a2a5a';
  ctx.globalAlpha = 0.5;
  ctx.fillRect(x + 2, y + h - 16, w - 4, 14);
  ctx.globalAlpha = 1;

  // Boss icon panel.
  const px = x + 6;
  const py = y + 9;
  const ps = 58;
  panel(ctx, px, py, ps, ps, { fill: '#0d0920', border: c.accent ?? '#7561aa' });
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(px + 2, py + 2, ps - 4, 14);
  const iconX = px + Math.round((ps - 16 * 3) / 2);
  const iconY = py + Math.round((ps - 14 * 3) / 2) + 1;
  drawBossIcon(ctx, world.bossIcon, iconX, iconY, 3);
  // World number badge.
  ctx.fillStyle = c.accent ?? '#ffd45e';
  ctx.fillRect(px, py, 12, 11);
  font.draw(ctx, String(world.number ?? ''), px + 4, py + 2, { color: '#150f2c' });
  if (cleared) {
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(px - 1, py + ps - 12, ps + 2, 12);
    font.draw(ctx, 'CLEARED', px + ps / 2, py + ps - 10, { align: 'center', color: '#2a1a08' });
  }

  // Gem slot in the top-right corner.
  drawGem(ctx, x + w - 18, y + 14, collected, 1);
  if (collected) {
    const sp = Math.floor(t * 6) % 4;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + w - 26 + sp, y + 5 + (sp % 2), 1, 1);
  }

  // Text lines. Theme lines are kept short so they fit the card.
  const tx = x + 70;
  font.draw(ctx, world.name, tx, y + 9, { color: '#fff3cf' });
  font.draw(ctx, world.theme, tx, y + 21, { color: c.accent ?? '#ffd45e' });
  font.draw(ctx, `BOSS ${world.bossName}`, tx, y + 33, { color: '#ffd45e' });
  if (cleared) {
    font.draw(ctx, menus.cleared ?? 'CLEARED', tx, y + 45, { color: '#75f0a4' });
  } else if (level) {
    const count = playable.length || 1;
    const openText = count > 1 ? `OPEN - ${count} STAGES` : (menus.open ?? 'OPEN - PLAY STAGE');
    font.draw(ctx, openText, tx, y + 45, { color: '#9be05a' });
  } else {
    font.draw(ctx, world.comingSoon ?? 'COMING SOON', tx, y + 45, { color: '#a79fbe' });
  }
  font.draw(ctx, `SISTER ${(world.sister ?? '').toUpperCase()}: ${free ? 'FREE' : 'LOCKED'}`, tx, y + 57, {
    color: free ? c.accent ?? '#ffe66b' : '#a79fbe'
  });
  // Stage count / test stage hint on the last line.
  const first = playable[0] ?? level;
  const stageText = first ? `${first.label ?? 'STAGE'}: ${first.name}` : 'NO STAGES LOADED YET';
  font.draw(ctx, stageText, x + 9, y + h - 11, { color: first ? '#cfc6e4' : '#756c94' });
  if (playable.length > 0) {
    font.draw(ctx, `${playable.length} STAGE${playable.length === 1 ? '' : 'S'}`, x + w - 8, y + h - 11, { align: 'right', color: '#cfc6e4' });
  }
}

function drawFinalCard(ctx, game, view, x, y, w, h, selected, t) {
  const flow = game.flow;
  const font = game.font;
  const fb = game.worlds.finalBoss ?? {};
  const c = fb.colors ?? {};
  const unlocked = flow.finalUnlocked();
  const cleared = flow.finalCleared();
  const freed = flow.sistersFreed();
  const need = flow.sistersNeeded;

  panel(ctx, x, y, w, h, {
    fill: '#100a22',
    border: selected ? '#ffe66b' : (unlocked ? (cleared ? '#75f0a4' : '#ff5bd1') : '#55467f'),
    inner: selected ? 'rgba(255, 230, 107, 0.35)' : 'rgba(255,255,255,0.05)'
  });
  ctx.fillStyle = c.sky ?? '#1a0b2e';
  ctx.fillRect(x + 2, y + 2, w - 4, 40);
  ctx.fillStyle = c.mid ?? '#4a1250';
  ctx.globalAlpha = 0.6;
  ctx.fillRect(x + 2, y + 28, w - 4, 24);
  ctx.globalAlpha = 1;

  // Icon panel with lock overlay until all sisters are free.
  const px = x + 6;
  const py = y + 9;
  const ps = 58;
  panel(ctx, px, py, ps, ps, { fill: '#0b0718', border: unlocked ? '#ff5bd1' : '#5a4a86' });
  drawBossIcon(ctx, fb.bossIcon, px + Math.round((ps - 48) / 2), py + Math.round((ps - 42) / 2) + 1, 3);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  if (!unlocked) {
    ctx.fillStyle = 'rgba(8, 5, 18, 0.62)';
    ctx.fillRect(px + 1, py + 1, ps - 2, ps - 2);
    // Chains across the icon.
    ctx.fillStyle = '#8b84a3';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(px + 15 + i * 7, py + 12, 5, 3);
      ctx.fillRect(px + 15 + i * 7, py + 43, 5, 3);
    }
    ctx.fillRect(px + 10, py + 23, 38, 3);
    ctx.fillRect(px + 10, py + 32, 38, 3);
    drawPadlock(ctx, px + 20, py + 18, 2, '#c9c2de', '#4a4463');
  } else {
    ctx.globalAlpha = 0.35 + pulse * 0.4;
    ctx.fillStyle = '#ff5bd1';
    ctx.fillRect(px + 1, py + 1, ps - 2, 2);
    ctx.fillRect(px + 1, py + ps - 3, ps - 2, 2);
    ctx.globalAlpha = 1;
  }
  // Final boss tag.
  ctx.fillStyle = unlocked ? '#ff5bd1' : '#5a4a86';
  ctx.fillRect(px, py, 20, 11);
  font.draw(ctx, 'FB', px + 4, py + 2, { color: unlocked ? '#2a0a24' : '#d6cfe8' });

  // Sister seal pips at the top-right: one per sealed sister.
  for (let i = 0; i < need; i++) {
    const sx = x + w - 14 - i * 12;
    const sy = y + 9;
    const sealed = i < (need - freed);
    ctx.fillStyle = '#0d0920';
    ctx.fillRect(sx, sy, 10, 10);
    ctx.fillStyle = sealed ? '#ff5b6b' : '#75f0a4';
    ctx.fillRect(sx + 1, sy + 1, 8, 8);
    ctx.fillStyle = '#0d0920';
    ctx.fillRect(sx + 4, sy + 3, 2, 4);
  }

  const tx = x + 70;
  font.draw(ctx, fb.name ?? 'FINAL BOSS', tx, y + 9, { color: '#fff3cf' });
  font.draw(ctx, fb.subtitle ?? '', tx, y + 21, { color: '#ff8ad8' });
  font.draw(ctx, `SISTERS FREED ${freed}/${need}`, tx, y + 33, { color: '#ffd45e' });
  if (unlocked) {
    font.draw(ctx, cleared ? 'CLEARED' : 'OPEN - ALL SISTERS FREE', tx, y + 45, {
      color: cleared ? '#75f0a4' : (pulse > 0.4 ? '#ffe66b' : '#ff9be0')
    });
  } else {
    font.draw(ctx, 'LOCKED', tx, y + 45, { color: '#ff7a6b' });
  }
  font.draw(ctx, unlocked ? (cleared ? 'GAME COMPLETE' : 'FINAL BATTLE') : 'FREE ALL 3 SISTERS', tx, y + 57, {
    color: unlocked ? (cleared ? '#ffe66b' : '#9be05a') : '#a79fbe'
  });
  font.draw(ctx, unlocked ? (cleared ? 'FINAL BOSS DEFEATED' : 'ENTER THE HEART OF THE RIFT') : 'SEALED BY THREE SISTERS', x + 9, y + h - 11, {
    color: unlocked ? '#cfc6e4' : '#756c94'
  });
}

function drawSelect(ctx, game, W, H, view) {
  const flow = game.flow;
  const menus = game.menus.select ?? {};
  const font = game.font;
  const t = flow.time;
  const worldsList = game.worlds.worlds ?? [];

  // Background.
  ctx.fillStyle = '#0d0920';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#151030';
  ctx.fillRect(0, 26, W, H - 26);
  // Faint diagonal stripes.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let i = -H; i < W; i += 24) {
    for (let y = 0; y < H; y += 4) ctx.fillRect(i + y, y, 8, 2);
  }

  // Header.
  ctx.fillStyle = '#120c28';
  ctx.fillRect(0, 0, W, 26);
  ctx.fillStyle = '#ffd45e';
  ctx.fillRect(0, 25, W, 1);
  font.draw(ctx, menus.heading ?? 'STAGE SELECT', 12, 8, {
    scale: 2, color: '#ffe66b', shadow: '#3a1f5c', shadowOffset: 1
  });
  const cur = flow.save.currentSlot;
  const fileText = cur == null ? 'NO FILE' : `${menus.fileLabel ?? 'FILE'} ${cur + 1}`;
  font.draw(ctx, fileText, W - 12, 6, { align: 'right', color: '#cfc6e4' });
  font.draw(ctx, `WORLDS ${flow.debugState().worldsCleared}/3   GEMS ${flow.gemsCollected()}/${game.save.gemIds.length}`, W - 12, 16, {
    align: 'right', color: '#ffe66b'
  });

  // 2x2 grid: three worlds and the final boss.
  const cards = [
    { x: 10, y: 32, w: 226, h: 96 },
    { x: 244, y: 32, w: 226, h: 96 },
    { x: 10, y: 134, w: 226, h: 96 },
    { x: 244, y: 134, w: 226, h: 96 }
  ];
  for (let i = 0; i < 4; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const selected = flow.selectCursor.col === col && flow.selectCursor.row === row;
    const r = cards[i];
    if (selected) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.globalAlpha = 0.18 + pulse * 0.14;
      ctx.fillStyle = '#ffe66b';
      ctx.fillRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
      ctx.globalAlpha = 1;
    }
    if (i < worldsList.length) drawWorldCard(ctx, game, view, worldsList[i], r.x, r.y, r.w, r.h, selected, t);
    else drawFinalCard(ctx, game, view, r.x, r.y, r.w, r.h, selected, t);
  }

  // Bottom bar: sisters, gems, message, and hints.
  ctx.fillStyle = '#120c28';
  ctx.fillRect(0, 234, W, H - 234);
  ctx.fillStyle = '#55467f';
  ctx.fillRect(0, 234, W, 1);

  font.draw(ctx, menus.sistersLabel ?? 'SISTERS', 10, 242, { color: '#ffd45e' });
  const bears = ['kanu', 'cinder', 'lumi', 'posey'];
  const bearNames = { kanu: 'KANU', cinder: 'CINDER', lumi: 'LUMI', posey: 'POSEY' };
  bears.forEach((id, i) => {
    const bx = 64 + i * 26;
    const unlocked = id === 'kanu' || flow.sisterUnlocked(id);
    ctx.fillStyle = '#0d0920';
    ctx.fillRect(bx, 238, 22, 20);
    ctx.fillStyle = unlocked ? '#55467f' : '#2c2548';
    ctx.fillRect(bx, 238, 22, 1);
    ctx.fillRect(bx, 257, 22, 1);
    ctx.fillRect(bx, 238, 1, 20);
    ctx.fillRect(bx + 21, 238, 1, 20);
    drawBear(ctx, view, id, 'idle-front', 0, bx + 11, 258, 26, unlocked ? 1 : 0.22);
    if (!unlocked) drawPadlock(ctx, bx + 7, 244, 1, '#8b84a3', '#3a3358');
    if (unlocked && id !== 'kanu') {
      ctx.fillStyle = '#75f0a4';
      ctx.fillRect(bx + 18, 240, 2, 2);
    }
  });
  // Rainbow gem slots for the three worlds, right-aligned in the bottom bar.
  const gemIds = game.save.gemIds;
  font.draw(ctx, menus.gemsLabel ?? 'GEMS', 372, 242, { color: '#ffd45e' });
  gemIds.forEach((gemId, i) => {
    drawGem(ctx, 402 + i * 15, 247, flow.gemCollected(gemId), 1);
  });
  font.draw(ctx, `${flow.gemsCollected()}/${gemIds.length}`, 442, 243, { scale: 1, color: '#fff3cf' });

  if (flow.message) {
    drawLockedNote(ctx, flow, flow.message, W, 261, font);
  } else {
    const target = flow.selectTarget();
    let hint = menus.footer ?? '';
    if (target.kind === 'final' && flow.finalUnlocked()) hint = flow.finalCleared() ? 'J: REMATCH THE FINAL BOSS' : 'J: ENTER THE FINAL BATTLE';
    font.draw(ctx, hint, W / 2, 261, { align: 'center', color: '#b9afd2', outline: '#120a28' });
  }
}

// ---------- save / load files ----------

function fileActionLabel(mode, slot, isCurrent, pending) {
  if (mode === 'load') {
    if (!slot) return { text: 'EMPTY', color: '#756c94' };
    return isCurrent ? { text: 'CURRENT', color: '#ffe66b' } : { text: 'LOAD', color: '#9be05a' };
  }
  if (mode === 'new') {
    if (!slot) return { text: 'START HERE', color: '#9be05a' };
    return pending ? { text: 'PRESS J AGAIN', color: '#ff7a6b' } : { text: 'OVERWRITE', color: '#ff9b6a' };
  }
  if (!slot) return { text: 'SAVE HERE', color: '#9be05a' };
  if (isCurrent) return { text: 'SAVE AGAIN', color: '#9be05a' };
  return pending ? { text: 'PRESS J AGAIN', color: '#ff7a6b' } : { text: 'OVERWRITE', color: '#ff9b6a' };
}

function drawFiles(ctx, game, W, H) {
  const flow = game.flow;
  const texts = game.menus.files ?? {};
  const font = game.font;
  const mode = flow.filesMode;
  const heading = mode === 'new' ? (texts.newHeading ?? 'NEW GAME - CHOOSE FILE')
    : (mode === 'save' ? (texts.saveHeading ?? 'SAVE FILES') : (texts.loadHeading ?? 'LOAD FILE'));
  const sub = mode === 'new' ? (texts.newSub ?? '') : (mode === 'save' ? (texts.saveSub ?? '') : (texts.loadSub ?? ''));

  ctx.fillStyle = '#0d0920';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#151030';
  ctx.fillRect(0, 40, W, H - 40);
  ctx.fillStyle = '#120c28';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = '#ffd45e';
  ctx.fillRect(0, 37, W, 1);
  font.draw(ctx, heading, 12, 7, { scale: 2, color: '#ffe66b', shadow: '#3a1f5c', shadowOffset: 1 });
  font.draw(ctx, sub, W - 12, 22, { align: 'right', color: '#b9afd2', outline: '#120c28' });

  const gemTotal = game.save.gemIds.length;
  const worldsTotal = (game.worlds.worlds ?? []).length;
  for (let i = 0; i < game.save.slotCount; i++) {
    const slot = game.save.getSlot(i);
    const y = 44 + i * 58;
    const x = 14;
    const w = W - 28;
    const h = 52;
    const selected = flow.fileCursor === i;
    const isCurrent = game.save.currentSlot === i;
    const pending = flow.pendingOverwrite === i;
    const state = fileActionLabel(mode, slot, isCurrent, pending);

    panel(ctx, x, y, w, h, {
      fill: selected ? '#251c4c' : '#181230',
      border: selected ? '#ffe66b' : (slot ? '#55467f' : '#342c55'),
      inner: selected ? 'rgba(255, 230, 107, 0.3)' : 'rgba(255,255,255,0.04)'
    });
    if (selected) drawBoltCursor(ctx, x - 11, y + 20, '#ffe66b', 1);

    const g = slot?.gems?.length ?? 0;
    const sisters = slot?.unlockedSisters ?? [];
    const cleared = slot?.clearedLevels?.length ?? 0;
    const bosses = slot?.beatenBosses?.length ?? 0;

    // File name, then the sisters unlocked in this file.
    font.draw(ctx, `FILE ${i + 1}`, x + 12, y + 9, { scale: 2, color: slot ? '#fff3cf' : '#8b84a3', shadow: '#120a2a', shadowOffset: 1 });
    font.draw(ctx, slot ? sisters.map((s) => s.toUpperCase()).join(' ') : (texts.empty ?? 'EMPTY'), x + 12, y + 32, {
      color: slot ? '#9fdcff' : '#756c94'
    });

    // Gem count right next to the file, with a gem icon.
    drawGem(ctx, x + 166, y + 19, g > 0, 1);
    font.draw(ctx, `${texts.gems ?? 'GEMS'} ${g}/${gemTotal}`, x + 182, y + 10, {
      scale: 2, color: g > 0 ? '#ffe66b' : '#8b84a3', shadow: '#120a2a', shadowOffset: 1
    });
    // Step 8D: a finished save file shows COMPLETE next to its gem count.
    if (slot?.completed) {
      font.draw(ctx, texts.complete ?? 'COMPLETE', x + 296, y + 12, { color: '#75f0a4', shadow: '#120a2a', shadowOffset: 1 });
    }
    const worldCleared = slot
      ? (game.worlds.worlds ?? []).filter((wd) => slot.beatenBosses.includes(wd.bossId)).length
      : 0;
    font.draw(ctx, `${texts.worlds ?? 'WORLDS'} ${worldCleared}/${worldsTotal}   BOSSES ${bosses}   LEVELS ${cleared}`, x + 182, y + 32, {
      color: '#b9afd2'
    });

    // Action label on the right.
    font.draw(ctx, state.text, x + w - 12, y + 10, { align: 'right', color: state.color });
    if (isCurrent) {
      ctx.fillStyle = '#ffe66b';
      ctx.fillRect(x + w - 56, y + 24, 44, 11);
      font.draw(ctx, texts.current ?? 'CURRENT', x + w - 34, y + 26, { align: 'center', color: '#2a1a08' });
    }
    if (slot) {
      const time = slot.updatedAt ? new Date(slot.updatedAt) : null;
      if (time) {
        const stamp = `${String(time.getMonth() + 1).padStart(2, '0')}/${String(time.getDate()).padStart(2, '0')} ${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
        font.draw(ctx, stamp, x + w - 12, y + 36, { align: 'right', color: '#756c94' });
      }
    }
  }

  // Bottom note: message, empty-file hint, or the overwrite warning.
  if (flow.message) {
    drawLockedNote(ctx, flow, flow.message, W, 228, font);
  } else if (flow.pendingOverwrite !== null) {
    const n = flow.pendingOverwrite + 1;
    font.draw(ctx, `PRESS J AGAIN TO OVERWRITE FILE ${n}`, W / 2, 228, { align: 'center', color: '#ff9b6a', outline: '#120a28' });
  } else {
    const slot = game.save.getSlot(flow.fileCursor);
    let note = '';
    if (flow.filesMode === 'load' && !slot) note = texts.noFile ?? 'THIS FILE IS EMPTY';
    else if (flow.filesMode === 'new' && !slot) note = texts.emptyHint ?? '';
    else if (flow.filesMode === 'new' && slot) note = 'FILE HAS A SAVE - PRESS J TWICE TO OVERWRITE';
    else if (flow.filesMode === 'save' && game.save.currentSlot === flow.fileCursor) note = 'CURRENT FILE - PRESS J TO SAVE AGAIN';
    font.draw(ctx, note, W / 2, 228, { align: 'center', color: '#b9afd2', outline: '#120a28' });
  }
  font.draw(ctx, texts.footer ?? 'W/S FILE   J CONFIRM   K BACK', W / 2, 252, { align: 'center', color: '#b9afd2', outline: '#120a28' });
  font.draw(ctx, 'SAVE FILES HOLD: LEVELS, BOSSES, SISTERS, GEMS, SETTINGS', W / 2, 263, {
    align: 'center', color: '#756c94', outline: '#120a28'
  });
}

// ---------- options ----------

function drawOptions(ctx, game, W, H) {
  const flow = game.flow;
  const texts = game.menus.options ?? {};
  const font = game.font;
  const opts = flow.save.options;
  const rows = OPTION_ROWS;

  ctx.fillStyle = '#0d0920';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#151030';
  ctx.fillRect(0, 34, W, H - 34);
  drawStars(ctx, W, flow.time, 24, 70, 0.5);
  ctx.fillStyle = '#120c28';
  ctx.fillRect(0, 0, W, 32);
  ctx.fillStyle = '#ffd45e';
  ctx.fillRect(0, 31, W, 1);
  font.draw(ctx, texts.heading ?? 'OPTIONS', 12, 6, { scale: 2, color: '#ffe66b', shadow: '#3a1f5c', shadowOffset: 1 });

  panel(ctx, 44, 46, W - 88, 164, { fill: '#17122e', border: '#6a55a0', inner: 'rgba(255,255,255,0.06)' });

  rows.forEach((row, i) => {
    const y = 62 + i * 38;
    const selected = flow.optionRow === i;
    if (selected) {
      ctx.fillStyle = 'rgba(255, 212, 94, 0.09)';
      ctx.fillRect(50, y - 8, W - 100, 34);
      drawBoltCursor(ctx, 54, y + 1, '#ffe66b', 1);
    }
    const label = texts.rows?.[row] ?? row.toUpperCase();
    font.draw(ctx, label, 70, y, { scale: 2, color: selected ? '#ffe66b' : '#fff3cf', shadow: '#120a2a', shadowOffset: 1 });

    if (row === 'scale' || row === 'map') {
      const val = row === 'scale'
        ? (opts.pixelScale === 'auto' ? (texts.scaleAuto ?? 'AUTO') : `${opts.pixelScale}X`)
        : (opts.mazeMap !== false ? (texts.mapOn ?? 'ON') : (texts.mapOff ?? 'OFF'));
      font.draw(ctx, '<', 320, y, { scale: 2, color: selected ? '#39e6ff' : '#756c94' });
      font.draw(ctx, val, 372, y, { scale: 2, align: 'center', color: selected ? '#39e6ff' : '#cfc6e4' });
      font.draw(ctx, '>', 420, y, { scale: 2, color: selected ? '#39e6ff' : '#756c94' });
    } else {
      const value = row === 'music' ? opts.musicVolume : opts.sfxVolume;
      const bx = 260;
      const bw = 128;
      const bh = 12;
      const by = y + 1;
      ctx.fillStyle = '#0d0920';
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = '#2a2149';
      ctx.fillRect(bx, by, bw, bh);
      const fill = Math.round(clamp(value, 0, 1) * bw);
      if (fill > 0) {
        ctx.fillStyle = row === 'music' ? '#39e6ff' : '#ffd45e';
        ctx.fillRect(bx, by, fill, bh);
        ctx.fillStyle = row === 'music' ? '#d6fbff' : '#fff3a8';
        ctx.fillRect(bx, by, fill, 2);
      }
      ctx.strokeStyle = selected ? '#ffe66b' : '#55467f';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      font.draw(ctx, `${Math.round(value * 100)}%`, 446, y, { scale: 2, align: 'right', color: '#fff3cf' });
    }
  });

  const row = rows[flow.optionRow];
  const note = row === 'scale' ? (texts.scaleNote ?? '') : row === 'map' ? (texts.mapNote ?? '') : (texts.savedNote ?? '');
  font.draw(ctx, note, W / 2, 220, { align: 'center', color: '#cfc6e4', outline: '#120a28' });
  const desc = game.flow.progress
    ? `SAVED IN FILE ${(flow.save.currentSlot ?? 0) + 1} AND FOR THE NEXT START`
    : 'SAVED FOR THE NEXT START';
  font.draw(ctx, desc, W / 2, 232, { align: 'center', color: '#756c94', outline: '#120a28' });
  if (flow.message) drawLockedNote(ctx, flow, flow.message, W, 246, font);
  font.draw(ctx, texts.footer ?? 'W/S ROW   A/D CHANGE   K BACK', W / 2, 258, { align: 'center', color: '#b9afd2', outline: '#120a28' });
}

// ---------- how to play ----------

function drawHowTo(ctx, game, W, H) {
  const flow = game.flow;
  const texts = game.menus.howto ?? {};
  const pages = texts.pages ?? [];
  const total = Math.max(1, pages.length);
  const pageIndex = clamp(flow.howtoPage, 0, total - 1);
  const page = pages[pageIndex] ?? { title: '', lines: [] };
  const font = game.font;

  ctx.fillStyle = '#0d0920';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#151030';
  ctx.fillRect(0, 32, W, H - 32);
  drawStars(ctx, W, flow.time, 24, 70, 0.5);
  ctx.fillStyle = '#120c28';
  ctx.fillRect(0, 0, W, 32);
  ctx.fillStyle = '#ffd45e';
  ctx.fillRect(0, 31, W, 1);
  font.draw(ctx, texts.heading ?? 'HOW TO PLAY', 12, 6, { scale: 2, color: '#ffe66b', shadow: '#3a1f5c', shadowOffset: 1 });
  font.draw(ctx, `${pageIndex + 1} / ${total}`, W - 12, 10, { align: 'right', color: '#cfc6e4' });

  panel(ctx, 26, 42, W - 52, 182, { fill: '#17122e', border: '#6a55a0', inner: 'rgba(255,255,255,0.06)' });
  font.draw(ctx, page.title ?? '', W / 2, 54, { scale: 2, align: 'center', color: '#ffe66b', shadow: '#3a1f5c', shadowOffset: 1 });
  ctx.fillStyle = '#55467f';
  ctx.fillRect(48, 74, W - 96, 1);
  (page.lines ?? []).forEach((line, i) => {
    font.draw(ctx, line, W / 2, 86 + i * 17, { align: 'center', color: '#f4efe4' });
  });

  // Page dots.
  for (let i = 0; i < total; i++) {
    const x = W / 2 - (total * 10) / 2 + i * 10 + 3;
    ctx.fillStyle = i === pageIndex ? '#ffe66b' : '#55467f';
    ctx.fillRect(x, 206, 5, 5);
  }

  font.draw(ctx, texts.footer ?? 'A/D: PAGE   J: NEXT   K: BACK', W / 2, 236, { align: 'center', color: '#b9afd2', outline: '#120a2a' });
  if (texts.padFooter) {
    font.draw(ctx, texts.padFooter, W / 2, 252, { align: 'center', color: '#b9afd2', outline: '#120a2a' });
  }
}

// ---------- ending and credits ----------

function drawEndingArt(ctx, game, W, H, view, art, t) {
  const bears = ['cinder', 'lumi', 'posey', 'kanu'];
  const xs = [120, 200, 280, 360];
  // Small floating gems on the gem slide.
  if (art === 'gems') {
    for (let i = 0; i < 3; i++) {
      const gx = 70 + i * 170;
      const gy = 96 + Math.sin(t * 2 + i * 1.4) * 5;
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = RAINBOW[i * 2];
      ctx.fillRect(gx - 18, gy - 20, 36, 40);
      ctx.globalAlpha = 1;
      drawGem(ctx, gx, gy, true, 3);
    }
  }
  bears.forEach((bear, i) => {
    ctx.fillStyle = 'rgba(12, 8, 28, 0.4)';
    ctx.fillRect(xs[i] - 14, 198, 28, 3);
    drawBear(ctx, view, bear, 'idle-front', bearFrame(view, 'idle-front', t + i * 0.2), xs[i], 200, 72);
  });
}

function drawEnding(ctx, game, W, H, view) {
  const flow = game.flow;
  const data = game.menus.ending ?? {};
  const slides = data.slides ?? [];
  const slide = slides[clamp(flow.endingIndex, 0, Math.max(0, slides.length - 1))] ?? { heading: '', lines: [], art: 'heroes' };
  const font = game.font;
  const t = flow.time;

  // Dawn sky over the dunes.
  ctx.fillStyle = '#1a1240';
  ctx.fillRect(0, 0, W, 92);
  ctx.fillStyle = '#3c2060';
  ctx.fillRect(0, 92, W, 34);
  ctx.fillStyle = '#7a326e';
  ctx.fillRect(0, 126, W, 24);
  ctx.fillStyle = '#c2546a';
  ctx.fillRect(0, 150, W, 18);
  ctx.fillStyle = '#ff8f5a';
  ctx.fillRect(0, 168, W, 14);
  ctx.fillStyle = '#ffcf7a';
  ctx.fillRect(0, 182, W, 14);
  drawStars(ctx, W, t, 26, 80, 0.7);
  // Rising sun.
  ctx.fillStyle = '#fff0b0';
  for (let y = -24; y <= 24; y++) {
    for (let x = -24; x <= 24; x++) {
      if (x * x + y * y <= 576) ctx.fillRect(W / 2 + x, 186 + y, 1, 1);
    }
  }
  ctx.fillStyle = 'rgba(255, 240, 176, 0.2)';
  for (let y = -36; y <= 36; y += 2) {
    for (let x = -36; x <= 36; x += 2) {
      if (x * x + y * y <= 1296 && x * x + y * y > 576) ctx.fillRect(W / 2 + x, 186 + y, 2, 2);
    }
  }
  drawDuneStrip(ctx, W, H, 196, 4, 0.024, 0.8, '#2e1a4a', '#4a2a66');
  drawDuneStrip(ctx, W, H, 204, 3, 0.03, 2.4, '#1d1136', '#33205a');

  drawEndingArt(ctx, game, W, H, view, slide.art, t);

  // Caption panel.
  panel(ctx, 26, 206, W - 52, 52, { fill: 'rgba(14, 10, 30, 0.9)', border: '#ffd45e', inner: 'rgba(255, 212, 94, 0.25)' });
  font.draw(ctx, slide.heading, W / 2, 211, { scale: 2, align: 'center', color: '#ffe66b', shadow: '#3a1f5c', shadowOffset: 1 });
  (slide.lines ?? []).forEach((line, i) => {
    font.draw(ctx, line, W / 2, 229 + i * 10, { align: 'center', color: '#f4efe4' });
  });

  slides.forEach((_, i) => {
    ctx.fillStyle = i === flow.endingIndex ? '#ffe66b' : '#55467f';
    ctx.fillRect(W / 2 - (slides.length * 8) / 2 + i * 8 + 2, 262, 4, 4);
  });
  font.draw(ctx, data.hint ?? 'J: NEXT   K: SKIP', W - 8, 261, { align: 'right', color: '#b9afd2', outline: '#120a28' });
}

function drawCredits(ctx, game, W, H) {
  const flow = game.flow;
  const data = game.menus.credits ?? {};
  const font = game.font;
  const lines = data.lines ?? [];

  ctx.fillStyle = '#0b0820';
  ctx.fillRect(0, 0, W, H);
  drawStars(ctx, W, flow.time, 60, H, 0.85);
  ctx.fillStyle = 'rgba(11, 8, 32, 0.72)';
  ctx.fillRect(0, 0, W, 16);
  ctx.fillRect(0, H - 16, W, 16);
  ctx.fillStyle = '#ffd45e';
  ctx.fillRect(0, 15, W, 1);
  ctx.fillRect(0, H - 16, W, 1);
  font.draw(ctx, data.hint ?? 'J: FAST FORWARD   K: FINISH', W / 2, 5, { align: 'center', color: '#b9afd2' });

  // Keep the scrolling credit lines between the two yellow border lines.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 16, W, H - 32);
  ctx.clip();
  const startY = 40;
  lines.forEach((line, i) => {
    const y = startY + i * 14 - flow.creditsScroll;
    if (line.style === 'gap') return;
    if (line.style === 'title') {
      font.draw(ctx, line.text, W / 2, y, {
        scale: 2, align: 'center', color: '#ffe66b', outline: '#3a1f5c', shadow: '#120a2a', shadowOffset: 1
      });
    } else if (line.style === 'head') {
      font.draw(ctx, line.text, W / 2, y, { align: 'center', color: '#39e6ff', outline: '#120a2a' });
    } else {
      font.draw(ctx, line.text, W / 2, y, { align: 'center', color: '#f4efe4', outline: '#120a2a' });
    }
  });
  ctx.restore();

  font.draw(ctx, data.heading ?? 'CREDITS', 8, H - 12, { color: '#756c94' });
}

// ---------- stage overlays: game over, stage clear ----------

function drawGameOver(ctx, game, W, H) {
  const flow = game.flow;
  const texts = game.menus.gameover ?? {};
  const font = game.font;
  const items = texts.items ?? ['CONTINUE', 'STAGE SELECT'];

  ctx.fillStyle = 'rgba(12, 5, 16, 0.86)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#3a0f1a';
  ctx.fillRect(0, 52, W, 66);
  ctx.fillStyle = '#ff5b6b';
  ctx.fillRect(0, 52, W, 2);
  ctx.fillRect(0, 116, W, 2);

  font.draw(ctx, texts.title ?? 'GAME OVER', W / 2, 66, {
    scale: 4, align: 'center', outline: '#2a0a14', shadow: '#5a1420', shadowOffset: 1,
    gradient: { top: '#ffd6a8', bottom: '#ff5a4a', split: 3 }
  });
  font.draw(ctx, texts.subtitle ?? 'OUT OF LIVES', W / 2, 104, { align: 'center', color: '#ffb0a0' });
  font.draw(ctx, `GEMS ${flow.gemsCollected()}/${game.save.gemIds.length}   WORLDS CLEARED ${flow.debugState().worldsCleared}/3`, W / 2, 134, {
    align: 'center', color: '#b9afd2'
  });

  items.forEach((label, i) => {
    const y = 162 + i * 24;
    const selected = flow.gameoverCursor === i;
    const w = font.measure(label, 2);
    if (selected) {
      const pulse = 0.5 + 0.5 * Math.sin(flow.time * 6);
      drawBoltCursor(ctx, W / 2 - w / 2 - 20, y - 2, pulse > 0.3 ? '#ffe66b' : '#ffd45e', 1);
    }
    font.draw(ctx, label, W / 2, y, {
      scale: 2, align: 'center', color: selected ? '#ffe66b' : '#fff3cf', shadow: '#120a2a', shadowOffset: 1
    });
  });

  font.draw(ctx, texts.continueNote ?? '', W / 2, 216, { align: 'center', color: '#cfc6e4', outline: '#120a28' });
  font.draw(ctx, texts.footer ?? 'W/S SELECT   J CONFIRM   R RETRY STAGE', W / 2, 248, {
    align: 'center', color: '#b9afd2', outline: '#120a28'
  });
}

function drawStageClear(ctx, game, W, H) {
  const flow = game.flow;
  const texts = game.menus.clear ?? {};
  const font = game.font;
  const t = flow.time;

  ctx.fillStyle = 'rgba(10, 7, 24, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(18, 13, 36, 0.92)';
  ctx.fillRect(0, 60, W, 92);
  ctx.fillStyle = '#ffd45e';
  ctx.fillRect(0, 60, W, 2);
  ctx.fillRect(0, 150, W, 2);

  font.draw(ctx, texts.title ?? 'STAGE CLEAR', W / 2, 72, {
    scale: 3, align: 'center', outline: '#120a2a', shadow: '#3a1f5c', shadowOffset: 1,
    gradient: { top: '#d6fbff', bottom: '#39e6ff', split: 3 }
  });
  font.draw(ctx, texts.saved ?? 'LEVEL CLEARED - PROGRESS SAVED', W / 2, 108, { align: 'center', color: '#ffe66b' });
  font.draw(ctx, `GEMS ${flow.gemsCollected()}/${game.save.gemIds.length}   SISTERS FREE ${flow.sistersFreed()}/${flow.sistersNeeded}`, W / 2, 122, {
    align: 'center', color: '#cfc6e4'
  });
  font.draw(ctx, texts.footer ?? 'J: STAGE SELECT   R: PLAY AGAIN', W / 2, 135, { align: 'center', color: '#fff3cf' });

  // Falling sparkles.
  for (let i = 0; i < 10; i++) {
    const x = (hash32(i * 31 + 5) % W);
    const y = 60 + ((hash32(i * 13 + 7) + Math.floor(t * 18)) % 92);
    ctx.fillStyle = i % 2 === 0 ? '#ffe66b' : '#39e6ff';
    ctx.fillRect(x, y, 2, 2);
  }
}

// ---------- transition wipe ----------

const TILE = 16;
let wipeRanks = null;

function getWipeRanks(cols, rows) {
  const n = cols * rows;
  if (wipeRanks && wipeRanks.n === n) return wipeRanks.ranks;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash32(a * 97 + 11) - hash32(b * 97 + 11));
  const ranks = new Array(n);
  order.forEach((cell, rank) => { ranks[cell] = rank / n; });
  wipeRanks = { n, ranks };
  return ranks;
}

export function drawTransition(ctx, flow, W, H) {
  const k = flow.transitionProgress();
  if (k <= 0) return;
  const cols = Math.ceil(W / TILE);
  const rows = Math.ceil(H / TILE);
  const ranks = getWipeRanks(cols, rows);
  ctx.fillStyle = '#070512';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (ranks[r * cols + c] < k) ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
    }
  }
}

// ---------- level select (Step 8A) ----------

function drawLevels(ctx, game, W, H) {
  const flow = game.flow;
  const font = game.font;
  const t = flow.time;
  const world = flow.levelsWorld();
  const levels = flow.levelsList();
  const c = world?.colors ?? {};
  const accent = c.accent ?? '#ffd45e';
  const gemId = world?.gemId ?? world?.id ?? 'w1';
  const collected = flow.gemCollected(gemId);

  // Background.
  ctx.fillStyle = '#0d0920';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#151030';
  ctx.fillRect(0, 26, W, H - 26);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let i = -H; i < W; i += 24) {
    for (let y = 0; y < H; y += 4) ctx.fillRect(i + y, y, 8, 2);
  }

  // Header.
  ctx.fillStyle = '#120c28';
  ctx.fillRect(0, 0, W, 26);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 25, W, 1);
  font.draw(ctx, world?.name ?? 'LEVEL SELECT', 12, 8, {
    scale: 2, color: '#ffe66b', shadow: '#3a1f5c', shadowOffset: 1
  });
  const cur = flow.save.currentSlot;
  const fileText = cur == null ? 'NO FILE' : `FILE ${cur + 1}`;
  font.draw(ctx, fileText, W - 12, 6, { align: 'right', color: '#cfc6e4' });
  font.draw(ctx, `GEMS ${flow.gemsCollected()}/${game.save.gemIds.length}   CLEARED ${levels.filter((l) => !l.test && flow.levelCleared(l.id)).length}/${levels.filter((l) => !l.test).length}`, W - 12, 16, {
    align: 'right', color: '#ffe66b'
  });

  // Level rows.
  const x = 14;
  const w = W - 28;
  const rh = 30;
  const gap = 3;
  const top = 34;
  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i];
    const y = top + i * (rh + gap);
    const selected = flow.levelCursor === i;
    const cleared = flow.levelCleared(lv.id);
    panel(ctx, x, y, w, rh, {
      fill: selected ? '#1d1642' : '#150f2c',
      border: selected ? '#ffe66b' : (cleared ? '#75f0a4' : '#55467f'),
      inner: selected ? 'rgba(255, 230, 107, 0.35)' : 'rgba(255,255,255,0.05)'
    });
    if (selected) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.globalAlpha = 0.14 + pulse * 0.12;
      ctx.fillStyle = '#ffe66b';
      ctx.fillRect(x - 2, y - 2, w + 4, rh + 4);
      ctx.globalAlpha = 1;
      // Bolt cursor on the left edge.
      ctx.fillStyle = '#ffe66b';
      ctx.fillRect(x - 9, y + 11, 5, 2);
      ctx.fillRect(x - 7, y + 13, 5, 2);
      ctx.fillRect(x - 9, y + 15, 5, 2);
    }
    const label = lv.test ? 'TEST STAGE' : (lv.label ?? `STAGE ${i + 1}`);
    // Number / test badge.
    ctx.fillStyle = lv.test ? '#5b5478' : accent;
    ctx.fillRect(x + 6, y + 6, 18, 18);
    font.draw(ctx, lv.test ? 'T' : String(i + 1), x + 15, y + 11, { align: 'center', color: lv.test ? '#fff3cf' : '#150f2c' });
    font.draw(ctx, label, x + 32, y + 5, { color: lv.test ? '#b9afd2' : accent });
    font.draw(ctx, lv.name ?? lv.id, x + 32, y + 16, { color: '#fff3cf' });
    if (cleared) {
      font.draw(ctx, 'CLEARED', x + w - 34, y + 11, { align: 'right', color: '#75f0a4' });
    } else if (!lv.test) {
      font.draw(ctx, 'TO PLAY', x + w - 34, y + 11, { align: 'right', color: '#9be05a' });
    }
    if (!lv.test) drawGem(ctx, x + w - 16, y + 15, collected, 1);
  }

  // Info panel for the highlighted level.
  const sel = levels[flow.levelCursor] ?? null;
  const iy = top + levels.length * (rh + gap) + 2;
  const ih = 264 - iy;
  panel(ctx, x, iy, w, ih, { fill: '#120c28', border: '#3a3160' });
  if (sel) {
    font.draw(ctx, sel.test ? (sel.desc ?? 'STEP 1-7 CHECKS') : (sel.desc ?? sel.name ?? ''), x + 8, iy + 6, { color: '#cfc6e4' });
    if (!sel.test && flow.gemCollected(gemId)) {
      font.draw(ctx, 'RAINBOW GEM FOUND - SECRET PEDESTALS ARE EMPTY', x + 8, iy + 18, { color: '#9be05a' });
    } else if (!sel.test) {
      font.draw(ctx, 'FIND THE SECRET AREA FOR THE RAINBOW GEM', x + 8, iy + 18, { color: accent });
    }
  }
  if (flow.message) {
    drawLockedNote(ctx, flow, flow.message, W, 261, font);
  } else {
    font.draw(ctx, 'W/S: CHOOSE   J: START   K: BACK', W / 2, 261, { align: 'center', color: '#b9afd2', outline: '#120a28' });
  }
}

// ---------- entry points ----------

export function drawMenuScreens(ctx, game, W, H, view) {
  const flow = game.flow;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flow.screen === 'title') drawTitle(ctx, game, W, H, view);
  else if (flow.screen === 'intro') drawIntro(ctx, game, W, H, view);
  else if (flow.screen === 'select') drawSelect(ctx, game, W, H, view);
  else if (flow.screen === 'levels') drawLevels(ctx, game, W, H);
  else if (flow.screen === 'files') drawFiles(ctx, game, W, H);
  else if (flow.screen === 'options') drawOptions(ctx, game, W, H);
  else if (flow.screen === 'howto') drawHowTo(ctx, game, W, H);
  else if (flow.screen === 'ending') drawEnding(ctx, game, W, H, view);
  else if (flow.screen === 'credits') drawCredits(ctx, game, W, H);
  drawTransition(ctx, flow, W, H);
  ctx.restore();
}

export function drawStageFlowOverlays(ctx, game, W, H) {
  const flow = game.flow;
  if (!flow) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (game.stage.status === 'gameover') drawGameOver(ctx, game, W, H);
  else if (game.stage.status === 'clear') drawStageClear(ctx, game, W, H);
  drawTransition(ctx, flow, W, H);
  ctx.restore();
}
