// Pixel art for Step 8A World 1 content: the ten world enemies, their shots
// and ground patches, level hazards, Kanu gadget objects, and the rainbow gem.
// Everything draws in world space (already translated by the camera).
import { drawHeatHazeZone } from './backdrops.js';
import {
  isWinterEnemy,
  isWinterShotStyle,
  isWinterHazard,
  winterEnemyColors,
  drawWinterEnemy,
  drawWinterShot,
  drawWinterHazard
} from './winter-art.js';
import {
  isUrbanEnemy,
  isUrbanShotStyle,
  isUrbanHazard,
  urbanEnemyColors,
  drawUrbanEnemy,
  drawUrbanShot,
  drawUrbanHazard
} from './urban-art.js';

function pxCircle(ctx, cx, cy, r, color, step = 2) {
  ctx.fillStyle = color;
  const rr = r * r;
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      if (x * x + y * y <= rr) ctx.fillRect(cx + x, cy + y, step, step);
    }
  }
}

// ---------- world enemies ----------

// Normal colors [body, light, dark, eye] for the ten World 1 enemy types.
const ENEMY_COLORS = {
  'sand-hopper': ['#e0a45c', '#ffe0a0', '#8a5a34', '#231a2b'],
  'dune-crawler': ['#b9794a', '#f0c27e', '#6a3f2a', '#ffe66b'],
  'sun-beetle': ['#e08a2e', '#ffd06a', '#7a4418', '#231a2b'],
  'cactoid-turret': ['#4f9163', '#a8e6a0', '#2c5c3e', '#ff5b6b'],
  'sandstone-sentry': ['#c9975a', '#f2d9a0', '#7d5238', '#39e6ff'],
  'tar-pot': ['#4a3244', '#8a6f8e', '#2a1a2a', '#c7f7d4'],
  'vulture-drone': ['#6b5a78', '#c8b6d8', '#352a44', '#ffd45e'],
  'mirage-wisp': ['#8c6be0', '#e0d2ff', '#3b2a66', '#fff6cf'],
  'dust-devil': ['#c9a26a', '#f2dcae', '#7a5a38', '#231a2b'],
  'cinder-moth': ['#7a3a3a', '#e08a6a', '#3a1a1e', '#ffe28a']
};
const HARD_BODY = '#a83a2c';
const HARD_LIGHT = '#ff9a4a';
const HARD_DARK = '#3f1414';

export function worldEnemyColors(type, hard) {
  // Step 8B: World 2 enemies use their own frost palette (deeper blue when hard).
  if (isWinterEnemy(type)) return winterEnemyColors(type, hard);
  // Step 8C: World 3 enemies use their own tox palette (darker and glowing when hard).
  if (isUrbanEnemy(type)) return urbanEnemyColors(type, hard);
  const c = ENEMY_COLORS[type] ?? ['#8a6f8e', '#e0d2ff', '#3b2a66', '#fff6cf'];
  return {
    body: hard ? HARD_BODY : c[0],
    light: hard ? HARD_LIGHT : c[1],
    dark: hard ? HARD_DARK : c[2],
    eye: c[3],
    hard: Boolean(hard),
    hardGlow: hard ? '#ffb347' : undefined,
    mark: '#ff6a35'
  };
}

