// Screen-space stage overlays: READY, STAGE CLEAR, and GAME OVER.
// READY is non-blocking; the clear and game over screens stay up until R.
const FONT = '"Lucida Console", "Courier New", monospace';

function centeredText(ctx, text, x, y, font, fill, shadow = '#1a1226') {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = shadow;
  ctx.fillText(text, x + 2, y + 2);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// Short hint bar on the floor near the bottom center of the screen. Fades out
// over its last moments (timer counts down to 0).
function drawHintBar(ctx, text, color, W, palette, timer) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, timer / 0.25));
  const font = `bold 9px ${FONT}`;
  ctx.font = font;
  const tw = Math.ceil(ctx.measureText(text).width);
  const pw = tw + 20;
  const ph = 18;
  const px = Math.round(W / 2 - pw / 2);
  const py = 242;
  ctx.fillStyle = 'rgba(22, 16, 42, 0.9)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = palette.sparkGold;
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
  centeredText(ctx, text, W / 2, py + ph / 2 + 0.5, font, color, '#1a1226');
  ctx.restore();
}

export function drawStageOverlays(ctx, game, W, H, palette) {
  const stage = game.stage;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (stage.status === 'playing' && stage.readyTimer > 0) {
    const fade = Math.min(1, stage.readyTimer / 0.25);
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(22, 16, 42, 0.72)';
    ctx.fillRect(0, H / 2 - 30, W, 60);
    ctx.fillStyle = palette.sparkGold;
    ctx.fillRect(0, H / 2 - 30, W, 2);
    ctx.fillRect(0, H / 2 + 28, W, 2);
    centeredText(ctx, 'READY', W / 2, H / 2 - 4, `bold 26px ${FONT}`, palette.sparkCore, palette.sparkGold);
    centeredText(ctx, (game.levelName ?? 'DUNES DOJO').toUpperCase(), W / 2, H / 2 + 18, `bold 8px ${FONT}`, palette.sparkGold, '#1a1226');
    ctx.globalAlpha = 1;
  }

  // Step 5 boss room overlays: name, READY, defeat banner, open-door cue.
  const bossRoom = game.bossSystem;
  if (bossRoom && bossRoom.inRoom && bossRoom.boss) {
    const def = bossRoom.boss.def;
    if (bossRoom.phase === 'name') {
      const total = Math.max(0.01, def.timings.introNameSeconds);
      const fade = Math.max(0, Math.min(1, Math.min((total - bossRoom.phaseTimer) / 0.2, bossRoom.phaseTimer / 0.2)));
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(22, 16, 42, 0.84)';
      ctx.fillRect(0, H / 2 - 46, W, 92);
      ctx.fillStyle = palette.bossGold;
      ctx.fillRect(0, H / 2 - 46, W, 2);
      ctx.fillRect(0, H / 2 + 44, W, 2);
      centeredText(ctx, 'BOSS', W / 2, H / 2 - 31, `bold 8px ${FONT}`, palette.sparkGold, '#1a1226');
      centeredText(ctx, def.name.toUpperCase(), W / 2, H / 2 - 5, `bold 22px ${FONT}`, palette.sparkCore, palette.bossCore);
      if (def.subtitle) {
        centeredText(ctx, def.subtitle.toUpperCase(), W / 2, H / 2 + 22, `bold 8px ${FONT}`, palette.sparkGold, '#1a1226');
      }
      ctx.restore();
    } else if (bossRoom.phase === 'ready') {
      ctx.fillStyle = 'rgba(22, 16, 42, 0.72)';
      ctx.fillRect(0, H / 2 - 30, W, 60);
      ctx.fillStyle = palette.sparkGold;
      ctx.fillRect(0, H / 2 - 30, W, 2);
      ctx.fillRect(0, H / 2 + 28, W, 2);
      centeredText(ctx, 'READY', W / 2, H / 2 - 4, `bold 26px ${FONT}`, palette.sparkCore, palette.sparkGold);
      centeredText(ctx, def.name.toUpperCase(), W / 2, H / 2 + 18, `bold 8px ${FONT}`, palette.sparkGold, '#1a1226');
    } else if (bossRoom.phase === 'defeat') {
      const sister = (def.unlock?.sister ?? '').toUpperCase();
      ctx.fillStyle = 'rgba(18, 13, 36, 0.72)';
      ctx.fillRect(0, H / 2 - 44, W, 88);
      ctx.fillStyle = palette.bossGold;
      ctx.fillRect(0, H / 2 - 44, W, 2);
      ctx.fillRect(0, H / 2 + 42, W, 2);
      centeredText(ctx, 'BOSS DEFEATED', W / 2, H / 2 - 16, `bold 22px ${FONT}`, palette.sparkCore, palette.bossCore);
      centeredText(ctx, def.name.toUpperCase(), W / 2, H / 2 + 6, `bold 11px ${FONT}`, palette.sparkGold, '#1a1226');
      if (sister) {
        centeredText(ctx, `${sister} UNLOCKED (TEST FLAG)`, W / 2, H / 2 + 24, `bold 8px ${FONT}`, palette.sparkCore, '#1a1226');
      }
    } else if (bossRoom.phase === 'cleared' && bossRoom.door && bossRoom.door.openFlash > 0) {
      const k = Math.min(1, bossRoom.door.openFlash / Math.max(0.01, game.settings.boss.doorOpenFlashSeconds));
      ctx.save();
      ctx.globalAlpha = k;
      centeredText(ctx, 'DOOR OPEN - GO LEFT', W / 2, 46, `bold 9px ${FONT}`, palette.sparkGold, '#1a1226');
      ctx.restore();
    }
    // Step 8D: banner when a multi-phase boss starts its next health bar.
    if (bossRoom.phase === 'fight' && bossRoom.phaseShiftTimer > 0 && bossRoom.boss.maxPhase > 0) {
      const total = Math.max(0.2, def.timings.phaseShiftSeconds ?? 1.0);
      const left = bossRoom.phaseShiftTimer;
      const fade = Math.max(0, Math.min(1, Math.min((total - left) / 0.12 + 0.15, left / 0.18 + 0.15)));
      ctx.save();
      ctx.globalAlpha = Math.min(1, fade);
      ctx.fillStyle = 'rgba(28, 10, 44, 0.8)';
      ctx.fillRect(0, H / 2 - 24, W, 48);
      ctx.fillStyle = palette.bossGold;
      ctx.fillRect(0, H / 2 - 24, W, 2);
      ctx.fillRect(0, H / 2 + 22, W, 2);
      centeredText(ctx, bossRoom.boss.phaseName, W / 2, H / 2 - 2, `bold 20px ${FONT}`, '#ffd0f4', '#7a1f66');
      ctx.restore();
    }
  }

  // Maze aid: short room-name caption at the top of the screen on room entry.
  const cap = game.roomCaption;
  if (stage.status === 'playing' && cap && cap.timer > 0 && cap.name && game.rooms?.roomMode && game.save?.options?.mazeMap !== false) {
    const fade = Math.min(1, cap.timer / 0.3);
    const font = `bold 10px ${FONT}`;
    ctx.save();
    ctx.font = font;
    const tw = Math.ceil(ctx.measureText(cap.name.toUpperCase()).width);
    const pw = tw + 28;
    const ph = 20;
    const px = Math.round(W / 2 - pw / 2);
    const py = 8;
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(22, 16, 42, 0.86)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = palette.sparkGold;
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
    centeredText(ctx, cap.name.toUpperCase(), W / 2, py + ph / 2 + 0.5, font, palette.sparkCore, '#1a1226');
    ctx.restore();
  }

  // Short hint bar near the floor: the locked exit notice, or the W key
  // prompt while the player is close to the boss door in the level.
  if (stage.status === 'playing' && stage.readyTimer <= 0) {
    if (stage.exitHintTimer > 0) {
      drawHintBar(ctx, 'EXIT LOCKED - DEFEAT THE BOSS FIRST', '#ff9b6a', W, palette, stage.exitHintTimer);
    } else if (bossRoom && bossRoom.entryHintTimer > 0) {
      drawHintBar(ctx, 'PRESS W TO ENTER THE BOSS ROOM', '#fff3cf', W, palette, bossRoom.entryHintTimer);
    } else if (game.wrongPowerHintTimer > 0) {
      drawHintBar(ctx, 'YOU NEED A DIFFERENT POWER HERE', '#ff9b6a', W, palette, game.wrongPowerHintTimer);
    }
  }

  if (stage.status === 'clear' || stage.status === 'gameover') {
    // Step 7: the STAGE CLEAR and GAME OVER menus use the pixel font in
    // menu-screens.js (drawStageFlowOverlays) so they can show menu items.
  }

  if (game.characters?.paused && stage.status === 'playing') {
    drawSwitchScreen(ctx, game, W, H, palette);
  }

  ctx.restore();
}

