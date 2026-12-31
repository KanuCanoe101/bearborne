// Step 8B: parallax backdrops for the four World 2 levels.
//   pines     Frosted Pines  - light snow, frosted pines, snowdrifts
//   cavern    Ice Caverns    - blue ice walls, icicles, glowing crystals
//   blizzard  Blizzard Pass  - heavy snow, wind gusts, frozen waterfalls
//   glacier   Glacier Heart  - deep ice palace, frozen pillars and aurora
// Every backdrop reads its colors from the level palette (merged over
// DEFAULT_PALETTE), so each level can tune its own look in its JSON file.

function mod(n, m) { return ((n % m) + m) % m; }

function pxCircle(ctx, cx, cy, r, color, step = 3) {
  ctx.fillStyle = color;
  const rr = r * r;
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      if (x * x + y * y <= rr) ctx.fillRect(cx + x, cy + y, step, step);
    }
  }
}

// Small pixel pine tree with a snow cap. `x` is the trunk center, `base` the
// ground line, `t` the height in pixels.
function pine(ctx, x, base, t, body, shade, snow, snowShade) {
  const tiers = 3;
  // Trunk.
  ctx.fillStyle = shade;
  ctx.fillRect(Math.round(x - 2), base - 6, 4, 6);
  for (let i = 0; i < tiers; i++) {
    const k = (i + 1) / tiers;
    const half = Math.round((t * 0.36) * k * (i === 2 ? 0.82 : 1));
    const topY = Math.round(base - 6 - t * k * 0.92);
    const hi = Math.max(6, Math.round(t * 0.36));
    for (let yy = 0; yy < hi; yy++) {
      const w = Math.max(2, Math.round((yy / hi) * half * 2));
      const yy2 = topY + hi - yy;
      ctx.fillStyle = body;
      ctx.fillRect(Math.round(x - w / 2), yy2, w + 1, 1);
      ctx.fillStyle = shade;
      ctx.fillRect(Math.round(x + w / 2 - 2), yy2, 3, 1);
    }
    // Snow on the branch tips.
    ctx.fillStyle = snow;
    ctx.fillRect(Math.round(x - half * 0.55), topY + hi - 2, Math.max(2, Math.round(half * 0.7)), 2);
    ctx.fillStyle = snowShade;
    ctx.fillRect(Math.round(x + half * 0.2), topY + hi - 1, Math.max(2, Math.round(half * 0.5)), 1);
  }
  ctx.fillStyle = snow;
  ctx.fillRect(Math.round(x - 1), Math.round(base - 6 - t * 0.9), 3, 3);
}

function snowFlakes(ctx, W, H, time, count, speed, wind, color, size = 1) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const sx = mod(i * 97 + Math.sin(time * 0.8 + i * 1.7) * 14 - time * wind - i * 13, W + 12) - 6;
    const sy = mod(i * 53 + time * speed * (0.7 + (i % 5) * 0.12) + i * 29, H + 8) - 4;
    ctx.fillRect(Math.round(sx), Math.round(sy), size + (i % 2), size);
  }
}

// ============================================================================
// Frosted Pines: gray-blue sky, soft sun, frosted pine layers, white drifts,
// light snow.
// ============================================================================

