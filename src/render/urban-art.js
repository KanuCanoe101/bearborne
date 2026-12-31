// Pixel art for Step 8C World 3 content: the ten urban/factory enemies, their
// shots, and the city hazards. Everything draws in world space.
// Hard variants share one darker coat with a toxic-green glow and carry a
// small hazard mark above their health bar.

function pxCircle(ctx, cx, cy, r, color, step = 2) {
  ctx.fillStyle = color;
  const rr = r * r;
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      if (x * x + y * y <= rr) ctx.fillRect(cx + x, cy + y, step, step);
    }
  }
}

// Normal colors [body, light, dark, eye] for the ten World 3 enemy types.
const ENEMY_COLORS = {
  'trash-can-bot': ['#8a96a6', '#d6e0ea', '#3c4756', '#ffd45e'],
  'pipe-snake': ['#7a8f5a', '#c8e08a', '#3a4a2c', '#ffd45e'],
  'sewer-rat': ['#7c7486', '#c6bad4', '#3a3344', '#ff5b6b'],
  'roller-drum': ['#c9863a', '#ffc86a', '#6a3f1c', '#2a1c2e'],
  'traffic-light-turret': ['#3c4654', '#9fb0c4', '#1c2430', '#ffd45e'],
  'neon-sign': ['#3a2a5c', '#ff7ad9', '#1a1030', '#39e8ff'],
  'steam-valve': ['#b06a3a', '#ffc48a', '#5c321c', '#e8eef2'],
  'scrap-pigeon': ['#8f9bb0', '#dfe8f5', '#4a5568', '#ffd45e'],
  'patrol-drone': ['#5a6a86', '#a8c4e8', '#28344c', '#39e8ff'],
  'sludge-blob': ['#6fd83a', '#c8ff8a', '#2c6a24', '#ffe66b']
};
// Hard variants: darker coat with a toxic-green glow.
const HARD_BODY = '#3a2a55';
const HARD_LIGHT = '#b6ff5a';
const HARD_DARK = '#150f24';

export const URBAN_ENEMY_TYPE_SET = new Set(Object.keys(ENEMY_COLORS));
export const URBAN_SHOT_STYLES = new Set(['trash', 'steam', 'gas', 'light', 'neon', 'can', 'sludge', 'drone']);
export const URBAN_HAZARD_TYPES = new Set(['conveyor-belt', 'steam-burst', 'pipe-leak', 'sludge-pool']);

export function isUrbanEnemy(type) { return URBAN_ENEMY_TYPE_SET.has(type); }
export function isUrbanShotStyle(style) { return URBAN_SHOT_STYLES.has(style); }
export function isUrbanHazard(type) { return URBAN_HAZARD_TYPES.has(type); }

export function urbanEnemyColors(type, hard) {
  const c = ENEMY_COLORS[type] ?? ['#8a96a6', '#d6e0ea', '#3c4756', '#ffd45e'];
  return {
    body: hard ? HARD_BODY : c[0],
    light: hard ? HARD_LIGHT : c[1],
    dark: hard ? HARD_DARK : c[2],
    eye: c[3],
    hard: Boolean(hard),
    hardGlow: hard ? '#b6ff5a' : undefined,
    mark: '#b6ff5a'
  };
}