export function drawWorldEnemy(ctx, e, colors, time, p) {
  const x = Math.round(e.x);
  const y = Math.round(e.y);
  const w = e.w;
  const h = e.h;
  const cx = Math.round(x + w / 2);
  const cy = Math.round(y + h / 2);
  const body = colors.body;
  const light = colors.light;
  const dark = colors.dark;
  const eye = colors.eye;
  const face = e.facing >= 0 ? 1 : -1;

  // Step 8B: World 2 enemies draw from winter-art.js.
  if (isWinterEnemy(e.type)) {
    drawWinterEnemy(ctx, e, colors, time, p);
    return;
  }

  // Step 8C: World 3 enemies draw from urban-art.js.
  if (isUrbanEnemy(e.type)) {
    drawUrbanEnemy(ctx, e, colors, time, p);
    return;
  }

  if (e.type === 'sand-hopper') {
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, y + 4, w - 4, h - 6);
    ctx.fillRect(x + 4, y + 2, w - 8, 2);
    ctx.fillStyle = light;
    ctx.fillRect(x + 4, y + 4, w - 8, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 1, y + h - 2, 5, 2);
    ctx.fillRect(x + w - 6, y + h - 2, 5, 2);
    ctx.fillRect(x + 3, y + 1, 2, 2);
    ctx.fillStyle = eye;
    ctx.fillRect(face > 0 ? x + w - 6 : x + 4, y + 6, 2, 2);
  } else if (e.type === 'dune-crawler') {
    if (e.underground) {
      // Tell marker: a dust mound where it will pop up.
      const fx = Math.round(e.x + w / 2);
      const fy = Math.round(e.spawnY + h);
      const blink = Math.floor(time * 10) % 2 === 0;
      ctx.fillStyle = dark;
      ctx.fillRect(fx - 8, fy - 3, 16, 3);
      ctx.fillRect(fx - 5, fy - 6, 10, 3);
      ctx.fillStyle = blink ? light : body;
      ctx.fillRect(fx - 2, fy - 9, 4, 3);
      ctx.fillRect(fx - 7, fy - 8, 2, 2);
      ctx.fillRect(fx + 5, fy - 8, 2, 2);
      return;
    }
    for (let i = 0; i < 4; i++) {
      const sy = y + 2 + i * 4;
      const ww = 8 + i;
      ctx.fillStyle = body;
      ctx.fillRect(cx - Math.round(ww / 2), sy, ww, 4);
      ctx.fillStyle = light;
      ctx.fillRect(cx - Math.round(ww / 2) + 1, sy, 2, 2);
      ctx.fillStyle = dark;
      ctx.fillRect(cx + Math.round(ww / 2) - 2, sy + 1, 2, 3);
    }
    // Mandibles and eyes on top.
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 5, y, 3, 3);
    ctx.fillRect(cx + 2, y, 3, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 2, y + 1, 2, 2);
    ctx.fillRect(cx + 1, y + 1, 2, 2);
  } else if (e.type === 'sun-beetle') {
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, y + 3, w - 4, h - 6);
    ctx.fillRect(x + 4, y + 1, w - 8, 2);
    ctx.fillRect(x + 4, y + h - 3, w - 8, 2);
    ctx.fillStyle = light;
    ctx.fillRect(x + 4, y + 3, 4, 2);
    ctx.fillRect(x + 3, y + 5, 2, 4);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, y + 2, 2, h - 5);
    ctx.fillRect(x + 2, y + h - 2, 3, 2);
    ctx.fillRect(x + w - 5, y + h - 2, 3, 2);
    ctx.fillRect(x + 6, y + h - 2, 3, 2);
    // Horn on the leading side.
    ctx.fillStyle = light;
    ctx.fillRect(face > 0 ? x + w - 3 : x + 1, y + 4, 3, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(face > 0 ? x + w - 7 : x + 5, y + 5, 2, 2);
  } else if (e.type === 'cactoid-turret') {
    ctx.fillStyle = body;
    ctx.fillRect(x + 4, y + 4, w - 8, h - 4);
    ctx.fillRect(x + 1, y + 10, 5, 3);
    ctx.fillRect(x + w - 6, y + 12, 5, 3);
    ctx.fillRect(x + 2, y + 6, 2, 7);
    ctx.fillRect(x + w - 4, y + 8, 2, 7);
    ctx.fillStyle = light;
    ctx.fillRect(x + 5, y + 5, 2, h - 6);
    ctx.fillRect(x + 2, y + 10, 2, 1);
    ctx.fillRect(x + w - 5, y + 12, 2, 1);
    // Turret bloom.
    ctx.fillStyle = light;
    ctx.fillRect(x + 5, y, w - 10, 5);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 2, y, 4, 4);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 1, y + 1, 2, 2);
    ctx.fillStyle = dark;
    for (let sy = y + 8; sy < y + h - 2; sy += 5) {
      ctx.fillRect(x + 4, sy, 1, 2);
      ctx.fillRect(x + w - 5, sy + 2, 1, 2);
    }
  } else if (e.type === 'sandstone-sentry') {
    ctx.fillStyle = body;
    ctx.fillRect(x + 3, y + 3, w - 6, h - 3);
    ctx.fillRect(x + 5, y, w - 10, 4);
    ctx.fillStyle = light;
    ctx.fillRect(x + 3, y + 3, 3, h - 3);
    ctx.fillRect(x + 6, y, w - 12, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(x + w - 6, y + 5, 3, h - 5);
    ctx.fillRect(x + 5, y + h - 4, w - 10, 3);
    if (e.mode === 'closed') {
      // Big stone shield slab in front.
      const sx = face > 0 ? x + w - 7 : x - 3;
      ctx.fillStyle = dark;
      ctx.fillRect(sx, y - 1, 10, h + 1);
      ctx.fillStyle = body;
      ctx.fillRect(sx + 1, y, 8, h - 1);
      ctx.fillStyle = light;
      ctx.fillRect(sx + 1, y, 2, h - 1);
      ctx.fillRect(sx + 3, y + 4, 4, 2);
      ctx.fillStyle = eye;
      ctx.fillRect(cx - 1, y + 7, 2, 2);
    } else {
      ctx.fillStyle = eye;
      ctx.fillRect(face > 0 ? x + w - 10 : x + 6, y + 7, 4, 3);
      ctx.fillStyle = dark;
      ctx.fillRect(cx - 3, cy - 2, 6, 6);
      ctx.fillStyle = colors.eye;
      ctx.fillRect(cx - 1, cy, 2, 2);
    }
  } else if (e.type === 'tar-pot') {
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, y + 6, w - 4, h - 6);
    ctx.fillRect(x + 4, y + h - 2, w - 8, 2);
    ctx.fillStyle = light;
    ctx.fillRect(x + 1, y + 4, w - 2, 3);
    ctx.fillRect(x + 3, y + 8, 2, h - 10);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 4, y + 2, w - 8, 3);
    ctx.fillRect(x + w - 5, y + 9, 2, h - 11);
    ctx.fillStyle = colors.hardGlow ?? '#3c2a3c';
    ctx.fillRect(x + 5, y + 3, w - 10, 2);
    pxCircle(ctx, cx, y + 3, 2, colors.hardGlow ?? '#5a4058', 1);
  } else if (e.type === 'vulture-drone') {
    const flap = Math.floor(time * 10) % 2 === 0;
    ctx.fillStyle = dark;
    ctx.fillRect(x + 2, y + (flap ? 2 : 7), 6, 3);
    ctx.fillRect(x + w - 8, y + (flap ? 2 : 7), 6, 3);
    ctx.fillStyle = body;
    ctx.fillRect(x + 5, y + 4, w - 10, 7);
    ctx.fillRect(x + 8, y + 2, w - 16, 2);
    ctx.fillStyle = light;
    ctx.fillRect(x + 7, y + 4, w - 14, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 2, y + 11, 4, 2);
    ctx.fillStyle = eye;
    ctx.fillRect(face > 0 ? x + w - 8 : x + 6, y + 6, 2, 2);
    ctx.fillStyle = light;
    ctx.fillRect(face > 0 ? x + w - 4 : x + 1, y + 6, 3, 2);
  } else if (e.type === 'mirage-wisp') {
    const bob = Math.round(Math.sin(time * 6 + x * 0.2) * 2);
    ctx.globalAlpha = 0.28;
    pxCircle(ctx, cx, cy + bob, 8, light, 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = body;
    ctx.fillRect(cx - 4, cy - 4 + bob, 8, 8);
    ctx.fillRect(cx - 3, cy - 5 + bob, 6, 10);
    ctx.fillStyle = light;
    ctx.fillRect(cx - 3, cy - 4 + bob, 3, 3);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, cy + 5 + bob, 2, 3);
    ctx.fillRect(cx + 2, cy + 4 + bob, 2, 2);
    ctx.fillStyle = eye;
    ctx.fillRect(face > 0 ? cx : cx - 3, cy - 1 + bob, 3, 2);
  } else if (e.type === 'dust-devil') {
    for (let i = 0; i < 6; i++) {
      const rw = 4 + i * 2.4;
      const off = Math.round(Math.sin(time * 9 + i * 0.8) * 2);
      ctx.fillStyle = i % 2 === 0 ? body : light;
      ctx.fillRect(Math.round(cx - rw / 2) + off + (i > 2 ? face * 1 : 0), y + 2 + i * 3, Math.round(rw), 3);
    }
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, y + h - 3, 2, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 4 + Math.round(Math.sin(time * 5) * 2), y + 10, 2, 2);
    ctx.fillRect(cx + 3 + Math.round(Math.cos(time * 5) * 2), y + 7, 2, 2);
  } else if (e.type === 'cinder-moth') {
    const flap = Math.floor(time * 12) % 2 === 0;
    ctx.fillStyle = light;
    ctx.fillRect(x + (flap ? 0 : 2), y + (flap ? 1 : 5), 6, flap ? 5 : 3);
    ctx.fillRect(x + w - (flap ? 6 : 8), y + (flap ? 1 : 5), 6, flap ? 5 : 3);
    ctx.fillStyle = body;
    ctx.fillRect(x + 6, y + 1, w - 12, h - 2);
    ctx.fillRect(cx - 2, y + 3, 4, h - 3);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, y, 2, 2);
    ctx.fillRect(cx - 1, y + h - 2, 2, 2);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 1, y + 4, 2, 2);
    ctx.fillStyle = colors.hardGlow ?? '#ffe28a';
    ctx.fillRect(cx - 3, y + h - 4, 2, 2);
    ctx.fillRect(cx + 1, y + h - 4, 2, 2);
  }

  // Harder variants carry a small hot mark above their health bar.
  if (colors.hard) {
    const pulse = Math.floor(time * 8) % 2 === 0;
    ctx.fillStyle = colors.mark ?? '#ff6a35';
    ctx.fillRect(cx - 2, y - 13, 4, 2);
    ctx.fillRect(cx - 1, y - 15, 2, 2);
    ctx.fillStyle = pulse ? '#ffe28a' : '#ffb347';
    ctx.fillRect(cx - 1, y - 12, 2, 1);
  }
}

