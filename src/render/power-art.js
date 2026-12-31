// Power-specific pixel art for shots, shields, charge effects, fire patches,
// and vine/ice impact bursts. Character sprites themselves stay untouched in
// the copied bear packs; this module only draws the power effects around them.

const FALLBACK = {
  primary: '#39e6ff',
  light: '#d6fbff',
  dark: '#1b7f9e',
  core: '#ffffff',
  gold: '#ffe14a'
};

function colorsFor(def) {
  return { ...FALLBACK, ...(def?.colors ?? {}) };
}

function pxCircle(ctx, cx, cy, r, color, step = 3) {
  ctx.fillStyle = color;
  const rr = r * r;
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      if (x * x + y * y <= rr) ctx.fillRect(cx + x, cy + y, step, step);
    }
  }
}

function drawRotatedShot(ctx, s, drawLocal) {
  const cx = Math.round(s.x + s.w / 2);
  const cy = Math.round(s.y + s.h / 2);
  const angle = Math.atan2(s.dy, s.dx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  drawLocal(cx, cy);
  ctx.restore();
}

// ---------- shots ----------

export function drawPowerShot(ctx, s, def, palette) {
  const c = colorsFor(def);
  const shape = s.shape ?? 'bolt';
  if (shape === 'bolt') drawBoltShot(ctx, s, c, palette);
  else if (shape === 'crystal') drawCrystalShot(ctx, s, c);
  else if (shape === 'flame') drawFlameShot(ctx, s, c);
  else drawSeedShot(ctx, s, c);
}

// Kanu's fast electric bolt, keeping the Step 3 pixel lightning look.
function drawBoltShot(ctx, s, c, palette) {
  const p = palette ?? {};
  const spark = p.spark ?? c.primary;
  const gold = p.sparkGold ?? c.gold;
  const core = p.sparkCore ?? c.core;
  const cx = Math.round(s.x + s.w / 2);
  const cy = Math.round(s.y + s.h / 2);
  const level = s.level;
  const thick = 2 + level * 2;
  const pulse = Math.floor(s.age * 30 + s.id) % 2;

  ctx.fillStyle = 'rgba(57, 230, 255, 0.2)';
  ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, s.w + 4, s.h + 4);

  if (s.suffix === 'forward') {
    const x0 = Math.round(s.x);
    ctx.fillStyle = gold;
    ctx.fillRect(x0, cy - Math.ceil(thick / 2), s.w, thick);
    ctx.fillStyle = spark;
    for (let i = 0; i < s.w - 2; i += 4) {
      const off = (Math.floor(i / 4) + pulse) % 2 === 0 ? -3 : 2;
      ctx.fillRect(x0 + i, cy + off, 3, 2);
    }
    ctx.fillStyle = core;
    ctx.fillRect(x0 + 2, cy - Math.max(1, Math.floor(thick / 2) - 1), s.w - 4, Math.max(2, thick - 2));
    if (level > 0) {
      ctx.fillStyle = spark;
      ctx.fillRect(x0 + 4, cy - Math.ceil(thick / 2) - 3, Math.max(4, s.w - 12), 2);
      ctx.fillRect(x0 + 8, cy + Math.ceil(thick / 2) + 1, Math.max(4, s.w - 16), 2);
    }
    if (level === 2) {
      ctx.fillStyle = gold;
      ctx.fillRect(x0 - 3, cy - 1, 4, 2);
    }
  } else if (s.suffix === 'up') {
    const y0 = Math.round(s.y);
    ctx.fillStyle = gold;
    ctx.fillRect(cx - Math.ceil(thick / 2), y0, thick, s.h);
    ctx.fillStyle = spark;
    for (let i = 2; i < s.h - 2; i += 4) {
      const off = (Math.floor(i / 4) + pulse) % 2 === 0 ? -3 : 2;
      ctx.fillRect(cx + off, y0 + i, 2, 3);
    }
    ctx.fillStyle = core;
    ctx.fillRect(cx - Math.max(1, Math.floor(thick / 2) - 1), y0 + 2, Math.max(2, thick - 2), s.h - 4);
    if (level > 0) {
      ctx.fillStyle = spark;
      ctx.fillRect(cx - Math.ceil(thick / 2) - 3, y0 + 8, 2, Math.max(4, s.h - 16));
      ctx.fillRect(cx + Math.ceil(thick / 2) + 1, y0 + 5, 2, Math.max(3, s.h - 18));
    }
    if (level === 2) {
      ctx.fillStyle = gold;
      ctx.fillRect(cx - 1, y0 + s.h - 2, 2, 4);
    }
  } else {
    const len = Math.max(s.w, s.h);
    const signX = s.ax >= 0 ? 1 : -1;
    const signY = s.ay >= 0 ? 1 : -1;
    const block = 3 + level * 2;
    const half = len / 2 - block / 2;
    const steps = Math.max(2, Math.ceil(len / 2));
    for (let i = 0; i <= steps; i++) {
      const u = -half + (2 * half) * (i / steps);
      const jitter = ((i + pulse) % 2 === 0 ? -1 : 1) * (level > 0 ? 2 : 1);
      const bx = Math.round(cx + signX * u - signY * jitter) - Math.floor(block / 2);
      const by = Math.round(cy + signY * u + signX * jitter) - Math.floor(block / 2);
      ctx.fillStyle = spark;
      ctx.fillRect(bx, by, block, block);
      if (block > 3) {
        ctx.fillStyle = gold;
        ctx.fillRect(bx + 1, by + 1, block - 2, block - 2);
      }
      const coreSize = Math.max(1, block - 4);
      ctx.fillStyle = core;
      ctx.fillRect(bx + Math.floor((block - coreSize) / 2), by + Math.floor((block - coreSize) / 2), coreSize, coreSize);
    }
    ctx.fillStyle = core;
    ctx.fillRect(Math.round(cx + signX * (half + 1)) - 1, Math.round(cy + signY * (half + 1)) - 1, 3, 3);
  }
}