export function drawUrbanEnemy(ctx, e, colors, time, p) {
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

  if (e.type === 'trash-can-bot') {
    const hidden = e.mode === 'hidden';
    const canTop = y + h - 18;
    // Robot body and arms show while it is out of the can.
    if (!hidden) {
      ctx.fillStyle = body;
      ctx.fillRect(cx - 6, y + 1, 12, 10);
      ctx.fillStyle = light;
      ctx.fillRect(cx - 4, y + 2, 8, 3);
      ctx.fillStyle = dark;
      ctx.fillRect(cx - 9, y + 6, 4, 3);
      ctx.fillRect(cx + 5, y + 6, 4, 3);
      ctx.fillStyle = eye;
      ctx.fillRect(cx - 4 + (face > 0 ? 1 : -1), y + 5, 3, 3);
      ctx.fillRect(cx + 1 + (face > 0 ? 1 : -1), y + 5, 3, 3);
      // Lid tipped open beside the can.
      ctx.fillStyle = dark;
      ctx.fillRect(face > 0 ? x + w - 3 : x - 5, y + 12, 8, 3);
      ctx.fillStyle = light;
      ctx.fillRect(face > 0 ? x + w - 2 : x - 4, y + 12, 5, 1);
    }
    // Galvanized trash can with ribs and handles.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 1, canTop, w - 2, 18);
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, canTop + 1, w - 4, 16);
    ctx.fillStyle = light;
    ctx.fillRect(x + 3, canTop + 2, 2, 14);
    ctx.fillStyle = dark;
    for (const ry of [canTop + 5, canTop + 10, canTop + 15]) ctx.fillRect(x + 2, ry, w - 4, 1);
    ctx.fillStyle = light;
    ctx.fillRect(x, canTop + 3, 2, 4);
    ctx.fillRect(x + w - 2, canTop + 3, 2, 4);
    if (hidden) {
      // Closed lid sitting on the can; rattles just before it pops out.
      const jig = e.mode === 'hidden' && e.timer < 0.3 ? Math.round(Math.sin(time * 50) * 1) : 0;
      ctx.fillStyle = dark;
      ctx.fillRect(x, canTop - 3 + jig, w, 3);
      ctx.fillStyle = light;
      ctx.fillRect(x + 2, canTop - 3 + jig, w - 4, 1);
      ctx.fillStyle = body;
      ctx.fillRect(cx - 2, canTop - 5 + jig, 4, 2);
    } else if (telling) {
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(cx - 2, y - 4, 4, 3);
    }
  } else if (e.type === 'pipe-snake') {
    const pipeX = Math.round(e.spawnX);
    const pipeY = Math.round(e.spawnY);
    // Pipe segments and open mouth at the spawn spot.
    ctx.fillStyle = dark;
    ctx.fillRect(pipeX + 1, pipeY + 2, w - 2, h);
    ctx.fillStyle = body;
    ctx.fillRect(pipeX + 2, pipeY + 2, w - 4, h - 2);
    ctx.fillStyle = light;
    ctx.fillRect(pipeX + 2, pipeY + 3, w - 4, 2);
    ctx.fillStyle = '#101418';
    ctx.fillRect(pipeX + 3, pipeY + 4, w - 6, h - 5);
    ctx.fillStyle = light;
    ctx.fillRect(pipeX + 1, pipeY, w - 2, 3);
    if (e.inPipe) {
      if (e.mode === 'tell') {
        const blink = Math.floor(time * 16) % 2 === 0;
        ctx.fillStyle = blink ? '#ffd45e' : eye;
        ctx.fillRect(pipeX + w - 8, pipeY + 8, 2, 2);
        ctx.fillRect(pipeX + w - 12, pipeY + 9, 2, 2);
      }
      return;
    }
    // Slithering body rings from the pipe to the head.
    const dir = e.x >= pipeX ? 1 : -1;
    const startX = pipeX + (dir > 0 ? w : 0);
    const steps = Math.max(1, Math.round(Math.abs(e.x + (dir > 0 ? w : 0) - startX) / 6));
    for (let i = 0; i < steps; i++) {
      const seg = startX + dir * i * 6;
      const sy = y + 4 + Math.round(Math.sin(time * 18 + i) * 1.5);
      ctx.fillStyle = i % 2 ? body : light;
      ctx.fillRect(Math.min(seg, seg + dir * 6), sy, 6, h - 6);
      if (e.hard && i % 3 === 0) {
        ctx.fillStyle = colors.hardGlow ?? '#b6ff5a';
        ctx.fillRect(Math.min(seg, seg + dir * 6) + 1, sy + 2, 2, 2);
      }
    }
    // Head with hood, eyes, and forked tongue.
    ctx.fillStyle = dark;
    ctx.fillRect(x - 1, y + 2, w + 2, h - 4);
    ctx.fillStyle = body;
    ctx.fillRect(x, y + 3, w, h - 6);
    ctx.fillStyle = light;
    ctx.fillRect(x + 2, y + 4, w - 6, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(face > 0 ? x + w - 7 : x + 3, y + 6, 3, 2);
    ctx.fillStyle = '#ff5b6b';
    ctx.fillRect(face > 0 ? x + w : x - 4, y + h - 6 + Math.round(Math.sin(time * 20) * 1), 4, 2);
    if (telling) {
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(cx - 2, y - 4, 4, 3);
    }
  } else if (e.type === 'sewer-rat') {
    const leg = Math.floor(time * 18) % 2;
    // Tail.
    ctx.fillStyle = '#d68a9a';
    ctx.fillRect(face > 0 ? x - 6 : x + w, y + 6, 6, 2);
    ctx.fillRect(face > 0 ? x - 8 : x + w + 2, y + 4, 2, 2);
    // Legs.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 3, y + h - 2, 3, 2 + (leg ? 1 : 0));
    ctx.fillRect(x + w - 6, y + h - 2, 3, 2 + (leg ? 0 : 1));
    // Body and head.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 1, y + 2, w - 2, h - 4);
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, y + 3, w - 4, h - 6);
    ctx.fillStyle = light;
    ctx.fillRect(x + 4, y + 3, w - 8, 2);
    ctx.fillStyle = body;
    ctx.fillRect(face > 0 ? x + w - 6 : x, y + 1, 6, 5);
    // Ear, eye, nose.
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 3, y, 4, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(face > 0 ? x + w - 5 : x + 3, y + 4, 2, 2);
    ctx.fillRect(face > 0 ? x + w - 1 : x, y + 6, 2, 2);
    if (e.hard) {
      // Toxic drips.
      ctx.fillStyle = colors.hardGlow ?? '#b6ff5a';
      const drip = Math.floor(time * 6) % 2;
      ctx.fillRect(x + 5, y + h - 2 + drip, 2, 2);
      ctx.fillRect(x + w - 8, y + h - 1, 2, 2);
    }
  } else if (e.type === 'roller-drum') {
    const roll = Math.round(e.x * 0.25);
    // Drum body with rolling hazard stripes.
    pxCircle(ctx, cx, cy, Math.round(w / 2), dark, 2);
    pxCircle(ctx, cx, cy, Math.round(w / 2) - 2, body, 2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.round(w / 2) - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#ffd45e';
    for (let i = -3; i <= 3; i++) {
      const sx = cx + ((i * 8 - roll) % 24 + 24) % 24 - 12;
      ctx.fillRect(sx, cy - 10, 4, 20);
    }
    ctx.fillStyle = dark;
    for (let i = -3; i <= 3; i++) {
      const sx = cx + ((i * 8 - roll + 4) % 24 + 24) % 24 - 12;
      ctx.fillRect(sx, cy - 10, 4, 20);
    }
    ctx.restore();
    // Steel end caps and hub.
    ctx.fillStyle = light;
    ctx.fillRect(cx - 3, y + 1, 6, 3);
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 1 + face * 2, cy - 1, 3, 3);
    if (e.hard) {
      const drip = Math.floor(time * 7) % 2;
      ctx.fillStyle = colors.hardGlow ?? '#b6ff5a';
      ctx.fillRect(cx - 6, y + h - 1 + drip, 2, 2);
      ctx.fillRect(cx + 4, y + h - 2, 2, 2);
    }
  } else if (e.type === 'traffic-light-turret') {
    // Pole and base.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 2, y + h - 4, w - 4, 4);
    ctx.fillRect(cx - 2, y + 14, 4, h - 16);
    ctx.fillStyle = body;
    ctx.fillRect(cx - 1, y + 14, 2, h - 17);
    // Signal box with yellow-black hazard rim.
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(x, y - 1, w, h - 19);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 23);
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 25);
    const lampX = x + Math.floor(w / 2) - 3;
    const greenOn = e.mode === 'idle';
    const yellowOn = e.mode === 'yellow' && (Math.floor(time * 16) % 2 === 0);
    const redOn = e.mode === 'burst';
    // Red, yellow, green lamps top to bottom.
    pxCircle(ctx, lampX + 3, y + 5, 4, redOn ? '#ff5b4a' : '#4a2028', 1);
    if (redOn) pxCircle(ctx, lampX + 3, y + 5, 2, '#ffd0b0', 1);
    pxCircle(ctx, lampX + 3, y + 11, 4, yellowOn ? '#ffe14a' : '#4a4020', 1);
    if (yellowOn) { ctx.fillStyle = '#fff6cf'; ctx.fillRect(lampX + 2, y + 10, 2, 2); }
    pxCircle(ctx, lampX + 3, y + 17, 4, greenOn ? '#6ff06a' : '#1c3a28', 1);
    if (greenOn) { ctx.fillStyle = '#d8ffd0'; ctx.fillRect(lampX + 2, y + 16, 2, 2); }
    // Little visor hoods over each lamp.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 2, y + 2, w - 4, 2);
    ctx.fillRect(x + 2, y + 8, w - 4, 1);
    ctx.fillRect(x + 2, y + 14, w - 4, 1);
  } else if (e.type === 'neon-sign') {
    const flick = e.mode === 'tell' ? (Math.floor(time * 22) % 2 === 0) : (Math.floor(time * 7) % 5 !== 0);
    const hot = e.mode === 'fire';
    const on = e.mode === 'idle' ? flick : true;
    // Hanging chains.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 4, y - 6, 2, 6);
    ctx.fillRect(x + w - 6, y - 6, 2, 6);
    // Board.
    ctx.fillStyle = dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    // Glowing neon border and arrow / star glyph.
    ctx.save();
    if (on || hot) {
      const glow = hot ? 0.4 : 0.25;
      ctx.fillStyle = `rgba(255, 122, 217, ${glow})`;
      ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    }
    ctx.fillStyle = telling ? '#fff6cf' : (hot ? '#ffe66b' : light);
    ctx.fillRect(x + 3, y + 3, w - 6, 2);
    ctx.fillRect(x + 3, y + h - 5, w - 6, 2);
    ctx.fillRect(x + 3, y + 3, 2, h - 6);
    ctx.fillRect(x + w - 5, y + 3, 2, h - 6);
    // Arrow glyph pointing at the player side; flashes bright while firing.
    ctx.fillStyle = hot ? '#ffe66b' : eye;
    const ax = cx + (on ? 0 : 1);
    ctx.fillRect(ax - 5, y + 12, 8, 3);
    ctx.fillRect(ax - 2, y + 8, 3, 3);
    ctx.fillRect(ax + 1, y + 15, 3, 3);
    ctx.fillRect(ax - 2, y + 18, 3, 3);
    ctx.fillRect(ax + 1, y + 8 + 2, 2, 2);
    if (e.hard) {
      ctx.fillStyle = colors.hardGlow ?? '#b6ff5a';
      ctx.fillRect(x + 5, y + 6, 3, 3);
      ctx.fillRect(x + w - 9, y + 21, 3, 3);
    }
    ctx.restore();
  } else if (e.type === 'steam-valve') {
    // Pipe flange base with bolts.
    ctx.fillStyle = dark;
    ctx.fillRect(x - 2, y + h - 5, w + 4, 5);
    ctx.fillStyle = body;
    ctx.fillRect(x - 1, y + h - 5, w + 2, 2);
    ctx.fillStyle = light;
    ctx.fillRect(x + 2, y + h - 5, 2, 1);
    ctx.fillRect(x + w - 4, y + h - 5, 2, 1);
    // Valve neck and wheel.
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 3, y + 6, 6, h - 10);
    ctx.fillStyle = body;
    ctx.fillRect(cx - 2, y + 6, 4, h - 10);
    const wob = e.mode === 'tell' ? Math.round(Math.sin(time * 40) * 1) : 0;
    ctx.fillStyle = '#d64a3a';
    ctx.fillRect(cx - 7 + wob, y + 2, 14, 5);
    ctx.fillStyle = '#ffb08a';
    ctx.fillRect(cx - 7 + wob, y + 2, 14, 2);
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(cx - 2 + wob, y + 1, 4, 7);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, y + 3, 2, 2);
    if (e.mode === 'burst') {
      ctx.fillStyle = e.hard ? '#b6ff5a' : '#e8f4f8';
      const p = Math.floor(time * 20) % 2;
      ctx.fillRect(cx - 4, y - 2 - p, 3, 3);
      ctx.fillRect(cx + 1, y - 3 + p, 3, 3);
    }
  } else if (e.type === 'scrap-pigeon') {
    const dive = e.mode === 'dive';
    const flap = Math.floor(time * 12) % 2 === 0;
    // Metal wing.
    ctx.fillStyle = dark;
    ctx.fillRect(x - 2, y + (dive ? 0 : (flap ? 1 : 6)), 8, 4);
    ctx.fillRect(x + w - 6, y + (dive ? 0 : (flap ? 1 : 6)), 8, 4);
    ctx.fillStyle = light;
    ctx.fillRect(x - 1, y + (dive ? 0 : (flap ? 1 : 6)), 5, 1);
    ctx.fillRect(x + w - 4, y + (dive ? 0 : (flap ? 1 : 6)), 5, 1);
    // Body and head.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    ctx.fillStyle = body;
    ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillStyle = light;
    ctx.fillRect(x + 6, y + 4, w - 14, 2);
    ctx.fillStyle = body;
    ctx.fillRect(face > 0 ? x + w - 4 : x, y + 1, 4, 5);
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(face > 0 ? x + w : x - 2, y + 4, 2, 2);
    // Bolt eye and rivet.
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 2, y + 5, 3, 3);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, y + 6, 1, 1);
    ctx.fillRect(cx + 4, y + 9, 2, 2);
    if (telling) {
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(cx - 2, y + h + 1, 4, 3);
    }
  } else if (e.type === 'patrol-drone') {
    const bob = Math.round(Math.sin(time * 6 + x * 0.1) * 1);
    const rotor = Math.floor(time * 24) % 2;
    // Rotor blades and mast.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 1, y - 3 + bob, w - 2 - rotor * 4, 2);
    ctx.fillRect(cx - 1, y - 1 + bob, 2, 3);
    // Hull with side thrusters.
    ctx.fillStyle = dark;
    ctx.fillRect(x, y + 2 + bob, w, h - 5);
    ctx.fillRect(x - 2, y + 6 + bob, 3, 4);
    ctx.fillRect(x + w - 1, y + 6 + bob, 3, 4);
    ctx.fillStyle = body;
    ctx.fillRect(x + 1, y + 3 + bob, w - 2, h - 7);
    ctx.fillStyle = light;
    ctx.fillRect(x + 3, y + 4 + bob, w - 8, 2);
    // Eye lens and warning stripe.
    ctx.fillStyle = eye;
    ctx.fillRect(face > 0 ? x + w - 7 : x + 3, y + 6 + bob, 4, 3);
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(x + 4, y + h - 5 + bob, w - 8, 2);
    if (e.hard) {
      ctx.fillStyle = colors.hardGlow ?? '#b6ff5a';
      ctx.fillRect(cx - 2, y + 9 + bob, 4, 2);
    }
    if (telling) {
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(cx - 2, y - 7 + bob, 4, 3);
    }
  } else if (e.type === 'sludge-blob') {
    const bob = Math.round(Math.sin(time * 5 + x * 0.08) * 1.5);
    const wob = e.child ? 0 : Math.round(Math.sin(time * 9 + x) * 1);
    const rx = Math.round(w / 2) - 1;
    const ry = Math.round(h / 2) - 1;
    // Droopy blob body.
    pxCircle(ctx, cx, cy + bob, ry, dark, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(x + wob, cy + bob, w, ry);
    pxCircle(ctx, cx, cy - 1 + bob, ry - 1, body, 2);
    ctx.fillStyle = body;
    ctx.fillRect(x + 2 + wob, cy - 1 + bob, w - 4, ry);
    // Shiny highlight.
    ctx.fillStyle = light;
    ctx.fillRect(cx - rx + 3, cy - ry + 1 + bob, Math.max(3, rx - 3), 3);
    ctx.fillRect(cx - rx + 2, cy - ry + 4 + bob, 2, 2);
    // Drip at the base.
    const drip = Math.floor(time * 5 + x) % 3;
    ctx.fillStyle = body;
    ctx.fillRect(cx - rx + 2, cy + bob + ry - 1 + drip, 3, 2);
    ctx.fillRect(cx + rx - 5, cy + bob + ry - 1 + (drip === 0 ? 1 : 0), 2, 2);
    // Eyes.
    ctx.fillStyle = eye;
    ctx.fillRect(cx - 4 + (face > 0 ? 1 : 0), cy - 2 + bob, 3, 3);
    ctx.fillRect(cx + 1 + (face > 0 ? 1 : 0), cy - 2 + bob, 3, 3);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 3 + (face > 0 ? 1 : 0), cy - 1 + bob, 1, 2);
    ctx.fillRect(cx + 2 + (face > 0 ? 1 : 0), cy - 1 + bob, 1, 2);
    if (e.hard) {
      // Bubbles inside the sludge.
      const bub = Math.floor(time * 6 + x * 0.2) % 3;
      ctx.fillStyle = colors.hardGlow ?? '#b6ff5a';
      ctx.fillRect(cx - rx + 3, cy - 1 + bob + bub * 2, 2, 2);
      ctx.fillRect(cx + rx - 4, cy + 1 + bob - bub, 2, 2);
    }
    if (telling || e.mode === 'spit') {
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(cx - 2, y - 5 + bob, 4, 3);
    }
  }

  // Harder variants: a small toxic hazard diamond above the enemy.
  if (colors.hard) {
    const pulse = Math.floor(time * 8) % 2 === 0;
    ctx.fillStyle = colors.mark ?? '#b6ff5a';
    ctx.fillRect(cx - 1, y - 17, 2, 8);
    ctx.fillRect(cx - 3, y - 15, 6, 4);
    ctx.fillStyle = pulse ? '#ffffff' : '#ffd45e';
    ctx.fillRect(cx - 1, y - 15, 2, 2);
  }
}