// ---------- enemy shots and ground patches ----------

export function drawEnemyShot(ctx, shot, p, time) {
  const x = Math.round(shot.x);
  const y = Math.round(shot.y);
  const w = shot.w;
  const h = shot.h;
  const cx = Math.round(x + w / 2);
  const cy = Math.round(y + h / 2);
  const style = shot.style ?? 'shot';

  // Step 8B: snowballs, shards, icicles, feathers, and hail.
  if (isWinterShotStyle(style)) {
    drawWinterShot(ctx, shot, p, time);
    return;
  }

  // Step 8C: trash, steam, gas, signal, neon, can, sludge, and drone bolts.
  if (isUrbanShotStyle(style)) {
    drawUrbanShot(ctx, shot, p, time);
    return;
  }

  if (style === 'fire') {
    // Burning patch: flickering flames along the ground.
    const f = Math.floor(time * 12) % 2;
    ctx.fillStyle = p.bossShot;
    ctx.fillRect(x, y + h - 3, w, 3);
    ctx.fillStyle = p.bossHazardWarn;
    ctx.fillRect(x + 1, y + 1 + f, 3, 3);
    ctx.fillRect(x + Math.floor(w / 2) - 1, y + (f ? 2 : 0), 3, 4);
    ctx.fillRect(x + w - 4, y + 2 - f, 3, 3);
    ctx.fillStyle = p.bossShotCore;
    ctx.fillRect(x + Math.floor(w / 2), y + 2, 1, 2);
    return;
  }
  if (style === 'lava') {
    const f = Math.floor(time * 6) % 2;
    ctx.fillStyle = p.lava ?? p.bossHazard;
    ctx.fillRect(x, y + h - 4, w, 4);
    ctx.fillStyle = p.lavaLight ?? p.bossHazardCore;
    ctx.fillRect(x + 2, y + 1 + f, 3, 3);
    ctx.fillRect(cx, y + (f ? 0 : 1), 3, 3);
    ctx.fillRect(x + w - 5, y + 2 - f, 3, 2);
    return;
  }
  if (style === 'tar') {
    pxCircle(ctx, cx, cy, 5, '#2c2032', 2);
    ctx.fillStyle = '#553f5c';
    ctx.fillRect(cx - 3, cy - 3, 3, 2);
    ctx.fillStyle = '#8a6f93';
    ctx.fillRect(cx - 2, cy - 3, 2, 1);
    return;
  }

  let body = p.enemyShot;
  let core = p.enemyShotCore;
  if (style === 'needle') { body = p.cactus; core = p.sparkCore; }
  else if (style === 'rock') { body = p.bossStone; core = p.bossStoneLight; }
  else if (style === 'glow') { body = p.flyerBody; core = p.flyerLight; }
  else if (style === 'sand') { body = p.turretBody; core = p.turretLight; }
  else if (style === 'ember') { body = p.bossShot; core = p.bossShotCore; }
  else if (style === 'dust') { body = p.bossHazardWarn; core = p.sparkCore; }
  else if (style === 'fireball') { body = p.bossShot; core = p.bossShotCore; }

  if (style === 'needle') {
    const vx = shot.vx >= 0 ? 1 : -1;
    ctx.fillStyle = body;
    ctx.fillRect(cx - 3, cy - 1, 6, 2);
    ctx.fillRect(cx + vx * 3 - 1, cy - 1, 2, 2);
    ctx.fillStyle = core;
    ctx.fillRect(cx + vx * 4 - 1, cy, 2, 1);
    return;
  }
  if (style === 'rock') {
    ctx.fillStyle = body;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = core;
    ctx.fillRect(x + 2, y + 1, w - 5, 2);
    ctx.fillStyle = p.bossStoneDark;
    ctx.fillRect(x + w - 3, y + 4, 2, 3);
    return;
  }
  if (style === 'dust') {
    pxCircle(ctx, cx, cy, 3, body, 1);
    ctx.fillStyle = core;
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    return;
  }
  pxCircle(ctx, cx, cy, Math.max(3, Math.round(w / 2) + 1), body, 2);
  ctx.fillStyle = core;
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
}