// Step 6 pause / switch screen. Lists Kanu, Cinder, Lumi, and Posey, shows
// locked sisters, highlights the cursor, and shows the rainbow gem count (0/3).
function drawSwitchScreen(ctx, game, W, H, palette) {
  const chars = game.characters;
  const defs = chars.order.map((id) => chars.get(id)).filter(Boolean);
  // Maze aid option: when on (and the stage is a room maze) the visited-rooms
  // map sits on the right and the sister cards shift left to make room. The
  // cards stay wide enough for the longest power / weapon / shield line.
  const mapOn = game.save?.options?.mazeMap !== false && Boolean(game.rooms?.roomMode);
  const cardW = mapOn ? 296 : 300;
  const cardH = 34;
  const gap = 5;
  const x = mapOn ? 12 : W / 2 - cardW / 2;
  const startY = 36;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(10, 7, 24, 0.88)';
  ctx.fillRect(0, 0, W, H);

  // Header band.
  ctx.fillStyle = 'rgba(22, 16, 42, 0.94)';
  ctx.fillRect(0, 0, W, 30);
  ctx.fillStyle = palette.sparkGold;
  ctx.fillRect(0, 29, W, 1);
  centeredText(ctx, 'PAUSE  ·  SWITCH CHARACTER', W / 2, 15, `bold 11px ${FONT}`, palette.sparkCore, '#1a1226');

  defs.forEach((def, i) => {
    const y = startY + i * (cardH + gap);
    const unlocked = chars.isUnlocked(def.id);
    const active = def.id === chars.activeId;
    const selected = i === chars.cursorIndex;
    const c = def.colors ?? {};
    const primary = unlocked ? (c.primary ?? palette.spark) : '#6b6385';
    const light = unlocked ? (c.light ?? palette.sparkCore) : '#9b93b4';
    const dark = unlocked ? (c.dark ?? '#2a2149') : '#2a2440';

    ctx.fillStyle = selected ? 'rgba(52, 42, 92, 0.96)' : 'rgba(24, 18, 46, 0.93)';
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = selected ? primary : '#55467f';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);
    ctx.lineWidth = 1;

    // Cursor arrow on the left of the selected card.
    if (selected) {
      ctx.fillStyle = primary;
      ctx.fillRect(x - 10, y + 10, 3, 14);
      ctx.fillRect(x - 7, y + 12, 3, 10);
      ctx.fillRect(x - 4, y + 14, 2, 6);
    }

    // Power color swatch.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 8, y + 8, 18, 18);
    ctx.fillStyle = primary;
    ctx.fillRect(x + 10, y + 10, 14, 14);
    ctx.fillStyle = unlocked ? (c.core ?? '#ffffff') : '#4a4463';
    ctx.fillRect(x + 13, y + 13, 8, 8);
    ctx.fillStyle = unlocked ? (c.gold ?? palette.sparkGold) : '#3a3552';
    ctx.fillRect(x + 12, y + 12, 3, 3);

    // Character name and power / weapon / shield line.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = light;
    ctx.fillText(def.name, x + 34, y + 12);
    ctx.font = `bold 7px ${FONT}`;
    if (unlocked) {
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = light;
      ctx.fillText(`${(def.power ?? '').toUpperCase()}  ·  ${def.weaponName.toUpperCase()}  ·  ${def.shieldName.toUpperCase()}`, x + 34, y + 25);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#a79fbe';
      ctx.fillText('LOCKED - DEFEAT HER WORLD BOSS', x + 34, y + 25);
    }

    // Active tag or padlock on the right.
    ctx.textAlign = 'right';
    if (unlocked && active) {
      ctx.font = `bold 8px ${FONT}`;
      ctx.fillStyle = c.gold ?? palette.sparkGold;
      ctx.fillText('ACTIVE', x + cardW - 10, y + 12);
    } else if (!unlocked) {
      const lx = x + cardW - 24;
      const ly = y + 9;
      ctx.fillStyle = '#8b84a3';
      ctx.fillRect(lx + 2, ly, 10, 3);
      ctx.fillRect(lx, ly + 2, 2, 7);
      ctx.fillRect(lx + 12, ly + 2, 2, 7);
      ctx.fillStyle = '#6b6385';
      ctx.fillRect(lx, ly + 8, 14, 11);
      ctx.fillStyle = '#231a2b';
      ctx.fillRect(lx + 6, ly + 12, 2, 4);
      ctx.fillStyle = '#a79fbe';
      ctx.fillRect(lx + 5, ly + 11, 4, 2);
    }
  });

  if (mapOn) drawRoomMap(ctx, game, W, palette);

  // Locked-pick or hint message under the cards.
  if (chars.message) {
    centeredText(ctx, String(chars.message).toUpperCase(), W / 2, 198, `bold 8px ${FONT}`, '#ff9b6a', '#1a1226');
  }

  // Rainbow gems row: filled from saved progress (0/3 until worlds arrive).
  const gems = chars.gems;
  const gy = 216;
  ctx.fillStyle = 'rgba(22, 16, 42, 0.88)';
  ctx.fillRect(W / 2 - 108, gy - 12, 216, 24);
  ctx.strokeStyle = '#55467f';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 8px ${FONT}`;
  ctx.fillStyle = palette.sparkGold;
  ctx.fillText('RAINBOW GEMS', W / 2 - 99, gy);

  const total = Math.max(1, gems.total);
  const rainbow = ['#ff6b6b', '#ffd45e', '#6fd85a', '#39e6ff', '#b07cff'];
  const gemStart = W / 2 + 10;
  for (let i = 0; i < total; i++) {
    const gx = gemStart + i * 12;
    const have = i < gems.collected;
    ctx.fillStyle = have ? rainbow[i % rainbow.length] : '#3a3358';
    ctx.fillRect(gx + 2, gy - 6, 3, 2);
    ctx.fillRect(gx, gy - 4, 7, 2);
    ctx.fillRect(gx + 1, gy - 2, 5, 2);
    ctx.fillRect(gx + 2, gy, 3, 2);
    if (have) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx + 2, gy - 4, 2, 1);
    }
  }
  ctx.textAlign = 'right';
  ctx.font = `bold 9px ${FONT}`;
  ctx.fillStyle = palette.sparkCore;
  ctx.fillText(`${gems.collected}/${gems.total}`, W / 2 + 99, gy);

  centeredText(ctx, 'W/S SELECT  ·  J / SPACE CONFIRM  ·  I RESUME  ·  K STAGE SELECT', W / 2, 250, `bold 7px ${FONT}`, '#cfc6e4', '#1a1226');
  ctx.restore();
}

// Maze aid: visited-rooms map on the pause screen. Each room is a cell on the
// room grid (row 0 at the bottom). Visited rooms are filled, the current room
// is bright with a gold top edge, and rooms not visited yet stay empty. The
// current room name sits under the grid.
function drawRoomMap(ctx, game, W, palette) {
  const rooms = game.rooms?.rooms ?? [];
  if (!rooms.length) return;
  const px = 312;
  const py = 36;
  const pw = W - px - 6;
  const maxGridW = pw - 10;
  let minCol = Infinity, maxCol = -Infinity, minRow = Infinity, maxRow = -Infinity;
  for (const r of rooms) {
    minCol = Math.min(minCol, r.col); maxCol = Math.max(maxCol, r.col);
    minRow = Math.min(minRow, r.row); maxRow = Math.max(maxRow, r.row);
  }
  const cols = maxCol - minCol + 1;
  const rows = maxRow - minRow + 1;
  const gap = 1;
  const cellW = Math.max(3, Math.min(12, Math.floor((maxGridW - (cols - 1) * gap) / cols)));
  const cellH = Math.max(3, Math.min(11, Math.floor((84 - (rows - 1) * gap) / rows)));
  const w = cols * cellW + (cols - 1) * gap;
  const h = rows * cellH + (rows - 1) * gap;
  const ph = 12 + h + 18;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(20, 14, 40, 0.93)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#55467f';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
  ctx.font = `bold 8px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.sparkGold;
  ctx.fillText('ROOMS', px + 8, py + 10);

  const gx = px + Math.round((pw - w) / 2);
  const gy = py + 18;
  const visited = game.rooms.visited ?? new Set();
  const cur = game.rooms.currentId;
  for (const r of rooms) {
    const here = r.id === cur;
    if (!visited.has(r.id) && !here) continue;
    const rx = gx + (r.col - minCol) * (cellW + gap);
    const ry = gy + (maxRow - r.row) * (cellH + gap);
    if (here) {
      ctx.fillStyle = palette.sparkCore;
      ctx.fillRect(rx, ry, cellW, cellH);
      ctx.fillStyle = palette.sparkGold;
      ctx.fillRect(rx, ry, cellW, 2);
    } else {
      ctx.fillStyle = '#4a3d7a';
      ctx.fillRect(rx, ry, cellW, cellH);
      ctx.strokeStyle = '#7561aa';
      ctx.strokeRect(rx + 0.5, ry + 0.5, cellW - 1, cellH - 1);
    }
  }

  ctx.fillStyle = palette.sparkCore;
  ctx.font = `bold 7px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText((game.rooms.current?.name ?? '').toUpperCase(), px + pw / 2, py + ph - 9);
  ctx.restore();
}
