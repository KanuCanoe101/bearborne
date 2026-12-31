// Pixel art for Step 8B World 2 content: the ten winter enemies, their shots,
// and the snow/ice hazards. Everything draws in world space.
// Hard variants share one deeper blue palette and carry a small ice mark
// above their health bar.

function pxCircle(ctx, cx, cy, r, color, step = 2) {
  ctx.fillStyle = color;
  const rr = r * r;
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      if (x * x + y * y <= rr) ctx.fillRect(cx + x, cy + y, step, step);
    }
  }
}

// Normal colors [body, light, dark, eye] for the ten World 2 enemy types.
const ENEMY_COLORS = {
  'snow-roller': ['#e6f0fa', '#ffffff', '#9db6cc', '#2b3a55'],
  'penguin-sledder': ['#2b3d5c', '#f2f8fc', '#16233a', '#ffd45e'],
  'ice-crab': ['#4f9ad6', '#bfe8ff', '#27578a', '#ffd45e'],
  'icicle-dropper': ['#7fc4ee', '#eafcff', '#3a78b0', '#2b3a55'],
  'snowman-turret': ['#e8f2fa', '#ffffff', '#9fb9cf', '#ff7a3d'],
  'frozen-sentinel': ['#3f7fc0', '#cfeaff', '#1d3f6e', '#7ff0ff'],
  'snow-owl': ['#dbe9f5', '#ffffff', '#7d9ab8', '#ffb347'],
  'frozen-bat': ['#274a80', '#7fb2e6', '#12284a', '#ff6b6b'],
  'chill-wisp': ['#6fd0ff', '#e6fbff', '#2a6fa8', '#ffffff'],
  'hail-cloud': ['#9fb6d0', '#e8f2fc', '#5c7391', '#4a90d9']
};
// Hard variants: a deeper blue coat so they read as tougher at a glance.
const HARD_BODY = '#1c4a94';
const HARD_LIGHT = '#5aa4e8';
const HARD_DARK = '#0e274f';

export const WINTER_ENEMY_TYPE_SET = new Set(Object.keys(ENEMY_COLORS));
export const WINTER_SHOT_STYLES = new Set(['snowball', 'shard', 'icicle', 'feather', 'hail']);
export const WINTER_HAZARD_TYPES = new Set(['ice-floor', 'deep-snow', 'wind-gust', 'falling-icicle']);

export function isWinterEnemy(type) { return WINTER_ENEMY_TYPE_SET.has(type); }
export function isWinterShotStyle(style) { return WINTER_SHOT_STYLES.has(style); }
export function isWinterHazard(type) { return WINTER_HAZARD_TYPES.has(type); }

export function winterEnemyColors(type, hard) {
  const c = ENEMY_COLORS[type] ?? ['#8fb6d8', '#eaf6ff', '#3f6a94', '#ffffff'];
  return {
    body: hard ? HARD_BODY : c[0],
    light: hard ? HARD_LIGHT : c[1],
    dark: hard ? HARD_DARK : c[2],
    eye: c[3],
    hard: Boolean(hard),
    hardGlow: hard ? '#9fe0ff' : undefined,
    mark: '#bfe8ff'
  };
}

