// New pixel art for the Step 5 test boss and its room. Boss sprites come from
// data/bosses.json pixel maps; room, door, shots, and hazards are drawn from
// the level palette so they stay in the same 16-bit style as the copied sheets.
function pxCircle(ctx, cx, cy, r, color, step = 2) {
  ctx.fillStyle = color;
  const rr = r * r;
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      if (x * x + y * y <= rr) ctx.fillRect(cx + x, cy + y, step, step);
    }
  }
}

function drawPixelArt(ctx, artDef, palette, x, y, frameName, { flipX = false, flashColor = null } = {}) {
  const frames = artDef.frames ?? {};
  const frame = frames[frameName] ?? frames.idle;
  if (!frame) return;
  const scale = artDef.scale ?? 2;
  const map = artDef.palette ?? {};
  const rows = frame.length;
  ctx.save();
  for (let r = 0; r < rows; r++) {
    const row = frame[r];
    const cols = row.length;
    for (let c = 0; c < cols; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      const color = flashColor ?? palette[map[ch] ?? ch];
      if (!color) continue;
      const dx = flipX ? x + (cols - 1 - c) * scale : x + c * scale;
      ctx.fillStyle = color;
      ctx.fillRect(dx, y + r * scale, scale, scale);
    }
  }
  ctx.restore();
}

function drawFlame(ctx, palette, cx, baseY, w, h, time, seed = 0) {
  const p = palette;
  const layers = [
    [p.bossHazard, 1.0, 4],
    [p.bossHazardCore, 0.62, 6],
    [p.bossHazardWarn, 0.28, 8]
  ];
  for (let li = 0; li < layers.length; li++) {
    const [color, widthK, step] = layers[li];
    ctx.fillStyle = color;
    const startY = baseY - Math.round(h * (li === 0 ? 1 : 0.82));
    for (let y = startY; y < baseY; y += step) {
      const fromTop = y - startY;
      const wobble = Math.round(Math.sin((y + time * 170 + seed * 37) * 0.17) * (1 + li));
      const taper = Math.max(0.25, 1 - fromTop / Math.max(1, baseY - startY) * (li === 0 ? 0.4 : 0.6));
      const ww = Math.max(3, Math.round(w * widthK * taper) + wobble);
      ctx.fillRect(Math.round(cx - ww / 2), y, ww, step);
    }
  }
  // A few bright sparks above the flame tip.
  ctx.fillStyle = p.bossHazardCore;
  for (let i = 0; i < 3; i++) {
    const sx = cx + Math.round(Math.sin(time * 9 + i * 2.1 + seed) * (w * 0.45));
    const sy = baseY - h - 2 - ((Math.floor(time * 30) + i * 7 + seed * 5) % 10);
    ctx.fillRect(sx, sy, 2, 2);
  }
}

// Step 8B: the Glacier Heart boss room: an ice palace hall behind the arena.
function drawGlacierChamber(ctx, p, W, H, time) {
  // Deep blue frost wall with block seams.
  ctx.fillStyle = p.bossWallDark;
  ctx.fillRect(0, 0, W, H);
  const brickH = 22;
  const brickW = 40;
  for (let row = 0; row < 10; row++) {
    const y = 14 + row * brickH;
    const off = row % 2 ? Math.floor(brickW / 2) : 0;
    for (let x = -brickW + off; x < W + brickW; x += brickW) {
      const k = row * 5 + Math.round((x - off) / brickW);
      ctx.fillStyle = k % 3 === 0 ? p.bossWall : p.bossWallDark;
      ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
      ctx.fillStyle = p.bossWallLight;
      ctx.fillRect(x + 2, y + 2, brickW - 4, 2);
      ctx.fillStyle = p.bossWallDark;
      ctx.fillRect(x + 2, y + brickH - 4, brickW - 4, 2);
      if (k % 4 === 0) {
        ctx.fillStyle = p.bossWallLight;
        ctx.fillRect(x + 9, y + 8, 2, 2);
        ctx.fillRect(x + brickW - 13, y + 12, 3, 2);
      }
    }
  }

  // Tall frozen pillars with glowing ice lanterns.
  for (const [i, px] of [[0, 46], [1, 408]]) {
    ctx.fillStyle = p.bossStoneDark;
    ctx.fillRect(px, 10, 26, 214);
    ctx.fillStyle = p.bossStone;
    ctx.fillRect(px, 10, 5, 214);
    ctx.fillStyle = p.bossStoneLight;
    ctx.fillRect(px + 5, 10, 2, 214);
    ctx.fillStyle = p.bossStoneDark;
    for (let fy = 40; fy < 210; fy += 24) ctx.fillRect(px + 11, fy, 2, 15);
    ctx.fillStyle = p.bossStoneLight;
    ctx.fillRect(px - 5, 8, 36, 6);
    ctx.fillRect(px - 5, 216, 36, 6);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(px - 5, 8, 36, 2);
    ctx.fillRect(px - 5, 216, 36, 2);
    // Hanging crystal lantern.
    const tx = px + 13;
    const ty = 76;
    const pulse = Math.round(Math.sin(time * 3 + i * 2) * 2);
    pxCircle(ctx, tx, ty, 22 + pulse, 'rgba(127, 216, 255, 0.12)', 4);
    pxCircle(ctx, tx, ty, 11 + Math.round(pulse / 2), 'rgba(127, 216, 255, 0.24)', 3);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(tx - 1, 30, 2, 34);
    ctx.fillStyle = p.bossGoldLight;
    ctx.fillRect(tx - 4, ty - 3, 8, 10);
    ctx.fillRect(tx - 2, ty - 8, 4, 5);
    ctx.fillStyle = p.bossCoreLight;
    ctx.fillRect(tx - 2, ty, 4, 5);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(tx - 2, ty + 7, 4, 3);
  }

  // Central giant snowflake / frozen heart relief.
  ctx.save();
  ctx.globalAlpha = 0.94;
  pxCircle(ctx, 240, 104, 62, p.bossWallLight, 5);
  pxCircle(ctx, 240, 104, 53, p.bossWallDark, 5);
  pxCircle(ctx, 240, 104, 42, p.bossCoreDark, 4);
  pxCircle(ctx, 240, 104, 34, p.bossCore, 4);
  pxCircle(ctx, 240, 104, 22, p.bossCoreLight, 3);
  pxCircle(ctx, 240, 104, 10, p.bossGoldLight, 2);
  // Six snowflake arms.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    for (let r = 30; r <= 72; r += 6) {
      const ax = Math.round(240 + Math.cos(a) * r) - 2;
      const ay = Math.round(104 + Math.sin(a) * r) - 2;
      ctx.fillStyle = i % 2 ? p.bossGold : p.bossGoldLight;
      ctx.fillRect(ax, ay, r > 62 ? 6 : 4, r > 62 ? 6 : 4);
      if (r === 48) {
        ctx.fillRect(Math.round(ax + Math.cos(a + 1.1) * 8), Math.round(ay + Math.sin(a + 1.1) * 8), 4, 4);
        ctx.fillRect(Math.round(ax + Math.cos(a - 1.1) * 8), Math.round(ay + Math.sin(a - 1.1) * 8), 4, 4);
      }
    }
  }
  ctx.restore();

  // Hanging aurora ribbons across the top of the hall.
  ctx.save();
  for (let band = 0; band < 3; band++) {
    ctx.globalAlpha = 0.28 - band * 0.06;
    ctx.fillStyle = [p.auroraA ?? '#5cf0c0', p.auroraB ?? '#7fb6ff', p.auroraC ?? '#c39bff'][band];
    for (let x = 0; x < W; x += 6) {
      const y = 8 + band * 7 + Math.round(Math.sin(x * 0.028 + time * 1.6 + band * 1.3) * 5);
      ctx.fillRect(x, y, 6, 5);
    }
  }
  ctx.restore();

  // Ice-blue banners either side of the relief with a snowflake crest.
  for (const [bx, fold] of [[116, 1], [338, -1]]) {
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(bx - 3, 30, 28, 3);
    ctx.fillStyle = p.bossBanner;
    ctx.fillRect(bx, 33, 22, 56);
    ctx.fillStyle = p.bossBannerDark;
    ctx.fillRect(bx + (fold > 0 ? 15 : 3), 33, 4, 56);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(bx, 81, 22, 3);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(bx + i * 4, 84, 3, 4);
      ctx.fillRect(bx + 2 + i * 4, 88, 3, 4);
    }
    ctx.fillStyle = p.bossGoldLight;
    ctx.fillRect(bx + 9, 42, 4, 4);
    ctx.fillRect(bx + 9, 54, 4, 10);
    ctx.fillRect(bx + 5, 47, 12, 3);
    ctx.fillRect(bx + 6, 52, 10, 2);
    ctx.fillStyle = p.bossCoreLight;
    ctx.fillRect(bx + 10, 48, 2, 5);
    ctx.fillRect(bx + 10, 57, 2, 5);
  }

  // Cold blue glow above the floor, and a soft band of mist.
  ctx.fillStyle = 'rgba(127, 216, 255, 0.10)';
  ctx.fillRect(0, 190, W, H - 190);
}

