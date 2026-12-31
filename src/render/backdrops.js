// Theme backdrops for the World 1 levels (Step 8A). Each level picks one with
// `backdrop` in its JSON:
//   dunes    the original Dunes Dojo look (drawn by the renderer)
//   canyon   Red Rock Canyon: orange rock walls, arches, dry riverbeds,
//            wooden scaffolds, heat haze
//   ashfall  Ashfall Ridge: dark rock, smoky orange sky, glowing cracks,
//            steam plumes, falling ash
//   volcano  Volcano Core: black basalt cave, lava rivers and falls, glow from
//            below, rising embers
// Colors come from the level palette (merged over the default palette).

function mod(n, m) {
  return ((n % m) + m) % m;
}

// ---------- Red Rock Canyon ----------

export function drawCanyonBackdrop(ctx, camX, p, W, H, time) {
  // Hot sky bands.
  ctx.fillStyle = p.canyonSkyTop;
  ctx.fillRect(0, 0, W, 84);
  ctx.fillStyle = p.canyonSkyMid;
  ctx.fillRect(0, 84, W, 62);
  ctx.fillStyle = p.canyonSkyLow;
  ctx.fillRect(0, 146, W, 48);
  ctx.fillStyle = p.canyonGlow;
  ctx.fillRect(0, 194, W, H - 194);

  // Pale hot sun.
  const sunX = Math.round(368 - camX * 0.02);
  ctx.fillStyle = p.canyonSunRing;
  ctx.beginPath();
  ctx.arc(sunX, 58, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.canyonSun;
  ctx.beginPath();
  ctx.arc(sunX, 58, 23, 0, Math.PI * 2);
  ctx.fill();

  // Far mesa walls.
  const farShift = camX * 0.16;
  const farSpacing = 150;
  const first = Math.floor((farShift - 120) / farSpacing);
  const last = Math.ceil((farShift + W + 120) / farSpacing);
  for (let i = first; i <= last; i++) {
    const k = mod(i, 4);
    const w = [86, 58, 110, 70][k];
    const top = [108, 124, 96, 132][k];
    const x = Math.round(i * farSpacing - farShift + [0, 92, 40, 104][k]);
    ctx.fillStyle = p.rockFar;
    ctx.fillRect(x, top, w, H - top);
    ctx.fillStyle = p.rockFarShade;
    for (let y = top + 12; y < H; y += 16) ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = p.rockFarShade;
    ctx.fillRect(x + Math.floor(w * 0.62), top + 8, 6, H - top - 8);
    // Flat mesa cap.
    ctx.fillStyle = p.rockFar;
    ctx.fillRect(x - 6, top, w + 12, 6);
    ctx.fillStyle = p.strataLight;
    ctx.fillRect(x - 6, top, w + 12, 2);
  }

  // Rock arches in the middle distance.
  const archShift = camX * 0.34;
  const archSpacing = 300;
  const aFirst = Math.floor((archShift - 160) / archSpacing);
  const aLast = Math.ceil((archShift + W + 160) / archSpacing);
  for (let i = aFirst; i <= aLast; i++) {
    const x = Math.round(i * archSpacing - archShift + [0, 150][mod(i, 2)]);
    drawRockArch(ctx, p, x, 132, 132, 92);
  }

  // Dry riverbed floor band.
  ctx.fillStyle = p.riverbed;
  ctx.fillRect(0, 212, W, H - 212);
  ctx.fillStyle = p.riverbedShade;
  ctx.fillRect(0, 212, W, 3);
  ctx.fillStyle = p.riverbedShade;
  for (let i = 0; i < 14; i++) {
    const x = Math.round(mod(i * 71 - camX * 0.5, W + 40) - 20);
    const y = 224 + (i * 13) % 38;
    ctx.fillRect(x, y, 14 + (i % 3) * 6, 2);
  }
  ctx.fillStyle = p.strataLight;
  for (let i = 0; i < 10; i++) {
    const x = Math.round(mod(i * 97 + 23 - camX * 0.5, W + 40) - 20);
    const y = 220 + (i * 17) % 44;
    ctx.fillRect(x, y, 5, 2);
  }

  // Wooden scaffolds in front of the riverbed.
  const scShift = camX * 0.58;
  const scSpacing = 230;
  const sFirst = Math.floor((scShift - 80) / scSpacing);
  const sLast = Math.ceil((scShift + W + 80) / scSpacing);
  for (let i = sFirst; i <= sLast; i++) {
    const x = Math.round(i * scSpacing - scShift + [20, 120][mod(i, 2)]);
    drawScaffold(ctx, p, x, 164 + [0, 14][mod(i, 3)]);
  }

  // Heat haze: wavering pale bands near the horizon.
  ctx.save();
  for (let band = 0; band < 3; band++) {
    const baseY = 156 + band * 12;
    ctx.fillStyle = band % 2 === 0 ? p.haze : p.hazeSoft;
    for (let x = -8; x < W + 8; x += 24) {
      const wobble = Math.round(Math.sin(time * 2.3 + (x + band * 40) * 0.05 + camX * 0.01) * 2.2);
      ctx.fillRect(x, baseY + wobble + band * 2, 16, 4);
    }
  }
  ctx.restore();
}

function drawRockArch(ctx, p, x, y, w, h) {
  const leg = 22;
  // Two pillars.
  for (const px of [x, x + w - leg]) {
    ctx.fillStyle = p.archBody;
    ctx.fillRect(px, y + 18, leg, h - 18);
    ctx.fillStyle = p.archLight;
    ctx.fillRect(px, y + 18, 4, h - 18);
    ctx.fillStyle = p.archShade;
    ctx.fillRect(px + leg - 5, y + 22, 5, h - 22);
    for (let ly = y + 36; ly < y + h; ly += 14) ctx.fillRect(px + 5, ly, leg - 10, 1);
  }
  // Curved cap: three stepped slabs over the opening.
  const slabs = [
    [x - 8, y + 2, w + 16, 16],
    [x + 10, y + 16, w - 20, 14],
    [x + 4, y + 18, 16, 14],
    [x + w - 20, y + 18, 16, 14]
  ];
  for (const [sx, sy, sw, sh] of slabs) {
    ctx.fillStyle = p.archBody;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = p.archLight;
    ctx.fillRect(sx, sy, sw, 3);
    ctx.fillStyle = p.archShade;
    ctx.fillRect(sx, sy + sh - 2, sw, 2);
  }
  ctx.fillStyle = p.archShade;
  ctx.fillRect(x + 30, y + 6, w - 76, 3);
  ctx.fillRect(x + 26, y + 22, 3, 10);
  ctx.fillRect(x + w - 28, y + 22, 3, 10);
}

function drawScaffold(ctx, p, x, topY) {
  const baseY = 214;
  ctx.fillStyle = p.scaffold;
  ctx.fillRect(x, topY, 5, baseY - topY);
  ctx.fillRect(x + 62, topY, 5, baseY - topY);
  ctx.fillRect(x, topY, 67, 5);
  ctx.fillRect(x, topY + 26, 67, 4);
  ctx.fillStyle = p.scaffoldDark;
  ctx.fillRect(x + 4, topY + 4, 2, baseY - topY - 4);
  ctx.fillRect(x + 66, topY + 4, 1, baseY - topY - 4);
  ctx.fillRect(x + 4, topY + 29, 59, 1);
  // Cross braces.
  for (let i = 0; i < 10; i++) {
    ctx.fillRect(x + 6 + i * 5, topY + 6 + i * 2, 3, 2);
    ctx.fillRect(x + 55 - i * 5, topY + 6 + i * 2, 3, 2);
  }
}

// ---------- Ashfall Ridge ----------

export function drawAshfallBackdrop(ctx, camX, p, W, H, time) {
  // Smoky orange sky.
  ctx.fillStyle = p.ashSkyTop;
  ctx.fillRect(0, 0, W, 66);
  ctx.fillStyle = p.ashSkyMid;
  ctx.fillRect(0, 66, W, 62);
  ctx.fillStyle = p.ashSkyLow;
  ctx.fillRect(0, 128, W, 50);
  ctx.fillStyle = p.ashGlow;
  ctx.fillRect(0, 178, W, H - 178);

  // Dim sun behind the smoke.
  const sunX = Math.round(118 - camX * 0.015);
  ctx.fillStyle = p.ashSunRing;
  ctx.beginPath();
  ctx.arc(sunX, 62, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.ashSun;
  ctx.beginPath();
  ctx.arc(sunX, 62, 19, 0, Math.PI * 2);
  ctx.fill();

  // Slow smoke clouds.
  for (let i = 0; i < 7; i++) {
    const x = Math.round(mod(i * 97 - camX * 0.08 + time * (4 + (i % 3) * 2), W + 160) - 80);
    const y = 38 + (i * 37) % 120;
    const w = 70 + (i % 3) * 36;
    ctx.fillStyle = i % 2 ? p.smoke : p.smokeLight;
    ctx.fillRect(x, y, w, 10);
    ctx.fillRect(x + 10, y - 6, w - 26, 8);
    ctx.fillRect(x + 22, y + 8, w - 44, 7);
  }

  // Far jagged ridges.
  const farShift = camX * 0.18;
  const farSp = 96;
  for (let i = Math.floor((farShift - 96) / farSp); i <= Math.ceil((farShift + W + 96) / farSp); i++) {
    const x = Math.round(i * farSp - farShift);
    const peak = [128, 146, 116, 138][mod(i, 4)];
    ctx.fillStyle = p.ridgeFar;
    for (let row = 0; row < 14; row++) {
      const half = Math.round((row + 1) * 4.6);
      ctx.fillRect(x + 30 - half, peak + row * 6, half * 2, 6);
    }
    ctx.fillStyle = p.ridgeFarShade;
    ctx.fillRect(x, peak + 84, farSp, H - peak - 84);
  }

  // Near ridges with glowing cracks.
  const nearShift = camX * 0.36;
  const nearSp = 140;
  for (let i = Math.floor((nearShift - 140) / nearSp); i <= Math.ceil((nearShift + W + 140) / nearSp); i++) {
    const x = Math.round(i * nearSp - nearShift);
    const top = [172, 188, 164, 182][mod(i, 4)];
    ctx.fillStyle = p.ridgeNear;
    ctx.fillRect(x, top, nearSp + 2, H - top);
    ctx.fillStyle = p.ridgeNearShade;
    for (let y = top; y < H; y += 14) ctx.fillRect(x, y, nearSp + 2, 2);
    // Glowing crack zig-zag.
    const pulse = 0.55 + 0.45 * Math.sin(time * 2.6 + i * 1.7);
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.fillStyle = p.crack;
    let cx = x + 40 + (mod(i, 3) * 26);
    let cy = top + 6;
    for (let s = 0; s < 12 && cy < 240; s++) {
      ctx.fillRect(cx, cy, 3, 6);
      cx += s % 2 === 0 ? 4 : -4;
      cy += 6;
    }
    ctx.fillStyle = p.crackGlow;
    ctx.fillRect(x + 40 + (mod(i, 3) * 26) + 1, top + 8, 1, 46);
    ctx.globalAlpha = 1;
  }

  // Background steam plumes.
  for (let i = 0; i < 4; i++) {
    const bx = Math.round(mod(i * 133 + 40 - camX * 0.3, W + 120) - 60);
    const rise = (time * 16 + i * 9) % 44;
    for (let k = 0; k < 4; k++) {
      const yy = 196 - rise - k * 9;
      ctx.globalAlpha = 0.16 + k * 0.05;
      ctx.fillStyle = p.ventSteam;
      const w = 8 + k * 4;
      ctx.fillRect(bx - w / 2 + Math.round(Math.sin(time * 2 + k) * 2), yy, w, 7);
    }
    ctx.globalAlpha = 1;
  }

  // Falling ash weather.
  drawWeather(ctx, 'ash', camX, p, W, H, time);
}

// ---------- Volcano Core ----------

export function drawVolcanoBackdrop(ctx, camX, p, W, H, time) {
  // Dark cave bands.
  ctx.fillStyle = p.caveFar;
  ctx.fillRect(0, 0, W, 76);
  ctx.fillStyle = p.caveFarShade;
  ctx.fillRect(0, 76, W, 80);
  ctx.fillStyle = p.caveNear;
  ctx.fillRect(0, 156, W, 60);
  // Glow from below.
  ctx.fillStyle = p.lavaGlow;
  ctx.fillRect(0, 216, W, H - 216);

  // Hanging basalt teeth from the cave roof.
  const roofShift = camX * 0.2;
  const roofSp = 64;
  for (let i = Math.floor((roofShift - 64) / roofSp); i <= Math.ceil((roofShift + W + 64) / roofSp); i++) {
    const x = Math.round(i * roofSp - roofShift);
    const len = [22, 40, 14, 32][mod(i, 4)];
    ctx.fillStyle = p.caveNear;
    for (let row = 0; row < 6; row++) {
      const half = Math.max(2, Math.round((6 - row) * 3.2));
      ctx.fillRect(x + 26 - half, 70 + row * Math.round(len / 6), half * 2, Math.ceil(len / 6) + 1);
    }
  }

  // Lava rivers in the distance (wobbling bright bands pouring down).
  const fallSp = 190;
  const fallShift = camX * 0.3;
  for (let i = Math.floor((fallShift - 190) / fallSp); i <= Math.ceil((fallShift + W + 190) / fallSp); i++) {
    const x = Math.round(i * fallSp - fallShift + [30, 110][mod(i, 2)]);
    const w = 16 + mod(i, 3) * 6;
    ctx.fillStyle = p.lavaFall;
    ctx.fillRect(x, 90, w, 120);
    ctx.fillStyle = p.lava;
    ctx.fillRect(x + 3, 90, Math.max(2, w - 6), 120);
    ctx.fillStyle = p.lavaLight;
    for (let k = 0; k < 6; k++) {
      const yy = 94 + mod(k * 22 + time * 46, 112);
      ctx.fillRect(x + 4 + (k % 2) * 5, yy, 3, 8);
    }
  }

  // Lava lake behind the playfield.
  const lakeY = 204;
  for (let x = 0; x < W; x += 8) {
    const wave = Math.round(Math.sin((x + camX * 0.3) * 0.045 + time * 2.2) * 3 + Math.sin((x - camX * 0.2) * 0.02 + time) * 1.5);
    const top = lakeY + wave;
    ctx.fillStyle = p.lava;
    ctx.fillRect(x, top, 8, H - top);
    ctx.fillStyle = p.lavaLight;
    ctx.fillRect(x, top, 8, 3);
  }
  // Bubbles.
  for (let i = 0; i < 8; i++) {
    const bx = Math.round(mod(i * 67 - camX * 0.3 + 20, W + 20) - 10);
    const ph = (time * 0.7 + i * 0.37) % 1;
    const by = lakeY + 8 + (i % 3) * 8;
    ctx.globalAlpha = 1 - ph * 0.6;
    ctx.fillStyle = p.lavaLight;
    ctx.fillRect(bx, by - Math.round(ph * 6), 4 + Math.round(ph * 4), 3);
    ctx.globalAlpha = 1;
  }

  // Near cave rocks poking up from the lava.
  const nearShift = camX * 0.5;
  const nearSp = 210;
  for (let i = Math.floor((nearShift - 210) / nearSp); i <= Math.ceil((nearShift + W + 210) / nearSp); i++) {
    const x = Math.round(i * nearSp - nearShift);
    ctx.fillStyle = p.caveNearShade;
    ctx.fillRect(x, 218, 74, H - 218);
    ctx.fillRect(x + 10, 208, 46, 12);
    ctx.fillRect(x + 20, 200, 24, 10);
    ctx.fillStyle = p.caveNear;
    ctx.fillRect(x, 218, 74, 3);
    ctx.fillRect(x + 10, 208, 46, 2);
  }

  // Rising embers weather.
  drawWeather(ctx, 'embers', camX, p, W, H, time);

  // Pulsing heat glow from below.
  const glow = 0.10 + 0.05 * Math.sin(time * 3.1);
  ctx.fillStyle = `rgba(255, 110, 40, ${glow.toFixed(3)})`;
  ctx.fillRect(0, 150, W, H - 150);
}

// ---------- shared weather and heat-haze zones ----------

export function drawWeather(ctx, kind, camX, p, W, H, time) {
  if (kind === 'ash') {
    for (let i = 0; i < 42; i++) {
      const speed = 16 + (i % 5) * 5;
      const x = Math.round(mod(i * 97 + Math.sin(time * 0.9 + i) * 16 - camX * 0.4 - time * (8 + (i % 3) * 4), W + 40) - 20);
      const y = Math.round(mod(i * 53 + time * speed, H + 12) - 6);
      ctx.fillStyle = i % 3 === 0 ? p.ashLight : p.ash;
      ctx.fillRect(x, y, 2, 2);
      if (i % 7 === 0) ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  } else if (kind === 'embers') {
    for (let i = 0; i < 30; i++) {
      const speed = 24 + (i % 4) * 10;
      const x = Math.round(mod(i * 89 + Math.sin(time * 1.4 + i * 1.3) * 14 - camX * 0.5, W + 24) - 12);
      const y = Math.round(H + 14 - mod(i * 61 + time * speed, H + 30));
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 6 + i);
      ctx.fillStyle = i % 2 === 0 ? p.emberA : p.emberB;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

// World-space heat haze shimmer drawn over a heat-haze hazard zone.
export function drawHeatHazeZone(ctx, box, time, p) {
  const x = Math.round(box.x);
  const y = Math.round(box.y);
  const w = Math.round(box.w);
  const h = Math.round(box.h);
  ctx.save();
  ctx.fillStyle = p.hazeSoft;
  ctx.fillRect(x, y, w, h);
  const rows = Math.max(3, Math.floor(h / 14));
  for (let r = 0; r < rows; r++) {
    const baseY = y + 6 + r * (h / rows) + Math.round(Math.sin(time * 2.4 + r * 1.1) * 2);
    ctx.fillStyle = p.haze;
    for (let sx = 0; sx < w; sx += 18) {
      if ((sx / 18 + r) % 2 === 0) continue;
      const wobble = Math.round(Math.sin(time * 3 + (sx + r * 20) * 0.08) * 2);
      ctx.fillRect(x + sx, baseY + wobble, 12, 3);
    }
  }
  ctx.restore();
}
