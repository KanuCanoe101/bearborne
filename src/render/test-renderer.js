import { drawHud } from './hud.js';
import { drawStageOverlays } from './overlays.js';
import {
  drawBossChamberBackdrop,
  drawBossEntryDoor,
  drawBossDoor,
  drawBoss,
  drawBossProjectiles,
  drawBossHazards,
  drawBossIceWalls,
  drawRiftBackdrop
} from './boss-art.js';
import {
  drawPowerShot,
  drawPowerShield,
  drawPowerCharge,
  drawGroundFires,
  drawImpactBursts
} from './power-art.js';
import { drawMenuScreens, drawStageFlowOverlays } from './menu-screens.js';
import { DEFAULT_PALETTE } from './default-palette.js';
import { drawCanyonBackdrop, drawAshfallBackdrop, drawVolcanoBackdrop } from './backdrops.js';
import {
  drawPinesBackdrop,
  drawCavernBackdrop,
  drawBlizzardBackdrop,
  drawGlacierBackdrop
} from './winter-backdrops.js';
import {
  drawCityBackdrop,
  drawFactoryBackdrop,
  drawChemPlantBackdrop,
  drawToxicDumpBackdrop
} from './urban-backdrops.js';
import {
  worldEnemyColors,
  drawWorldEnemy,
  drawEnemyShot,
  drawHazards,
  drawGadgets,
  drawGemPickup
} from './world-art.js';

// Test-stage renderer with a section camera and parallax layers.
// The camera shows one 480x272 view of the 1920x272 "Dunes Dojo" map.
function pxCircle(ctx, cx, cy, r, color, step = 3) {
  ctx.fillStyle = color;
  const rr = r * r;
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      if (x * x + y * y <= rr) ctx.fillRect(cx + x, cy + y, step, step);
    }
  }
}

function hash(col, row) {
  return (col * 374761393 + row * 668265263) >>> 0;
}

function mod(n, m) {
  return ((n % m) + m) % m;
}

export class TestRenderer {
  constructor(canvas, level, assets, animations, settings, bossData = null) {
    this.ctx = canvas.getContext('2d');
    this.level = level;
    this.assets = assets;
    this.animations = animations;
    this.settings = settings;
    this.bossData = bossData;
    // Step 8A: level palettes only override theme keys over the base palette.
    this.palette = { ...DEFAULT_PALETTE, ...(level.palette ?? {}) };
    this.T = level.tileSize;
    this.W = settings.screen.width;
    this.H = settings.screen.height;
    this.cell = settings.sprite.cell;
    this.ctx.imageSmoothingEnabled = false;
    this.view = { assets, animations };
  }

  draw(game) {
    const ctx = this.ctx;
    const camX = game.camera.viewX;
    const camY = game.camera.viewY;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.W, this.H);

    // Step 7: title, intro, stage select, save files, options, ending, and
    // credits draw in their own screens instead of the stage view.
    if (game.flow?.isMenuScreen()) {
      drawMenuScreens(ctx, game, this.W, this.H, this.view);
      return;
    }

    // Background layers scroll slower than the playfield. The boss room uses
    // a fixed chamber backdrop instead of the outdoor parallax layers.
    const bossRoom = game.bossSystem;
    if (bossRoom && bossRoom.inRoom) {
      drawBossChamberBackdrop(ctx, this.palette, this.W, this.H, bossRoom.time, bossRoom.room?.theme ?? 'volcano');
    } else {
      this.drawBackground(camX, game.testRange.time);
    }

    // Gameplay layer in world space. Whole-pixel camera offsets keep the
    // tiles, moving platforms, and player pixel-aligned.
    ctx.save();
    ctx.translate(-camX, -camY);
    this.drawChasm();
    this.drawTiles(camX, camY);
    this.drawPlatformTracks(game.platforms.list);
    this.drawPlatforms(game.platforms.list);
    const exitLocked = Boolean(bossRoom?.entryDoor && bossRoom?.boss && !bossRoom.boss.defeated);
    this.drawExit(game.stage.exit, exitLocked);
    this.drawCheckpoints(game.stage.checkpoints, game.testRange.time);
    this.drawGates(game.stage.gates);
    drawBossEntryDoor(ctx, bossRoom, this.palette, bossRoom?.time ?? 0);
    drawBossDoor(ctx, bossRoom, this.palette);
    drawBossHazards(ctx, bossRoom?.hazards ?? [], this.palette, bossRoom?.time ?? 0, bossRoom?.room?.theme ?? 'volcano');
    this.drawBarriers(game.barriers, game.testRange.time);
    drawGadgets(ctx, game.gadgets, game.testRange.time, this.palette, 'base');
    drawHazards(ctx, game.hazards?.list ?? [], game.testRange.time, this.palette);
    drawGroundFires(ctx, game.weapon.groundFires, game.testRange.time);
    this.drawPickups(game.testRange.pickups, game.testRange.time);
    this.drawTargets(game.testRange.targets, game.testRange.time);
    drawImpactBursts(ctx, game.weapon.impactBursts, game.testRange.time, game.characters);
    this.drawTestShots(game.testRange.testShots);
    this.drawEnemies(game.enemySystem.enemies, game.testRange.time);
    this.drawEnemyShots(game.enemySystem.projectiles, game.testRange.time);
    drawBoss(ctx, bossRoom, this.bossData, this.palette);
    drawBossProjectiles(ctx, bossRoom?.projectiles ?? [], this.palette, bossRoom?.time ?? 0, bossRoom?.room?.theme ?? 'volcano');
    // Step 8B: Glacier Mammoth ice walls and freeze breath stream.
    drawBossIceWalls(ctx, bossRoom, this.palette, bossRoom?.time ?? 0);
    this.drawPlayer(game.player);
    for (const shot of game.weapon.shots) {
      drawPowerShot(ctx, shot, game.characters.get(shot.characterId), this.palette);
    }
    drawPowerShield(ctx, game.player, game.shield, game.characters.activeDef, game.testRange.time);
    drawPowerCharge(ctx, game.player, game.weapon, game.characters.activeDef);
    // Dark areas sit above the player until Kanu powers their generators.
    drawGadgets(ctx, game.gadgets, game.testRange.time, this.palette, 'dark');
    if (game.showHitboxes) this.drawHitboxes(game);
    ctx.restore();

    // HUD and stage overlays stay fixed in screen space above the playfield.
    drawHud(ctx, game, this.palette);
    drawStageOverlays(ctx, game, this.W, this.H, this.palette);
    drawStageFlowOverlays(ctx, game, this.W, this.H);