// Lumi's Frost Crystal: a stepped ice shard with bright facets.
function drawCrystalShot(ctx, s, c) {
  drawRotatedShot(ctx, s, () => {
    const len = Math.max(s.w, s.h);
    const th = Math.max(4, Math.min(s.w, s.h));
    const halfTh = Math.floor(th / 2);
    ctx.fillStyle = c.primary;
    ctx.globalAlpha = 0.2;
    ctx.fillRect(-Math.ceil(len / 2) - 2, -halfTh - 2, len + 5, th + 4);
    ctx.globalAlpha = 1;

    // Dark outer shard with a pointed front tip.
    ctx.fillStyle = c.dark;
    ctx.fillRect(-Math.floor(len / 2) + 2, -halfTh, len - 4, th);
    ctx.fillRect(-Math.floor(len / 2), -Math.max(1, halfTh - 2), 3, Math.max(2, th - 4));
    ctx.fillRect(Math.floor(len / 2) - 2, -Math.max(1, halfTh - 1), 3, Math.max(2, th - 2));
    // Body and icy highlight.
    ctx.fillStyle = c.primary;
    ctx.fillRect(-Math.floor(len / 2) + 3, -halfTh + 1, Math.max(2, len - 6), Math.max(2, th - 2));
    ctx.fillRect(Math.floor(len / 2) - 2, -Math.max(1, halfTh - 3), 2, Math.max(2, th - 6));
    ctx.fillStyle = c.light;
    ctx.fillRect(-Math.floor(len / 2) + 4, -halfTh + 1, Math.max(2, len - 9), 2);
    ctx.fillStyle = c.core;
    ctx.fillRect(-Math.floor(len / 2) + 5, 0, Math.max(2, len - 11), Math.max(1, Math.floor(th / 4)));

    // Side facets on charged shots; the big charge gets a bright tip star.
    if (s.level > 0) {
      ctx.fillStyle = c.primary;
      ctx.fillRect(-4, -halfTh - 3, 2, 3);
      ctx.fillRect(-4, halfTh, 2, 3);
      ctx.fillStyle = c.light;
      ctx.fillRect(Math.floor(len / 2) - 7, -halfTh - 2, 2, 2);
      ctx.fillRect(Math.floor(len / 2) - 7, halfTh, 2, 2);
    }
    if (s.level === 2) {
      ctx.fillStyle = c.core;
      ctx.fillRect(Math.floor(len / 2) - 1, -2, 3, 4);
      ctx.fillRect(Math.floor(len / 2) - 2, -1, 5, 2);
      ctx.fillStyle = c.gold;
      ctx.fillRect(Math.floor(len / 2) + 2, -halfTh - 3, 2, 2);
      ctx.fillRect(Math.floor(len / 2) - 4, halfTh + 1, 2, 2);
    }
  });
}

