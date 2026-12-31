// Step 8C: parallax backdrops for the four World 3 levels.
//   city       City Streets      - dusk sky, brick buildings, lit windows, neon signs, street lamps
//   factory    Factory           - steel beams, conveyor belts, pipes, steam bursts, warning lights
//   chemplant  Chemical Plant    - storage tanks, leaking pipes, sludge pools, warning signs, glow
//   toxicdump  Toxic Waste Dump  - sludge rivers, ruined machines, smog sky, broken tanks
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

function bands(ctx, W, H, list) {
  for (const [y, h, color] of list) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, W, h);
  }
}

// ============================================================================
// City Streets: dusk sky, brick buildings with lit windows, neon signs,
// traffic lights, trash cans, street lamps, rooftops.
// ============================================================================

export function drawCityBackdrop(ctx, camX, p, W, H, time) {
  bands(ctx, W, H, [
    [0, 46, p.skyTop],
    [46, 54, p.skyMid],
    [100, 50, p.skyLow],
    [150, H - 150, p.skyGlow]
  ]);
  // Low dusk sun and warm horizon glow.
  pxCircle(ctx, 356 - Math.round(camX * 0.02), 158, 34, 'rgba(255, 190, 120, 0.25)', 4);
  pxCircle(ctx, 356 - Math.round(camX * 0.02), 158, 22, p.sun ?? '#ffd8a0', 3);
  // First stars in the upper sky.
  for (let i = 0; i < 16; i++) {
    const sx = mod(i * 73 - camX * 0.04, W);
    const sy = 8 + mod(i * 29, 52);
    const tw = Math.floor(time * 2 + i) % 4 === 0;
    ctx.fillStyle = tw ? '#ffffff' : '#cfd8ff';
    ctx.fillRect(Math.round(sx), sy, 1 + (i % 2), 1 + (i % 2));
  }

  // Far skyline (parallax 0.16): tall towers with lit windows.
  const shiftFar = camX * 0.16;
  const perFar = 86;
  for (let i = -1; i < W / perFar + 2; i++) {
    const bx = Math.round(i * perFar - mod(shiftFar, perFar));
    const bw = 52 + mod(i * 13 + 5, 3) * 10;
    const top = 96 + mod(i * 7 + 2, 4) * 14;
    ctx.fillStyle = p.buildingFar ?? '#2a2448';
    ctx.fillRect(bx, top, bw, H - top);
    ctx.fillStyle = p.buildingFarDark ?? '#1e1a36';
    ctx.fillRect(bx + bw - 8, top, 8, H - top);
    // Roof antenna or tank.
    ctx.fillRect(bx + 10, top - 8, 2, 8);
    // Lit windows.
    for (let wy = top + 8; wy < 190; wy += 11) {
      for (let wx = bx + 6; wx < bx + bw - 10; wx += 9) {
        const k = (wx * 7 + wy * 13 + i * 5) % 11;
        if (k < 5) {
          ctx.fillStyle = k < 2 ? (p.windowA ?? '#ffe28a') : (p.windowB ?? '#ffb86a');
          ctx.fillRect(wx, wy, 4, 5);
        } else if (k === 7) {
          ctx.fillStyle = p.windowC ?? '#7fe8ff';
          ctx.fillRect(wx, wy, 4, 5);
        }
      }
    }
  }

  // Mid brick buildings (parallax 0.36): brick, lit windows, neon signs.
  const shiftMid = camX * 0.36;
  const perMid = 152;
  const neonCols = [p.neonA ?? '#ff5bd1', p.neonB ?? '#39e8ff', p.neonC ?? '#ffe66b'];
  for (let i = -1; i < W / perMid + 2; i++) {
    const bx = Math.round(i * perMid - mod(shiftMid, perMid));
    const bw = 104 + mod(i * 5 + 1, 3) * 10;
    const top = 112 + mod(i * 11 + 3, 3) * 16;
    // Brick wall.
    ctx.fillStyle = p.buildingMid ?? '#5c3040';
    ctx.fillRect(bx, top, bw, H - top);
    // Brick seams.
    ctx.fillStyle = p.buildingMidDark ?? '#42222f';
    for (let sy = top + 10; sy < H; sy += 14) {
      ctx.fillRect(bx, sy, bw, 2);
      for (let sx = bx + ((sy / 14) % 2 ? 12 : 4); sx < bx + bw - 6; sx += 22) {
        ctx.fillRect(sx, sy - 10, 2, 10);
      }
    }
    // Roof parapet and water tank.
    ctx.fillStyle = p.buildingMidLight ?? '#75435a';
    ctx.fillRect(bx - 4, top - 6, bw + 8, 8);
    ctx.fillStyle = p.buildingMidDark ?? '#42222f';
    ctx.fillRect(bx + 14, top - 24, 26, 18);
    ctx.fillRect(bx + 18, top - 30, 18, 6);
    ctx.fillRect(bx + 16, top - 6, 2, 8);
    ctx.fillRect(bx + 36, top - 6, 2, 8);
    // Windows: some lit, some dark, a few air conditioners.
    for (let wy = top + 16; wy < 200; wy += 28) {
      for (let wx = bx + 10; wx < bx + bw - 22; wx += 24) {
        const k = (wx * 3 + wy * 7 + i * 3) % 9;
        const lit = k < 4;
        ctx.fillStyle = '#1c1426';
        ctx.fillRect(wx - 2, wy - 2, 20, 22);
        ctx.fillStyle = lit ? (k === 0 ? (p.windowC ?? '#7fe8ff') : (p.windowA ?? '#ffe28a')) : (p.glassDark ?? '#2f3a5c');
        ctx.fillRect(wx, wy, 16, 18);
        if (lit) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillRect(wx + 2, wy + 2, 4, 6);
          ctx.fillStyle = p.buildingMidDark ?? '#42222f';
          ctx.fillRect(wx + 7, wy, 2, 18);
          ctx.fillRect(wx, wy + 8, 16, 2);
        }
      }
    }
    // Neon sign on the roof edge or wall (flickers softly).
    const ncol = neonCols[mod(i, neonCols.length)];
    const nx = bx + bw - 44;
    const ny = top + 12;
    const flicker = Math.floor(time * 9 + i * 2) % 13 !== 0;
    if (flicker) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = ncol;
      ctx.fillRect(nx - 5, ny - 5, 38, 24);
      ctx.restore();
      ctx.fillStyle = '#141020';
      ctx.fillRect(nx - 2, ny - 2, 32, 18);
      ctx.fillStyle = ncol;
      ctx.fillRect(nx, ny, 28, 2);
      ctx.fillRect(nx, ny + 12, 28, 2);
      ctx.fillRect(nx, ny, 2, 14);
      ctx.fillRect(nx + 26, ny, 2, 14);
      // Simple glowing symbol (bar or zigzag).
      ctx.fillStyle = '#fff6cf';
      if (i % 2 === 0) {
        ctx.fillRect(nx + 5, ny + 5, 18, 3);
        ctx.fillRect(nx + 11, ny + 3, 6, 8);
      } else {
        ctx.fillRect(nx + 6, ny + 4, 4, 4);
        ctx.fillRect(nx + 11, ny + 8, 4, 4);
        ctx.fillRect(nx + 16, ny + 4, 4, 4);
      }
    }
    // Fire escape ladder on some buildings.
    if (i % 2 === 0) {
      ctx.fillStyle = '#1c1426';
      ctx.fillRect(bx + 6, top + 40, 2, 80);
      ctx.fillRect(bx + 16, top + 40, 2, 80);
      for (let ly = top + 44; ly < top + 118; ly += 8) ctx.fillRect(bx + 6, ly, 12, 2);
    }
  }

  // Street level strip (parallax 0.58): lamps, traffic lights, trash cans.
  const shiftSt = camX * 0.58;
  const perSt = 124;
  for (let i = -1; i < W / perSt + 2; i++) {
    const sx = Math.round(i * perSt - mod(shiftSt, perSt));
    const base = 214;
    if (i % 2 === 0) {
      // Street lamp with warm halo.
      ctx.fillStyle = '#141020';
      ctx.fillRect(sx + 9, 150, 3, base - 150);
      ctx.fillRect(sx + 9, 148, 18, 3);
      ctx.fillStyle = '#3a3450';
      ctx.fillRect(sx + 12, 150, 2, base - 152);
      const flick = Math.floor(time * 3 + i) % 9 === 0;
      if (!flick) {
        pxCircle(ctx, sx + 25, 154, 16, 'rgba(255, 214, 130, 0.16)', 4);
        pxCircle(ctx, sx + 25, 154, 8, 'rgba(255, 214, 130, 0.3)', 3);
      }
      ctx.fillStyle = flick ? '#6a5a40' : '#ffe28a';
      ctx.fillRect(sx + 21, 151, 8, 3);
      // Trash can beside the lamp.
      ctx.fillStyle = '#2a2f3c';
      ctx.fillRect(sx + 34, base - 15, 12, 15);
      ctx.fillStyle = '#55627a';
      ctx.fillRect(sx + 35, base - 15, 3, 14);
      ctx.fillStyle = '#8a96a6';
      ctx.fillRect(sx + 33, base - 17, 14, 3);
    } else {
      // Traffic light pole (red / yellow / green).
      ctx.fillStyle = '#141020';
      ctx.fillRect(sx + 20, 138, 3, base - 138);
      ctx.fillRect(sx + 10, 136, 16, 34);
      ctx.fillStyle = '#2a2f3c';
      ctx.fillRect(sx + 11, 137, 14, 32);
      const cyc = Math.floor(time * 0.8 + i) % 3;
      pxCircle(ctx, sx + 18, 143, 3, cyc === 0 ? '#ff5b4a' : '#4a2028', 1);
      pxCircle(ctx, sx + 18, 151, 3, cyc === 1 ? '#ffe14a' : '#4a4020', 1);
      pxCircle(ctx, sx + 18, 159, 3, cyc === 2 ? '#6ff06a' : '#1c3a28', 1);
      // Hydrant next to the pole.
      ctx.fillStyle = '#b03a3a';
      ctx.fillRect(sx + 36, base - 10, 6, 10);
      ctx.fillRect(sx + 34, base - 7, 10, 2);
    }
  }

  // Near rooftop parapet silhouettes along the bottom edge (parallax 0.72).
  const shiftNear = camX * 0.72;
  const perNear = 176;
  for (let i = -1; i < W / perNear + 2; i++) {
    const nx = Math.round(i * perNear - mod(shiftNear, perNear));
    const top = 226 + mod(i * 5, 3) * 4;
    ctx.fillStyle = p.rooftopNear ?? '#1a1628';
    ctx.fillRect(nx, top, 132, H - top);
    ctx.fillStyle = p.rooftopEdge ?? '#2c2740';
    ctx.fillRect(nx, top, 132, 3);
    if (i % 2 === 0) {
      // Roof vent and antenna.
      ctx.fillStyle = p.rooftopNear ?? '#1a1628';
      ctx.fillRect(nx + 28, top - 10, 16, 10);
      ctx.fillRect(nx + 90, top - 18, 2, 18);
      ctx.fillRect(nx + 86, top - 14, 10, 2);
    }
  }
}