export function drawPinesBackdrop(ctx, camX, p, W, H, time) {
  // Sky bands.
  const bands = [
    [0, 42, p.skyTop],
    [42, 58, p.skyMid],
    [100, 52, p.skyLow],
    [152, H - 152, p.skyGlow]
  ];
  for (const [y, h, color] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, W, h);
  }
  // Pale winter sun with halo.
  const sunX = Math.round(398 - camX * 0.03);
  pxCircle(ctx, sunX, 54, 26, p.sunRing ?? '#dbeaf6', 3);
  pxCircle(ctx, sunX, 54, 19, p.sun ?? '#fdfefe', 3);
  // Flat high clouds.
  const shiftC = camX * 0.07;
  ctx.fillStyle = p.cloud;
  for (let i = 0; i < 6; i++) {
    const cx = Math.round(mod(i * 173 - shiftC, W + 140) - 70);
    const cy = 26 + (i % 3) * 17;
    ctx.fillRect(cx, cy, 44 + (i % 2) * 18, 5);
    ctx.fillRect(cx + 10, cy - 4, 22, 4);
    ctx.fillStyle = p.cloudShade;
    ctx.fillRect(cx + 4, cy + 5, 34, 2);
    ctx.fillStyle = p.cloud;
  }

  // Far frosted ridge and small pines.
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.18;
    const y = Math.round(172 + Math.sin(wx * 0.014) * 7 + Math.sin(wx * 0.037) * 3);
    ctx.fillStyle = p.pineFar;
    ctx.fillRect(x, y, 4, H - y);
    ctx.fillStyle = p.snowShade ?? '#c2d6e6';
    ctx.fillRect(x, y, 4, 3);
  }
  const shiftFar = camX * 0.24;
  for (let i = -1; i < W / 46 + 2; i++) {
    const wx = i * 46 - mod(shiftFar, 46);
    const hgt = 24 + mod(i * 7 + 3, 3) * 6;
    pine(ctx, wx + 18, 184, hgt, p.pineMid, p.pineMidShade, p.snow, p.snowShade);
  }

  // Mid pine band with snow ground.
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.36;
    const y = Math.round(196 + Math.sin(wx * 0.02 + 1.2) * 5);
    ctx.fillStyle = p.snowShade ?? '#c2d6e6';
    ctx.fillRect(x, y, 4, H - y);
    ctx.fillStyle = p.snow ?? '#eef6fb';
    ctx.fillRect(x, y, 4, 4);
  }
  const shiftMid = camX * 0.42;
  for (let i = -1; i < W / 74 + 2; i++) {
    const wx = i * 74 - mod(shiftMid, 74);
    const hgt = 40 + mod(i * 11 + 1, 3) * 9;
    pine(ctx, wx + 26, 206, hgt, p.pineMid, p.pineMidShade, p.snow, p.snowShade);
  }

  // Near snowdrifts.
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.58;
    const y = Math.round(214 + Math.sin(wx * 0.03 + 2.4) * 3 + Math.sin(wx * 0.08) * 1.5);
    ctx.fillStyle = p.snow ?? '#eef6fb';
    ctx.fillRect(x, y, 4, H - y);
    ctx.fillStyle = p.snowShade ?? '#c2d6e6';
    ctx.fillRect(x, y, 4, 2);
  }
  const shiftNear = camX * 0.66;
  for (let i = -1; i < W / 150 + 2; i++) {
    const wx = i * 150 - mod(shiftNear, 150);
    pine(ctx, wx + 40, 234, 64 + mod(i * 5 + 2, 3) * 8, p.pineNear, p.pineNearShade, p.snow, p.snowShade);
    // Small snow mound at its base.
    ctx.fillStyle = p.snow ?? '#eef6fb';
    ctx.fillRect(wx + 20, 236, 44, 4);
  }
  // Soft light snow over everything.
  snowFlakes(ctx, W, H, time, 46, 26, 14, 'rgba(255, 255, 255, 0.85)', 1);
}

// ============================================================================
// Ice Caverns: dark cave, blue ice walls, hanging icicles, glowing crystals.
// ============================================================================