// Cinder's Ember Burst: a short flame with trailing embers.
function drawFlameShot(ctx, s, c) {
  drawRotatedShot(ctx, s, () => {
    const len = Math.max(s.w, s.h);
    const th = Math.max(4, Math.min(s.w, s.h));
    const halfLen = Math.floor(len / 2);
    const halfTh = Math.ceil(th / 2);
    const flick = Math.floor(s.age * 26 + s.id) % 2;

    ctx.fillStyle = c.primary;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(-halfLen - 3, -halfTh - 2, len + 7, th + 4);
    ctx.globalAlpha = 1;

    // Trailing sparks behind the flame.
    ctx.fillStyle = c.gold;
    for (let i = 0; i < 3 + s.level * 2; i++) {
      const ex = -halfLen - 3 - i * 2;
      const ey = Math.round(Math.sin(s.age * 30 + i * 1.7) * Math.max(1, halfTh - 2));
      ctx.fillRect(ex, ey - 1, 2, 2);
    }

    // Dark outer flame, orange body, gold inner, pale core.
    ctx.fillStyle = c.dark;
    ctx.fillRect(-halfLen + 1, -halfTh, len - 3, th);
    ctx.fillRect(halfLen - 1, -Math.max(1, Math.floor(th / 4)), 3, Math.max(2, Math.floor(th / 2)));
    ctx.fillRect(-halfLen - 1, -Math.max(1, Math.floor(th / 4)), 2, Math.max(2, Math.floor(th / 2)));
    ctx.fillStyle = c.primary;
    ctx.fillRect(-halfLen + 2, -halfTh + 1, Math.max(2, len - 5), Math.max(2, th - 2));
    ctx.fillStyle = c.gold;
    ctx.fillRect(-halfLen + 3, -halfTh + 2, Math.max(2, len - 8), Math.max(1, th - 4));
    ctx.fillStyle = c.light;
    ctx.fillRect(-halfLen + 4, 0, Math.max(2, len - 10), Math.max(1, Math.floor(th / 3)));

    // Wavy flame edges and a bright front tongue.
    ctx.fillStyle = c.primary;
    for (let x = -halfLen + 3; x < halfLen - 3; x += 5) {
      const up = ((Math.floor(x / 5) + flick) % 2) === 0;
      if (up) ctx.fillRect(x, -halfTh - 2, 3, 3);
      else ctx.fillRect(x, halfTh - 1, 3, 3);
    }
    ctx.fillStyle = s.level > 0 ? c.core : c.light;
    ctx.fillRect(halfLen - 2, -1, 3, 3);
    if (s.level === 2) {
      ctx.fillStyle = c.core;
      ctx.fillRect(halfLen - 1, -halfTh - 1, 2, 2);
      ctx.fillRect(halfLen - 1, halfTh - 1, 2, 2);
    }
  });
}