export function drawWinterEnemy(ctx, e, colors, time, p) {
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
  const telling = e.mode === 'tell' && (Math.floor(time * 14) % 2 === 0);

  if (e.type === 'snow-roller') {
    // Round snowball with a scruffy fringe and tiny eyes.
    const wob = telling ? Math.round(Math.sin(time * 40) * 1) : 0;
    pxCircle(ctx, cx + wob, cy, Math.round(w / 2), dark, 2);
    pxCircle(ctx, cx + wob, cy - 1, Math.round(w / 2) - 2, body, 2);
    pxCircle(ctx, cx + wob, cy - 3, Math.round(w / 4), light, 2);
    ctx.fillStyle = light;
    ctx.fillRect(cx - 5 + wob, y - 2, 4, 3);
    ctx.fillRect(cx + 2 + wob, y - 1, 3, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 2 + wob, y + h - 4, 3, 2);
    ctx.fillRect(x + w - 5 + wob, y + h - 4, 3, 2);
    ctx.fillStyle = eye;
    ctx.fillRect(cx + (face > 0 ? 1 : -5) + wob, cy - 2, 2, 2);
    ctx.fillRect(cx + (face > 0 ? 5 : -9) + wob, cy - 2, 2, 2);
    if (telling) {
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(cx - w / 2 - 4, cy - 2, 3, 4);
    }
  } else if (e.type === 'penguin-sledder') {
    const sliding = e.mode === 'slide';
    const down = e.mode === 'down';
    ctx.save();
    if (sliding) {
      const lean = face * 2;
      ctx.translate(lean, 0);
    }
    // Sled runners (always under the feet).
    ctx.fillStyle = dark;
    ctx.fillRect(x - 3, y + h - 2, w + 6, 2);
    ctx.fillRect(x - 3 + (face > 0 ? w + 3 : 0), y + h - 5, 2, 4);
    if (down) {
      // Sitting down: squashed, dizzy.
      ctx.fillStyle = body;
      ctx.fillRect(x + 2, y + h - 15, w - 4, 11);
      ctx.fillRect(x + 4, y + h - 6, 4, 4);
      ctx.fillRect(x + w - 8, y + h - 6, 4, 4);
      ctx.fillStyle = light;
      ctx.fillRect(x + 5, y + h - 13, w - 12, 6);
      ctx.fillStyle = eye;
      ctx.fillRect(x + 5, y + h - 17, 2, 2);
      ctx.fillRect(x + w - 7, y + h - 17, 2, 2);
      ctx.fillStyle = light;
      for (let i = 0; i < 2; i++) {
        const sx = Math.round(Math.sin(time * 6 + i * 2) * 3);
        ctx.fillRect(cx - 4 + sx, y + h - 22, 3, 1);
      }
    } else {
      // Upright penguin with white belly, beak, and flipper.
      ctx.fillStyle = body;
      ctx.fillRect(x + 2, y + 3, w - 4, h - 5);
      ctx.fillRect(x + 3, y, w - 6, 4);
      ctx.fillStyle = light;
      ctx.fillRect(x + 4, y + 7, w - 8, h - 11);
      ctx.fillRect(x + 3, y, 3, 2);
      ctx.fillStyle = dark;
      ctx.fillRect(face > 0 ? x + 1 : x + w - 5, y + 8, 4, 7);
      ctx.fillStyle = eye;
      ctx.fillRect(face > 0 ? x + w - 8 : x + 5, y + 4, 3, 3);
      ctx.fillStyle = colors.eye;
      ctx.fillRect(face > 0 ? x + w - 3 : x + 1, y + 5, 3, 2);
      ctx.fillStyle = colors.eye;
      ctx.fillRect(x + 3, y + h - 2, 4, 2);
      ctx.fillRect(x + w - 7, y + h - 2, 4, 2);
      if (sliding) {
        ctx.fillStyle = 'rgba(214, 240, 255, 0.8)';
        ctx.fillRect(face > 0 ? x - 5 : x + w - 1, y + 10, 6, 2);
        ctx.fillRect(face > 0 ? x - 4 : x + w - 2, y + 15, 5, 2);
      }
    }
    ctx.restore();
    if (telling) {
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(cx - 2, y - 4, 4, 2);
      ctx.fillRect(cx - 1, y - 6, 2, 2);
    }
  } else if (e.type === 'ice-crab') {
    // Low crab with two raised claws.
    ctx.fillStyle = body;
    ctx.fillRect(x + 3, y + 5, w - 6, h - 8);
    ctx.fillStyle = light;
    ctx.fillRect(x + 5, y + 5, w - 10, 3);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 2, y + 8, 2, 2);
    ctx.fillRect(x + w - 4, y + 8, 2, 2);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = dark;
      ctx.fillRect(x + 4 + i * 5, y + h - 3, 2, 3);
    }
    const lift = telling ? -3 : 0;
    for (const side of [-1, 1]) {
      const bx = side < 0 ? x - 1 : x + w - 4;
      ctx.fillStyle = body;
      ctx.fillRect(bx, y + 2 + lift, 5, 7);
      ctx.fillStyle = light;
      ctx.fillRect(bx + (side < 0 ? 0 : 3), y + 1 + lift, 2, 5);
      ctx.fillStyle = dark;
      ctx.fillRect(bx + 1, y + 4 + lift, 3, 2);
    }
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 4, y + 7, 2, 2);
    ctx.fillRect(cx + 2, y + 7, 2, 2);
    if (telling) {
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(cx - 3, y - 4, 2, 3);
      ctx.fillRect(cx + 1, y - 4, 2, 3);
      ctx.fillRect(cx - 1, y - 6, 2, 2);
    }
  } else if (e.type === 'icicle-dropper') {
    // Clings to the ceiling; a long pointed icicle hangs below.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 2, y, w - 4, 5);
    ctx.fillStyle = body;
    ctx.fillRect(x + 4, y + 4, w - 8, Math.round(h * 0.55));
    ctx.fillRect(x + 6, y + 4 + Math.round(h * 0.55), w - 12, Math.round(h * 0.2));
    ctx.fillRect(cx - 1, y + h - 4, 2, 4);
    ctx.fillStyle = light;
    ctx.fillRect(x + 5, y + 4, 2, Math.round(h * 0.55));
    ctx.fillRect(cx - 3, y + 2, 2, 2);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 4 + (face > 0 ? 2 : 0), y + 3, 2, 2);
    ctx.fillRect(cx + (face > 0 ? 2 : -4), y + 3, 2, 2);
    if (telling || e.mode === 'drop') {
      ctx.fillStyle = telling ? '#ffd45e' : '#eafcff';
      ctx.fillRect(cx - 1, y + h - 2, 2, 3);
      ctx.fillRect(cx - 3, y + h + 2, 6, 1);
    }
  } else if (e.type === 'snowman-turret') {
    // Stacked snowman with a carrot nose and stick arm.
    pxCircle(ctx, cx, y + h - 7, 8, light, 2);
    pxCircle(ctx, cx, y + h - 8, 6, body, 2);
    pxCircle(ctx, cx, y + 7, 6, light, 2);
    pxCircle(ctx, cx, y + 6, 4, body, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 2, y + 2, 4, 2);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 3 + (face > 0 ? 1 : 0), y + 6, 2, 2);
    ctx.fillRect(cx + (face > 0 ? 2 : -3), y + 6, 2, 2);
    ctx.fillRect(cx + (face > 0 ? 3 : -6), y + 8, 3, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, y + 11, 2, 2);
    ctx.fillRect(cx - 1, y + 15, 2, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(face > 0 ? x + w - 5 : x, y + 12, 5, 2);
    if (telling) {
      ctx.fillStyle = '#ffd45e';
      pxCircle(ctx, cx, y + 14, 3, '#ffd45e', 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, y + 13, 2, 2);
    }
  } else if (e.type === 'frozen-sentinel') {
    // Ice statue with a glowing gem core and flat base.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 1, y + h - 4, w - 2, 4);
    ctx.fillStyle = body;
    ctx.fillRect(x + 3, y + 4, w - 6, h - 8);
    ctx.fillRect(x + 5, y, w - 10, 5);
    ctx.fillRect(x + 1, y + 10, 3, 5);
    ctx.fillRect(x + w - 4, y + 10, 3, 5);
    ctx.fillStyle = light;
    ctx.fillRect(x + 4, y + 5, 3, h - 10);
    ctx.fillRect(x + 6, y, w - 14, 2);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 4, y + 7, 2, 3);
    ctx.fillRect(cx + 2, y + 7, 2, 3);
    // Core crystal on the chest.
    const core = e.mode === 'beam' ? '#ffffff' : (telling ? '#ffd45e' : light);
    ctx.fillStyle = core;
    ctx.fillRect(cx - 2, y + 13, 4, 5);
    ctx.fillRect(cx - 1, y + 12, 2, 7);
    ctx.fillRect(cx - 3, y + 15, 6, 2);
    if (e.mode === 'beam' || e.mode === 'tell') {
      // Draw the live floor beam (plus ceiling beam on hard when firing).
      if (e.mode === 'beam') {
        const boxes = e.beamBoxes();
        for (const b of boxes) {
          const bx = Math.round(b.x);
          const by = Math.round(b.y);
          const bw = Math.round(b.w);
          ctx.fillStyle = 'rgba(111, 200, 248, 0.35)';
          ctx.fillRect(bx, by - 2, bw, b.h + 4);
          ctx.fillStyle = '#6fc8f8';
          ctx.fillRect(bx, by, bw, b.h);
          ctx.fillStyle = '#eafcff';
          ctx.fillRect(bx, by + Math.floor(b.h / 2) - 1, bw, 3);
          ctx.fillStyle = '#ffffff';
          const wob = Math.round(Math.sin(time * 30) * 3);
          for (let sx = bx + 4; sx < bx + bw - 4; sx += 14) {
            ctx.fillRect(sx + wob, by + 2, 5, 2);
          }
        }
      } else {
        // Tell flash: small pips where the beams will start.
        ctx.fillStyle = colors.eye;
        ctx.fillRect(cx - 11, y + h - 5, 4, 2);
        ctx.fillRect(cx + 7, y + h - 5, 4, 2);
        if (e.hard) {
          ctx.fillRect(cx - 11, y + 4, 4, 2);
          ctx.fillRect(cx + 7, y + 4, 4, 2);
        }
      }
    }
  } else if (e.type === 'snow-owl') {
    const flap = Math.floor(time * 9) % 2 === 0;
    ctx.fillStyle = dark;
    ctx.fillRect(x, y + (flap ? 4 : 10), 7, 3);
    ctx.fillRect(x + w - 7, y + (flap ? 4 : 10), 7, 3);
    ctx.fillStyle = body;
    ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillRect(x + 2, y + 2, 3, 4);
    ctx.fillRect(x + w - 5, y + 2, 3, 4);
    ctx.fillStyle = light;
    ctx.fillRect(x + 7, y + 8, w - 14, h - 12);
    ctx.fillStyle = body;
    ctx.fillRect(x + 6, y + h - 4, 3, 3);
    ctx.fillRect(x + w - 9, y + h - 4, 3, 3);
    // Ear tufts and eyes.
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 6, y + 1, 2, 3);
    ctx.fillRect(cx + 4, y + 1, 2, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 5, y + 6, 3, 3);
    ctx.fillRect(cx + 2, y + 6, 3, 3);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(cx + (face > 0 ? 0 : -2), y + 9, 3, 2);
    if (telling) {
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(cx - 1, y + h + 1, 2, 3);
    }
  } else if (e.type === 'frozen-bat') {
    const swoop = e.mode === 'swoop' || e.mode === 'climb';
    const flap = Math.floor(time * 12) % 2 === 0;
    const wingY = swoop ? (flap ? 2 : 7) : (flap ? 4 : 2);
    ctx.fillStyle = dark;
    ctx.fillRect(x - 2, y + wingY, 7, 4);
    ctx.fillRect(x + w - 5, y + wingY, 7, 4);
    ctx.fillRect(x + 1, y + wingY + (flap ? 3 : 0), 4, 5);
    ctx.fillRect(x + w - 5, y + wingY + (flap ? 3 : 0), 4, 5);
    ctx.fillStyle = body;
    ctx.fillRect(cx - 5, y + 3, 10, 10);
    ctx.fillStyle = light;
    ctx.fillRect(cx - 3, y + 7, 6, 4);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 4, y + 1, 3, 3);
    ctx.fillRect(cx + 1, y + 1, 3, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 3, y + 6, 2, 2);
    ctx.fillRect(cx + 1, y + 6, 2, 2);
    ctx.fillStyle = '#eafcff';
    ctx.fillRect(cx - 2 + (face > 0 ? 0 : 2), y + 10, 2, 2);
    if (telling) {
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(cx - 4, y - 3, 2, 3);
      ctx.fillRect(cx - 1, y - 4, 2, 2);
      ctx.fillRect(cx + 2, y - 3, 2, 3);
    }
  } else if (e.type === 'chill-wisp') {
    const bob = Math.round(Math.sin(time * 6 + x * 0.2) * 2);
    ctx.globalAlpha = 0.3;
    pxCircle(ctx, cx, cy + bob, 9, light, 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = body;
    ctx.fillRect(cx - 4, cy - 4 + bob, 8, 8);
    ctx.fillRect(cx - 3, cy - 6 + bob, 6, 12);
    ctx.fillStyle = light;
    ctx.fillRect(cx - 3, cy - 4 + bob, 3, 4);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, cy + 6 + bob, 2, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 3 + (face > 0 ? 2 : 0), cy - 1 + bob, 2, 2);
    ctx.fillRect(cx + 1 + (face > 0 ? 2 : -2), cy - 1 + bob, 2, 2);
    if (e.mode === 'gust') {
      ctx.fillStyle = 'rgba(214, 244, 255, 0.75)';
      const dir = face;
      for (let i = 0; i < 3; i++) {
        const len = 10 + i * 5;
        const sx = cx + dir * (8 + ((Math.floor(time * 30) + i * 9) % 16));
        ctx.fillRect(sx, cy - 4 + i * 5 + bob, len, 2);
      }
    } else if (telling) {
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(cx + face * 9 - 1, cy - 2 + bob, 3, 4);
    }
  } else if (e.type === 'hail-cloud') {
    // Puffy cloud with a grumpy face and hail lumps along its base.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 2, y + 6, w - 4, h - 10);
    ctx.fillRect(x + 5, y + 2, w - 12, 5);
    ctx.fillRect(x + 9, y, w - 18, 4);
    ctx.fillStyle = body;
    ctx.fillRect(x + 3, y + 6, w - 6, h - 12);
    ctx.fillRect(x + 6, y + 3, w - 14, 4);
    ctx.fillStyle = light;
    ctx.fillRect(x + 6, y + 3, w - 18, 2);
    ctx.fillRect(x + 4, y + 6, 5, 3);
    ctx.fillStyle = colors.eye;
    ctx.fillRect(cx - 6, y + 8, 2, 2);
    ctx.fillRect(cx + 4, y + 8, 2, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 2, y + 11, 4, 1);
    ctx.fillStyle = light;
    const hx = Math.round(Math.sin(time * 2.4) * 2);
    ctx.fillRect(x + 6 + hx, y + h - 4, 4, 3);
    ctx.fillRect(x + w - 11 + hx, y + h - 4, 4, 3);
    ctx.fillRect(cx - 2 + hx, y + h - 5, 4, 4);
    if (telling) {
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(cx - 7, y + h + 1, 2, 3);
      ctx.fillRect(cx + 5, y + h + 1, 2, 3);
    }
  }

  // Harder variants: a small ice diamond above the enemy (same slot as the
  // World 1 hard mark, in frost blue).
  if (colors.hard) {
    const pulse = Math.floor(time * 8) % 2 === 0;
    ctx.fillStyle = colors.mark ?? '#bfe8ff';
    ctx.fillRect(cx - 1, y - 16, 2, 6);
    ctx.fillRect(cx - 3, y - 14, 6, 2);
    ctx.fillStyle = pulse ? '#ffffff' : '#7fd0ff';
    ctx.fillRect(cx - 1, y - 14, 2, 2);
  }
}

