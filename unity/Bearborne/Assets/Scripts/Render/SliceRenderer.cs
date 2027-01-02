using System;
using System.Collections.Generic;
using UnityEngine;

namespace Bearborne
{
    // Draws the linked-room slice into a 480x272 PixelCanvas, following the
    // browser renderer's layout, colors, room caption, fade overlay, and HUD geometry.
    public partial class SliceRenderer
    {
        private readonly SettingsData settings;
        private readonly SliceData data;
        private readonly CharacterDef kanu;
        private readonly AnimationBank animations;
        private readonly ArtBank art;
        private readonly PixelFont font;
        private readonly BossArtDef bossArt;
        private readonly Dictionary<char, Color32> bossArtPalette = new Dictionary<char, Color32>();
        private readonly int W;
        private readonly int H;
        public bool ShowFlowOverlays = true;
        public bool ShowRoomCaptions = true;
        public bool ShowHitboxes;

        // Background and tile colors.
        private readonly Color32 skyTop, skyMid, skyLow, skyGlow, sun, sunRing, cloud, cloudShade;
        private readonly Color32 duneFar, duneFarShade, duneNear, duneNearShade;
        private readonly Color32 pineFar, pineFarShade, pineMid, pineMidShade, pineNear, pineNearShade, snow, snowShade;
        private readonly Color32 iceFar, iceFarShade, iceMid, iceMidShade, iceNear, iceNearShade, crystalA, crystalB, crystalC;
        private readonly Color32 snowCap, ledge, mountFar, mountFarShade, mountMid, mountMidShade, mountNear, mountNearShade;
        private readonly Color32 waterfall, waterfallLight, waterfallDark, auroraA, auroraB, auroraC, pillarBody, pillarLight, pillarDark;
        private readonly Color32 bossPaletteGold, bossPaletteGoldLight, bossPaletteCore, bossPaletteCoreLight, bossPaletteCoreDark;
        private readonly Color32 bossPaletteShot, bossPaletteShotDark, bossPaletteShotCore;
        private readonly Color32 bossPaletteHazard, bossPaletteHazardCore, bossPaletteHazardWarn;
        private readonly Color32 bossPaletteBanner, bossPaletteBannerDark, bossPaletteWall, bossPaletteWallDark, bossPaletteWallLight;
        private readonly Color32 ruin, ruinShade, ruinLight, cactus, cactusShade;
        private readonly Color32 tile, tileTop, tileLight, tileDark, tileDeep, speck;
        private readonly Color32 platformTop, platformBody, platformDark, ladderRail, ladderLight;
        private readonly Color32 chasm, chasmLight, chasmDark;

        // Gameplay colors.
        private readonly Color32 targetBody, targetLight, targetDark, targetCore, targetStun;
        private readonly Color32 pickupBody, pickupLight, pickupCore;
        private readonly Color32 healthBody, healthLight, healthCore;
        private readonly Color32 largeBody, largeLight, largeCore;
        private readonly Color32 spark, sparkGold, sparkCore;
        private readonly Color32 targetBarBg, targetBarTrack, targetBarGood, targetBarLow;
        private readonly Color32 playerShadow, pickupGlow, shotHalo;
        private readonly Color32 lifeBody, lifeLight, lifeCore, lifeGlow;
        private readonly Color32 checkpointOff, checkpointOn, checkpointLight;
        private readonly Color32 exitGold, exitDark, exitLight;
        private readonly Color32 gateBody, gateDark, gateLock, gateLight;
        private readonly Color32 barrierDark, barrierInner, barrierOpen;
        private readonly Color32 hintOrange, hintBoxEdge, gemWhite;
        private readonly Color32 enemyShot, enemyShotCore, bossStone, bossStoneLight, bossStoneDark;
        private readonly Color32[] gemBands;

        // HUD and character colors.
        private readonly Color32 primary, primaryLight, primaryDark, primaryCore, primaryGold;
        private readonly Color32 panel, border, track, trackEdge, health, healthLow, energyLow, dim, broken, text;
        private readonly Color32 hintShadow;

        private const int HudX = 8;
        private const int HudY = 8;
        private const int HudW = 126;
        private const int HudH = 52;
        private const int LabelX = 14;
        private const int BarX = 33;
        private const int BarW = 68;

        public SliceRenderer(SettingsData settings, SliceData data, CharacterDef kanu, AnimationBank animations, ArtBank art)
        {
            this.settings = settings;
            this.data = data;
            this.kanu = kanu;
            this.animations = animations;
            this.art = art;
            W = settings.screen.width;
            H = settings.screen.height;
            font = new PixelFont(data.font);

            PaletteCfg p = data.palette;
            skyTop = Hex(p.skyTop);
            skyMid = Hex(p.skyMid);
            skyLow = Hex(p.skyLow);
            skyGlow = Hex(p.skyGlow);
            sun = Hex(p.sun);
            sunRing = Hex(p.sunRing);
            cloud = Hex(p.cloud);
            cloudShade = Hex(p.cloudShade);
            duneFar = Hex(p.duneFar);
            duneFarShade = Hex(p.duneFarShade);
            duneNear = Hex(p.duneNear);
            duneNearShade = Hex(p.duneNearShade);
            pineFar = Hex(p.pineFar);
            pineFarShade = Hex(p.pineFarShade);
            pineMid = Hex(p.pineMid);
            pineMidShade = Hex(p.pineMidShade);
            pineNear = Hex(p.pineNear);
            pineNearShade = Hex(p.pineNearShade);
            snow = Hex(p.snow);
            snowShade = Hex(p.snowShade);
            iceFar = Hex(p.iceFar);
            iceFarShade = Hex(p.iceFarShade);
            iceMid = Hex(p.iceMid);
            iceMidShade = Hex(p.iceMidShade);
            iceNear = Hex(p.iceNear);
            iceNearShade = Hex(p.iceNearShade);
            crystalA = Hex(p.crystalA);
            crystalB = Hex(p.crystalB);
            crystalC = Hex(p.crystalC);
            snowCap = Hex(p.snowCap);
            ledge = Hex(p.ledge);
            mountFar = Hex(p.mountFar);
            mountFarShade = Hex(p.mountFarShade);
            mountMid = Hex(p.mountMid);
            mountMidShade = Hex(p.mountMidShade);
            mountNear = Hex(p.mountNear);
            mountNearShade = Hex(p.mountNearShade);
            waterfall = Hex(p.waterfall);
            waterfallLight = Hex(p.waterfallLight);
            waterfallDark = Hex(p.waterfallDark);
            auroraA = Hex(p.auroraA);
            auroraB = Hex(p.auroraB);
            auroraC = Hex(p.auroraC);
            pillarBody = Hex(p.pillarBody);
            pillarLight = Hex(p.pillarLight);
            pillarDark = Hex(p.pillarDark);
            bossPaletteGold = Hex(p.bossGold);
            bossPaletteGoldLight = Hex(p.bossGoldLight);
            bossPaletteCore = Hex(p.bossCore);
            bossPaletteCoreLight = Hex(p.bossCoreLight);
            bossPaletteCoreDark = Hex(p.bossCoreDark);
            bossPaletteShot = Hex(p.bossShot);
            bossPaletteShotDark = Hex(p.bossShotDark);
            bossPaletteShotCore = Hex(p.bossShotCore);
            bossPaletteHazard = Hex(p.bossHazard);
            bossPaletteHazardCore = Hex(p.bossHazardCore);
            bossPaletteHazardWarn = Hex(p.bossHazardWarn);
            bossPaletteBanner = Hex(p.bossBanner);
            bossPaletteBannerDark = Hex(p.bossBannerDark);
            bossPaletteWall = Hex(p.bossWall);
            bossPaletteWallDark = Hex(p.bossWallDark);
            bossPaletteWallLight = Hex(p.bossWallLight);
            ruin = Hex(p.ruin);
            ruinShade = Hex(p.ruinShade);
            ruinLight = Hex(p.ruinLight);
            cactus = Hex(p.cactus);
            cactusShade = Hex(p.cactusShade);
            tile = Hex(p.tile);
            tileTop = Hex(p.tileTop);
            tileLight = Hex(p.tileLight);
            tileDark = Hex(p.tileDark);
            tileDeep = Hex(p.tileDeep);
            speck = Hex(p.speck);
            platformTop = Hex(p.platformTop);
            platformBody = Hex(p.platformBody);
            platformDark = Hex(p.platformDark);
            ladderRail = Hex(p.ladderRail);
            ladderLight = Hex(p.ladderLight);
            chasm = Hex(p.chasm);
            chasmLight = Hex(p.chasmLight);
            chasmDark = Hex(p.chasmDark);
            checkpointOff = Hex(p.checkpointOff);
            checkpointOn = Hex(p.checkpointOn);
            checkpointLight = Hex(p.checkpointLight);
            exitGold = Hex(p.exitGold);
            exitDark = Hex(p.exitDark);
            exitLight = Hex(p.exitLight);
            gateBody = Hex(p.gateBody);
            gateDark = Hex(p.gateDark);
            gateLock = Hex(p.gateLock);
            gateLight = Hex(p.gateLight);
            lifeBody = Hex(p.lifeBody);
            lifeLight = Hex(p.lifeLight);
            lifeCore = Hex(p.lifeCore);
            targetBody = Hex(p.targetBody);
            targetLight = Hex(p.targetLight);
            targetDark = Hex(p.targetDark);
            targetCore = Hex(p.targetCore);
            targetStun = Hex(string.IsNullOrEmpty(p.targetStun) ? "#39e6ff" : p.targetStun);
            healthBody = Hex(string.IsNullOrEmpty(p.healthBody) ? "#3fbf74" : p.healthBody);
            healthLight = Hex(string.IsNullOrEmpty(p.healthLight) ? "#c7f7d4" : p.healthLight);
            healthCore = Hex(string.IsNullOrEmpty(p.healthCore) ? "#fff6cf" : p.healthCore);
            largeBody = Hex(string.IsNullOrEmpty(p.largeBody) ? "#ffd45e" : p.largeBody);
            largeLight = Hex(string.IsNullOrEmpty(p.largeLight) ? "#fff6cf" : p.largeLight);
            largeCore = Hex(string.IsNullOrEmpty(p.largeCore) ? "#2a1c2e" : p.largeCore);
            enemyShot = Hex(p.enemyShot);
            enemyShotCore = Hex(p.enemyShotCore);
            bossStone = Hex(p.bossStone);
            bossStoneLight = Hex(p.bossStoneLight);
            bossStoneDark = Hex(p.bossStoneDark);
            bossArt = data.boss != null ? data.boss.art : null;
            if (bossArt != null && bossArt.paletteChars != null && bossArt.paletteColors != null)
            {
                int n = Math.Min(bossArt.paletteChars.Length, bossArt.paletteColors.Length);
                for (int i = 0; i < n; i++)
                {
                    string ch = bossArt.paletteChars[i];
                    if (!string.IsNullOrEmpty(ch)) bossArtPalette[ch[0]] = Hex(bossArt.paletteColors[i]);
                }
            }
            pickupBody = Hex(p.pickupBody);
            pickupLight = Hex(p.pickupLight);
            pickupCore = Hex(p.pickupCore);
            spark = Hex(p.spark);
            sparkGold = Hex(p.sparkGold);
            sparkCore = Hex(p.sparkCore);

            CharacterColors colors = kanu != null ? kanu.colors : null;
            primary = Hex(colors != null ? colors.primary : "#39e6ff");
            primaryLight = Hex(colors != null ? colors.light : "#d6fbff");
            primaryDark = Hex(colors != null ? colors.dark : "#1b7f9e");
            primaryCore = Hex(colors != null ? colors.core : "#ffffff");
            primaryGold = Hex(colors != null ? colors.gold : "#ffe14a");

            panel = PixelCanvas.Rgba(22, 16, 42, 230);
            border = Hex("#7561aa");
            track = Hex("#2a2149");
            trackEdge = Hex("#0f0c22");
            health = Hex("#75f0a4");
            healthLow = Hex("#ff7a6b");
            energyLow = Hex("#ff6b7a");
            dim = Hex("#877ea3");
            broken = Hex("#6f6788");
            text = Hex("#fff3cf");
            hintShadow = Hex("#231a2b");
            targetBarBg = Hex("#231a2b");
            targetBarTrack = Hex("#4a3440");
            targetBarGood = Hex("#75f0a4");
            targetBarLow = Hex("#ff9b6a");
            playerShadow = PixelCanvas.Rgba(38, 27, 44, 56);
            pickupGlow = PixelCanvas.Rgba(57, 230, 255, 46);
            shotHalo = PixelCanvas.Rgba(57, 230, 255, 51);
            lifeGlow = PixelCanvas.Rgba(232, 185, 58, 56);
            barrierDark = Hex("#231a2b");
            barrierInner = Hex("#4a3a68");
            barrierOpen = Hex("#7561aa");
            hintOrange = Hex("#ff9b6a");
            hintBoxEdge = Hex("#1a1226");
            gemWhite = Hex("#ffffff");
            gemBands = new Color32[]
            {
                Hex("#ff5b6b"), Hex("#ff9b3d"), Hex("#ffe66b"),
                Hex("#7be05a"), Hex("#39c8ff"), Hex("#a06bff")
            };
        }

        private static Color32 Hex(string value)
        {
            return PixelCanvas.Hex(value);
        }

        private static int R(float value)
        {
            return PixelCanvas.RoundI(value);
        }

        public void Render(PixelCanvas canvas, SliceSimulation sim)
        {
            DrawBackground(canvas, sim);
            DrawChasm(canvas, sim.ViewGrid, sim.ViewRoom);
            DrawTiles(canvas, sim.ViewGrid);

            // Room-scoped things draw only while their room is the view.
            DrawHazards(canvas, sim);
            DrawGadgets(canvas, sim);
            DrawExit(canvas, sim);
            DrawCheckpoints(canvas, sim);
            DrawBarriers(canvas, sim);
            DrawBossDoors(canvas, sim);
            for (int i = 0; i < sim.Pickups.Count; i++)
            {
                PickupState pickup = sim.Pickups[i];
                if (pickup.roomId == sim.ViewRoomId) DrawPickup(canvas, pickup, sim.Time);
            }
            if (sim.ViewRoomId == sim.Target.roomId) DrawTarget(canvas, sim.Target, sim.Time);
            DrawEnemies(canvas, sim);
            DrawGroundFires(canvas, sim);
            DrawImpactBursts(canvas, sim);
            if (sim.CurrentRoomId == sim.ViewRoomId) DrawEnemyShots(canvas, sim.EnemySystem.Projectiles, sim.Time);
            DrawBossHazards(canvas, sim);
            DrawBoss(canvas, sim);

            // During fade-out the player is already in the new room while the
            // old room is still on screen, so hide Kanu and shots until the cut.
            if (sim.CurrentRoomId == sim.ViewRoomId)
            {
                DrawShots(canvas, sim);
                DrawPlayer(canvas, sim.Player, sim.ActiveCharacter, sim.Shield);
                DrawBossProjectiles(canvas, sim);
                DrawBossIceWallsAndBreath(canvas, sim);
            }

            DrawHud(canvas, sim);
            DrawBossBar(canvas, sim);
            if (ShowRoomCaptions) DrawRoomCaption(canvas, sim);
            if (!sim.StageCleared && !sim.GameOver && sim.ExitHintTimer > 0f) DrawExitLockedHint(canvas, sim);
            else if (!sim.StageCleared && !sim.GameOver && sim.WrongPowerHintTimer > 0f) DrawHintBar(canvas, sim);
            DrawBossOverlay(canvas, sim);
            DrawControlsHint(canvas);
            if (ShowHitboxes) DrawHitboxes(canvas, sim);

            if (ShowFlowOverlays)
            {
                if (sim.StageCleared) DrawStageClear(canvas, sim);
                else if (sim.GameOver) DrawGameOver(canvas, sim);
            }

            // The fade covers the room, player, HUD and captions, as in the browser.
            if (sim.FadeAlpha > 0f)
            {
                int alpha = Math.Max(0, Math.Min(255, R(sim.FadeAlpha * 255f)));
                canvas.FillRect(0, 0, W, H, PixelCanvas.Rgba(0, 0, 0, alpha));
            }
        }

        private static Color32 WithAlpha(Color32 color, int alpha)
        {
            return new Color32(color.r, color.g, color.b, (byte)Math.Max(0, Math.Min(255, alpha)));
        }

        // Room name label from src/render/overlays.js: top center, dark panel,
        // gold border, pale text, fading out over the last 0.3 s.
        private void DrawRoomCaption(PixelCanvas c, SliceSimulation sim)
        {
            if (sim.CaptionTimer <= 0f || string.IsNullOrEmpty(sim.CaptionName)) return;
            float fade = Math.Min(1f, sim.CaptionTimer / 0.3f);
            int a = R(255f * fade);
            string label = sim.CaptionName.ToUpperInvariant();
            int tw = font.Measure(label);
            const int padX = 14;
            const int boxH = 20;
            int boxW = tw + padX * 2;
            int boxX = R(W / 2f - boxW / 2f);
            int boxY = 8;

            c.FillRect(boxX, boxY, boxW, boxH, PixelCanvas.Rgba(22, 16, 42, R(219f * fade)));
            c.StrokeRect(boxX, boxY, boxW, boxH, WithAlpha(sparkGold, a));
            font.Draw(c, label, R(W / 2f), boxY + 7, WithAlpha(sparkCore, a), TextAlign.Center,
                true, WithAlpha(hintShadow, a), 1);
        }

        // ---------- background (Dunes backdrop from test-renderer.js) ----------

        private void DrawBackground(PixelCanvas c, SliceSimulation sim)
        {
            if (sim.Boss != null && sim.Boss.HasRoom && sim.Boss.InRoom &&
                sim.ViewRoomId == sim.Boss.Def.arenaRoom)
            {
                if (sim.Boss.Def.theme == "reactor")
                {
                    UrbanArt.DrawToxicChamber(c, sim.Time);
                    return;
                }
                if (sim.Boss.Def.theme == "rift")
                {
                    UrbanArt.DrawRiftChamber(c, sim.Time);
                    return;
                }
            }
            if (data.backdrop == "city") { UrbanArt.DrawCityBackdrop(c, sim.Time); return; }
            if (data.backdrop == "factory") { UrbanArt.DrawFactoryBackdrop(c, sim.Time); return; }
            if (data.backdrop == "chemplant") { UrbanArt.DrawChemPlantBackdrop(c, sim.Time); return; }
            if (data.backdrop == "toxicdump") { UrbanArt.DrawToxicDumpBackdrop(c, sim.Time); return; }
            if (data.backdrop == "rift") { UrbanArt.DrawRiftBackdrop(c, sim.Time); return; }
            if (data.backdrop == "glacier" && sim.Boss != null && sim.Boss.HasRoom && sim.Boss.InRoom &&
                sim.ViewRoomId == sim.Boss.Def.arenaRoom)
            {
                DrawGlacierChamberBackground(c, sim.Time);
                return;
            }
            if (data.backdrop == "pines")
            {
                DrawPinesBackground(c, sim.Time);
                return;
            }
            if (data.backdrop == "cavern")
            {
                DrawCavernBackground(c, sim.Time);
                return;
            }
            if (data.backdrop == "blizzard")
            {
                DrawBlizzardBackground(c, sim.Time);
                return;
            }
            if (data.backdrop == "glacier")
            {
                DrawGlacierBackground(c, sim.Time);
                return;
            }
            c.FillRect(0, 0, W, 30, skyTop);
            c.FillRect(0, 30, W, 66, skyMid);
            c.FillRect(0, 96, W, 34, skyLow);
            c.FillRect(0, 130, W, H - 130, skyGlow);

            c.CircleStep(402, 48, 27, sunRing, 3);
            c.CircleStep(402, 48, 21, sun, 3);

            DrawCloudLayer(c);
            DrawDune(c, 170f, 16f, 0.015f, 0.4f, duneFar, duneFarShade);
            DrawRuinLayer(c);
            DrawDune(c, 190f, 12f, 0.022f, 1.7f, duneNear, duneNearShade);

            c.FillRect(0, 206, W, H - 206, duneNearShade);
            c.FillRect(0, 218, W, H - 218, duneFarShade);
            DrawCactusLayer(c);
        }

        private static int ModInt(int n, int m)
        {
            return ((n % m) + m) % m;
        }

        private static float ModF(float n, float m)
        {
            return ((n % m) + m) % m;
        }

        // Frosted Pines backdrop, ported from src/render/winter-backdrops.js.
        private void DrawPinesBackground(PixelCanvas c, float time)
        {
            c.FillRect(0, 0, W, 42, skyTop);
            c.FillRect(0, 42, W, 58, skyMid);
            c.FillRect(0, 100, W, 52, skyLow);
            c.FillRect(0, 152, W, H - 152, skyGlow);

            c.CircleStep(398, 54, 26, sunRing, 3);
            c.CircleStep(398, 54, 19, sun, 3);

            // Flat high clouds.
            for (int i = 0; i < 6; i++)
            {
                int cx = ModInt(i * 173 + 40, W + 140) - 70;
                int cy = 26 + (i % 3) * 17;
                c.FillRect(cx, cy, 44 + (i % 2) * 18, 5, cloud);
                c.FillRect(cx + 10, cy - 4, 22, 4, cloud);
                c.FillRect(cx + 4, cy + 5, 34, 2, cloudShade);
            }

            // Far frosted ridge.
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                int y = R(172f + (float)Math.Sin(wx * 0.014f) * 7f + (float)Math.Sin(wx * 0.037f) * 3f);
                c.FillRect(x, y, 4, H - y, pineFar);
                c.FillRect(x, y, 4, 3, snowShade);
            }
            for (int i = -1; i < W / 46 + 2; i++)
            {
                int wx = i * 46 + 18;
                int hgt = 24 + ModInt(i * 7 + 3, 3) * 6;
                DrawPine(c, wx, 184, hgt, pineMid, pineMidShade, snow, snowShade);
            }

            // Mid snow band and pines.
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                int y = R(196f + (float)Math.Sin(wx * 0.02f + 1.2f) * 5f);
                c.FillRect(x, y, 4, H - y, snowShade);
                c.FillRect(x, y, 4, 4, snow);
            }
            for (int i = -1; i < W / 74 + 2; i++)
            {
                int wx = i * 74 + 26;
                int hgt = 40 + ModInt(i * 11 + 1, 3) * 9;
                DrawPine(c, wx, 206, hgt, pineMid, pineMidShade, snow, snowShade);
            }

