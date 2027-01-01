// In-canvas pixel HUD: health, weapon energy, shield meter/hits, and charge.
const COLORS = {
  panel: 'rgba(22, 16, 42, 0.9)',
  border: '#7561aa',
  track: '#2a2149',
  trackEdge: '#0f0c22',
  health: '#75f0a4',
  healthLow: '#ff7a6b',
  energyLow: '#ff6b7a',
  dim: '#877ea3',
  broken: '#6f6788',
  text: '#fff3cf'
};

export function drawHud(ctx, game, palette) {
  const { player, weapon, shield } = game;
  const activeDef = game.characters?.activeDef;
  const theme = {
    primary: activeDef?.colors?.primary ?? palette.spark,
    gold: activeDef?.colors?.gold ?? palette.sparkGold,
    light: activeDef?.colors?.light ?? palette.sparkCore,
    dark: activeDef?.colors?.dark ?? '#1b7f9e',
    core: activeDef?.colors?.core ?? palette.sparkCore
  };
  const x = 8;
  const y = 8;
  const w = 126;
  const h = 52;
  const labelX = x + 6;
  const barX = x + 25;
  const barW = 68;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.font = 'bold 8px "Lucida Console", "Courier New", monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const row = (label, rowY, barH, frac, color, labelColor = COLORS.text) => {
    ctx.fillStyle = labelColor;
    ctx.fillText(label, labelX, rowY - 1);
    ctx.fillStyle = COLORS.trackEdge;
    ctx.fillRect(barX - 1, rowY - 1, barW + 2, barH + 2);
    ctx.fillStyle = COLORS.track;
    ctx.fillRect(barX, rowY, barW, barH);
    const fill = Math.round(Math.max(0, Math.min(1, frac)) * barW);
    if (fill > 0) {
      ctx.fillStyle = color;
      ctx.fillRect(barX, rowY, fill, barH);
    }
  };

  // Health.
  const hpFrac = player.health / player.maxHealth;
  row('HP', 14, 7, hpFrac, hpFrac > 0.3 ? COLORS.health : COLORS.healthLow);

  // Weapon energy: one segment per full bar. The main bar is full at start;
  // extra bars fill from pickups when the earlier bars are full.
  const weSegments = Math.max(1, Math.round(weapon.energySegments ?? 3));
  const weBarEnergy = weapon.barEnergy ?? weapon.maxEnergy / weSegments;
  const weGap = 2;
  const weSegW = Math.max(4, Math.floor((barW - weGap * (weSegments - 1)) / weSegments));
  const blinkLow = weapon.emptyFlash > 0 && Math.floor(weapon.emptyFlash * 24) % 2 === 0;
  const weColor = (blinkLow || weapon.energy <= 0) ? COLORS.energyLow : theme.primary;
  ctx.fillStyle = COLORS.text;
  ctx.fillText('WE', labelX, 24);
  for (let i = 0; i < weSegments; i++) {
    const sx = barX + i * (weSegW + weGap);
    ctx.fillStyle = COLORS.trackEdge;
    ctx.fillRect(sx - 1, 24, weSegW + 2, 8);
    ctx.fillStyle = COLORS.track;
    ctx.fillRect(sx, 25, weSegW, 6);
    const frac = Math.max(0, Math.min(1, (weapon.energy - i * weBarEnergy) / weBarEnergy));
    const fill = Math.round(frac * weSegW);
    if (fill > 0) {
      ctx.fillStyle = weColor;
      ctx.fillRect(sx, 25, fill, 6);
    }
  }

  // Shield meter and hit pips.
  const broken = shield.brokenTimer > 0;
  const breakBlink = broken && shield.breakFlash > 0 && Math.floor(shield.breakFlash * 30) % 2 === 0;
  const shColor = broken ? COLORS.broken : theme.gold;
  row('SH', 36, 5, breakBlink ? 0 : shield.meter, shColor);

  const maxPips = Math.max(1, Math.round(shield.maxHits));
  const pipGap = 1;
  const pipW = Math.max(1, Math.min(4, Math.floor((22 - (maxPips - 1) * pipGap) / maxPips)));
  const pipsX = barX + barW + 5;
  const pipsLit = shield.active ? shield.hitsLeft : (broken ? 0 : maxPips);
  for (let i = 0; i < maxPips; i++) {
    const px = pipsX + i * (pipW + pipGap);
    ctx.fillStyle = COLORS.trackEdge;
    ctx.fillRect(px - 1, 35, pipW + 2, 7);
    ctx.fillStyle = i < pipsLit ? (shield.active ? theme.gold : COLORS.dim) : COLORS.track;
    ctx.fillRect(px, 36, pipW, 5);
  }

  // Charge bar: fills toward level 1, then level 2. The tick marks level 1.
  const c1 = weapon.cfg.chargeSeconds.level1;
  const c2 = weapon.cfg.chargeSeconds.level2;
  let chgFrac = 0;
  let chgColor = theme.primary;
  if (weapon.charging) {
    chgFrac = Math.min(1, c2 > 0 ? weapon.chargeTime / c2 : 1);
    chgColor = weapon.chargeLevel >= 2 ? theme.core : (weapon.chargeLevel >= 1 ? theme.gold : theme.primary);
  }
  row('CHG', 47, 4, chgFrac, chgColor, weapon.charging ? theme.gold : COLORS.dim);
  if (c1 > 0 && c2 > c1) {
    const tickX = barX + Math.round(barW * (c1 / c2));
    ctx.fillStyle = COLORS.trackEdge;
    ctx.fillRect(tickX, 46, 1, 6);
  }

  // Extra lives badge at the top right of the panel.
  const lives = game.stage ? game.stage.lives : 0;
  const heartX = x + w - 26;
  const heartY = 15;
  const heartColor = lives > 1 ? palette.sparkGold : COLORS.healthLow;
  ctx.fillStyle = heartColor;
  ctx.fillRect(heartX, heartY, 3, 2);
  ctx.fillRect(heartX + 4, heartY, 3, 2);
  ctx.fillRect(heartX, heartY + 2, 7, 3);
  ctx.fillRect(heartX + 1, heartY + 5, 5, 2);
  ctx.fillRect(heartX + 2, heartY + 7, 3, 2);
  ctx.fillStyle = palette.sparkCore;
  ctx.fillRect(heartX + 1, heartY + 1, 1, 1);
  ctx.fillStyle = lives > 1 ? COLORS.text : COLORS.healthLow;
  ctx.textAlign = 'right';
  ctx.fillText(`×${lives}`, x + w - 5, 14);

  // Active character chip below the main panel: power swatch, name, and weapon.
  if (activeDef) {
    const chipY = y + h + 4;
    const chipH = 15;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(x, chipY, w, chipH);
    ctx.strokeStyle = theme.primary;
    ctx.strokeRect(x + 0.5, chipY + 0.5, w - 1, chipH - 1);
    ctx.fillStyle = theme.dark;
    ctx.fillRect(x + 5, chipY + 3, 9, 9);
    ctx.fillStyle = theme.primary;
    ctx.fillRect(x + 6, chipY + 4, 7, 7);
    ctx.fillStyle = theme.light;
    ctx.fillRect(x + 7, chipY + 5, 3, 2);
    ctx.fillStyle = COLORS.trackEdge;
    ctx.fillRect(x + 18, chipY + 3, 1, 9);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(activeDef.name, x + 23, chipY + 4);
    const nameW = ctx.measureText(activeDef.name).width;
    ctx.fillStyle = theme.primary;
    ctx.fillText((activeDef.weaponName ?? '').toUpperCase(), x + 23 + nameW + 5, chipY + 4);
  }
  ctx.restore();

  drawBossBar(ctx, game, palette);
}