// Posey's Seed Burst: a seed with a tiny sprout; the big charge is a root ball.
function drawSeedShot(ctx, s, c) {
  drawRotatedShot(ctx, s, () => {
    const len = Math.max(s.w, s.h);
    const th = Math.max(5, Math.min(s.w, s.h));
    const halfLen = Math.floor(len / 2);
    const halfTh = Math.floor(th / 2);

    ctx.fillStyle = c.primary;
    ctx.globalAlpha = 0.2;
    ctx.fillRect(-halfLen - 3, -halfTh - 3, len + 6, th + 6);
    ctx.globalAlpha = 1;

    if (s.level === 2) {
      // Large root ball: a stepped round seed with root nubs.
      const r = Math.max(6, Math.ceil(th / 2) + 1);
      pxCircle(ctx, 0, 0, r, c.dark, 2);
      pxCircle(ctx, -1, -1, r - 2, c.primary, 2);
      pxCircle(ctx, -2, -2, Math.max(2, Math.floor(r / 3)), c.light, 2);
      ctx.fillStyle = c.gold;
      ctx.fillRect(-r - 2, -1, 3, 2);
      ctx.fillRect(r - 1, -1, 3, 2);
      ctx.fillRect(-1, -r - 2, 2, 3);
      ctx.fillRect(-1, r - 1, 2, 3);
      ctx.fillStyle = c.light;
      ctx.fillRect(0, -r - 4, 3, 3);
      ctx.fillRect(2, -r - 6, 2, 2);
      ctx.fillStyle = c.core;
      ctx.fillRect(-2, -2, 2, 2);
      return;
    }

    // Stem trailing behind.
    ctx.fillStyle = c.dark;
    ctx.fillRect(-halfLen - 3, -1, 4, 2);
    // Seed shell.
    ctx.fillStyle = c.dark;
    ctx.fillRect(-halfLen + 1, -halfTh, len - 2, th);
    ctx.fillRect(-halfLen - 1, -Math.max(1, halfTh - 2), 2, Math.max(2, th - 4));
    ctx.fillStyle = c.primary;
    ctx.fillRect(-halfLen + 2, -halfTh + 1, Math.max(2, len - 4), Math.max(2, th - 2));
    ctx.fillStyle = c.light;
    ctx.fillRect(-halfLen + 3, -halfTh + 1, Math.max(2, Math.floor(len / 3)), 2);
    ctx.fillStyle = c.gold;
    ctx.fillRect(-halfLen + 3, 0, Math.max(2, Math.floor(len / 3)), 2);
    // Sprout leaf on top.
    ctx.fillStyle = c.light;
    ctx.fillRect(0, -halfTh - 3, 3, 2);
    ctx.fillStyle = c.gold;
    ctx.fillRect(2, -halfTh - 5, 2, 2);
    if (s.level === 1) {
      ctx.fillStyle = c.light;
      ctx.fillRect(-2, halfTh, 2, 3);
      ctx.fillRect(-6, halfTh, 2, 2);
    }
  });
}

// ---------- shields ----------