    // Room change fade: the camera cuts to the next room while the screen is
    // black, so the screen never shows two rooms at once.
    const fade = game.camera?.fade;
    if (fade && fade.alpha > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fade.alpha));
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.restore();
    }
  }

  // ---------- background (parallax) ----------

  drawBackground(camX, time = 0) {
    const ctx = this.ctx;
    const p = this.palette;
    const W = this.W;
    const H = this.H;

    // Step 8A: each World 1 level picks its own backdrop in its JSON.
    const backdrop = this.level.backdrop ?? 'dunes';
    if (backdrop === 'canyon') { drawCanyonBackdrop(ctx, camX, p, W, H, time); return; }
    if (backdrop === 'ashfall') { drawAshfallBackdrop(ctx, camX, p, W, H, time); return; }
    if (backdrop === 'volcano') { drawVolcanoBackdrop(ctx, camX, p, W, H, time); return; }
    // Step 8B: World 2 backdrops.
    if (backdrop === 'pines') { drawPinesBackdrop(ctx, camX, p, W, H, time); return; }
    if (backdrop === 'cavern') { drawCavernBackdrop(ctx, camX, p, W, H, time); return; }
    if (backdrop === 'blizzard') { drawBlizzardBackdrop(ctx, camX, p, W, H, time); return; }
    if (backdrop === 'glacier') { drawGlacierBackdrop(ctx, camX, p, W, H, time); return; }
    // Step 8D: final boss stage approach.
    if (backdrop === 'rift') { drawRiftBackdrop(ctx, camX, p, W, H, time); return; }
    // Step 8C: World 3 backdrops.
    if (backdrop === 'city') { drawCityBackdrop(ctx, camX, p, W, H, time); return; }
    if (backdrop === 'factory') { drawFactoryBackdrop(ctx, camX, p, W, H, time); return; }
    if (backdrop === 'chemplant') { drawChemPlantBackdrop(ctx, camX, p, W, H, time); return; }
    if (backdrop === 'toxicdump') { drawToxicDumpBackdrop(ctx, camX, p, W, H, time); return; }

    // Banded sky stays fixed.
    const bands = [
      [0, 30, p.skyTop],
      [30, 66, p.skyMid],
      [96, 34, p.skyLow],
      [130, H - 130, p.skyGlow]
    ];
    for (const [y, h, color] of bands) {
      ctx.fillStyle = color;
      ctx.fillRect(0, y, W, h);
    }

    // Sun: very slow sky drift.
    const sunX = Math.round(402 - camX * 0.035);
    pxCircle(ctx, sunX, 48, 27, p.sunRing, 3);
    pxCircle(ctx, sunX, 48, 21, p.sun, 3);

    this.drawCloudLayer(camX);

    // Far dunes, then far ruins, then near dunes.
    this.drawDune(camX, 0.22, 170, 16, 0.015, 0.4, p.duneFar, p.duneFarShade);
    this.drawRuinLayer(camX);
    this.drawDune(camX, 0.44, 190, 12, 0.022, 1.7, p.duneNear, p.duneNearShade);

    // Flat sand bands below the dunes.
    ctx.fillStyle = p.duneNearShade;
    ctx.fillRect(0, 206, W, H - 206);
    ctx.fillStyle = p.duneFarShade;
    ctx.fillRect(0, 218, W, H - 218);

    // Cacti sit in front of the near ground and move a little faster.
    this.drawCactusLayer(camX);
  }

  drawCloudLayer(camX) {
    const shift = camX * 0.09;
    const spacing = 165;
    const first = Math.floor((shift - 90) / spacing);
    const last = Math.ceil((shift + this.W + 90) / spacing);
    for (let i = first; i <= last; i++) {
      const k = mod(i, 3);
      const x = Math.round(i * spacing - shift + [0, 55, 20][k]);
      const y = 26 + mod((i + 7) * 29, 5) * 9;
      this.drawCloud(x, y, [0.9, 0.65, 1.05][k]);
    }
  }

  drawCloud(x, y, scale) {
    const ctx = this.ctx;
    const p = this.palette;
    const s = Math.max(2, Math.round(4 * scale));
    const blocks = [
      [0, 2, 8, 2],
      [2, 1, 5, 1],
      [7, 1, 3, 1],
      [1, 4, 7, 1]
    ];
    for (const [bx, by, bw, bh] of blocks) {
      ctx.fillStyle = p.cloud;
      ctx.fillRect(x + bx * s, y + by * s, bw * s, bh * s);
    }
    for (const [bx, by, bw] of [[2, 4, 5], [3, 3, 3]]) {
      ctx.fillStyle = p.cloudShade;
      ctx.fillRect(x + bx * s, y + by * s, bw * s, s);
    }
  }

  // Draws 4 px columns across the view. The wave depends on world x plus the
  // layer offset, so it scrolls without seams.
  drawDune(camX, factor, baseY, amp, freq, phase, color, shade) {
    const ctx = this.ctx;
    const W = this.W;
    const H = this.H;
    for (let x = 0; x < W; x += 4) {
      const wx = x + camX * factor;
      const wave = Math.sin(wx * freq + phase) * amp + Math.sin(wx * freq * 2.3 + phase * 1.7) * amp * 0.32;
      const y = Math.round(baseY + wave);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 4, Math.max(0, H - y));
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 4, 6);
      // Wind lines on the dune face.
      if (mod(Math.floor(wx / 4), 13) === 5) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y + 14, 12, 2);
      }
    }
  }

  drawRuinLayer(camX) {
    const shift = camX * 0.32;
    const spacing = 310;
    const first = Math.floor((shift - 100) / spacing);
    const last = Math.ceil((shift + this.W + 100) / spacing);
    const baseY = 188;
    const widths = [64, 44, 0, 54];
    const heights = [52, 40, 0, 46];
    const offsets = [0, 70, 0, 110];
    for (let i = first; i <= last; i++) {
      const k = mod(i, 4);
      if (widths[k] === 0) continue;
      const x = Math.round(i * spacing - shift + offsets[k]);
      this.drawRuin(x, baseY - heights[k], widths[k], heights[k]);
    }
  }

  drawRuin(x, y, width, height) {
    const ctx = this.ctx;
    const p = this.palette;
    const pillar = 14;
    const baseY = y + height;
    // Left pillar, right pillar, broken lintel.
    for (const [px, top] of [[x, y + 8], [x + width - pillar, y]]) {
      ctx.fillStyle = p.ruin;
      ctx.fillRect(px, top, pillar, baseY - top);
      ctx.fillStyle = p.ruinLight;
      ctx.fillRect(px, top, 3, baseY - top);
      ctx.fillStyle = p.ruinShade;
      ctx.fillRect(px + pillar - 3, top, 3, baseY - top);
      for (let ly = top + 10; ly < baseY; ly += 12) {
        ctx.fillStyle = p.ruinShade;
        ctx.fillRect(px + 4, ly, pillar - 8, 1);
      }
    }
    ctx.fillStyle = p.ruin;
    ctx.fillRect(x - 3, y + 2, width + 6, 10);
    ctx.fillStyle = p.ruinLight;
    ctx.fillRect(x - 3, y + 2, width + 6, 3);
    ctx.fillStyle = p.ruinShade;
    ctx.fillRect(x + Math.floor(width * 0.45), y + 5, Math.floor(width * 0.22), 7);
    ctx.fillRect(x + 12, y + 12, 3, 5);
  }

  drawCactusLayer(camX) {
    const shift = camX * 0.58;
    const spacing = 185;
    const first = Math.floor((shift - 60) / spacing);
    const last = Math.ceil((shift + this.W + 60) / spacing);
    const baseY = 212;
    const heights = [28, 0, 36];
    const offsets = [0, 0, 75];
    for (let i = first; i <= last; i++) {
      const k = mod(i, 3);
      if (heights[k] === 0) continue;
      const x = Math.round(i * spacing - shift + offsets[k]);
      this.drawCactus(x, baseY, heights[k]);
    }
  }

  drawCactus(x, y, h) {
    const ctx = this.ctx;
    const p = this.palette;
    ctx.fillStyle = p.cactusShade;
    ctx.fillRect(x, y - h + 6, 8, h);
    ctx.fillStyle = p.cactus;
    ctx.fillRect(x, y - h + 6, 6, h);
    ctx.fillRect(x + 1, y - h + 2, 4, 5);
    ctx.fillStyle = p.cactusShade;
    ctx.fillRect(x - 7, y - h + 18, 7, 5);
    ctx.fillRect(x - 7, y - h + 10, 4, 13);
    ctx.fillRect(x + 8, y - h + 12, 8, 5);
    ctx.fillRect(x + 12, y - h + 4, 4, 13);
    ctx.fillStyle = p.cactus;
    ctx.fillRect(x - 6, y - h + 18, 6, 3);
    ctx.fillRect(x + 9, y - h + 12, 7, 3);
    ctx.fillStyle = p.cactusShade;
    for (let ly = y - h + 14; ly < y; ly += 10) ctx.fillRect(x + 5, ly, 2, 3);
  }

  // Dark slots under the gaps in the floor row (the pit and the bridge gap).
  drawChasm() {
    const ctx = this.ctx;
    const p = this.palette;
    const T = this.T;
    const level = this.level;
    const topRow = level.rows - 3;
    const height = (level.rows - topRow) * T;
    // The chasm sits under the ground screen; upper screens have negative y.
    const baseY = (topRow - (level.rowOffset ?? 0)) * T;
    let gapStart = -1;
    for (let col = 0; col <= level.cols; col++) {
      const empty = col < level.cols && level.tiles[topRow][col] !== '#';
      if (empty && gapStart < 0) gapStart = col;
      if (!empty && gapStart >= 0) {
        const x = gapStart * T;
        const w = (col - gapStart) * T;
        ctx.fillStyle = p.chasm;
        ctx.fillRect(x, baseY, w, height);
        ctx.fillStyle = p.chasmLight;
        ctx.fillRect(x, baseY, 4, height);
        ctx.fillStyle = p.chasmDark;
        ctx.fillRect(x + w - 4, baseY, 4, height);
        gapStart = -1;
      }
    }
  }

  // ---------- tiles ----------

  drawTiles(camX, camY = 0) {
    const T = this.T;
    const tiles = this.level.tiles;
    const offset = this.level.rowOffset ?? 0;
    const firstCol = Math.max(0, Math.floor(camX / T) - 1);
    const lastCol = Math.min(this.level.cols - 1, Math.floor((camX + this.W) / T) + 1);
    const firstRow = Math.max(0, Math.floor(camY / T) + offset - 1);
    const lastRow = Math.min(tiles.length - 1, Math.floor((camY + this.H) / T) + offset + 1);
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const tile = tiles[row][col];
        const x = col * T;
        const y = (row - offset) * T;
        if (tile === '#') this.drawSolidTile(x, y, col, row);
        else if (tile === '=') this.drawOneWayTile(x, y);
        else if (tile === 'L') this.drawLadderTile(x, y);
        else if (tile === '^') this.drawSpikeTile(x, y);
      }
    }
  }

  drawSolidTile(x, y, col, row) {
    const ctx = this.ctx;
    const T = this.T;
    const p = this.palette;
    const above = row > 0 ? this.level.tiles[row - 1][col] : '.';
    const below = row < this.level.tiles.length - 1 ? this.level.tiles[row + 1][col] : '.';
    const left = col > 0 ? this.level.tiles[row][col - 1] : '#';
    const right = col < this.level.cols - 1 ? this.level.tiles[row][col + 1] : '#';

    ctx.fillStyle = p.tile;
    ctx.fillRect(x, y, T, T);

    // Warm block faces and small speckles.
    const hsh = hash(col, row);
    ctx.fillStyle = (hsh % 3 === 0) ? p.tileLight : p.speck;
    ctx.fillRect(x + 3 + (hsh % 7), y + 7 + ((hsh >> 3) % 5), 2, 2);
    ctx.fillRect(x + 9 + ((hsh >> 5) % 4), y + 4 + ((hsh >> 7) % 7), 2, 1);
    if ((hsh >> 9) % 4 === 0) {
      ctx.fillStyle = p.tileDark;
      ctx.fillRect(x + 2, y + 11, 4, 2);
    }

    // Quarry block seams.
    if ((col + row) % 2 === 0) {
      ctx.fillStyle = p.tileDark;
      ctx.fillRect(x + 8, y + 6, 1, 8);
    }

    if (left !== '#') {
      ctx.fillStyle = p.tileLight;
      ctx.fillRect(x, y + 3, 2, T - 5);
    }
    if (right !== '#') {
      ctx.fillStyle = p.tileDark;
      ctx.fillRect(x + T - 2, y + 3, 2, T - 3);
    }
    if (below !== '#') {
      ctx.fillStyle = p.tileDark;
      ctx.fillRect(x, y + T - 3, T, 3);
      ctx.fillStyle = p.tileDeep;
      ctx.fillRect(x, y + T - 1, T, 1);
    }
    if (above !== '#') {
      ctx.fillStyle = p.tileTop;
      ctx.fillRect(x, y, T, 3);
      ctx.fillStyle = p.tileLight;
      ctx.fillRect(x, y + 3, T, 2);
    }
  }

  drawOneWayTile(x, y) {
    const ctx = this.ctx;
    const T = this.T;
    const p = this.palette;
    // A slim wooden-and-stone walkway: stand on top, jump through below.
    ctx.fillStyle = p.platformTop;
    ctx.fillRect(x, y, T, 4);
    ctx.fillStyle = p.platformBody;
    ctx.fillRect(x, y + 4, T, 4);
    ctx.fillStyle = p.platformDark;
    ctx.fillRect(x, y + 8, T, 2);
    ctx.fillRect(x + 3, y + 10, 2, 3);
    ctx.fillRect(x + T - 5, y + 10, 2, 3);
    ctx.fillRect(x + 7, y + 3, 2, 2);
    ctx.fillRect(x + 13, y + 5, 2, 2);
    ctx.fillStyle = p.platformTop;
    ctx.fillRect(x + 1, y + 1, 3, 1);
  }

  drawLadderTile(x, y) {
    const ctx = this.ctx;
    const T = this.T;
    const p = this.palette;
    ctx.fillStyle = p.ladderRail;
    ctx.fillRect(x + 2, y, 3, T);
    ctx.fillRect(x + 11, y, 3, T);
    ctx.fillStyle = p.ladderLight;
    ctx.fillRect(x + 2, y, 1, T);
    ctx.fillRect(x + 11, y, 1, T);
    for (const ry of [2, 8, 14]) {
      ctx.fillStyle = p.ladderRail;
      ctx.fillRect(x + 4, y + ry, 8, 2);
      ctx.fillStyle = p.ladderLight;
      ctx.fillRect(x + 4, y + ry, 8, 1);
    }
  }

  drawSpikeTile(x, y) {
    const ctx = this.ctx;
    const p = this.palette;
    const T = this.T;
    // Dark lip sits under three steel spikes. Hazard box: x+2..x+14, y+4..y+16.
    ctx.fillStyle = p.spikeDark;
    ctx.fillRect(x + 1, y + T - 3, T - 2, 3);
    for (let i = 0; i < 3; i++) {
      const bx = x + 2 + i * 4;
      ctx.fillStyle = p.spike;
      ctx.fillRect(bx, y + 12, 4, 4);
      ctx.fillRect(bx + 1, y + 8, 2, 4);
      ctx.fillRect(bx + 1, y + 4, 2, 4);
      ctx.fillStyle = p.spikeLight;
      ctx.fillRect(bx + 1, y + 4, 1, 6);
      ctx.fillRect(bx, y + 12, 1, 3);
      ctx.fillStyle = p.spikeDark;
      ctx.fillRect(bx + 3, y + 12, 1, 4);
      ctx.fillRect(bx + 2, y + 10, 1, 2);
    }
  }

  // ---------- moving platforms ----------

  drawPlatformTracks(platforms) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const mp of platforms) {
      const range = mp.range ?? 0;
      ctx.fillStyle = p.track;
      if (mp.axis === 'x') {
        const trackY = Math.round(mp.baseY + mp.h + 8);
        for (let x = mp.baseX - range; x < mp.baseX + mp.w + range; x += 8) {
          ctx.fillRect(Math.round(x), trackY, 4, 2);
        }
        ctx.fillRect(Math.round(mp.baseX - range - 2), trackY - 3, 2, 8);
        ctx.fillRect(Math.round(mp.baseX + mp.w + range), trackY - 3, 2, 8);
      } else {
        const trackX = Math.round(mp.baseX - 8);
        for (let y = mp.baseY - range; y < mp.baseY + mp.h + range; y += 8) {
          ctx.fillRect(trackX, Math.round(y), 2, 4);
        }
        ctx.fillRect(trackX - 3, Math.round(mp.baseY - range - 2), 8, 2);
        ctx.fillRect(trackX - 3, Math.round(mp.baseY + mp.h + range), 8, 2);
      }
    }
  }

  drawPlatforms(platforms) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const mp of platforms) {
      const x = Math.round(mp.x);
      const y = Math.round(mp.y);
      ctx.fillStyle = p.liftDark;
      ctx.fillRect(x, y, mp.w, mp.h);
      ctx.fillStyle = p.liftBody;
      ctx.fillRect(x + 1, y + 2, mp.w - 2, mp.h - 4);
      ctx.fillStyle = p.liftTop;
      ctx.fillRect(x + 2, y, mp.w - 4, 3);
      // Rivets and bright ends so the ride is easy to read.
      ctx.fillStyle = p.liftDark;
      for (let bx = x + 6; bx < x + mp.w - 4; bx += 12) ctx.fillRect(bx, y + 4, 2, 2);
      ctx.fillStyle = p.liftGlow;
      ctx.fillRect(x + 3, y + 3, 3, 2);
      ctx.fillRect(x + mp.w - 6, y + 3, 3, 2);
    }
  }

  // ---------- Step 4 stage props ----------

  // Golden arch when the exit is open. While the world boss still stands, the
  // arch is drawn in gate colors with a lock orb, so the player can see that
  // jumping over the stone door does not open the way out.
  drawExit(exit, locked = false) {
    if (!exit) return;
    const ctx = this.ctx;
    const p = this.palette;
    const x = Math.round(exit.x);
    const y = Math.round(exit.y);
    const w = exit.w;
    const h = exit.h;
    const frame = locked ? p.gateBody : p.exitGold;
    const dark = locked ? p.gateDark : p.exitDark;
    const glow = locked ? p.gateLock : p.exitLight;
    ctx.fillStyle = dark;
    ctx.fillRect(x, y, w, 5);
    ctx.fillRect(x, y, 4, h);
    ctx.fillRect(x + w - 4, y, 4, h);
    ctx.fillStyle = frame;
    ctx.fillRect(x + 4, y + 5, w - 8, h - 5);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 6, y + 9, w - 12, h - 13);
    const cx = x + Math.floor(w / 2);
    const cy = y + Math.floor(h / 2) + 2;
    pxCircle(ctx, cx, cy, 7, frame, 2);
    pxCircle(ctx, cx, cy, 4, glow, 2);
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 1, y + 1, 2, 2);
    ctx.fillStyle = frame;
    ctx.fillRect(x + w - 7, y + 8, 2, 2);
    ctx.fillRect(x + 5, y + h - 12, 2, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 4, y + h - 4, w - 8, 4);
  }

  drawCheckpoints(checkpoints, time) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const cp of checkpoints) {
      const x = Math.round(cp.x);
      const y = Math.round(cp.y);
      const w = cp.w;
      const h = cp.h;
      const on = cp.active;
      const cx = x + Math.floor(w / 2);
      const cy = y + 5;
      // Base, post, and small flag.
      ctx.fillStyle = p.gateDark;
      ctx.fillRect(x, y + h - 4, w, 4);
      ctx.fillStyle = p.gateBody;
      ctx.fillRect(x + 2, y + h - 7, w - 4, 3);
      ctx.fillStyle = p.gateDark;
      ctx.fillRect(cx - 1, cy + 2, 3, h - 9);
      ctx.fillStyle = on ? p.checkpointOn : p.checkpointOff;
      ctx.fillRect(cx + 1, cy + 5, 5, 4);
      ctx.fillRect(cx + 4, cy + 9, 2, 2);
      // Lamp head.
      if (on) pxCircle(ctx, cx, cy, 9, 'rgba(57, 230, 255, 0.16)', 3);
      pxCircle(ctx, cx, cy, 5, on ? p.checkpointOn : p.checkpointOff, 2);
      ctx.fillStyle = on ? p.checkpointLight : p.gateDark;
      ctx.fillRect(cx - 1, cy - 2, 2, 3);
      if (on) {
        const pulse = 2 + Math.floor((Math.sin(time * 6) * 0.5 + 0.5) * 5);
        ctx.fillStyle = p.checkpointLight;
        ctx.fillRect(cx - 5 - pulse, cy - 6, 2, 2);
        ctx.fillRect(cx + 4 + pulse, cy - 2, 2, 2);
        ctx.fillRect(cx - 3 - pulse, cy + 5, 2, 2);
      }
      if (cp.flash > 0) {
        ctx.fillStyle = p.checkpointLight;
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          const rr = 10 + Math.round((1 - cp.flash / Math.max(0.01, this.settings.stage.checkpointFlashSeconds)) * 10);
          ctx.fillRect(Math.round(cx + Math.cos(a) * rr) - 1, Math.round(cy + Math.sin(a) * rr) - 1, 3, 3);
        }
      }
    }
  }

  drawGates(gates) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const g of gates) {
      const x = Math.round(g.x);
      const y = Math.round(g.y);
      const w = g.w;
      const h = g.h;
      // Top and bottom mounts stay in place whether the gate is open or shut.
      ctx.fillStyle = p.gateDark;
      ctx.fillRect(x, y, w, 8);
      ctx.fillRect(x, y + h - 8, w, 8);
      ctx.fillStyle = p.gateBody;
      ctx.fillRect(x + 1, y + 1, w - 2, 5);
      ctx.fillRect(x + 1, y + h - 7, w - 2, 5);
      ctx.fillStyle = p.gateLight;
      ctx.fillRect(x + 2, y + 1, w - 4, 1);
      ctx.fillRect(x + 2, y + h - 7, w - 4, 1);

      if (!g.open) {
        ctx.fillStyle = p.gateBody;
        ctx.fillRect(x + 1, y + 8, w - 2, h - 16);
        ctx.fillStyle = p.gateDark;
        ctx.fillRect(x + 1, y + 8, 2, h - 16);
        ctx.fillRect(x + w - 3, y + 8, 2, h - 16);
        for (let by = y + 11; by < y + h - 12; by += 12) {
          ctx.fillStyle = p.gateLight;
          ctx.fillRect(x + 4, by, w - 8, 2);
          ctx.fillStyle = p.gateDark;
          ctx.fillRect(x + 5, by + 4, 2, 3);
          ctx.fillRect(x + w - 7, by + 2, 2, 4);
        }
        const cy = Math.round(y + h / 2);
        pxCircle(ctx, x + w / 2, cy, 7, p.gateDark, 2);
        pxCircle(ctx, x + w / 2, cy, 4, g.requires.length ? p.gateLock : p.gateLight, 2);
        ctx.fillStyle = p.gateLight;
        ctx.fillRect(x + w / 2 - 1, cy - 1, 2, 2);
      } else {
        // Open: short stubs retract to the mounts and the middle is clear.
        ctx.fillStyle = p.gateBody;
        ctx.fillRect(x + 2, y + 8, w - 4, 6);
        ctx.fillRect(x + 2, y + h - 14, w - 4, 6);
        ctx.fillStyle = p.gateDark;
        ctx.fillRect(x + 5, y + 10, w - 10, 2);
        ctx.fillRect(x + 5, y + h - 12, w - 10, 2);
        if (g.openFlash > 0) {
          const k = Math.min(1, g.openFlash / Math.max(0.01, this.settings.stage.gateOpenFlashSeconds));
          ctx.globalAlpha = k * 0.7;
          ctx.fillStyle = p.sparkGold;
          for (let sy = y + 16; sy < y + h - 14; sy += 14) {
            ctx.fillRect(x + 1, sy, w - 2, 2);
          }
          ctx.fillStyle = p.gateLight;
          ctx.fillRect(x + 3, y + 14, w - 6, 4);
          ctx.fillRect(x + 3, y + h - 18, w - 6, 4);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  // ---------- pickups ----------

  drawPickups(pickups, time) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const pk of pickups) {
      if (!pk.active) continue;
      const bob = Math.round(Math.sin(time * 3 + pk.spawnX * 0.05) * 1.5);
      const x = Math.round(pk.x);
      const y = Math.round(pk.y) + bob;
      const w = pk.w;
      const h = pk.h;
      const kind = pk.kind ?? 'weapon';
      if (kind === 'gem') { drawGemPickup(ctx, pk, time, p); continue; }
      let body = p.pickupBody;
      let light = p.pickupLight;
      let core = p.pickupCore;
      let glow = 'rgba(57, 230, 255, 0.18)';
      if (kind === 'health') {
        body = p.healthBody; light = p.healthLight; core = p.healthCore;
        glow = 'rgba(63, 191, 116, 0.2)';
      } else if (kind === 'life') {
        body = p.lifeBody; light = p.lifeLight; core = p.lifeCore;
        glow = 'rgba(232, 185, 58, 0.22)';
      } else if (kind === 'large') {
        body = p.largeBody; light = p.largeLight; core = p.largeCore;
        glow = 'rgba(255, 212, 94, 0.26)';
      }
      const pad = kind === 'large' ? 4 : 2;
      ctx.fillStyle = glow;
      ctx.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
      // Colored capsule with a kind-specific icon.
      ctx.fillStyle = body;
      ctx.fillRect(x + 1, y, w - 2, h);
      ctx.fillRect(x, y + 2, w, h - 4);
      ctx.fillStyle = light;
      ctx.fillRect(x + 2, y + 2, 2, h - 4);
      ctx.fillRect(x + w - 3, y + 4, 1, h - 7);
      const mx = x + Math.floor(w / 2);
      if (kind === 'health') {
        // Medical cross.
        ctx.fillStyle = core;
        ctx.fillRect(mx - 1, y + 3, 2, 8);
        ctx.fillRect(mx - 3, y + 6, 6, 3);
      } else if (kind === 'life') {
        // Heart for an extra life.
        ctx.fillStyle = core;
        ctx.fillRect(mx - 3, y + 4, 2, 2);
        ctx.fillRect(mx + 1, y + 4, 2, 2);
        ctx.fillRect(mx - 3, y + 6, 6, 2);
        ctx.fillRect(mx - 2, y + 8, 4, 2);
        ctx.fillRect(mx - 1, y + 10, 2, 2);
        ctx.fillStyle = light;
        ctx.fillRect(mx - 2, y + 5, 1, 1);
      } else if (kind === 'large') {
        // Large supply: gold frame with a green health panel, a blue weapon
        // panel, a medical cross, and a lightning bolt.
        ctx.fillStyle = p.healthBody;
        ctx.fillRect(x + 2, y + 2, w - 4, 7);
        ctx.fillStyle = p.healthLight;
        ctx.fillRect(x + 2, y + 2, w - 4, 1);
        ctx.fillStyle = p.pickupBody;
        ctx.fillRect(x + 2, y + 11, w - 4, 6);
        ctx.fillStyle = p.pickupLight;
        ctx.fillRect(x + 2, y + 11, w - 4, 1);
        ctx.fillStyle = p.healthCore;
        ctx.fillRect(mx - 1, y + 3, 2, 5);
        ctx.fillRect(mx - 3, y + 5, 6, 2);
        ctx.fillStyle = p.pickupCore;
        ctx.fillRect(mx, y + 12, 2, 2);
        ctx.fillRect(mx - 1, y + 14, 2, 2);
        ctx.fillRect(mx - 2, y + 16, 2, 1);
      } else {
        // Lightning bolt for weapon energy.
        ctx.fillStyle = core;
        ctx.fillRect(mx - 1, y + 3, 3, 3);
        ctx.fillRect(mx - 2, y + 5, 3, 3);
        ctx.fillRect(mx, y + 8, 2, 3);
      }
    }
  }

  // ---------- Step 4 enemies ----------

  drawPatrolShape(x, y, w, h, body, light, dark, eye, facing, frame) {
    const ctx = this.ctx;
    // Treads with a moving groove.
    ctx.fillStyle = dark;
    ctx.fillRect(x, y + h - 5, w, 5);
    const off = frame % 4;
    for (let i = -off; i < w; i += 4) {
      ctx.fillStyle = dark;
      ctx.fillRect(x + i, y + h - 5, 1, 5);
    }
    ctx.fillStyle = body;
    ctx.fillRect(x + 1, y + h - 4, w - 2, 1);
    // Body, head, and ear bumps.
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, y + 6, w - 4, h - 11);
    ctx.fillRect(x + 4, y + 1, w - 8, 6);
    ctx.fillStyle = light;
    ctx.fillRect(x + 4, y + 2, 2, 2);
    ctx.fillRect(x + w - 6, y + 2, 2, 2);
    ctx.fillRect(x + 2, y + 10, 2, h - 17);
    // Eye and front bumper.
    const ex = facing >= 0 ? x + w - 7 : x + 3;
    ctx.fillStyle = eye;
    ctx.fillRect(ex, y + 9, 3, 3);
    ctx.fillStyle = dark;
    ctx.fillRect(ex + (facing >= 0 ? 2 : 0), y + 10, 1, 2);
    ctx.fillRect(facing >= 0 ? x + w - 2 : x, y + 13, 2, 5);
  }

  drawTurretShape(x, y, w, h, body, light, dark, eye, facing) {
    const ctx = this.ctx;
    // Base and dome.
    ctx.fillStyle = dark;
    ctx.fillRect(x, y + h - 5, w, 5);
    ctx.fillRect(x + 2, y + h - 8, w - 4, 3);
    ctx.fillStyle = body;
    ctx.fillRect(x + 4, y + 8, w - 8, h - 14);
    ctx.fillRect(x + 6, y + 4, w - 12, 4);
    ctx.fillStyle = light;
    ctx.fillRect(x + 6, y + 8, 2, h - 16);
    // Barrel points toward Kanu.
    ctx.fillStyle = dark;
    if (facing >= 0) ctx.fillRect(x + w - 2, y + 10, 6, 5);
    else ctx.fillRect(x - 4, y + 10, 6, 5);
    ctx.fillStyle = body;
    if (facing >= 0) ctx.fillRect(x + w - 1, y + 11, 4, 2);
    else ctx.fillRect(x - 3, y + 11, 4, 2);
    // Eye lens and vent.
    const ex = facing >= 0 ? x + w - 8 : x + 4;
    pxCircle(ctx, ex + 1, y + 12, 2, eye, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 5, y + h - 10, w - 10, 1);
  }

  drawFlyerShape(x, y, w, h, body, light, dark, eye, facing, flap) {
    const ctx = this.ctx;
    const cx = x + Math.floor(w / 2);
    const cy = y + Math.floor(h / 2);
    // Flapping side fins.
    const wy = flap ? y + 3 : y + 6;
    ctx.fillStyle = dark;
    ctx.fillRect(x - 3, wy, 5, 3);
    ctx.fillRect(x + w - 2, wy, 5, 3);
    ctx.fillStyle = light;
    ctx.fillRect(x - 2, wy, 3, 1);
    ctx.fillRect(x + w - 1, wy, 3, 1);
    // Orb body.
    pxCircle(ctx, cx, cy, 7, dark, 2);
    pxCircle(ctx, cx, cy, 5, body, 2);
    ctx.fillStyle = light;
    ctx.fillRect(x + 4, y + 3, 3, 2);
    ctx.fillStyle = eye;
    const ex = facing >= 0 ? x + w - 8 : x + 5;
    ctx.fillRect(ex, y + 7, 3, 3);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 1, y + h - 1, 2, 2);
  }

  drawEnemies(enemies, time) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const e of enemies) {
      if (!e.spawned) continue;
      const x = Math.round(e.x);
      const y = Math.round(e.y);
      const cx = Math.round(e.centerX);
      const cy = Math.round(e.centerY);

      if (e.defeated) {
        if (e.defeatFlash > 0) {
          pxCircle(ctx, cx, cy, 9, p.sparkGold, 3);
          pxCircle(ctx, cx, cy, 5, p.sparkCore, 2);
          ctx.fillStyle = p.sparkGold;
          for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3 + 0.4;
            const rr = 11 + (i % 2) * 3;
            ctx.fillRect(Math.round(cx + Math.cos(a) * rr) - 1, Math.round(cy + Math.sin(a) * rr) - 1, 3, 3);
          }
          ctx.fillStyle = p.sparkCore;
          ctx.fillRect(cx - 1, cy - 11, 2, 4);
          ctx.fillRect(cx - 1, cy + 7, 2, 4);
          ctx.fillRect(cx - 11, cy - 1, 4, 2);
          ctx.fillRect(cx + 7, cy - 1, 4, 2);
        }
        continue;
      }

      const stunned = e.stunTimer > 0;
      const controlled = stunned || (e.frozenTimer ?? 0) > 0 || (e.holdTimer ?? 0) > 0;
      const flash = e.hitFlashTimer > 0;
      const tellActive = e.mode === 'tell' && !controlled;
      const tellBlink = e.isTelling();
      let body = p.patrolBody;
      let light = p.patrolLight;
      let dark = p.patrolDark;
      if (e.type === 'turret') { body = p.turretBody; light = p.turretLight; dark = p.turretDark; }
      else if (e.type === 'flyer') { body = p.flyerBody; light = p.flyerLight; dark = p.flyerDark; }
      if (tellBlink) { body = p.sparkCore; light = p.sparkGold; dark = p.sparkGold; }
      if (flash) { body = p.sparkGold; light = p.sparkCore; dark = p.sparkGold; }
      const eye = controlled ? p.targetStun : (tellActive ? p.targetCore : p.sparkCore);
      const frame = Math.floor(time * 9);

      if (e.type === 'patrol') {
        this.drawPatrolShape(x, y, e.w, e.h, body, light, dark, eye, e.facing, frame);
      } else if (e.type === 'turret') {
        this.drawTurretShape(x, y, e.w, e.h, body, light, dark, eye, e.facing);
      } else if (e.type === 'flyer') {
        this.drawFlyerShape(x, y, e.w, e.h, body, light, dark, eye, e.facing, frame % 2 === 0);
      } else {
        // Step 8A world enemies.
        const colors = worldEnemyColors(e.type, e.hard);
        colors.eye = eye;
        if (tellBlink) { colors.body = p.sparkCore; colors.light = p.sparkGold; colors.dark = p.sparkGold; }
        if (flash) { colors.body = p.sparkGold; colors.light = p.sparkCore; colors.dark = p.sparkGold; }
        drawWorldEnemy(ctx, e, colors, time, p);
      }

      // Shield stun sparks orbit the enemy.
      if (stunned) {
        ctx.fillStyle = p.targetStun;
        for (let i = 0; i < 3; i++) {
          const a = time * 7 + i * 2.094;
          const bx = Math.round(cx + Math.cos(a) * 13);
          const by = Math.round(y + 5 + Math.sin(a) * 4);
          ctx.fillRect(bx - 1, by - 1, 3, 3);
          ctx.fillRect(bx - 3, by, 1, 1);
          ctx.fillRect(bx + 2, by, 1, 1);
        }
      }

      this.drawStatusOverlay(e, time);

      // Attack tell: bright blinking body plus a bold "!" above the health bar.
      if (tellActive) {
        const bx = cx - 1;
        const by = y - 25;
        ctx.fillStyle = '#231a2b';
        ctx.fillRect(bx - 2, by - 2, 7, 13);
        ctx.fillStyle = tellBlink ? p.sparkCore : p.sparkGold;
        ctx.fillRect(bx, by, 3, 6);
        ctx.fillRect(bx, by + 8, 3, 2);
        ctx.fillStyle = p.sparkGold;
        ctx.fillRect(bx - 5, by + 2, 2, 2);
        ctx.fillRect(bx + 6, by + 2, 2, 2);
      }

      // Small health bar above the enemy.
      const bw = e.w + 2;
      const bx = x - 1;
      const by = y - 9;
      ctx.fillStyle = '#231a2b';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = '#4a3440';
      ctx.fillRect(bx, by, bw, 4);
      const frac = Math.max(0, Math.min(1, e.health / e.maxHealth));
      ctx.fillStyle = controlled ? p.targetStun : (frac > 0.35 ? '#75f0a4' : '#ff9b6a');
      ctx.fillRect(bx, by, Math.round(bw * frac), 4);
    }
  }

  drawEnemyShots(shots, time = 0) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const s of shots) {
      // Step 8A world enemy shots and ground patches have their own styles.
      if (s.style || s.patch) { drawEnemyShot(ctx, s, p, time); continue; }
      const cx = Math.round(s.x + s.w / 2);
      const cy = Math.round(s.y + s.h / 2);
      pxCircle(ctx, cx, cy, 6, 'rgba(255, 91, 209, 0.22)', 2);
      pxCircle(ctx, cx, cy, 4, p.enemyShot, 2);
      ctx.fillStyle = p.enemyShotCore;
      ctx.fillRect(cx - 2, cy - 2, 3, 3);
      const vx = Math.sign(s.vx);
      const vy = Math.sign(s.vy);
      ctx.fillStyle = p.enemyShot;
      ctx.fillRect(Math.round(cx - vx * 6) - 1, Math.round(cy - vy * 6) - 1, 3, 3);
      ctx.fillStyle = p.enemyShotCore;
      ctx.fillRect(Math.round(cx - vx * 10), Math.round(cy - vy * 10), 2, 2);
    }
  }

  // ---------- barriers (reusable power objects for future worlds) ----------

  drawBarriers(field, time = 0) {
    if (!field || field.instances.length === 0) return;
    const ctx = this.ctx;
    const colors = {
      lightning: '#39e6ff',
      ice: '#7fd8ff',
      fire: '#ff7a2e',
      plant: '#6fd85a'
    };
    for (const b of field.instances) {
      const color = colors[b.appliedPower] ?? '#7561aa';
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      if (b.flash > 0) {
        ctx.globalAlpha = Math.min(1, b.flash * 1.6);
        ctx.fillStyle = color;
        ctx.fillRect(x - 4, y - 4, b.w + 8, b.h + 8);
        ctx.globalAlpha = 1;
      }
      // Step 8C: World 3 barriers get their own toxic industrial art.
      if (b.type === 'chem-seal' || b.type === 'chem-tank' || b.type === 'sludge-block') {
        if (b.active) {
          ctx.fillStyle = b.appliedPower === 'plant' ? '#6fd85a' : '#ffd45e';
          ctx.globalAlpha = 0.8;
          ctx.fillRect(x, y + b.h - 6, b.w, 4);
          ctx.globalAlpha = 1;
          continue;
        }
        ctx.fillStyle = '#10140e';
        ctx.fillRect(x, y, b.w, b.h);
        if (b.type === 'chem-tank') {
          // Rounded tank drum with ribs and a hot warning tag.
          ctx.fillStyle = '#2e3a26';
          ctx.fillRect(x + 1, y + 2, b.w - 2, b.h - 4);
          ctx.fillStyle = '#8aa64a';
          ctx.fillRect(x + 2, y + 3, b.w - 4, b.h - 6);
          ctx.fillStyle = '#c8e07a';
          ctx.fillRect(x + 3, y + 4, 2, b.h - 8);
          ctx.fillStyle = '#3c4a2c';
          for (let ry = y + 9; ry < y + b.h - 5; ry += 10) ctx.fillRect(x + 2, ry, b.w - 4, 2);
          ctx.fillStyle = '#ffd45e';
          ctx.fillRect(x + 4, y + 9, 2, 6);
          ctx.fillRect(x + 6, y + 11, 4, 2);
        } else if (b.type === 'sludge-block') {
          // Bubbling sludge wall.
          ctx.fillStyle = '#2c5a24';
          ctx.fillRect(x + 1, y + 1, b.w - 2, b.h - 2);
          ctx.fillStyle = '#6fd83a';
          ctx.fillRect(x + 2, y + 2, b.w - 4, b.h - 4);
          ctx.fillStyle = '#c8ff8a';
          for (let i = 0; i < 4; i++) {
            const ph = (time * 1.4 + i * 0.3) % 1;
            ctx.fillRect(x + 3 + (i % 2) * 6, y + b.h - 6 - Math.round(ph * (b.h - 12)), 3, 3);
          }
        } else {
          // Chemical seal plate with hazard stripes and a glowing lock.
          ctx.fillStyle = '#2e3a26';
          ctx.fillRect(x + 1, y + 1, b.w - 2, b.h - 2);
          ctx.fillStyle = '#8aa64a';
          ctx.fillRect(x + 2, y + 2, b.w - 4, b.h - 4);
          for (let sy = y + 4; sy < y + b.h - 4; sy += 8) {
            ctx.fillStyle = '#ffd45e';
            ctx.fillRect(x + 2, sy, b.w - 4, 2);
            ctx.fillStyle = '#1c2430';
            ctx.fillRect(x + 2, sy + 2, b.w - 4, 2);
          }
          ctx.fillStyle = '#10140e';
          ctx.fillRect(x + 4, y + Math.floor(b.h / 2) - 5, b.w - 8, 10);
          ctx.fillStyle = '#b6ff5a';
          ctx.fillRect(x + 6, y + Math.floor(b.h / 2) - 3, b.w - 12, 6);
        }
        continue;
      }
      if (b.active) {
        if (b.zone) continue;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.85;
        if (b.platformActive || b.solidActive) {
          ctx.fillRect(x, y, b.w, 4);
          ctx.fillStyle = '#fff3cf';
          ctx.fillRect(x + 1, y, Math.max(1, b.w - 2), 1);
        } else if (b.climbableActive) {
          ctx.fillRect(x + 2, y, 2, b.h);
          ctx.fillRect(x + b.w - 4, y, 2, b.h);
          for (let vy = y + 4; vy < y + b.h - 2; vy += 6) ctx.fillRect(x + 2, vy, b.w - 4, 2);
        } else {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, b.w - 1), Math.max(1, b.h - 1));
        }
        ctx.globalAlpha = 1;
      } else if (!b.zone) {
        ctx.fillStyle = '#231a2b';
        ctx.fillRect(x, y, b.w, b.h);
        ctx.fillStyle = '#4a3a68';
        ctx.fillRect(x + 2, y + 2, Math.max(1, b.w - 4), Math.max(1, b.h - 4));
      }
    }
  }

  // ---------- Step 3 combat props and effects ----------

  // Frozen, held, slowed, and burning visuals for targets and enemies.
  drawStatusOverlay(t, time) {
    const ctx = this.ctx;
    const x = Math.round(t.x);
    const y = Math.round(t.y);
    const w = t.w;
    const h = t.h;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const frozen = (t.frozenTimer ?? 0) > 0;
    const held = (t.holdTimer ?? 0) > 0;
    const slowed = (t.slowTimer ?? 0) > 0 && !frozen;
    const burning = (t.burnTimer ?? 0) > 0;

    if (frozen) {
      ctx.fillStyle = 'rgba(127, 216, 255, 0.34)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(234, 252, 255, 0.9)';
      ctx.fillRect(x - 1, y - 1, w + 2, 2);
      ctx.fillRect(x - 1, y + h - 1, w + 2, 2);
      ctx.fillRect(x - 1, y, 2, h);
      ctx.fillRect(x + w - 1, y, 2, h);
      for (const [ox, oy] of [[x - 3, y - 3], [x + w - 2, y - 3], [x - 3, y + h - 2], [x + w - 2, y + h - 2]]) {
        ctx.fillStyle = '#7fd8ff';
        ctx.fillRect(ox, oy, 5, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox + 1, oy + 1, 2, 2);
      }
      const bob = Math.round(Math.sin(time * 5 + cx) * 1.5);
      ctx.fillStyle = '#7fd8ff';
      ctx.fillRect(cx - 2, y - 13 + bob, 4, 7);
      ctx.fillRect(cx - 1, y - 16 + bob, 2, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, y - 13 + bob, 1, 4);
    }

    if (held) {
      ctx.fillStyle = '#2c6e3d';
      for (let vy = y + 5; vy < y + h - 2; vy += 8) ctx.fillRect(x - 2, vy, w + 4, 3);
      for (let vy = y + 5; vy < y + h - 2; vy += 8) {
        ctx.fillStyle = '#6fd85a';
        for (let vx = x; vx < x + w; vx += 7) ctx.fillRect(vx, vy, 4, 2);
        ctx.fillRect(x - 4, vy - 1, 3, 2);
        ctx.fillRect(x + w + 1, vy + 1, 3, 2);
        ctx.fillStyle = '#e4ffb8';
        ctx.fillRect(x + 2 + ((vy + Math.floor(time * 8)) % 5), vy - 2, 3, 2);
      }
      const bob = Math.round(Math.sin(time * 4 + cx) * 1.5);
      ctx.fillStyle = '#ffe66b';
      ctx.fillRect(cx - 1, y - 12 + bob, 3, 4);
      ctx.fillRect(cx + 2, y - 13 + bob, 2, 2);
    }

    if (slowed) {
      ctx.fillStyle = 'rgba(127, 216, 255, 0.22)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#dff8ff';
      for (let i = 0; i < 3; i++) {
        const a = time * 2.4 + i * 2.09;
        ctx.fillRect(Math.round(cx + Math.cos(a) * (w / 2 + 5)), Math.round(cy + Math.sin(a) * (h / 2 + 4)), 2, 2);
      }
    }

    if (burning) {
      ctx.fillStyle = 'rgba(255, 122, 46, 0.16)';
      ctx.fillRect(x, y, w, h);
      const t0 = time * 16 + cx;
      for (let i = 0; i < 4; i++) {
        const fx = x + 4 + i * Math.max(5, Math.floor(w / 5));
        const fh = 4 + Math.round(Math.abs(Math.sin(t0 + i * 1.4)) * 4);
        ctx.fillStyle = '#ff7a2e';
        ctx.fillRect(fx, y - fh, 3, fh);
        ctx.fillStyle = '#ffe14a';
        ctx.fillRect(fx + 1, y - Math.max(2, fh - 2), 1, Math.max(1, fh - 2));
      }
    }
  }

  drawDummyShape(x, y, w, h, body, light, dark, core) {
    const ctx = this.ctx;
    // Pegs, post, head, and base silhouette.
    ctx.fillStyle = dark;
    ctx.fillRect(x + 2, y + 10, w - 4, h - 14);
    ctx.fillRect(x + 6, y, w - 12, 12);
    ctx.fillRect(x - 1, y + 14, 3, 6);
    ctx.fillRect(x + w - 2, y + 14, 3, 6);
    ctx.fillRect(x, y + h - 4, w, 4);
    // Body and head faces.
    ctx.fillStyle = body;
    ctx.fillRect(x + 3, y + 11, w - 6, h - 16);
    ctx.fillRect(x + 7, y + 1, w - 14, 11);
    ctx.fillStyle = light;
    ctx.fillRect(x + 7, y + 1, 2, 10);
    ctx.fillRect(x + 3, y + 11, 2, h - 17);
    // Bullseye rings.
    const cx = x + Math.round(w / 2);
    const cy = y + Math.round(h * 0.58);
    pxCircle(ctx, cx, cy, 5, dark, 2);
    pxCircle(ctx, cx, cy, 3, core, 2);
    pxCircle(ctx, cx, cy, 1, dark, 2);
  }

  drawTargets(targets, time) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const t of targets) {
      const x = Math.round(t.x);
      const y = Math.round(t.y);
      if (!t.active) {
        ctx.globalAlpha = 0.35;
        this.drawDummyShape(x, y + 6, t.w, t.h - 6, p.targetDark, p.targetDark, p.targetDark, p.targetDark);
        ctx.globalAlpha = 1;
        continue;
      }
      const stunned = t.stunTimer > 0;
      const controlled = stunned || (t.frozenTimer ?? 0) > 0 || (t.holdTimer ?? 0) > 0;
      const flash = t.hitFlashTimer > 0;
      if (flash) {
        this.drawDummyShape(x, y, t.w, t.h, p.sparkGold, p.sparkCore, p.sparkGold, p.sparkCore);
      } else {
        this.drawDummyShape(x, y, t.w, t.h, p.targetBody, p.targetLight, p.targetDark,
          controlled ? p.targetStun : p.targetCore);
      }

      // Crackling orbit while stunned.
      if (stunned) {
        const cx = x + t.w / 2;
        const cy = y + 6;
        ctx.fillStyle = p.targetStun;
        for (let i = 0; i < 3; i++) {
          const a = time * 7 + i * 2.094;
          const bx = Math.round(cx + Math.cos(a) * 13);
          const by = Math.round(cy + Math.sin(a) * 4);
          ctx.fillRect(bx - 1, by - 1, 3, 3);
          ctx.fillRect(bx - 3, by, 1, 1);
          ctx.fillRect(bx + 2, by, 1, 1);
        }
      }

      this.drawStatusOverlay(t, time);

      // Target health bar above its head.
      const bw = t.w + 2;
      const bx = x - 1;
      const by = y - 9;
      ctx.fillStyle = '#231a2b';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = '#4a3440';
      ctx.fillRect(bx, by, bw, 4);
      const frac = Math.max(0, Math.min(1, t.health / t.maxHealth));
      ctx.fillStyle = controlled ? p.targetStun : (frac > 0.35 ? '#75f0a4' : '#ff9b6a');
      ctx.fillRect(bx, by, Math.round(bw * frac), 4);
    }
  }

  drawTestShots(shots) {
    const ctx = this.ctx;
    const p = this.palette;
    for (const s of shots) {
      const cx = Math.round(s.x + s.w / 2);
      const cy = Math.round(s.y + s.h / 2);
      pxCircle(ctx, cx, cy, 6, 'rgba(255, 122, 89, 0.22)', 2);
      pxCircle(ctx, cx, cy, 4, p.testShot, 2);
      ctx.fillStyle = p.testShotCore;
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      // Short trail opposite the direction of travel.
      const vx = Math.sign(s.vx);
      const vy = Math.sign(s.vy);
      ctx.fillStyle = p.testShot;
      ctx.fillRect(Math.round(cx - vx * 6) - 1, Math.round(cy - vy * 6) - 1, 3, 3);
      ctx.fillStyle = p.testShotCore;
      ctx.fillRect(Math.round(cx - vx * 10), Math.round(cy - vy * 10), 2, 2);
    }
  }

  drawShots(shots) {
    for (const shot of shots) this.drawSparkShot(shot);
  }

  drawSparkShot(s) {
    const ctx = this.ctx;
    const p = this.palette;
    const cx = Math.round(s.x + s.w / 2);
    const cy = Math.round(s.y + s.h / 2);
    const level = s.level;
    const thick = 2 + level * 2;
    const pulse = Math.floor(s.age * 30 + s.id) % 2;

    // Faint pixel halo around the live shot box.
    ctx.fillStyle = 'rgba(57, 230, 255, 0.2)';
    ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, s.w + 4, s.h + 4);

    if (s.suffix === 'forward') {
      const x0 = Math.round(s.x);
      ctx.fillStyle = p.sparkGold;
      ctx.fillRect(x0, cy - Math.ceil(thick / 2), s.w, thick);
      // Cyan zigzag nibs above and below the bolt.
      ctx.fillStyle = p.spark;
      for (let i = 0; i < s.w - 2; i += 4) {
        const off = (Math.floor(i / 4) + pulse) % 2 === 0 ? -3 : 2;
        ctx.fillRect(x0 + i, cy + off, 3, 2);
      }
      ctx.fillStyle = p.sparkCore;
      ctx.fillRect(x0 + 2, cy - Math.max(1, Math.floor(thick / 2) - 1), s.w - 4, Math.max(2, thick - 2));
      if (level > 0) {
        ctx.fillStyle = p.spark;
        ctx.fillRect(x0 + 4, cy - Math.ceil(thick / 2) - 3, Math.max(4, s.w - 12), 2);
        ctx.fillRect(x0 + 8, cy + Math.ceil(thick / 2) + 1, Math.max(4, s.w - 16), 2);
      }
      if (level === 2) {
        ctx.fillStyle = p.sparkGold;
        ctx.fillRect(x0 - 3, cy - 1, 4, 2);
      }
    } else if (s.suffix === 'up') {
      const y0 = Math.round(s.y);
      ctx.fillStyle = p.sparkGold;
      ctx.fillRect(cx - Math.ceil(thick / 2), y0, thick, s.h);
      ctx.fillStyle = p.spark;
      for (let i = 2; i < s.h - 2; i += 4) {
        const off = (Math.floor(i / 4) + pulse) % 2 === 0 ? -3 : 2;
        ctx.fillRect(cx + off, y0 + i, 2, 3);
      }
      ctx.fillStyle = p.sparkCore;
      ctx.fillRect(cx - Math.max(1, Math.floor(thick / 2) - 1), y0 + 2, Math.max(2, thick - 2), s.h - 4);
      if (level > 0) {
        ctx.fillStyle = p.spark;
        ctx.fillRect(cx - Math.ceil(thick / 2) - 3, y0 + 8, 2, Math.max(4, s.h - 16));
        ctx.fillRect(cx + Math.ceil(thick / 2) + 1, y0 + 5, 2, Math.max(3, s.h - 18));
      }
      if (level === 2) {
        ctx.fillStyle = p.sparkGold;
        ctx.fillRect(cx - 1, y0 + s.h - 2, 2, 4);
      }
    } else {
      // Diagonal up: stepped pixel lightning along the 45-degree direction.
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
        ctx.fillStyle = p.spark;
        ctx.fillRect(bx, by, block, block);
        if (block > 3) {
          ctx.fillStyle = p.sparkGold;
          ctx.fillRect(bx + 1, by + 1, block - 2, block - 2);
        }
        const core = Math.max(1, block - 4);
        ctx.fillStyle = p.sparkCore;
        ctx.fillRect(bx + Math.floor((block - core) / 2), by + Math.floor((block - core) / 2), core, core);
      }
      ctx.fillStyle = p.sparkCore;
      ctx.fillRect(Math.round(cx + signX * (half + 1)) - 1, Math.round(cy + signY * (half + 1)) - 1, 3, 3);
    }
  }

  drawShieldAura(player, shield) {
    const ctx = this.ctx;
    const p = this.palette;
    if (!shield.active && shield.breakFlash <= 0) return;
    const r = shield.radius;
    const cx = Math.round(player.centerX);
    const cy = Math.round(player.y + player.h / 2);
    const t = shield.pulseTime;

    if (shield.active) {
      // Faint glow disc plus a flickering ring of lightning pixels around the
      // copied shield pose. Drawn even while rolling, hurt, or wall sliding so
      // the shield stays visible in every state.
      pxCircle(ctx, cx, cy, r + 1, 'rgba(57, 230, 255, 0.10)', 3);
      const dots = 12;
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2 + t * 3.2;
        const jitter = ((i * 7 + Math.floor(t * 18)) % 3 - 1) * 2;
        const rr = r - 1 + jitter;
        const x = Math.round(cx + Math.cos(a) * rr);
        const y = Math.round(cy + Math.sin(a) * rr);
        ctx.fillStyle = i % 3 === 0 ? p.sparkGold : p.spark;
        ctx.fillRect(x - 1, y - 1, 3, 3);
        if (i % 2 === 0) {
          ctx.fillStyle = p.sparkCore;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Small inward crackles.
      ctx.fillStyle = p.sparkGold;
      for (let k = 0; k < 3; k++) {
        const a = t * 5 + k * 2.1;
        const ax = Math.round(cx + Math.cos(a) * (r - 5));
        const ay = Math.round(cy + Math.sin(a) * (r - 5));
        ctx.fillRect(ax - 2, ay, 2, 2);
        ctx.fillRect(ax, ay - 2, 2, 2);
        ctx.fillRect(ax, ay + 2, 2, 2);
      }
      if (shield.blockFlash > 0) {
        ctx.fillStyle = p.sparkCore;
        const br = r + 3;
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4 + 0.3;
          ctx.fillRect(Math.round(cx + Math.cos(a) * br) - 1, Math.round(cy + Math.sin(a) * br) - 1, 3, 3);
        }
      }
    }

    // Expanding gold ring when the shield breaks from too many hits.
    if (shield.breakFlash > 0) {
      const cfgTime = shield.cfg.breakFlashSeconds || 1;
      const k = 1 - Math.min(1, shield.breakFlash / cfgTime);
      const br = r + Math.round(k * 14);
      ctx.fillStyle = p.sparkGold;
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 + k * 2;
        if (i % 2 === 0) {
          ctx.fillRect(Math.round(cx + Math.cos(a) * br) - 1, Math.round(cy + Math.sin(a) * br) - 1, 3, 3);
        }
      }
      ctx.fillStyle = p.sparkCore;
      ctx.fillRect(cx - 1, cy - r - 4, 2, 8);
      ctx.fillRect(cx - r - 4, cy - 1, 8, 2);
    }
  }

  drawCharge(player, weapon) {
    if (!weapon.charging) return;
    const ctx = this.ctx;
    const p = this.palette;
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
      ctx.fillStyle = level >= 2 ? p.sparkCore : (level === 1 ? p.sparkGold : p.spark);
      ctx.fillRect(x - 1, y - 1, 2, 2);
      if (level >= 1 && i % 2 === 0) ctx.fillRect(x - 2, y, 4, 1);
    }
    if (level === 2) pxCircle(ctx, cx, cy, 3, p.sparkCore, 2);
  }

  // ---------- player ----------

  drawPlayer(player) {
    const ctx = this.ctx;
    // A latched wall slide keeps the wall side's sheet even when the bear
    // turns to aim, so the sprite stays lined up with the wall.
    const dir = player.wallSliding && player.wallSlideDir ? player.wallSlideDir : player.facing;
    const east = dir > 0;
    const image = this.assets.get(player.characterId ?? 'kanu', east ? 'east' : 'west', player.anim);
    if (!image) return;
    const meta = this.animations.actions[player.anim];
    const frame = player.currentFrame();
    // The copied east and west sheets are already drawn facing that way, so
    // they are used as-is with no mirroring. Anchor values line the art up
    // with the collision body (wall slides reach toward the wall face).
    const anchorX = east
      ? (meta.anchorX ?? this.settings.sprite.defaultAnchorX)
      : (meta.anchorXWest ?? this.settings.sprite.defaultAnchorX);
    const centerX = Math.round(player.centerX);
    const drawX = Math.round(centerX - anchorX);
    const drawY = Math.round(player.y + player.h - this.settings.sprite.footLine);
    const size = this.cell;

    // Soft contact shadow on the surface below.
    if (player.onGround) {
      ctx.fillStyle = 'rgba(38, 27, 44, 0.22)';
      ctx.fillRect(centerX - 9, Math.round(player.y + player.h) - 2, 18, 2);
    }

    // Invincibility flashes Kanu by hiding the sprite on alternating steps.
    if (player.isInvincibleFlashOff()) return;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, frame * size, 0, size, size, drawX, drawY, size, size);
  }

  drawHitboxes(game) {
    const ctx = this.ctx;
    const player = game.player;
    const boxes = [
      [player.bodyBox(), '#39e6ff'],
      [player.feetBox(), '#ffe14a'],
      [player.attackBox(), '#ff5bd1']
    ];
    if (game.shield.active) boxes.push([game.shield.box(player), '#ffd45e']);
    for (const t of game.testRange.targets) {
      if (t.active) boxes.push([t.box(), '#ff7a59']);
    }
    for (const e of game.enemySystem.enemies) {
      if (e.active) boxes.push([e.box(), '#ff5bd1']);
    }
    for (const gate of game.stage.gates) {
      if (!gate.open) boxes.push([{ x: gate.x, y: gate.y, w: gate.w, h: gate.h }, '#ffd45e']);
    }
    for (const spike of game.stage.spikes) boxes.push([spike, '#ff4d4d']);
    for (const cp of game.stage.checkpoints) {
      boxes.push([cp.trigger, cp.active ? '#39e6ff' : '#9b8fc7']);
    }
    if (game.stage.exit) boxes.push([game.stage.exit, '#ffd45e']);
    const bossRoom = game.bossSystem;
    if (bossRoom) {
      if (!bossRoom.inRoom && bossRoom.entryTrigger) boxes.push([bossRoom.entryTrigger, '#ff7a59']);
      if (!bossRoom.inRoom && bossRoom.entryDoor && bossRoom.entryAvailable) {
        boxes.push([{ x: bossRoom.entryDoor.x, y: bossRoom.entryDoor.y, w: bossRoom.entryDoor.w, h: bossRoom.entryDoor.h }, '#ffd45e']);
      }
      if (bossRoom.inRoom && bossRoom.door && !bossRoom.door.open) {
        boxes.push([{ x: bossRoom.door.x, y: bossRoom.door.y, w: bossRoom.door.w, h: bossRoom.door.h }, '#ffd45e']);
      }
      if (bossRoom.inRoom && bossRoom.boss && ['name', 'ready', 'fight'].includes(bossRoom.phase)) {
        boxes.push([bossRoom.boss.box(), '#ff5bd1']);
      }
      for (const haz of bossRoom.hazards) boxes.push([haz, '#ff4d4d']);
    }
    ctx.save();
    ctx.lineWidth = 1;
    for (const [b, color] of boxes) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.95;
      ctx.strokeRect(Math.round(b.x) + 0.5, Math.round(b.y) + 0.5, Math.round(b.w) - 1, Math.round(b.h) - 1);
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h));
    }
    // Live player shots and target test shots.
    ctx.globalAlpha = 1;
    for (const [s, color] of [
      ...game.weapon.shots.map((shot) => [shot, '#39e6ff']),
      ...game.testRange.testShots.map((shot) => [shot, '#ff7a59']),
      ...game.enemySystem.projectiles.map((shot) => [shot, '#ff5bd1']),
      ...game.bossSystem.projectiles.map((shot) => [shot, '#ff8a3d'])
    ]) {
      ctx.strokeStyle = color;
      ctx.strokeRect(Math.round(s.x) + 0.5, Math.round(s.y) + 0.5, Math.max(1, Math.round(s.w) - 1), Math.max(1, Math.round(s.h) - 1));
    }
    ctx.restore();
  }
}