// ---------- World 3 shots ----------
export function drawUrbanShot(ctx, shot, p, time) {
  const x = Math.round(shot.x);
  const y = Math.round(shot.y);
  const w = shot.w;
  const h = shot.h;
  const cx = Math.round(x + w / 2);
  const cy = Math.round(y + h / 2);
  const style = shot.style;

  if (style === 'trash') {
    // Tumbling scrap chunk (bent can / bolt).
    const ang = time * 9 + shot.id;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = '#3c4756';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.fillStyle = '#9fb0c4';
    ctx.fillRect(-3, -3, 6, 5);
    ctx.fillStyle = '#d6e0ea';
    ctx.fillRect(-2, -3, 3, 2);
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(1, 1, 2, 2);
    ctx.restore();
    return;
  }
  if (style === 'can') {
    // Dropping tin can.
    ctx.fillStyle = '#3c4756';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#a8b6c8';
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = '#e0e8f2';
    ctx.fillRect(x + 2, y + 1, 2, h - 3);
    ctx.fillStyle = '#8a96a6';
    ctx.fillRect(x + 1, y + 3, w - 2, 1);
    ctx.fillRect(x + 1, y + h - 4, w - 2, 1);
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(x + w - 3, y + 5, 2, 2);
    ctx.fillStyle = 'rgba(230, 240, 250, 0.4)';
    ctx.fillRect(cx - 1, y - 6, 2, 5);
    return;
  }
  if (style === 'steam') {
    // White-grey rising steam puff.
    const r = Math.max(4, Math.round(w / 2));
    ctx.save();
    ctx.globalAlpha = 0.85;
    pxCircle(ctx, cx, cy, r, '#c8d4dc', 2);
    pxCircle(ctx, cx - 1, cy - 1, r - 2, '#eef4f8', 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 2, cy - 3, 3, 2);
    ctx.restore();
    return;
  }
  if (style === 'gas') {
    // Toxic yellow-green gas puff.
    const r = Math.max(4, Math.round(w / 2));
    ctx.save();
    ctx.globalAlpha = 0.86;
    pxCircle(ctx, cx, cy, r, '#6fae2e', 2);
    pxCircle(ctx, cx - 1, cy - 1, r - 2, '#b6f05a', 2);
    ctx.fillStyle = '#e8ffb0';
    ctx.fillRect(cx - 3, cy - 3, 3, 2);
    ctx.fillStyle = '#3a6a1c';
    ctx.fillRect(cx, cy + 1, 2, 2);
    ctx.restore();
    return;
  }
  if (style === 'light') {
    // Traffic light bolt: glowing signal lamp with a hot core.
    ctx.save();
    pxCircle(ctx, cx, cy, 6, 'rgba(255, 90, 70, 0.25)', 2);
    pxCircle(ctx, cx, cy, 4, '#ff8a3d', 1);
    pxCircle(ctx, cx, cy, 3, '#ffd45e', 1);
    ctx.fillStyle = '#fff6cf';
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    const vx = Math.sign(shot.vx);
    const vy = Math.sign(shot.vy);
    ctx.fillStyle = '#ff5b4a';
    ctx.fillRect(Math.round(cx - vx * 6) - 1, Math.round(cy - vy * 6) - 1, 3, 3);
    ctx.restore();
    return;
  }
  if (style === 'neon') {
    // Neon bolt: pink diamond with a cyan core and a short glow tail.
    ctx.save();
    pxCircle(ctx, cx, cy, 6, 'rgba(255, 122, 217, 0.24)', 2);
    ctx.fillStyle = '#ff5bd1';
    ctx.fillRect(cx - 4, cy - 2, 8, 4);
    ctx.fillRect(cx - 2, cy - 4, 4, 8);
    ctx.fillStyle = '#ffd0f4';
    ctx.fillRect(cx - 2, cy - 1, 4, 2);
    ctx.fillStyle = '#39e8ff';
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    const vx = Math.sign(shot.vx);
    const vy = Math.sign(shot.vy);
    ctx.fillStyle = '#39e8ff';
    ctx.fillRect(Math.round(cx - vx * 8) - 1, Math.round(cy - vy * 8) - 1, 2, 2);
    ctx.restore();
    return;
  }
  if (style === 'drone') {
    // Blue-white drone bolt with a yellow ring.
    pxCircle(ctx, cx, cy, 5, 'rgba(57, 232, 255, 0.22)', 2);
    pxCircle(ctx, cx, cy, 3, '#39b6ff', 2);
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(cx - 1, cy - 1, 3, 3);
    ctx.fillStyle = '#eaf6ff';
    ctx.fillRect(cx - 1, cy - 2, 2, 2);
    return;
  }
  if (style === 'sludge') {
    // Green sludge glob with a wet highlight and falling droplets.
    pxCircle(ctx, cx, cy, Math.max(4, Math.round(w / 2)), '#2c6a24', 2);
    pxCircle(ctx, cx, cy - 1, Math.max(3, Math.round(w / 2) - 1), '#6fd83a', 2);
    ctx.fillStyle = '#c8ff8a';
    ctx.fillRect(cx - 3, cy - 3, 3, 2);
    ctx.fillStyle = '#3a7a28';
    ctx.fillRect(cx + 1, cy + 2, 2, 2);
    ctx.fillStyle = 'rgba(111, 216, 58, 0.6)';
    ctx.fillRect(cx - 4, cy - Math.round(h / 2) - 3, 2, 3);
    return;
  }
  pxCircle(ctx, cx, cy, Math.max(3, Math.round(w / 2)), '#a8b6c8', 2);
}