// ============================================================================
// Factory: steel beams, conveyor belts, pipes, steam bursts, hazard stripes,
// gray metal with orange warning lights.
// ============================================================================

export function drawFactoryBackdrop(ctx, camX, p, W, H, time) {
  bands(ctx, W, H, [
    [0, 40, p.steelTop ?? '#20242e'],
    [40, 70, p.steelFar ?? '#343a46'],
    [110, 66, p.steelLow ?? '#444c5a'],
    [176, H - 176, p.steelGlow ?? '#5a6272']
  ]);

  // Steel wall panels with rivets (parallax 0.12).
  const shiftWall = camX * 0.12;
  for (let i = -1; i < W / 96 + 2; i++) {
    const wx = Math.round(i * 96 - mod(shiftWall, 96));
    ctx.fillStyle = p.steelPanel ?? '#3c4452';
    ctx.fillRect(wx + 2, 46, 92, 160);
    ctx.fillStyle = p.steelPanelDark ?? '#2b313c';
    ctx.fillRect(wx + 2, 46, 92, 3);
    ctx.fillRect(wx + 90, 46, 4, 160);
    ctx.fillStyle = p.steelRivet ?? '#7f8a9c';
    for (let ry = 58; ry < 200; ry += 26) {
      ctx.fillRect(wx + 8, ry, 2, 2);
      ctx.fillRect(wx + 84, ry, 2, 2);
      ctx.fillRect(wx + 46, ry + 12, 2, 2);
    }
  }

  // Overhead steel truss with hazard stripes (parallax 0.2).
  const shiftBeam = camX * 0.2;
  ctx.fillStyle = p.steelBeam ?? '#566070';
  for (let i = -1; i < W / 72 + 2; i++) {
    const bx = Math.round(i * 72 - mod(shiftBeam, 72));
    ctx.fillRect(bx, 8, 72, 5);
    ctx.fillRect(bx, 34, 72, 5);
    // Diagonal lattice.
    for (let k = 0; k < 5; k++) {
      ctx.fillRect(bx + k * 14 + 4, 13 + k * 4, 4, 4);
      ctx.fillRect(bx + k * 14 + 8, 13 + (4 - k) * 4, 4, 4);
    }
    ctx.fillRect(bx, 8, 5, 31);
  }
  // Hazard stripe strips along the truss underside.
  ctx.fillStyle = p.warnYellow ?? '#ffb347';
  for (let x = -mod(shiftBeam * 1.3, 16); x < W; x += 16) {
    ctx.fillRect(Math.round(x), 39, 8, 3);
  }
  ctx.fillStyle = p.warnDark ?? '#1c1e26';
  for (let x = -mod(shiftBeam * 1.3, 16) - 8; x < W; x += 16) {
    ctx.fillRect(Math.round(x), 39, 8, 3);
  }

  // Vertical steel columns with hazard base (parallax 0.3).
  const shiftCol = camX * 0.3;
  for (let i = -1; i < W / 196 + 2; i++) {
    const cx = Math.round(i * 196 - mod(shiftCol, 196)) + 24;
    ctx.fillStyle = p.steelBeamDark ?? '#262c36';
    ctx.fillRect(cx, 0, 22, H);
    ctx.fillStyle = p.steelBeam ?? '#566070';
    ctx.fillRect(cx + 2, 0, 18, H);
    ctx.fillStyle = p.steelBeamLight ?? '#7f8a9c';
    ctx.fillRect(cx + 3, 0, 3, H);
    // Gusset plates and rivet rows.
    ctx.fillStyle = p.steelBeamDark ?? '#262c36';
    for (let ry = 26; ry < 210; ry += 22) ctx.fillRect(cx + 8, ry, 3, 8);
    ctx.fillStyle = p.warnYellow ?? '#ffb347';
    for (let sy = 190; sy < 214; sy += 8) {
      ctx.fillRect(cx + 2, sy, 18, 4);
    }
    ctx.fillStyle = p.warnDark ?? '#1c1e26';
    for (let sy = 194; sy < 218; sy += 8) {
      ctx.fillRect(cx + 2, sy, 18, 4);
    }
  }

  // Pipes running across the wall (parallax 0.38) with flanges.
  const shiftPipe = camX * 0.38;
  for (const [py, col, colDark] of [[74, p.pipeA ?? '#8a6a4a', p.pipeADark ?? '#4f3a28'], [86, p.pipeB ?? '#6a7a8c', p.pipeBDark ?? '#3a4654']]) {
    ctx.fillStyle = colDark;
    ctx.fillRect(0, py, W, 9);
    ctx.fillStyle = col;
    ctx.fillRect(0, py + 1, W, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(0, py + 2, W, 2);
    for (let i = -1; i < W / 64 + 2; i++) {
      const fx = Math.round(i * 64 - mod(shiftPipe, 64));
      ctx.fillStyle = colDark;
      ctx.fillRect(fx, py - 2, 8, 13);
      ctx.fillStyle = col;
      ctx.fillRect(fx + 1, py - 1, 6, 11);
    }
  }

  // Background conveyor belts moving boxes (parallax 0.5).
  const shiftBelt = camX * 0.5;
  for (const [by, dir] of [[132, 1], [176, -1]]) {
    ctx.fillStyle = p.beltDark ?? '#181c24';
    ctx.fillRect(0, by, W, 12);
    ctx.fillStyle = p.belt ?? '#3a4250';
    ctx.fillRect(0, by + 1, W, 9);
    // Rollers.
    for (let x = -mod(shiftBelt + time * 40 * dir, 16); x < W + 16; x += 16) {
      ctx.fillStyle = p.beltRoller ?? '#8a96a6';
      ctx.fillRect(Math.round(x), by + 4, 6, 3);
    }
    // Boxes riding the belt.
    const speed = 34 * dir;
    for (let i = -1; i < W / 90 + 2; i++) {
      const bx = mod(i * 90 - shiftBelt + time * speed * 0.5, W + 120) - 60;
      ctx.fillStyle = p.boxBody ?? '#b08048';
      ctx.fillRect(Math.round(bx), by - 11, 18, 11);
      ctx.fillStyle = p.boxLight ?? '#e0b070';
      ctx.fillRect(Math.round(bx) + 1, by - 11, 16, 2);
      ctx.fillStyle = p.boxTape ?? '#f2d9a0';
      ctx.fillRect(Math.round(bx) + 7, by - 11, 3, 11);
    }
    // Support legs.
    for (let x = 20 - mod(shiftBelt, 120); x < W + 120; x += 120) {
      ctx.fillStyle = p.steelBeamDark ?? '#262c36';
      ctx.fillRect(Math.round(x), by + 12, 4, 28);
    }
  }

  // Ambient steam bursts from wall vents (parallax 0.42).
  const shiftVent = camX * 0.42;
  for (let i = -1; i < W / 128 + 2; i++) {
    const vx = Math.round(i * 128 - mod(shiftVent, 128)) + 70;
    ctx.fillStyle = p.steelBeamDark ?? '#262c36';
    ctx.fillRect(vx - 7, 150, 14, 6);
    ctx.fillStyle = p.steelRivet ?? '#7f8a9c';
    ctx.fillRect(vx - 4, 151, 3, 2);
    ctx.fillRect(vx + 1, 151, 3, 2);
    const period = 3.6;
    const ph = (time + i * 1.3) % period;
    if (ph < 1.2) {
      const k = ph / 1.2;
      const n = 5;
      for (let j = 0; j < n; j++) {
        const age = k - j * 0.12;
        if (age <= 0) continue;
        const sy = 150 - age * 46 - j * 2;
        const sx = vx + Math.sin(time * 4 + j * 1.7 + i) * (3 + age * 6);
        const r = Math.round(3 + age * 7);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.5 * (1 - age));
        pxCircle(ctx, Math.round(sx), Math.round(sy), r, p.steam ?? '#dfe8ee', 2);
        ctx.restore();
      }
    }
  }

  // Orange warning lights blinking along the lower wall (parallax 0.56).
  const shiftLamp = camX * 0.56;
  for (let i = -1; i < W / 148 + 2; i++) {
    const lx = Math.round(i * 148 - mod(shiftLamp, 148)) + 46;
    const ly = 112;
    const on = Math.floor(time * 1.6 + i) % 2 === 0;
    ctx.fillStyle = p.steelBeamDark ?? '#262c36';
    ctx.fillRect(lx - 5, ly - 5, 12, 12);
    if (on) {
      pxCircle(ctx, lx + 1, ly + 1, 13, 'rgba(255, 150, 50, 0.18)', 3);
      pxCircle(ctx, lx + 1, ly + 1, 6, 'rgba(255, 150, 50, 0.35)', 2);
    }
    ctx.fillStyle = on ? (p.lampOrange ?? '#ff9a3c') : '#5c3a20';
    ctx.fillRect(lx - 2, ly - 2, 6, 6);
    ctx.fillStyle = on ? '#fff0a8' : '#3a2a1c';
    ctx.fillRect(lx - 1, ly - 1, 2, 2);
  }

  // Machinery silhouettes and floor steam along the bottom.
  const shiftNear = camX * 0.66;
  for (let i = -1; i < W / 164 + 2; i++) {
    const mx = Math.round(i * 164 - mod(shiftNear, 164));
    const top = 204 + mod(i * 3, 2) * 6;
    ctx.fillStyle = p.machineDark ?? '#1e232c';
    ctx.fillRect(mx, top, 84, H - top);
    ctx.fillRect(mx + 12, top - 16, 26, 16);
    ctx.fillRect(mx + 18, top - 24, 14, 8);
    ctx.fillStyle = p.machineLight ?? '#3c4656';
    ctx.fillRect(mx + 4, top + 3, 72, 3);
    // Gauge dial.
    pxCircle(ctx, mx + 60, top + 14, 7, p.machineDark ?? '#1e232c', 2);
    pxCircle(ctx, mx + 60, top + 14, 5, '#d6e0ea', 2);
    ctx.fillStyle = '#ff5b4a';
    ctx.fillRect(mx + 60, top + 10, 2, 5);
    // Hazard strip.
    ctx.fillStyle = p.warnYellow ?? '#ffb347';
    for (let sx = 6; sx < 74; sx += 12) ctx.fillRect(mx + sx, top + 22, 6, 4);
    // Low drifting steam on the floor.
    ctx.save();
    ctx.globalAlpha = 0.18;
    pxCircle(ctx, mx + 96, 226 + Math.round(Math.sin(time * 1.5 + i) * 2), 18, p.steam ?? '#dfe8ee', 4);
    ctx.restore();
  }
}