export function drawPowerShield(ctx, player, shield, def, time) {
  if (!shield.active && shield.breakFlash <= 0) return;
  const c = colorsFor(def);
  const type = def?.shieldType ?? shield.shieldType ?? 'lightning';
  const r = shield.radius;
  const cx = Math.round(player.centerX);
  const cy = Math.round(player.y + player.h / 2);
  const t = shield.pulseTime;
  const dots = 12;

  if (shield.active) {
    // Soft power-colored glow disc behind the copied bear shield pose.
    ctx.globalAlpha = type === 'fire' ? 0.12 : 0.11;
    pxCircle(ctx, cx, cy, r + 1, c.primary, 3);
    ctx.globalAlpha = 1;

    if (type === 'lightning') {
      // Crackling ring of lightning pixels around the copied shield pose.
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2 + t * 3.2;
        const jitter = ((i * 7 + Math.floor(t * 18)) % 3 - 1) * 2;
        const rr = r - 1 + jitter;
        const x = Math.round(cx + Math.cos(a) * rr);
        const y = Math.round(cy + Math.sin(a) * rr);
        ctx.fillStyle = i % 3 === 0 ? c.gold : c.primary;
        ctx.fillRect(x - 1, y - 1, 3, 3);
        if (i % 2 === 0) {
          ctx.fillStyle = c.core;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      ctx.fillStyle = c.gold;
      for (let k = 0; k < 3; k++) {
        const a = t * 5 + k * 2.1;
        const ax = Math.round(cx + Math.cos(a) * (r - 5));
        const ay = Math.round(cy + Math.sin(a) * (r - 5));
        ctx.fillRect(ax - 2, ay, 2, 2);
        ctx.fillRect(ax, ay - 2, 2, 2);
        ctx.fillRect(ax, ay + 2, 2, 2);
      }
    } else if (type === 'fire') {
      // Ring of fire with rising flame tongues around the shield.
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2 + t * 2.4;
        const flick = ((Math.floor(t * 16) + i) % 2);
        const rr = r - 1 + flick * 2;
        const x = Math.round(cx + Math.cos(a) * rr);
        const y = Math.round(cy + Math.sin(a) * rr);
        ctx.fillStyle = c.primary;
        ctx.fillRect(x - 1, y - 2, 3, 3);
        ctx.fillStyle = i % 2 === 0 ? c.gold : c.light;
        ctx.fillRect(x, y - 1, 2, 3);
        ctx.fillStyle = c.gold;
        ctx.fillRect(x, y - 4 - flick * 2, 2, 2);
      }
      ctx.fillStyle = c.light;
      for (let k = 0; k < 4; k++) {
        const a = t * 4 + k * 1.57;
        const rr = r - 6;
        ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr) - 1, 2, 2);
      }
    } else if (type === 'ice') {
      // Ring of ice crystals with inner sparkles.
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2 + t * 1.5;
        const rr = r - 1;
        const x = Math.round(cx + Math.cos(a) * rr);
        const y = Math.round(cy + Math.sin(a) * rr);
        ctx.fillStyle = i % 3 === 0 ? c.core : c.primary;
        ctx.fillRect(x - 1, y - 2, 2, 5);
        ctx.fillRect(x - 2, y - 1, 5, 2);
        ctx.fillStyle = c.light;
        ctx.fillRect(x - 1, y - 1, 2, 2);
        if (i % 4 === 0) {
          ctx.fillStyle = c.gold;
          ctx.fillRect(x - 3, y, 3, 2);
        }
      }
      ctx.fillStyle = c.core;
      for (let k = 0; k < 3; k++) {
        const a = t * 3 + k * 2.4;
        const px = Math.round(cx + Math.cos(a) * (r - 6));
        const py = Math.round(cy + Math.sin(a) * (r - 6));
        ctx.fillRect(px - 1, py, 3, 1);
        ctx.fillRect(px, py - 1, 1, 3);
      }
    } else {
      // Ring of vines and leaves around the shield.
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2 + t * 2.1;
        const rr = r - 1 + ((i % 2) ? -1 : 1);
        const x = Math.round(cx + Math.cos(a) * rr);
        const y = Math.round(cy + Math.sin(a) * rr);
        ctx.fillStyle = c.dark;
        ctx.fillRect(x - 2, y - 1, 4, 3);
        ctx.fillStyle = i % 3 === 0 ? c.gold : c.primary;
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = c.light;
        ctx.fillRect(x, y, 2, 2);
        if (i % 3 === 0) {
          ctx.fillStyle = c.gold;
          ctx.fillRect(x + 1, y - 3, 2, 2);
        }
      }
      ctx.fillStyle = c.light;
      for (let k = 0; k < 3; k++) {
        const a = t * 2.7 + k * 2.1;
        const px = Math.round(cx + Math.cos(a) * (r - 6));
        const py = Math.round(cy + Math.sin(a) * (r - 6));
        ctx.fillRect(px, py, 2, 2);
      }
    }

    // Contact flash when the shield blocks a shot or touches an enemy.
    if (shield.blockFlash > 0) {
      ctx.fillStyle = c.core;
      const br = r + 3;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.3;
        ctx.fillRect(Math.round(cx + Math.cos(a) * br) - 1, Math.round(cy + Math.sin(a) * br) - 1, 3, 3);
      }
    }
  }

  // Expanding ring when the shield breaks from too many hits.
  if (shield.breakFlash > 0) {
    const cfgTime = shield.cfg.breakFlashSeconds || 1;
    const k = 1 - Math.min(1, shield.breakFlash / cfgTime);
    const br = r + Math.round(k * 14);
    ctx.fillStyle = c.gold;
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + k * 2;
      if (i % 2 === 0) {
        ctx.fillRect(Math.round(cx + Math.cos(a) * br) - 1, Math.round(cy + Math.sin(a) * br) - 1, 3, 3);
      }
    }
    ctx.fillStyle = c.core;
    ctx.fillRect(cx - 1, cy - r - 4, 2, 8);
    ctx.fillRect(cx - r - 4, cy - 1, 8, 2);
  }
}