// Step 8C: Miasma Mecha's reactor room. Riveted dark green steel walls, a
// central reactor tank with glowing green sight glasses, pipes, hazard
// stripes, and warning lamps, so the chamber matches the Toxic Waste Dump.
function drawReactorChamber(ctx, p, W, H, time) {
  ctx.fillStyle = p.bossWallDark;
  ctx.fillRect(0, 0, W, H);
  // Riveted steel panels across the back wall.
  const pw = 40;
  const ph = 34;
  for (let row = 0; row < 6; row++) {
    const y = 8 + row * ph;
    const off = row % 2 ? pw / 2 : 0;
    for (let x = -pw + off; x < W + pw; x += pw) {
      const k = row * 5 + Math.round((x - off) / pw);
      ctx.fillStyle = k % 3 === 0 ? p.bossWall : p.bossWallDark;
      ctx.fillRect(x + 1, y + 1, pw - 2, ph - 2);
      ctx.fillStyle = p.bossWallLight;
      ctx.fillRect(x + 1, y + 1, pw - 2, 2);
      ctx.fillStyle = p.bossDoorDark;
      ctx.fillRect(x + 1, y + ph - 3, pw - 2, 2);
      ctx.fillStyle = p.bossDoorLight;
      ctx.fillRect(x + 4, y + 4, 2, 2);
      ctx.fillRect(x + pw - 6, y + 4, 2, 2);
      ctx.fillRect(x + 4, y + ph - 6, 2, 2);
      ctx.fillRect(x + pw - 6, y + ph - 6, 2, 2);
    }
  }
  // Hazard stripe band above the floor.
  for (let x = 0; x < W; x += 16) {
    ctx.fillStyle = (Math.floor(x / 16) % 2 === 0) ? p.bossGold : p.bossOutline;
    ctx.fillRect(x, 190, 16, 6);
  }
  // Central reactor tank with glowing green sight glass.
  const cx = 240;
  ctx.fillStyle = p.bossDoorDark;
  ctx.fillRect(cx - 66, 20, 132, 164);
  ctx.fillStyle = p.bossStoneDark;
  ctx.fillRect(cx - 60, 26, 120, 152);
  ctx.fillStyle = p.bossStone;
  ctx.fillRect(cx - 56, 30, 112, 8);
  ctx.fillStyle = p.bossDoorLight;
  ctx.fillRect(cx - 56, 30, 112, 2);
  for (let i = 0; i < 3; i++) {
    const gx = cx - 50 + i * 34;
    const gy = 46;
    const gw = 30;
    const gh = 82;
    ctx.fillStyle = p.bossOutline;
    ctx.fillRect(gx - 2, gy - 2, gw + 4, gh + 4);
    ctx.fillStyle = p.bossCoreDark;
    ctx.fillRect(gx, gy, gw, gh);
    const wave = Math.round(Math.sin(time * 3 + i * 1.7) * 2);
    ctx.fillStyle = p.bossCore;
    ctx.fillRect(gx, gy + 18 + wave, gw, gh - 18 - wave);
    ctx.fillStyle = p.bossCoreLight;
    ctx.fillRect(gx, gy + 18 + wave, gw, 3);
    for (let b = 0; b < 4; b++) {
      const ph2 = (time * 0.9 + b * 0.27 + i * 0.3) % 1;
      const r = ph2 < 0.5 ? 3 : 2;
      ctx.fillStyle = p.bossCoreLight;
      ctx.fillRect(gx + 4 + ((b * 7 + i * 3) % (gw - 8)), gy + gh - 6 - Math.round(ph2 * (gh - 26)), r, r);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(gx + 3, gy + 4, 3, gh - 12);
  }
  // Pipes run from the tank to the ceiling and floor.
  for (const [px2, pw2] of [[cx - 72, 10], [cx + 62, 10]]) {
    ctx.fillStyle = p.bossOutline;
    ctx.fillRect(px2 - 1, 0, pw2 + 2, H);
    ctx.fillStyle = p.bossDoor;
    ctx.fillRect(px2, 0, pw2, H);
    ctx.fillStyle = p.bossDoorLight;
    ctx.fillRect(px2, 0, 2, H);
    ctx.fillStyle = p.bossOutline;
    for (let py = 18; py < H; py += 38) ctx.fillRect(px2 - 2, py, pw2 + 4, 4);
  }
  // Gold band and bolts on the tank.
  ctx.fillStyle = p.bossGold;
  ctx.fillRect(cx - 62, 132, 124, 5);
  ctx.fillStyle = p.bossGoldLight;
  ctx.fillRect(cx - 62, 132, 124, 1);
  ctx.fillStyle = p.bossOutline;
  for (let bx = cx - 56; bx < cx + 58; bx += 14) ctx.fillRect(bx, 134, 3, 2);
  // Side pillars with warning lamps.
  for (const [i, px3] of [[0, 44], [1, 414]]) {
    ctx.fillStyle = p.bossDoorDark;
    ctx.fillRect(px3, 12, 22, 212);
    ctx.fillStyle = p.bossStoneDark;
    ctx.fillRect(px3, 12, 4, 212);
    ctx.fillStyle = p.bossDoorLight;
    ctx.fillRect(px3 + 4, 12, 2, 212);
    ctx.fillStyle = p.bossOutline;
    for (let fy = 40; fy < 210; fy += 24) ctx.fillRect(px3 + 10, fy, 2, 14);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(px3 - 3, 20, 28, 5);
    ctx.fillRect(px3 - 3, 206, 28, 5);
    const ly = 92;
    const pulse = 0.5 + 0.5 * Math.sin(time * 6 + i * 2.1);
    pxCircle(ctx, px3 + 11, ly, 18, `rgba(255, 207, 74, ${(0.08 + pulse * 0.08).toFixed(2)})`, 4);
    ctx.fillStyle = p.bossOutline;
    ctx.fillRect(px3 + 3, ly - 12, 16, 24);
    ctx.fillStyle = i === 0 ? p.bossGold : p.bossCore;
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.fillRect(px3 + 5, ly - 10, 12, 8);
    ctx.fillRect(px3 + 5, ly + 2, 12, 8);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.bossGoldLight;
    ctx.fillRect(px3 + 7, ly - 9, 3, 2);
  }
  // Toxic glow along the floor.
  ctx.fillStyle = 'rgba(127, 216, 58, 0.12)';
  ctx.fillRect(0, 196, W, H - 196);
}

// Step 8D: Rift Warden's chamber. A dark void hall with a giant swirling rift
// behind the arena and three glowing orbs (lava, ice, toxic) circling it.
function drawRiftChamber(ctx, p, W, H, time) {
  ctx.fillStyle = p.bossWallDark;
  ctx.fillRect(0, 0, W, H);
  // Far stars in the void.
  for (let i = 0; i < 70; i++) {
    const sx = (i * 97 + 31) % W;
    const sy = (i * 53 + 17) % 190;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * (1 + (i % 4) * 0.3) + i));
    ctx.globalAlpha = tw;
    ctx.fillStyle = i % 5 === 0 ? p.bossCoreLight : (i % 3 === 0 ? '#9fdcff' : '#e8dcff');
    ctx.fillRect(sx, sy, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
  }
  ctx.globalAlpha = 1;
  // Spiral vortex plates behind the boss home.
  const cx = 240;
  const cy = 104;
  pxCircle(ctx, cx, cy, 92, 'rgba(122, 63, 176, 0.22)', 5);
  pxCircle(ctx, cx, cy, 74, p.bossWall, 5);
  pxCircle(ctx, cx, cy, 58, p.bossCoreDark, 4);
  pxCircle(ctx, cx, cy, 46, p.bossWallDark, 4);
  pxCircle(ctx, cx, cy, 34, p.bossCoreDark, 3);
  // Swirling rift arms.
  for (let arm = 0; arm < 3; arm++) {
    for (let s = 0; s < 26; s++) {
      const a = arm * (Math.PI * 2 / 3) + s * 0.16 + time * 0.9;
      const r = 14 + s * 2.6;
      const sx = Math.round(cx + Math.cos(a) * r) - 2;
      const sy = Math.round(cy + Math.sin(a) * r * 0.72) - 2;
      ctx.fillStyle = s < 12 ? p.bossCoreLight : (s < 20 ? p.bossCore : p.bossWallLight);
      const sz = s < 12 ? 4 : 3;
      ctx.fillRect(sx, sy, sz, sz);
    }
  }
  // Bright heart of the rift.
  const pulse = Math.round(Math.sin(time * 4) * 2);
  pxCircle(ctx, cx, cy, 16 + pulse, p.bossCore, 2);
  pxCircle(ctx, cx, cy, 10 + pulse, p.bossCoreLight, 2);
  pxCircle(ctx, cx, cy, 5, '#ffffff', 2);
  // Three world orbs orbiting the rift: lava, ice, toxic.
  const orbs = [p.bossRiftOrange ?? '#ff8a3d', p.bossRiftIce ?? '#7fd8ff', p.bossRiftGreen ?? '#8fe05a'];
  for (let i = 0; i < 3; i++) {
    const a = time * 1.1 + i * (Math.PI * 2 / 3);
    const ox = Math.round(cx + Math.cos(a) * 82);
    const oy = Math.round(cy + Math.sin(a) * 46);
    pxCircle(ctx, ox, oy, 13, 'rgba(255,255,255,0.10)', 4);
    pxCircle(ctx, ox, oy, 8, p.bossOutline, 2);
    pxCircle(ctx, ox, oy, 6, orbs[i], 2);
    pxCircle(ctx, ox - 2, oy - 2, 2, '#ffffff', 2);
  }
  // Side pillars with crystal lamps.
  for (const [i, px] of [[0, 40], [1, 418]]) {
    ctx.fillStyle = p.bossDoorDark;
    ctx.fillRect(px, 10, 22, 214);
    ctx.fillStyle = p.bossStoneDark;
    ctx.fillRect(px, 10, 4, 214);
    ctx.fillStyle = p.bossDoorLight;
    ctx.fillRect(px + 4, 10, 2, 214);
    ctx.fillStyle = p.bossOutline;
    for (let fy = 38; fy < 212; fy += 24) ctx.fillRect(px + 10, fy, 2, 14);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(px - 3, 16, 28, 5);
    ctx.fillRect(px - 3, 208, 28, 5);
    const ly = 94;
    const lp = 0.5 + 0.5 * Math.sin(time * 5 + i * 2.2);
    pxCircle(ctx, px + 11, ly, 18, `rgba(255, 91, 209, ${(0.08 + lp * 0.1).toFixed(2)})`, 4);
    ctx.fillStyle = p.bossOutline;
    ctx.fillRect(px + 5, ly - 12, 12, 24);
    ctx.fillStyle = i === 0 ? (p.bossRiftOrange ?? '#ff8a3d') : (p.bossRiftIce ?? '#7fd8ff');
    ctx.globalAlpha = 0.55 + lp * 0.45;
    ctx.fillRect(px + 7, ly - 10, 8, 9);
    ctx.fillRect(px + 7, ly + 1, 8, 9);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.bossGoldLight;
    ctx.fillRect(px + 9, ly - 9, 2, 2);
  }
  // Hazard band and glow above the floor.
  ctx.fillStyle = p.bossOutline;
  ctx.fillRect(0, 190, W, 4);
  for (let x = 0; x < W; x += 16) {
    ctx.fillStyle = (Math.floor(x / 16) % 2 === 0) ? p.bossGold : p.bossDoorDark;
    ctx.fillRect(x, 190, 16, 4);
  }
  ctx.fillStyle = 'rgba(255, 91, 209, 0.10)';
  ctx.fillRect(0, 194, W, H - 194);
}