export function drawCavernBackdrop(ctx, camX, p, W, H, time) {
  // Cave depth bands.
  const bands = [
    [0, 60, p.skyTop],
    [60, 70, p.skyMid],
    [130, 60, p.skyLow],
    [190, H - 190, p.skyGlow]
  ];
  for (const [y, h, color] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, W, h);
  }

  // Rock ceiling with stalactites.
  ctx.fillStyle = '#060d1a';
  ctx.fillRect(0, 0, W, 10);
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.25;
    const drop = 8 + Math.round(Math.abs(Math.sin(wx * 0.045)) * 12 + Math.abs(Math.sin(wx * 0.12)) * 6);
    ctx.fillStyle = '#081222';
    ctx.fillRect(x, 0, 4, drop);
    ctx.fillStyle = '#10233f';
    ctx.fillRect(x + 1, drop - 2, 2, 2);
  }

  // Far ice wall columns (parallax 0.3).
  const shiftFar = camX * 0.3;
  for (let i = -1; i < W / 68 + 2; i++) {
    const wx = Math.round(i * 68 - mod(shiftFar, 68));
    const tall = 92 + mod(i * 7 + 2, 4) * 12;
    const top = 24;
    ctx.fillStyle = p.iceFar;
    ctx.fillRect(wx, top, 46, tall + 60);
    ctx.fillStyle = p.iceFarShade;
    ctx.fillRect(wx + 34, top, 12, tall + 60);
    ctx.fillStyle = p.iceMid;
    ctx.fillRect(wx + 6, top + 10, 4, tall - 10);
    ctx.fillRect(wx + 18, top + 26, 5, tall - 30);
    // Facet chips.
    ctx.fillStyle = p.iceNear;
    ctx.fillRect(wx + 12, top + 40, 6, 3);
    ctx.fillRect(wx + 24, top + 70, 7, 3);
    ctx.fillRect(wx + 8, top + 96, 5, 3);
  }

  // Hanging icicles on the cave roof line (world-anchored look).
  const shiftIce = camX * 0.45;
  for (let i = -1; i < W / 34 + 2; i++) {
    const wx = Math.round(i * 34 - mod(shiftIce, 34));
    const len = 10 + mod(i * 13 + 5, 4) * 5;
    ctx.fillStyle = p.iceNear;
    ctx.fillRect(wx, 12, 6, 4);
    ctx.fillRect(wx + 1, 16, 4, Math.round(len * 0.6));
    ctx.fillRect(wx + 2, 16 + Math.round(len * 0.6), 2, Math.round(len * 0.4));
    ctx.fillStyle = p.crystalA ?? '#6fe0ff';
    ctx.fillRect(wx + 1, 14, 2, 4);
  }

  // Mid ice pillars (parallax 0.55) with glowing crystal clusters.
  const shiftMid = camX * 0.55;
  for (let i = -1; i < W / 116 + 2; i++) {
    const wx = Math.round(i * 116 - mod(shiftMid, 116));
    const colH = 118 + mod(i * 5 + 1, 3) * 14;
    const top = 196 - colH;
    ctx.fillStyle = p.iceMidShade;
    ctx.fillRect(wx + 10, top, 42, colH);
    ctx.fillStyle = p.iceMid;
    ctx.fillRect(wx + 14, top, 30, colH);
    ctx.fillStyle = p.iceNear;
    ctx.fillRect(wx + 14, top, 6, colH);
    ctx.fillRect(wx + 16, top - 6, 26, 6);
    ctx.fillRect(wx + 22, top - 11, 14, 6);
    ctx.fillStyle = p.iceNearShade;
    ctx.fillRect(wx + 38, top + 8, 5, colH - 8);
    // Crystal cluster growing from the pillar side.
    const glow = 0.55 + 0.45 * Math.sin(time * 2.4 + i * 1.8);
    const ccx = wx + 14;
    const ccy = top + 34;
    ctx.save();
    ctx.globalAlpha = 0.16 + glow * 0.14;
    pxCircle(ctx, ccx, ccy, 20 + Math.round(glow * 3), i % 2 ? p.crystalB ?? '#b89bff' : p.crystalA ?? '#6fe0ff', 3);
    ctx.restore();
    // Spires.
    const colA = i % 2 ? p.crystalB ?? '#b89bff' : p.crystalC ?? '#7ff0d0';
    const colB = i % 2 ? p.crystalA ?? '#6fe0ff' : p.crystalB ?? '#b89bff';
    ctx.fillStyle = colA;
    ctx.fillRect(ccx - 3, ccy - 4, 5, 16);
    ctx.fillStyle = colB;
    ctx.fillRect(ccx + 3, ccy - 10, 5, 22);
    ctx.fillRect(ccx - 8, ccy + 2, 4, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ccx + 4, ccy - 8, 2, 5);
    ctx.fillRect(ccx - 2, ccy - 2, 2, 4);
  }

  // Cave floor mist and blue under-glow.
  for (let x = 0; x < W; x += 8) {
    const wx = x + camX * 0.7;
    const wave = Math.round(Math.sin(wx * 0.02 + time * 0.7) * 3);
    ctx.fillStyle = 'rgba(111, 200, 248, 0.10)';
    ctx.fillRect(x, 196 + wave, 8, 22);
  }
  // Drifting ice motes.
  ctx.fillStyle = 'rgba(191, 232, 255, 0.55)';
  for (let i = 0; i < 22; i++) {
    const sx = mod(i * 131 - camX * 0.5 + Math.sin(time * 0.6 + i) * 10, W);
    const sy = 60 + mod(i * 47 + time * 9, 150);
    ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
  }
}

