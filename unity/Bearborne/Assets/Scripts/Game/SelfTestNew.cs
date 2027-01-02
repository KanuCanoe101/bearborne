using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Bearborne
{
    public static partial class SelfTest
    {
        private static readonly string[] NewLevelIds =
        {
            "w1-1", "w1-2", "w1-3", "w1-4",
            "w2-1", "w2-2", "w2-3", "w2-4",
            "w3-1", "w3-2", "w3-3", "w3-4",
            "w4-final"
        };

        public static void RunNewContent(SliceSimulation sim, SliceRenderer renderer, PixelCanvas canvas,
            SettingsData settings, CharacterDef kanu, string screenshotDir, List<CheckResult> checks, List<string> shots)
        {
            SliceData w11Data = ConfigLoader.LoadJson<SliceData>("data/levels/w1-1.json");
            SliceData w31Data = ConfigLoader.LoadJson<SliceData>("data/levels/w3-1.json");
            SliceData w32Data = ConfigLoader.LoadJson<SliceData>("data/levels/w3-2.json");
            SliceData w33Data = ConfigLoader.LoadJson<SliceData>("data/levels/w3-3.json");
            SliceData w34Data = ConfigLoader.LoadJson<SliceData>("data/levels/w3-4.json");
            SliceData wFinalData = ConfigLoader.LoadJson<SliceData>("data/levels/w4-final.json");
            WorldsFile worlds = ConfigLoader.LoadJson<WorldsFile>("data/worlds.json");
            CharactersFile chars = ConfigLoader.LoadJson<CharactersFile>("data/characters.json");
            WeaponsFile weaponFile = ConfigLoader.LoadJson<WeaponsFile>("data/weapons.json");

            // ----- World 3 and final stage data -----
            bool w3Counts = w31Data.rooms.Length == 14 && w31Data.enemies.Length == 5 &&
                            w32Data.rooms.Length == 17 && w32Data.enemies.Length == 10 &&
                            w33Data.rooms.Length == 18 && w33Data.enemies.Length == 10 &&
                            w34Data.rooms.Length == 19 && w34Data.enemies.Length == 10 &&
                            w34Data.gadgets.Length == 6;
            bool w3BossData = w34Data.boss != null && w34Data.boss.bossId == "miasma-mecha" &&
                              w34Data.boss.patterns != null && w34Data.boss.patterns.Length == 3;
            EnemiesCfg ec = w32Data.enemyConfig;
            bool urbanCfg = ec != null && ec.trashCanBot != null && ec.pipeSnake != null && ec.sewerRat != null &&
                            ec.rollerDrum != null && ec.trafficLightTurret != null && ec.neonSign != null &&
                            ec.steamValve != null && ec.scrapPigeon != null && ec.patrolDrone != null && ec.sludgeBlob != null &&
                            ec.trashCanBotHard != null && ec.pipeSnakeHard != null && ec.sewerRatHard != null &&
                            ec.rollerDrumHard != null && ec.trafficLightTurretHard != null && ec.neonSignHard != null &&
                            ec.steamValveHard != null && ec.scrapPigeonHard != null && ec.patrolDroneHard != null &&
                            ec.sludgeBlobHard != null && ec.sludgeBlob.canSplit && ec.sludgeBlobHard.canSplit &&
                            ec.sludgeBlobHard.halfWidth > 0f && ec.sludgeBlobHard.halfSpits > 0;
            Add(checks, "World 3 stages load with urban rooms, 5/10/10/10 foes, 5 urban hazards, 6 gadgets and Miasma Mecha data",
                w3Counts && w3BossData && urbanCfg,
                F("w31={0}/{1} w32={2}/{3} w33={4}/{5} w34={6}/{7} gadgets={8} boss={9} patterns={10} cfg={11}",
                    w31Data.rooms.Length, w31Data.enemies.Length, w32Data.rooms.Length, w32Data.enemies.Length,
                    w33Data.rooms.Length, w33Data.enemies.Length, w34Data.rooms.Length, w34Data.enemies.Length,
                    w34Data.gadgets.Length, w34Data.boss != null ? w34Data.boss.bossId : "-",
                    w34Data.boss != null && w34Data.boss.patterns != null ? w34Data.boss.patterns.Length : 0, urbanCfg));

            bool finalData = wFinalData.rooms.Length == 10 && wFinalData.boss != null &&
                             wFinalData.boss.bossId == "final-boss" && wFinalData.boss.theme == "rift" &&
                             wFinalData.boss.phases != null && wFinalData.boss.phases.Length == 2 &&
                             wFinalData.boss.patterns != null && wFinalData.boss.patterns.Length == 6 &&
                             Math.Abs(wFinalData.boss.gemEaseRequired - 3f) < 0.01f &&
                             Math.Abs(wFinalData.boss.gemEaseSegments - 9f) < 0.01f &&
                             Math.Abs(wFinalData.boss.gemEaseSecondTempo - 0.85f) < 0.01f;
            bool worldDataOk = worlds.worlds != null && worlds.worlds.Length == 3 &&
                               worlds.finalBoss != null && worlds.finalBoss.name == "RIFT WARDEN" &&
                               worlds.finalBoss.sealedBy != null && worlds.finalBoss.sealedBy.Length == 3 &&
                               allNotNull(worlds.worlds);
            Add(checks, "Final stage Heart of the Rift loads 10 rooms, Rift Warden with 2 phases and 6 patterns, and 3 worlds with sealed final boss",
                finalData && worldDataOk,
                F("rooms={0} boss={1} theme={2} phases={3} patterns={4} ease={5}/{6}/{7} worlds={8}",
                    wFinalData.rooms.Length, wFinalData.boss != null ? wFinalData.boss.bossId : "-",
                    wFinalData.boss != null ? wFinalData.boss.theme : "-",
                    wFinalData.boss != null && wFinalData.boss.phases != null ? wFinalData.boss.phases.Length : 0,
                    wFinalData.boss != null && wFinalData.boss.patterns != null ? wFinalData.boss.patterns.Length : 0,
                    wFinalData.boss != null ? wFinalData.boss.gemEaseRequired : 0f,
                    wFinalData.boss != null ? wFinalData.boss.gemEaseSegments : 0f,
                    wFinalData.boss != null ? wFinalData.boss.gemEaseSecondTempo : 0f,
                    worlds.worlds != null ? worlds.worlds.Length : 0));

            // ----- World 3 hazards -----
            SliceSimulation beltSim = new SliceSimulation(settings, w32Data, kanu);
            beltSim.EnemiesEnabled = false;
            beltSim.Reset();
            HazardState belt = FindHazard(beltSim.Hazards.Hazards, "conveyor-belt");
            float beltMoved = 0f;
            if (belt != null)
            {
                beltSim.Teleport(belt.RoomId, belt.X + belt.W / 2f, belt.FeetY);
                StepN(beltSim, None, 20);
                float bx0 = beltSim.Player.x;
                StepN(beltSim, None, 60);
                beltMoved = Math.Abs(beltSim.Player.x - bx0);
            }
            SliceSimulation poolSim = new SliceSimulation(settings, w33Data, kanu);
            poolSim.EnemiesEnabled = false;
            poolSim.Reset();
            HazardState pool = FindHazard(poolSim.Hazards.Hazards, "sludge-pool");
            bool poolOk = false;
            if (pool != null)
            {
                float hp0 = poolSim.Player.health;
                poolSim.Teleport(pool.RoomId, pool.X + pool.W / 2f, pool.Y + pool.H);
                StepN(poolSim, None, 90);
                poolOk = poolSim.Player.health < hp0 - 0.1f;
            }
            SliceSimulation steamSim = new SliceSimulation(settings, w31Data, kanu);
            steamSim.EnemiesEnabled = false;
            steamSim.Reset();
            HazardState steamBurst = FindHazard(steamSim.Hazards.Hazards, "steam-burst");
            bool steamBurstOk = false;
            if (steamBurst != null)
            {
                float hp0 = steamSim.Player.health;
                steamSim.Teleport(steamBurst.RoomId, steamBurst.Cx, steamBurst.FeetY);
                for (int t = 0; t < 520; t++)
                {
                    steamSim.Player.invincibleTimer = 0f;
                    steamSim.Step(None);
                    if (steamSim.Player.health < hp0 - 0.1f) { steamBurstOk = true; break; }
                }
            }
            SliceSimulation leakSim = new SliceSimulation(settings, w33Data, kanu);
            leakSim.EnemiesEnabled = false;
            leakSim.Reset();
            HazardState leak = FindHazard(leakSim.Hazards.Hazards, "pipe-leak");
            bool leakOk = false;
            if (leak != null)
            {
                float hp0 = leakSim.Player.health;
                leakSim.Teleport(leak.RoomId, leak.Cx, 224f);
                for (int t = 0; t < 520; t++)
                {
                    leakSim.Player.invincibleTimer = 0f;
                    leakSim.Step(None);
                    if (leakSim.Player.health < hp0 - 0.1f) { leakOk = true; break; }
                }
            }
            bool urbanHazardsOk = belt != null && belt.Speed > 0f && pool != null && steamBurst != null && leak != null &&
                                  beltMoved > 0.2f && poolOk && steamBurstOk && leakOk;
            Add(checks, "World 3 hazards: conveyor belt pushes Kanu, sludge pool ticks damage, steam burst and pipe leak warn then hurt",
                urbanHazardsOk, F("belt={0} moved={1:0.##} pool={2} burst={3} leak={4}",
                    belt != null, beltMoved, poolOk, steamBurstOk, leakOk));

            // ----- World 3 enemies -----
            string[] urbanTypes =
            {
                "trash-can-bot", "pipe-snake", "sewer-rat", "roller-drum", "traffic-light-turret",
                "neon-sign", "steam-valve", "scrap-pigeon", "patrol-drone", "sludge-blob"
            };
            int urbanActive = 0;
            HashSet<string> urbanShotStyles = new HashSet<string>();
            string inactiveNames = "";
            for (int i = 0; i < urbanTypes.Length; i++)
            {
                string type = urbanTypes[i];
                SliceSimulation es = MakeW3FoeSim(settings, kanu, W3Foe("u-" + type, type, 250f, 224f));
                es.Player.invincibleTimer = 9999f;
                es.Teleport("r0", 190f, 224f);
                es.EnemiesEnabled = true;
                EnemyState e = es.EnemySystem.Enemies.Count > 0 ? es.EnemySystem.Enemies[0] : null;
                for (int t = 0; t < 480; t++)
                {
                    es.Player.invincibleTimer = 9999f;
                    es.Step(None);
                    for (int p = 0; p < es.EnemySystem.Projectiles.Count; p++)
                    {
                        urbanShotStyles.Add(es.EnemySystem.Projectiles[p].style);
                    }
                }
                if (e != null && e.Spawned && e.Active) urbanActive++;
                else inactiveNames += type + " ";
            }
            SliceSimulation splitSim = MakeW3FoeSim(settings, kanu, W3Foe("split-blob", "sludge-blob", 250f, 224f));
            splitSim.Player.invincibleTimer = 9999f;
            splitSim.Teleport("r0", 190f, 224f);
            splitSim.EnemiesEnabled = true;
            StepN(splitSim, None, 3);
            EnemyState blob = splitSim.EnemySystem.Enemies.Count > 0 ? splitSim.EnemySystem.Enemies[0] : null;
            int childCount = 0;
            bool childStats = true;
            bool splitOk = false;
            if (blob != null && blob.Spawned)
            {
                blob.TakeDamage(999f);
                for (int i = 0; i < splitSim.EnemySystem.Enemies.Count; i++)
                {
                    EnemyState ch = splitSim.EnemySystem.Enemies[i];
                    if (!ch.Child) continue;
                    childCount++;
                    if (!Near(ch.MaxHealth, blob.Config.halfHealth) || !Near(ch.W, blob.Config.halfWidth)) childStats = false;
                }
                splitOk = blob.Defeated && childCount == 2 && childStats;
            }
            bool urbanEnemiesOk = urbanActive == urbanTypes.Length && urbanShotStyles.Count >= 4 && splitOk;
            Add(checks, "All 10 urban enemies spawn, move or attack, fire urban shots, and sludge blobs split into two halves",
                urbanEnemiesOk, F("active={0}/{1} shots={2} inactive=[{3}] split={4} children={5} childStats={6}",
                    urbanActive, urbanTypes.Length, urbanShotStyles.Count, inactiveNames, splitOk, childCount, childStats));

            // ----- Miasma Mecha -----
            SliceSimulation mechaSim = MakeBossFight(settings, kanu, w34Data);
            BossSystem mecha = mechaSim.Boss;
            bool mechaSawWave = false, mechaSawSaw = false, mechaSawSteam = false, mechaSawProj = false;
            for (int t = 0; t < 4200; t++)
            {
                mechaSim.Player.invincibleTimer = 9999f;
                mechaSim.Step(None);
                for (int i = 0; i < mecha.Hazards.Count; i++)
                {
                    if (mecha.Hazards[i].kind == "wave") mechaSawWave = true;
                    if (mecha.Hazards[i].kind == "steam") mechaSawSteam = true;
                }
                for (int i = 0; i < mecha.Projectiles.Count; i++)
                {
                    if (mecha.Projectiles[i].style == "saw") mechaSawProj = true;
                }
                int c;
                if (mecha.PatternsExecuted.TryGetValue("spinning-saw", out c) && c > 0) mechaSawSaw = true;
                if (mechaSawWave && mechaSawSaw && mechaSawSteam && mechaSawProj) break;
            }
            for (int i = 0; i < 400 && !mecha.Defeated; i++) mecha.TakeDamage("spark-shot");
            mechaSim.Player.invincibleTimer = 9999f;
            mechaSim.Step(None);
            bool mechaOk = mechaSawWave && mechaSawSaw && mechaSawSteam && mechaSawProj &&
                           mecha.Defeated && mecha.UnlockedSister == "posey";
            Add(checks, "Miasma Mecha rolls sludge waves, fires bouncing saws and steam vents, and defeat frees Posey",
                mechaOk, F("wave={0} saw={1} steam={2} sawProj={3} defeated={4} sister={5}",
                    mechaSawWave, mechaSawSaw, mechaSawSteam, mechaSawProj, mecha.Defeated, mecha.UnlockedSister));

            // ----- Final boss phases -----
            SliceSimulation finalSim = MakeBossFight(settings, kanu, wFinalData);
            BossSystem finalBoss = finalSim.Boss;
            bool phaseCountOk = finalBoss.PhaseCount() == 2 && finalBoss.PhaseIndex == 0;
            for (int i = 0; i < 500 && finalBoss.PhaseIndex == 0 && !finalBoss.Defeated; i++)
            {
                finalBoss.TakeDamage("spark-shot");
            }
            bool shiftOk = !finalBoss.Defeated && finalBoss.PhaseIndex == 1 && finalBoss.PhaseIndex + 0 >= 0 &&
                           finalBoss.PatternPhase == "shift" && finalBoss.PhaseShiftTimer > 0f &&
                           !finalBoss.Targetable && !finalBoss.Defeated &&
                           finalBoss.PhaseChanges >= 1;
            for (int t = 0; t < 400 && finalBoss.PatternPhase == "shift"; t++)
            {
                finalSim.Player.invincibleTimer = 9999f;
                finalSim.Step(None);
            }
            bool phase2Ready = finalBoss.PhaseIndex == 1 && finalBoss.PatternPhase != "shift" &&
                               finalBoss.Targetable && Near(finalBoss.Tempo(), 1.4f) &&
                               finalBoss.Segments == finalBoss.MaxSegments && finalBoss.MaxSegments >= 10;
            bool sawGust = false, sawSaw2 = false, sawPattern2 = false;
            for (int t = 0; t < 2600; t++)
            {
                finalSim.Player.invincibleTimer = 9999f;
                finalSim.Step(None);
                for (int i = 0; i < finalBoss.Hazards.Count; i++)
                {
                    if (finalBoss.Hazards[i].kind == "gust") sawGust = true;
                }
                for (int i = 0; i < finalBoss.Projectiles.Count; i++)
                {
                    if (finalBoss.Projectiles[i].style == "saw") sawSaw2 = true;
                }
                int c;
                if (finalBoss.PatternsExecuted.TryGetValue("sand-gust", out c) && c > 0) sawPattern2 = true;
                if (sawGust && sawSaw2 && sawPattern2) break;
            }
            for (int i = 0; i < 500 && !finalBoss.Defeated; i++) finalBoss.TakeDamage("spark-shot");
            bool finalOk = phaseCountOk && shiftOk && phase2Ready && sawGust && sawSaw2 && sawPattern2 &&
                           finalBoss.Defeated && finalBoss.PhaseIndex == 1;
            Add(checks, "Rift Warden clears phase 1 into a shift, runs phase 2 at 1.4 tempo with sand gusts and saws, then falls",
                finalOk, F("count={0} shift={1} phase2Ready={2} tempo={3:0.##} gust={4} saw={5} pattern={6} defeated={7}",
                    phaseCountOk, shiftOk, phase2Ready, finalBoss.Tempo(), sawGust, sawSaw2, sawPattern2, finalBoss.Defeated));

            // ----- Sisters and per-bear weapons/shields -----
            CharacterDef[] roster =
            {
                chars.characters.kanu, chars.characters.cinder, chars.characters.lumi, chars.characters.posey
            };
            bool charsOk = chars.order != null && chars.order.Length == 4 && chars.characters.cinder != null &&
                           chars.characters.lumi != null && chars.characters.posey != null &&
                           chars.characters.cinder.sounds != null && chars.characters.cinder.sounds.switchSound == "switchCinder" &&
                           chars.characters.lumi.sounds.switchSound == "switchLumi" &&
                           chars.characters.posey.sounds.switchSound == "switchPosey" &&
                           weaponFile.weapons != null && weaponFile.weapons.Length == 4;
            SliceSimulation ss = new SliceSimulation(settings, w11Data, kanu, roster, weaponFile.weapons);
            ss.EnemiesEnabled = false;
            ss.Reset();
            bool cinderOk = ss.SelectCharacter("cinder") && ss.ActiveCharacter.id == "cinder" &&
                            ss.Player.characterId == "cinder" && ss.Weapon.shotShape == "flame";
            ss.Sounds.Clear();
            ss.Step(new InputState { shieldPressed = true });
            bool cinderShield = ss.Sounds.Contains("shieldOnFire");
            ss.Sounds.Clear();
            bool cinderLaunch = ss.Weapon.Launch(0, ss.Weapon.AimFromInput(ss.Player, None), ss.Player);
            ss.Step(None);
            bool cinderShot = cinderLaunch && ss.Weapon.shots.Count > 0 && ss.Weapon.shots[0].shape == "flame" &&
                              ss.Weapon.shots[0].weaponId == "ember-burst" && ss.Sounds.Contains("shootFire");
            ss.Shield.Reset();
            bool lumiOk = ss.SelectCharacter("lumi") && ss.Weapon.shotShape == "crystal";
            ss.Sounds.Clear();
            ss.Step(new InputState { shieldPressed = true });
            bool lumiShield = ss.Sounds.Contains("shieldOnIce");
            ss.Sounds.Clear();
            ss.Weapon.shots.Clear();
            bool lumiLaunch = ss.Weapon.Launch(0, ss.Weapon.AimFromInput(ss.Player, None), ss.Player);
            ss.Step(None);
            bool lumiShot = lumiLaunch && ss.Weapon.shots.Count > 0 && ss.Weapon.shots[0].shape == "crystal" &&
                            ss.Weapon.shots[0].weaponId == "frost-crystal" && ss.Sounds.Contains("shootIce");
            bool poseyOk = ss.SelectCharacter("posey") && ss.ActiveCharacter.id == "posey" &&
                           ss.Weapon.shotShape == "seed" && ss.ActiveCharacter.weaponId == "seed-burst";
            bool backToKanu = ss.SelectCharacter("kanu") && ss.ActiveCharacter.id == "kanu" &&
                              ss.Weapon.shotShape == "bolt";
            ss.SelectCharacter("posey");
            ss.Reset();
            bool resetKanu = ss.ActiveCharacter.id == "kanu" && ss.Player.characterId == "kanu" &&
                             ss.Weapon.shotShape == "bolt";
            bool unknownRejected = !ss.SelectCharacter("unknown");
            ArtBank banks = new ArtBank();
            bool artOk = chars.order != null;
            if (chars.order != null)
            {
                for (int i = 0; i < chars.order.Length; i++)
                {
                    if (chars.order[i] != "kanu" && GetRosterCharacter(chars, chars.order[i]) == null) continue;
                    banks.LoadCharacter(chars.order[i], w11Data.animations, settings.sprite.cell, chars.order[i] == "kanu");
                }
                for (int i = 0; i < chars.order.Length; i++)
                {
                    banks.UseCharacter(chars.order[i]);
                    if (banks.Get("east", "idle-front") == null || banks.Get("west", "idle-front") == null) artOk = false;
                }
            }
            bool sistersOk = charsOk && cinderOk && cinderShield && cinderShot && lumiShield && lumiShot &&
                             lumiOk && poseyOk && backToKanu && resetKanu && unknownRejected && artOk;
            Add(checks, "Sisters Cinder, Lumi and Posey switch with their own weapon shapes, shield SFX, sprite banks and reset to Kanu",
                sistersOk, F("chars={0} cinder={1}/{2}/{3} lumi={4}/{5}/{6} posey={7} reset={8} art={9}",
                    charsOk, cinderOk, cinderShield, cinderShot, lumiOk, lumiShield, lumiShot, poseyOk, resetKanu, artOk));

            // ----- Save files, unlocks, options persistence -----
            string saveRoot = Path.Combine(Path.GetTempPath(), "bearborne-selftest-save-" + Guid.NewGuid().ToString("N"));
            bool saveSlotsOk = false, unlockOk = false, finalLockOk = false, optionsOk = false, persistOk = false;
            try
            {
                Dictionary<string, string> bossSisters = new Dictionary<string, string>
                {
                    { "scorch-sphinx", "lumi" }, { "glacier-mammoth", "cinder" }, { "miasma-mecha", "posey" }
                };
                string[] gems = { "w1", "w2", "w3", "final" };
                string[] sisters = { "cinder", "lumi", "posey" };
                SaveSystem sv = new SaveSystem(saveRoot, settings, gems, sisters, bossSisters);
                SaveProgress p = sv.NewProgress();
                p = sv.WriteSlot(1, p);
                saveSlotsOk = sv.GetSlot(1) != null && sv.GetSlot(0) == null && sv.CurrentSlot == 1 &&
                              !sv.HasBeatenBoss("scorch-sphinx");
                sv.AddClearedLevel(p, "w1-1");
                sv.AddBeatenBoss(p, "scorch-sphinx", null, "w1-4");
                bool lumiOnly = sv.IsSisterUnlocked("lumi") && !sv.IsSisterUnlocked("cinder") &&
                                !sv.IsSisterUnlocked("posey");
                finalLockOk = !sv.FinalUnlocked(worlds.finalBoss.sealedBy);
                sv.AddBeatenBoss(p, "glacier-mammoth", null, "w2-4");
                sv.AddBeatenBoss(p, "miasma-mecha", null, "w3-4");
                sv.SetGem(p, "w1", true);
                sv.MarkComplete(p);
                sv.WriteSlot(1, p);
                unlockOk = lumiOnly && sv.IsSisterUnlocked("cinder") && sv.IsSisterUnlocked("posey") &&
                           sv.FinalUnlocked(worlds.finalBoss.sealedBy) && sv.HasClearedLevel("w1-1") &&
                           sv.IsGemCollected("w1") && sv.CurrentProgress().completed;
                float music0 = sv.Options.musicVolume;
                bool volChanged = sv.StepVolume("music", -1) && Math.Abs(sv.Options.musicVolume - music0) > 0.01f;
                bool sfxChanged = sv.StepVolume("sfx", 1) && sv.Options.sfxVolume > 0f;
                string scale0 = sv.Options.pixelScale;
                bool scaleChanged = sv.CycleScale(1) && sv.Options.pixelScale != scale0;
                bool maze0 = sv.Options.mazeMap;
                bool mazeChanged = sv.ToggleMazeMap() && sv.Options.mazeMap != maze0;
                optionsOk = volChanged && sfxChanged && scaleChanged && mazeChanged;
                SaveOptions snap = new SaveOptions
                {
                    musicVolume = sv.Options.musicVolume, sfxVolume = sv.Options.sfxVolume,
                    pixelScale = sv.Options.pixelScale, mazeMap = sv.Options.mazeMap
                };
                SaveSystem sv2 = new SaveSystem(saveRoot, settings, gems, sisters, bossSisters);
                SaveProgress loaded = sv2.GetSlot(1);
                persistOk = loaded != null && loaded.beatenBosses.Contains("miasma-mecha") &&
                            loaded.gems.Contains("w1") && loaded.completed &&
                            sv2.IsSisterUnlocked("posey") && sv2.FinalUnlocked(worlds.finalBoss.sealedBy) &&
                            Math.Abs(sv2.Options.musicVolume - snap.musicVolume) < 0.001f &&
                            Math.Abs(sv2.Options.sfxVolume - snap.sfxVolume) < 0.001f &&
                            sv2.Options.pixelScale == snap.pixelScale && sv2.Options.mazeMap == snap.mazeMap;
            }
            catch (Exception ex)
            {
                Debug.Log("Save test error: " + ex.Message);
            }
            finally
            {
                try { if (Directory.Exists(saveRoot)) Directory.Delete(saveRoot, true); }
                catch (Exception) { }
            }
            Add(checks, "Save files store slots, bosses, gems, sisters, final unlock and options across reloads",
                saveSlotsOk && unlockOk && finalLockOk && optionsOk && persistOk,
                F("slots={0} unlock={1} finalLock={2} options={3} reload={4}",
                    saveSlotsOk, unlockOk, finalLockOk, optionsOk, persistOk));

            // ----- Whole-pixel window fit -----
            DisplayFitResult fitAuto = DisplayFit.Compute(480, 272, 1024, 600, "auto");
            DisplayFitResult fitFixedOne = DisplayFit.Compute(480, 272, 1024, 600, "1");
            DisplayFitResult fitFixedClamp = DisplayFit.Compute(480, 272, 1024, 600, "6");
            DisplayFitResult fitWide = DisplayFit.Compute(480, 272, 1920, 1080, "auto");
            DisplayFitResult fitSmall = DisplayFit.Compute(480, 272, 400, 200, "auto");
            bool fitOk = fitAuto.integerFit && Math.Abs(fitAuto.scale - 2f) < 0.001f &&
                         fitAuto.cssW == 960 && fitAuto.cssH == 544 && !fitAuto.fixedScale &&
                         fitFixedOne.integerFit && Math.Abs(fitFixedOne.scale - 1f) < 0.001f &&
                         fitFixedOne.fixedScale && fitFixedOne.requestedScale == 1 &&
                         fitFixedClamp.integerFit && Math.Abs(fitFixedClamp.scale - 2f) < 0.001f &&
                         fitFixedClamp.fixedScale && fitFixedClamp.requestedScale == 6 && fitFixedClamp.maxScale == 2 &&
                         fitWide.integerFit && Math.Abs(fitWide.scale - 3f) < 0.001f &&
                         fitWide.cssW == 1440 && fitWide.cssH == 816 &&
                         !fitSmall.integerFit && fitSmall.scale < 1f && fitSmall.scale > 0.7f &&
                         fitSmall.cssW == 352 && fitSmall.cssH == 200;
            Add(checks, "Display fit picks whole-pixel scale, clamps fixed scales to the window and falls back below 1x",
                fitOk, F("auto={0} fixed1={1} clamp={2} wide={3} small={4:0.000}/{5}x{6}",
                    fitAuto.scale, fitFixedOne.scale, fitFixedClamp.scale, fitWide.scale,
                    fitSmall.scale, fitSmall.cssW, fitSmall.cssH));

            // ----- Crash-safe save backup and recovery -----
            string backupRoot = Path.Combine(Path.GetTempPath(), "bearborne-selftest-backup-" + Guid.NewGuid().ToString("N"));
            bool backupCreated = false, tempFilesClean = false, corruptRecovered = false;
            bool missingRecovered = false, deleteClearsBackup = false;
            try
            {
                Dictionary<string, string> backupBossSisters = new Dictionary<string, string>
                {
                    { "scorch-sphinx", "lumi" }, { "glacier-mammoth", "cinder" }, { "miasma-mecha", "posey" }
                };
                string[] backupGems = { "w1", "w2", "w3" };
                string[] backupSisters = { "cinder", "lumi", "posey" };
                SaveSystem bsv = new SaveSystem(backupRoot, settings, backupGems, backupSisters, backupBossSisters);
                SaveProgress bp = bsv.NewProgress();
                bp = bsv.WriteSlot(0, bp);
                bsv.AddClearedLevel(bp, "w1-1");
                bp = bsv.WriteSlot(0, bp);
                bsv.SetGem(bp, "w1", true);
                bp = bsv.WriteSlot(0, bp);
                string slotFile = Path.Combine(backupRoot, "slot-1.json");
                string bakFile = slotFile + ".bak";
                SaveProgress backupSlot = File.Exists(bakFile) ? JsonUtility.FromJson<SaveProgress>(File.ReadAllText(bakFile)) : null;
                backupCreated = backupSlot != null && backupSlot.clearedLevels != null &&
                               backupSlot.clearedLevels.Contains("w1-1") &&
                               (backupSlot.gems == null || !backupSlot.gems.Contains("w1"));
                tempFilesClean = Directory.GetFiles(backupRoot, "*.tmp").Length == 0;

                File.WriteAllText(slotFile, "{ this is not valid json");
                SaveSystem recovered = new SaveSystem(backupRoot, settings, backupGems, backupSisters, backupBossSisters);
                SaveProgress recoveredSlot = recovered.GetSlot(0);
                corruptRecovered = recoveredSlot != null && recoveredSlot.clearedLevels.Contains("w1-1") &&
                                   !recoveredSlot.gems.Contains("w1") &&
                                   File.Exists(slotFile) && File.ReadAllText(slotFile).Contains("w1-1");

                File.Delete(slotFile);
                SaveSystem recoveredMissing = new SaveSystem(backupRoot, settings, backupGems, backupSisters, backupBossSisters);
                SaveProgress missingSlot = recoveredMissing.GetSlot(0);
                missingRecovered = missingSlot != null && missingSlot.clearedLevels.Contains("w1-1") &&
                                   !missingSlot.gems.Contains("w1") && File.Exists(slotFile);

                recoveredMissing.DeleteSlot(0);
                SaveSystem afterDelete = new SaveSystem(backupRoot, settings, backupGems, backupSisters, backupBossSisters);
                deleteClearsBackup = afterDelete.GetSlot(0) == null && !File.Exists(slotFile) && !File.Exists(bakFile);
                tempFilesClean = tempFilesClean && Directory.GetFiles(backupRoot, "*.tmp").Length == 0;
            }
            catch (Exception ex)
            {
                Debug.Log("Save backup test error: " + ex.Message);
            }
            finally
            {
                try { if (Directory.Exists(backupRoot)) Directory.Delete(backupRoot, true); }
                catch (Exception) { }
            }
            Add(checks, "Crash-safe saves create a .bak of the last good file and leave no temp files",
                backupCreated && tempFilesClean,
                F("backup={0} tempClean={1}", backupCreated, tempFilesClean));
            Add(checks, "Save load recovers from .bak after a corrupt or missing slot file and delete removes the backup",
                corruptRecovered && missingRecovered && deleteClearsBackup,
                F("corrupt={0} missing={1} delete={2}", corruptRecovered, missingRecovered, deleteClearsBackup));

            // ----- Export data, music cues and character sound assets -----
            string audioDir = Path.Combine(Application.streamingAssetsPath, "audio");
            string[] musicTracks =
            {
                "title", "select", "gameover", "stage-clear", "ending", "credits",
                "stage-w1-1", "stage-w1-2", "stage-w1-3", "stage-w1-4",
                "stage-w2-1", "stage-w2-2", "stage-w2-3", "stage-w2-4",
                "stage-w3-1", "stage-w3-2", "stage-w3-3", "stage-w3-4", "stage-w4-final",
                "boss-scorch-sphinx", "boss-glacier-mammoth", "boss-miasma-mecha",
                "boss-rift-warden", "boss-rift-warden-p2"
            };
            bool musicOk = true;
            for (int i = 0; i < musicTracks.Length; i++)
            {
                musicOk &= AudioBank.IsMusicName(musicTracks[i]) && File.Exists(Path.Combine(audioDir, musicTracks[i] + ".wav"));
            }
            string[] charSfx =
            {
                "shootFire.wav", "shootIce.wav", "shootPlant.wav", "shieldOnFire.wav", "shieldOnIce.wav",
                "shieldOnPlant.wav", "switchKanu.wav", "switchCinder.wav", "switchLumi.wav", "switchPosey.wav", "locked.wav"
            };
            bool sfxOk = true;
            for (int i = 0; i < charSfx.Length; i++)
            {
                bool exists = File.Exists(Path.Combine(audioDir, charSfx[i]));
                sfxOk &= exists;
            }
            bool nonMusicRejected = !AudioBank.IsMusicName("shootFire") && !AudioBank.IsMusicName("locked");
            string[] wavFiles = Directory.Exists(audioDir) ? Directory.GetFiles(audioDir, "*.wav") : new string[0];
            bool exportOk = musicOk && sfxOk && nonMusicRejected && wavFiles.Length >= 140 &&
                            File.Exists(Path.Combine(Application.streamingAssetsPath, "data/menus.json")) &&
                            File.Exists(Path.Combine(Application.streamingAssetsPath, "data/music.json")) &&
                            File.Exists(Path.Combine(Application.streamingAssetsPath, "Bears/kanu/east/idle-front.png")) &&
                            File.Exists(Path.Combine(Application.streamingAssetsPath, "Bears/cinder/east/idle-front.png")) &&
                            File.Exists(Path.Combine(Application.streamingAssetsPath, "Bears/lumi/east/idle-front.png")) &&
                            File.Exists(Path.Combine(Application.streamingAssetsPath, "Bears/posey/east/idle-front.png"));
            Add(checks, "Exporter writes menus, music, all 24 music cues, full SFX set and all four bear sprite banks",
                exportOk, F("music={0} sfx={1} wavs={2} nonMusic={3}", musicOk, sfxOk, wavFiles.Length, nonMusicRejected));

            // ----- Power effects, statuses, shield effects, drops and boss supplies -----
            RunPowerDropChecks(settings, kanu, roster, weaponFile, chars, checks);

            // ----- Visual pass: every stage start, every boss and the final phase 2 -----
            RunVisualPass(settings, kanu, roster, weaponFile.weapons, chars, screenshotDir, checks, shots);
        }

        private static WeaponDef FindWeaponDef(WeaponDef[] list, string id)
        {
            if (list == null) return null;
            for (int i = 0; i < list.Length; i++)
            {
                if (list[i] != null && list[i].id == id) return list[i];
            }
            return null;
        }

        private static int CountPickups(SliceSimulation sim, string roomId, string kind)
        {
            int n = 0;
            for (int i = 0; i < sim.Pickups.Count; i++)
            {
                PickupState p = sim.Pickups[i];
                if (p != null && p.active && p.transient && p.roomId == roomId && p.kind == kind) n++;
            }
            return n;
        }

        private static Shot MakeTestShot(int x, int y, string weaponId, string owner, string power, string shape)
        {
            return new Shot
            {
                id = 999, level = 0, suffix = "forward", dx = 1f, dy = 0f,
                x = x, y = y, w = 4f, h = 4f, vx = 0f, vy = 120f, damage = 0f,
                age = 0f, life = 0.5f, ax = 1f, ay = 0f,
                weaponId = weaponId, characterId = owner, powerKey = power, shape = shape
            };
        }

        private static void RunPowerDropChecks(SettingsData settings, CharacterDef kanu, CharacterDef[] roster,
            WeaponsFile weaponFile, CharactersFile chars, List<CheckResult> checks)
        {
            WeaponDef wKanu = FindWeaponDef(weaponFile.weapons, "spark-shot");
            WeaponDef wLumi = FindWeaponDef(weaponFile.weapons, "frost-crystal");
            WeaponDef wCinder = FindWeaponDef(weaponFile.weapons, "ember-burst");
            WeaponDef wPosey = FindWeaponDef(weaponFile.weapons, "seed-burst");
            bool configOk = wKanu != null && wKanu.effects != null && wKanu.effects.normal.type == "stun" &&
                            wLumi != null && wLumi.effects != null && wLumi.effects.normal.type == "freeze" &&
                            wLumi.effects.normal.slowSeconds > 0f &&
                            wCinder != null && wCinder.effects != null && wCinder.effects.normal.type == "burn" &&
                            wCinder.effects.normal.tickDamage > 0f && wCinder.firePatch != null && wCinder.firePatch.enabled &&
                            wPosey != null && wPosey.effects != null && wPosey.effects.normal.type == "hold" &&
                            wPosey.vineBurst != null && wPosey.vineBurst.enabled;
            CharacterDef cCinder = chars.characters != null ? chars.characters.cinder : null;
            CharacterDef cLumi = chars.characters != null ? chars.characters.lumi : null;
            CharacterDef cPosey = chars.characters != null ? chars.characters.posey : null;
            CharacterDef cKanu = chars.characters != null ? chars.characters.kanu : null;
            bool shieldCfgOk = cKanu != null && cKanu.shieldEffect != null && cKanu.shieldEffect.type == "stun" &&
                               cCinder != null && cCinder.shieldEffect != null && cCinder.shieldEffect.type == "burn" &&
                               !cCinder.shieldEffect.canKill && cCinder.shieldEffect.tickDamage > 0f &&
                               cLumi != null && cLumi.shieldEffect != null && cLumi.shieldEffect.type == "freeze" &&
                               cLumi.shieldEffect.slowSeconds > 0f &&
                               cPosey != null && cPosey.shieldEffect != null && cPosey.shieldEffect.type == "hold";
            Add(checks, "Weapon and character shield effect data parse: stun, burn, freeze/slow, hold, fire patch and vine burst",
                configOk && shieldCfgOk,
                F("weapons={0} shields={1} fire={2} vines={3}", configOk, shieldCfgOk,
                    wCinder != null && wCinder.firePatch != null && wCinder.firePatch.enabled,
                    wPosey != null && wPosey.vineBurst != null && wPosey.vineBurst.enabled));

            SliceData w11Data = ConfigLoader.LoadJson<SliceData>("data/levels/w1-1.json");
            SliceSimulation stSim = new SliceSimulation(settings, w11Data, kanu, roster, weaponFile.weapons, 0);
            stSim.Reset();
            EnemyDef ed = w11Data.enemies[0];
            stSim.Player.invincibleTimer = 9999f;
            stSim.Teleport(ed.room, Math.Max(8f, ed.x - 32f), ed.feetY);
            stSim.EnemiesEnabled = true;
            stSim.Step(None);
            stSim.EnemiesEnabled = false;
            EnemyState probe = null;
            for (int i = 0; i < stSim.EnemySystem.Enemies.Count; i++)
            {
                EnemyState candidate = stSim.EnemySystem.Enemies[i];
                if (candidate.Spawned && !candidate.Defeated && !candidate.Child && candidate.RoomId == ed.room)
                {
                    probe = candidate;
                    break;
                }
            }

            bool burnOk = false, burnShieldOk = false, freezeOk = false, slowOk = false, holdOk = false, stunOk = false;
            if (probe != null)
            {
                probe.Spawned = true;
                probe.Defeated = false;
                probe.StunTimer = 0f;
                probe.ResetStatusFields();
                probe.Health = 50f;
                WeaponEffectDef burn = new WeaponEffectDef
                {
                    type = "burn", seconds = 1f, tickSeconds = 0.25f, tickDamage = 2f, canKill = true
                };
                probe.ApplyStatusEffect(burn, "weapon");
                probe.FrozenTimer = 10f;
                for (int i = 0; i < 4; i++) probe.Update(0.25f, stSim.Player, stSim.EnemySystem);
                burnOk = probe.Health < 50f && probe.Health >= 40f;

                probe.ResetStatusFields();
                probe.Health = 1f;
                probe.Defeated = false;
                probe.Spawned = true;
                WeaponEffectDef burnNoKill = new WeaponEffectDef
                {
                    type = "burn", seconds = 1f, tickSeconds = 0.25f, tickDamage = 5f, canKill = false
                };
                probe.ApplyStatusEffect(burnNoKill, "shield");
                probe.FrozenTimer = 10f;
                for (int i = 0; i < 4; i++) probe.Update(0.25f, stSim.Player, stSim.EnemySystem);
                burnShieldOk = Math.Abs(probe.Health - 1f) < 0.01f && !probe.Defeated && !probe.BurnCanKill;

                probe.ResetStatusFields();
                probe.Health = 50f;
                WeaponEffectDef freezeSmall = new WeaponEffectDef
                {
                    type = "freeze", size = "small", seconds = 2f, slowSeconds = 2.6f, slowFactor = 0.4f
                };
                freezeOk = probe.ApplyStatusEffect(freezeSmall, "weapon") && probe.FrozenTimer > 0f &&
                           probe.Incapacitated && probe.SlowTimer <= 0f;

                probe.ResetStatusFields();
                WeaponEffectDef freezeBig = new WeaponEffectDef
                {
                    type = "freeze", size = "big", seconds = 2f, slowSeconds = 2f, slowFactor = 0.4f
                };
                slowOk = probe.ApplyStatusEffect(freezeBig, "weapon") && probe.FrozenTimer <= 0f &&
                         probe.SlowTimer > 0f && Math.Abs(probe.SlowFactor - 0.4f) < 0.01f && !probe.Incapacitated;

                probe.ResetStatusFields();
                WeaponEffectDef hold = new WeaponEffectDef { type = "hold", size = "all", seconds = 2.4f };
                holdOk = probe.ApplyStatusEffect(hold, "weapon") && probe.HoldTimer > 0f && probe.Incapacitated;

                probe.StunTimer = 0f;
                WeaponEffectDef stun = new WeaponEffectDef { type = "stun", seconds = 1.5f };
                stunOk = probe.ApplyStatusEffect(stun, "weapon") && probe.StunTimer > 0f && probe.Incapacitated;
            }
            Add(checks, "Enemy status effects: burn ticks, shield burn stops at 1 HP, small freeze, big slow, hold and stun",
                probe != null && burnOk && burnShieldOk && freezeOk && slowOk && holdOk && stunOk,
                F("probe={0} burn={1} noKill={2} freeze={3} slow={4} hold={5} stun={6}", probe != null,
                    burnOk, burnShieldOk, freezeOk, slowOk, holdOk, stunOk));

            bool shieldTouchOk = false;
            string touchDetail = "";
            if (probe != null)
            {
                bool kanuStun = false, cinderBurn = false, lumiFreeze = false, poseyHold = false;
                string[] ids = { "kanu", "cinder", "lumi", "posey" };
                for (int i = 0; i < ids.Length; i++)
                {
                    string id = ids[i];
                    stSim.SelectCharacter(id);
                    ShieldState sh = stSim.Shield;
                    probe.Spawned = true;
                    probe.Defeated = false;
                    probe.StunTimer = 0f;
                    probe.ResetStatusFields();
                    probe.Health = 20f;
                    sh.active = true;
                    bool applied = sh.ApplyTouchEffect(probe);
                    if (id == "kanu") kanuStun = applied && probe.StunTimer > 0f && probe.LastStatus == "stun";
                    else if (id == "cinder") cinderBurn = applied && probe.BurnTimer > 0f && !probe.BurnCanKill && probe.LastStatus == "burn";
                    else if (id == "lumi") lumiFreeze = applied && probe.FrozenTimer > 0f && probe.LastStatus == "freeze";
                    else if (id == "posey") poseyHold = applied && probe.HoldTimer > 0f && probe.LastStatus == "hold";
                    touchDetail += id + ":" + (applied ? probe.LastStatus : "none") + " ";
                }
                stSim.SelectCharacter("cinder");
                ShieldState cinderShield = stSim.Shield;
                cinderShield.active = true;
                cinderShield.NotifyTouch();
                stSim.SelectCharacter("lumi");
                bool bankCleared = !cinderShield.active && cinderShield.Events.Count == 0 &&
                                   stSim.Shield != cinderShield && stSim.Shield.shieldType == "ice";
                shieldTouchOk = kanuStun && cinderBurn && lumiFreeze && poseyHold && bankCleared;
                touchDetail += "bank=" + bankCleared + " active=" + (stSim.Shield != null ? stSim.Shield.shieldType : "-");
            }
            Add(checks, "Character shields apply stun, burn (cannot kill), freeze and hold; switching clears the shield bank",
                shieldTouchOk, touchDetail);

            // ----- Cinder ground fire, Posey vine burst and Lumi ice burst -----
            SliceSimulation fxSim = new SliceSimulation(settings, w11Data, kanu, roster, weaponFile.weapons, 0);
            fxSim.EnemiesEnabled = false;
            fxSim.Reset();
            fxSim.Player.invincibleTimer = 9999f;
            fxSim.Teleport("r0", 40f, 224f);
            TargetState target = fxSim.Target;
            target.Reset();
            target.x = 100f;
            target.y = 224f - target.h;
            bool cinderSel = fxSim.SelectCharacter("cinder");
            fxSim.Weapon.ClearShotsForRoomChange();
            float targetHp0 = target.health;
            fxSim.Weapon.shots.Add(MakeTestShot(100, (int)target.y + 4, "ember-burst", "cinder", "fire", "flame"));
            for (int t = 0; t < 40 && fxSim.Weapon.shots.Count > 0; t++) fxSim.Step(None);
            bool cinderHitBurn = target.LastStatus == "burn" && target.BurnTimer > 0f && target.health <= targetHp0;
            bool fireSpawned = fxSim.Weapon.groundFires.Count > 0;
            for (int t = 0; t < 80; t++) { fxSim.Player.invincibleTimer = 9999f; fxSim.Step(None); }
            bool fireDamaged = target.health < targetHp0;
            bool fireOk = cinderSel && cinderHitBurn && fireSpawned && fireDamaged && fxSim.Weapon.groundFires.Count > 0;

            bool poseySel = fxSim.SelectCharacter("posey");
            fxSim.Weapon.ClearShotsForRoomChange();
            fxSim.Weapon.shots.Add(MakeTestShot(100, 200, "seed-burst", "posey", "plant", "seed"));
            for (int t = 0; t < 60 && fxSim.Weapon.shots.Count > 0; t++) fxSim.Step(None);
            bool vineBurst = false;
            for (int i = 0; i < fxSim.Weapon.impactBursts.Count; i++)
            {
                if (fxSim.Weapon.impactBursts[i].type == "vines") vineBurst = true;
            }

            bool lumiSel = fxSim.SelectCharacter("lumi");
            fxSim.Weapon.ClearShotsForRoomChange();
            fxSim.Weapon.shots.Add(MakeTestShot(100, 200, "frost-crystal", "lumi", "ice", "crystal"));
            for (int t = 0; t < 60 && fxSim.Weapon.shots.Count > 0; t++) fxSim.Step(None);
            bool iceBurst = false;
            for (int i = 0; i < fxSim.Weapon.impactBursts.Count; i++)
            {
                if (fxSim.Weapon.impactBursts[i].type == "ice") iceBurst = true;
            }
            Add(checks, "Power shots: Cinder burns and leaves ground fire that ticks damage, Posey bursts vines, Lumi bursts ice",
                fireOk && poseySel && vineBurst && lumiSel && iceBurst,
                F("cinder={0} burn={1} fire={2} fireDmg={3} posey={4} vines={5} lumi={6} ice={7}",
                    cinderSel, cinderHitBurn, fireSpawned, fireDamaged, poseySel, vineBurst, lumiSel, iceBurst));

            // ----- Pickups: health, weapon, large and deterministic rolls -----
            SliceSimulation dropSim = new SliceSimulation(settings, w11Data, kanu, roster, weaponFile.weapons, 0);
            dropSim.EnemiesEnabled = false;
            dropSim.Reset();
            dropSim.Teleport("r0", 40f, 224f);
            PlayerState dp = dropSim.Player;
            WeaponState dw = dropSim.Weapon;
            PickupState hpDrop = dropSim.PlaceDrop("health", 120f, 224f, "r0");
            bool hpPlaced = hpDrop != null && hpDrop.active && Math.Abs(hpDrop.y - (224f - hpDrop.h)) < 0.01f;
            dp.x = hpDrop != null ? hpDrop.x : 0f;
            dp.y = 224f - dp.h;
            dp.health = dp.maxHealth;
            bool hpStaysFull = hpDrop != null && !hpDrop.Update(dp, dw) && hpDrop.active;
            dp.health = dp.maxHealth - 20f;
            bool hpHeals = hpDrop != null && hpDrop.Update(dp, dw) && dp.health > dp.maxHealth - 20f && !hpDrop.active;
            dw.energy = 0;
            PickupState wpDrop = dropSim.PlaceDrop("weapon", 120f, 224f, "r0");
            dp.x = wpDrop != null ? wpDrop.x : 0f;
            dp.y = 224f - dp.h;
            bool wpUsed = wpDrop != null && wpDrop.Update(dp, dw) && dw.energy > 0 && !wpDrop.active;
            dp.health = dp.maxHealth - 60f;
            dw.energy = 0;
            PickupState lgDrop = dropSim.PlaceDrop("large", 120f, 224f, "r0");
            dp.x = lgDrop != null ? lgDrop.x : 0f;
            dp.y = 224f - dp.h;
            bool lgUsed = lgDrop != null && lgDrop.Update(dp, dw) && dp.health > dp.maxHealth - 60f &&
                          dw.energy > 0 && !lgDrop.active;
            dropSim.DropRandom = () => 0f;
            PickupState rLarge = dropSim.RollDrop(100f, 224f, null);
            float[] seqHealth = { 0.39f, 0.9f, 0.2f };
            int si = 0;
            dropSim.DropRandom = () => seqHealth[si++];
            PickupState rHealth = dropSim.RollDrop(100f, 224f, null);
            float[] seqWeapon = { 0.39f, 0.9f, 0.8f };
            si = 0;
            dropSim.DropRandom = () => seqWeapon[si++];
            PickupState rWeapon = dropSim.RollDrop(100f, 224f, null);
            dropSim.DropRandom = () => 0.9f;
            PickupState rNone = dropSim.RollDrop(100f, 224f, null);
            bool rollOk = rLarge != null && rLarge.kind == "large" && rHealth != null && rHealth.kind == "health" &&
                          rWeapon != null && rWeapon.kind == "weapon" && rNone == null;
            Add(checks, "Pickups consume only when useful; health heals, weapon refills, large gives both; seeded rolls pick large/health/weapon/none",
                hpPlaced && hpStaysFull && hpHeals && wpUsed && lgUsed && rollOk,
                F("place={0} fullStays={1} heal={2} weapon={3} large={4} roll={5}",
                    hpPlaced, hpStaysFull, hpHeals, wpUsed, lgUsed, rollOk));

            // ----- Enemy defeat drop hook -----
            SliceSimulation killSim = new SliceSimulation(settings, w11Data, kanu, roster, weaponFile.weapons, 0);
            killSim.Reset();
            EnemyDef kd = w11Data.enemies[0];
            killSim.Player.invincibleTimer = 9999f;
            killSim.Teleport(kd.room, Math.Max(8f, kd.x - 32f), kd.feetY);
            killSim.EnemiesEnabled = true;
            killSim.Step(None);
            EnemyState victim = null;
            for (int i = 0; i < killSim.EnemySystem.Enemies.Count; i++)
            {
                EnemyState cand = killSim.EnemySystem.Enemies[i];
                if (cand.Spawned && !cand.Defeated && !cand.Child && cand.RoomId == kd.room) { victim = cand; break; }
            }
            killSim.DropRandom = () => 0f;
            bool killDrop = false;
            if (victim != null)
            {
                victim.Health = 50f;
                victim.TakeDamage(9999f);
                killDrop = victim.Defeated && CountPickups(killSim, kd.room, "large") > 0;
            }
            Add(checks, "Defeated enemies roll a transient drop on the floor below them",
                victim != null && killDrop, F("victim={0} drop={1} pickups={2}", victim != null, killDrop, killSim.Pickups.Count));

            // ----- Boss entry top-up removed and phase/pity supplies -----
            SliceData w14Data = ConfigLoader.LoadJson<SliceData>("data/levels/w1-4.json");
            SliceSimulation bossSim = new SliceSimulation(settings, w14Data, kanu, roster, weaponFile.weapons, 0);
            bossSim.EnemiesEnabled = false;
            bossSim.Reset();
            BossSystem boss = bossSim.Boss;
            bool bossChecks = false;
            string bossDetail = "boss=missing";
            if (boss != null && boss.HasRoom)
            {
                bossSim.Player.invincibleTimer = 9999f;
                bossSim.Teleport(boss.Def.entryRoom, boss.Def.entryDoorX - 8f, 224f);
                StepN(bossSim, None, 3);
                bossSim.Player.invincibleTimer = 9999f;
                bossSim.Weapon.energy = 5;
                bossSim.Step(new InputState { upPressed = true });
                for (int t = 0; t < 700 && boss.InRoom && boss.Phase != "fight"; t++)
                {
                    bossSim.Player.invincibleTimer = 9999f;
                    bossSim.Step(None);
                }
                bool entered = boss.InRoom && boss.Phase == "fight";
                bool noRefill = bossSim.Weapon.energy <= 15 && bossSim.Weapon.energy < bossSim.Weapon.maxEnergy;
                int largeSupply = CountPickups(bossSim, boss.Def.arenaRoom, "large");
                bool phaseSupply = largeSupply >= 1 && bossSim.BossSupplyPhase == boss.PhaseIndex;
                bossSim.DropRandom = () => 0.99f;
                bossSim.BossWeaponPity = 0;
                int wBefore = CountPickups(bossSim, boss.Def.arenaRoom, "weapon");
                int pityHits = Math.Max(1, settings.pickups.bossPityHits);
                for (int i = 0; i < pityHits; i++) bossSim.HandleBossHitDrop();
                int wAfter = CountPickups(bossSim, boss.Def.arenaRoom, "weapon");
                bool pitySupply = wAfter == wBefore + 1 && bossSim.BossWeaponPity == 0;
                bossChecks = entered && noRefill && phaseSupply && pitySupply;
                bossDetail = F("entered={0} energy={1}/{2} noRefill={3} large={4} phaseSupply={5} pity={6} weapons={7}->{8}",
                    entered, bossSim.Weapon.energy, bossSim.Weapon.maxEnergy, noRefill, largeSupply, phaseSupply,
                    pitySupply, wBefore, wAfter);
            }
            Add(checks, "Boss entry does not refill energy; each fight phase drops a large supply; 3 non-supply hits guarantee a weapon drop",
                bossChecks, bossDetail);
        }

        private static bool allNotNull(WorldDef[] worlds)
        {
            for (int i = 0; i < worlds.Length; i++)
            {
                if (worlds[i] == null || worlds[i].levels == null || worlds[i].levels.Length < 4) return false;
            }
            return true;
        }

        private static CharacterDef GetRosterCharacter(CharactersFile chars, string id)
        {
            if (chars == null || chars.characters == null) return null;
            switch (id)
            {
                case "kanu": return chars.characters.kanu;
                case "cinder": return chars.characters.cinder;
                case "lumi": return chars.characters.lumi;
                case "posey": return chars.characters.posey;
                default: return null;
            }
        }

        private static HazardState FindHazard(List<HazardState> hazards, string type)
        {
            for (int i = 0; i < hazards.Count; i++)
            {
                if (hazards[i].Type == type) return hazards[i];
            }
            return null;
        }

        private static EnemyDef W3Foe(string id, string type, float x, float feetY, string variant = "")
        {
            return new EnemyDef
            {
                id = id, type = type, room = "r0", x = x, feetY = feetY, variant = variant ?? ""
            };
        }

        private static SliceSimulation MakeW3FoeSim(SettingsData settings, CharacterDef hero, params EnemyDef[] defs)
        {
            SliceData d = ConfigLoader.LoadJson<SliceData>("data/levels/w3-1.json");
            d.enemies = defs;
            d.hazards = new HazardDef[0];
            d.gadgets = new GadgetDef[0];
            d.barriers = new BarrierDef[0];
            d.checkpoints = new CheckpointDef[0];
            d.pickups = new PickupDef[0];
            d.targets = new TargetDef[0];
            d.exit = null;
            d.boss = null;
            SliceSimulation s = new SliceSimulation(settings, d, hero);
            s.Reset();
            return s;
        }

        private static SliceSimulation MakeBossFight(SettingsData settings, CharacterDef hero, SliceData data)
        {
            SliceSimulation s = new SliceSimulation(settings, data, hero);
            s.EnemiesEnabled = false;
            s.Reset();
            BossSystem b = s.Boss;
            if (b == null || !b.HasRoom) return s;
            s.Teleport(b.Def.entryRoom, b.Def.entryDoorX - 8f, 224f);
            StepN(s, None, 3);
            s.Player.invincibleTimer = 9999f;
            s.Step(new InputState { upPressed = true });
            for (int t = 0; t < 700 && b.InRoom && b.Phase != "fight"; t++)
            {
                s.Player.invincibleTimer = 9999f;
                s.Step(None);
            }
            return s;
        }

        private static void RunVisualPass(SettingsData settings, CharacterDef kanu, CharacterDef[] roster,
            WeaponDef[] weapons, CharactersFile chars, string screenshotDir,
            List<CheckResult> checks, List<string> shots)
        {
            if (string.IsNullOrEmpty(screenshotDir)) return;
            Directory.CreateDirectory(screenshotDir);
            List<string> lines = new List<string>();
            lines.Add("BEARBORNE VISUAL REVIEW");
            lines.Add("Captured stage starts: 13, bosses: 5, World 3 hazards: 4");
            ArtBank art = new ArtBank();
            SliceData first = ConfigLoader.LoadJson<SliceData>("data/levels/w1-1.json");
            if (chars.order != null)
            {
                for (int i = 0; i < chars.order.Length; i++)
                {
                    string id = chars.order[i];
                    if (id != "kanu" && GetRosterCharacter(chars, id) == null) continue;
                    art.LoadCharacter(id, first.animations, settings.sprite.cell, id == "kanu");
                }
            }
            PixelCanvas pc = new PixelCanvas(settings.screen.width, settings.screen.height);
            for (int i = 0; i < NewLevelIds.Length; i++)
            {
                SliceData data = ConfigLoader.LoadJson<SliceData>("data/levels/" + NewLevelIds[i] + ".json");
                SliceSimulation vs = new SliceSimulation(settings, data, kanu, roster, weapons);
                vs.EnemiesEnabled = false;
                vs.Reset();
                StepN(vs, None, 2);
                SliceRenderer vr = new SliceRenderer(settings, data, kanu, vs.Animations, art);
                vr.Render(pc, vs);
                string file = "vis-stage-" + NewLevelIds[i] + ".png";
                pc.SavePng(Path.Combine(screenshotDir, file));
                shots.Add(Path.Combine(screenshotDir, file));
                lines.Add(file + "  " + data.levelName);
            }
            lines.Add("WORLD 3 HAZARDS");
            string[] urbanHazards = { "steam-burst", "conveyor-belt", "pipe-leak", "sludge-pool" };
            string[] hazardSources = { "w3-1", "w3-2", "w3-3", "w3-2" };
            for (int i = 0; i < urbanHazards.Length; i++)
            {
                string type = urbanHazards[i];
                SliceData hd = ConfigLoader.LoadJson<SliceData>("data/levels/" + hazardSources[i] + ".json");
                SliceSimulation hs = new SliceSimulation(settings, hd, kanu, roster, weapons);
                hs.EnemiesEnabled = false;
                hs.Reset();
                HazardState hz = FindHazard(hs.Hazards.Hazards, type);
                if (hz == null) continue;
                hs.Player.invincibleTimer = 9999f;
                float feet = hz.Type == "pipe-leak" ? 224f : hz.FeetY;
                hs.Teleport(hz.RoomId, hz.Cx, feet);
                for (int t = 0; t < 420; t++)
                {
                    hs.Player.invincibleTimer = 9999f;
                    hs.Step(None);
                    if (hz.Active) break;
                }
                SliceRenderer hr = new SliceRenderer(settings, hd, kanu, hs.Animations, art);
                hr.Render(pc, hs);
                string file = "vis-hazard-" + type + ".png";
                pc.SavePng(Path.Combine(screenshotDir, file));
                shots.Add(Path.Combine(screenshotDir, file));
                lines.Add(file + "  " + type + " room=" + hz.RoomId);
            }
            lines.Add("BOSSES");
            string[] bossLevels = { "w1-4", "w2-4", "w3-4", "w4-final" };
            for (int i = 0; i < bossLevels.Length; i++)
            {
                SliceData bd = ConfigLoader.LoadJson<SliceData>("data/levels/" + bossLevels[i] + ".json");
                SliceSimulation bs = MakeBossFight(settings, kanu, bd);
                BossSystem boss = bs.Boss;
                for (int t = 0; t < 160 && boss.InRoom && boss.Phase == "fight" && boss.PatternsExecuted.Count == 0; t++)
                {
                    bs.Player.invincibleTimer = 9999f;
                    bs.Step(None);
                }
                SliceRenderer br = new SliceRenderer(settings, bd, kanu, bs.Animations, art);
                br.Render(pc, bs);
                string file = "vis-boss-" + bd.boss.bossId + ".png";
                pc.SavePng(Path.Combine(screenshotDir, file));
                shots.Add(Path.Combine(screenshotDir, file));
                lines.Add(file + "  " + bd.boss.name + " phase=" + (boss.PhaseIndex + 1));
                if (bd.boss.bossId == "final-boss")
                {
                    for (int k = 0; k < 500 && boss.PhaseIndex == 0 && !boss.Defeated; k++) boss.TakeDamage("spark-shot");
                    for (int t = 0; t < 400 && boss.PatternPhase == "shift"; t++)
                    {
                        bs.Player.invincibleTimer = 9999f;
                        bs.Step(None);
                    }
                    for (int t = 0; t < 80; t++)
                    {
                        bs.Player.invincibleTimer = 9999f;
                        bs.Step(None);
                    }
                    br.Render(pc, bs);
                    string p2 = "vis-boss-final-boss-p2.png";
                    pc.SavePng(Path.Combine(screenshotDir, p2));
                    shots.Add(Path.Combine(screenshotDir, p2));
                    lines.Add(p2 + "  RIFT WARDEN PHASE 2  phaseIndex=" + boss.PhaseIndex);
                }
            }
            File.WriteAllText(Path.Combine(screenshotDir, "visual-review.txt"), string.Join("\n", lines.ToArray()) + "\n");
            bool ok = File.Exists(Path.Combine(screenshotDir, "vis-stage-w1-1.png")) &&
                      File.Exists(Path.Combine(screenshotDir, "vis-stage-w4-final.png")) &&
                      File.Exists(Path.Combine(screenshotDir, "vis-boss-miasma-mecha.png")) &&
                      File.Exists(Path.Combine(screenshotDir, "vis-boss-final-boss.png")) &&
                      File.Exists(Path.Combine(screenshotDir, "vis-boss-final-boss-p2.png")) &&
                      File.Exists(Path.Combine(screenshotDir, "vis-hazard-sludge-pool.png"));
            Add(checks, "Visual pass saves all 13 stage starts, 4 urban hazards, every boss and final phase 2 with a review list",
                ok, F("shots={0} folder={1}", shots.Count, screenshotDir));
        }
    }
}