// ---------- winter shots ----------

export function drawWinterShot(ctx, shot, p, time) {
  const x = Math.round(shot.x);
  const y = Math.round(shot.y);
  const w = shot.w;
  const h = shot.h;
  const cx = Math.round(x + w / 2);
  const cy = Math.round(y + h / 2);
  const style = shot.style;

  if (style === 'snowball') {
    pxCircle(ctx, cx, cy, Math.max(3, Math.round(w / 2)), '#9db6cc', 2);
    pxCircle(ctx, cx, cy - 1, Math.max(2, Math.round(w / 2) - 1), '#f4f9fd', 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 2, cy - 3, 2, 2);
    if (w >= 11) {
      // Spin flecks for the big rolling ball.
      const ph = Math.floor(time * 12) % 2;
      ctx.fillStyle = '#9db6cc';
      ctx.fillRect(cx - 3 + ph * 4, cy + 2, 2, 2);
    }
    return;
  }
  if (style === 'shard') {
    const vx = shot.vx >= 0 ? 1 : -1;
    const vy = shot.vy ?? 0;
    const ang = Math.atan2(vy, shot.vx ?? vx);
    const ox = Math.cos(ang);
    const oy = Math.sin(ang);
    ctx.fillStyle = '#2c6fa8';
    for (let i = -2; i <= 2; i++) {
      const tx = cx + ox * i * 2;
      const ty = cy + oy * i * 2;
      const wd = 2 - Math.abs(i) * 0.5;
      ctx.fillRect(Math.round(tx - wd / 2), Math.round(ty - wd / 2), Math.max(1, Math.round(wd)), Math.max(1, Math.round(wd)));
    }
    ctx.fillStyle = '#7fd0ff';
    ctx.fillRect(Math.round(cx - 2), Math.round(cy - 2), 4, 4);
    ctx.fillStyle = '#eafcff';
    ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 2);
    return;
  }
  if (style === 'icicle') {
    // Falling icicle shot: pointed tip down, bright core.
    ctx.fillStyle = '#3a78b0';
    ctx.fillRect(x + 1, y, w - 2, Math.round(h * 0.55));
    ctx.fillRect(x + 2, y + Math.round(h * 0.55), w - 4, Math.round(h * 0.3));
    ctx.fillRect(cx - 1, y + Math.round(h * 0.85), 2, Math.max(2, Math.round(h * 0.15)));
    ctx.fillStyle = '#7fc4ee';
    ctx.fillRect(x + 2, y + 1, w - 5, Math.round(h * 0.5));
    ctx.fillStyle = '#eafcff';
    ctx.fillRect(x + 2, y + 1, 2, Math.round(h * 0.55));
    ctx.fillStyle = 'rgba(234, 252, 255, 0.45)';
    ctx.fillRect(cx - 1, y - 5, 2, 4);
    return;
  }
  if (style === 'feather') {
    // White-blue feather with a curved quill.
    const ang = Math.atan2(shot.vy ?? 0, shot.vx ?? 1);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = '#7d9ab8';
    ctx.fillRect(-1, -6, 2, 12);
    ctx.fillStyle = '#eaf6ff';
    ctx.fillRect(-3, -5, 6, 8);
    ctx.fillRect(-2, 3, 4, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -4, 2, 5);
    ctx.fillStyle = '#4a90d9';
    ctx.fillRect(-3, -2, 2, 2);
    ctx.restore();
    return;
  }
  if (style === 'hail') {
    // Small round hail stone.
    ctx.fillStyle = '#4a90d9';
    ctx.fillRect(cx - 3, cy - 2, 6, 4);
    ctx.fillRect(cx - 2, cy - 3, 4, 6);
    ctx.fillStyle = '#bfe8ff';
    ctx.fillRect(cx - 2, cy - 2, 4, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 1, cy - 2, 2, 2);
    return;
  }
  pxCircle(ctx, cx, cy, Math.max(3, Math.round(w / 2)), '#bfe8ff', 2);
}