// ============================================================================
// Blizzard Pass: storm sky, snowy ridges, frozen waterfalls, narrow ledges,
// heavy wind-driven snow.
// ============================================================================

export function drawBlizzardBackdrop(ctx, camX, p, W, H, time) {
  // Storm clouds / sky bands.
  const bands = [
    [0, 46, p.skyTop],
    [46, 62, p.skyMid],
    [108, 58, p.skyLow],
    [166, H - 166, p.skyGlow]
  ];
  for (const [y, h, color] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, W, h);
  }
  // Rolling storm cloud bank along the top.
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.06 + time * 22;
    const y = Math.round(20 + Math.sin(wx * 0.024) * 6 + Math.sin(wx * 0.06 + 1) * 3);
    ctx.fillStyle = p.cloudShade ?? '#9fb6cc';
    ctx.fillRect(x, 0, 4, y + 6);
    ctx.fillStyle = p.cloud ?? '#c6d8e6';
    ctx.fillRect(x, 0, 4, Math.max(0, y - 4));
  }

  // Far mountain range with snow caps.
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.14;
    const peak = 118 + Math.sin(wx * 0.012 + 0.5) * 24 + Math.sin(wx * 0.03) * 10 + Math.abs(Math.sin(wx * 0.07)) * 8;
    const y = Math.round(peak);
    ctx.fillStyle = p.mountFar ?? '#5c7590';
    ctx.fillRect(x, y, 4, H - y);
    ctx.fillStyle = p.snowCap ?? '#e8f2fa';
    if (y < 140) ctx.fillRect(x, y, 4, 5);
    ctx.fillStyle = p.mountFarShade ?? '#455c76';
    if (y >= 140) ctx.fillRect(x, y, 4, 3);
  }

  // Frozen waterfall: a bright ice fall spilling down a far cliff, anchored in
  // world space (parallax 0.3) so it scrolls past as you travel.
  const shiftW = camX * 0.3;
  const perW = 300;
  for (let i = -1; i < W / perW + 2; i++) {
    const wx = Math.round(i * perW - mod(shiftW, perW));
    const fx = wx + 96;
    // Cliff block behind the fall.
    ctx.fillStyle = p.mountMidShade ?? '#2c435e';
    ctx.fillRect(fx - 34, 118, 116, 96);
    ctx.fillStyle = p.mountMid ?? '#3c5876';
    ctx.fillRect(fx - 34, 118, 116, 6);
    ctx.fillStyle = p.snowCap ?? '#e8f2fa';
    ctx.fillRect(fx - 30, 118, 108, 4);
    // Frozen ice sheet down the cliff face.
    ctx.fillStyle = p.waterfallDark ?? '#3f7fb0';
    ctx.fillRect(fx, 122, 34, 92);
    ctx.fillStyle = p.waterfall ?? '#9fdcff';
    ctx.fillRect(fx + 2, 122, 30, 92);
    // Shimmering frozen streaks.
    for (let k = 0; k < 5; k++) {
      const sx = fx + 4 + k * 6;
      const len = 28 + ((k * 17) % 40);
      const yo = (k * 23) % 56;
      ctx.fillStyle = p.waterfallLight ?? '#eafcff';
      ctx.fillRect(sx, 124 + yo, 2, len);
      const drift = Math.round(Math.sin(time * 1.6 + k * 1.3) * 2);
      ctx.fillRect(sx + 1, 128 + yo + drift, 1, 8);
    }
    // Frozen splash mound at the base.
    ctx.fillStyle = p.waterfallDark ?? '#3f7fb0';
    ctx.fillRect(fx - 8, 208, 50, 8);
    ctx.fillStyle = p.waterfall ?? '#9fdcff';
    ctx.fillRect(fx - 4, 206, 42, 6);
    ctx.fillRect(fx + 6, 200, 8, 6);
    ctx.fillRect(fx + 22, 202, 6, 5);
    ctx.fillStyle = p.waterfallLight ?? '#eafcff';
    ctx.fillRect(fx + 8, 200, 4, 2);
    ctx.fillRect(fx, 206, 10, 2);
  }

  // Mid snow ridges and narrow rock ledges.
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.42;
    const y = Math.round(198 + Math.sin(wx * 0.024 + 1.7) * 10 + Math.sin(wx * 0.05) * 4);
    ctx.fillStyle = p.mountNear ?? '#28425c';
    ctx.fillRect(x, y, 4, H - y);
    ctx.fillStyle = p.snowCap ?? '#e8f2fa';
    ctx.fillRect(x, y, 4, 3);
    ctx.fillStyle = p.mountNearShade ?? '#1d3147';
    ctx.fillRect(x, y + 3, 4, 4);
  }
  // Narrow pillar ledges sticking out of the snow.
  const shiftL = camX * 0.5;
  for (let i = -1; i < W / 150 + 2; i++) {
    const wx = Math.round(i * 150 - mod(shiftL, 150));
    const lx = wx + 46;
    ctx.fillStyle = p.mountNearShade ?? '#1d3147';
    ctx.fillRect(lx, 176, 54, 6);
    ctx.fillRect(lx + 8, 182, 38, 26);
    ctx.fillRect(lx + 16, 208, 22, 22);
    ctx.fillStyle = p.ledge ?? '#cfe2f0';
    ctx.fillRect(lx, 176, 54, 3);
    ctx.fillStyle = p.snowCap ?? '#e8f2fa';
    ctx.fillRect(lx + 2, 173, 50, 3);
    // Icicles under the ledge.
    ctx.fillStyle = p.waterfall ?? '#9fdcff';
    ctx.fillRect(lx + 6, 182, 4, 10);
    ctx.fillRect(lx + 20, 182, 3, 14);
    ctx.fillRect(lx + 38, 182, 4, 9);
  }

  // Near snow bank.
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.64;
    const y = Math.round(216 + Math.sin(wx * 0.035 + 0.4) * 4);
    ctx.fillStyle = p.snowCap ?? '#e8f2fa';
    ctx.fillRect(x, y, 4, H - y);
    ctx.fillStyle = p.ledge ?? '#cfe2f0';
    ctx.fillRect(x, y, 4, 2);
  }

  // Blowing wind streaks.
  ctx.save();
  for (let i = 0; i < 10; i++) {
    const laneY = 46 + i * 19;
    const len = 34 + (i % 3) * 18;
    const sp = 200 + (i % 4) * 40;
    const sx = mod(i * 151 + time * sp, W + len + 40) - len - 20;
    const wob = Math.round(Math.sin(time * 3 + i * 1.9) * 3);
    ctx.fillStyle = 'rgba(238, 248, 255, 0.28)';
    ctx.fillRect(Math.round(sx), laneY + wob, len, 2);
    ctx.fillRect(Math.round(sx) + len - 6, laneY + wob - 2, 4, 2);
  }
  ctx.restore();

  // Heavy snow: many fast diagonal flakes.
  snowFlakes(ctx, W, H, time, 92, 78, 66, 'rgba(255, 255, 255, 0.85)', 1);
  snowFlakes(ctx, W, H, time, 40, 120, 86, 'rgba(238, 248, 255, 0.95)', 2);

  // Driving haze across the whole view.
  ctx.fillStyle = 'rgba(200, 220, 240, 0.10)';
  ctx.fillRect(0, 0, W, H);
}