// Step 8D: backdrop for the short walk to the Rift Warden's door. A purple void
// with a slow swirling rift, stars, drifting rock islands, and pink haze.
export function drawRiftBackdrop(ctx, camX, palette, W, H, time) {
  const p = palette;
  const cx = 336 - camX * 0.06;
  const cy = 86;
  ctx.fillStyle = p.bossWallDark ?? '#1d0f30';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = p.bossWall ?? '#3a1c52';
  ctx.fillRect(0, 120, W, 60);
  ctx.fillStyle = p.bossCoreDark ?? '#7a1f66';
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 176, W, 26);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 46; i++) {
    const sx = ((i * 97 + 31) - Math.round(camX * 0.03)) % W;
    const x = sx < 0 ? sx + W : sx;
    const sy = (i * 53 + 13) % 150;
    ctx.fillStyle = i % 5 === 0 ? (p.bossCoreLight ?? '#ffd0f4') : '#d8c8f0';
    ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * (0.9 + (i % 4) * 0.3) + i));
    ctx.fillRect(x, sy, i % 6 === 0 ? 2 : 1, i % 6 === 0 ? 2 : 1);
  }
  ctx.globalAlpha = 1;
  pxCircle(ctx, cx, cy, 74, 'rgba(122, 63, 176, 0.25)', 5);
  pxCircle(ctx, cx, cy, 54, p.bossCoreDark ?? '#7a1f66', 4);
  pxCircle(ctx, cx, cy, 36, p.bossWallDark ?? '#1d0f30', 4);
  pxCircle(ctx, cx, cy, 22, p.bossCore ?? '#ff5bd1', 3);
  pxCircle(ctx, cx, cy, 11, p.bossCoreLight ?? '#ffd0f4', 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 4, 4);
  for (let arm = 0; arm < 3; arm++) {
    for (let s = 0; s < 16; s++) {
      const a = arm * 2.09 + s * 0.2 + time * 0.7;
      const r = 10 + s * 3.4;
      ctx.fillStyle = s < 8 ? (p.bossCoreLight ?? '#ffd0f4') : (p.bossCore ?? '#ff5bd1');
      ctx.fillRect(Math.round(cx + Math.cos(a) * r) - 2, Math.round(cy + Math.sin(a) * r * 0.72) - 2, 3, 3);
    }
  }
  for (let i = 0; i < 5; i++) {
    const ix = Math.round(((i * 131 + 40) - camX * 0.16) % (W + 80));
    const x = ix < -40 ? ix + W + 80 : ix;
    const iy = 178 + ((i * 23) % 30) + Math.round(Math.sin(time * 1.4 + i) * 3);
    ctx.fillStyle = p.bossStoneDark ?? '#3c2a5c';
    ctx.fillRect(x, iy, 34 - i * 3, 6);
    ctx.fillStyle = p.bossStone ?? '#7a5ca0';
    ctx.fillRect(x + 2, iy, 28 - i * 3, 2);
    ctx.fillRect(x + 8, iy + 6, 14 - i * 2, 4);
    ctx.fillRect(x + 12, iy + 10, 6, 4);
  }
  ctx.fillStyle = 'rgba(255, 91, 209, 0.10)';
  ctx.fillRect(0, 196, W, H - 196);
}