            // Near snowdrifts and pines.
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                int y = R(214f + (float)Math.Sin(wx * 0.03f + 2.4f) * 3f + (float)Math.Sin(wx * 0.08f) * 1.5f);
                c.FillRect(x, y, 4, H - y, snow);
                c.FillRect(x, y, 4, 2, snowShade);
            }
            for (int i = -1; i < W / 150 + 2; i++)
            {
                int wx = i * 150 + 40;
                int hgt = 64 + ModInt(i * 5 + 2, 3) * 8;
                DrawPine(c, wx, 234, hgt, pineNear, pineNearShade, snow, snowShade);
                c.FillRect(wx - 20, 236, 44, 4, snow);
            }

            // Soft light snow over everything.
            DrawSnowFlakes(c, time, 46, 26f, 14f, PixelCanvas.Rgba(255, 255, 255, 217), 1);
        }

        private void DrawPine(PixelCanvas c, int x, int baseY, int height, Color32 body, Color32 shade, Color32 snowCol, Color32 snowShadeCol)
        {
            c.FillRect(x - 2, baseY - 6, 4, 6, shade);
            for (int i = 0; i < 3; i++)
            {
                float k = (i + 1) / 3f;
                int half = R(height * 0.36f * k * (i == 2 ? 0.82f : 1f));
                int topY = R(baseY - 6 - height * k * 0.92f);
                int hi = Math.Max(6, R(height * 0.36f));
                for (int yy = 0; yy < hi; yy++)
                {
                    int w = Math.Max(2, R((yy / (float)hi) * half * 2f));
                    int yy2 = topY + hi - yy;
                    c.FillRect(x - w / 2, yy2, w + 1, 1, body);
                    c.FillRect(x + w / 2 - 2, yy2, 3, 1, shade);
                }
                c.FillRect(R(x - half * 0.55f), topY + hi - 2, Math.Max(2, R(half * 0.7f)), 2, snowCol);
                c.FillRect(R(x + half * 0.2f), topY + hi - 1, Math.Max(2, R(half * 0.5f)), 1, snowShadeCol);
            }
            c.FillRect(x - 1, R(baseY - 6 - height * 0.9f), 3, 3, snowCol);
        }

        // Ice Caverns backdrop, ported from src/render/winter-backdrops.js.
        private void DrawCavernBackground(PixelCanvas c, float time)
        {
            c.FillRect(0, 0, W, 60, skyTop);
            c.FillRect(0, 60, W, 70, skyMid);
            c.FillRect(0, 130, W, 60, skyLow);
            c.FillRect(0, 190, W, H - 190, skyGlow);

            // Rock ceiling with stalactites.
            Color32 rockDark = Hex("#060d1a");
            Color32 rockMid = Hex("#081222");
            Color32 rockTip = Hex("#10233f");
            c.FillRect(0, 0, W, 10, rockDark);
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                int drop = 8 + R(Math.Abs((float)Math.Sin(wx * 0.045f)) * 12f + Math.Abs((float)Math.Sin(wx * 0.12f)) * 6f);
                c.FillRect(x, 0, 4, drop, rockMid);
                c.FillRect(x + 1, drop - 2, 2, 2, rockTip);
            }

            // Far ice wall columns.
            for (int i = -1; i < W / 68 + 2; i++)
            {
                int wx = i * 68;
                int tall = 92 + ModInt(i * 7 + 2, 4) * 12;
                int top = 24;
                c.FillRect(wx, top, 46, tall + 60, iceFar);
                c.FillRect(wx + 34, top, 12, tall + 60, iceFarShade);
                c.FillRect(wx + 6, top + 10, 4, tall - 10, iceMid);
                c.FillRect(wx + 18, top + 26, 5, tall - 30, iceMid);
                c.FillRect(wx + 12, top + 40, 6, 3, iceNear);
                c.FillRect(wx + 24, top + 70, 7, 3, iceNear);
                c.FillRect(wx + 8, top + 96, 5, 3, iceNear);
            }

            // Hanging icicles on the cave roof line.
            for (int i = -1; i < W / 34 + 2; i++)
            {
                int wx = i * 34;
                int len = 10 + ModInt(i * 13 + 5, 4) * 5;
                c.FillRect(wx, 12, 6, 4, iceNear);
                c.FillRect(wx + 1, 16, 4, R(len * 0.6f), iceNear);
                c.FillRect(wx + 2, 16 + R(len * 0.6f), 2, R(len * 0.4f), iceNear);
                c.FillRect(wx + 1, 14, 2, 4, crystalA);
            }

            // Mid ice pillars with glowing crystal clusters.
            for (int i = -1; i < W / 116 + 2; i++)
            {
                int wx = i * 116;
                int colH = 118 + ModInt(i * 5 + 1, 3) * 14;
                int top = 196 - colH;
                c.FillRect(wx + 10, top, 42, colH, iceMidShade);
                c.FillRect(wx + 14, top, 30, colH, iceMid);
                c.FillRect(wx + 14, top, 6, colH, iceNear);
                c.FillRect(wx + 16, top - 6, 26, 6, iceNear);
                c.FillRect(wx + 22, top - 11, 14, 6, iceNear);
                c.FillRect(wx + 38, top + 8, 5, colH - 8, iceNearShade);
                int glow = R((0.55f + 0.45f * (float)Math.Sin(time * 2.4f + i * 1.8f)) * 255f);
                int ccx = wx + 14;
                int ccy = top + 34;
                int halo = 20 + R(glow / 255f * 3f);
                c.FillRect(ccx - halo / 2, ccy - halo / 2, halo, halo, WithAlpha(i % 2 == 0 ? crystalB : crystalA, 40 + glow / 6));
                Color32 colA = i % 2 != 0 ? crystalB : crystalC;
                Color32 colB = i % 2 != 0 ? crystalA : crystalB;
                c.FillRect(ccx - 3, ccy - 4, 5, 16, colA);
                c.FillRect(ccx + 3, ccy - 10, 5, 22, colB);
                c.FillRect(ccx - 8, ccy + 2, 4, 10, colA);
                c.FillRect(ccx + 4, ccy - 8, 2, 5, PixelCanvas.Rgba(255, 255, 255, 255));
                c.FillRect(ccx - 2, ccy - 2, 2, 4, PixelCanvas.Rgba(255, 255, 255, 255));
            }

            // Cave floor mist and drifting ice motes.
            Color32 mist = PixelCanvas.Rgba(111, 200, 248, 26);
            for (int x = 0; x < W; x += 8)
            {
                float wx = x;
                int wave = R((float)Math.Sin(wx * 0.02f + time * 0.7f) * 3f);
                c.FillRect(x, 196 + wave, 8, 22, mist);
            }
            Color32 mote = PixelCanvas.Rgba(191, 232, 255, 140);
            for (int i = 0; i < 22; i++)
            {
                int sx = R(ModF(i * 131f + (float)Math.Sin(time * 0.6f + i) * 10f, W));
                int sy = 60 + R(ModF(i * 47f + time * 9f, 150f));
                c.FillRect(sx, sy, 2, 2, mote);
            }
        }

        // Blizzard Pass backdrop, ported from src/render/winter-backdrops.js.
        private void DrawBlizzardBackground(PixelCanvas c, float time)
        {
            c.FillRect(0, 0, W, 46, skyTop);
            c.FillRect(0, 46, W, 62, skyMid);
            c.FillRect(0, 108, W, 58, skyLow);
            c.FillRect(0, 166, W, H - 166, skyGlow);

            // Rolling storm cloud bank along the top.
            for (int x = 0; x < W; x += 4)
            {
                float wx = x + time * 22f;
                int y = R(20f + (float)Math.Sin(wx * 0.024f) * 6f + (float)Math.Sin(wx * 0.06f + 1f) * 3f);
                c.FillRect(x, 0, 4, y + 6, cloudShade);
                c.FillRect(x, 0, 4, Math.Max(0, y - 4), cloud);
            }

            // Far mountain range with snow caps.
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                float peak = 118f + (float)Math.Sin(wx * 0.012f + 0.5f) * 24f + (float)Math.Sin(wx * 0.03f) * 10f + Math.Abs((float)Math.Sin(wx * 0.07f)) * 8f;
                int y = R(peak);
                c.FillRect(x, y, 4, H - y, mountFar);
                if (y < 140) c.FillRect(x, y, 4, 5, snowCap);
                else c.FillRect(x, y, 4, 3, mountFarShade);
            }

            // Frozen waterfalls spilling down far cliffs.
            const int perW = 300;
            for (int i = -1; i < W / perW + 2; i++)
            {
                int fx = i * perW + 96;
                c.FillRect(fx - 34, 118, 116, 96, mountMidShade);
                c.FillRect(fx - 34, 118, 116, 6, mountMid);
                c.FillRect(fx - 30, 118, 108, 4, snowCap);
                c.FillRect(fx, 122, 34, 92, waterfallDark);
                c.FillRect(fx + 2, 122, 30, 92, waterfall);
                for (int k = 0; k < 5; k++)
                {
                    int sx = fx + 4 + k * 6;
                    int len = 28 + ((k * 17) % 40);
                    int yo = (k * 23) % 56;
                    c.FillRect(sx, 124 + yo, 2, len, waterfallLight);
                    int drift = R((float)Math.Sin(time * 1.6f + k * 1.3f) * 2f);
                    c.FillRect(sx + 1, 128 + yo + drift, 1, 8, waterfallLight);
                }
                c.FillRect(fx - 8, 208, 50, 8, waterfallDark);
                c.FillRect(fx - 4, 206, 42, 6, waterfall);
                c.FillRect(fx + 6, 200, 8, 6, waterfall);
                c.FillRect(fx + 22, 202, 6, 5, waterfall);
                c.FillRect(fx + 8, 200, 4, 2, waterfallLight);
                c.FillRect(fx, 206, 10, 2, waterfallLight);
            }

            // Mid snow ridges and narrow rock ledges.
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                int y = R(198f + (float)Math.Sin(wx * 0.024f + 1.7f) * 10f + (float)Math.Sin(wx * 0.05f) * 4f);
                c.FillRect(x, y, 4, H - y, mountNear);
                c.FillRect(x, y, 4, 3, snowCap);
                c.FillRect(x, y + 3, 4, 4, mountNearShade);
            }
            for (int i = -1; i < W / 150 + 2; i++)
            {
                int lx = i * 150 + 46;
                c.FillRect(lx, 176, 54, 6, mountNearShade);
                c.FillRect(lx + 8, 182, 38, 26, mountNearShade);
                c.FillRect(lx + 16, 208, 22, 22, mountNearShade);
                c.FillRect(lx, 176, 54, 3, ledge);
                c.FillRect(lx + 2, 173, 50, 3, snowCap);
                c.FillRect(lx + 6, 182, 4, 10, waterfall);
                c.FillRect(lx + 20, 182, 3, 14, waterfall);
                c.FillRect(lx + 38, 182, 4, 9, waterfall);
            }

            // Near snow bank.
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                int y = R(216f + (float)Math.Sin(wx * 0.035f + 0.4f) * 4f);
                c.FillRect(x, y, 4, H - y, snowCap);
                c.FillRect(x, y, 4, 2, ledge);
            }

            // Blowing wind streaks.
            Color32 streak = PixelCanvas.Rgba(238, 248, 255, 71);
            for (int i = 0; i < 10; i++)
            {
                int laneY = 46 + i * 19;
                int len = 34 + (i % 3) * 18;
                int sp = 200 + (i % 4) * 40;
                int sx = R(ModF(i * 151f + time * sp, W + len + 40) - len - 20);
                int wob = R((float)Math.Sin(time * 3f + i * 1.9f) * 3f);
                c.FillRect(sx, laneY + wob, len, 2, streak);
                c.FillRect(sx + len - 6, laneY + wob - 2, 4, 2, streak);
            }

            // Heavy driven snow and driving haze.
            DrawSnowFlakes(c, time, 92, 78f, 66f, PixelCanvas.Rgba(255, 255, 255, 217), 1);
            DrawSnowFlakes(c, time, 40, 120f, 86f, PixelCanvas.Rgba(238, 248, 255, 242), 2);
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(200, 220, 240, 26));
        }

        private void DrawSnowFlakes(PixelCanvas c, float time, int count, float speed, float wind, Color32 color, int size)
        {
            for (int i = 0; i < count; i++)
            {
                int sx = R(ModF(i * 97f + (float)Math.Sin(time * 0.8f + i * 1.7f) * 14f - time * wind - i * 13f, W + 12) - 6f);
                int sy = R(ModF(i * 53f + time * speed * (0.7f + (i % 5) * 0.12f) + i * 29f, H + 8) - 4f);
                c.FillRect(sx, sy, size + (i % 2), size, color);
            }
        }

        // Glacier Heart backdrop, ported from src/render/winter-backdrops.js.
        private void DrawGlacierBackground(PixelCanvas c, float time)
        {
            c.FillRect(0, 0, W, 40, skyTop);
            c.FillRect(0, 40, W, 60, skyMid);
            c.FillRect(0, 100, W, 60, skyLow);
            c.FillRect(0, 160, W, H - 160, skyGlow);

            // Aurora ribbons drifting across the upper hall.
            Color32[] auroraCols = { auroraA, auroraB, auroraC };
            for (int band = 0; band < 3; band++)
            {
                Color32 col = auroraCols[band];
                for (int x = 0; x < W; x += 6)
                {
                    float wx = x;
                    int y = 16 + band * 12 + R((float)Math.Sin(wx * 0.026f + time * 1.4f + band * 1.5f) * 9f + (float)Math.Sin(wx * 0.06f - time * 0.9f) * 4f);
                    c.FillRect(x, y, 6, 6 + band * 2, WithAlpha(col, 77 - band * 18));
                    c.FillRect(x, y + 6, 6, 14, WithAlpha(col, 31));
                }
            }

            // Far palace wall with frozen stained-glass windows.
            const int perWin = 196;
            Color32[] paneCols = { crystalA, auroraB, crystalB, crystalC };
            for (int i = -1; i < W / perWin + 2; i++)
            {
                int gx = i * perWin + 62;
                int gy = 44;
                int gw = 52;
                int gh = 92;
                c.FillRect(gx - 5, gy - 6, gw + 10, gh + 12, pillarDark);
                c.FillRect(gx - 3, gy - 4, gw + 6, gh + 8, pillarBody);
                for (int k = 0; k < 16; k++)
                {
                    int inset = Math.Abs(k - 8) * 2;
                    int ww = Math.Max(2, gw + 6 - inset * 2);
                    c.FillRect(gx - 3 + inset, gy - 20 + k, ww, 1, pillarBody);
                }
                for (int ry = 0; ry < 5; ry++)
                {
                    for (int rx = 0; rx < 4; rx++)
                    {
                        int alpha = R(140f + 51f * (float)Math.Sin(time * 1.5f + rx + ry + i));
                        c.FillRect(gx + 2 + rx * 12, gy + 4 + ry * 16, 10, 14, WithAlpha(paneCols[ModInt(rx + ry * 2 + i, 4)], alpha));
                    }
                }
                for (int rx = 0; rx <= 4; rx++) c.FillRect(gx + 1 + rx * 12, gy - 2, 2, gh + 4, pillarDark);
                for (int ry = 0; ry <= 5; ry++) c.FillRect(gx - 1, gy + 2 + ry * 16, gw + 2, 2, pillarDark);
                c.FillRect(gx - 8, gy + gh + 4, gw + 16, 3, pillarLight);
            }

            // Row of frozen pillars with crystal lanterns.
            const int perP = 152;
            for (int i = -1; i < W / perP + 2; i++)
            {
                int pxp = i * perP + 40;
                int top = 62;
                int ph = 152;
                c.FillRect(pxp, top, 24, ph, pillarDark);
                c.FillRect(pxp + 2, top + 2, 18, ph - 4, pillarBody);
                c.FillRect(pxp + 3, top + 2, 3, ph - 4, pillarLight);
                for (int fy = top + 22; fy < top + ph - 12; fy += 26) c.FillRect(pxp + 10, fy, 3, 16, pillarDark);
                c.FillRect(pxp - 5, top - 5, 34, 8, pillarBody);
                c.FillRect(pxp - 5, top + ph - 4, 34, 8, pillarBody);
                c.FillRect(pxp - 5, top - 5, 34, 2, pillarLight);
                c.FillRect(pxp - 5, top + ph - 4, 34, 2, pillarLight);
                int glow = R((0.5f + 0.5f * (float)Math.Sin(time * 2.2f + i * 1.7f)) * 255f);
                int lx = pxp + 12;
                int ly = top + 26;
                c.FillRect(lx - 9, ly - 9, 18, 18, WithAlpha(crystalA, 32 + glow / 6));
                c.FillRect(lx - 4, ly - 6, 8, 12, pillarLight);
                c.FillRect(lx - 2, ly - 10, 4, 5, pillarLight);
                c.FillRect(lx - 2, ly - 4, 4, 8, crystalA);
                c.FillRect(lx - 2, ly - 6, 2, 4, PixelCanvas.Rgba(255, 255, 255, 255));
            }

            // Glossy ice floor sheen along the bottom.
            c.FillRect(0, 200, W, H - 200, PixelCanvas.Rgba(191, 232, 255, 36));
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                int y = R(224f + (float)Math.Sin(wx * 0.03f) * 2f);
                c.FillRect(x, y, 4, 1, tileTop);
            }

            // Slow glittering frost motes.
            for (int i = 0; i < 30; i++)
            {
                int sx = R(ModF(i * 127f + (float)Math.Sin(time * 0.5f + i * 2.1f) * 16f, W));
                int sy = 50 + R(ModF(i * 41f + time * 6f, 170f));
                bool tw = ModInt((int)Math.Floor(time * 3f + i), 3) == 0;
                c.FillRect(sx, sy, 2, 2, tw ? PixelCanvas.Rgba(255, 255, 255, 217) : PixelCanvas.Rgba(191, 232, 255, 128));
            }
        }

        // Glacier Heart boss chamber backdrop, ported from drawGlacierChamber in
        // src/render/boss-art.js (Step 8B ice palace hall).
        private void DrawGlacierChamberBackground(PixelCanvas c, float time)
        {
            // Deep blue frost wall with block seams.
            c.FillRect(0, 0, W, H, bossPaletteWallDark);
            const int brickH = 22;
            const int brickW = 40;
            for (int row = 0; row < 10; row++)
            {
                int y = 14 + row * brickH;
                int off = row % 2 == 1 ? brickW / 2 : 0;
                for (int x = -brickW + off; x < W + brickW; x += brickW)
                {
                    int k = row * 5 + R((x - off) / (float)brickW);
                    c.FillRect(x + 2, y + 2, brickW - 4, brickH - 4, ModInt(k, 3) == 0 ? bossPaletteWall : bossPaletteWallDark);
                    c.FillRect(x + 2, y + 2, brickW - 4, 2, bossPaletteWallLight);
                    c.FillRect(x + 2, y + brickH - 4, brickW - 4, 2, bossPaletteWallDark);
                    if (ModInt(k, 4) == 0)
                    {
                        c.FillRect(x + 9, y + 8, 2, 2, bossPaletteWallLight);
                        c.FillRect(x + brickW - 13, y + 12, 3, 2, bossPaletteWallLight);
                    }
                }
            }

            // Tall frozen pillars with glowing ice lanterns.
            int[] pillarX = { 46, 408 };
            for (int i = 0; i < 2; i++)
            {
                int px = pillarX[i];
                c.FillRect(px, 10, 26, 214, bossStoneDark);
                c.FillRect(px, 10, 5, 214, bossStone);
                c.FillRect(px + 5, 10, 2, 214, bossStoneLight);
                for (int fy = 40; fy < 210; fy += 24) c.FillRect(px + 11, fy, 2, 15, bossStoneDark);
                c.FillRect(px - 5, 8, 36, 6, bossStoneLight);
                c.FillRect(px - 5, 216, 36, 6, bossStoneLight);
                c.FillRect(px - 5, 8, 36, 2, bossPaletteGold);
                c.FillRect(px - 5, 216, 36, 2, bossPaletteGold);

                // Hanging crystal lantern with a pulsing two-layer halo.
                int tx = px + 13;
                int ty = 76;
                int pulse = R((float)Math.Sin(time * 3f + i * 2f) * 2f);
                c.CircleStep(tx, ty, 22 + pulse, PixelCanvas.Rgba(127, 216, 255, R(0.12f * 255f)), 4);
                c.CircleStep(tx, ty, 11 + R(pulse / 2f), PixelCanvas.Rgba(127, 216, 255, R(0.24f * 255f)), 3);
                c.FillRect(tx - 1, 30, 2, 34, bossPaletteGold);
                c.FillRect(tx - 4, ty - 3, 8, 10, bossPaletteGoldLight);
                c.FillRect(tx - 2, ty - 8, 4, 5, bossPaletteGoldLight);
                c.FillRect(tx - 2, ty, 4, 5, bossPaletteCoreLight);
                c.FillRect(tx - 2, ty + 7, 4, 3, bossPaletteGold);
            }

            // Central giant snowflake / frozen heart relief (globalAlpha 0.94).
            const int reliefAlpha = 240;
            c.CircleStep(240, 104, 62, WithAlpha(bossPaletteWallLight, reliefAlpha), 5);
            c.CircleStep(240, 104, 53, WithAlpha(bossPaletteWallDark, reliefAlpha), 5);
            c.CircleStep(240, 104, 42, WithAlpha(bossPaletteCoreDark, reliefAlpha), 4);
            c.CircleStep(240, 104, 34, WithAlpha(bossPaletteCore, reliefAlpha), 4);
            c.CircleStep(240, 104, 22, WithAlpha(bossPaletteCoreLight, reliefAlpha), 3);
            c.CircleStep(240, 104, 10, WithAlpha(bossPaletteGoldLight, reliefAlpha), 2);
            // Six snowflake arms with small side branches.
            for (int i = 0; i < 6; i++)
            {
                float a = (i / 6f) * (float)Math.PI * 2f + (float)Math.PI / 6f;
                Color32 armColor = WithAlpha(i % 2 == 1 ? bossPaletteGold : bossPaletteGoldLight, reliefAlpha);
                for (int r = 30; r <= 72; r += 6)
                {
                    int ax = R(240f + (float)Math.Cos(a) * r) - 2;
                    int ay = R(104f + (float)Math.Sin(a) * r) - 2;
                    int sz = r > 62 ? 6 : 4;
                    c.FillRect(ax, ay, sz, sz, armColor);
                    if (r == 48)
                    {
                        c.FillRect(R(ax + (float)Math.Cos(a + 1.1f) * 8f), R(ay + (float)Math.Sin(a + 1.1f) * 8f), 4, 4, armColor);
                        c.FillRect(R(ax + (float)Math.Cos(a - 1.1f) * 8f), R(ay + (float)Math.Sin(a - 1.1f) * 8f), 4, 4, armColor);
                    }
                }
            }

            // Hanging aurora ribbons across the top of the hall.
            Color32[] auroraCols = { auroraA, auroraB, auroraC };
            for (int band = 0; band < 3; band++)
            {
                int alpha = R((0.28f - band * 0.06f) * 255f);
                for (int x = 0; x < W; x += 6)
                {
                    int y = 8 + band * 7 + R((float)Math.Sin(x * 0.028f + time * 1.6f + band * 1.3f) * 5f);
                    c.FillRect(x, y, 6, 5, WithAlpha(auroraCols[band], alpha));
                }
            }

            // Ice-blue banners either side of the relief with a snowflake crest.
            int[] bx = { 116, 338 };
            int[] fold = { 1, -1 };
            for (int i = 0; i < 2; i++)
            {
                c.FillRect(bx[i] - 3, 30, 28, 3, bossPaletteGold);
                c.FillRect(bx[i], 33, 22, 56, bossPaletteBanner);
                c.FillRect(bx[i] + (fold[i] > 0 ? 15 : 3), 33, 4, 56, bossPaletteBannerDark);
                c.FillRect(bx[i], 81, 22, 3, bossPaletteGold);
                for (int k = 0; k < 5; k++)
                {
                    c.FillRect(bx[i] + k * 4, 84, 3, 4, bossPaletteGold);
                    c.FillRect(bx[i] + 2 + k * 4, 88, 3, 4, bossPaletteGold);
                }
                c.FillRect(bx[i] + 9, 42, 4, 4, bossPaletteGoldLight);
                c.FillRect(bx[i] + 9, 54, 4, 10, bossPaletteGoldLight);
                c.FillRect(bx[i] + 5, 47, 12, 3, bossPaletteGoldLight);
                c.FillRect(bx[i] + 6, 52, 10, 2, bossPaletteGoldLight);
                c.FillRect(bx[i] + 10, 48, 2, 5, bossPaletteCoreLight);
                c.FillRect(bx[i] + 10, 57, 2, 5, bossPaletteCoreLight);
            }

            // Cold blue glow above the floor.
            c.FillRect(0, 190, W, H - 190, PixelCanvas.Rgba(127, 216, 255, R(0.10f * 255f)));
        }

        private void DrawCloudLayer(PixelCanvas c)
        {
            const float spacing = 165f;
            int first = (int)Math.Floor((-90f) / spacing);
            int last = (int)Math.Ceiling((W + 90f) / spacing);
            int[] offsets = { 0, 55, 20 };
            float[] scales = { 0.9f, 0.65f, 1.05f };
            for (int i = first; i <= last; i++)
            {
                int k = LevelGrid.Mod(i, 3);
                int x = R(i * spacing + offsets[k]);
                int y = 26 + LevelGrid.Mod((i + 7) * 29, 5) * 9;
                DrawCloud(c, x, y, scales[k]);
            }
        }

        private void DrawCloud(PixelCanvas c, int x, int y, float scale)
        {
            int s = Math.Max(2, R(4f * scale));
            int[,] blocks = { { 0, 2, 8, 2 }, { 2, 1, 5, 1 }, { 7, 1, 3, 1 }, { 1, 4, 7, 1 } };
            for (int i = 0; i < blocks.GetLength(0); i++)
            {
                c.FillRect(x + blocks[i, 0] * s, y + blocks[i, 1] * s, blocks[i, 2] * s, blocks[i, 3] * s, cloud);
            }
            int[,] shadeBlocks = { { 2, 4, 5 }, { 3, 3, 3 } };
            for (int i = 0; i < shadeBlocks.GetLength(0); i++)
            {
                c.FillRect(x + shadeBlocks[i, 0] * s, y + shadeBlocks[i, 1] * s, shadeBlocks[i, 2] * s, s, cloudShade);
            }
        }

        private void DrawDune(PixelCanvas c, float baseY, float amp, float freq, float phase, Color32 color, Color32 shade)
        {
            for (int x = 0; x < W; x += 4)
            {
                float wx = x;
                float wave = (float)(Math.Sin(wx * freq + phase) * amp + Math.Sin(wx * freq * 2.3f + phase * 1.7f) * amp * 0.32f);
                int y = R(baseY + wave);
                c.FillRect(x, y, 4, Math.Max(0, H - y), color);
                c.FillRect(x, y, 4, 6, shade);
                if (LevelGrid.Mod((int)Math.Floor(wx / 4f), 13) == 5)
                {
                    c.FillRect(x, y + 14, 12, 2, color);
                }
            }
        }

        private void DrawRuinLayer(PixelCanvas c)
        {
            const float spacing = 310f;
            int first = (int)Math.Floor(-100f / spacing);
            int last = (int)Math.Ceiling((W + 100f) / spacing);
            int[] widths = { 64, 44, 0, 54 };
            int[] heights = { 52, 40, 0, 46 };
            int[] offsets = { 0, 70, 0, 110 };
            for (int i = first; i <= last; i++)
            {
                int k = LevelGrid.Mod(i, 4);
                if (widths[k] == 0) continue;
                int x = R(i * spacing + offsets[k]);
                DrawRuin(c, x, 188 - heights[k], widths[k], heights[k]);
            }
        }

        private void DrawRuin(PixelCanvas c, int x, int y, int width, int height)
        {
            const int pillar = 14;
            int baseY = y + height;
            int[] px = { x, x + width - pillar };
            int[] top = { y + 8, y };
            for (int i = 0; i < 2; i++)
            {
                c.FillRect(px[i], top[i], pillar, baseY - top[i], ruin);
                c.FillRect(px[i], top[i], 3, baseY - top[i], ruinLight);
                c.FillRect(px[i] + pillar - 3, top[i], 3, baseY - top[i], ruinShade);
                for (int ly = top[i] + 10; ly < baseY; ly += 12)
                {
                    c.FillRect(px[i] + 4, ly, pillar - 8, 1, ruinShade);
                }
            }
            c.FillRect(x - 3, y + 2, width + 6, 10, ruin);
            c.FillRect(x - 3, y + 2, width + 6, 3, ruinLight);
            c.FillRect(x + (int)Math.Floor(width * 0.45f), y + 5, (int)Math.Floor(width * 0.22f), 7, ruinShade);
            c.FillRect(x + 12, y + 12, 3, 5, ruinShade);
        }

        private void DrawCactusLayer(PixelCanvas c)
        {
            const float spacing = 185f;
            int first = (int)Math.Floor(-60f / spacing);
            int last = (int)Math.Ceiling((W + 60f) / spacing);
            int[] heights = { 28, 0, 36 };
            int[] offsets = { 0, 0, 75 };
            for (int i = first; i <= last; i++)
            {
                int k = LevelGrid.Mod(i, 3);
                if (heights[k] == 0) continue;
                int x = R(i * spacing + offsets[k]);
                DrawCactus(c, x, 212, heights[k]);
            }
        }

        private void DrawCactus(PixelCanvas c, int x, int y, int h)
        {
            c.FillRect(x, y - h + 6, 8, h, cactusShade);
            c.FillRect(x, y - h + 6, 6, h, cactus);
            c.FillRect(x + 1, y - h + 2, 4, 5, cactus);
            c.FillRect(x - 7, y - h + 18, 7, 5, cactusShade);
            c.FillRect(x - 7, y - h + 10, 4, 13, cactusShade);
            c.FillRect(x + 8, y - h + 12, 8, 5, cactusShade);
            c.FillRect(x + 12, y - h + 4, 4, 13, cactusShade);
            c.FillRect(x - 6, y - h + 18, 6, 3, cactus);
            c.FillRect(x + 9, y - h + 12, 7, 3, cactus);
            for (int ly = y - h + 14; ly < y; ly += 10)
            {
                c.FillRect(x + 5, ly, 2, 3, cactusShade);
            }
        }

        // Dark slots under the ground-row floor gaps, as in drawChasm.
        private void DrawChasm(PixelCanvas c, LevelGrid grid, RoomCfg room)
        {
            if (room == null || room.row != 0) return;
            int T = grid.TileSize;
            int topRow = grid.Rows - 3;
            int baseY = topRow * T;
            int height = (grid.Rows - topRow) * T;
            int gapStart = -1;
            for (int col = 0; col <= grid.Cols; col++)
            {
                bool empty = col < grid.Cols && grid.TileChar(col, topRow) != '#';
                if (empty && gapStart < 0) gapStart = col;
                if (!empty && gapStart >= 0)
                {
                    int x = gapStart * T;
                    int w = (col - gapStart) * T;
                    c.FillRect(x, baseY, w, height, chasm);
                    c.FillRect(x, baseY, 4, height, chasmLight);
                    c.FillRect(x + w - 4, baseY, 4, height, chasmDark);
                    gapStart = -1;
                }
            }
        }

        // ---------- stage props (exit, checkpoints, barriers) ----------

        private void DrawExit(PixelCanvas c, SliceSimulation sim)
        {
            if (sim.Exit == null || sim.Exit.RoomId != sim.ViewRoomId) return;
            int x = R(sim.Exit.Box.x);
            int y = R(sim.Exit.Box.y);
            int w = R(sim.Exit.Box.w);
            int h = R(sim.Exit.Box.h);

            c.FillRect(x, y, w, 5, exitDark);
            c.FillRect(x, y, 4, h, exitDark);
            c.FillRect(x + w - 4, y, 4, h, exitDark);
            c.FillRect(x + 4, y + 5, w - 8, h - 5, exitGold);
            c.FillRect(x + 6, y + 9, w - 12, h - 13, exitDark);
            int cx = x + w / 2;
            int cy = y + h / 2 + 2;
            c.CircleStep(cx, cy, 7, exitGold, 2);
            c.CircleStep(cx, cy, 4, exitLight, 2);
            c.FillRect(cx - 1, y + 1, 2, 2, exitLight);
            c.FillRect(x + w - 7, y + 8, 2, 2, exitGold);
            c.FillRect(x + 5, y + h - 12, 2, 2, exitGold);
            c.FillRect(x + 4, y + h - 4, w - 8, 4, exitDark);
            if (!sim.ExitOpen)
            {
                c.FillRect(x + 2, y + 4, w - 4, 5, bossStoneDark);
                c.FillRect(x + 2, y + h - 12, w - 4, 5, bossStoneDark);
                c.FillRect(x + w / 2 - 5, y + h / 2 - 4, 10, 9, bossStoneDark);
                c.FillRect(x + w / 2 - 3, y + h / 2 - 2, 6, 5, sparkGold);
            }
        }

        private void DrawBossDoors(PixelCanvas c, SliceSimulation sim)
        {
            BossSystem b = sim.Boss;
            if (b == null || !b.HasRoom) return;
            BossRoomDef d = b.Def;
            if (sim.ViewRoomId == d.entryRoom)
            {
                int x = R(d.entryDoorX), y = R(d.entryDoorY), w = R(d.entryDoorW), h = R(d.entryDoorH);
                if (b.Defeated)
                {
                    c.FillRect(x + 2, y + 2, w - 4, h - 2, chasmDark);
                    c.FillRect(x, y, 2, h, bossStoneDark);
                    c.FillRect(x + w - 2, y, 2, h, bossStoneDark);
                }
                else
                {
                    c.FillRect(x, y, w, h, bossStoneDark);
                    c.FillRect(x + 2, y + 2, w - 4, h - 4, bossStone);
                    c.FillRect(x + 4, y + 6, w - 8, 3, bossStoneLight);
                    c.FillRect(x + w / 2 - 3, y + h / 2 - 5, 6, 10, sparkGold);
                    c.FillRect(x + w / 2 - 1, y + h / 2 - 3, 2, 6, exitDark);
                    c.FillRect(x + 3, y + h - 8, w - 6, 3, bossStoneDark);
                }
            }
            if (sim.ViewRoomId == d.arenaRoom)
            {
                int x = R(d.doorX), y = R(d.doorY), w = R(d.doorW), h = R(d.doorH);
                if (b.DoorOpen)
                {
                    c.FillRect(x, y, w, h, chasmDark);
                    c.FillRect(x + 2, y, 2, h, sparkGold);
                    c.FillRect(x + w - 4, y, 2, h, sparkGold);
                    c.FillRect(x + 2, y, w - 4, 3, sparkGold);
                    if (b.DoorOpenFlash > 0f) c.FillRect(x, y + h / 2 - 3, w, 6, WithAlpha(sparkCore, 160));
                }
                else
                {
                    c.FillRect(x, y, w, h, bossStoneDark);
                    c.FillRect(x + 3, y + 2, w - 6, h - 4, bossStone);
                    for (int sy = y + 12; sy < y + h - 8; sy += 18)
                    {
                        c.FillRect(x + 4, sy, w - 8, 3, bossStoneLight);
                        c.FillRect(x + 4, sy + 8, w - 8, 2, bossStoneDark);
                    }
                    c.FillRect(x + 4, y + h / 2 - 4, w - 8, 8, sparkGold);
                }
            }
        }

        private void DrawCheckpoints(PixelCanvas c, SliceSimulation sim)
        {
            float flashSeconds = Math.Max(0.01f, settings.stage.checkpointFlashSeconds);
            for (int i = 0; i < sim.Checkpoints.Count; i++)
            {
                CheckpointState cp = sim.Checkpoints[i];
                if (cp.RoomId != sim.ViewRoomId) continue;
                int x = R(cp.X);
                int y = R(cp.Y);
                int w = R(cp.W);
                int h = R(cp.H);
                bool on = cp.Active;
                int cx = x + w / 2;
                int cy = y + 5;
                c.FillRect(x, y + h - 4, w, 4, gateDark);
                c.FillRect(x + 2, y + h - 7, w - 4, 3, gateBody);
                c.FillRect(cx - 1, cy + 2, 3, h - 9, gateDark);
                Color32 lamp = on ? checkpointOn : checkpointOff;
                c.FillRect(cx + 1, cy + 5, 5, 4, lamp);
                c.FillRect(cx + 4, cy + 9, 2, 2, lamp);
                if (on) c.CircleStep(cx, cy, 9, PixelCanvas.Rgba(57, 230, 255, 41), 3);
                c.CircleStep(cx, cy, 5, lamp, 2);
                c.FillRect(cx - 1, cy - 2, 2, 3, on ? checkpointLight : gateDark);
                if (on)
                {
                    int pulse = 2 + (int)Math.Floor((Math.Sin(sim.Time * 6f) * 0.5f + 0.5f) * 5f);
                    c.FillRect(cx - 5 - pulse, cy - 6, 2, 2, checkpointLight);
                    c.FillRect(cx + 4 + pulse, cy - 2, 2, 2, checkpointLight);
                    c.FillRect(cx - 3 - pulse, cy + 5, 2, 2, checkpointLight);
                }
                if (cp.FlashTimer > 0f)
                {
                    for (int k = 0; k < 6; k++)
                    {
                        float a = k * (float)Math.PI / 3f;
                        int rr = 10 + R((1f - cp.FlashTimer / flashSeconds) * 10f);
                        c.FillRect(R(cx + (float)Math.Cos(a) * rr) - 1, R(cy + (float)Math.Sin(a) * rr) - 1, 3, 3, checkpointLight);
                    }
                }
            }
        }

        private void DrawHazards(PixelCanvas c, SliceSimulation sim)
        {
            Color32 steam = PixelCanvas.Rgba(235, 245, 255, 150);
            Color32 ventWarn = PixelCanvas.Rgba(255, 155, 61, 190);
            Color32 ash = Hex("#5a5262");
            Color32 ashLight = Hex("#8f879c");
            Color32 lava = Hex("#ff5a1f");
            Color32 lavaLight = Hex("#ffd45e");
            for (int i = 0; i < sim.Hazards.Hazards.Count; i++)
            {
                HazardState h = sim.Hazards.Hazards[i];
                if (h.RoomId != sim.ViewRoomId) continue;
                int hx = R(h.X), hy = R(h.Y), hw = Math.Max(1, R(h.W)), hh = Math.Max(1, R(h.H));
                if (h.Type == "conveyor-belt" || h.Type == "steam-burst" || h.Type == "pipe-leak" || h.Type == "sludge-pool")
                {
                    UrbanArt.DrawHazard(c, h.Type, hx, hy, hw, hh, h.State, h.Warn, h.Active, h.Dir >= 0f ? 1 : -1, sim.Time);
                    continue;
                }
                if (h.Type == "steam-vent")
                {
                    c.FillRect(hx + 3, hy + hh - 6, hw - 6, 6, bossStoneDark);
                    if (h.Active)
                    {
                        int pulse = (int)(sim.Time * 16f) % 3;
                        c.FillRect(hx + 1 + pulse, hy, Math.Max(2, hw - 2 - pulse * 2), hh - 4, steam);
                    }
                    else if (h.Warn)
                    {
                        c.FillRect(hx + 4, hy + hh - 9, hw - 8, 4, ventWarn);
                    }
                    continue;
                }
                if (h.Type == "sinking-ash")
                {
                    c.FillRect(hx, hy, hw, hh, ash);
                    c.FillRect(hx, hy, hw, 2, ashLight);
                    continue;
                }
                if (h.Type == "lava")
                {
                    c.FillRect(hx, hy, hw, hh, lava);
                    int wave = (int)(sim.Time * 8f) % 4;
                    c.FillRect(hx + wave, hy, Math.Max(2, hw - 6), 2, lavaLight);
                    continue;
                }
                if (h.Type == "ice-floor")
                {
                    c.FillRect(hx, hy - 2, hw, 6, PixelCanvas.Rgba(160, 224, 255, 217));
                    c.FillRect(hx + 1, hy - 2, Math.Max(1, hw - 2), 2, PixelCanvas.Rgba(234, 250, 255, 242));
                    c.FillRect(hx, hy + 2, hw, 2, Hex("#7fc4ee"));
                    int count = Math.Max(1, hw / 22);
                    for (int gi = 0; gi < count; gi++)
                    {
                        int gx = hx + 4 + ModInt((int)(sim.Time * 26f) + gi * 31, Math.Max(1, hw - 12));
                        c.FillRect(gx, hy - 1, 5, 1, sparkCore);
                        c.FillRect(gx + 2, hy + 1, 2, 1, sparkCore);
                    }
                    continue;
                }
                if (h.Type == "deep-snow")
                {
                    c.FillRect(hx, hy - 3, hw, hh + 3, Hex("#bcd4e8"));
                    for (int bx = 0; bx < hw; bx += 12)
                    {
                        int bump = 2 + ((bx / 12) % 2) * 2;
                        int bw2 = Math.Min(12, hw - bx);
                        c.FillRect(hx + bx, hy - 3 - bump + 2, bw2, bump + 2, Hex("#eef6fc"));
                        c.FillRect(hx + bx + 1, hy - 3 - bump + 2, Math.Max(1, Math.Min(8, bw2 - 2)), 1, sparkCore);
                    }
                    int tw = ModInt((int)(sim.Time * 3f), 4);
                    c.FillRect(hx + 6 + tw * 9, hy - 6, 2, 2, Hex("#f6fbff"));
                    c.FillRect(hx + Math.Max(1, hw - 14 - tw * 7), hy - 5, 1, 1, Hex("#f6fbff"));
                    c.FillRect(hx + 5, hy + 3, 4, 2, Hex("#9fb9cf"));
                    c.FillRect(hx + hw / 2, hy + 4, 4, 2, Hex("#9fb9cf"));
                    continue;
                }
                if (h.Type == "wind-gust")
                {
                    Color32 gustFill = h.Active ? PixelCanvas.Rgba(230, 246, 255, 41) : PixelCanvas.Rgba(230, 246, 255, 18);
                    if (h.Warn || h.Active) c.FillRect(hx, hy, hw, hh, gustFill);
                    int dir = h.Dir >= 0f ? 1 : -1;
                    float speed = h.Active ? 240f : 60f;
                    int count = h.Active ? Math.Max(1, hh / 14) : 4;
                    for (int gi = 0; gi < count; gi++)
                    {
                        int lane = (gi * 37) % Math.Max(1, hh - 10);
                        int len = h.Active ? 26 + (gi % 3) * 8 : 8;
                        int span = hw + len + 20;
                        float prog = ModF(sim.Time * speed + gi * 53f, span);
                        int sx = R(dir > 0 ? hx - len + prog : hx + hw + len - prog);
                        int wob = R((float)Math.Sin(sim.Time * 5f + gi) * 3f);
                        Color32 streak = h.Active
                            ? (gi % 2 == 0 ? PixelCanvas.Rgba(234, 248, 255, 217) : PixelCanvas.Rgba(180, 224, 250, 179))
                            : (h.Warn ? PixelCanvas.Rgba(234, 248, 255, 128) : PixelCanvas.Rgba(234, 248, 255, 56));
                        c.FillRect(sx, hy + 6 + lane + wob, len, 2, streak);
                        if (h.Active) c.FillRect(sx + (dir > 0 ? len - 4 : 2), hy + 4 + lane + wob, 2, 6, streak);
                    }
                    continue;
                }
                if (h.Type == "falling-icicle")
                {
                    int cx = R(h.Cx);
                    if (h.State == "warn")
                    {
                        bool blink = ((int)(sim.Time * 16f)) % 2 == 0;
                        int ty = R(h.TopY);
                        c.FillRect(cx - 5, ty, 10, 3, Hex("#3a78b0"));
                        Color32 glint = blink ? PixelCanvas.Rgba(255, 255, 255, 255) : Hex("#ffd45e");
                        c.FillRect(cx - 1, ty + 3, 2, 6, glint);
                        c.FillRect(cx - 3, ty + 5, 6, 2, glint);
                        c.FillRect(cx - 1, ty + 10, 1, 4, PixelCanvas.Rgba(191, 232, 255, 204));
                    }
                    else if (h.State == "fall" || h.State == "impact")
                    {
                        Color32 iceDark = Hex("#2c6fa8");
                        Color32 iceMid = Hex("#7fc4ee");
                        Color32 iceCore = Hex("#eafcff");
                        c.FillRect(hx + 1, hy, hw - 2, R(hh * 0.55f), iceDark);
                        c.FillRect(hx + 2, hy + R(hh * 0.55f), Math.Max(1, hw - 4), R(hh * 0.3f), iceDark);
                        c.FillRect(cx - 1, hy + R(hh * 0.85f), 2, Math.Max(2, R(hh * 0.15f)), iceDark);
                        c.FillRect(hx + 2, hy + 1, Math.Max(1, hw - 5), R(hh * 0.5f), iceMid);
                        c.FillRect(hx + 3, hy + R(hh * 0.5f), Math.Max(1, hw - 6), R(hh * 0.26f), iceMid);
                        c.FillRect(hx + 2, hy + 1, 2, R(hh * 0.55f), iceCore);
                        c.FillRect(hx + 3, hy + 1, Math.Max(1, hw - 8), 2, iceCore);
                        if (h.State == "impact")
                        {
                            int fy = hy + hh;
                            c.FillRect(cx - 7, fy - 2, 4, 2, Hex("#bfe8ff"));
                            c.FillRect(cx + 3, fy - 2, 4, 2, Hex("#bfe8ff"));
                            c.FillRect(cx - 2, fy - 5, 2, 2, Hex("#bfe8ff"));
                            c.FillRect(cx + 1, fy - 6, 2, 2, Hex("#bfe8ff"));
                            c.FillRect(cx - 1, fy - 3, 2, 2, PixelCanvas.Rgba(255, 255, 255, 255));
                        }
                    }
                    continue;
                }
                if (h.Type == "falling-rock" && h.State != "idle")
                {
                    if (h.State == "warn" && ((int)(sim.Time * 20f) % 2 == 0)) continue;
                    c.FillRect(hx + 1, hy + 1, hw - 2, hh - 2, bossStone);
                    c.FillRect(hx + 2, hy + 1, Math.Max(1, hw - 5), 2, bossStoneLight);
                    c.FillRect(hx + hw - 3, hy + 4, 2, 3, bossStoneDark);
                }
            }
        }

        private void DrawGadgets(PixelCanvas c, SliceSimulation sim)
        {
            Color32 metal = Hex("#6f7b8a");
            Color32 metalLight = Hex("#c9d7e2");
            Color32 metalDark = Hex("#343b4a");
            Color32 live = Hex("#ffe14a");
            Color32 liveDim = Hex("#7a6a2a");
            for (int i = 0; i < sim.Gadgets.Items.Count; i++)
            {
                GadgetState g = sim.Gadgets.Items[i];
                if (g.RoomId != sim.ViewRoomId) continue;
                int gx = R(g.X), gy = R(g.Y), gw = Math.Max(1, R(g.W)), gh = Math.Max(1, R(g.H));
                if (g.Type == "metal-gate")
                {
                    if (g.Open) continue;
                    c.FillRect(gx, gy, gw, gh, metalDark);
                    c.FillRect(gx + 2, gy + 2, Math.Max(1, gw - 4), gh - 4, metal);
                    for (int yy = gy + 6; yy < gy + gh - 4; yy += 8) c.FillRect(gx + 3, yy, Math.Max(1, gw - 6), 2, metalLight);
                    continue;
                }
                if (g.Type == "dark-area")
                {
                    // Draw a faint border so the zone is readable without hiding the player.
                    Color32 edge = PixelCanvas.Rgba(38, 27, 44, 80);
                    c.FillRect(gx, gy, gw, 2, edge);
                    c.FillRect(gx, gy + gh - 2, gw, 2, edge);
                    continue;
                }
                if (g.Type == "charged-metal-platform")
                {
                    c.FillRect(gx, gy, gw, gh, metalDark);
                    c.FillRect(gx, gy, gw, 2, metalLight);
                    if (((int)(sim.Time * 8f) + i) % 2 == 0) c.FillRect(gx + 2, gy + 2, gw - 4, 1, primary);
                    continue;
                }
                c.FillRect(gx, gy, gw, gh, metalDark);
                c.FillRect(gx + 2, gy + 2, Math.Max(1, gw - 4), gh - 4, g.On ? live : metal);
                c.FillRect(gx + 3, gy + 3, Math.Max(1, gw - 8), 2, g.On ? sparkCore : metalLight);
                if (g.Type == "spark-terminal") c.FillRect(gx + gw / 2 - 1, gy + gh / 2, 2, 4, g.On ? live : liveDim);
                else c.FillRect(gx + gw / 2 - 2, gy + gh / 2, Math.Max(1, gw - 6), 3, g.On ? live : liveDim);
            }
        }

        private void DrawBarriers(PixelCanvas c, SliceSimulation sim)
        {
            for (int i = 0; i < sim.Barriers.Count; i++)
            {
                BarrierState b = sim.Barriers[i];
                if (b.RoomId != sim.ViewRoomId) continue;
                Aabb box = sim.BarrierBox(b, sim.ViewRoom);
                int x = R(box.x);
                int y = R(box.y);
                int w = R(box.w);
                int h = R(box.h);
                if (b.Active)
                {
                    c.StrokeRect(x, y, w, h, barrierOpen);
                    continue;
                }
                if (b.FlashTimer > 0f)
                {
                    float k = Math.Min(1f, b.FlashTimer * 1.6f);
                    c.FillRect(x - 4, y - 4, w + 8, h + 8, WithAlpha(barrierOpen, R(k * 255f)));
                }
                // Closed thorny vines, as drawn for non-chem barriers.
                c.FillRect(x, y, w, h, barrierDark);
                c.FillRect(x + 2, y + 2, Math.Max(1, w - 4), Math.Max(1, h - 4), barrierInner);
            }
        }

        private void DrawHintBar(PixelCanvas c, SliceSimulation sim)
        {
            DrawMessageBar(c, "YOU NEED A DIFFERENT POWER HERE", sim.WrongPowerHintTimer, hintOrange);
        }

        private void DrawExitLockedHint(PixelCanvas c, SliceSimulation sim)
        {
            DrawMessageBar(c, "THE BOSS GUARDS THE EXIT", sim.ExitHintTimer, sparkGold);
        }

        private void DrawMessageBar(PixelCanvas c, string message, float timer, Color32 color)
        {
            float alpha = Math.Max(0f, Math.Min(1f, timer / 0.25f));
            int a = R(alpha * 255f);
            int tw = font.Measure(message);
            int pw = tw + 20;
            const int ph = 18;
            int px = R(W / 2f - pw / 2f);
            const int py = 242;
            c.FillRect(px, py, pw, ph, PixelCanvas.Rgba(22, 16, 42, R(229.5f * alpha)));
            c.StrokeRect(px, py, pw, ph, WithAlpha(sparkGold, a));
            font.Draw(c, message, R(W / 2f), py + 6, WithAlpha(color, a), TextAlign.Center, true, WithAlpha(hintBoxEdge, a), 1);
        }

        private void DrawBossHazards(PixelCanvas c, SliceSimulation sim)
        {
            BossSystem b = sim.Boss;
            if (b == null || !b.HasRoom || sim.ViewRoomId != b.Def.arenaRoom) return;
            Color32 lava = Hex("#ff5a1f");
            Color32 lavaLight = Hex("#ffd45e");
            Color32 lavaDark = Hex("#a32616");
            for (int i = 0; i < b.Hazards.Count; i++)
            {
                BossHazard hz = b.Hazards[i];
                int hx = R(hz.x), hy = R(hz.y), hw = Math.Max(1, R(hz.w)), hh = Math.Max(1, R(hz.h));
                if (hz.kind == "steam")
                {
                    UrbanArt.DrawHazard(c, "steam-burst", hx, hy, hw, hh, hz.state, hz.state == "warn", hz.state == "active", 1, sim.Time);
                    continue;
                }
                if (hz.kind == "gust")
                {
                    int dir = hz.vx >= 0f ? 1 : -1;
                    Color32 sand = Hex("#d9b06a");
                    Color32 sandLight = Hex("#fff0c0");
                    c.FillRect(hx, hy + 5, hw, Math.Max(1, hh - 5), WithAlpha(sand, 170));
                    c.FillRect(hx + 2, hy + 1, Math.Max(1, hw - 4), Math.Max(1, hh - 6), WithAlpha(sand, 205));
                    for (int k = 0; k < 5; k++)
                    {
                        int lane = (k * 11) % Math.Max(1, hh - 8);
                        float prog = ModF(sim.Time * 210f + k * 19f, Math.Max(1f, hw + 14f));
                        int sx = R(dir > 0 ? hx - 10 + prog : hx + hw + 10 - prog);
                        c.FillRect(sx, hy + 4 + lane, 9, 2, sandLight);
                    }
                    c.FillRect(hx + (dir > 0 ? 0 : hw - 4), hy + 10, 4, 3, sandLight);
                    continue;
                }
                if (hz.kind == "wave")
                {
                    Color32 sludgeDark = Hex("#2c6a24");
                    Color32 sludge = Hex("#6fd83a");
                    Color32 sludgeLight = Hex("#c8ff8a");
                    int waveOff = R((float)Math.Sin(sim.Time * 10f + hx * 0.1f) * 2f);
                    c.FillRect(hx + 1, hy + hh - 5 + waveOff, hw - 2, 5, sludgeDark);
                    c.FillRect(hx, hy + 4 + waveOff, hw, Math.Max(2, hh - 6), sludge);
                    c.FillRect(hx + 2, hy + 2 + waveOff, Math.Max(1, hw - 4), 4, Hex("#3a8a2c"));
                    c.FillRect(hx + 4, hy + 6 + waveOff, Math.Max(1, hw - 10), 2, sludgeLight);
                    c.FillRect(hx + 2, hy + hh - 3, Math.Max(1, hw - 4), 2, sludgeLight);
                    int bx = hx + 4 + ModInt((int)(sim.Time * 16f), Math.Max(1, hw - 10));
                    c.FillRect(bx, hy - 1 + waveOff, 3, 3, sludgeLight);
                    continue;
                }
                if (hz.kind == "icicle")
                {
                    int cx = R(hz.x + hz.w / 2f);
                    if (hz.state == "warn")
                    {
                        bool blink = ((int)(sim.Time * 16f)) % 2 == 0;
                        float k = 1f - hz.warnTimer / Math.Max(0.01f, hz.warnSeconds);
                        c.FillRect(cx - 7, 14, 14, 4, bossPaletteHazard);
                        c.FillRect(cx - 4, 16, 8, 2, bossPaletteHazardCore);
                        Color32 glint = blink ? bossPaletteHazardCore : bossPaletteHazardWarn;
                        int g = 3 + R(k * 4f);
                        c.FillRect(cx - g, 22, g * 2, 2, glint);
                        c.FillRect(cx - 2, 22 - g, 4, g, glint);
                        c.FillRect(cx - 2, 24 + g, 4, 4, glint);
                    }
                    else if (hz.state == "fall")
                    {
                        c.FillRect(hx + 1, hy, Math.Max(1, hw - 2), R(hh * 0.55f), bossPaletteShotDark);
                        c.FillRect(hx + 2, hy + R(hh * 0.55f), Math.Max(1, hw - 4), R(hh * 0.3f), bossPaletteShotDark);
                        c.FillRect(cx - 1, hy + R(hh * 0.85f), 2, Math.Max(2, R(hh * 0.15f)), bossPaletteShotDark);
                        c.FillRect(hx + 2, hy + 2, Math.Max(1, hw - 6), R(hh * 0.5f), bossPaletteHazard);
                        c.FillRect(hx + 3, hy + R(hh * 0.5f), Math.Max(1, hw - 6), R(hh * 0.28f), bossPaletteHazard);
                        c.FillRect(hx + 2, hy + 2, 2, R(hh * 0.55f), bossPaletteHazardCore);
                        c.FillRect(hx + 3, hy + 2, Math.Max(1, hw - 8), 3, bossPaletteHazardCore);
                        c.FillRect(cx - 1, hy - 10, 2, 8, PixelCanvas.Rgba(234, 252, 255, 128));
                    }
                    else if (hz.state == "shatter")
                    {
                        int floorY = R(hz.floorY);
                        float k = 1f - hz.shatterTimer / 0.18f;
                        for (int fi = 0; fi < 6; fi++)
                        {
                            int ox = hx + (fi % 3) * R(hw / 3f) + (fi % 2 == 1 ? 3 : -2);
                            int oy = floorY - 4 - ((fi * 5) % 9) - R(k * 8f);
                            c.FillRect(ox, oy, 3, 3, bossPaletteHazard);
                        }
                        c.FillRect(cx - 2, floorY - 3, 4, 2, bossPaletteHazardCore);
                    }
                    continue;
                }
                if (hz.state == "warn")
                {
                    int blink = (int)(sim.Time * 20f) % 2;
                    if (blink == 0) continue;
                    c.FillRect(hx, hy + hh - 5, hw, 5, lavaDark);
                    c.FillRect(hx + 3, hy + hh - 9, hw - 6, 4, lava);
                    c.FillRect(hx + hw / 2 - 1, hy + 20, 2, hh - 24, lava);
                    continue;
                }
                c.FillRect(hx, hy, hw, hh, lava);
                c.FillRect(hx + 2, hy + 4, Math.Max(1, hw - 4), Math.Max(1, hh - 8), lavaLight);
                c.FillRect(hx + 4, hy + 8, Math.Max(1, hw - 8), Math.Max(1, hh - 16), lava);
                int wave = (int)(sim.Time * 14f) % 5;
                c.FillRect(hx + wave, hy, Math.Max(1, hw - wave), 3, lavaLight);
                c.FillRect(hx + 1, hy + hh - 3, hw - 2, 3, lavaDark);
            }
        }

        private void DrawBoss(PixelCanvas c, SliceSimulation sim)
        {
            BossSystem b = sim.Boss;
            if (b == null || !b.HasRoom || !b.InRoom || sim.ViewRoomId != b.Def.arenaRoom || b.Phase == "cleared") return;
            if (bossArt == null || bossArt.frames == null || bossArt.frames.Length == 0) return;
            int x = R(b.X), y = R(b.Y), w = R(b.W), h = R(b.H);
            int floorY = R(b.Def.arenaFloorY);
            bool defeat = b.Phase == "defeat";
            float defeatTotal = Math.Max(0.01f, b.Def.defeatSeconds);
            float defeatRatio = defeat ? 1f - b.PhaseTimer / defeatTotal : 0f;

            // Contact shadow, as in the browser boss renderer.
            c.FillRect(x + 6, floorY - 2, Math.Max(1, w - 12), 3, PixelCanvas.Rgba(20, 10, 24, 87));

            // Speed lines while charging or sliding back home.
            if (b.ChargeActive || b.Retreating)
            {
                int dir = b.Vx >= 0f ? 1 : -1;
                Color32 lineA = ArtColor('L', bossStoneLight);
                Color32 lineB = ArtColor('O', Hex("#ff7a33"));
                for (int i = 0; i < 6; i++)
                {
                    int sy = y + 7 + i * 6;
                    int len = 8 + ((int)(sim.Time * 40f) + i * 5) % 10;
                    int lx = dir > 0 ? x - len - 3 : x + w + 3;
                    c.FillRect(lx, sy, len, 2, i % 2 == 0 ? lineA : lineB);
                }
            }

            float tellEvery = Math.Max(0.01f, settings.boss.tellFlashSeconds);
            bool tellTick = Math.Floor(sim.Time / tellEvery) % 2 == 0;
            bool telling = b.PatternPhase == "tell";
            string frameName = telling && tellTick ? "tell" : "idle";
            BossFrameDef frame = FindBossFrame(frameName) ?? FindBossFrame("idle");
            if (frame == null || frame.rows == null) return;
            bool flashing = b.HitFlash > 0f || (defeat && Math.Floor(sim.Time * 24f) % 2 == 0);
            bool hide = defeat && defeatRatio > 0.6f && Math.Floor(sim.Time * 30f) % 2 == 1;
            if (!hide)
            {
                int scale = Math.Max(1, R(bossArt.scale));
                int ox = x + R(bossArt.offsetX);
                int oy = y + R(bossArt.offsetY);
                bool flipX = b.Facing >= 0;
                for (int r = 0; r < frame.rows.Length; r++)
                {
                    string row = frame.rows[r];
                    if (string.IsNullOrEmpty(row)) continue;
                    for (int col = 0; col < row.Length; col++)
                    {
                        char ch = row[col];
                        if (ch == '.' || ch == ' ') continue;
                        Color32 color;
                        if (flashing) color = sparkCore;
                        else if (!bossArtPalette.TryGetValue(ch, out color)) continue;
                        int dx = flipX ? ox + (row.Length - 1 - col) * scale : ox + col * scale;
                        c.FillRect(dx, oy + r * scale, scale, scale, color);
                    }
                }
            }

            if (telling && !defeat)
            {
                int cx = R(b.CenterX);
                int by = y - 26;
                c.FillRect(cx - 6, by - 2, 12, 18, hintShadow);
                Color32 gold = ArtColor('G', sparkGold);
                Color32 mark = tellTick ? sparkCore : gold;
                c.FillRect(cx - 2, by, 4, 9, mark);
                c.FillRect(cx - 2, by + 11, 4, 3, mark);
            }
        }

        private BossFrameDef FindBossFrame(string name)
        {
            if (bossArt == null || bossArt.frames == null) return null;
            for (int i = 0; i < bossArt.frames.Length; i++)
            {
                if (bossArt.frames[i] != null && bossArt.frames[i].name == name) return bossArt.frames[i];
            }
            return null;
        }

        private Color32 ArtColor(char ch, Color32 fallback)
        {
            Color32 color;
            return bossArtPalette.TryGetValue(ch, out color) ? color : fallback;
        }

        private void DrawBossProjectiles(PixelCanvas c, SliceSimulation sim)
        {
            BossSystem b = sim.Boss;
            if (b == null || !b.HasRoom || sim.ViewRoomId != b.Def.arenaRoom) return;
            Color32 lava = Hex("#ff5a1f");
            Color32 lavaLight = Hex("#ffd45e");
            for (int i = 0; i < b.Projectiles.Count; i++)
            {
                BossProjectile p = b.Projectiles[i];
                int px = R(p.x), py = R(p.y), pw = Math.Max(2, R(p.w)), ph = Math.Max(2, R(p.h));
                if (p.style == "saw")
                {
                    int scx = px + pw / 2, scy = py + ph / 2;
                    int rad = Math.Max(4, pw / 2);
                    c.CircleStep(scx, scy, rad, bossPaletteShotDark, 2);
                    c.CircleStep(scx, scy, Math.Max(2, rad - 3), bossPaletteShot, 2);
                    for (int k = 0; k < 8; k++)
                    {
                        double a = k * Math.PI / 4.0 + sim.Time * 16f;
                        int toothX = R((float)(scx + Math.Cos(a) * rad));
                        int toothY = R((float)(scy + Math.Sin(a) * rad));
                        c.FillRect(toothX - 1, toothY - 1, 3, 3, bossPaletteShot);
                    }
                    c.FillRect(scx - 2, scy - 2, 4, 4, bossPaletteShotCore);
                    continue;
                }
                int tx = p.vx >= 0f ? px - 3 : px + pw;
                c.FillRect(tx, py + ph / 2 - 1, 3, 2, lava);
                c.FillRect(px, py, pw, ph, lava);
                c.FillRect(px + 1, py + 1, Math.Max(1, pw - 2), Math.Max(1, ph - 2), lavaLight);
                c.FillRect(px + pw / 2 - 1, py + ph / 2 - 1, 2, 2, Hex("#fff3cf"));
            }
        }

        // Glacier Mammoth ice walls and freeze breath stream.
        private void DrawBossIceWallsAndBreath(PixelCanvas c, SliceSimulation sim)
        {
            BossSystem b = sim.Boss;
            if (b == null || !b.HasRoom || !b.InRoom || sim.ViewRoomId != b.Def.arenaRoom) return;
            for (int i = 0; i < b.IceWalls.Count; i++)
            {
                BossIceWall wl = b.IceWalls[i];
                int x = R(wl.x), y = R(wl.y), w = Math.Max(1, R(wl.w)), h = Math.Max(1, R(wl.h));
                bool ending = wl.timer < 0.7f && ((int)Math.Floor(sim.Time * 16f)) % 2 == 0;
                int alpha = ending ? 140 : 255;
                c.FillRect(x - 3, y - 4, w + 6, h + 4, PixelCanvas.Rgba(127, 216, 255, 46));
                c.FillRect(x + 1, y + 4, w - 2, h - 4, WithAlpha(bossPaletteHazard, alpha));
                c.FillRect(x + 3, y, w - 6, 5, WithAlpha(bossPaletteHazard, alpha));
                c.FillRect(x + 5, y - 3, 3, 4, WithAlpha(bossPaletteHazard, alpha));
                c.FillRect(x + w - 8, y - 1, 3, 3, WithAlpha(bossPaletteHazard, alpha));
                c.FillRect(x + 2, y + 5, 3, h - 8, WithAlpha(bossPaletteHazardCore, alpha));
                c.FillRect(x + 3, y + 1, 3, 3, WithAlpha(bossPaletteHazardCore, alpha));
                c.FillRect(x + w - 4, y + 8, 2, h - 12, WithAlpha(bossPaletteShotDark, alpha));
                c.FillRect(x + 5, y + R(h * 0.45f), w - 10, 2, WithAlpha(bossPaletteShotDark, alpha));
                c.FillRect(x + 6, y + R(h * 0.72f), w - 12, 2, WithAlpha(bossPaletteShotDark, alpha));
                c.FillRect(x + w / 2 - 1, y + 10, 2, 6, WithAlpha(PixelCanvas.Rgba(255, 255, 255, 255), 179));
                if (wl.flash > 0f)
                {
                    c.FillRect(x, y - 2, w, h + 2, WithAlpha(PixelCanvas.Rgba(255, 255, 255, 255), R(Math.Min(1f, wl.flash * 2.6f) * 255f)));
                }
            }
            if (b.PatternPhase != "breath") return;
            Aabb box = b.BreathBox();
            if (box.w <= 0f) return;
            int dir = b.BreathFacing;
            float mouthX = dir > 0 ? box.x : box.x + box.w;
            float mouthY = box.y + box.h * 0.35f;
            float fade = Math.Min(1f, b.AttackTimer * 3f);
            fade = Math.Min(fade, (b.BreathTotal - b.AttackTimer) * 6f + 0.4f);
            c.FillRect(R(box.x), R(box.y), R(box.w), R(box.h), WithAlpha(bossPaletteShot, R(0.22f * fade * 255f)));
            for (int i = 0; i < 26; i++)
            {
                float t = ModF(sim.Time * 190f + i * 37f, Math.Max(1f, box.w));
                float px = dir > 0 ? box.x + t : box.x + box.w - t;
                float spread = 4f + (t / box.w) * (box.h * 0.42f);
                float py = mouthY + (float)Math.Sin(i * 2.1f + sim.Time * 14f) * spread;
                Color32 col = i % 3 == 0 ? bossPaletteHazardCore : bossPaletteShot;
                int sz = 2 + R((t / box.w) * 3f);
                c.FillRect(R(px), R(py), sz, sz, WithAlpha(col, R(0.5f * fade * 255f)));
            }
            int mx = R(mouthX + dir * 8f);
            int my = R(mouthY);
            c.CircleStep(mx, my, 6, bossPaletteShotCore, 2);
            c.CircleStep(mx + dir * 6, my, 4, PixelCanvas.Rgba(255, 255, 255, 255), 2);
        }

        private void DrawBossBar(PixelCanvas c, SliceSimulation sim)
        {
            BossSystem b = sim.Boss;
            if (b == null || !b.BarVisible) return;
            const int px = 150;
            const int py = 30;
            const int pw = 180;
            const int ph = 30;
            c.FillRect(px, py, pw, ph, PixelCanvas.Rgba(22, 16, 42, 229));
            c.StrokeRect(px, py, pw, ph, sparkGold);
            font.Draw(c, string.IsNullOrEmpty(b.Def.name) ? "BOSS" : b.Def.name.ToUpperInvariant(),
                W / 2, py + 4, sparkCore, TextAlign.Center, true, hintShadow, 1);
            int segs = Math.Max(1, b.MaxSegments);
            int gap = segs > 10 ? 1 : 2;
            int bx = px + 8, by = py + 16, bw = pw - 16, bh = 8;
            int segW = Math.Max(2, (bw - gap * (segs - 1)) / segs);
            for (int i = 0; i < segs; i++)
            {
                int sx = bx + i * (segW + gap);
                c.FillRect(sx, by, segW, bh, track);
                c.StrokeRect(sx, by, segW, bh, trackEdge);
                float frac = 0f;
                if (i < b.Segments) frac = i == b.Segments - 1
                    ? Math.Max(0f, 1f - b.SegmentHits / (float)Math.Max(1, b.HitsPerSegment)) : 1f;
                if (i < b.Segments && frac > 0f)
                {
                    int fw = Math.Max(1, R(segW * frac));
                    c.FillRect(sx + 1, by + 1, Math.Max(1, Math.Min(segW - 2, fw - 1)), bh - 2, b.TellFlash > 0f ? sparkCore : enemyShot);
                }
            }
            if (b.GemEaseActive)
            {
                font.Draw(c, "3 GEMS - RIFT WEAKENED", W / 2, py + ph + 9, spark, TextAlign.Center, true, hintShadow, 1);
            }
        }

        private void DrawBossOverlay(PixelCanvas c, SliceSimulation sim)
        {
            BossSystem b = sim.Boss;
            if (b == null || !b.HasRoom || !b.InRoom || sim.ViewRoomId != b.Def.arenaRoom) return;
            if (b.Phase == "name")
            {
                c.FillRect(0, 84, W, 56, PixelCanvas.Rgba(10, 7, 24, 201));
                c.FillRect(0, 84, W, 2, sparkGold);
                c.FillRect(0, 138, W, 2, sparkGold);
                font.DrawScaled(c, string.IsNullOrEmpty(b.Def.name) ? "BOSS" : b.Def.name.ToUpperInvariant(),
                    W / 2 + 2, 92 + 2, 2, Hex("#3a1f5c"), TextAlign.Center);
                font.DrawScaled(c, string.IsNullOrEmpty(b.Def.name) ? "BOSS" : b.Def.name.ToUpperInvariant(),
                    W / 2, 92, 2, sparkCore, TextAlign.Center);
                if (!string.IsNullOrEmpty(b.Def.subtitle))
                {
                    font.Draw(c, b.Def.subtitle.ToUpperInvariant(), W / 2, 122, sparkGold, TextAlign.Center, true, hintShadow, 1);
                }
            }
            else if (b.Phase == "ready")
            {
                c.FillRect(0, 100, W, 44, PixelCanvas.Rgba(10, 7, 24, 186));
                font.DrawScaled(c, "READY", W / 2, 109, 3, sparkGold, TextAlign.Center);
            }
            else if (b.Phase == "defeat")
            {
                c.FillRect(0, 90, W, 62, PixelCanvas.Rgba(10, 7, 24, 196));
                font.DrawScaled(c, "BOSS DEFEATED", W / 2, 98, 2, sparkGold, TextAlign.Center);
                if (!string.IsNullOrEmpty(b.UnlockedSister))
                {
                    font.Draw(c, b.UnlockedSister.ToUpperInvariant() + " FREED", W / 2, 130, sparkCore, TextAlign.Center, true, hintShadow, 1);
                }
            }
            else if (b.Phase == "fight" && b.PatternPhase == "shift")
            {
                c.FillRect(0, 100, W, 44, PixelCanvas.Rgba(10, 7, 24, 186));
                c.FillRect(0, 100, W, 2, sparkGold);
                c.FillRect(0, 142, W, 2, sparkGold);
                string label = "PHASE " + (b.PhaseIndex + 1);
                BossPhaseDef ph = b.CurrentPhaseDef();
                if (ph != null && !string.IsNullOrEmpty(ph.name)) label = ph.name.ToUpperInvariant();
                font.DrawScaled(c, label, W / 2, 109, 3, sparkGold, TextAlign.Center);
            }
        }

        private void DrawStageClear(PixelCanvas c, SliceSimulation sim)
        {
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(10, 7, 24, 153));
            c.FillRect(0, 60, W, 92, PixelCanvas.Rgba(18, 13, 36, 235));
            c.FillRect(0, 60, W, 2, sparkGold);
            c.FillRect(0, 150, W, 2, sparkGold);

            Color32 titleShadow = Hex("#3a1f5c");
            Color32 title = Hex("#d6fbff");
            font.DrawScaled(c, "STAGE CLEAR", R(W / 2f) + 2, 74 + 2, 3, titleShadow, TextAlign.Center);
            font.DrawScaled(c, "STAGE CLEAR", R(W / 2f), 74, 3, title, TextAlign.Center);
            string cleared = string.IsNullOrEmpty(sim.Data.levelName) ? "STAGE CLEARED" : sim.Data.levelName.ToUpperInvariant() + " CLEARED";
            font.Draw(c, cleared, R(W / 2f), 108, Hex("#ffe66b"), TextAlign.Center, true, hintBoxEdge, 1);
            font.Draw(c, "GEMS " + sim.GemsCollected + "/" + settings.gems.total, R(W / 2f), 121, Hex("#cfc6e4"), TextAlign.Center, true, hintBoxEdge, 1);
            font.Draw(c, "R: PLAY AGAIN", R(W / 2f), 135, Hex("#fff3cf"), TextAlign.Center, true, hintBoxEdge, 1);

            Color32 sparkA = Hex("#ffe66b");
            Color32 sparkB = Hex("#39e6ff");
            uint t = (uint)Math.Floor(sim.Time * 18f);
            for (int i = 0; i < 10; i++)
            {
                int x = (int)(LevelGrid.Hash(i * 31 + 5, 7) % (uint)W);
                int y = 60 + (int)((LevelGrid.Hash(i * 13 + 7, 11) + t) % 92u);
                c.FillRect(x, y, 2, 2, i % 2 == 0 ? sparkA : sparkB);
            }
        }

        private void DrawGameOver(PixelCanvas c, SliceSimulation sim)
        {
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(12, 5, 16, 219));
            c.FillRect(0, 52, W, 66, Hex("#3a0f1a"));
            Color32 red = Hex("#ff5b6b");
            c.FillRect(0, 52, W, 2, red);
            c.FillRect(0, 116, W, 2, red);
            Color32 titleShadow = Hex("#5a1420");
            Color32 title = Hex("#ffb07a");
            font.DrawScaled(c, "GAME OVER", R(W / 2f) + 2, 66 + 2, 4, titleShadow, TextAlign.Center);
            font.DrawScaled(c, "GAME OVER", R(W / 2f), 66, 4, title, TextAlign.Center);
            font.Draw(c, "OUT OF LIVES", R(W / 2f), 103, Hex("#ffb0a0"), TextAlign.Center, true, hintBoxEdge, 1);
            font.Draw(c, "GEMS " + sim.GemsCollected + "/" + settings.gems.total, R(W / 2f), 128, Hex("#b9afd2"), TextAlign.Center, true, hintBoxEdge, 1);
            font.Draw(c, "R: RETRY STAGE", R(W / 2f), 146, Hex("#cfc6e4"), TextAlign.Center, true, hintBoxEdge, 1);
        }

        // ---------- tiles ----------

        private void DrawTiles(PixelCanvas c, LevelGrid grid)
        {
            int T = grid.TileSize;
            for (int row = 0; row < grid.Rows; row++)
            {
                for (int col = 0; col < grid.Cols; col++)
                {
                    char tileChar = grid.TileChar(col, row);
                    int x = col * T;
                    int y = row * T;
                    if (tileChar == '#') DrawSolidTile(c, grid, x, y, col, row);
                    else if (tileChar == '=') DrawOneWayTile(c, x, y);
                    else if (tileChar == 'L') DrawLadderTile(c, x, y);
                }
            }
        }

        private void DrawSolidTile(PixelCanvas c, LevelGrid grid, int x, int y, int col, int row)
        {
            int T = grid.TileSize;
            char above = grid.TileChar(col, row - 1);
            char below = grid.TileChar(col, row + 1);
            char left = grid.TileChar(col - 1, row);
            char right = grid.TileChar(col + 1, row);

            c.FillRect(x, y, T, T, tile);

            uint hsh = LevelGrid.Hash(col, row);
            Color32 speckColor = (hsh % 3u == 0u) ? tileLight : speck;
            c.FillRect(x + 3 + (int)(hsh % 7u), y + 7 + (int)((hsh >> 3) % 5u), 2, 2, speckColor);
            c.FillRect(x + 9 + (int)((hsh >> 5) % 4u), y + 4 + (int)((hsh >> 7) % 7u), 2, 1, speckColor);
            if ((hsh >> 9) % 4u == 0u)
            {
                c.FillRect(x + 2, y + 11, 4, 2, tileDark);
            }

            if ((col + row) % 2 == 0)
            {
                c.FillRect(x + 8, y + 6, 1, 8, tileDark);
            }
            if (left != '#')
            {
                c.FillRect(x, y + 3, 2, T - 5, tileLight);
            }
            if (right != '#')
            {
                c.FillRect(x + T - 2, y + 3, 2, T - 3, tileDark);
            }
            if (below != '#')
            {
                c.FillRect(x, y + T - 3, T, 3, tileDark);
                c.FillRect(x, y + T - 1, T, 1, tileDeep);
            }
            if (above != '#')
            {
                c.FillRect(x, y, T, 3, tileTop);
                c.FillRect(x, y + 3, T, 2, tileLight);
            }
        }

        private void DrawOneWayTile(PixelCanvas c, int x, int y)
        {
            int T = 16;
            c.FillRect(x, y, T, 4, platformTop);
            c.FillRect(x, y + 4, T, 4, platformBody);
            c.FillRect(x, y + 8, T, 2, platformDark);
            c.FillRect(x + 3, y + 10, 2, 3, platformDark);
            c.FillRect(x + T - 5, y + 10, 2, 3, platformDark);
            c.FillRect(x + 7, y + 3, 2, 2, platformDark);
            c.FillRect(x + 13, y + 5, 2, 2, platformDark);
            c.FillRect(x + 1, y + 1, 3, 1, platformTop);
        }

        private void DrawLadderTile(PixelCanvas c, int x, int y)
        {
            int T = 16;
            c.FillRect(x + 2, y, 3, T, ladderRail);
            c.FillRect(x + 11, y, 3, T, ladderRail);
            c.FillRect(x + 2, y, 1, T, ladderLight);
            c.FillRect(x + 11, y, 1, T, ladderLight);
            int[] rungs = { 2, 8, 14 };
            for (int i = 0; i < rungs.Length; i++)
            {
                c.FillRect(x + 4, y + rungs[i], 8, 2, ladderRail);
                c.FillRect(x + 4, y + rungs[i], 8, 1, ladderLight);
            }
        }

        // ---------- pickup ----------

        private void DrawPickup(PixelCanvas c, PickupState pk, float time)
        {
            if (pk == null || !pk.active) return;
            if (pk.kind == "gem")
            {
                DrawGemPickup(c, pk, time);
                return;
            }
            int bob = R((float)Math.Sin(time * 3f + pk.spawnX * 0.05f) * 1.5f);
            int x = R(pk.x);
            int y = R(pk.y) + bob;
            int w = (int)pk.w;
            int h = (int)pk.h;
            bool life = pk.kind == "life";
            bool health = pk.kind == "health";
            bool large = pk.kind == "large";
            Color32 body = large ? largeBody : health ? healthBody : life ? lifeBody : pickupBody;
            Color32 light = large ? largeLight : health ? healthLight : life ? lifeLight : pickupLight;
            Color32 core = large ? largeCore : health ? healthCore : life ? lifeCore : pickupCore;
            Color32 glow = large ? PixelCanvas.Rgba(255, 212, 94, 66)
                : health ? PixelCanvas.Rgba(63, 191, 116, 51)
                : life ? lifeGlow : pickupGlow;
            int pad = large ? 4 : 2;

            c.FillRect(x - pad, y - pad, w + pad * 2, h + pad * 2, glow);
            c.FillRect(x + 1, y, w - 2, h, body);
            c.FillRect(x, y + 2, w, h - 4, body);
            c.FillRect(x + 2, y + 2, 2, h - 4, light);
            c.FillRect(x + w - 3, y + 4, 1, h - 7, light);

            int mx = x + w / 2;
            if (large)
            {
                // Gold frame with a green health panel and a blue weapon panel.
                c.FillRect(x + 2, y + 2, w - 4, 7, healthBody);
                c.FillRect(x + 2, y + 2, w - 4, 1, healthLight);
                c.FillRect(x + 2, y + 11, w - 4, 6, pickupBody);
                c.FillRect(x + 2, y + 11, w - 4, 1, pickupLight);
                c.FillRect(mx - 1, y + 3, 2, 5, healthCore);
                c.FillRect(mx - 3, y + 5, 6, 2, healthCore);
                c.FillRect(mx, y + 12, 2, 2, pickupCore);
                c.FillRect(mx - 1, y + 14, 2, 2, pickupCore);
                c.FillRect(mx - 2, y + 16, 2, 1, pickupCore);
            }
            else if (health)
            {
                // Medical cross.
                c.FillRect(mx - 1, y + 3, 2, 8, core);
                c.FillRect(mx - 3, y + 6, 6, 3, core);
            }
            else if (life)
            {
                // Heart for an extra life.
                c.FillRect(mx - 3, y + 4, 2, 2, core);
                c.FillRect(mx + 1, y + 4, 2, 2, core);
                c.FillRect(mx - 3, y + 6, 6, 2, core);
                c.FillRect(mx - 2, y + 8, 4, 2, core);
                c.FillRect(mx - 1, y + 10, 2, 2, core);
                c.FillRect(mx - 2, y + 5, 1, 1, light);
            }
            else
            {
                // Lightning bolt for weapon energy.
                c.FillRect(mx - 1, y + 3, 3, 3, core);
                c.FillRect(mx - 2, y + 5, 3, 3, core);
                c.FillRect(mx, y + 8, 2, 3, core);
            }
        }

        // Rainbow gem from world-art.js drawGemPickup.
        private void DrawGemPickup(PixelCanvas c, PickupState pk, float time)
        {
            int bob = R((float)Math.Sin(time * 3f + pk.spawnX * 0.05f) * 2f);
            int cx = R(pk.x + pk.w / 2f);
            int cy = R(pk.y + pk.h / 2f) + bob;
            c.CircleStep(cx, cy, 13, PixelCanvas.Rgba(255, 255, 255, 36), 2);
            for (int i = 0; i < 8; i++)
            {
                int half = i < 3 ? 2 + i * 2 : (i < 5 ? 8 : 8 - (i - 4) * 2);
                int yy = cy - 10 + i * 2 + (i >= 4 ? 1 : 0);
                for (int sx = -half; sx < half; sx += 2)
                {
                    int band = Math.Min(gemBands.Length - 1, Math.Max(0,
                        (int)Math.Floor(((sx + half) / (float)Math.Max(1, half * 2)) * gemBands.Length)));
                    c.FillRect(cx + sx, yy, 2, 2, gemBands[band]);
                }
            }
            c.FillRect(cx - 4, cy - 7, 3, 3, gemWhite);
            c.FillRect(cx - 5, cy - 4, 2, 2, gemWhite);
            int sp = (int)Math.Floor(time * 5f) % 4;
            if (sp < 0) sp += 4;
            c.FillRect(cx + 6 + sp, cy - 9 - (sp % 2) * 2, 1, 1, gemWhite);
            c.FillRect(cx - 9, cy + 5 - sp, 1, 1, gemWhite);
        }

        // ---------- target ----------

        private void DrawTarget(PixelCanvas c, TargetState t, float time)
        {
            if (t == null) return;
            int x = R(t.x);
            int y = R(t.y);
            int w = (int)t.w;
            int h = (int)t.h;

            if (!t.active)
            {
                Color32 faded = PixelCanvas.Rgba(targetDark.r, targetDark.g, targetDark.b, 89);
                DrawDummyShape(c, x, y + 6, w, h - 6, faded, faded, faded, faded);
                return;
            }

            if (t.hitFlashTimer > 0f)
            {
                DrawDummyShape(c, x, y, w, h, sparkGold, sparkCore, sparkGold, sparkCore);
            }
            else
            {
                DrawDummyShape(c, x, y, w, h, targetBody, targetLight, targetDark, targetCore);
            }
            DrawStatusOverlay(c, t.x, t.y, t.w, t.h, t.FrozenTimer, t.HoldTimer, t.SlowTimer, t.BurnTimer, time);

            int bw = w + 2;
            int bx = x - 1;
            int by = y - 9;
            c.FillRect(bx - 1, by - 1, bw + 2, 6, targetBarBg);
            c.FillRect(bx, by, bw, 4, targetBarTrack);
            float frac = Math.Max(0f, Math.Min(1f, t.health / t.maxHealth));
            c.FillRect(bx, by, R(bw * frac), 4, frac > 0.35f ? targetBarGood : targetBarLow);
        }

        private void DrawDummyShape(PixelCanvas c, int x, int y, int w, int h, Color32 body, Color32 light, Color32 dark, Color32 core)
        {
            c.FillRect(x + 2, y + 10, w - 4, h - 14, dark);
            c.FillRect(x + 6, y, w - 12, 12, dark);
            c.FillRect(x - 1, y + 14, 3, 6, dark);
            c.FillRect(x + w - 2, y + 14, 3, 6, dark);
            c.FillRect(x, y + h - 4, w, 4, dark);

            c.FillRect(x + 3, y + 11, w - 6, h - 16, body);
            c.FillRect(x + 7, y + 1, w - 14, 11, body);
            c.FillRect(x + 7, y + 1, 2, 10, light);
            c.FillRect(x + 3, y + 11, 2, h - 17, light);

            int cx = x + R(w / 2f);
            int cy = y + R(h * 0.58f);
            c.CircleStep(cx, cy, 5, dark, 2);
            c.CircleStep(cx, cy, 3, core, 2);
            c.CircleStep(cx, cy, 1, dark, 2);
        }

        // ---------- enemies (world-enemies.js and world-art.js) ----------

        private void EnemyPalette(string type, out Color32 body, out Color32 light, out Color32 dark, out Color32 eye)
        {
            switch (type)
            {
                case "sand-hopper":
                    body = Hex("#e0a45c"); light = Hex("#ffe0a0"); dark = Hex("#8a5a34"); eye = Hex("#231a2b");
                    break;
                case "dune-crawler":
                    body = Hex("#b9794a"); light = Hex("#f0c27e"); dark = Hex("#6a3f2a"); eye = Hex("#ffe66b");
                    break;
                case "sun-beetle":
                    body = Hex("#e08a2e"); light = Hex("#ffd06a"); dark = Hex("#7a4418"); eye = Hex("#231a2b");
                    break;
                case "cactoid-turret":
                    body = Hex("#4f9163"); light = Hex("#a8e6a0"); dark = Hex("#2c5c3e"); eye = Hex("#ff5b6b");
                    break;
                case "sandstone-sentry":
                    body = Hex("#c9975a"); light = Hex("#f2d9a0"); dark = Hex("#7d5238"); eye = Hex("#39e6ff");
                    break;
                case "tar-pot":
                    body = Hex("#5a4258"); light = Hex("#b08a9e"); dark = Hex("#2a1a2e"); eye = Hex("#ff9b3d");
                    break;
                case "vulture-drone":
                    body = Hex("#8c6a4a"); light = Hex("#d9b98a"); dark = Hex("#4a2f22"); eye = Hex("#ff5b6b");
                    break;
                case "mirage-wisp":
                    body = Hex("#39c8ff"); light = Hex("#d6fbff"); dark = Hex("#285a9e"); eye = Hex("#ffffff");
                    break;
                case "dust-devil":
                    body = Hex("#d9b06a"); light = Hex("#fff0c0"); dark = Hex("#7a5a32"); eye = Hex("#231a2b");
                    break;
                case "cinder-moth":
                    body = Hex("#ff7a2e"); light = Hex("#ffe2a0"); dark = Hex("#8a2f1a"); eye = Hex("#fff5c8");
                    break;
                case "snow-roller":
                    body = Hex("#e6f0fa"); light = Hex("#ffffff"); dark = Hex("#9db6cc"); eye = Hex("#2b3a55");
                    break;
                case "penguin-sledder":
                    body = Hex("#2b3d5c"); light = Hex("#f2f8fc"); dark = Hex("#16233a"); eye = Hex("#ffd45e");
                    break;
                case "ice-crab":
                    body = Hex("#4f9ad6"); light = Hex("#bfe8ff"); dark = Hex("#27578a"); eye = Hex("#ffd45e");
                    break;
                case "icicle-dropper":
                    body = Hex("#7fc4ee"); light = Hex("#eafcff"); dark = Hex("#3a78b0"); eye = Hex("#2b3a55");
                    break;
                case "snowman-turret":
                    body = Hex("#e8f2fa"); light = Hex("#ffffff"); dark = Hex("#9fb9cf"); eye = Hex("#ff7a3d");
                    break;
                case "frozen-sentinel":
                    body = Hex("#3f7fc0"); light = Hex("#cfeaff"); dark = Hex("#1d3f6e"); eye = Hex("#7ff0ff");
                    break;
                case "snow-owl":
                    body = Hex("#dbe9f5"); light = Hex("#ffffff"); dark = Hex("#7d9ab8"); eye = Hex("#ffb347");
                    break;
                case "frozen-bat":
                    body = Hex("#274a80"); light = Hex("#7fb2e6"); dark = Hex("#12284a"); eye = Hex("#ff6b6b");
                    break;
                case "chill-wisp":
                    body = Hex("#6fd0ff"); light = Hex("#e6fbff"); dark = Hex("#2a6fa8"); eye = Hex("#ffffff");
                    break;
                case "hail-cloud":
                    body = Hex("#9fb6d0"); light = Hex("#e8f2fc"); dark = Hex("#5c7391"); eye = Hex("#4a90d9");
                    break;
                default:
                    body = Hex("#8a6f8e"); light = Hex("#e0d2ff"); dark = Hex("#3b2a66"); eye = Hex("#fff6cf");
                    break;
            }
        }

        private static bool IsUrbanEnemy(string type)
        {
            return type == "trash-can-bot" || type == "pipe-snake" || type == "sewer-rat" || type == "roller-drum" ||
                   type == "traffic-light-turret" || type == "neon-sign" || type == "steam-valve" ||
                   type == "scrap-pigeon" || type == "patrol-drone" || type == "sludge-blob";
        }

        private static bool IsWinterEnemy(string type)
        {
            return type == "snow-roller" || type == "penguin-sledder" || type == "ice-crab" || type == "icicle-dropper" ||
                   type == "snowman-turret" || type == "frozen-sentinel" || type == "snow-owl" || type == "frozen-bat" ||
                   type == "chill-wisp" || type == "hail-cloud";
        }

        private void DrawEnemies(PixelCanvas c, SliceSimulation sim)
        {
            for (int i = 0; i < sim.EnemySystem.Enemies.Count; i++)
            {
                EnemyState e = sim.EnemySystem.Enemies[i];
                if (!e.Spawned || e.RoomId != sim.ViewRoomId) continue;
                int x = R(e.X);
                int y = R(e.Y);
                int cx = R(e.CenterX);
                int cy = R(e.CenterY);

                if (e.Defeated)
                {
                    if (e.DefeatFlash > 0f) DrawEnemyDefeatBurts(c, cx, cy);
                    continue;
                }

                bool flash = e.HitFlashTimer > 0f;
                bool controlled = e.Incapacitated;
                bool tellActive = e.Mode == "tell" && !controlled;
                bool tellBlink = e.IsTelling();
                bool winter = IsWinterEnemy(e.Type);
                if (IsUrbanEnemy(e.Type))
                {
                    UrbanArt.DrawEnemy(c, e.Type, e.IsHard, x, y, Math.Max(1, R(e.W)), Math.Max(1, R(e.H)), e.Facing, e.Mode, e.TellTimer, sim.Time);
                    if (flash) c.FillRect(x, y, Math.Max(1, R(e.W)), Math.Max(1, R(e.H)), WithAlpha(sparkCore, 120));
                }
                else
                {
                    Color32 body, light, dark, eye;
                    EnemyPalette(e.Type, out body, out light, out dark, out eye);
                    if (e.IsHard)
                    {
                        if (winter)
                        {
                            body = Hex("#1c4a94");
                            light = Hex("#5aa4e8");
                            dark = Hex("#0e274f");
                        }
                        else
                        {
                            body = Hex("#a83a2c");
                            light = Hex("#ff9a4a");
                            dark = Hex("#3f1414");
                        }
                    }
                    eye = controlled ? targetStun : (tellActive ? targetCore : sparkCore);
                    if (tellBlink) { body = sparkCore; light = sparkGold; dark = sparkGold; }
                    if (flash) { body = sparkGold; light = sparkCore; dark = sparkGold; }

                    DrawEnemyShape(c, e, x, y, cx, cy, body, light, dark, eye, sim.Time);
                }

                // Shield stun sparks orbit the enemy.
                if (e.StunTimer > 0f)
                {
                    for (int k = 0; k < 3; k++)
                    {
                        float a = sim.Time * 7f + k * 2.094f;
                        int bx = R(cx + (float)Math.Cos(a) * 13f);
                        int by = R(y + 5 + (float)Math.Sin(a) * 4f);
                        c.FillRect(bx - 1, by - 1, 3, 3, targetStun);
                        c.FillRect(bx - 3, by, 1, 1, targetStun);
                        c.FillRect(bx + 2, by, 1, 1, targetStun);
                    }
                }
                DrawStatusOverlay(c, e.X, e.Y, e.W, e.H, e.FrozenTimer, e.HoldTimer, e.SlowTimer, e.BurnTimer, sim.Time);

                if (tellActive)
                {
                    int bx = cx - 1;
                    int by = y - 25;
                    c.FillRect(bx - 2, by - 2, 7, 13, targetBarBg);
                    Color32 mark = tellBlink ? sparkCore : sparkGold;
                    c.FillRect(bx, by, 3, 6, mark);
                    c.FillRect(bx, by + 8, 3, 2, mark);
                    c.FillRect(bx - 5, by + 2, 2, 2, sparkGold);
                    c.FillRect(bx + 6, by + 2, 2, 2, sparkGold);
                }

                int bw = (int)e.W + 2;
                int barX = x - 1;
                int barY = y - 9;
                c.FillRect(barX - 1, barY - 1, bw + 2, 6, targetBarBg);
                c.FillRect(barX, barY, bw, 4, targetBarTrack);
                float frac = Math.Max(0f, Math.Min(1f, e.Health / e.MaxHealth));
                c.FillRect(barX, barY, R(bw * frac), 4, controlled ? targetStun : (frac > 0.35f ? targetBarGood : targetBarLow));

                if (e.IsHard)
                {
                    bool pulse = Math.Floor(sim.Time * 8f) % 2 == 0;
                    if (winter)
                    {
                        Color32 iceMark = Hex("#bfe8ff");
                        c.FillRect(cx - 1, y - 16, 2, 6, iceMark);
                        c.FillRect(cx - 3, y - 14, 6, 2, iceMark);
                        c.FillRect(cx - 1, y - 14, 2, 2, Hex(pulse ? "#ffffff" : "#7fd0ff"));
                    }
                    else
                    {
                        c.FillRect(cx - 2, y - 13, 4, 2, Hex("#ff6a35"));
                        c.FillRect(cx - 1, y - 15, 2, 2, Hex("#ff6a35"));
                        c.FillRect(cx - 1, y - 12, 2, 1, Hex(pulse ? "#ffe28a" : "#ffb347"));
                    }
                }
            }
        }

        private void DrawEnemyDefeatBurts(PixelCanvas c, int cx, int cy)
        {
            c.CircleStep(cx, cy, 9, sparkGold, 3);
            c.CircleStep(cx, cy, 5, sparkCore, 2);
            for (int i = 0; i < 6; i++)
            {
                double a = i * Math.PI / 3.0 + 0.4;
                int rr = 11 + (i % 2) * 3;
                c.FillRect(R((float)(cx + Math.Cos(a) * rr)) - 1, R((float)(cy + Math.Sin(a) * rr)) - 1, 3, 3, sparkGold);
            }
            c.FillRect(cx - 1, cy - 11, 2, 4, sparkCore);
            c.FillRect(cx - 1, cy + 7, 2, 4, sparkCore);
            c.FillRect(cx - 11, cy - 1, 4, 2, sparkCore);
            c.FillRect(cx + 7, cy - 1, 4, 2, sparkCore);
        }

        private void DrawEnemyShape(PixelCanvas c, EnemyState e, int x, int y, int cx, int cy,
            Color32 body, Color32 light, Color32 dark, Color32 eye, float time)
        {
            int w = (int)e.W;
            int h = (int)e.H;
            int face = e.Facing >= 0 ? 1 : -1;

            if (e.Type == "sand-hopper")
            {
                c.FillRect(x + 2, y + 4, w - 4, h - 6, body);
                c.FillRect(x + 4, y + 2, w - 8, 2, body);
                c.FillRect(x + 4, y + 4, w - 8, 2, light);
                c.FillRect(x + 1, y + h - 2, 5, 2, dark);
                c.FillRect(x + w - 6, y + h - 2, 5, 2, dark);
                c.FillRect(x + 3, y + 1, 2, 2, dark);
                c.FillRect(face > 0 ? x + w - 6 : x + 4, y + 6, 2, 2, eye);
            }
            else if (e.Type == "dune-crawler")
            {
                if (e.Underground)
                {
                    int fx = R(e.X + e.W / 2f);
                    int fy = R(e.SpawnY + e.H);
                    bool blink = (int)Math.Floor(time * 10f) % 2 == 0;
                    c.FillRect(fx - 8, fy - 3, 16, 3, dark);
                    c.FillRect(fx - 5, fy - 6, 10, 3, dark);
                    c.FillRect(fx - 2, fy - 9, 4, 3, blink ? light : body);
                    c.FillRect(fx - 7, fy - 8, 2, 2, light);
                    c.FillRect(fx + 5, fy - 8, 2, 2, light);
                    return;
                }
                for (int i = 0; i < 4; i++)
                {
                    int sy = y + 2 + i * 4;
                    int ww = 8 + i;
                    int half = R(ww / 2f);
                    c.FillRect(cx - half, sy, ww, 4, body);
                    c.FillRect(cx - half + 1, sy, 2, 2, light);
                    c.FillRect(cx + half - 2, sy + 1, 2, 3, dark);
                }
                c.FillRect(cx - 5, y, 3, 3, dark);
                c.FillRect(cx + 2, y, 3, 3, dark);
                c.FillRect(cx - 2, y + 1, 2, 2, eye);
                c.FillRect(cx + 1, y + 1, 2, 2, eye);
            }
            else if (e.Type == "sun-beetle")
            {
                c.FillRect(x + 2, y + 3, w - 4, h - 6, body);
                c.FillRect(x + 4, y + 1, w - 8, 2, body);
                c.FillRect(x + 4, y + h - 3, w - 8, 2, body);
                c.FillRect(x + 4, y + 3, 4, 2, light);
                c.FillRect(x + 3, y + 5, 2, 4, light);
                c.FillRect(cx - 1, y + 2, 2, h - 5, dark);
                c.FillRect(x + 2, y + h - 2, 3, 2, dark);
                c.FillRect(x + w - 5, y + h - 2, 3, 2, dark);
                c.FillRect(x + 6, y + h - 2, 3, 2, dark);
                c.FillRect(face > 0 ? x + w - 3 : x + 1, y + 4, 3, 3, light);
                c.FillRect(face > 0 ? x + w - 7 : x + 5, y + 5, 2, 2, eye);
            }
            else if (e.Type == "cactoid-turret")
            {
                c.FillRect(x + 4, y + 4, w - 8, h - 4, body);
                c.FillRect(x + 1, y + 10, 5, 3, body);
                c.FillRect(x + w - 6, y + 12, 5, 3, body);
                c.FillRect(x + 2, y + 6, 2, 7, body);
                c.FillRect(x + w - 4, y + 8, 2, 7, body);
                c.FillRect(x + 5, y + 5, 2, h - 6, light);
                c.FillRect(x + 2, y + 10, 2, 1, light);
                c.FillRect(x + w - 5, y + 12, 2, 1, light);
                c.FillRect(x + 5, y, w - 10, 5, light);
                c.FillRect(cx - 2, y, 4, 4, dark);
                c.FillRect(cx - 1, y + 1, 2, 2, eye);
                for (int sy = y + 8; sy < y + h - 2; sy += 5)
                {
                    c.FillRect(x + 4, sy, 1, 2, dark);
                    c.FillRect(x + w - 5, sy + 2, 1, 2, dark);
                }
            }
            else if (e.Type == "sandstone-sentry")
            {
                c.FillRect(x + 3, y + 3, w - 6, h - 3, body);
                c.FillRect(x + 5, y, w - 10, 4, body);
                c.FillRect(x + 3, y + 3, 3, h - 3, light);
                c.FillRect(x + 6, y, w - 12, 2, light);
                c.FillRect(x + w - 6, y + 5, 3, h - 5, dark);
                c.FillRect(x + 5, y + h - 4, w - 10, 3, dark);
                if (e.Mode == "closed")
                {
                    int sx = face > 0 ? x + w - 7 : x - 3;
                    c.FillRect(sx, y - 1, 10, h + 1, dark);
                    c.FillRect(sx + 1, y, 8, h - 1, body);
                    c.FillRect(sx + 1, y, 2, h - 1, light);
                    c.FillRect(sx + 3, y + 4, 4, 2, light);
                    c.FillRect(cx - 1, y + 7, 2, 2, eye);
                }
                else
                {
                    c.FillRect(face > 0 ? x + w - 10 : x + 6, y + 7, 4, 3, eye);
                    c.FillRect(cx - 3, cy - 2, 6, 6, dark);
                    c.FillRect(cx - 1, cy, 2, 2, eye);
                }
            }
            else if (e.Type == "tar-pot")
            {
                c.FillRect(x + 2, y + 5, w - 4, h - 5, body);
                c.FillRect(x, y + 8, w, 3, dark);
                c.FillRect(x + 3, y + 2, w - 6, 4, body);
                c.FillRect(x + 5, y + 1, w - 10, 2, light);
                c.FillRect(cx - w / 4, y + 10, w / 2, 4, dark);
                c.FillRect(cx - 2, y + 11, 4, 2, eye);
            }
            else if (e.Type == "vulture-drone")
            {
                c.FillRect(cx - 4, cy - 3, 8, 7, body);
                c.FillRect(x, cy - 2, 6, 3, dark);
                c.FillRect(x + w - 6, cy - 2, 6, 3, dark);
                c.FillRect(cx - 2, y + 1, 4, 3, light);
                c.FillRect(face > 0 ? cx + 2 : cx - 4, cy, 2, 2, eye);
            }
            else if (e.Type == "mirage-wisp")
            {
                c.CircleStep(cx, cy, 6, dark, 2);
                c.CircleStep(cx, cy, 4, body, 2);
                c.FillRect(cx - 2, cy - 2, 4, 4, light);
                c.FillRect(cx - 1, cy - 1, 2, 2, eye);
            }
            else if (e.Type == "dust-devil")
            {
                for (int i = 0; i < 4; i++)
                {
                    int ww = w - i * 3;
                    c.FillRect(cx - ww / 2, y + 3 + i * 4, ww, 3, i % 2 == 0 ? body : dark);
                }
                c.FillRect(cx - 3, y, 6, 3, light);
                c.FillRect(cx - 2, cy, 2, 2, eye);
            }
            else if (e.Type == "cinder-moth")
            {
                c.FillRect(cx - 3, cy - 2, 6, 5, body);
                c.FillRect(x, cy - 4, 5, 3, light);
                c.FillRect(x + w - 5, cy - 4, 5, 3, light);
                c.FillRect(x, cy + 1, 5, 3, dark);
                c.FillRect(x + w - 5, cy + 1, 5, 3, dark);
                c.FillRect(cx - 2, cy - 3, 1, 2, eye);
                c.FillRect(cx + 1, cy - 3, 1, 2, eye);
            }
            else if (e.Type == "snow-roller")
            {
                bool telling = e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0;
                int wob = telling ? R((float)Math.Sin(time * 40f)) : 0;
                c.CircleStep(cx + wob, cy, Math.Max(3, R(w / 2f)), dark, 2);
                c.CircleStep(cx + wob, cy - 1, Math.Max(2, R(w / 2f) - 2), body, 2);
                c.CircleStep(cx + wob, cy - 3, Math.Max(1, R(w / 4f)), light, 2);
                c.FillRect(cx - 5 + wob, y - 2, 4, 3, light);
                c.FillRect(cx + 2 + wob, y - 1, 3, 2, light);
                c.FillRect(x + 2 + wob, y + h - 4, 3, 2, dark);
                c.FillRect(x + w - 5 + wob, y + h - 4, 3, 2, dark);
                c.FillRect(cx + (face > 0 ? 1 : -5) + wob, cy - 2, 2, 2, eye);
                c.FillRect(cx + (face > 0 ? 5 : -9) + wob, cy - 2, 2, 2, eye);
                if (telling) c.FillRect(cx - w / 2 - 4, cy - 2, 3, 4, Hex("#bfe8ff"));
            }
            else if (e.Type == "penguin-sledder")
            {
                bool sliding = e.Mode == "slide";
                bool down = e.Mode == "down";
                c.FillRect(x - 3, y + h - 2, w + 6, 2, dark);
                c.FillRect(x - 3 + (face > 0 ? w + 3 : 0), y + h - 5, 2, 4, dark);
                if (down)
                {
                    c.FillRect(x + 2, y + h - 15, w - 4, 11, body);
                    c.FillRect(x + 4, y + h - 6, 4, 4, body);
                    c.FillRect(x + w - 8, y + h - 6, 4, 4, body);
                    c.FillRect(x + 5, y + h - 13, w - 12, 6, light);
                    c.FillRect(x + 5, y + h - 17, 2, 2, eye);
                    c.FillRect(x + w - 7, y + h - 17, 2, 2, eye);
                }
                else
                {
                    c.FillRect(x + 2, y + 3, w - 4, h - 5, body);
                    c.FillRect(x + 3, y, w - 6, 4, body);
                    c.FillRect(x + 4, y + 7, w - 8, h - 11, light);
                    c.FillRect(x + 3, y, 3, 2, light);
                    c.FillRect(face > 0 ? x + 1 : x + w - 5, y + 8, 4, 7, dark);
                    c.FillRect(face > 0 ? x + w - 8 : x + 5, y + 4, 3, 3, eye);
                    c.FillRect(face > 0 ? x + w - 3 : x + 1, y + 5, 3, 2, eye);
                    c.FillRect(x + 3, y + h - 2, 4, 2, eye);
                    c.FillRect(x + w - 7, y + h - 2, 4, 2, eye);
                    if (sliding)
                    {
                        c.FillRect(face > 0 ? x - 5 : x + w - 1, y + 10, 6, 2, PixelCanvas.Rgba(214, 240, 255, 204));
                        c.FillRect(face > 0 ? x - 4 : x + w - 2, y + 15, 5, 2, PixelCanvas.Rgba(214, 240, 255, 204));
                    }
                }
                if (e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0)
                {
                    c.FillRect(cx - 2, y - 4, 4, 2, Hex("#bfe8ff"));
                    c.FillRect(cx - 1, y - 6, 2, 2, Hex("#bfe8ff"));
                }
            }
            else if (e.Type == "ice-crab")
            {
                bool telling = e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0;
                c.FillRect(x + 3, y + 5, w - 6, h - 8, body);
                c.FillRect(x + 5, y + 5, w - 10, 3, light);
                c.FillRect(x + 2, y + 8, 2, 2, dark);
                c.FillRect(x + w - 4, y + 8, 2, 2, dark);
                for (int i = 0; i < 3; i++) c.FillRect(x + 4 + i * 5, y + h - 3, 2, 3, dark);
                int lift = telling ? -3 : 0;
                for (int side = -1; side <= 1; side += 2)
                {
                    int bx = side < 0 ? x - 1 : x + w - 4;
                    c.FillRect(bx, y + 2 + lift, 5, 7, body);
                    c.FillRect(bx + (side < 0 ? 0 : 3), y + 1 + lift, 2, 5, light);
                    c.FillRect(bx + 1, y + 4 + lift, 3, 2, dark);
                }
                c.FillRect(cx - 4, y + 7, 2, 2, eye);
                c.FillRect(cx + 2, y + 7, 2, 2, eye);
            }
            else if (e.Type == "icicle-dropper")
            {
                bool telling = e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0;
                c.FillRect(x + 2, y, w - 4, 5, dark);
                c.FillRect(x + 4, y + 4, w - 8, R(h * 0.55f), body);
                c.FillRect(x + 6, y + 4 + R(h * 0.55f), w - 12, R(h * 0.2f), body);
                c.FillRect(cx - 1, y + h - 4, 2, 4, body);
                c.FillRect(x + 5, y + 4, 2, R(h * 0.55f), light);
                c.FillRect(cx - 3, y + 2, 2, 2, light);
                c.FillRect(cx - 4 + (face > 0 ? 2 : 0), y + 3, 2, 2, eye);
                c.FillRect(cx + (face > 0 ? 2 : -4), y + 3, 2, 2, eye);
                if (telling || e.Mode == "drop")
                {
                    c.FillRect(cx - 1, y + h - 2, 2, 3, telling ? sparkGold : Hex("#eafcff"));
                    c.FillRect(cx - 3, y + h + 2, 6, 1, telling ? sparkGold : Hex("#eafcff"));
                }
            }
            else if (e.Type == "snowman-turret")
            {
                int rb = Math.Max(5, h / 3);
                c.CircleStep(cx, y + h - rb, rb, dark, 2);
                c.CircleStep(cx, y + h - rb - 1, rb - 2, light, 2);
                c.CircleStep(cx, y + 7, Math.Max(4, h / 5), dark, 2);
                c.CircleStep(cx, y + 6, Math.Max(3, h / 5 - 2), body, 2);
                c.FillRect(cx - 2, y + 2, 4, 2, dark);
                c.FillRect(cx - 3 + (face > 0 ? 1 : 0), y + 6, 2, 2, eye);
                c.FillRect(cx + (face > 0 ? 2 : -3), y + 6, 2, 2, eye);
                c.FillRect(cx + (face > 0 ? 3 : -6), y + 8, 3, 2, eye);
                c.FillRect(cx - 1, y + Math.Min(h - 8, 11), 2, 2, dark);
                c.FillRect(cx - 1, y + Math.Min(h - 4, 15), 2, 2, dark);
                c.FillRect(face > 0 ? x + w - 5 : x, y + 12, 5, 2, dark);
                if (e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0)
                {
                    c.CircleStep(cx, y + 14, 3, sparkGold, 1);
                    c.FillRect(cx - 1, y + 13, 2, 2, sparkCore);
                }
            }
            else if (e.Type == "frozen-sentinel")
            {
                bool telling = e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0;
                c.FillRect(x + 1, y + h - 4, w - 2, 4, dark);
                c.FillRect(x + 3, y + 4, w - 6, h - 8, body);
                c.FillRect(x + 5, y, w - 10, 5, body);
                c.FillRect(x + 1, y + 10, 3, 5, body);
                c.FillRect(x + w - 4, y + 10, 3, 5, body);
                c.FillRect(x + 4, y + 5, 3, h - 10, light);
                c.FillRect(x + 6, y, w - 14, 2, light);
                c.FillRect(cx - 4, y + 7, 2, 3, eye);
                c.FillRect(cx + 2, y + 7, 2, 3, eye);
                Color32 core = e.Mode == "beam" ? sparkCore : (telling ? sparkGold : light);
                c.FillRect(cx - 2, y + 13, 4, 5, core);
                c.FillRect(cx - 1, y + 12, 2, 7, core);
                c.FillRect(cx - 3, y + 15, 6, 2, core);
                if (e.Mode == "beam")
                {
                    DrawIceBeam(c, e, time, false);
                    if (e.IsHard && e.Config.ceiling) DrawIceBeam(c, e, time, true);
                }
                else if (e.Mode == "tell")
                {
                    c.FillRect(cx - 11, y + h - 5, 4, 2, eye);
                    c.FillRect(cx + 7, y + h - 5, 4, 2, eye);
                    if (e.IsHard) { c.FillRect(cx - 11, y + 4, 4, 2, eye); c.FillRect(cx + 7, y + 4, 4, 2, eye); }
                }
            }
            else if (e.Type == "snow-owl")
            {
                bool flap = Math.Floor(time * 9f) % 2 == 0;
                c.FillRect(x, y + (flap ? 4 : 10), 7, 3, dark);
                c.FillRect(x + w - 7, y + (flap ? 4 : 10), 7, 3, dark);
                c.FillRect(x + 4, y + 4, w - 8, h - 8, body);
                c.FillRect(x + 2, y + 2, 3, 4, body);
                c.FillRect(x + w - 5, y + 2, 3, 4, body);
                c.FillRect(x + 7, y + 8, w - 14, h - 12, light);
                c.FillRect(x + 6, y + h - 4, 3, 3, body);
                c.FillRect(x + w - 9, y + h - 4, 3, 3, body);
                c.FillRect(cx - 6, y + 1, 2, 3, dark);
                c.FillRect(cx + 4, y + 1, 2, 3, dark);
                c.FillRect(cx - 5, y + 6, 3, 3, eye);
                c.FillRect(cx + 2, y + 6, 3, 3, eye);
                c.FillRect(cx + (face > 0 ? 0 : -2), y + 9, 3, 2, eye);
                if (e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0) c.FillRect(cx - 1, y + h + 1, 2, 3, Hex("#bfe8ff"));
            }
            else if (e.Type == "frozen-bat")
            {
                bool swoop = e.Mode == "swoop" || e.Mode == "climb";
                bool flap = Math.Floor(time * 12f) % 2 == 0;
                int wingY = swoop ? (flap ? 2 : 7) : (flap ? 4 : 2);
                c.FillRect(x - 2, y + wingY, 7, 4, dark);
                c.FillRect(x + w - 5, y + wingY, 7, 4, dark);
                c.FillRect(x + 1, y + wingY + (flap ? 3 : 0), 4, 5, dark);
                c.FillRect(x + w - 5, y + wingY + (flap ? 3 : 0), 4, 5, dark);
                c.FillRect(cx - 5, y + 3, 10, 10, body);
                c.FillRect(cx - 3, y + 7, 6, 4, light);
                c.FillRect(cx - 4, y + 1, 3, 3, dark);
                c.FillRect(cx + 1, y + 1, 3, 3, dark);
                c.FillRect(cx - 3, y + 6, 2, 2, eye);
                c.FillRect(cx + 1, y + 6, 2, 2, eye);
                c.FillRect(cx - 2 + (face > 0 ? 0 : 2), y + 10, 2, 2, Hex("#eafcff"));
                if (e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0)
                {
                    c.FillRect(cx - 4, y - 3, 2, 3, Hex("#bfe8ff"));
                    c.FillRect(cx - 1, y - 4, 2, 2, Hex("#bfe8ff"));
                    c.FillRect(cx + 2, y - 3, 2, 3, Hex("#bfe8ff"));
                }
            }
            else if (e.Type == "chill-wisp")
            {
                int bob = R((float)Math.Sin(time * 6f + x * 0.2f) * 2f);
                c.CircleStep(cx, cy + bob, 9, PixelCanvas.Rgba(230, 251, 255, 77), 2);
                c.FillRect(cx - 4, cy - 4 + bob, 8, 8, body);
                c.FillRect(cx - 3, cy - 6 + bob, 6, 12, body);
                c.FillRect(cx - 3, cy - 4 + bob, 3, 4, light);
                c.FillRect(cx - 1, cy + 6 + bob, 2, 3, dark);
                c.FillRect(cx - 3 + (face > 0 ? 2 : 0), cy - 1 + bob, 2, 2, eye);
                c.FillRect(cx + 1 + (face > 0 ? 2 : -2), cy - 1 + bob, 2, 2, eye);
                if (e.Mode == "gust")
                {
                    for (int i = 0; i < 3; i++)
                    {
                        int len = 10 + i * 5;
                        int sx = cx + face * (8 + ((int)(time * 30f) + i * 9) % 16);
                        c.FillRect(sx, cy - 4 + i * 5 + bob, len, 2, PixelCanvas.Rgba(214, 244, 255, 191));
                    }
                }
                else if (e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0) c.FillRect(cx + face * 9 - 1, cy - 2 + bob, 3, 4, Hex("#bfe8ff"));
            }
            else if (e.Type == "hail-cloud")
            {
                c.FillRect(x + 2, y + 6, w - 4, h - 10, dark);
                c.FillRect(x + 5, y + 2, w - 12, 5, dark);
                c.FillRect(x + 9, y, w - 18, 4, dark);
                c.FillRect(x + 3, y + 6, w - 6, h - 12, body);
                c.FillRect(x + 6, y + 3, w - 14, 4, body);
                c.FillRect(x + 6, y + 3, w - 18, 2, light);
                c.FillRect(x + 4, y + 6, 5, 3, light);
                c.FillRect(cx - 6, y + 8, 2, 2, eye);
                c.FillRect(cx + 4, y + 8, 2, 2, eye);
                c.FillRect(cx - 2, y + 11, 4, 1, dark);
                int hx = R((float)Math.Sin(time * 2.4f) * 2f);
                c.FillRect(x + 6 + hx, y + h - 4, 4, 3, light);
                c.FillRect(x + w - 11 + hx, y + h - 4, 4, 3, light);
                c.FillRect(cx - 2 + hx, y + h - 5, 4, 4, light);
                if (e.Mode == "tell" && Math.Floor(time * 14f) % 2 == 0)
                {
                    c.FillRect(cx - 7, y + h + 1, 2, 3, Hex("#bfe8ff"));
                    c.FillRect(cx + 5, y + h + 1, 2, 3, Hex("#bfe8ff"));
                }
            }
        }

        private void DrawIceBeam(PixelCanvas c, EnemyState e, float time, bool ceiling)
        {
            Aabb box;
            string slot;
            if (!e.TryGetBeamBox(ceiling, out box, out slot)) return;
            int bx = R(box.x), by = R(box.y), bw = R(box.w), bh = R(box.h);
            c.FillRect(bx, by - 2, bw, bh + 4, PixelCanvas.Rgba(111, 200, 248, 89));
            c.FillRect(bx, by, bw, bh, Hex("#6fc8f8"));
            c.FillRect(bx, by + bh / 2 - 1, bw, 3, Hex("#eafcff"));
            int wob = R((float)Math.Sin(time * 30f) * 3f);
            for (int sx = bx + 4; sx < bx + bw - 4; sx += 14)
            {
                c.FillRect(sx + wob, by + 2, 5, 2, sparkCore);
            }
        }

        private void DrawEnemyShots(PixelCanvas c, List<EnemyProjectile> shots, float time)
        {
            if (shots == null) return;
            for (int i = 0; i < shots.Count; i++)
            {
                EnemyProjectile s = shots[i];
                int x = R(s.x);
                int y = R(s.y);
                int w = R(s.w);
                int h = R(s.h);
                int cx = R(s.x + s.w / 2f);
                int cy = R(s.y + s.h / 2f);
                if (s.style == "trash" || s.style == "can" || s.style == "steam" || s.style == "gas" ||
                    s.style == "light" || s.style == "neon" || s.style == "drone" || s.style == "sludge")
                {
                    UrbanArt.DrawEnemyShot(c, s.style, x, y, Math.Max(1, w), Math.Max(1, h), s.vx, s.vy, time);
                    continue;
                }
                if (s.style == "fire")
                {
                    int f = (int)Math.Floor(time * 12f) % 2;
                    c.FillRect(x, y + h - 3, w, 3, Hex("#ff7a2e"));
                    c.FillRect(x + 1, y + 1 + f, 3, 3, Hex("#ffd45e"));
                    c.FillRect(x + w / 2 - 1, y + (f != 0 ? 2 : 0), 3, 4, Hex("#ffd45e"));
                    c.FillRect(x + w - 4, y + 2 - f, 3, 3, Hex("#ffd45e"));
                    c.FillRect(x + w / 2, y + 2, 1, 2, Hex("#fff5c8"));
                    continue;
                }
                if (s.style == "lava")
                {
                    int f = (int)Math.Floor(time * 6f) % 2;
                    c.FillRect(x, y + h - 4, w, 4, Hex("#ff7a2e"));
                    c.FillRect(x + 2, y + 1 + f, 3, 3, Hex("#ffd45e"));
                    c.FillRect(cx, y + (f != 0 ? 0 : 1), 3, 3, Hex("#ffd45e"));
                    c.FillRect(x + w - 5, y + 2 - f, 3, 2, Hex("#ffd45e"));
                    continue;
                }
                if (s.style == "snowball")
                {
                    int rad = Math.Max(3, R(w / 2f));
                    c.CircleStep(cx, cy, rad, Hex("#9db6cc"), 2);
                    c.CircleStep(cx, cy - 1, Math.Max(2, rad - 1), Hex("#f4f9fd"), 2);
                    c.FillRect(cx - 2, cy - 3, 2, 2, sparkCore);
                    if (w >= 11)
                    {
                        int ph = (int)Math.Floor(time * 12f) % 2;
                        c.FillRect(cx - 3 + ph * 4, cy + 2, 2, 2, Hex("#9db6cc"));
                    }
                    continue;
                }
                if (s.style == "shard")
                {
                    int dxs = s.vx >= 0f ? 1 : -1;
                    int dys = s.vy >= 0f ? 1 : -1;
                    c.FillRect(cx - 2, cy - 2, 4, 4, Hex("#2c6fa8"));
                    c.FillRect(cx - 1, cy - 1, 2, 2, Hex("#7fd0ff"));
                    c.FillRect(cx - 2 - dxs * 3, cy - 2 - dys * 2, 2, 2, Hex("#2c6fa8"));
                    c.FillRect(cx + 1 + dxs * 2, cy + dys * 2, 2, 2, Hex("#2c6fa8"));
                    c.FillRect(cx, cy, 1, 1, Hex("#eafcff"));
                    continue;
                }
                if (s.style == "icicle")
                {
                    c.FillRect(x + 1, y, Math.Max(1, w - 2), R(h * 0.55f), Hex("#3a78b0"));
                    c.FillRect(x + 2, y + R(h * 0.55f), Math.Max(1, w - 4), R(h * 0.3f), Hex("#3a78b0"));
                    c.FillRect(cx - 1, y + R(h * 0.85f), 2, Math.Max(2, R(h * 0.15f)), Hex("#3a78b0"));
                    c.FillRect(x + 2, y + 1, Math.Max(1, w - 5), R(h * 0.5f), Hex("#7fc4ee"));
                    c.FillRect(x + 2, y + 1, 2, R(h * 0.55f), Hex("#eafcff"));
                    continue;
                }
                if (s.style == "feather")
                {
                    c.FillRect(cx - 1, cy - 6, 2, 12, Hex("#7d9ab8"));
                    c.FillRect(cx - 3, cy - 5, 6, 8, Hex("#eaf6ff"));
                    c.FillRect(cx - 2, cy + 3, 4, 3, Hex("#eaf6ff"));
                    c.FillRect(cx - 1, cy - 4, 2, 5, sparkCore);
                    c.FillRect(cx - 3, cy - 2, 2, 2, Hex("#4a90d9"));
                    continue;
                }
                if (s.style == "hail")
                {
                    c.FillRect(cx - 3, cy - 2, 6, 4, Hex("#4a90d9"));
                    c.FillRect(cx - 2, cy - 3, 4, 6, Hex("#4a90d9"));
                    c.FillRect(cx - 2, cy - 2, 4, 3, Hex("#bfe8ff"));
                    c.FillRect(cx - 1, cy - 2, 2, 2, sparkCore);
                    continue;
                }
                if (s.style == "needle")
                {
                    int vx = s.vx >= 0f ? 1 : -1;
                    c.FillRect(cx - 3, cy - 1, 6, 2, cactus);
                    c.FillRect(cx + vx * 3 - 1, cy - 1, 2, 2, cactus);
                    c.FillRect(cx + vx * 4 - 1, cy, 2, 1, sparkCore);
                    continue;
                }
                if (s.style == "rock")
                {
                    c.FillRect(x + 1, y + 1, w - 2, R(s.h) - 2, bossStone);
                    c.FillRect(x + 2, y + 1, w - 5, 2, bossStoneLight);
                    c.FillRect(x + w - 3, y + 4, 2, 3, bossStoneDark);
                    continue;
                }
                Color32 shotBody = enemyShot;
                Color32 shotCore = enemyShotCore;
                if (s.style == "tar") { shotBody = Hex("#2a1a2e"); shotCore = Hex("#b08a9e"); }
                else if (s.style == "glow") { shotBody = Hex("#39c8ff"); shotCore = Hex("#ffffff"); }
                else if (s.style == "sand") { shotBody = Hex("#d9b06a"); shotCore = Hex("#fff0c0"); }
                else if (s.style == "dust") { shotBody = Hex("#9a8a6a"); shotCore = Hex("#ffe2a0"); }
                else if (s.style == "ember") { shotBody = Hex("#ff7a2e"); shotCore = Hex("#fff5c8"); }
                else if (s.style == "fireball") { shotBody = Hex("#ff7a2e"); shotCore = Hex("#fff5c8"); }
                c.CircleStep(cx, cy, Math.Max(3, R(w / 2f) + 1), shotBody, 2);
                c.FillRect(cx - 1, cy - 1, 2, 2, shotCore);
            }
        }

        // ---------- shots (per-bear weapon shapes) ----------

        private void DrawShots(PixelCanvas c, SliceSimulation sim)
        {
            List<Shot> shots = sim.Weapon.shots;
            if (shots == null) return;
            CharacterDef ch = sim.ActiveCharacter ?? kanu;
            CharacterColors cc = ch != null ? ch.colors : null;
            Color32 p = Hex(cc != null ? cc.primary : "#39e6ff");
            Color32 l = Hex(cc != null ? cc.light : "#d6fbff");
            Color32 d = Hex(cc != null ? cc.dark : "#1b7f9e");
            Color32 core = Hex(cc != null ? cc.core : "#ffffff");
            Color32 gold = Hex(cc != null ? cc.gold : "#ffe14a");
            for (int i = 0; i < shots.Count; i++)
            {
                DrawShapedShot(c, shots[i], p, l, d, core, gold);
            }
        }

        private void DrawShapedShot(PixelCanvas c, Shot s, Color32 prim, Color32 light, Color32 dark, Color32 core, Color32 gold)
        {
            int iw = Math.Max(2, R(s.w));
            int ih = Math.Max(2, R(s.h));
            int cx = R(s.x + s.w / 2f);
            int cy = R(s.y + s.h / 2f);
            int pulse = ((int)Math.Floor(s.age * 30f + s.id)) % 2;
            c.FillRect(R(s.x) - 2, R(s.y) - 2, iw + 4, ih + 4, WithAlpha(prim, 50));
            int sx = s.ax >= 0f ? 1 : -1;
            int sy = s.ay >= 0f ? 1 : -1;
            if (s.suffix == "forward")
            {
                int x0 = R(s.x);
                c.FillRect(x0, cy - ih / 2, iw, ih, prim);
                c.FillRect(x0 + 1, cy - Math.Max(1, ih / 2 - 1), Math.Max(1, iw - 2), Math.Max(1, ih - 2), light);
                c.FillRect(x0 + 2, cy - 1, Math.Max(1, iw - 4), 2, core);
                c.FillRect(x0 + (sx > 0 ? 0 : iw - 3), cy - ih / 2 - 2, 3, ih + 4, dark);
            }
            else if (s.suffix == "up")
            {
                int y0 = R(s.y);
                c.FillRect(cx - iw / 2, y0, iw, ih, prim);
                c.FillRect(cx - Math.Max(1, iw / 2 - 1), y0 + 1, Math.Max(1, iw - 2), Math.Max(1, ih - 2), light);
                c.FillRect(cx - 1, y0 + 2, 2, Math.Max(1, ih - 4), core);
                c.FillRect(cx - iw / 2 - 2, y0 + (sy > 0 ? 0 : ih - 3), iw + 4, 3, dark);
            }
            else
            {
                int block = 3 + s.level * 2;
                float len = Math.Max(iw, ih);
                float half = len / 2f - block / 2f;
                int steps = Math.Max(2, (int)Math.Ceiling(len / 2f));
                for (int i = 0; i <= steps; i++)
                {
                    float u = -half + (2f * half) * (i / (float)steps);
                    int jitter = (((i + pulse) % 2) == 0 ? -1 : 1) * Math.Max(1, s.level);
                    int bx = R(cx + sx * u - sy * jitter) - block / 2;
                    int by = R(cy + sy * u + sx * jitter) - block / 2;
                    c.FillRect(bx, by, block, block, prim);
                    c.FillRect(bx + 1, by + 1, Math.Max(1, block - 2), Math.Max(1, block - 2), light);
                }
                c.FillRect(cx - 1, cy - 1, 3, 3, core);
            }
            if (s.shape == "flame")
            {
                int tx = cx - sx * (iw / 2 + 3);
                int ty = cy + (pulse == 0 ? -2 : 2);
                c.FillRect(tx - 1, ty - 1, 3, 3, gold);
                c.FillRect(tx - sx * 3, cy + (pulse == 0 ? 2 : -2), 2, 2, gold);
            }
            else if (s.shape == "crystal")
            {
                c.FillRect(cx - 2, cy - 2, 4, 4, core);
                int dx = s.suffix == "up" ? 0 : sx;
                int dy = s.suffix == "up" ? sy : 0;
                c.FillRect(cx + dx * (iw / 2 + 1) - 1, cy + dy * (ih / 2 + 1) - 1, 2, 2, light);
            }
            else if (s.shape == "seed")
            {
                c.CircleStep(cx, cy, 2, gold, 1);
                c.FillRect(cx - 1, cy - 1, 2, 2, light);
            }
        }

        private void DrawBoltShot(PixelCanvas c, Shot s)
        {
            int iw = R(s.w);
            int ih = R(s.h);
            int cx = R(s.x + s.w / 2f);
            int cy = R(s.y + s.h / 2f);
            int level = s.level;
            int thick = 2 + level * 2;
            int pulse = ((int)Math.Floor(s.age * 30f + s.id)) % 2;

            c.FillRect(R(s.x) - 2, R(s.y) - 2, iw + 4, ih + 4, shotHalo);

            if (s.suffix == "forward")
            {
                int x0 = R(s.x);
                c.FillRect(x0, cy - (thick + 1) / 2, iw, thick, sparkGold);
                for (int i = 0; i < iw - 2; i += 4)
                {
                    int off = ((i / 4 + pulse) % 2 == 0) ? -3 : 2;
                    c.FillRect(x0 + i, cy + off, 3, 2, spark);
                }
                c.FillRect(x0 + 2, cy - Math.Max(1, thick / 2 - 1), iw - 4, Math.Max(2, thick - 2), sparkCore);
                if (level > 0)
                {
                    c.FillRect(x0 + 4, cy - (thick + 1) / 2 - 3, Math.Max(4, iw - 12), 2, spark);
                    c.FillRect(x0 + 8, cy + (thick + 1) / 2 + 1, Math.Max(4, iw - 16), 2, spark);
                }
                if (level == 2)
                {
                    c.FillRect(x0 - 3, cy - 1, 4, 2, sparkGold);
                }
            }
            else if (s.suffix == "up")
            {
                int y0 = R(s.y);
                c.FillRect(cx - (thick + 1) / 2, y0, thick, ih, sparkGold);
                for (int i = 2; i < ih - 2; i += 4)
                {
                    int off = ((i / 4 + pulse) % 2 == 0) ? -3 : 2;
                    c.FillRect(cx + off, y0 + i, 2, 3, spark);
                }
                c.FillRect(cx - Math.Max(1, thick / 2 - 1), y0 + 2, Math.Max(2, thick - 2), ih - 4, sparkCore);
                if (level > 0)
                {
                    c.FillRect(cx - (thick + 1) / 2 - 3, y0 + 8, 2, Math.Max(4, ih - 16), spark);
                    c.FillRect(cx + (thick + 1) / 2 + 1, y0 + 5, 2, Math.Max(3, ih - 18), spark);
                }
                if (level == 2)
                {
                    c.FillRect(cx - 1, y0 + ih - 2, 2, 4, sparkGold);
                }
            }
            else
            {
                int len = Math.Max(iw, ih);
                int signX = s.ax >= 0f ? 1 : -1;
                int signY = s.ay >= 0f ? 1 : -1;
                int block = 3 + level * 2;
                float half = len / 2f - block / 2f;
                int steps = Math.Max(2, (int)Math.Ceiling(len / 2f));
                for (int i = 0; i <= steps; i++)
                {
                    float u = -half + (2f * half) * (i / (float)steps);
                    int jitter = (((i + pulse) % 2) == 0 ? -1 : 1) * (level > 0 ? 2 : 1);
                    int bx = R(cx + signX * u - signY * jitter) - block / 2;
                    int by = R(cy + signY * u + signX * jitter) - block / 2;
                    c.FillRect(bx, by, block, block, spark);
                    if (block > 3)
                    {
                        c.FillRect(bx + 1, by + 1, block - 2, block - 2, sparkGold);
                    }
                    int coreSize = Math.Max(1, block - 4);
                    c.FillRect(bx + (block - coreSize) / 2, by + (block - coreSize) / 2, coreSize, coreSize, sparkCore);
                }
                c.FillRect(R(cx + signX * (half + 1f)) - 1, R(cy + signY * (half + 1f)) - 1, 3, 3, sparkCore);
            }
        }

        // ---------- player ----------

        private void DrawPlayer(PixelCanvas c, PlayerState p, CharacterDef ch, ShieldState shield)
        {
            // A latched wall slide keeps the wall side's sheet and anchor even
            // when the bear turns to aim, so the sprite stays lined up with the wall.
            int dirSign = p.wallSliding && p.wallSlideDir != 0 ? p.wallSlideDir : p.facing;
            string dir = dirSign >= 0 ? "east" : "west";
            SpriteSheet sheet = art.Get(dir, p.anim);
            if (sheet == null) return;
            AnimEntry meta = animations.Get(p.anim);
            int frame = p.CurrentFrame();
            float anchorX = meta != null
                ? (dirSign >= 0 ? meta.anchorX : meta.anchorXWest)
                : settings.sprite.defaultAnchorX;
            int centerX = R(p.CenterX);
            int drawX = R(centerX - anchorX);
            int drawY = R(p.y + p.h - settings.sprite.footLine);
            int size = (int)settings.sprite.cell;

            if (p.onGround)
            {
                c.FillRect(centerX - 9, R(p.y + p.h) - 2, 18, 2, playerShadow);
            }

            if (shield != null && (shield.active || shield.breakFlash > 0f))
            {
                DrawShieldAura(c, p, shield, ch);
            }

            // Invincibility flashes Kanu by hiding the sprite on alternating steps.
            float flashEvery = settings.player.hurt.flashSeconds;
            if (p.invincibleTimer > 0f && flashEvery > 0f && (int)Math.Floor(p.invincibleTimer / flashEvery) % 2 == 0) return;

            c.BlitTopDown(sheet.pixels, sheet.width, sheet.height, frame * size, 0, size, size, drawX, drawY);
        }

        // Power-specific shield ring, ported from power-art.js drawPowerShield.
        private void DrawShieldAura(PixelCanvas c, PlayerState p, ShieldState shield, CharacterDef ch)
        {
            CharacterColors cc = ch != null ? ch.colors : null;
            Color32 prim = Hex(cc != null && !string.IsNullOrEmpty(cc.primary) ? cc.primary : "#39e6ff");
            Color32 light = Hex(cc != null && !string.IsNullOrEmpty(cc.light) ? cc.light : "#d6fbff");
            Color32 dark = Hex(cc != null && !string.IsNullOrEmpty(cc.dark) ? cc.dark : "#1b7f9e");
            Color32 core = Hex(cc != null && !string.IsNullOrEmpty(cc.core) ? cc.core : "#ffffff");
            Color32 gold = Hex(cc != null && !string.IsNullOrEmpty(cc.gold) ? cc.gold : "#ffe14a");
            string type = ch != null && !string.IsNullOrEmpty(ch.shieldType) ? ch.shieldType : shield.shieldType;
            if (string.IsNullOrEmpty(type)) type = "lightning";
            int cx = R(p.CenterX);
            int cy = R(p.y + p.h / 2f);
            int r = R(Math.Max(10f, shield.Radius));
            float t = shield.pulseTime;
            if (shield.active)
            {
                c.CircleStep(cx, cy, r + 1, WithAlpha(prim, type == "fire" ? 31 : 28), 3);
                if (type == "lightning")
                {
                    for (int i = 0; i < 12; i++)
                    {
                        float a = i / 12f * (float)Math.PI * 2f + t * 3.2f;
                        int jitter = ((i * 7 + (int)Math.Floor(t * 18f)) % 3 - 1) * 2;
                        float rr = r - 1 + jitter;
                        int x = R(cx + (float)Math.Cos(a) * rr);
                        int y = R(cy + (float)Math.Sin(a) * rr);
                        Color32 col = i % 3 == 0 ? gold : prim;
                        c.FillRect(x - 1, y - 1, 3, 3, col);
                        if (i % 2 == 0) c.FillRect(x, y, 2, 2, core);
                    }
                    for (int k = 0; k < 3; k++)
                    {
                        float a = t * 5f + k * 2.1f;
                        int ax = R(cx + (float)Math.Cos(a) * (r - 5));
                        int ay = R(cy + (float)Math.Sin(a) * (r - 5));
                        c.FillRect(ax - 2, ay, 2, 2, gold);
                        c.FillRect(ax, ay - 2, 2, 2, gold);
                        c.FillRect(ax, ay + 2, 2, 2, gold);
                    }
                }
                else if (type == "fire")
                {
                    for (int i = 0; i < 12; i++)
                    {
                        float a = i / 12f * (float)Math.PI * 2f + t * 2.4f;
                        int flick = (int)Math.Floor(t * 16f) + i & 1;
                        float rr = r - 1 + flick * 2;
                        int x = R(cx + (float)Math.Cos(a) * rr);
                        int y = R(cy + (float)Math.Sin(a) * rr);
                        c.FillRect(x - 1, y - 2, 3, 3, prim);
                        c.FillRect(x, y - 1, 2, 3, i % 2 == 0 ? gold : light);
                        c.FillRect(x, y - 4 - flick * 2, 2, 2, gold);
                    }
                    for (int k = 0; k < 4; k++)
                    {
                        float a = t * 4f + k * 1.57f;
                        c.FillRect(R(cx + (float)Math.Cos(a) * (r - 6)), R(cy + (float)Math.Sin(a) * (r - 6)) - 1, 2, 2, light);
                    }
                }
                else if (type == "ice")
                {
                    for (int i = 0; i < 12; i++)
                    {
                        float a = i / 12f * (float)Math.PI * 2f + t * 1.5f;
                        int x = R(cx + (float)Math.Cos(a) * (r - 1));
                        int y = R(cy + (float)Math.Sin(a) * (r - 1));
                        c.FillRect(x - 1, y - 2, 2, 5, i % 3 == 0 ? core : prim);
                        c.FillRect(x - 2, y - 1, 5, 2, i % 3 == 0 ? core : prim);
                        c.FillRect(x - 1, y - 1, 2, 2, light);
                        if (i % 4 == 0) c.FillRect(x - 3, y, 3, 2, gold);
                    }
                    for (int k = 0; k < 3; k++)
                    {
                        float a = t * 3f + k * 2.4f;
                        int px = R(cx + (float)Math.Cos(a) * (r - 6));
                        int py = R(cy + (float)Math.Sin(a) * (r - 6));
                        c.FillRect(px - 1, py, 3, 1, core);
                        c.FillRect(px, py - 1, 1, 3, core);
                    }
                }
                else
                {
                    for (int i = 0; i < 12; i++)
                    {
                        float a = i / 12f * (float)Math.PI * 2f + t * 2.1f;
                        float rr = r - 1 + ((i % 2) != 0 ? -1 : 1);
                        int x = R(cx + (float)Math.Cos(a) * rr);
                        int y = R(cy + (float)Math.Sin(a) * rr);
                        c.FillRect(x - 2, y - 1, 4, 3, dark);
                        c.FillRect(x - 1, y - 1, 3, 3, i % 3 == 0 ? gold : prim);
                        c.FillRect(x, y, 2, 2, light);
                        if (i % 3 == 0) c.FillRect(x + 1, y - 3, 2, 2, gold);
                    }
                    for (int k = 0; k < 3; k++)
                    {
                        float a = t * 2.7f + k * 2.1f;
                        c.FillRect(R(cx + (float)Math.Cos(a) * (r - 6)), R(cy + (float)Math.Sin(a) * (r - 6)), 2, 2, light);
                    }
                }
                if (shield.blockFlash > 0f)
                {
                    int br = r + 3;
                    for (int i = 0; i < 8; i++)
                    {
                        float a = i * (float)Math.PI / 4f + 0.3f;
                        c.FillRect(R(cx + (float)Math.Cos(a) * br) - 1, R(cy + (float)Math.Sin(a) * br) - 1, 3, 3, core);
                    }
                }
            }
            if (shield.breakFlash > 0f)
            {
                float cfgTime = settings.shield != null && settings.shield.breakFlashSeconds > 0f ? settings.shield.breakFlashSeconds : 1f;
                float k = 1f - Math.Min(1f, shield.breakFlash / cfgTime);
                int br = r + R(k * 14f);
                for (int i = 0; i < 10; i++)
                {
                    float a = i * (float)Math.PI / 5f + k * 2f;
                    if (i % 2 == 0) c.FillRect(R(cx + (float)Math.Cos(a) * br) - 1, R(cy + (float)Math.Sin(a) * br) - 1, 3, 3, gold);
                }
                c.FillRect(cx - 1, cy - r - 4, 2, 8, core);
                c.FillRect(cx - r - 4, cy - 1, 8, 2, core);
            }
        }

        // Frozen, held, slowed, and burning visuals from test-renderer.js.
        private void DrawStatusOverlay(PixelCanvas c, float fx, float fy, float fw, float fh,
            float frozenTimer, float holdTimer, float slowTimer, float burnTimer, float time)
        {
            int x = R(fx), y = R(fy), w = Math.Max(1, R(fw)), h = Math.Max(1, R(fh));
            int cx = x + w / 2;
            int cy = y + h / 2;
            bool frozen = frozenTimer > 0f;
            bool held = holdTimer > 0f;
            bool slowed = slowTimer > 0f && !frozen;
            bool burning = burnTimer > 0f;
            if (frozen)
            {
                c.FillRect(x, y, w, h, PixelCanvas.Rgba(127, 216, 255, 87));
                Color32 iceEdge = PixelCanvas.Rgba(234, 252, 255, 230);
                c.FillRect(x - 1, y - 1, w + 2, 2, iceEdge);
                c.FillRect(x - 1, y + h - 1, w + 2, 2, iceEdge);
                c.FillRect(x - 1, y, 2, h, iceEdge);
                c.FillRect(x + w - 1, y, 2, h, iceEdge);
                int[] ox = { x - 3, x + w - 2, x - 3, x + w - 2 };
                int[] oy = { y - 3, y - 3, y + h - 2, y + h - 2 };
                for (int i = 0; i < 4; i++)
                {
                    c.FillRect(ox[i], oy[i], 5, 5, Hex("#7fd8ff"));
                    c.FillRect(ox[i] + 1, oy[i] + 1, 2, 2, gemWhite);
                }
                int bob = R((float)Math.Sin(time * 5f + cx) * 1.5f);
                c.FillRect(cx - 2, y - 13 + bob, 4, 7, Hex("#7fd8ff"));
                c.FillRect(cx - 1, y - 16 + bob, 2, 12, Hex("#7fd8ff"));
                c.FillRect(cx - 1, y - 13 + bob, 1, 4, gemWhite);
            }
            if (held)
            {
                Color32 vine = Hex("#2c6e3d");
                Color32 leaf = Hex("#6fd85a");
                Color32 leafLight = Hex("#e4ffb8");
                for (int vy = y + 5; vy < y + h - 2; vy += 8)
                {
                    c.FillRect(x - 2, vy, w + 4, 3, vine);
                    for (int vx = x; vx < x + w; vx += 7)
                    {
                        c.FillRect(vx, vy, 4, 2, leaf);
                        c.FillRect(x - 4, vy - 1, 3, 2, leaf);
                        c.FillRect(x + w + 1, vy + 1, 3, 2, leaf);
                        int off = (int)Math.Floor(time * 8f);
                        if (vx == x) c.FillRect(x + 2 + (((vy + off) % 5) + 5) % 5, vy - 2, 3, 2, leafLight);
                    }
                }
                int bob = R((float)Math.Sin(time * 4f + cx) * 1.5f);
                c.FillRect(cx - 1, y - 12 + bob, 3, 4, Hex("#ffe66b"));
                c.FillRect(cx + 2, y - 13 + bob, 2, 2, Hex("#ffe66b"));
            }
            if (slowed)
            {
                c.FillRect(x, y, w, h, PixelCanvas.Rgba(127, 216, 255, 56));
                for (int i = 0; i < 3; i++)
                {
                    float a = time * 2.4f + i * 2.09f;
                    c.FillRect(R(cx + (float)Math.Cos(a) * (w / 2f + 5f)), R(cy + (float)Math.Sin(a) * (h / 2f + 4f)), 2, 2, Hex("#dff8ff"));
                }
            }
            if (burning)
            {
                c.FillRect(x, y, w, h, PixelCanvas.Rgba(255, 122, 46, 41));
                float t0 = time * 16f + cx;
                for (int i = 0; i < 4; i++)
                {
                    int flameX = x + 4 + i * Math.Max(5, w / 5);
                    int flameH = 4 + R(Math.Abs((float)Math.Sin(t0 + i * 1.4f)) * 4f);
                    c.FillRect(flameX, y - flameH, 3, flameH, Hex("#ff7a2e"));
                    c.FillRect(flameX + 1, y - Math.Max(2, flameH - 2), 1, Math.Max(1, flameH - 2), Hex("#ffe14a"));
                }
            }
        }

        // Cinder ground fire from power-art.js drawGroundFires.
        private void DrawGroundFires(PixelCanvas c, SliceSimulation sim)
        {
            List<GroundFire> fires = sim.Weapon.groundFires;
            if (fires == null) return;
            for (int fi = 0; fi < fires.Count; fi++)
            {
                GroundFire f = fires[fi];
                int x = R(f.x), y = R(f.y), w = Math.Max(1, R(f.w)), h = Math.Max(1, R(f.h));
                float lifeK = Math.Max(0f, Math.Min(1f, f.age / Math.Max(0.01f, f.life)));
                float fade = lifeK > 0.75f ? (1f - lifeK) / 0.25f : 1f;
                float t = sim.Time * 14f + f.id;
                c.FillRect(x - 3, y - 4, w + 6, h + 6, PixelCanvas.Rgba(255, 122, 46, R(0.2f * fade * 255f)));
                c.FillRect(x, y + h - 3, w, 3, WithAlpha(Hex("#9c2a1a"), R(fade * 255f)));
                for (int i = 0; i < w; i += 4)
                {
                    int hi = 2 + R(Math.Abs((float)Math.Sin(t + i * 0.9f)) * (h - 1));
                    c.FillRect(x + i, y + h - hi, 3, hi, WithAlpha(Hex("#ff7a2e"), R(fade * 255f)));
                    c.FillRect(x + i + 1, y + h - Math.Max(2, hi - 2), 1, Math.Max(1, hi - 3), WithAlpha(Hex("#ffe14a"), R(fade * 255f)));
                    if (((int)(i / 4f + Math.Floor(t)) % 3) == 0)
                    {
                        c.FillRect(x + i + 1, y + h - hi - 3, 2, 2, WithAlpha(Hex("#fff5c8"), R(fade * 255f)));
                    }
                }
            }
        }

        // Posey vine and Lumi ice impact bursts from power-art.js.
        private void DrawImpactBursts(PixelCanvas c, SliceSimulation sim)
        {
            List<ImpactBurst> bursts = sim.Weapon.impactBursts;
            if (bursts == null) return;
            for (int bi = 0; bi < bursts.Count; bi++)
            {
                ImpactBurst burst = bursts[bi];
                float k = Math.Max(0f, Math.Min(1f, burst.age / Math.Max(0.01f, burst.life)));
                int cx = R(burst.x), cy = R(burst.y);
                int radius = Math.Max(4, R(burst.radius * (0.55f + k * 0.65f)));
                CharacterDef ch = sim.ActiveCharacter;
                CharacterColors cc = ch != null && ch.id == burst.ownerId ? ch.colors : null;
                Color32 prim, light, dark, core, gold;
                if (burst.type == "vines")
                {
                    prim = cc != null && !string.IsNullOrEmpty(cc.primary) ? Hex(cc.primary) : Hex("#6fd85a");
                    light = cc != null && !string.IsNullOrEmpty(cc.light) ? Hex(cc.light) : Hex("#e4ffb8");
                    dark = cc != null && !string.IsNullOrEmpty(cc.dark) ? Hex(cc.dark) : Hex("#2c6e3d");
                    core = cc != null && !string.IsNullOrEmpty(cc.core) ? Hex(cc.core) : gemWhite;
                    gold = cc != null && !string.IsNullOrEmpty(cc.gold) ? Hex(cc.gold) : sparkGold;
                }
                else
                {
                    prim = cc != null && !string.IsNullOrEmpty(cc.primary) ? Hex(cc.primary) : Hex("#7fd8ff");
                    light = cc != null && !string.IsNullOrEmpty(cc.light) ? Hex(cc.light) : Hex("#eafcff");
                    dark = cc != null && !string.IsNullOrEmpty(cc.dark) ? Hex(cc.dark) : Hex("#27578a");
                    core = cc != null && !string.IsNullOrEmpty(cc.core) ? Hex(cc.core) : gemWhite;
                    gold = cc != null && !string.IsNullOrEmpty(cc.gold) ? Hex(cc.gold) : sparkGold;
                }
                int alpha = R(Math.Max(0f, 1f - k) * 255f);
                if (burst.type == "vines")
                {
                    for (int i = 0; i < 8; i++)
                    {
                        float a = i / 8f * (float)Math.PI * 2f + 0.35f;
                        int len = radius + (((i + (int)Math.Floor(sim.Time * 30f)) % 2) != 0 ? 3 : 0);
                        c.FillRect(R(cx + (float)Math.Cos(a) * (len - 3)), R(cy + (float)Math.Sin(a) * (len - 3)), 4, 3, WithAlpha(dark, alpha));
                        c.FillRect(R(cx + (float)Math.Cos(a) * len), R(cy + (float)Math.Sin(a) * len) - 1, 2, 2, WithAlpha(i % 2 == 0 ? prim : gold, alpha));
                        c.FillRect(R(cx + (float)Math.Cos(a + 0.12f) * (len + 3)), R(cy + (float)Math.Sin(a + 0.12f) * (len + 3)), 2, 2, WithAlpha(light, alpha));
                    }
                    c.FillRect(cx - 2, cy - 2, 4, 4, WithAlpha(light, alpha));
                }
                else
                {
                    for (int i = 0; i < 8; i++)
                    {
                        float a = i / 8f * (float)Math.PI * 2f + 0.2f;
                        int len = radius + (i % 3) * 2;
                        c.FillRect(R(cx + (float)Math.Cos(a) * len) - 1, R(cy + (float)Math.Sin(a) * len) - 2, 2, 4, WithAlpha(i % 2 == 0 ? core : prim, alpha));
                        c.FillRect(R(cx + (float)Math.Cos(a) * (len - 4)), R(cy + (float)Math.Sin(a) * (len - 4)), 2, 2, WithAlpha(light, alpha));
                    }
                    c.FillRect(cx - 2, cy - 2, 4, 4, WithAlpha(core, alpha));
                }
            }
        }

        // ---------- HUD (src/render/hud.js layout) ----------

        private void DrawHud(PixelCanvas c, SliceSimulation sim)
        {
            PlayerState player = sim.Player;
            WeaponState weapon = sim.Weapon;

            c.FillRect(HudX, HudY, HudW, HudH, panel);
            c.StrokeRect(HudX, HudY, HudW, HudH, border);

            float hpFrac = player.maxHealth > 0f ? player.health / player.maxHealth : 0f;
            DrawHudRow(c, "HP", 14, 7, hpFrac, hpFrac > 0.3f ? health : healthLow, text);

            // Weapon energy: one segment per full bar (20 energy each).
            int weSegments = Math.Max(1, weapon.energySegments);
            int weBarEnergy = weapon.barEnergy;
            const int weGap = 2;
            int weSegW = Math.Max(4, (BarW - weGap * (weSegments - 1)) / weSegments);
            CharacterDef activeChar = sim.ActiveCharacter ?? kanu;
            CharacterColors charColors = activeChar != null ? activeChar.colors : null;
            Color32 charPrimary = Hex(charColors != null ? charColors.primary : "#39e6ff");
            Color32 charLight = Hex(charColors != null ? charColors.light : "#d6fbff");
            Color32 charDark = Hex(charColors != null ? charColors.dark : "#1b7f9e");
            bool blinkLow = weapon.emptyFlash > 0f && ((int)Math.Floor(weapon.emptyFlash * 24f)) % 2 == 0;
            Color32 weColor = (blinkLow || weapon.energy <= 0) ? energyLow : charPrimary;

            font.Draw(c, "WE", LabelX, 24, text);
            for (int i = 0; i < weSegments; i++)
            {
                int sx = BarX + i * (weSegW + weGap);
                c.FillRect(sx - 1, 24, weSegW + 2, 8, trackEdge);
                c.FillRect(sx, 25, weSegW, 6, track);
                float frac = Math.Max(0f, Math.Min(1f, (weapon.energy - i * weBarEnergy) / (float)weBarEnergy));
                int fill = R(frac * weSegW);
                if (fill > 0)
                {
                    c.FillRect(sx, 25, fill, 6, weColor);
                }
            }

            // Shield meter and hit pips from the live shield state.
            bool brokenShield = sim.Shield.brokenTimer > 0f;
            Color32 shColor = brokenShield ? broken : primaryGold;
            DrawHudRow(c, "SH", 36, 5, Math.Max(0f, Math.Min(1f, sim.Shield.meter)), shColor, text);
            int maxPips = sim.Shield.MaxHits;
            const int pipGap = 1;
            int pipW = Math.Max(1, Math.Min(4, (22 - (maxPips - 1) * pipGap) / maxPips));
            int pipsX = BarX + BarW + 5;
            int pipsLit = brokenShield ? 0 : (sim.Shield.active ? sim.Shield.hitsLeft : sim.Shield.MaxHits);
            for (int i = 0; i < maxPips; i++)
            {
                int px = pipsX + i * (pipW + pipGap);
                c.FillRect(px - 1, 35, pipW + 2, 7, trackEdge);
                c.FillRect(px, 36, pipW, 5, i < pipsLit ? primaryGold : track);
            }

            // Charge bar with the level 1 tick mark.
            float c1 = settings.weapon.chargeSeconds.level1;
            float c2 = settings.weapon.chargeSeconds.level2;
            float chgFrac = 0f;
            Color32 chgColor = charPrimary;
            if (weapon.charging)
            {
                chgFrac = Math.Min(1f, c2 > 0f ? weapon.chargeTime / c2 : 1f);
                if (weapon.chargeLevel >= 2) chgColor = charLight;
                else if (weapon.chargeLevel >= 1) chgColor = primaryGold;
            }
            DrawHudRow(c, "CHG", 47, 4, chgFrac, chgColor, weapon.charging ? primaryGold : dim);
            if (c1 > 0f && c2 > c1)
            {
                int tickX = BarX + R(BarW * (c1 / c2));
                c.FillRect(tickX, 46, 1, 6, trackEdge);
            }

            // Lives badge at the top right of the panel.
            int lives = player.lives;
            int heartX = HudX + HudW - 26;
            int heartY = 15;
            Color32 heartColor = lives > 1 ? sparkGold : healthLow;
            c.FillRect(heartX, heartY, 3, 2, heartColor);
            c.FillRect(heartX + 4, heartY, 3, 2, heartColor);
            c.FillRect(heartX, heartY + 2, 7, 3, heartColor);
            c.FillRect(heartX + 1, heartY + 5, 5, 2, heartColor);
            c.FillRect(heartX + 2, heartY + 7, 3, 2, heartColor);
            c.FillRect(heartX + 1, heartY + 1, 1, 1, sparkCore);
            font.Draw(c, "×" + lives, HudX + HudW - 5, 14, lives > 1 ? text : healthLow, TextAlign.Right);

            // Active character chip below the panel.
            int chipY = HudY + HudH + 4;
            const int chipH = 15;
            c.FillRect(HudX, chipY, HudW, chipH, panel);
            c.StrokeRect(HudX, chipY, HudW, chipH, charPrimary);
            c.FillRect(HudX + 5, chipY + 3, 9, 9, charDark);
            c.FillRect(HudX + 6, chipY + 4, 7, 7, charPrimary);
            c.FillRect(HudX + 7, chipY + 5, 3, 2, charLight);
            c.FillRect(HudX + 18, chipY + 3, 1, 9, trackEdge);

            string charName = activeChar == null || string.IsNullOrEmpty(activeChar.name) ? "KANU" : activeChar.name.ToUpperInvariant();
            string weaponName = activeChar == null || string.IsNullOrEmpty(activeChar.weaponName) ? "SPARK SHOT" : activeChar.weaponName.ToUpperInvariant();
            int nameX = HudX + 23;
            int nameY = chipY + 4;
            font.Draw(c, charName, nameX, nameY, text);
            int nameW = font.Measure(charName);
            font.Draw(c, weaponName, nameX + nameW + 5, nameY, charPrimary);
        }

        private void DrawHudRow(PixelCanvas c, string label, int rowY, int barH, float frac, Color32 color, Color32 labelColor)
        {
            font.Draw(c, label, LabelX, rowY - 1, labelColor);
            c.FillRect(BarX - 1, rowY - 1, BarW + 2, barH + 2, trackEdge);
            c.FillRect(BarX, rowY, BarW, barH, track);
            int fill = R(Math.Max(0f, Math.Min(1f, frac)) * BarW);
            if (fill > 0)
            {
                c.FillRect(BarX, rowY, fill, barH, color);
            }
        }

        public void RenderMenu(PixelCanvas c, string title, string[] options, int selected, string footer)
        {
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(10, 7, 24, 196));
            int panelW = Math.Min(W - 48, 372);
            int rows = options != null ? options.Length : 0;
            int panelH = Math.Min(H - 32, 78 + rows * 18 + 22);
            int px = R((W - panelW) / 2f);
            int py = R((H - panelH) / 2f);
            c.FillRect(px + 3, py + 3, panelW, panelH, PixelCanvas.Rgba(6, 4, 16, 150));
            c.FillRect(px, py, panelW, panelH, PixelCanvas.Rgba(22, 16, 42, 245));
            c.StrokeRect(px, py, panelW, panelH, sparkGold);
            font.Draw(c, title, W / 2, py + 13, sparkCore, TextAlign.Center, true, hintShadow, 1);
            c.FillRect(px + 14, py + 28, panelW - 28, 1, primary);
            int y = py + 40;
            for (int i = 0; i < rows; i++)
            {
                bool isSelected = selected >= 0 && i == selected;
                if (isSelected) c.FillRect(px + 16, y - 3, panelW - 32, 14, PixelCanvas.Rgba(57, 230, 255, 48));
                Color32 col = selected < 0 ? text : (isSelected ? sparkCore : dim);
                string label = (isSelected ? "> " : "  ") + (options[i] ?? string.Empty);
                font.Draw(c, label, W / 2, y, col, TextAlign.Center, true, hintShadow, 1);
                y += 18;
            }
            if (!string.IsNullOrEmpty(footer))
            {
                font.Draw(c, footer, W / 2, py + panelH - 17, sparkGold, TextAlign.Center, true, hintShadow, 1);
            }
        }

        private void DrawControlsHint(PixelCanvas c)
        {
            const string hint = "A/D MOVE  SPACE JUMP  J SHOOT  K ROLL  L SHIELD  I SWITCH  W+J AIM  H HITBOX";
            font.Draw(c, hint, 8, H - 12, text, TextAlign.Left, true, hintShadow, 1);
        }

        private void DrawHitbox(PixelCanvas c, float fx, float fy, float fw, float fh, Color32 color)
        {
            int x = R(fx), y = R(fy), w = Math.Max(1, R(fw)), h = Math.Max(1, R(fh));
            c.FillRect(x, y, w, h, WithAlpha(color, 36));
            c.StrokeRect(x, y, w, h, WithAlpha(color, 242));
        }

        private void DrawHitboxes(PixelCanvas c, SliceSimulation sim)
        {
            PlayerState p = sim.Player;
            if (p == null) return;
            DrawHitbox(c, p.x, p.y, p.w, p.h, Hex("#39e6ff"));
            Aabb feet = p.FeetBox();
            DrawHitbox(c, feet.x, feet.y, feet.w, feet.h, Hex("#ffe14a"));
            if (sim.Shield != null && sim.Shield.active)
            {
                Aabb sb = sim.Shield.Box(p);
                DrawHitbox(c, sb.x, sb.y, sb.w, sb.h, Hex("#ffd45e"));
            }
            if (sim.Target != null && sim.Target.active && sim.Target.roomId == sim.ViewRoomId)
            {
                DrawHitbox(c, sim.Target.x, sim.Target.y, sim.Target.w, sim.Target.h, Hex("#ff7a59"));
            }
            for (int i = 0; i < sim.EnemySystem.Enemies.Count; i++)
            {
                EnemyState e = sim.EnemySystem.Enemies[i];
                if (!e.Active || e.RoomId != sim.ViewRoomId) continue;
                DrawHitbox(c, e.X, e.Y, e.W, e.H, Hex("#ff5bd1"));
            }
            for (int i = 0; i < sim.Weapon.shots.Count; i++)
            {
                Shot s = sim.Weapon.shots[i];
                DrawHitbox(c, s.x, s.y, s.w, s.h, Hex("#39e6ff"));
            }
            if (sim.CurrentRoomId == sim.ViewRoomId)
            {
                for (int i = 0; i < sim.EnemySystem.Projectiles.Count; i++)
                {
                    EnemyProjectile s = sim.EnemySystem.Projectiles[i];
                    DrawHitbox(c, s.x, s.y, s.w, s.h, Hex("#ff5bd1"));
                }
                for (int i = 0; i < sim.Boss.Projectiles.Count; i++)
                {
                    BossProjectile s = sim.Boss.Projectiles[i];
                    DrawHitbox(c, s.x, s.y, s.w, s.h, Hex("#ff8a3d"));
                }
            }
        }
    }
}