// ============================================================================
// Chemical Plant: storage tanks, leaking pipes, green sludge pools, warning
// signs, yellow-green glow on the walls.
// ============================================================================

export function drawChemPlantBackdrop(ctx, camX, p, W, H, time) {
  bands(ctx, W, H, [
    [0, 44, p.chemTop ?? '#16241c'],
    [44, 66, p.chemFar ?? '#24382a'],
    [110, 64, p.chemLow ?? '#33492f'],
    [174, H - 174, p.chemGlow ?? '#455c36']
  ]);
  // Big yellow-green glow patches on the walls (pulsing, parallax 0.1).
  const shiftGlow = camX * 0.1;
  for (let i = -1; i < W / 170 + 2; i++) {
    const gx = Math.round(i * 170 - mod(shiftGlow, 170)) + 60;
    const gy = 96 + (i % 2) * 44;
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.4 + i * 1.9);
    const r = 44 + Math.round(pulse * 8);
    ctx.save();
    ctx.globalAlpha = 0.10 + pulse * 0.08;
    pxCircle(ctx, gx, gy, r, p.glow ?? '#b6ff5a', 5);
    ctx.globalAlpha = 0.12 + pulse * 0.1;
    pxCircle(ctx, gx, gy, Math.round(r * 0.55), p.glow ?? '#b6ff5a', 4);
    ctx.restore();
  }

  // Wall panel seams and warning triangle signs (parallax 0.16).
  const shiftWall = camX * 0.16;
  ctx.fillStyle = p.chemPanelDark ?? '#1c2c20';
  for (let x = -mod(shiftWall, 80); x < W; x += 80) ctx.fillRect(Math.round(x), 40, 2, 170);
  for (let i = -1; i < W / 220 + 2; i++) {
    const sx = Math.round(i * 220 - mod(shiftWall, 220)) + 30;
    const sy = 68;
    // Yellow warning sign with a black toxic trefoil dot and border.
    ctx.fillStyle = '#15181a';
    ctx.fillRect(sx - 1, sy - 1, 22, 20);
    ctx.fillStyle = p.warnSign ?? '#ffd23d';
    ctx.fillRect(sx, sy, 20, 18);
    ctx.fillStyle = '#15181a';
    ctx.fillRect(sx + 8, sy + 2, 4, 4);
    ctx.fillRect(sx + 4, sy + 9, 12, 3);
    ctx.fillRect(sx + 6, sy + 5, 3, 3);
    ctx.fillRect(sx + 11, sy + 5, 3, 3);
    ctx.fillRect(sx + 2, sy + 14, 16, 2);
  }

  // Storage tanks (parallax 0.3): tall cylinders with domed tops, ladders,
  // gauges, and hazard labels.
  const shiftTank = camX * 0.3;
  for (let i = -1; i < W / 158 + 2; i++) {
    const tx = Math.round(i * 158 - mod(shiftTank, 158)) + 16;
    const tw = 62 + mod(i * 7 + 1, 2) * 10;
    const top = 74 + (i % 2) * 16;
    // Tank body.
    ctx.fillStyle = p.tankDark ?? '#2a3a30';
    ctx.fillRect(tx, top + 10, tw, H - top);
    ctx.fillStyle = p.tankBody ?? '#7a8f62';
    ctx.fillRect(tx + 3, top + 12, tw - 6, H - top);
    ctx.fillStyle = p.tankLight ?? '#b6c98a';
    ctx.fillRect(tx + 6, top + 14, 6, H - top);
    ctx.fillStyle = p.tankDark ?? '#2a3a30';
    ctx.fillRect(tx + tw - 8, top + 12, 5, H - top);
    // Domed top and ribs.
    for (let k = 0; k < 6; k++) {
      const inset = Math.abs(k - 2.5) * 5;
      ctx.fillStyle = k % 2 ? (p.tankBody ?? '#7a8f62') : (p.tankLight ?? '#b6c98a');
      ctx.fillRect(Math.round(tx + inset), top + 4 - k * 2 + 4, Math.round(tw - inset * 2), 3);
    }
    ctx.fillStyle = p.tankRib ?? '#4a5c40';
    for (let ry = top + 36; ry < 208; ry += 26) ctx.fillRect(tx + 2, ry, tw - 4, 3);
    // Ladder up the right side.
    ctx.fillStyle = '#1c241c';
    ctx.fillRect(tx + tw - 16, top + 16, 2, 120);
    ctx.fillRect(tx + tw - 8, top + 16, 2, 120);
    for (let ly = top + 22; ly < top + 132; ly += 8) ctx.fillRect(tx + tw - 16, ly, 10, 2);
    // Gauge dial and toxic label.
    const gx = tx + 22;
    const gy = top + 44;
    pxCircle(ctx, gx, gy, 10, p.tankDark ?? '#2a3a30', 2);
    pxCircle(ctx, gx, gy, 8, '#e8e4c8', 2);
    ctx.fillStyle = '#1c241c';
    ctx.fillRect(gx - 1, gy - 6, 2, 6);
    ctx.fillRect(gx, gy, 5, 2);
    // Yellow toxic label with green drop.
    ctx.fillStyle = p.warnSign ?? '#ffd23d';
    ctx.fillRect(tx + 12, top + 66, 20, 18);
    ctx.fillStyle = '#1c241c';
    ctx.fillRect(tx + 13, top + 67, 18, 2);
    ctx.fillRect(tx + 13, top + 82, 18, 1);
    ctx.fillStyle = p.sludge ?? '#6fd83a';
    ctx.fillRect(tx + 20, top + 71, 4, 8);
    ctx.fillRect(tx + 18, top + 74, 8, 5);
    // Top vent pipe.
    ctx.fillStyle = p.tankDark ?? '#2a3a30';
    ctx.fillRect(tx + tw - 24, top - 12, 6, 18);
    ctx.fillRect(tx + tw - 28, top - 14, 14, 4);
  }

  // Overhead pipe runs (parallax 0.42) with green leaks dripping down.
  const shiftPipe = camX * 0.42;
  ctx.fillStyle = p.pipeDark ?? '#2c3a30';
  ctx.fillRect(0, 52, W, 12);
  ctx.fillStyle = p.pipeBody ?? '#5c7a5a';
  ctx.fillRect(0, 54, W, 8);
  ctx.fillStyle = p.pipeLight ?? '#9fc48a';
  ctx.fillRect(0, 55, W, 2);
  for (let i = -1; i < W / 92 + 2; i++) {
    const fx = Math.round(i * 92 - mod(shiftPipe, 92));
    ctx.fillStyle = p.pipeDark ?? '#2c3a30';
    ctx.fillRect(fx, 50, 9, 16);
    ctx.fillStyle = p.pipeBody ?? '#5c7a5a';
    ctx.fillRect(fx + 1, 51, 7, 14);
    // Leak crack on every other joint.
    if (i % 2 === 0) {
      const lx = fx + 18 + mod(i * 23, 40);
      ctx.fillStyle = p.pipeDark ?? '#2c3a30';
      ctx.fillRect(lx, 60, 5, 4);
      // Dripping toxic drops.
      for (let d = 0; d < 3; d++) {
        const ph = (time * 0.9 + d * 0.33 + i * 0.2) % 1;
        const dy = 64 + ph * 150;
        ctx.fillStyle = p.sludgeLight ?? '#c8ff8a';
        ctx.fillRect(lx + 1, Math.round(dy), 3, 4 + (d % 2));
        ctx.fillStyle = p.sludge ?? '#6fd83a';
        ctx.fillRect(lx + 1, Math.round(dy) + 4, 3, 3);
      }
      // Small side jet puff.
      const jet = Math.floor(time * 1.2 + i) % 4 === 0;
      if (jet) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        pxCircle(ctx, lx + 14, 62, 5, p.glow ?? '#b6ff5a', 2);
        ctx.restore();
      }
    }
  }

  // Mid catwalk with railings and a leaking valve (parallax 0.52).
  const shiftWalk = camX * 0.52;
  ctx.fillStyle = p.chemPanelDark ?? '#1c2c20';
  ctx.fillRect(0, 168, W, 6);
  ctx.fillStyle = p.tankRib ?? '#4a5c40';
  ctx.fillRect(0, 168, W, 2);
  for (let x = -mod(shiftWalk, 24); x < W + 24; x += 24) {
    ctx.fillStyle = p.chemPanelDark ?? '#1c2c20';
    ctx.fillRect(Math.round(x), 152, 2, 16);
  }
  ctx.fillRect(0, 152, W, 2);
  for (let i = -1; i < W / 126 + 2; i++) {
    const vx = Math.round(i * 126 - mod(shiftWalk, 126)) + 40;
    // Leaking valve on the railing.
    ctx.fillStyle = p.tankDark ?? '#2a3a30';
    ctx.fillRect(vx - 6, 158, 12, 10);
    ctx.fillStyle = '#c8503a';
    ctx.fillRect(vx - 8, 156, 16, 4);
    const burst = (time + i * 0.8) % 2.4 < 0.5;
    if (burst) {
      for (let k = 1; k <= 4; k++) {
        ctx.save();
        ctx.globalAlpha = 0.5 - k * 0.09;
        pxCircle(ctx, vx - k * 6 - 4, 162 + k, 2 + k, p.sludge ?? '#6fd83a', 2);
        ctx.restore();
      }
    }
  }

  // Sludge channel behind the playfield (parallax 0.62) with rising glow.
  ctx.fillStyle = p.chemPanelDark ?? '#1c2c20';
  ctx.fillRect(0, 198, W, 26);
  for (let x = 0; x < W; x += 6) {
    const wx = x + camX * 0.62;
    const wave = Math.round(Math.sin(wx * 0.03 + time * 2) * 2);
    ctx.fillStyle = p.sludgeDark ?? '#2c5a24';
    ctx.fillRect(x, 204 + wave, 6, 20);
    ctx.fillStyle = p.sludge ?? '#6fd83a';
    ctx.fillRect(x, 203 + wave, 6, 3);
  }
  // Bubbles and glow pockets.
  for (let i = 0; i < 10; i++) {
    const bx = mod(i * 67 - camX * 0.62 + time * 8, W);
    const ph = (time * 0.7 + i * 0.3) % 1;
    const by = 203 - Math.round(ph * 7);
    ctx.fillStyle = p.sludgeLight ?? '#c8ff8a';
    ctx.fillRect(Math.round(bx), by, 3, 3);
  }
  ctx.fillStyle = 'rgba(155, 224, 90, 0.10)';
  ctx.fillRect(0, 178, W, 30);

  // Yellow-green glow haze that pulses over the whole room.
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.1);
  ctx.fillStyle = `rgba(170, 230, 90, ${0.035 + pulse * 0.03})`;
  ctx.fillRect(0, 0, W, H);
}