// ---------- World 3 hazards ----------
export function drawUrbanHazard(ctx, h, time, p) {
  if (h.type === 'conveyor-belt') {
    // Dark belt with moving hazard chevrons that show the push direction.
    const x = Math.round(h.box.x);
    const y = Math.round(h.box.y);
    const w = Math.round(h.box.w);
    const dir = h.dir ?? 1;
    ctx.fillStyle = '#1c2430';
    ctx.fillRect(x, y - 2, w, 8);
    ctx.fillStyle = '#3c4a5e';
    ctx.fillRect(x, y - 2, w, 2);
    ctx.fillStyle = '#ffd45e';
    for (const ey of [y - 2, y + 4]) {
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(x, ey, w, 1);
    }
    ctx.fillStyle = '#ffd45e';
    const speed = h.speed ?? 44;
    const off = ((time * speed * dir) % 14 + 14) % 14;
    for (let sx = x - 14 + (dir > 0 ? off : -off); sx < x + w + 2; sx += 14) {
      if (sx < x - 4 || sx > x + w) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 1, y - 1, w - 2, 6);
      ctx.clip();
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(Math.round(sx), y, 3, 2);
      ctx.fillRect(Math.round(sx) + 3 * dir, y + 2, 3, 2);
      ctx.fillRect(Math.round(sx), y + 4, 3, 2);
      ctx.restore();
    }
    // Rollers at the ends.
    ctx.fillStyle = '#8a96a6';
    ctx.fillRect(x - 1, y - 3, 4, 10);
    ctx.fillRect(x + w - 3, y - 3, 4, 10);
    return;
  }
  if (h.type === 'steam-burst') {
    const cx = Math.round(h.cx);
    const fy = Math.round(h.feetY);
    // Floor grate.
    ctx.fillStyle = '#1c2430';
    ctx.fillRect(cx - 10, fy - 4, 20, 4);
    ctx.fillStyle = '#8a96a6';
    ctx.fillRect(cx - 8, fy - 4, 4, 2);
    ctx.fillRect(cx - 2, fy - 4, 4, 2);
    ctx.fillRect(cx + 4, fy - 4, 4, 2);
    if (h.warn) {
      const k = 0.5 + 0.5 * Math.sin(time * 22);
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(cx - 5, fy - 8, 10, 3);
      ctx.globalAlpha = 0.35 + k * 0.3;
      ctx.fillStyle = '#eef4f8';
      ctx.fillRect(cx - 3, fy - 14 - Math.round(k * 6), 6, 6);
      ctx.fillRect(cx - 1, fy - 22 - Math.round(k * 8), 4, 5);
      ctx.globalAlpha = 1;
    }
    if (h.active) {
      const t = Math.round(h.box.y);
      const x = Math.round(h.box.x);
      const w = Math.round(h.box.w);
      ctx.fillStyle = 'rgba(226, 238, 244, 0.55)';
      ctx.fillRect(x - 2, t, w + 4, h.height);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let yy = t + 4; yy < fy - 4; yy += 11) {
        const off = Math.round(Math.sin(time * 14 + yy * 0.3) * 2);
        ctx.fillRect(x + 2 + off, yy, w - 4, 6);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      }
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(cx - 2, fy - 5, 4, 3);
    }
    return;
  }
  if (h.type === 'pipe-leak') {
    const x = Math.round(h.box.x);
    const y = Math.round(h.box.y);
    const w = Math.round(h.box.w);
    const hh = Math.round(h.box.h);
    const dir = h.dir ?? 1;
    const mouthX = Math.round(h.mouthX ?? h.x);
    // Wall pipe mouth with a bolted flange.
    ctx.fillStyle = '#1c2430';
    ctx.fillRect(mouthX - (dir > 0 ? 8 : -2), y - 5, 10, hh + 10);
    ctx.fillStyle = '#8a96a6';
    ctx.fillRect(mouthX - (dir > 0 ? 7 : -1), y - 4, 8, hh + 8);
    ctx.fillStyle = '#d6e0ea';
    ctx.fillRect(mouthX - (dir > 0 ? 6 : 0), y - 3, 3, hh + 6);
    ctx.fillStyle = '#101418';
    ctx.fillRect(mouthX - (dir > 0 ? 3 : 1), y - 1, 2, hh + 2);
    if (h.warn) {
      const blink = Math.floor(time * 16) % 2 === 0;
      ctx.fillStyle = blink ? '#ffd45e' : '#ff7a3d';
      ctx.fillRect(mouthX + dir * 3, y + Math.floor(hh / 2) - 2, 4, 4);
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#eef4f8';
      ctx.fillRect(dir > 0 ? x : x + w - 8, y + 2, 8, hh - 4);
      ctx.globalAlpha = 1;
    }
    if (h.active) {
      ctx.fillStyle = 'rgba(226, 238, 244, 0.5)';
      ctx.fillRect(x, y - 1, w, hh + 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      for (let i = 0; i < Math.max(2, Math.floor(w / 9)); i++) {
        const t = ((time * 90 + i * 13) % w);
        const sx = dir > 0 ? x + t : x + w - t;
        const wob = Math.round(Math.sin(time * 18 + i * 2) * 2);
        ctx.fillRect(Math.round(sx), y + Math.floor(hh / 2) - 2 + wob, 7, 4);
      }
      ctx.fillStyle = '#ffd45e';
      ctx.fillRect(mouthX - 2, y + Math.floor(hh / 2) - 2, 4, 4);
    }
    return;
  }
  if (h.type === 'sludge-pool') {
    // Glowing green toxic pool.
    const x = Math.round(h.box.x);
    const y = Math.round(h.box.y);
    const w = Math.round(h.box.w);
    const hh = Math.round(h.box.h);
    const wave = Math.round(Math.sin(time * 4 + x * 0.09) * 1.2);
    // Bright glow above the pool.
    ctx.fillStyle = 'rgba(155, 224, 90, 0.22)';
    ctx.fillRect(x - 2, y - 5, w + 4, hh + 5);
    ctx.fillStyle = '#2c6a24';
    ctx.fillRect(x, y + wave, w, hh - wave);
    ctx.fillStyle = '#6fd83a';
    ctx.fillRect(x, y + wave + 1, w, 4);
    ctx.fillStyle = '#c8ff8a';
    for (let sx = 2; sx < w - 3; sx += 9) {
      const off = Math.round(Math.sin(time * 5 + sx) * 1.5);
      ctx.fillRect(x + sx, y + 1 + off, 4, 1);
    }
    // Rising toxic bubbles.
    for (let i = 0; i < Math.max(1, Math.floor(w / 16)); i++) {
      const ph = (time * 0.9 + i * 0.37) % 1;
      ctx.fillStyle = '#c8ff8a';
      const r = ph < 0.5 ? 3 : 2;
      ctx.fillRect(x + 4 + i * 15, y - 1 - Math.round(ph * 6), r, r);
    }
  }
}