// ---------- hazards ----------

export function drawHazards(ctx, hazards, time, p) {
  if (!hazards || hazards.length === 0) return;
  for (const h of hazards) {
    // Step 8B: ice floors, deep snow, wind gusts, falling icicles.
    if (isWinterHazard(h.type)) {
      drawWinterHazard(ctx, h, time, p);
      continue;
    }
    // Step 8C: conveyor belts, steam bursts, pipe leaks, sludge pools.
    if (isUrbanHazard(h.type)) {
      drawUrbanHazard(ctx, h, time, p);
      continue;
    }
    if (h.type === 'heat-haze') {
      drawHeatHazeZone(ctx, h, time, p);
      continue;
    }
    if (h.type === 'steam-vent') {
      const cx = Math.round(h.cx);
      const fy = Math.round(h.feetY);
      // Grate on the floor.
      ctx.fillStyle = p.spikeDark;
      ctx.fillRect(cx - 9, fy - 4, 18, 4);
      ctx.fillStyle = p.gateBody;
      ctx.fillRect(cx - 7, fy - 4, 3, 2);
      ctx.fillRect(cx - 2, fy - 4, 3, 2);
      ctx.fillRect(cx + 3, fy - 4, 3, 2);
      if (h.warn) {
        const k = 0.5 + 0.5 * Math.sin(time * 22);
        ctx.fillStyle = p.bossHazardWarn;
        ctx.fillRect(cx - 4, fy - 7, 8, 3);
        ctx.globalAlpha = 0.35 + k * 0.3;
        ctx.fillStyle = p.sparkCore;
        ctx.fillRect(cx - 3, fy - 14 - Math.round(k * 6), 6, 6);
        ctx.fillRect(cx - 1, fy - 22 - Math.round(k * 8), 4, 5);
        ctx.globalAlpha = 1;
      }
      if (h.active) {
        const t = h.top ?? (h.box.y);
        const x = Math.round(h.box.x);
        const w = Math.round(h.box.w);
        ctx.fillStyle = 'rgba(226, 244, 255, 0.55)';
        ctx.fillRect(x - 2, t, w + 4, h.height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        for (let yy = t + 4; yy < fy - 4; yy += 12) {
          const off = Math.round(Math.sin(time * 14 + yy * 0.3) * 2);
          ctx.fillRect(x + 2 + off, yy, w - 4, 6);
        }
        ctx.fillStyle = p.bossHazardWarn;
        ctx.fillRect(cx - 2, fy - 5, 4, 3);
      }
      continue;
    }
    if (h.type === 'sinking-ash') {
      const x = Math.round(h.box.x);
      const y = Math.round(h.box.y);
      const w = Math.round(h.box.w);
      const hh = Math.round(h.box.h);
      ctx.fillStyle = '#2c2a2e';
      ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#474349';
      for (let sx = 2; sx < w - 3; sx += 7) ctx.fillRect(x + sx, y, 4, 2);
      // Slow bubbles.
      for (let i = 0; i < Math.max(1, Math.floor(w / 14)); i++) {
        const ph = (time * 0.8 + i * 0.4) % 1;
        ctx.fillStyle = ph < 0.5 ? '#5c575e' : '#6f6a72';
        ctx.fillRect(x + 4 + i * 14, y - 1 + Math.round(ph * 2), 3, 2);
      }
      continue;
    }
    if (h.type === 'lava') {
      const x = Math.round(h.box.x);
      const y = Math.round(h.box.y);
      const w = Math.round(h.box.w);
      const hh = Math.round(h.box.h);
      const wave = Math.round(Math.sin(time * 5 + x * 0.1) * 1.2);
      ctx.fillStyle = 'rgba(255, 122, 46, 0.28)';
      ctx.fillRect(x - 2, y - 4, w + 4, hh + 4);
      ctx.fillStyle = p.lava ?? '#ff7a2e';
      ctx.fillRect(x, y + wave, w, hh - wave);
      ctx.fillStyle = p.lavaLight ?? '#ffe28a';
      for (let sx = 2; sx < w - 3; sx += 9) {
        const off = Math.round(Math.sin(time * 6 + sx) * 1.5);
        ctx.fillRect(x + sx, y + 1 + off, 4, 1);
      }
      for (let i = 0; i < Math.max(1, Math.floor(w / 14)); i++) {
        const ph = (time * 1.3 + i * 0.45) % 1;
        ctx.fillStyle = p.lavaLight ?? '#ffe28a';
        ctx.fillRect(x + 4 + i * 13, y - 1 - Math.round(ph * 4), 3, 3);
      }
      continue;
    }
    if (h.type === 'falling-rock') {
      const cx = Math.round(h.cx);
      if (h.state === 'warn') {
        const blink = Math.floor(time * 16) % 2 === 0;
        ctx.fillStyle = blink ? p.bossHazardWarn : p.bossHazardCore;
        ctx.fillRect(cx - 3, h.topY + 2, 6, 3);
        ctx.fillRect(cx - 1, h.topY + 6, 2, 4);
        ctx.fillStyle = p.bossStoneDark;
        ctx.fillRect(cx - 4, h.topY, 2, 2);
        ctx.fillRect(cx + 3, h.topY + 3, 2, 2);
      } else if (h.state === 'fall' || h.state === 'impact') {
        const x = Math.round(h.box.x);
        const y = Math.round(h.box.y);
        const w = Math.round(h.box.w);
        const hh = Math.round(h.box.h);
        ctx.fillStyle = p.bossStoneDark;
        ctx.fillRect(x + 1, y, w - 2, hh);
        ctx.fillRect(x, y + 2, w, hh - 4);
        ctx.fillStyle = p.bossStone;
        ctx.fillRect(x + 2, y + 2, w - 5, hh - 6);
        ctx.fillStyle = p.bossStoneLight;
        ctx.fillRect(x + 2, y + 2, 3, 2);
        ctx.fillStyle = p.bossCore;
        ctx.fillRect(cx, y + 5, 2, 3);
        if (h.state === 'impact') {
          ctx.fillStyle = p.bossStoneLight;
          ctx.fillRect(x - 4, y + hh - 2, 4, 2);
          ctx.fillRect(x + w, y + hh - 2, 4, 2);
          ctx.fillRect(cx - 1, y + hh, 2, 2);
        }
      }
    }
  }
}

// ---------- Kanu's gadgets ----------

export function drawGadgets(ctx, gadgets, time, p, layer = 'base') {
  if (!gadgets) return;
  for (const it of gadgets.items) {
    const x = Math.round(it.x);
    const y = Math.round(it.y);
    const w = it.w;
    const h = it.h;
    if (it.type === 'dark-area') {
      // Darkness covers the playfield until its generators are powered, so it
      // draws in the separate 'dark' layer above the player.
      if (layer === 'dark' && !it.lit) {
        ctx.fillStyle = 'rgba(6, 5, 16, 0.86)';
        ctx.fillRect(x, y, w, h);
      }
      continue;
    }
    if (layer !== 'base') continue;
    if (it.type === 'metal-gate') {
      ctx.fillStyle = '#3a404c';
      ctx.fillRect(x, y, w, h);
      if (!it.open) {
        ctx.fillStyle = '#8a93a3';
        ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
        ctx.fillStyle = '#5c6573';
        for (let by = y + 8; by < y + h - 6; by += 10) ctx.fillRect(x + 2, by, w - 4, 2);
        ctx.fillStyle = '#ffd45e';
        ctx.fillRect(x + 2, y + 2, w - 4, 3);
        ctx.fillRect(x + 2, y + h - 5, w - 4, 3);
        ctx.fillStyle = '#2a2f3a';
        ctx.fillRect(x + w / 2 - 1, y + h / 2 - 3, 2, 6);
      } else {
        // Retracted stubs top and bottom.
        ctx.fillStyle = '#8a93a3';
        ctx.fillRect(x + 2, y + 2, w - 4, 6);
        ctx.fillRect(x + 2, y + h - 8, w - 4, 6);
        ctx.fillStyle = '#5c6573';
        ctx.fillRect(x + 2, y + 6, w - 4, 2);
        ctx.fillRect(x + 2, y + h - 8, w - 4, 2);
      }
      continue;
    }
    if (it.type === 'generator') {
      ctx.fillStyle = '#23283a';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#4a5570';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#8fa3c8';
      ctx.fillRect(x + 2, y + 2, w - 4, 2);
      ctx.fillStyle = '#151a28';
      ctx.fillRect(x + 3, y + 6, w - 6, 8);
      if (it.on) {
        const flick = Math.floor(time * 14) % 2 === 0;
        ctx.fillStyle = flick ? p.spark : p.sparkCore;
        ctx.fillRect(x + 4, y + 7, w - 8, 6);
        ctx.fillStyle = p.sparkCore;
        ctx.fillRect(x + w / 2 - 1, y + 8, 2, 4);
        ctx.fillRect(x + 4, y - 3, 2, 3);
        ctx.fillRect(x + w - 6, y - 2, 2, 2);
      } else {
        ctx.fillStyle = '#3a4a66';
        ctx.fillRect(x + 5, y + 9, w - 10, 2);
        ctx.fillRect(x + 7, y + 7, 2, 6);
      }
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(x + 2, y + h - 5, 3, 3);
      continue;
    }
    if (it.type === 'spark-terminal') {
      ctx.fillStyle = '#23283a';
      ctx.fillRect(x + 4, y + 8, w - 8, h - 8);
      ctx.fillStyle = '#8fa3c8';
      ctx.fillRect(x + 5, y + 9, 2, h - 9);
      ctx.fillStyle = '#4a5570';
      ctx.fillRect(x + 4, y + h - 3, w - 8, 3);
      // Coil head.
      if (it.on) {
        const flick = Math.floor(time * 14) % 2 === 0;
        pxCircle(ctx, x + w / 2, y + 5, 6, 'rgba(57, 230, 255, 0.3)', 2);
        ctx.fillStyle = flick ? p.spark : p.sparkCore;
        ctx.fillRect(x + w / 2 - 3, y + 2, 6, 6);
        ctx.fillStyle = p.sparkCore;
        ctx.fillRect(x + w / 2 - 1, y + 1, 2, 8);
        ctx.fillRect(x + w / 2 - 6, y + 4, 2, 2);
        ctx.fillRect(x + w / 2 + 4, y + 4, 2, 2);
      } else {
        ctx.fillStyle = it.powered ? '#ffd45e' : '#4a5570';
        ctx.fillRect(x + w / 2 - 3, y + 2, 6, 6);
        ctx.fillStyle = it.powered ? '#fff3cf' : '#2a3248';
        ctx.fillRect(x + w / 2 - 1, y + 4, 2, 2);
      }
      continue;
    }
    if (it.type === 'charged-metal-platform') {
      ctx.fillStyle = '#222a3c';
      ctx.fillRect(x, y, w, h + 3);
      ctx.fillStyle = '#6d7fa3';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = '#39e6ff';
      for (let bx = x + 5; bx < x + w - 4; bx += 10) {
        const flick = (Math.floor(time * 10) + bx) % 3 === 0;
        ctx.fillStyle = flick ? p.sparkCore : p.spark;
        ctx.fillRect(bx, y + 4, 3, 2);
      }
    }
  }
}

// ---------- rainbow gem pickup ----------

export function drawGemPickup(ctx, pk, time, p) {
  const bob = Math.round(Math.sin(time * 3 + pk.spawnX * 0.05) * 2);
  const cx = Math.round(pk.x + pk.w / 2);
  const cy = Math.round(pk.y + pk.h / 2) + bob;
  const bands = ['#ff5b6b', '#ff9b3d', '#ffe66b', '#7be05a', '#39c8ff', '#a06bff'];
  ctx.save();
  // Pedestal glow.
  pxCircle(ctx, cx, cy, 13, 'rgba(255, 255, 255, 0.14)', 2);
  // Diamond gem with rainbow bands (20 px tall, 16 wide).
  for (let i = 0; i < 8; i++) {
    const half = i < 3 ? 2 + i * 2 : (i < 5 ? 8 : 8 - (i - 4) * 2);
    const yy = cy - 10 + i * 2 + (i >= 4 ? 1 : 0);
    for (let sx = -half; sx < half; sx += 2) {
      const band = bands[Math.min(bands.length - 1, Math.max(0, Math.floor(((sx + half) / Math.max(1, half * 2)) * bands.length)))];
      ctx.fillStyle = band;
      ctx.fillRect(cx + sx, yy, 2, 2);
    }
  }
  // White glint.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 4, cy - 7, 3, 3);
  ctx.fillRect(cx - 5, cy - 4, 2, 2);
  const sp = Math.floor(time * 5) % 4;
  ctx.fillRect(cx + 6 + sp, cy - 9 - (sp % 2) * 2, 1, 1);
  ctx.fillRect(cx - 9, cy + 5 - sp, 1, 1);
  ctx.restore();
}