// ============================================================================
// Toxic Waste Dump: glowing green sludge rivers, ruined machines, smog-filled
// sky, broken tanks.
// ============================================================================

export function drawToxicDumpBackdrop(ctx, camX, p, W, H, time) {
  bands(ctx, W, H, [
    [0, 50, p.smogTop ?? '#2c2a18'],
    [50, 60, p.smogMid ?? '#4a4420'],
    [110, 60, p.smogLow ?? '#6a6428'],
    [170, H - 170, p.smogGlow ?? '#8a8a34']
  ]);

  // Sun disc behind the smog.
  ctx.save();
  ctx.globalAlpha = 0.35;
  pxCircle(ctx, 372 - Math.round(camX * 0.02), 74, 30, p.smogSun ?? '#e8e06a', 4);
  ctx.globalAlpha = 0.5;
  pxCircle(ctx, 372 - Math.round(camX * 0.02), 74, 19, p.smogSun ?? '#e8e06a', 3);
  ctx.restore();

  // Drifting smog banks across the sky (parallax 0.06).
  for (let band = 0; band < 3; band++) {
    const col = [p.smogBankA ?? '#5a5626', p.smogBankB ?? '#3c3a1c', p.smogBankC ?? '#767030'][band];
    ctx.save();
    ctx.globalAlpha = 0.55 - band * 0.1;
    ctx.fillStyle = col;
    for (let x = 0; x < W; x += 5) {
      const wx = x + camX * (0.05 + band * 0.03) + time * (6 + band * 4);
      const y = 34 + band * 24 + Math.round(Math.sin(wx * 0.02 + band * 2) * 8 + Math.sin(wx * 0.05) * 4);
      ctx.fillRect(x, y, 5, 18);
    }
    ctx.restore();
  }

  // Far ruined skyline: broken towers and dead stacks (parallax 0.16).
  const shiftFar = camX * 0.16;
  for (let i = -1; i < W / 98 + 2; i++) {
    const bx = Math.round(i * 98 - mod(shiftFar, 98));
    const bw = 40 + mod(i * 9 + 1, 3) * 12;
    const top = 118 + mod(i * 5 + 2, 4) * 14;
    ctx.fillStyle = p.ruinFar ?? '#46421e';
    ctx.fillRect(bx, top, bw, H - top);
    // Jagged broken top.
    ctx.fillRect(bx + 4, top - 6, 8, 6);
    ctx.fillRect(bx + bw - 16, top - 4, 6, 4);
    ctx.fillStyle = p.ruinFarDark ?? '#2e2c14';
    ctx.fillRect(bx + bw - 8, top, 8, H - top);
    ctx.fillStyle = p.ruinWindow ?? '#1c1a0e';
    for (let wy = top + 10; wy < 190; wy += 14) {
      for (let wx = bx + 6; wx < bx + bw - 8; wx += 12) {
        if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 5, 7);
      }
    }
  }

  // Glowing sludge river flowing through the far ground (parallax 0.24).
  for (let x = 0; x < W; x += 4) {
    const wx = x + camX * 0.24;
    const y = Math.round(146 + Math.sin(wx * 0.016 + 1) * 8 + Math.sin(wx * 0.04) * 3);
    ctx.fillStyle = p.riverDark ?? '#2a5a1e';
    ctx.fillRect(x, y, 4, 30);
    ctx.fillStyle = p.sludge ?? '#6fd83a';
    ctx.fillRect(x, y, 4, 5);
    ctx.fillStyle = p.sludgeLight ?? '#c8ff8a';
    if (mod(Math.floor(wx / 6) + Math.floor(time * 3), 5) === 0) ctx.fillRect(x, y + 1, 4, 2);
  }
  // Bright glow rising off the river.
  ctx.fillStyle = 'rgba(155, 224, 90, 0.16)';
  ctx.fillRect(0, 138, W, 26);
  // River bubbles.
  for (let i = 0; i < 14; i++) {
    const bx = mod(i * 53 - camX * 0.24 - time * 12, W);
    const by = 150 + mod(i * 7, 14) - Math.round(Math.abs(Math.sin(time * 2 + i)) * 3);
    ctx.fillStyle = i % 3 === 0 ? '#e8ffb0' : (p.sludgeLight ?? '#c8ff8a');
    ctx.fillRect(Math.round(bx), by, 3, 3);
  }

  // Ruined machines: broken cranes, toppled tanks, snapped pipes (parallax 0.38).
  const shiftMid = camX * 0.38;
  for (let i = -1; i < W / 190 + 2; i++) {
    const mx = Math.round(i * 190 - mod(shiftMid, 190)) + 12;
    const kind = mod(i, 3);
    if (kind === 0) {
      // Broken crane arm leaning into the sludge.
      ctx.fillStyle = p.machineDark ?? '#262414';
      ctx.fillRect(mx, 130, 10, 96);
      for (let k = 0; k < 8; k++) {
        ctx.fillRect(mx + 10 + k * 9, 130 + k * 4, 10, 6);
      }
      ctx.fillStyle = p.machineBody ?? '#4a4830';
      ctx.fillRect(mx + 2, 130, 3, 92);
      ctx.fillRect(mx + 10, 132 + 6, 3, 3);
      ctx.fillStyle = p.machineDark ?? '#262414';
      ctx.fillRect(mx + 76, 158, 2, 22);
      ctx.fillRect(mx + 72, 180, 10, 6);
      ctx.fillStyle = p.sludge ?? '#6fd83a';
      ctx.fillRect(mx + 73, 184, 8, 3);
    } else if (kind === 1) {
      // Toppled broken tank leaking sludge.
      ctx.fillStyle = p.machineDark ?? '#262414';
      ctx.fillRect(mx, 168, 74, 34);
      ctx.fillRect(mx + 10, 162, 16, 8);
      ctx.fillStyle = p.tankBroken ?? '#5c6a3a';
      ctx.fillRect(mx + 3, 170, 68, 14);
      ctx.fillStyle = p.tankBrokenLight ?? '#8a9a5a';
      ctx.fillRect(mx + 4, 171, 66, 3);
      ctx.fillStyle = p.machineDark ?? '#262414';
      ctx.fillRect(mx + 12, 184, 50, 18);
      // Jagged crack spilling sludge.
      ctx.fillStyle = p.sludge ?? '#6fd83a';
      ctx.fillRect(mx + 4, 176, 10, 8);
      ctx.fillRect(mx - 2, 182, 8, 4);
      const ph = (time * 1.4 + i) % 1;
      ctx.fillStyle = p.sludgeLight ?? '#c8ff8a';
      ctx.fillRect(mx - 4, 186 + Math.round(ph * 14), 4, 5);
    } else {
      // Snapped pipe stack puffing smog.
      ctx.fillStyle = p.machineDark ?? '#262414';
      ctx.fillRect(mx + 14, 140, 22, 86);
      ctx.fillRect(mx + 8, 134, 34, 8);
      ctx.fillStyle = p.machineBody ?? '#4a4830';
      ctx.fillRect(mx + 17, 142, 4, 84);
      ctx.fillStyle = p.sludge ?? '#6fd83a';
      ctx.fillRect(mx + 16, 132, 18, 4);
      const puff = (time * 0.9 + i * 0.4) % 1;
      ctx.save();
      ctx.globalAlpha = 0.28 * (1 - puff * 0.6);
      pxCircle(ctx, mx + 25 + Math.round(Math.sin(time + i) * 6), 126 - Math.round(puff * 18), 8 + Math.round(puff * 8), p.smogBankC ?? '#767030', 3);
      ctx.restore();
    }
  }

  // Near broken wall stumps and pooled glowing sludge (parallax 0.62).
  const shiftNear = camX * 0.62;
  for (let i = -1; i < W / 170 + 2; i++) {
    const nx = Math.round(i * 170 - mod(shiftNear, 170));
    // Sludge pool with glow.
    const poolW = 84;
    const py = 212;
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.06 * Math.sin(time * 2 + i);
    pxCircle(ctx, nx + 42, py, 34, p.sludge ?? '#6fd83a', 4);
    ctx.restore();
    ctx.fillStyle = p.riverDark ?? '#2a5a1e';
    ctx.fillRect(nx + 4, py - 2, poolW - 8, 12);
    ctx.fillStyle = p.sludge ?? '#6fd83a';
    ctx.fillRect(nx + 6, py - 3, poolW - 12, 5);
    // Ripples and bubbles.
    for (let b = 0; b < 3; b++) {
      const ph = (time * 1.1 + b * 0.33 + i * 0.17) % 1;
      ctx.fillStyle = p.sludgeLight ?? '#c8ff8a';
      const r = ph < 0.5 ? 3 : 2;
      ctx.fillRect(nx + 18 + b * 22, py - 4 - Math.round(ph * 6), r, r);
    }
    // Broken wall stump beside the pool.
    ctx.fillStyle = p.machineDark ?? '#262414';
    ctx.fillRect(nx + 100, 196 + (i % 2) * 6, 34, 34);
    ctx.fillStyle = p.machineBody ?? '#4a4830';
    ctx.fillRect(nx + 103, 198 + (i % 2) * 6, 26, 3);
    ctx.fillRect(nx + 116, 192 + (i % 2) * 6, 8, 8);
    ctx.fillStyle = p.warnYellow ?? '#ffb347';
    ctx.fillRect(nx + 103, 208 + (i % 2) * 6, 20, 3);
  }

  // Hanging smog haze and floating toxic motes.
  ctx.fillStyle = 'rgba(160, 170, 70, 0.10)';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 24; i++) {
    const sx = mod(i * 97 - camX * 0.5 + Math.sin(time * 0.6 + i) * 12, W);
    const sy = 60 + mod(i * 47 - time * 8, 150);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(200, 255, 138, 0.8)' : 'rgba(160, 200, 90, 0.45)';
    ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
  }
}