// ---------- winter hazards ----------

export function drawWinterHazard(ctx, h, time, p) {
  if (h.type === 'ice-floor') {
    // Slick shining ice sheet on top of the floor.
    const x = Math.round(h.box.x);
    const y = Math.round(h.box.y);
    const w = Math.round(h.box.w);
    ctx.fillStyle = 'rgba(160, 224, 255, 0.85)';
    ctx.fillRect(x, y - 2, w, 6);
    ctx.fillStyle = 'rgba(234, 250, 255, 0.95)';
    ctx.fillRect(x + 1, y - 2, w - 2, 2);
    ctx.fillStyle = '#7fc4ee';
    ctx.fillRect(x, y + 2, w, 2);
    // Sliding glints.
    for (let i = 0; i < Math.max(1, Math.floor(w / 22)); i++) {
      const gx = x + 4 + ((Math.floor(time * 26) + i * 31) % Math.max(1, w - 12));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx, y - 1, 5, 1);
      ctx.fillRect(gx + 2, y + 1, 2, 1);
    }
    return;
  }
  if (h.type === 'deep-snow') {
    // Soft piled snow drifts with a sparkling crust.
    const x = Math.round(h.box.x);
    const y = Math.round(h.box.y);
    const w = Math.round(h.box.w);
    const hh = Math.round(h.box.h);
    ctx.fillStyle = '#bcd4e8';
    ctx.fillRect(x, y - 3, w, hh + 3);
    for (let bx = 0; bx < w; bx += 12) {
      const bump = 2 + ((bx / 12) % 2) * 2;
      ctx.fillStyle = '#eef6fc';
      ctx.fillRect(x + bx, y - 3 - bump + 2, Math.min(12, w - bx), bump + 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + bx + 1, y - 3 - bump + 2, Math.min(8, w - bx - 2), 1);
    }
    ctx.fillStyle = '#f6fbff';
    const tw = Math.floor(time * 3) % 4;
    ctx.fillRect(x + 6 + tw * 9, y - 6, 2, 2);
    ctx.fillRect(x + w - 14 - tw * 7, y - 5, 1, 1);
    // Footprint dents.
    ctx.fillStyle = '#9fb9cf';
    ctx.fillRect(x + 5, y + 3, 4, 2);
    ctx.fillRect(x + Math.floor(w / 2), y + 4, 4, 2);
    return;
  }
  if (h.type === 'wind-gust') {
    // Gust zone: faint drifting streaks, brighter during warning and active.
    const x = Math.round(h.box.x);
    const y = Math.round(h.box.y);
    const w = Math.round(h.box.w);
    const hh = Math.round(h.box.h);
    const dir = h.dir ?? 1;
    if (h.warn || h.active) {
      ctx.fillStyle = h.active ? 'rgba(230, 246, 255, 0.16)' : 'rgba(230, 246, 255, 0.07)';
      ctx.fillRect(x, y, w, hh);
    }
    const speed = h.active ? 240 : 60;
    const count = h.active ? Math.floor(hh / 14) : 4;
    for (let i = 0; i < count; i++) {
      const lane = (i * 37) % Math.max(1, hh - 10);
      const len = h.active ? 26 + (i % 3) * 8 : 8;
      const span = w + len + 20;
      const prog = ((time * speed + i * 53) % span);
      const sx = dir > 0 ? x - len + prog : x + w + len - prog;
      const wob = Math.round(Math.sin(time * 5 + i) * 3);
      ctx.fillStyle = h.active
        ? (i % 2 === 0 ? 'rgba(234, 248, 255, 0.85)' : 'rgba(180, 224, 250, 0.7)')
        : (h.warn ? 'rgba(234, 248, 255, 0.5)' : 'rgba(234, 248, 255, 0.22)');
      ctx.fillRect(Math.round(sx), y + 6 + lane + wob, len, 2);
      if (h.active) ctx.fillRect(Math.round(sx) + (dir > 0 ? len - 4 : 2), y + 4 + lane + wob, 2, 6);
    }
    return;
  }
  if (h.type === 'falling-icicle') {
    const cx = Math.round(h.cx);
    if (h.state === 'warn') {
      // Ceiling glint: blinks faster as the icicle is about to drop.
      const blink = Math.floor(time * 16) % 2 === 0;
      ctx.fillStyle = '#3a78b0';
      ctx.fillRect(cx - 5, h.topY, 10, 3);
      ctx.fillStyle = blink ? '#ffffff' : '#ffd45e';
      ctx.fillRect(cx - 1, h.topY + 3, 2, 6);
      ctx.fillRect(cx - 3, h.topY + 5, 6, 2);
      ctx.fillStyle = 'rgba(191, 232, 255, 0.8)';
      ctx.fillRect(cx - 1, h.topY + 10, 1, 4);
    } else if (h.state === 'fall' || h.state === 'impact') {
      const x = Math.round(h.box.x);
      const y = Math.round(h.box.y);
      const w = Math.round(h.box.w);
      const hh = Math.round(h.box.h);
      ctx.fillStyle = '#2c6fa8';
      ctx.fillRect(x + 1, y, w - 2, Math.round(hh * 0.55));
      ctx.fillRect(x + 2, y + Math.round(hh * 0.55), w - 4, Math.round(hh * 0.3));
      ctx.fillRect(cx - 1, y + Math.round(hh * 0.85), 2, Math.max(2, Math.round(hh * 0.15)));
      ctx.fillStyle = '#7fc4ee';
      ctx.fillRect(x + 2, y + 1, w - 5, Math.round(hh * 0.5));
      ctx.fillRect(x + 3, y + Math.round(hh * 0.5), w - 6, Math.round(hh * 0.26));
      ctx.fillStyle = '#eafcff';
      ctx.fillRect(x + 2, y + 1, 2, Math.round(hh * 0.55));
      ctx.fillRect(x + 3, y + 1, Math.max(1, w - 8), 2);
      if (h.state === 'impact') {
        const fy = Math.round(h.box.y + hh);
        ctx.fillStyle = '#bfe8ff';
        ctx.fillRect(cx - 7, fy - 2, 4, 2);
        ctx.fillRect(cx + 3, fy - 2, 4, 2);
        ctx.fillRect(cx - 2, fy - 5, 2, 2);
        ctx.fillRect(cx + 1, fy - 6, 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 1, fy - 3, 2, 2);
      }
    }
  }
}