// ============================================================================
// Glacier Heart: deep ice palace, frozen pillars and arches, frozen windows,
// drifting aurora, glittering frost motes.
// ============================================================================

export function drawGlacierBackdrop(ctx, camX, p, W, H, time) {
  // Deep blue palace depth bands.
  const bands = [
    [0, 40, p.skyTop],
    [40, 60, p.skyMid],
    [100, 60, p.skyLow],
    [160, H - 160, p.skyGlow]
  ];
  for (const [y, h, color] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, W, h);
  }

  // Aurora ribbons drifting across the upper hall.
  ctx.save();
  const auroraCols = [p.auroraA ?? '#5cf0c0', p.auroraB ?? '#7fb6ff', p.auroraC ?? '#c39bff'];
  for (let band = 0; band < 3; band++) {
    ctx.globalAlpha = 0.30 - band * 0.07;
    ctx.fillStyle = auroraCols[band];
    for (let x = 0; x < W; x += 6) {
      const wx = x + camX * 0.08;
      const y = 16 + band * 12 + Math.round(Math.sin(wx * 0.026 + time * 1.4 + band * 1.5) * 9 + Math.sin(wx * 0.06 - time * 0.9) * 4);
      ctx.fillRect(x, y, 6, 6 + band * 2);
    }
    ctx.globalAlpha = 0.12;
    for (let x = 0; x < W; x += 6) {
      const wx = x + camX * 0.08;
      const y = 22 + band * 12 + Math.round(Math.sin(wx * 0.026 + time * 1.4 + band * 1.5) * 9 + Math.sin(wx * 0.06 - time * 0.9) * 4);
      ctx.fillRect(x, y, 6, 14);
    }
  }
  ctx.restore();

  // Far palace wall with tall windows (parallax 0.18).
  const shiftFar = camX * 0.18;
  const perWin = 196;
  for (let i = -1; i < W / perWin + 2; i++) {
    const wx = Math.round(i * perWin - mod(shiftFar, perWin));
    // Frozen stained-glass window: pointed arch with colored panes.
    const gx = wx + 62;
    const gy = 44;
    const gw = 52;
    const gh = 92;
    ctx.fillStyle = p.pillarDark ?? '#1c3a60';
    ctx.fillRect(gx - 5, gy - 6, gw + 10, gh + 12);
    ctx.fillStyle = p.pillarBody ?? '#3f6fa6';
    ctx.fillRect(gx - 3, gy - 4, gw + 6, gh + 8);
    // Pointed arch top.
    for (let k = 0; k < 16; k++) {
      const inset = Math.abs(k - 8) * 2 + (k < 8 ? 0 : 0);
      ctx.fillStyle = p.pillarBody ?? '#3f6fa6';
      ctx.fillRect(gx - 3 + Math.round(inset) - 10 + 10, gy - 20 + k, gw + 6 - Math.round(inset) * 2, 1);
    }
    // Glass panes.
    const paneCols = [p.crystalA ?? '#8ff0ff', p.auroraB ?? '#7fb6ff', p.crystalB ?? '#b89bff', p.crystalC ?? '#7ff0d0'];
    for (let ry = 0; ry < 5; ry++) {
      for (let rx = 0; rx < 4; rx++) {
        ctx.fillStyle = paneCols[(rx + ry * 2 + i) % paneCols.length];
        ctx.globalAlpha = 0.55 + 0.2 * Math.sin(time * 1.5 + rx + ry + i);
        ctx.fillRect(gx + 2 + rx * 12, gy + 4 + ry * 16, 10, 14);
      }
    }
    ctx.globalAlpha = 1;
    // Tracery.
    ctx.fillStyle = p.pillarDark ?? '#1c3a60';
    for (let rx = 0; rx <= 4; rx++) ctx.fillRect(gx - 1 + rx * 12 + 2, gy - 2, 2, gh + 4);
    for (let ry = 0; ry <= 5; ry++) ctx.fillRect(gx - 1, gy + 2 + ry * 16, gw + 2, 2);
    // Sill glint.
    ctx.fillStyle = p.pillarLight ?? '#d6f0ff';
    ctx.fillRect(gx - 8, gy + gh + 4, gw + 16, 3);
  }

  // Row of frozen pillars (parallax 0.4), each with a glowing crystal lamp.
  const shiftP = camX * 0.4;
  const perP = 152;
  for (let i = -1; i < W / perP + 2; i++) {
    const wx = Math.round(i * perP - mod(shiftP, perP));
    const pxp = wx + 40;
    const top = 62;
    const ph = 152;
    ctx.fillStyle = p.pillarDark ?? '#1c3a60';
    ctx.fillRect(pxp, top, 24, ph);
    ctx.fillStyle = p.pillarBody ?? '#3f6fa6';
    ctx.fillRect(pxp + 2, top + 2, 18, ph - 4);
    ctx.fillStyle = p.pillarLight ?? '#d6f0ff';
    ctx.fillRect(pxp + 3, top + 2, 3, ph - 4);
    ctx.fillStyle = p.pillarDark ?? '#1c3a60';
    for (let fy = top + 22; fy < top + ph - 12; fy += 26) ctx.fillRect(pxp + 10, fy, 3, 16);
    // Capital and base.
    ctx.fillStyle = p.pillarBody ?? '#3f6fa6';
    ctx.fillRect(pxp - 5, top - 5, 34, 8);
    ctx.fillRect(pxp - 5, top + ph - 4, 34, 8);
    ctx.fillStyle = p.pillarLight ?? '#d6f0ff';
    ctx.fillRect(pxp - 5, top - 5, 34, 2);
    ctx.fillRect(pxp - 5, top + ph - 4, 34, 2);
    // Crystal sconce facing the camera.
    const glow = 0.5 + 0.5 * Math.sin(time * 2.2 + i * 1.7);
    const cx = pxp + 12;
    const cy = top + 26;
    ctx.save();
    ctx.globalAlpha = 0.14 + glow * 0.14;
    pxCircle(ctx, cx, cy, 18 + Math.round(glow * 3), p.crystalA ?? '#8ff0ff', 3);
    ctx.restore();
    ctx.fillStyle = p.pillarLight ?? '#d6f0ff';
    ctx.fillRect(cx - 4, cy - 6, 8, 12);
    ctx.fillRect(cx - 2, cy - 10, 4, 5);
    ctx.fillStyle = p.crystalA ?? '#8ff0ff';
    ctx.fillRect(cx - 2, cy - 4, 4, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 2, cy - 6, 2, 4);
  }

  // Glossy ice floor sheen along the bottom of the view.
  ctx.fillStyle = 'rgba(191, 232, 255, 0.14)';
  ctx.fillRect(0, 200, W, H - 200);
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.6;
    const y = Math.round(224 + Math.sin(wx * 0.03) * 2);
    ctx.fillStyle = p.tileTop ?? '#eaf8ff';
    ctx.fillRect(x, y, 4, 1);
  }

  // Slow glittering frost motes.
  for (let i = 0; i < 30; i++) {
    const sx = mod(i * 127 - camX * 0.3 + Math.sin(time * 0.5 + i * 2.1) * 16, W);
    const sy = 50 + mod(i * 41 + time * 6, 170);
    const tw = Math.floor(time * 3 + i) % 3 === 0;
    ctx.fillStyle = tw ? 'rgba(255, 255, 255, 0.85)' : 'rgba(191, 232, 255, 0.5)';
    ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
  }
}