export function drawBossChamberBackdrop(ctx, palette, W, H, time, theme = 'volcano') {
  const p = palette;
  if (theme === 'glacier') { drawGlacierChamber(ctx, p, W, H, time); return; }
  if (theme === 'reactor') { drawReactorChamber(ctx, p, W, H, time); return; }
  if (theme === 'rift') { drawRiftChamber(ctx, p, W, H, time); return; }
  ctx.fillStyle = p.bossWallDark;
  ctx.fillRect(0, 0, W, H);

  // Sandstone brick wall.
  const brickH = 20;
  const brickW = 38;
  for (let row = 0; row < 11; row++) {
    const y = 16 + row * brickH;
    const off = row % 2 ? Math.floor(brickW / 2) : 0;
    for (let x = -brickW + off; x < W + brickW; x += brickW) {
      const k = row * 7 + Math.round((x - off) / brickW);
      ctx.fillStyle = k % 3 === 0 ? p.bossWall : p.bossWallDark;
      ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
      ctx.fillStyle = p.bossWallLight;
      ctx.fillRect(x + 2, y + 2, brickW - 4, 2);
      ctx.fillStyle = p.bossWallDark;
      ctx.fillRect(x + 2, y + brickH - 4, brickW - 4, 2);
      if (k % 4 === 0) {
        ctx.fillStyle = p.bossStoneDark;
        ctx.fillRect(x + 8, y + 8, 2, 2);
        ctx.fillRect(x + brickW - 12, y + 11, 3, 2);
      }
    }
  }

  // Huge sun / volcano relief behind the arena.
  ctx.save();
  ctx.globalAlpha = 0.92;
  pxCircle(ctx, 240, 100, 62, p.bossWallLight, 5);
  pxCircle(ctx, 240, 100, 54, p.bossWallDark, 5);
  pxCircle(ctx, 240, 100, 44, p.bossCoreDark, 4);
  pxCircle(ctx, 240, 100, 35, p.bossCore, 4);
  pxCircle(ctx, 240, 100, 24, p.bossGold, 3);
  pxCircle(ctx, 240, 100, 14, p.bossCoreLight, 3);
  pxCircle(ctx, 240, 100, 7, p.sparkCore, 2);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 70 + (i % 2) * 5;
    const rx = Math.round(240 + Math.cos(a) * r) - 3;
    const ry = Math.round(100 + Math.sin(a) * r) - 3;
    ctx.fillStyle = i % 2 ? p.bossGold : p.bossWallLight;
    ctx.fillRect(rx, ry, 6, 6);
  }
  ctx.restore();

  // Side pillars with flickering torches.
  for (const [i, px] of [[0, 58], [1, 400]]) {
    ctx.fillStyle = p.bossStoneDark;
    ctx.fillRect(px, 16, 22, 208);
    ctx.fillStyle = p.bossStone;
    ctx.fillRect(px, 16, 4, 208);
    ctx.fillStyle = p.bossWallLight;
    ctx.fillRect(px + 4, 16, 2, 208);
    ctx.fillStyle = p.bossWallDark;
    for (let fy = 44; fy < 200; fy += 22) ctx.fillRect(px + 10, fy, 2, 14);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(px - 3, 24, 28, 5);
    ctx.fillRect(px - 3, 202, 28, 5);
    ctx.fillStyle = p.bossGoldLight;
    ctx.fillRect(px - 3, 24, 28, 1);
    ctx.fillRect(px - 3, 202, 28, 1);

    const tx = px + 11;
    const ty = 104;
    const flick = Math.round(Math.sin(time * 10 + i * 2.4) * 2);
    pxCircle(ctx, tx, ty, 24 + flick, 'rgba(255, 154, 60, 0.10)', 4);
    pxCircle(ctx, tx, ty, 14 + flick, 'rgba(255, 154, 60, 0.18)', 3);
    ctx.fillStyle = p.bossDoorDark;
    ctx.fillRect(tx - 5, ty + 8, 10, 4);
    ctx.fillRect(tx - 2, ty + 12, 4, 14);
    ctx.fillStyle = p.bossTorch;
    ctx.fillRect(tx - 4, ty - 4 + flick, 8, 12);
    ctx.fillRect(tx - 2, ty - 10 + flick, 4, 8);
    ctx.fillStyle = p.bossTorchCore;
    ctx.fillRect(tx - 2, ty + 1 + flick, 4, 7);
    ctx.fillRect(tx - 1, ty - 6 + flick, 2, 7);
  }

  // Banners flanking the relief.
  for (const [bx, fold] of [[118, 1], [340, -1]]) {
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(bx - 3, 28, 28, 3);
    ctx.fillStyle = p.bossBanner;
    ctx.fillRect(bx, 31, 22, 58);
    ctx.fillStyle = p.bossBannerDark;
    ctx.fillRect(bx + (fold > 0 ? 15 : 3), 31, 4, 58);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(bx, 81, 22, 3);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(bx + i * 4, 84, 3, 4);
      ctx.fillRect(bx + 2 + i * 4, 88, 3, 4);
    }
    // Simple volcano crest on each banner.
    ctx.fillStyle = p.bossGoldLight;
    ctx.fillRect(bx + 9, 44, 4, 4);
    ctx.fillRect(bx + 6, 48, 10, 3);
    ctx.fillRect(bx + 4, 51, 14, 3);
    ctx.fillStyle = p.bossCore;
    ctx.fillRect(bx + 10, 42, 2, 4);
    ctx.fillRect(bx + 9, 55, 4, 3);
  }

  // Soft heat glow above the floor.
  ctx.fillStyle = 'rgba(255, 122, 51, 0.08)';
  ctx.fillRect(0, 192, W, H - 192);
}