// Step 5 boss health bar: fixed screen position, split into clear segments.
// The bar only drops a segment when its hit count is used up (one hit by
// default). BossSystem owns the values so this function only displays them.
function drawBossBar(ctx, game, palette) {
  const bossRoom = game.bossSystem;
  if (!bossRoom || !bossRoom.barVisible() || !bossRoom.boss) return;
  const boss = bossRoom.boss;
  const cfg = game.settings.boss.bar;
  const { x, y, width, height, segmentGap, frame, labelY } = cfg;
  const outline = palette.bossOutline ?? '#1a1226';
  const gold = palette.bossGold ?? palette.sparkGold;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Boss name and a fixed frame. Nothing here follows the camera or the boss.
  ctx.font = 'bold 7px "Lucida Console", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = outline;
  ctx.fillText(boss.name, x + width / 2 + 1, labelY + 1);
  ctx.fillStyle = palette.sparkCore;
  ctx.fillText(boss.name, x + width / 2, labelY);

  // Step 8D: multi-phase bosses show the active phase at the right end.
  if (boss.maxPhase > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = outline;
    ctx.fillText(boss.phaseName, x + width + 1, labelY + 1);
    ctx.fillStyle = gold;
    ctx.fillText(boss.phaseName, x + width, labelY);
    ctx.textAlign = 'center';
  }

  ctx.fillStyle = outline;
  ctx.fillRect(x - frame, y - frame, width + frame * 2, height + frame * 2);
  ctx.fillStyle = gold;
  ctx.fillRect(x - frame + 1, y - frame + 1, width + frame * 2 - 2, 1);
  ctx.fillRect(x - frame + 1, y + height + frame - 2, width + frame * 2 - 2, 1);
  ctx.fillRect(x - frame + 1, y - frame + 1, 1, height + frame * 2 - 2);
  ctx.fillRect(x + width + frame - 2, y - frame + 1, 1, height + frame * 2 - 2);
  ctx.fillStyle = palette.bossWallDark ?? '#231a2b';
  ctx.fillRect(x, y, width, height);

  const count = Math.max(1, boss.maxSegments);
  const rawW = (width - segmentGap * (count - 1)) / count;
  for (let i = 0; i < count; i++) {
    const start = x + i * (rawW + segmentGap);
    const sx = Math.round(start);
    const sw = Math.max(1, Math.round(start + rawW) - sx);
    ctx.fillStyle = palette.chasmDark ?? '#0f0c22';
    ctx.fillRect(sx, y, sw, height);
    let frac = 0;
    if (i < boss.segments) {
      frac = i === boss.segments - 1
        ? Math.max(0, 1 - boss.segmentHits / boss.hitsPerSegment)
        : 1;
    }
    const fw = Math.round(sw * frac);
    if (fw > 0) {
      ctx.fillStyle = palette.bossCore;
      ctx.fillRect(sx, y, fw, height);
      ctx.fillStyle = palette.bossCoreLight;
      ctx.fillRect(sx, y, fw, 3);
      ctx.fillStyle = palette.bossCoreDark;
      ctx.fillRect(sx, y + height - 2, fw, 2);
    }
  }

  // Empty bar flashes white for a moment when the defeat sequence starts.
  if (bossRoom.phase === 'defeat' && bossRoom.defeatFlashTimer > 0) {
    ctx.globalAlpha = Math.min(1, bossRoom.defeatFlashTimer * 3);
    ctx.fillStyle = palette.sparkCore;
    ctx.fillRect(x, y, width, 2);
    ctx.globalAlpha = 1;
  }
  // Step 8D: the bar pulses while a multi-phase boss fills its next health bar.
  if (bossRoom.phaseShiftTimer > 0) {
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(bossRoom.time * 18));
    ctx.fillStyle = palette.sparkCore;
    ctx.fillRect(x, y, width, height);
    ctx.globalAlpha = 1;
  }
  // Final boss with all 3 rainbow gems: the easier values are active.
  if (bossRoom.gemEaseActive) {
    ctx.textAlign = 'center';
    ctx.fillStyle = outline;
    ctx.fillText('3 GEMS - RIFT WEAKENED', x + width / 2 + 1, y + height + 10);
    ctx.fillStyle = palette.spark ?? '#39e6ff';
    ctx.fillText('3 GEMS - RIFT WEAKENED', x + width / 2, y + height + 9);
  }
  ctx.restore();
}