export function drawPowerCharge(ctx, player, weapon, def) {
  if (!weapon.charging) return;
  const c = colorsFor(def);
  const level = weapon.chargeLevel;
  const cx = Math.round(player.centerX);
  const cy = Math.round(player.y + player.h / 2);
  const rr = 12 + level * 4;
  const t = weapon.chargeTime;
  const count = 2 + level * 3;
  for (let i = 0; i < count; i++) {
    const a = t * (8 + level * 4) + i * (Math.PI * 2 / count);
    const r = rr - ((Math.floor(t * 22) + i) % 2) * 3;
    const x = Math.round(cx + Math.cos(a) * r);
    const y = Math.round(cy + Math.sin(a) * r);
    ctx.fillStyle = level >= 2 ? c.core : (level === 1 ? c.gold : c.primary);
    ctx.fillRect(x - 1, y - 1, 2, 2);
    if (level >= 1 && i % 2 === 0) {
      ctx.fillStyle = c.primary;
      ctx.fillRect(x - 2, y, 4, 1);
    }
  }
  if (level === 2) pxCircle(ctx, cx, cy, 3, c.core, 2);
  else if (level === 1) pxCircle(ctx, cx, cy, 2, c.gold, 2);
}

// ---------- Cinder ground fire and Posey/Lumi impact bursts ----------

export function drawGroundFires(ctx, fires, time) {
  for (const f of fires) {
    const x = Math.round(f.x);
    const y = Math.round(f.y);
    const w = f.w;
    const h = f.h;
    const lifeK = Math.max(0, Math.min(1, f.age / Math.max(0.01, f.life)));
    const fade = lifeK > 0.75 ? (1 - lifeK) / 0.25 : 1;
    const t = time * 14 + f.id;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(255, 122, 46, 0.2)';
    ctx.fillRect(x - 3, y - 4, w + 6, h + 6);
    ctx.fillStyle = '#9c2a1a';
    ctx.fillRect(x, y + h - 3, w, 3);
    for (let i = 0; i < w; i += 4) {
      const hi = 2 + Math.round(Math.abs(Math.sin(t + i * 0.9)) * (h - 1));
      ctx.fillStyle = '#ff7a2e';
      ctx.fillRect(x + i, y + h - hi, 3, hi);
      ctx.fillStyle = '#ffe14a';
      ctx.fillRect(x + i + 1, y + h - Math.max(2, hi - 2), 1, Math.max(1, hi - 3));
      if ((i / 4 + Math.floor(t)) % 3 === 0) {
        ctx.fillStyle = '#fff5c8';
        ctx.fillRect(x + i + 1, y + h - hi - 3, 2, 2);
      }
    }
    ctx.restore();
  }
}

export function drawImpactBursts(ctx, bursts, time, characters) {
  for (const burst of bursts) {
    const k = Math.max(0, Math.min(1, burst.age / Math.max(0.01, burst.life)));
    const cx = Math.round(burst.x);
    const cy = Math.round(burst.y);
    const radius = Math.max(4, Math.round(burst.radius * (0.55 + k * 0.65)));
    const def = characters?.get?.(burst.ownerId);
    const c = colorsFor(def);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - k);
    if (burst.type === 'vines') {
      // Green vines and leaves burst out from the seed impact.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.35;
        const len = radius + ((i + Math.floor(time * 30)) % 2) * 3;
        ctx.fillStyle = c.dark;
        ctx.fillRect(Math.round(cx + Math.cos(a) * (len - 3)), Math.round(cy + Math.sin(a) * (len - 3)), 4, 3);
        ctx.fillStyle = i % 2 === 0 ? c.primary : c.gold;
        ctx.fillRect(Math.round(cx + Math.cos(a) * len), Math.round(cy + Math.sin(a) * len) - 1, 2, 2);
        ctx.fillStyle = c.light;
        ctx.fillRect(Math.round(cx + Math.cos(a + 0.12) * (len + 3)), Math.round(cy + Math.sin(a + 0.12) * (len + 3)), 2, 2);
      }
      ctx.fillStyle = c.light;
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    } else {
      // Ice shards flash outward.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const len = radius + (i % 3) * 2;
        ctx.fillStyle = i % 2 === 0 ? c.core : c.primary;
        ctx.fillRect(Math.round(cx + Math.cos(a) * len) - 1, Math.round(cy + Math.sin(a) * len) - 2, 2, 4);
        ctx.fillStyle = c.light;
        ctx.fillRect(Math.round(cx + Math.cos(a) * (len - 4)), Math.round(cy + Math.sin(a) * (len - 4)), 2, 2);
      }
      ctx.fillStyle = c.core;
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
    ctx.restore();
  }
}