export function drawBossDoorShape(ctx, door, palette, opts = {}) {
  const p = palette;
  const x = Math.round(door.x);
  const y = Math.round(door.y);
  const w = door.w;
  const h = door.h;
  const open = Boolean(opts.open);
  const closeFlash = opts.closeFlash ?? 0;
  const openFlash = opts.openFlash ?? 0;
  const time = opts.time ?? 0;

  // Outer stone frame.
  ctx.fillStyle = p.bossOutline;
  ctx.fillRect(x - 4, y - 6, w + 8, h + 6);
  ctx.fillStyle = p.bossDoorDark;
  ctx.fillRect(x - 3, y - 5, w + 6, h + 5);
  ctx.fillStyle = p.bossStone;
  ctx.fillRect(x - 3, y - 5, w + 6, 4);
  ctx.fillRect(x - 3, y - 5, 3, h + 5);
  ctx.fillRect(x + w, y - 5, 3, h + 5);
  ctx.fillStyle = p.bossStoneLight;
  ctx.fillRect(x - 3, y - 5, w + 6, 1);
  ctx.fillRect(x - 3, y - 5, 1, h + 5);
  ctx.fillStyle = p.bossStoneDark;
  ctx.fillRect(x - 3, y - 2, w + 6, 1);
  ctx.fillRect(x + w + 1, y - 2, 1, h + 2);

  if (!open) {
    // Closed twin slab with gold bands and a sun lock.
    ctx.fillStyle = p.bossDoor;
    ctx.fillRect(x, y + 3, w, h - 7);
    ctx.fillStyle = p.bossDoorDark;
    ctx.fillRect(x, y + 3, 2, h - 7);
    ctx.fillRect(x + w - 2, y + 3, 2, h - 7);
    ctx.fillRect(x + Math.floor(w / 2) - 1, y + 3, 2, h - 7);
    ctx.fillStyle = p.bossDoorLight;
    ctx.fillRect(x + 2, y + 3, 2, h - 9);
    for (let by = y + 9; by < y + h - 7; by += 10) {
      ctx.fillStyle = p.bossGold;
      ctx.fillRect(x + 1, by, w - 2, 2);
      ctx.fillStyle = p.bossDoorDark;
      ctx.fillRect(x + 4, by + 4, 2, 2);
      ctx.fillRect(x + w - 6, by + 4, 2, 2);
    }
    const cx = x + Math.floor(w / 2);
    const cy = y + Math.floor(h / 2);
    pxCircle(ctx, cx, cy, 7, p.bossDoorDark, 2);
    pxCircle(ctx, cx, cy, 5, p.bossGold, 2);
    pxCircle(ctx, cx, cy, 3, p.bossCore, 2);
    pxCircle(ctx, cx, cy, 1, p.bossCoreLight, 2);
    // Top and bottom mount caps.
    ctx.fillStyle = p.bossStoneDark;
    ctx.fillRect(x - 1, y + h - 5, w + 2, 5);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(x + 2, y + 1, w - 4, 3);
    if (closeFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, closeFlash * 3);
      ctx.fillStyle = p.bossCoreLight;
      ctx.fillRect(x, y + 3, w, h - 7);
      ctx.fillStyle = p.sparkCore;
      ctx.fillRect(x - 3, y - 5, w + 6, 2);
      ctx.restore();
    }
  } else {
    // Open doorway: dark passage, light at the threshold, retracted latches.
    ctx.fillStyle = p.chasmDark;
    ctx.fillRect(x + 1, y + 4, w - 2, h - 8);
    ctx.fillStyle = p.chasm;
    ctx.fillRect(x + 2, y + 6, w - 4, h - 12);
    ctx.fillStyle = p.bossDoor;
    ctx.fillRect(x + 1, y + 4, w - 2, 4);
    ctx.fillRect(x + 1, y + h - 9, w - 2, 5);
    ctx.fillStyle = p.bossDoorLight;
    ctx.fillRect(x + 1, y + 4, w - 2, 1);
    ctx.fillRect(x + 1, y + h - 9, w - 2, 1);
    const pulse = Math.round(Math.sin(time * 6) * 1.5);
    ctx.fillStyle = p.bossGold;
    ctx.fillRect(x + 3, y + h - 10 + pulse, w - 6, 2);
    ctx.fillStyle = p.bossCore;
    ctx.fillRect(x + 5, y + h - 15, w - 10, 3);
    if (openFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, openFlash * 2.2);
      ctx.fillStyle = p.bossCoreLight;
      ctx.fillRect(x + 2, y + 6, w - 4, h - 12);
      ctx.fillStyle = p.sparkCore;
      ctx.fillRect(x - 3, y - 5, w + 6, 2);
      ctx.fillRect(x + w / 2 - 1, y + 4, 2, h - 8);
      ctx.restore();
    }
  }
}

export function drawBossEntryDoor(ctx, bossSystem, palette, time) {
  if (!bossSystem || !bossSystem.entryDoor || bossSystem.inRoom) return;
  const d = bossSystem.entryDoor;
  const cleared = Boolean(bossSystem.boss?.defeated);
  drawBossDoorShape(ctx, d, palette, { open: cleared, time });
  if (!cleared) {
    // Small "W" key prompt above the player's head, left of the door.
    const cx = Math.round(d.x - 8);
    const bob = Math.round(Math.sin(time * 4) * 1.5);
    const bx = cx - 7;
    const by = Math.round(d.y - 26 + bob);
    ctx.save();
    ctx.fillStyle = palette.bossOutline;
    ctx.fillRect(bx, by, 14, 14);
    ctx.strokeStyle = palette.bossGold;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, 13, 13);
    ctx.font = 'bold 9px "Lucida Console", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.bossGoldLight;
    ctx.fillText('W', cx, by + 8);
    ctx.fillStyle = palette.bossGold;
    ctx.fillRect(cx - 2, by - 5, 4, 2);
    ctx.fillRect(cx - 1, by - 7, 2, 2);
    ctx.restore();
  }
}

export function drawBossDoor(ctx, bossSystem, palette) {
  if (!bossSystem || !bossSystem.inRoom || !bossSystem.door) return;
  drawBossDoorShape(ctx, bossSystem.door, palette, {
    open: bossSystem.door.open,
    closeFlash: bossSystem.door.closeFlash,
    openFlash: bossSystem.door.openFlash,
    time: bossSystem.time
  });
}

export function drawBoss(ctx, bossSystem, bossesData, palette) {
  if (!bossSystem || !bossSystem.inRoom || !bossSystem.boss) return;
  if (bossSystem.phase === 'cleared') return;
  const b = bossSystem.boss;
  const artDef = bossesData?.art?.[b.artId];
  if (!artDef) return;
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  const time = bossSystem.time;
  const defeat = bossSystem.phase === 'defeat';
  const defeatTotal = Math.max(0.01, b.def.timings.defeatSeconds);
  const defeatRatio = defeat ? 1 - bossSystem.phaseTimer / defeatTotal : 0;
  const floorY = bossSystem.room.arena.floorY;

  // Contact shadow.
  ctx.fillStyle = 'rgba(20, 10, 24, 0.34)';
  ctx.fillRect(x + 6, floorY - 2, b.w - 12, 3);

  // Step 8D: later phases burn with a pink rift aura so the change is clear.
  if (b.maxPhase > 0 && b.phase >= 1 && !defeat) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 8);
    pxCircle(ctx, Math.round(b.centerX), Math.round(b.centerY), 42 + Math.round(pulse * 4), 'rgba(255, 91, 209, 0.10)', 4);
    pxCircle(ctx, Math.round(b.centerX), Math.round(b.centerY), 33 + Math.round(pulse * 3), 'rgba(255, 91, 209, 0.16)', 3);
  }

  // Speed lines and dust while charging or sliding back home.
  if (b.chargeActive || b.retreating) {
    const dir = b.vx >= 0 ? 1 : -1;
    for (let i = 0; i < 6; i++) {
      const sy = y + 7 + i * 6;
      const len = 8 + ((Math.floor(time * 40) + i * 5) % 10);
      const lx = dir > 0 ? x - len - 3 : x + b.w + 3;
      ctx.fillStyle = i % 2 === 0 ? palette.bossStoneLight : palette.bossCore;
      ctx.fillRect(Math.round(lx), sy, len, 2);
    }
    for (let i = 0; i < 3; i++) {
      const puff = 5 + ((Math.floor(time * 18) + i * 4) % 7);
      pxCircle(ctx, x + (dir > 0 ? 6 + i * 9 : b.w - 6 - i * 9), floorY - 2, puff, 'rgba(242, 211, 154, 0.35)', 2);
    }
  }

  const tellEvery = Math.max(0.01, bossSystem.cfg.tellFlashSeconds ?? 0.08);
  const tellTick = Math.floor(time / tellEvery) % 2 === 0;
  const telling = bossSystem.patternPhase === 'tell';
  const frameName = telling && tellTick ? 'tell' : 'idle';
  const flashing = b.hitFlashTimer > 0 || (defeat && Math.floor(time * 24) % 2 === 0);
  const hide = defeat && defeatRatio > 0.6 && Math.floor(time * 30) % 2 === 1;

  if (!hide) {
    drawPixelArt(
      ctx,
      artDef,
      palette,
      x + (artDef.offsetX ?? 0),
      y + (artDef.offsetY ?? 0),
      frameName,
      { flipX: b.facing >= 0, flashColor: flashing ? palette.sparkCore : null }
    );
  }

  if (telling && !defeat) {
    const cx = Math.round(b.centerX);
    const glow = 18 + Math.round(Math.sin(time * 24) * 3);
    pxCircle(ctx, cx, y + 24, glow, 'rgba(255, 122, 51, 0.16)', 4);
    pxCircle(ctx, cx, y + 24, Math.round(glow * 0.6), 'rgba(255, 226, 138, 0.22)', 3);
    // Bold "!" above the boss.
    const by = y - 26;
    ctx.fillStyle = '#231a2b';
    ctx.fillRect(cx - 6, by - 2, 12, 18);
    ctx.fillStyle = tellTick ? palette.sparkCore : palette.bossGold;
    ctx.fillRect(cx - 2, by, 4, 9);
    ctx.fillRect(cx - 2, by + 11, 4, 3);
  }

  if (defeat) {
    // Bursting explosion sequence across the boss body.
    const cx = Math.round(b.centerX);
    const cy = Math.round(b.centerY);
    const bursts = [
      [0, 0, 24], [-22, -8, 17], [20, -10, 18], [-10, 14, 15], [16, 12, 16], [0, -18, 14]
    ];
    for (let i = 0; i < bursts.length; i++) {
      const [ox, oy, size] = bursts[i];
      const phase = (time * 15 + i * 1.7) % 3;
      const rr = Math.round(size * (0.55 + 0.22 * phase));
      const bx = cx + ox + Math.round(Math.sin(time * 11 + i * 2.3) * 5);
      const by = cy + oy + Math.round(Math.cos(time * 9 + i * 1.7) * 4);
      pxCircle(ctx, bx, by, rr, i % 2 === 0 ? palette.bossCore : palette.sparkGold, 3);
      pxCircle(ctx, bx, by, Math.max(2, Math.round(rr * 0.55)), palette.sparkCore, 2);
      ctx.fillStyle = palette.bossGold;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + time * 3 + i;
        ctx.fillRect(Math.round(bx + Math.cos(a) * (rr + 4)) - 1, Math.round(by + Math.sin(a) * (rr + 4)) - 1, 3, 3);
      }
    }
  }
}

// Step 8B: ice walls from the Glacier Mammoth freeze breath, drawn over the
// arena floor. Near the end of their life they flash to warn before melting.
// Also draws the visible frost breath stream while the attack is active.
export function drawBossIceWalls(ctx, bossSystem, palette, time) {
  if (!bossSystem || !bossSystem.inRoom) return;
  const p = palette;
  for (const wl of bossSystem.iceWalls ?? []) {
    const x = Math.round(wl.x);
    const y = Math.round(wl.y);
    const w = wl.w;
    const h = wl.h;
    const ending = wl.timer < 0.7 && Math.floor(time * 16) % 2 === 0;
    ctx.save();
    if (ending) ctx.globalAlpha = 0.55;
    // Glow.
    ctx.fillStyle = 'rgba(127, 216, 255, 0.18)';
    ctx.fillRect(x - 3, y - 4, w + 6, h + 4);
    // Ice block body with jagged top and bright facet.
    ctx.fillStyle = p.bossHazard;
    ctx.fillRect(x + 1, y + 4, w - 2, h - 4);
    ctx.fillRect(x + 3, y, w - 6, 5);
    ctx.fillRect(x + 5, y - 3, 3, 4);
    ctx.fillRect(x + w - 8, y - 1, 3, 3);
    ctx.fillStyle = p.bossHazardCore;
    ctx.fillRect(x + 2, y + 5, 3, h - 8);
    ctx.fillRect(x + 3, y + 1, 3, 3);
    ctx.fillStyle = p.bossShotDark ?? '#2c6fa8';
    ctx.fillRect(x + w - 4, y + 8, 2, h - 12);
    ctx.fillRect(x + 5, y + Math.round(h * 0.45), w - 10, 2);
    ctx.fillRect(x + 6, y + Math.round(h * 0.72), w - 12, 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(x + Math.floor(w / 2) - 1, y + 10, 2, 6);
    if (wl.flash > 0) {
      ctx.globalAlpha = Math.min(1, wl.flash * 2.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y - 2, w, h + 2);
    }
    ctx.restore();
  }
  // Freeze breath stream: a bright cone of frost from the mammoth's trunk.
  const breath = bossSystem.breath;
  if (breath && bossSystem.phase === 'fight') {
    const box = bossSystem.breathBox();
    const b = bossSystem.boss;
    if (box && box.w > 0 && b) {
      const dir = breath.facing >= 0 ? 1 : -1;
      const mouthX = dir > 0 ? box.x : box.x + box.w;
      const mouthY = box.y + Math.round(box.h * 0.35);
      const fade = Math.min(1, breath.timer * 3, (breath.total - breath.timer) * 6 + 0.4);
      // Step 8D: the final boss ice beam always uses cold ice colors.
      const iceBeam = bossSystem.currentPattern === 'ice-beam';
      const shotCol = iceBeam ? '#7fd8ff' : p.bossShot;
      const shotCore = iceBeam ? '#eafcff' : (p.bossShotCore ?? '#eafcff');
      const hzCore = iceBeam ? '#bfe6ff' : p.bossHazardCore;
      ctx.save();
      ctx.globalAlpha = 0.22 * fade;
      ctx.fillStyle = shotCol;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.globalAlpha = 0.5 * fade;
      for (let i = 0; i < 26; i++) {
        const t = ((time * 190 + i * 37) % Math.max(1, box.w));
        const px = dir > 0 ? box.x + t : box.x + box.w - t;
        const spread = 4 + (t / box.w) * (box.h * 0.42);
        const py = mouthY + Math.round(Math.sin(i * 2.1 + time * 14) * spread);
        ctx.fillStyle = i % 3 === 0 ? hzCore : shotCol;
        const sz = 2 + Math.round((t / box.w) * 3);
        ctx.fillRect(Math.round(px), py, sz, sz);
      }
      ctx.globalAlpha = 0.85 * fade;
      ctx.fillStyle = shotCore;
      pxCircle(ctx, mouthX + dir * 8, mouthY, 6, shotCore, 2);
      pxCircle(ctx, mouthX + dir * 14, mouthY, 4, '#ffffff', 2);
      ctx.restore();
    }
  }
}

export function drawBossProjectiles(ctx, shots, palette, time, theme = 'volcano') {
  // Step 8D: saws and lava bombs keep their own colors in the rift chamber.
  const sawPal = theme === 'rift'
    ? { ...palette, bossOutline: '#10141c', bossStoneDark: '#3a4250', bossStone: '#8a96a6', bossStoneLight: '#c6d0dc', bossGold: '#ffcf4a', bossEye: '#ff5b4a' }
    : palette;
  for (const s of shots) {
    const cx = Math.round(s.x + s.w / 2);
    const cy = Math.round(s.y + s.h / 2);
    // Step 8C: spinning saw blades (Miasma Mecha, Rift Warden).
    if (s.style === 'saw') {
      const r = Math.max(5, Math.round(s.w / 2));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 12 + s.id);
      ctx.fillStyle = sawPal.bossOutline;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.fillRect(Math.round(Math.cos(a) * (r - 1)) - 3, Math.round(Math.sin(a) * (r - 1)) - 3, 6, 6);
      }
      pxCircle(ctx, 0, 0, r, sawPal.bossStoneDark, 2);
      pxCircle(ctx, 0, 0, r - 2, sawPal.bossStone, 2);
      ctx.fillStyle = sawPal.bossStoneLight;
      ctx.fillRect(-r + 3, -2, 4, 3);
      pxCircle(ctx, 0, 0, Math.max(2, r - 6), sawPal.bossGold, 2);
      ctx.fillStyle = sawPal.bossEye;
      ctx.fillRect(-1, -1, 3, 3);
      ctx.restore();
      continue;
    }
    // Step 8D: final boss lava bomb spread.
    if (s.style === 'lava') {
      pxCircle(ctx, cx, cy, 8, 'rgba(255, 138, 61, 0.24)', 2);
      pxCircle(ctx, cx, cy, 5, '#9c2f1f', 2);
      pxCircle(ctx, cx, cy, 4, '#ff8a3d', 2);
      ctx.fillStyle = '#fff1b8';
      ctx.fillRect(cx - 2, cy - 2, 3, 3);
      const dx = s.dx ?? Math.sign(s.vx);
      const dy = s.dy ?? Math.sign(s.vy);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(Math.round(cx - dx * 7) - 1, Math.round(cy - dy * 7) - 1, 3, 3);
      ctx.fillStyle = '#ffe37a';
      ctx.fillRect(Math.round(cx - dx * 11), Math.round(cy - dy * 11), 2, 2);
      if (Math.floor(time * 24 + s.id) % 3 === 0) {
        ctx.fillStyle = '#fff3cf';
        ctx.fillRect(cx + 3, cy - 5, 2, 2);
      }
      continue;
    }
    pxCircle(ctx, cx, cy, 8, 'rgba(255, 138, 61, 0.22)', 2);
    pxCircle(ctx, cx, cy, 5, palette.bossShotDark, 2);
    pxCircle(ctx, cx, cy, 4, palette.bossShot, 2);
    ctx.fillStyle = palette.bossShotCore;
    ctx.fillRect(cx - 2, cy - 2, 3, 3);
    // Short flame tail behind the direction of travel.
    const dx = s.dx ?? Math.sign(s.vx);
    const dy = s.dy ?? Math.sign(s.vy);
    ctx.fillStyle = palette.bossShot;
    ctx.fillRect(Math.round(cx - dx * 7) - 1, Math.round(cy - dy * 7) - 1, 3, 3);
    ctx.fillStyle = palette.bossCoreLight;
    ctx.fillRect(Math.round(cx - dx * 11), Math.round(cy - dy * 11), 2, 2);
    if (Math.floor(time * 24 + s.id) % 3 === 0) {
      ctx.fillStyle = palette.sparkCore;
      ctx.fillRect(cx + 3, cy - 5, 2, 2);
    }
  }
}

export function drawBossHazards(ctx, hazards, palette, time, theme = 'volcano') {
  // Step 8D: in the rift chamber each borrowed world attack keeps its own colors.
  const wp = theme === 'rift' ? { ...palette, bossHazard: '#7fd83a', bossHazardCore: '#d8ff9a', bossHazardWarn: '#ffd45e' } : palette;
  const ip = theme === 'rift' ? { ...palette, bossHazard: '#bfe6ff', bossHazardCore: '#eafcff', bossHazardWarn: '#7fd8ff', bossShotDark: '#2c6fa8' } : palette;
  for (const h of hazards) {
    // Step 8D: final boss sand gusts: a rolling wall of sand with a bright crest.
    if (h.kind === 'gust') {
      const x = Math.round(h.x);
      const w = Math.round(h.w);
      const hh = Math.round(h.h);
      const baseY = Math.round(h.y + h.h);
      const top = baseY - hh;
      const dir = h.vx >= 0 ? 1 : -1;
      ctx.fillStyle = 'rgba(242, 211, 154, 0.22)';
      ctx.fillRect(x - 4, top, w + 8, hh);
      ctx.fillStyle = '#b98a4a';
      ctx.fillRect(x + 2, top + 8, w - 4, hh - 8);
      ctx.fillStyle = '#f2d39a';
      ctx.fillRect(x, top + 4, w - 6, hh - 10);
      ctx.fillRect(dir >= 0 ? x : x + 6, top, Math.max(6, w - 12), 8);
      // Swirling sand bands inside the gust.
      for (let i = 0; i < 5; i++) {
        const by = top + 10 + Math.round(((i + 0.5) * (hh - 16)) / 5);
        const off = Math.round(Math.sin(time * 10 + i * 1.7) * 4) * dir;
        ctx.fillStyle = i % 2 === 0 ? '#fff2b5' : '#d9b06a';
        ctx.fillRect(x + 4 + off + (i % 2) * 3, by, Math.max(4, w - 14), 3);
      }
      // Bright leading edge and loose grains.
      const lead = dir >= 0 ? x + w - 8 : x + 2;
      ctx.fillStyle = '#ffe37a';
      ctx.fillRect(lead, top + 2, 6, hh - 6);
      for (let i = 0; i < 5; i++) {
        const gx = x + ((i * 11 + Math.floor(time * 60)) % Math.max(8, w));
        const gy = top - 4 - ((i * 7 + Math.floor(time * 30)) % 10);
        ctx.fillStyle = i % 2 === 0 ? '#fff2b5' : '#f2d39a';
        ctx.fillRect(gx, gy, 2, 2);
      }
      continue;
    }
    // Step 8C: rolling toxic sludge waves (Miasma Mecha).
    if (h.kind === 'wave') {
      const palette = wp;
      const x = Math.round(h.x);
      const w = Math.round(h.w);
      const hh = Math.round(h.h);
      const baseY = Math.round(h.y + h.h);
      const dir = h.vx >= 0 ? 1 : -1;
      ctx.fillStyle = 'rgba(127, 216, 58, 0.22)';
      ctx.fillRect(x - 4, baseY - hh - 6, w + 8, hh + 8);
      // Sludge wall with a raised rolling crest.
      ctx.fillStyle = palette.bossHazard;
      ctx.fillRect(x, baseY - hh + 6, w, hh - 6);
      ctx.fillRect(dir >= 0 ? x : x + 4, baseY - hh, w - 4, hh);
      for (let i = 0; i < 4; i++) {
        const cxi = x + 4 + i * Math.max(4, Math.floor(w / 4)) + Math.round(Math.sin(time * 9 + i * 1.3) * 2);
        const cr = 4 + ((i + Math.floor(time * 6)) % 2);
        pxCircle(ctx, cxi, baseY - hh + 3, cr, palette.bossHazard, 2);
      }
      // Bright foam crest on the leading edge.
      ctx.fillStyle = palette.bossHazardCore;
      ctx.fillRect(dir >= 0 ? x + 2 : x + 4, baseY - hh, Math.max(4, w - 6), 4);
      ctx.fillRect(x + 3, baseY - hh + 6, w - 6, 2);
      for (let i = 0; i < 4; i++) {
        const bx = x + 4 + ((i * 9 + Math.floor(time * 26)) % Math.max(8, w - 8));
        ctx.fillRect(bx, baseY - hh + 11 + ((i * 5) % Math.max(4, hh - 16)), 3, 3);
      }
      // Gold warning flecks so the wave reads clearly.
      ctx.fillStyle = palette.bossHazardWarn;
      const lead = dir >= 0 ? x + w - 6 : x + 2;
      ctx.fillRect(lead, baseY - hh - 3, 4, 4);
      ctx.fillRect(lead + (dir >= 0 ? -4 : 4), baseY - hh - 9, 4, 4);
      continue;
    }
    // Step 8C: steam vent columns (Miasma Mecha).
    if (h.kind === 'steam') {
      const palette = wp;
      const x = Math.round(h.x);
      const w = Math.round(h.w);
      const hh = Math.round(h.h);
      const floorY = Math.round(h.y + h.h);
      const cx = Math.round(x + w / 2);
      ctx.fillStyle = palette.bossOutline;
      ctx.fillRect(cx - 12, floorY - 4, 24, 4);
      ctx.fillStyle = palette.bossStone;
      ctx.fillRect(cx - 9, floorY - 4, 4, 2);
      ctx.fillRect(cx - 2, floorY - 4, 4, 2);
      ctx.fillRect(cx + 5, floorY - 4, 4, 2);
      if (h.state === 'warn') {
        const frac = 1 - h.warnTimer / Math.max(0.01, h.warnSeconds);
        const blink = Math.floor(h.warnTimer / 0.07) % 2 === 0;
        ctx.fillStyle = 'rgba(255, 212, 94, 0.22)';
        ctx.fillRect(x - 4, floorY - 3, w + 8, 5);
        ctx.fillStyle = blink ? palette.bossHazardWarn : palette.bossHazard;
        ctx.fillRect(x - 2, floorY - 6, 2, 6);
        ctx.fillRect(x + w, floorY - 6, 2, 6);
        const grow = Math.max(5, Math.round(w * (0.35 + frac * 0.65)));
        ctx.fillRect(cx - Math.round(grow / 2), floorY - 3, grow, 3);
        ctx.globalAlpha = 0.5 + frac * 0.3;
        ctx.fillStyle = palette.bossHazardCore;
        for (let i = 0; i < 3; i++) {
          const wy = floorY - 8 - ((Math.floor(time * 30) + i * 9) % 14);
          ctx.fillRect(cx - 6 + i * 5, wy, 3, 3);
        }
        ctx.globalAlpha = 1;
      } else {
        const elapsed = h.activeSeconds - h.activeTimer;
        const grow = Math.min(1, 0.35 + elapsed * 9);
        const colH = Math.max(10, Math.round(hh * grow));
        const top = floorY - colH;
        ctx.fillStyle = 'rgba(127, 216, 58, 0.18)';
        ctx.fillRect(x - 4, top, w + 8, colH);
        ctx.fillStyle = 'rgba(216, 255, 154, 0.62)';
        ctx.fillRect(x, top, w, colH);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        for (let yy = top + 4; yy < floorY - 8; yy += 11) {
          const off = Math.round(Math.sin(time * 14 + yy * 0.3) * 2);
          ctx.fillRect(x + 2 + off, yy, Math.max(2, w - 4), 5);
        }
        ctx.fillStyle = palette.bossHazardWarn;
        ctx.fillRect(cx - 3, floorY - 5, 6, 3);
      }
      continue;
    }
    // Falling icicles (Glacier Mammoth, Rift Warden): glint, drop, shatter.
    if (h.kind === 'icicle') {
      const palette = ip;
      const cx = Math.round(h.x + h.w / 2);
      if (h.state === 'warn') {
        const blink = Math.floor(time * 16) % 2 === 0;
        const k = 1 - h.warnTimer / Math.max(0.01, h.warnSeconds);
        // Ice ceiling plate and growing sparkle.
        ctx.fillStyle = palette.bossHazard;
        ctx.fillRect(cx - 7, 14, 14, 4);
        ctx.fillStyle = palette.bossHazardCore;
        ctx.fillRect(cx - 4, 16, 8, 2);
        ctx.fillStyle = blink ? palette.bossHazardCore : palette.bossHazardWarn;
        const g = 3 + Math.round(k * 4);
        ctx.fillRect(cx - g, 22, g * 2, 2);
        ctx.fillRect(cx - 2, 22 - g, 4, g);
        ctx.fillRect(cx - 2, 24 + g, 4, 4);
      } else if (h.state === 'fall') {
        const x = Math.round(h.x);
        const y = Math.round(h.y);
        const w = h.w;
        // Pointed icicle: bright core, flat top, sharp tip.
        ctx.fillStyle = palette.bossShotDark ?? palette.bossHazard;
        ctx.fillRect(x + 1, y, w - 2, Math.round(h.h * 0.55));
        ctx.fillRect(x + 2, y + Math.round(h.h * 0.55), w - 4, Math.round(h.h * 0.3));
        ctx.fillRect(x + Math.floor(w / 2) - 1, y + Math.round(h.h * 0.85), 2, Math.round(h.h * 0.15));
        ctx.fillStyle = palette.bossHazard;
        ctx.fillRect(x + 2, y + 2, w - 6, Math.round(h.h * 0.5));
        ctx.fillRect(x + 3, y + Math.round(h.h * 0.5), w - 6, Math.round(h.h * 0.28));
        ctx.fillStyle = palette.bossHazardCore;
        ctx.fillRect(x + 2, y + 2, 2, Math.round(h.h * 0.55));
        ctx.fillRect(x + 3, y + 2, Math.max(1, w - 8), 3);
        // Speed streak above.
        ctx.fillStyle = 'rgba(234, 252, 255, 0.5)';
        ctx.fillRect(cx - 1, y - 10, 2, 8);
      } else if (h.state === 'shatter') {
        const floorY = h.floorY ?? Math.round(h.y + h.h);
        const x = Math.round(h.x);
        const w = h.w;
        const k = 1 - (h.shatterTimer ?? 0) / 0.18;
        ctx.fillStyle = palette.bossHazard;
        for (let i = 0; i < 6; i++) {
          const ox = x + (i % 3) * Math.round(w / 3) + (i % 2 ? 3 : -2);
          const oy = floorY - 4 - ((i * 5) % 9) - Math.round(k * 8);
          ctx.fillRect(ox, oy, 3, 3);
        }
        ctx.fillStyle = palette.bossHazardCore;
        ctx.fillRect(cx - 2, floorY - 3, 4, 2);
      }
      continue;
    }
    const floorY = Math.round(h.y + h.h);
    const cx = Math.round(h.x + h.w / 2);
    if (h.state === 'warn') {
      const frac = 1 - h.warnTimer / Math.max(0.01, h.warnSeconds);
      const blink = Math.floor(h.warnTimer / 0.07) % 2 === 0;
      // Hot glow and warning brackets on the floor.
      ctx.fillStyle = 'rgba(255, 179, 71, 0.20)';
      ctx.fillRect(Math.round(h.x) - 4, floorY - 3, h.w + 8, 5);
      ctx.fillStyle = blink ? palette.bossHazardWarn : palette.bossHazard;
      ctx.fillRect(Math.round(h.x) - 2, floorY - 6, 2, 6);
      ctx.fillRect(Math.round(h.x + h.w), floorY - 6, 2, 6);
      const grow = Math.max(5, Math.round(h.w * (0.35 + frac * 0.65)));
      ctx.fillRect(cx - Math.round(grow / 2), floorY - 3, grow, 3);
      ctx.fillStyle = palette.bossHazardCore;
      ctx.fillRect(cx - 2, floorY - 4, 4, 2);
      // Rising embers show where the eruption will start.
      for (let i = 0; i < 3; i++) {
        const ex = cx + Math.round(Math.sin(i * 2.2 + time * 5) * (h.w * 0.35));
        const ey = floorY - 7 - ((Math.floor(time * 36) + i * 9) % Math.max(10, Math.round(h.h * 0.6)));
        ctx.fillStyle = i % 2 ? palette.bossHazardCore : palette.bossHazardWarn;
        ctx.fillRect(ex, ey, 2, 2);
      }
    } else {
      const elapsed = h.activeSeconds - h.activeTimer;
      const grow = Math.min(1, 0.3 + elapsed * 9);
      const colH = Math.max(8, Math.round(h.h * grow));
      ctx.fillStyle = 'rgba(255, 122, 51, 0.20)';
      ctx.fillRect(Math.round(h.x) - 5, floorY - colH, h.w + 10, colH);
      drawFlame(ctx, palette, cx, floorY, h.w, colH, time, h.id);
      // Scorched ring at the base.
      ctx.fillStyle = palette.bossCoreDark;
      ctx.fillRect(Math.round(h.x) - 3, floorY - 3, h.w + 6, 3);
      ctx.fillStyle = palette.bossHazardCore;
      ctx.fillRect(Math.round(h.x) - 1, floorY - 2, 6, 2);
      ctx.fillRect(Math.round(h.x + h.w) - 5, floorY - 2, 6, 2);
    }
  }
}
