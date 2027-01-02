using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;

namespace Bearborne
{
    // Scripted end-to-end playtest of the built game. It drives the real menu
    // handlers, save system, simulation, renderer and audio bank. Combat uses
    // real shots and boss patterns with temporary invincibility so the run is
    // repeatable; stage rooms are reached with the test teleport helper.
    public partial class BearborneGame
    {
        private bool playtestMode;
        private bool playtestContinue;
        private string playtestRoot = "";
        private string playtestShotDir = "";
        private int playtestPassCount;
        private int playtestFailCount;
        private string lastBossDetail = "";
        private string lastUiSound = "";
        private readonly List<PlaytestCheck> playtestChecks = new List<PlaytestCheck>();

        private class PlaytestCheck
        {
            public string name;
            public bool ok;
            public string detail;
        }

        private static string PF(string format, params object[] args)
        {
            return string.Format(format, args);
        }

        private void Check(string name, bool ok, string detail = "")
        {
            PlaytestCheck c = new PlaytestCheck { name = name, ok = ok, detail = detail ?? "" };
            playtestChecks.Add(c);
            if (ok) playtestPassCount++; else playtestFailCount++;
            Debug.Log("PLAYTEST " + (ok ? "PASS " : "FAIL ") + name + (c.detail.Length > 0 ? " | " + c.detail : ""));
        }

        private void Shot(string name)
        {
            if (canvas == null || string.IsNullOrEmpty(playtestShotDir)) return;
            RenderNow();
            canvas.SavePng(Path.Combine(playtestShotDir, name + ".png"));
        }

        private void PlaytestWriteLoadError(string error)
        {
            try
            {
                if (string.IsNullOrEmpty(playtestRoot)) return;
                Directory.CreateDirectory(playtestRoot);
                File.WriteAllText(Path.Combine(playtestRoot, playtestContinue ? "phase2-load-error.txt" : "phase1-load-error.txt"), error ?? "");
            }
            catch (Exception) { }
        }

        private int PlaytestRun()
        {
            if (string.IsNullOrEmpty(playtestRoot))
            {
                Debug.LogError("PLAYTEST missing root directory.");
                return 4;
            }
            Directory.CreateDirectory(playtestRoot);
            playtestShotDir = Path.Combine(playtestRoot, "shots");
            Directory.CreateDirectory(playtestShotDir);
            try
            {
                if (playtestContinue) RunPlaytestContinue();
                else RunPlaytestPhase1();
            }
            catch (Exception ex)
            {
                Check("Unhandled exception during playtest", false, ex.ToString());
                Debug.LogException(ex);
            }
            WritePlaytestReport(playtestContinue ? "phase2" : "phase1");
            Debug.Log(PF("PLAYTEST DONE {0} passed={1} failed={2}", playtestContinue ? "phase2" : "phase1", playtestPassCount, playtestFailCount));
            return playtestFailCount == 0 ? 0 : 3;
        }

        private void WritePlaytestReport(string phase)
        {
            try
            {
                StringBuilder txt = new StringBuilder();
                txt.AppendLine("BEARBORNE BUILT-GAME PLAYTEST - " + phase.ToUpperInvariant());
                txt.AppendLine(PF("Passed: {0}  Failed: {1}", playtestPassCount, playtestFailCount));
                txt.AppendLine("Combat assist: real weapon shots and boss patterns; player kept invincible.");
                txt.AppendLine("Movement shortcut: test teleport helper for exit rooms and boss doors.");
                txt.AppendLine("");
                for (int i = 0; i < playtestChecks.Count; i++)
                {
                    PlaytestCheck c = playtestChecks[i];
                    txt.AppendLine((c.ok ? "PASS  " : "FAIL  ") + c.name + (c.detail.Length > 0 ? " | " + c.detail : ""));
                }
                File.WriteAllText(Path.Combine(playtestRoot, phase + "-report.txt"), txt.ToString());

                StringBuilder json = new StringBuilder();
                json.AppendLine("{");
                json.AppendLine("  \"phase\": \"" + phase + "\",");
                json.AppendLine("  \"passed\": " + playtestPassCount + ",");
                json.AppendLine("  \"failed\": " + playtestFailCount + ",");
                json.AppendLine("  \"assist\": \"invincible player; teleport to exit room and boss door\",");
                json.AppendLine("  \"checks\": [");
                for (int i = 0; i < playtestChecks.Count; i++)
                {
                    PlaytestCheck c = playtestChecks[i];
                    json.AppendLine("    {\"ok\": " + (c.ok ? "true" : "false") + ", \"name\": \"" + JsonEscape(c.name) +
                        "\", \"detail\": \"" + JsonEscape(c.detail) + "\"}" + (i + 1 < playtestChecks.Count ? "," : ""));
                }
                json.AppendLine("  ]");
                json.AppendLine("}");
                File.WriteAllText(Path.Combine(playtestRoot, phase + "-report.json"), json.ToString());
            }
            catch (Exception ex)
            {
                Debug.LogException(ex);
            }
        }

        private static string JsonEscape(string value)
        {
            if (string.IsNullOrEmpty(value)) return "";
            StringBuilder sb = new StringBuilder(value.Length + 8);
            for (int i = 0; i < value.Length; i++)
            {
                char ch = value[i];
                if (ch == '"' || ch == '\\') sb.Append('\\').Append(ch);
                else if (ch == '\n') sb.Append("\\n");
                else if (ch == '\r') sb.Append("\\r");
                else if (ch == '\t') sb.Append("\\t");
                else if (ch < 32) sb.Append(' ');
                else sb.Append(ch);
            }
            return sb.ToString();
        }

        // Runs one Playing frame without OS keyboard input. The stage-clear and
        // game-over hooks are the same handlers used by HandleNormalFrame.
        private void PlayStep(InputState input)
        {
            if (mode != UiMode.Playing) return;
            sim.Step(input);
            FlushSounds();
            if (art != null && sim.ActiveCharacter != null) art.UseCharacter(sim.ActiveCharacter.id);
            if (sim.StageCleared) EnterStageClear();
            else if (sim.GameOver) EnterGameOver();
            UpdateMusic();
            if (audio != null) audio.Update(StepDt);
        }

        private bool PickTitle(string label)
        {
            for (int guard = 0; guard < 16; guard++)
            {
                string[] opts = TitleOptions();
                int want = Array.IndexOf(opts, label);
                if (want < 0) return false;
                int cur = Mathf.Clamp(stageSelection, 0, opts.Length - 1);
                if (cur == want)
                {
                    HandleTitle(false, false, true);
                    return true;
                }
                HandleTitle(false, true, false);
            }
            return false;
        }

        private bool MoveWorldSelection(int idx)
        {
            for (int guard = 0; guard < 12 && worldSelection != idx; guard++)
            {
                int col = worldSelection % 2;
                int row = worldSelection / 2;
                int tc = idx % 2;
                int tr = idx / 2;
                if (row != tr) HandleWorldSelect(tr < row, tr > row, false, false, false, false);
                else if (col != tc) HandleWorldSelect(false, false, tc < col, tc > col, false, false);
                else break;
            }
            return worldSelection == idx;
        }

        private bool EnterStageFromWorldSelect(int world, int stage)
        {
            if (mode != UiMode.WorldSelect) return false;
            if (!MoveWorldSelection(world)) return false;
            HandleWorldSelect(false, false, false, false, true, false);
            if (mode != UiMode.StageList) return false;
            for (int guard = 0; guard < 8 && stageSelection != stage; guard++)
            {
                HandleStageList(false, true, false, false, false, false);
            }
            if (stageSelection != stage) return false;
            HandleStageList(false, false, false, false, true, false);
            return mode == UiMode.Playing;
        }

        private bool StageClearToWorldSelect()
        {
            if (mode != UiMode.StageClear) return false;
            HandleStageClear(false, false, true, false);
            return mode == UiMode.WorldSelect;
        }

        private bool ClearStageViaExit(string shotName)
        {
            if (sim == null || sim.Exit == null || mode != UiMode.Playing) return false;
            ExitState exit = sim.Exit;
            sim.Teleport(exit.RoomId, Math.Max(8f, exit.Box.x - 64f), 224f);
            for (int i = 0; i < 24 && mode == UiMode.Playing; i++) PlayStep(new InputState());
            for (int t = 0; t < 900 && mode == UiMode.Playing && !sim.StageCleared; t++)
            {
                sim.Player.invincibleTimer = 9999f;
                PlayStep(new InputState { right = true });
            }
            bool ok = mode == UiMode.StageClear && sim.StageCleared;
            if (ok && !string.IsNullOrEmpty(shotName)) Shot(shotName);
            return ok;
        }

        private bool lastGemEase;
        private int lastPhase1Segments;
        private int lastPhase2Segments;
        private float lastPhase2Tempo;

        private static bool HasGemId(IEnumerable<string> ids, string id)
        {
            if (ids == null) return false;
            foreach (string value in ids)
            {
                if (value == id) return true;
            }
            return false;
        }

        // Walks through the real gem pickup in its bonus room and returns true
        // only when the pickup is consumed and counted by the simulation.
        private bool CollectStageGem(string expectedGemId, string shotName, out string detail)
        {
            detail = "";
            if (sim == null || mode != UiMode.Playing)
            {
                detail = "not playing";
                return false;
            }
            PickupState gem = null;
            for (int i = 0; i < sim.Pickups.Count; i++)
            {
                PickupState p = sim.Pickups[i];
                if (p != null && p.kind == "gem" && p.gemId == expectedGemId && p.active) { gem = p; break; }
            }
            if (gem == null)
            {
                detail = "gem pickup missing: " + expectedGemId;
                return false;
            }
            sim.Teleport(gem.roomId, Math.Max(8f, gem.spawnX - 28f), gem.spawnFeetY);
            for (int i = 0; i < 16 && mode == UiMode.Playing; i++)
            {
                sim.Player.invincibleTimer = 9999f;
                PlayStep(new InputState());
            }
            int walkTicks = 0;
            while (gem.active && walkTicks < 180 && mode == UiMode.Playing)
            {
                sim.Player.invincibleTimer = 9999f;
                PlayStep(new InputState { right = true });
                walkTicks++;
            }
            for (int i = 0; i < 8 && mode == UiMode.Playing; i++)
            {
                sim.Player.invincibleTimer = 9999f;
                PlayStep(new InputState());
            }
            bool ok = !gem.active && sim.GemsCollected >= 1 && HasGemId(sim.CollectedGemIds, expectedGemId);
            if (ok && !string.IsNullOrEmpty(shotName)) Shot(shotName);
            detail = PF("room={0} walkTicks={1} active={2} gems={3} ids=[{4}] x={5:0.#}",
                gem.roomId, walkTicks, gem.active, sim.GemsCollected, string.Join(",", sim.CollectedGemIds), sim.Player.x);
            return ok;
        }

        private bool DefeatBoss(string expectedBossId, string expectedSister, bool finalBoss, bool expectGemEase,
            string expectedMusic, string bossShot, string phase2Shot, out string detail)
        {
            lastBossDetail = "";
            lastGemEase = false;
            lastPhase1Segments = 0;
            lastPhase2Segments = 0;
            lastPhase2Tempo = 0f;
            BossSystem boss = sim.Boss;
            if (boss == null || !boss.HasRoom || boss.Def.bossId != expectedBossId)
            {
                detail = "boss data missing";
                return false;
            }
            sim.Teleport(boss.Def.entryRoom, boss.Def.entryDoorX - 8f, 224f);
            PlayStep(new InputState());
            PlayStep(new InputState());
            PlayStep(new InputState { upPressed = true });
            for (int i = 0; i < 6 && mode == UiMode.Playing; i++) PlayStep(new InputState());
            bool entered = boss.InRoom && sim.CurrentRoomId == boss.Def.arenaRoom;
            if (!entered)
            {
                detail = PF("entry failed room={0} inRoom={1}", sim.CurrentRoomId, boss.InRoom);
                return false;
            }

            int guard = 0;
            int shotsStart = sim.Weapon.fired;
            int maxTicks = finalBoss ? 36000 : 16000;
            Dictionary<string, int> patternsSeen = new Dictionary<string, int>();
            string bossMusic = "";
            string phase2Music = "";
            bool sawBossShot = false;
            bool sawPhase2Shot = false;
            bool sawShift = false;
            int shiftTicks = 0;
            int firedAtShift = 0;
            bool recordedShiftStart = false;
            bool gemEaseAtEntry = boss.GemEaseActive;
            int phase1Segments = boss.MaxSegments;
            int phase2Segments = 0;
            float phase2Tempo = 0f;

            while (guard < maxTicks && mode == UiMode.Playing && boss.InRoom && !boss.Defeated)
            {
                sim.Player.invincibleTimer = 9999f;
                if (boss.Phase == "fight" && bossMusic.Length == 0 && audio != null) bossMusic = audio.CurrentMusic ?? "";
                if (finalBoss && boss.PatternPhase == "shift")
                {
                    sawShift = true;
                    shiftTicks++;
                    if (!recordedShiftStart) { recordedShiftStart = true; firedAtShift = sim.Weapon.fired - shotsStart; }
                }
                if (finalBoss && boss.PhaseIndex > 0 && audio != null && audio.CurrentMusic == "boss-rift-warden-p2")
                {
                    phase2Music = audio.CurrentMusic;
                }
                if (finalBoss && boss.PhaseIndex > 0)
                {
                    phase2Segments = boss.MaxSegments;
                    phase2Tempo = boss.Tempo();
                }
                CopyPatternCounts(boss, patternsSeen);

                // Supplies replace the old boss-entry refill: when energy is
                // spent, walk to the nearest weapon or large supply and take it.
                bool lowEnergy = sim.Weapon.energy < sim.Weapon.CostFor(0);
                PickupState fetchSupply = lowEnergy ? NearestEnergySupply(boss.Def.arenaRoom) : null;
                if (fetchSupply != null)
                {
                    float tx = fetchSupply.x + fetchSupply.w / 2f;
                    float dx = tx - sim.Player.CenterX;
                    PlayStep(new InputState { left = dx < -2f, right = dx > 2f });
                }
                bool canHit = fetchSupply == null && boss.Targetable && !boss.Defeated && boss.PatternPhase != "shift";
                if (canHit)
                {
                    bool wantRight = boss.CenterX >= sim.Player.CenterX;
                    bool facingOk = wantRight ? sim.Player.facing >= 0 : sim.Player.facing <= 0;
                    if (!facingOk)
                    {
                        PlayStep(new InputState { right = wantRight, left = !wantRight });
                    }
                    else if (sim.Weapon.shots.Count == 0 && sim.Weapon.energy > 0 && !sim.Weapon.charging)
                    {
                        PlayStep(new InputState { shootPressed = true, shoot = true });
                        if (mode == UiMode.Playing)
                        {
                            sim.Player.invincibleTimer = 9999f;
                            PlayStep(new InputState());
                        }
                    }
                    else
                    {
                        PlayStep(new InputState());
                    }
                }
                else
                {
                    PlayStep(new InputState());
                }
                guard++;

                if (!sawBossShot && boss.Phase == "fight" && boss.Targetable && boss.Pattern != null)
                {
                    sawBossShot = true;
                    if (!string.IsNullOrEmpty(bossShot)) Shot(bossShot);
                }
                if (finalBoss && boss.PhaseIndex > 0 && boss.Targetable && boss.Pattern != null && !sawPhase2Shot)
                {
                    sawPhase2Shot = true;
                    if (!string.IsNullOrEmpty(phase2Shot)) Shot(phase2Shot);
                }
                if (boss.Targetable && fetchSupply == null && sim.Weapon.energy < sim.Weapon.CostFor(0) &&
                    sim.Weapon.shots.Count == 0 && NearestEnergySupply(boss.Def.arenaRoom) == null) break;
            }

            int wait = 0;
            while (mode == UiMode.Playing && boss.Phase != "cleared" && wait < 1500)
            {
                sim.Player.invincibleTimer = 9999f;
                PlayStep(new InputState());
                wait++;
            }
            CopyPatternCounts(boss, patternsSeen);
            if (finalBoss && audio != null && audio.CurrentMusic == "boss-rift-warden-p2") phase2Music = audio.CurrentMusic;

            int shotsFired = sim.Weapon.fired - shotsStart;
            int patternTotal = 0;
            StringBuilder names = new StringBuilder();
            foreach (KeyValuePair<string, int> pair in patternsSeen)
            {
                patternTotal += pair.Value;
                if (names.Length > 0) names.Append(",");
                names.Append(pair.Key).Append("x").Append(pair.Value);
            }
            bool musicOk = audio == null || bossMusic == expectedMusic;
            bool patternsOk = patternsSeen.Count >= 2;
            if (expectedBossId == "miasma-mecha") patternsOk = patternsSeen.ContainsKey("sludge-wave") &&
                patternsSeen.ContainsKey("spinning-saw") && patternsSeen.ContainsKey("steam-vents");
            bool phase2Ok = !finalBoss || (boss.PhaseIndex == 1 && boss.PhaseChanges >= 1 && sawShift &&
                phase2Music == "boss-rift-warden-p2" && sawPhase2Shot && patternsSeen.Count >= 3);
            bool easeOk = !expectGemEase || (gemEaseAtEntry && phase1Segments == 9 && phase2Segments == 9 &&
                Math.Abs(phase2Tempo - 0.85f) < 0.01f);
            bool defeated = boss.Defeated && boss.Phase == "cleared" && boss.UnlockedSister == expectedSister;
            lastGemEase = gemEaseAtEntry;
            lastPhase1Segments = phase1Segments;
            lastPhase2Segments = phase2Segments;
            lastPhase2Tempo = phase2Tempo;
            detail = PF("entered={0} defeated={1} phase={2} phaseIndex={3} sister={4} shots={5} energy={6} music={7} musicOk={8} patterns=[{9}] phase2Ok={10} guard={11} shiftTicks={12} gemEase={13} segs={14}/{15} p2tempo={16:0.00}",
                entered, boss.Defeated, boss.Phase, boss.PhaseIndex, boss.UnlockedSister, shotsFired, sim.Weapon.energy,
                bossMusic, musicOk, names, phase2Ok, guard, shiftTicks, gemEaseAtEntry, phase1Segments, phase2Segments, phase2Tempo);
            lastBossDetail = detail;
            return defeated && musicOk && patternsOk && phase2Ok && easeOk;
        }

        private PickupState NearestEnergySupply(string roomId)
        {
            PickupState best = null;
            float bestDist = float.MaxValue;
            for (int i = 0; i < sim.Pickups.Count; i++)
            {
                PickupState p = sim.Pickups[i];
                if (p == null || !p.active || p.roomId != roomId) continue;
                if (p.kind != "weapon" && p.kind != "large") continue;
                float dist = Math.Abs(p.x + p.w / 2f - sim.Player.CenterX);
                if (dist < bestDist) { bestDist = dist; best = p; }
            }
            return best;
        }

        private static void CopyPatternCounts(BossSystem boss, Dictionary<string, int> into)
        {
            foreach (KeyValuePair<string, int> pair in boss.PatternsExecuted)
            {
                int old;
                into.TryGetValue(pair.Key, out old);
                if (pair.Value > old) into[pair.Key] = pair.Value;
            }
        }

        private bool ExitBossStage(string shotName)
        {
            BossSystem boss = sim.Boss;
            int t = 0;
            while (t < 1500 && mode == UiMode.Playing && sim.CurrentRoomId == boss.Def.arenaRoom)
            {
                sim.Player.invincibleTimer = 9999f;
                PlayStep(new InputState { left = true });
                t++;
            }
            bool leftArena = sim.CurrentRoomId != boss.Def.arenaRoom;
            if (!leftArena)
            {
                lastBossDetail += PF(" exitStuckArena x={0:0} room={1}", sim.Player.x, sim.CurrentRoomId);
                return false;
            }
            t = 0;
            while (t < 1500 && mode == UiMode.Playing && !sim.StageCleared)
            {
                sim.Player.invincibleTimer = 9999f;
                PlayStep(new InputState { right = true });
                t++;
            }
            bool ok = mode == UiMode.StageClear && sim.StageCleared;
            if (ok && !string.IsNullOrEmpty(shotName)) Shot(shotName);
            return ok;
        }

        // Opens the web-style pause/switch screen through the real pause latch,
        // moves the bear cursor, confirms the requested bear, and resumes.
        // Locked attempts stay paused with a message and keep the active bear.
        private bool SwitchFromPause(string sisterId, bool expectAllowed, string pauseShot, string sistersShot)
        {
            if (mode != UiMode.Playing) return false;
            pauseLatch = true;
            HandleNormalFrame();
            if (mode != UiMode.Paused) return false;
            if (!string.IsNullOrEmpty(pauseShot)) Shot(pauseShot);
            int want = -1;
            for (int i = 0; i < roster.Length; i++)
            {
                if (roster[i] != null && roster[i].id == sisterId) { want = i; break; }
            }
            if (want < 0)
            {
                HandlePaused(false, false, false, false, true);
                return false;
            }
            for (int g = 0; g < 12 && sisterSelection != want; g++)
            {
                HandlePaused(false, true, false, false);
            }
            if (!string.IsNullOrEmpty(sistersShot) && expectAllowed) Shot(sistersShot);
            string before = sim.ActiveCharacter != null ? sim.ActiveCharacter.id : "";
            HandlePaused(false, false, true, false);
            string after = sim.ActiveCharacter != null ? sim.ActiveCharacter.id : "";
            bool allowed = after == sisterId;
            bool unchangedWhenLocked = expectAllowed || after == before;
            bool lockedOkay = expectAllowed || (mode == UiMode.Paused && !string.IsNullOrEmpty(pauseMessage));
            if (!string.IsNullOrEmpty(sistersShot) && !expectAllowed) Shot(sistersShot);
            if (mode != UiMode.Playing) HandlePaused(false, false, false, false, true);
            lastBossDetail += PF(" switch:{0}->{1} allowed={2} mode={3}", before, after, allowed, mode);
            return allowed == expectAllowed && unchangedWhenLocked && lockedOkay && mode == UiMode.Playing;
        }

        // ---------- Phase 1: new game through ending, credits and save ----------

        private void RunPlaytestPhase1()
        {
            string[] titleFresh = TitleOptions();
            bool[] titleFlags = TitleEnabled();
            bool titleShape = titleFresh.Length == 5 && titleFresh[0] == "CONTINUE" && titleFresh[1] == "NEW GAME" &&
                              titleFresh[2] == "LOAD FILE" && titleFresh[3] == "OPTIONS" && titleFresh[4] == "HOW TO PLAY";
            Check("Fresh boot reaches Title with all five items and NEW GAME selected",
                mode == UiMode.Title && saves != null && !saves.HasAnySave() && titleShape &&
                !titleFlags[0] && titleFlags[1] && !titleFlags[2] && stageSelection == 1,
                PF("mode={0} options=[{1}] cursor={2}", mode, string.Join(",", titleFresh), stageSelection));
            int titleSelBefore = stageSelection;
            stageSelection = 0;
            lastUiSound = "";
            HandleTitle(false, false, true);
            bool titleLocked = mode == UiMode.Title && lastUiSound == "locked" &&
                               titleMessage == "NO SAVE FILE - START A NEW GAME";
            stageSelection = titleSelBefore;
            SetTitleMessage("", 0f, 0);
            Check("Locked Title items show the no-save note and play the locked sound", titleLocked,
                PF("mode={0} sound={1} note={2}", mode, lastUiSound, titleMessage));
            Check("Title music cue starts", audio != null && audio.CurrentMusic == "title",
                PF("music={0}", audio != null ? audio.CurrentMusic : "null"));
            Shot("01-title");

            // Window resize fit and gamepad button map through the real camera.
            ApplyDisplayFitForSize(1024, 600, "auto");
            bool fitAuto = Math.Abs(displayScale - 2f) < 0.001f &&
                           Math.Abs(displayCamera.orthographicSize - 150f) < 0.01f &&
                           Math.Abs(displayCamera.transform.position.x - 240f) < 0.01f &&
                           Math.Abs(displayCamera.transform.position.y - 136f) < 0.01f;
            ApplyDisplayFitForSize(1024, 600, "3");
            bool fitClamp = Math.Abs(displayScale - 2f) < 0.001f && lastDisplayFit.fixedScale &&
                            lastDisplayFit.requestedScale == 3 && lastDisplayFit.maxScale == 2;
            ApplyDisplayFitForSize(1024, 600, "1");
            bool fitOne = Math.Abs(displayScale - 1f) < 0.001f &&
                          Math.Abs(displayCamera.orthographicSize - 300f) < 0.01f;
            ApplyDisplayFitForSize(420, 240, "auto");
            bool fitSmall = !lastDisplayFit.integerFit && displayScale < 1f && displayScale > 0.1f &&
                            lastDisplayFit.cssW <= 420 && lastDisplayFit.cssH <= 240;
            ApplyDisplayFit();
            bool fitRestored = Math.Abs(displayCamera.transform.position.x - 240f) < 0.01f &&
                               Math.Abs(displayCamera.transform.position.y - 136f) < 0.01f && displayScale > 0f;
            Check("Window resize applies whole-pixel fit, fixed-scale clamp, small-window fallback and restores fit",
                fitAuto && fitClamp && fitOne && fitSmall && fitRestored,
                PF("auto={0} clamp={1} one={2} small={3} restored={4} scale={5:0.000}",
                    fitAuto, fitClamp, fitOne, fitSmall, fitRestored, displayScale));
            bool padMap = InputMap.ActionForPadButton(0) == GameAction.Jump &&
                          InputMap.ActionForPadButton(1) == GameAction.Roll &&
                          InputMap.ActionForPadButton(2) == GameAction.Shoot &&
                          InputMap.ActionForPadButton(3) == GameAction.Shield &&
                          InputMap.ActionForPadButton(4) == GameAction.Roll &&
                          InputMap.ActionForPadButton(5) == GameAction.Shield &&
                          InputMap.ActionForPadButton(6) == GameAction.Shoot &&
                          InputMap.ActionForPadButton(7) == GameAction.Shoot &&
                          InputMap.ActionForPadButton(8) == GameAction.Options &&
                          InputMap.ActionForPadButton(9) == GameAction.Switch &&
                          InputMap.ActionForPadButton(10) == GameAction.None &&
                          InputMap.ActionForPadButton(11) == GameAction.None &&
                          InputMap.ActionForPadButton(12) == GameAction.Up &&
                          InputMap.ActionForPadButton(13) == GameAction.Down &&
                          InputMap.ActionForPadButton(14) == GameAction.Left &&
                          InputMap.ActionForPadButton(15) == GameAction.Right;
            Check("Gamepad button map covers jump, roll, shoot, shield, options, pause and D-pad",
                padMap, PF("pad0={0} pad1={1} pad8={2} pad9={3} pad12-15={4}/{5}/{6}/{7}",
                    InputMap.ActionForPadButton(0), InputMap.ActionForPadButton(1), InputMap.ActionForPadButton(8),
                    InputMap.ActionForPadButton(9), InputMap.ActionForPadButton(12), InputMap.ActionForPadButton(13),
                    InputMap.ActionForPadButton(14), InputMap.ActionForPadButton(15)));

            // Options: change every row, persist, then toggle maze map back ON.
            float music0 = saves.Options.musicVolume;
            float sfx0 = saves.Options.sfxVolume;
            float gain0 = audio != null ? audio.MusicGain : 0f;
            string scale0 = saves.Options.pixelScale;
            bool map0 = saves.Options.mazeMap;
            bool optionsOpened = PickTitle("OPTIONS");
            Check("Title OPTIONS opens the Options screen", optionsOpened && mode == UiMode.Options,
                PF("mode={0}", mode));
            string[] initialOptLines = OptionLines();
            Check("Options has four rows and no BACK row",
                initialOptLines.Length == 4 && !string.Join("|", initialOptLines).Contains("BACK") &&
                initialOptLines[0].Contains("MUSIC VOLUME") && initialOptLines[1].Contains("SOUND VOLUME") &&
                initialOptLines[2].Contains("PIXEL SCALE") && initialOptLines[3].Contains("MAZE MAP"),
                PF("rows=[{0}]", string.Join(",", initialOptLines)));
            Shot("02-options-before");
            lastUiSound = "";
            HandleOptions(false, false, false, true, false, false);   // music +
            bool musicSound = lastUiSound == "menuConfirm";
            HandleOptions(false, true, false, false, false, false);   // row 1 SOUND
            lastUiSound = "";
            HandleOptions(false, false, false, true, false, false);   // sfx +
            bool sfxSound = lastUiSound == "menuMove";
            HandleOptions(false, true, false, false, false, false);   // row 2 scale
            Shot("02a-options-scale");
            lastUiSound = "";
            HandleOptions(false, false, false, true, false, false);   // scale next
            bool scaleSound = lastUiSound == "menuConfirm";
            HandleOptions(false, true, false, false, false, false);   // row 3 maze
            lastUiSound = "";
            HandleOptions(false, false, false, true, false, false);   // maze OFF
            bool mapSound = lastUiSound == "menuMove";
            Check("Options change sounds match the web", musicSound && sfxSound && scaleSound && mapSound,
                PF("music={0} sfx={1} scale={2} map={3}", musicSound, sfxSound, scaleSound, mapSound));
            bool optionsChanged = saves.Options.musicVolume > music0 + 0.001f &&
                                  saves.Options.sfxVolume > sfx0 + 0.001f &&
                                  saves.Options.pixelScale != scale0 &&
                                  saves.Options.mazeMap != map0 &&
                                  audio != null && Math.Abs(audio.MusicGain - gain0) > 0.001f;
            Check("Options change music, SFX, pixel scale and maze map live", optionsChanged,
                PF("music={0:0.00} sfx={1:0.00} scale={2} map={3} gain={4:0.000}", saves.Options.musicVolume,
                    saves.Options.sfxVolume, saves.Options.pixelScale, saves.Options.mazeMap,
                    audio != null ? audio.MusicGain : -1f));
            Shot("03-options-changed");
            int selBeforeConfirm = optionSelection;
            bool mapBeforeConfirm = saves.Options.mazeMap;
            float musicBeforeConfirm = saves.Options.musicVolume;
            lastUiSound = "";
            HandleOptions(false, false, false, false, true, false);   // J/Space confirm does nothing
            bool confirmNoop = mode == UiMode.Options && optionSelection == selBeforeConfirm &&
                               saves.Options.mazeMap == mapBeforeConfirm &&
                               Math.Abs(saves.Options.musicVolume - musicBeforeConfirm) < 0.001f &&
                               lastUiSound.Length == 0;
            Check("Confirm does nothing on option rows", confirmNoop,
                PF("mode={0} sel={1} map={2} sound={3}", mode, optionSelection, saves.Options.mazeMap, lastUiSound));
            HandleOptions(false, true, false, false, false, false);   // wrap to row 0 music
            float musicTarget = saves.Options.musicVolume;
            for (int guard = 0; guard < 40 && saves.Options.musicVolume < 1f; guard++)
                HandleOptions(false, false, false, true, false, false);
            lastUiSound = "";
            float maxMusic = saves.Options.musicVolume;
            HandleOptions(false, false, false, true, false, false);   // over the limit
            bool limitLocked = Math.Abs(maxMusic - 1f) < 0.001f &&
                               Math.Abs(saves.Options.musicVolume - maxMusic) < 0.001f &&
                               lastUiSound == "locked";
            for (int guard = 0; guard < 40 && saves.Options.musicVolume > musicTarget + 0.001f; guard++)
                HandleOptions(false, false, true, false, false, false);
            bool limitRestored = Math.Abs(saves.Options.musicVolume - musicTarget) < 0.001f;
            Check("Option limit plays the locked sound and keeps the value", limitLocked && limitRestored,
                PF("volume={0:0.00} target={1:0.00} sound={2}", saves.Options.musicVolume, musicTarget, lastUiSound));
            HandleOptions(false, false, false, false, false, true);   // K closes Options
            string optionsPath = Path.Combine(playtestRoot, "saves", "options.json");
            Check("K closes Options, returns to Title and options.json is written",
                mode == UiMode.Title && File.Exists(optionsPath),
                PF("mode={0} file={1}", mode, File.Exists(optionsPath)));
            PickTitle("OPTIONS");
            HandleOptions(false, true, false, false, false, false);
            HandleOptions(false, true, false, false, false, false);
            HandleOptions(false, true, false, false, false, false);
            HandleOptions(false, false, false, true, false, false);   // maze back ON
            HandleOptions(false, false, false, false, false, true);   // K closes Options
            bool optionsFinal = saves.Options.mazeMap == map0 && saves.Options.musicVolume > music0 &&
                                saves.Options.sfxVolume > sfx0 && saves.Options.pixelScale != scale0 &&
                                File.Exists(optionsPath);
            Check("Options are restored to maze map ON and kept on disk", optionsFinal && mode == UiMode.Title,
                PF("music={0:0.00} sfx={1:0.00} scale={2} map={3}", saves.Options.musicVolume,
                    saves.Options.sfxVolume, saves.Options.pixelScale, saves.Options.mazeMap));

            // How To Play: header counter, centred title, divider, dots and both footers.
            bool howtoOpened = PickTitle("HOW TO PLAY");
            Check("Title HOW TO PLAY opens the guide on page 1",
                howtoOpened && mode == UiMode.HowTo && howtoPage == 0,
                PF("mode={0} page={1}", mode, howtoPage));
            Shot("03a-howto-page1");
            lastUiSound = "";
            HandleHowTo(false, false, false, true);   // right -> page 2
            bool howtoPage2 = mode == UiMode.HowTo && howtoPage == 1 && lastUiSound == "menuMove";
            Shot("03b-howto-page2");
            HandleHowTo(false, false, false, true);   // right -> page 3
            bool howtoPage3 = mode == UiMode.HowTo && howtoPage == 2;
            Shot("03c-howto-page3");
            HandleHowTo(false, false, true, false);   // left -> page 2
            bool howtoBack = mode == UiMode.HowTo && howtoPage == 1;
            Check("How To Play pages move with A/D", howtoPage2 && howtoPage3 && howtoBack,
                PF("mode={0} page={1} p2={2} p3={3} back={4}", mode, howtoPage, howtoPage2, howtoPage3, howtoBack));
            HandleHowTo(true, false, false, false);   // confirm -> page 3
            bool howtoNext = mode == UiMode.HowTo && howtoPage == 2;
            HandleHowTo(true, false, false, false);   // confirm last page -> Title
            bool howtoClosed = mode == UiMode.Title && howtoPage == 0;
            Check("How To Play confirm goes on and closes after the last page", howtoNext && howtoClosed,
                PF("mode={0} page={1} next={2} closed={3}", mode, howtoPage, howtoNext, howtoClosed));
            PickTitle("HOW TO PLAY");
            HandleHowTo(false, true, false, false);   // K closes
            Check("K closes How To Play and returns to Title", mode == UiMode.Title && howtoPage == 0,
                PF("mode={0} page={1}", mode, howtoPage));

            // New Game -> file 1 -> Intro -> Stage Select.
            bool newOpened = PickTitle("NEW GAME");
            Check("New Game opens the file picker with empty slot 1",
                newOpened && mode == UiMode.Files && filesForNew && FileOptions()[0].Contains("EMPTY"),
                PF("mode={0} file={1}", mode, FileOptions()[0]));
            Shot("04-new-game-files");
            HandleFiles(false, false, true, false);
            string slotPath = Path.Combine(playtestRoot, "saves", "slot-1.json");
            Check("Choosing FILE 1 writes a new save and opens Intro",
                mode == UiMode.Intro && saves.CurrentSlot == 0 && saves.GetSlot(0) != null && File.Exists(slotPath) &&
                saves.GetSlot(0).unlockedSisters.Count == 1 && saves.GetSlot(0).unlockedSisters.Contains("kanu"),
                PF("mode={0} slot={1}", mode, saves.CurrentSlot));
            Shot("05-intro-1");
            HandleIntro(true, false);
            HandleIntro(true, false);
            Shot("06-intro-3");
            HandleIntro(true, false);
            Check("Intro reaches Stage Select with a fresh save",
                mode == UiMode.WorldSelect && saves.CurrentSlot == 0 && !saves.IsSisterUnlocked("lumi") && !CanSelectFinal(),
                PF("mode={0} final={1}", mode, CanSelectFinal()));
            Shot("07-world-select");

            int edgeStart = worldSelection;
            HandleWorldSelect(false, false, true, false, false, false);
            bool leftClamp = worldSelection == edgeStart;
            HandleWorldSelect(true, false, false, false, false, false);
            bool topClamp = worldSelection == edgeStart;
            Check("Stage Select cursor clamps at the left and top grid edges", leftClamp && topClamp,
                PF("start={0} after={1} left={2} top={3}", edgeStart, worldSelection, leftClamp, topClamp));

            bool movedLockedFinal = MoveWorldSelection(3);
            HandleWorldSelect(false, false, false, false, true, false);
            bool lockedNote = mode == UiMode.WorldSelect && worldSelection == 3 &&
                              stageSelectMessage == "LOCKED - FREE ALL 3 SISTERS";
            Shot("07a-world-select-locked-final");
            Check("Stage Select shows the locked note when the sealed final card is confirmed",
                movedLockedFinal && lockedNote, PF("moved={0} mode={1} msg={2}", movedLockedFinal, mode, stageSelectMessage));
            HandleWorldSelect(false, false, false, true, false, false);
            bool rightClamp = worldSelection == 3;
            HandleWorldSelect(false, true, false, false, false, false);
            bool bottomClamp = worldSelection == 3 && stageSelectMessage == "LOCKED - FREE ALL 3 SISTERS";
            Check("Stage Select cursor clamps at the right and bottom grid edges", rightClamp && bottomClamp,
                PF("cursor={0} msg={1}", worldSelection, stageSelectMessage));

            HandleWorldSelect(false, false, true, false, false, false);
            HandleWorldSelect(true, false, false, false, false, false);
            bool backAtStart = mode == UiMode.WorldSelect && worldSelection == 0 && stageSelectMessage.Length == 0;
            bool saveFilesOpen = false;
            bool saveWorked = false;
            bool saveFilesBack = false;
            if (backAtStart)
            {
                HandleWorldSelect(false, false, false, false, false, false, true);
                saveFilesOpen = mode == UiMode.Files && filesSaveMode && filesReturnWorldSelect && fileSelection == 0;
                if (saveFilesOpen) Shot("07b-save-files");
                HandleFiles(false, false, true, false);
                saveWorked = mode == UiMode.Files && filesMessage == "SAVED TO FILE 1" && saves.GetSlot(0) != null;
                HandleFiles(false, false, false, true);
                saveFilesBack = mode == UiMode.WorldSelect && worldSelection == 0 && stageSelectMessage.Length == 0 &&
                                !filesSaveMode;
            }
            Check("Stage Select I opens Save Files, saves the current file, and Back returns to Stage Select",
                saveFilesOpen && saveWorked && saveFilesBack,
                PF("open={0} save={1} back={2} mode={3} msg={4}", saveFilesOpen, saveWorked, saveFilesBack, mode, filesMessage));

            // World 1 boss: Scorch Sphinx frees Lumi.
            bool enteredW1 = EnterStageFromWorldSelect(0, 3);
            Check("Stage Select loads World 1 boss stage w1-4", enteredW1 && slice.levelId == "w1-4",
                PF("mode={0} level={1}", mode, slice != null ? slice.levelId : "-"));
            string gemDetail;
            bool gem1 = CollectStageGem("w1", "08a-gem-w1-collected", out gemDetail);
            Check("World 1 Dune Gem is collected in w1-4 before Scorch Sphinx", gem1, gemDetail);
            bool boss1 = DefeatBoss("scorch-sphinx", "lumi", false, false, "boss-scorch-sphinx", "08-boss-scorch-sphinx", null, out lastBossDetail);
            Check("Scorch Sphinx is defeated by real Spark Shots", boss1, lastBossDetail);
            bool exit1 = ExitBossStage("09-clear-w1-4");
            Check("W1-4 boss door and exit clear the stage and save Lumi and the Dune Gem",
                exit1 && saves.HasBeatenBoss("scorch-sphinx") && saves.IsSisterUnlocked("lumi") &&
                saves.HasClearedLevel("w1-4") && saves.IsGemCollected("w1") && !saves.IsGemCollected("w2") &&
                !saves.IsSisterUnlocked("cinder") && !saves.IsSisterUnlocked("posey"),
                PF("exit={0} lumi={1} gems={2}/{3}/{4} cinder={5} posey={6}", exit1, saves.IsSisterUnlocked("lumi"),
                    saves.IsGemCollected("w1"), saves.IsGemCollected("w2"), saves.IsGemCollected("w3"),
                    saves.IsSisterUnlocked("cinder"), saves.IsSisterUnlocked("posey")));
            bool ws1 = StageClearToWorldSelect();
            Check("Stage Clear option STAGE SELECT returns to Stage Select", ws1 && mode == UiMode.WorldSelect, PF("mode={0}", mode));

            // World 2 boss: Glacier Mammoth frees Cinder.
            bool enteredW2 = EnterStageFromWorldSelect(1, 3);
            Check("Stage Select loads World 2 boss stage w2-4", enteredW2 && slice.levelId == "w2-4",
                PF("mode={0} level={1}", mode, slice != null ? slice.levelId : "-"));
            bool gem2 = CollectStageGem("w2", "10a-gem-w2-collected", out gemDetail);
            Check("World 2 Frost Gem is collected in w2-4 before Glacier Mammoth", gem2, gemDetail);
            bool boss2 = DefeatBoss("glacier-mammoth", "cinder", false, false, "boss-glacier-mammoth", "10-boss-glacier-mammoth", null, out lastBossDetail);
            Check("Glacier Mammoth is defeated by real Spark Shots", boss2, lastBossDetail);
            bool exit2 = ExitBossStage("11-clear-w2-4");
            Check("W2-4 boss door and exit clear the stage and save Cinder and the Frost Gem",
                exit2 && saves.HasBeatenBoss("glacier-mammoth") && saves.IsSisterUnlocked("cinder") &&
                saves.HasClearedLevel("w2-4") && saves.IsGemCollected("w1") && saves.IsGemCollected("w2") &&
                !saves.IsGemCollected("w3") && saves.IsSisterUnlocked("lumi") && !saves.IsSisterUnlocked("posey"),
                PF("exit={0} cinder={1} gems={2}/{3}/{4} posey={5}", exit2, saves.IsSisterUnlocked("cinder"),
                    saves.IsGemCollected("w1"), saves.IsGemCollected("w2"), saves.IsGemCollected("w3"),
                    saves.IsSisterUnlocked("posey")));
            bool ws2 = StageClearToWorldSelect();
            Check("Return to Stage Select after World 2", ws2 && mode == UiMode.WorldSelect, PF("mode={0}", mode));

            // World 3 stages 1-3 through the real exit trigger and NEXT STAGE flow.
            bool enteredW31 = EnterStageFromWorldSelect(2, 0);
            Check("Stage Select loads World 3 stage 1 (City Streets)", enteredW31 && slice.levelId == "w3-1" &&
                audio != null && audio.CurrentMusic == "stage-w3-1",
                PF("mode={0} level={1} music={2}", mode, slice != null ? slice.levelId : "-", audio != null ? audio.CurrentMusic : "null"));
            Shot("12-w3-1-start");
            bool clear31 = ClearStageViaExit("13-clear-w3-1");
            Check("World 3-1 reaches Stage Clear through the exit and saves the clear",
                clear31 && saves.HasClearedLevel("w3-1") && saves.HasBeatenBoss("scorch-sphinx"),
                PF("clear={0} saved={1}", clear31, saves.HasClearedLevel("w3-1")));
            HandleStageClear(false, false, true, false);
            bool w31Select = mode == UiMode.WorldSelect;
            bool w32Loaded = w31Select && EnterStageFromWorldSelect(2, 1);
            Check("Stage Clear returns to Stage Select and loads World 3-2", w32Loaded && mode == UiMode.Playing && slice.levelId == "w3-2",
                PF("select={0} mode={1} level={2}", w31Select, mode, slice != null ? slice.levelId : "-"));
            bool clear32 = ClearStageViaExit("14-clear-w3-2");
            Check("World 3-2 reaches Stage Clear through the exit and saves the clear",
                clear32 && saves.HasClearedLevel("w3-2"), PF("clear={0} saved={1}", clear32, saves.HasClearedLevel("w3-2")));
            HandleStageClear(false, false, true, false);
            bool w32Select = mode == UiMode.WorldSelect;
            bool w33Loaded = w32Select && EnterStageFromWorldSelect(2, 2);
            Check("Stage Clear returns to Stage Select and loads World 3-3", w33Loaded && mode == UiMode.Playing && slice.levelId == "w3-3",
                PF("select={0} mode={1} level={2}", w32Select, mode, slice != null ? slice.levelId : "-"));
            bool clear33 = ClearStageViaExit("15-clear-w3-3");
            Check("World 3-3 reaches Stage Clear through the exit and saves the clear",
                clear33 && saves.HasClearedLevel("w3-3"), PF("clear={0} saved={1}", clear33, saves.HasClearedLevel("w3-3")));
            HandleStageClear(false, false, true, false);
            bool w33Select = mode == UiMode.WorldSelect;
            bool w34Loaded = w33Select && EnterStageFromWorldSelect(2, 3);
            Check("Stage Clear returns to Stage Select and loads World 3-4", w34Loaded && mode == UiMode.Playing && slice.levelId == "w3-4" &&
                audio != null && audio.CurrentMusic == "stage-w3-4",
                PF("select={0} mode={1} level={2} music={3}", w33Select, mode, slice != null ? slice.levelId : "-", audio != null ? audio.CurrentMusic : "null"));
            Shot("16-w3-4-start");
            bool gem3 = CollectStageGem("w3", "16a-gem-w3-collected", out gemDetail);
            Check("World 3 Mire Gem is collected in w3-4 before Miasma Mecha", gem3, gemDetail);

            // Pause screen and sister switch before Miasma Mecha.
            lastBossDetail = "";
            bool lockedPosey = SwitchFromPause("posey", false, "17-pause-map-w3-4", "18-switch-posey-locked");
            Check("Pause map shows and locked Posey cannot be chosen before Miasma Mecha",
                lockedPosey && sim.ActiveCharacter.id == "kanu", lastBossDetail);
            lastBossDetail = "";
            bool toLumi = SwitchFromPause("lumi", true, null, "19-switch-lumi");
            Check("Pause SWITCH BEAR changes the active bear to Lumi",
                toLumi && sim.ActiveCharacter.id == "lumi" && sim.Weapon.shotShape == "crystal",
                PF("bear={0} weapon={1}", sim.ActiveCharacter.id, sim.Weapon.shotShape));
            lastBossDetail = "";
            bool toKanu = SwitchFromPause("kanu", true, null, null);
            Check("Pause SWITCH BEAR returns to Kanu before the boss",
                toKanu && sim.ActiveCharacter.id == "kanu" && sim.Weapon.shotShape == "bolt",
                PF("bear={0} weapon={1}", sim.ActiveCharacter.id, sim.Weapon.shotShape));

            bool boss3 = DefeatBoss("miasma-mecha", "posey", false, false, "boss-miasma-mecha", "20-boss-miasma-mecha", null, out lastBossDetail);
            Check("Miasma Mecha runs its waves, saws and steam vents and is defeated by real shots", boss3, lastBossDetail);
            bool exit3 = ExitBossStage("21-clear-w3-4");
            Check("W3-4 boss door and exit clear the stage and save Posey and the Mire Gem",
                exit3 && saves.HasBeatenBoss("miasma-mecha") && saves.IsSisterUnlocked("posey") &&
                saves.HasClearedLevel("w3-4") && saves.IsGemCollected("w1") && saves.IsGemCollected("w2") &&
                saves.IsGemCollected("w3") && saves.FinalUnlocked(worldData.finalBoss.sealedBy),
                PF("exit={0} posey={1} gems={2}/{3}/{4} final={5}", exit3, saves.IsSisterUnlocked("posey"),
                    saves.IsGemCollected("w1"), saves.IsGemCollected("w2"), saves.IsGemCollected("w3"), CanSelectFinal()));
            bool ws3 = StageClearToWorldSelect();
            string[][] cards = WorldCards();
            bool cardsGems = cards[0] != null && cards[1] != null && cards[2] != null &&
                             cards[0][2].Contains("FOUND") && cards[1][2].Contains("FOUND") && cards[2][2].Contains("FOUND");
            Check("Stage Select shows the Rift Warden OPEN after all three sisters are free",
                ws3 && cards[3] != null && cards[3][1].Contains("OPEN") && cards[2][3].Contains("FREE"),
                PF("mode={0} finalCard={1}", mode, cards[3] != null ? cards[3][1] : "-"));
            Check("Stage Select shows all three world gems FOUND",
                ws3 && cardsGems, PF("w1={0} w2={1} w3={2}", cards[0] != null ? cards[0][2] : "-",
                    cards[1] != null ? cards[1][2] : "-", cards[2] != null ? cards[2][2] : "-"));
            Shot("22-world-select-final-open");

            // Final stage and pause switches for Cinder, Posey and back to Kanu.
            bool movedFinal = MoveWorldSelection(3);
            Check("Stage Select final unlocked card shows the final battle hint",
                movedFinal && stageSelectMessage.Length == 0 &&
                StageSelectFooter() == "J: ENTER THE FINAL BATTLE",
                PF("moved={0} footer={1} msg={2}", movedFinal, StageSelectFooter(), stageSelectMessage));
            Shot("22b-world-select-final-hint");
            HandleWorldSelect(false, false, false, false, true, false);
            Check("Final stage Heart of the Rift loads with three saved gems",
                movedFinal && mode == UiMode.Playing && slice.levelId == "w4-final" && sim.SavedGems == 3 &&
                audio != null && audio.CurrentMusic == "stage-w4-final",
                PF("mode={0} level={1} savedGems={2} music={3}", mode, slice != null ? slice.levelId : "-",
                    sim != null ? sim.SavedGems : -1, audio != null ? audio.CurrentMusic : "null"));
            Shot("23-w4-final-start");
            lastBossDetail = "";
            bool toCinder = SwitchFromPause("cinder", true, "24-pause-map-final", "25-switch-cinder");
            Check("Pause switch to Cinder works in the final stage",
                toCinder && sim.ActiveCharacter.id == "cinder" && sim.Weapon.shotShape == "flame",
                PF("bear={0} weapon={1}", sim.ActiveCharacter.id, sim.Weapon.shotShape));
            lastBossDetail = "";
            bool toPosey = SwitchFromPause("posey", true, null, "26-switch-posey");
            Check("Pause switch to newly freed Posey works in the final stage",
                toPosey && sim.ActiveCharacter.id == "posey" && sim.Weapon.shotShape == "seed",
                PF("bear={0} weapon={1}", sim.ActiveCharacter.id, sim.Weapon.shotShape));
            Shot("27-playing-posey");
            lastBossDetail = "";
            bool finalKanu = SwitchFromPause("kanu", true, null, null);
            Check("Pause switch returns to Kanu for the Rift Warden",
                finalKanu && sim.ActiveCharacter.id == "kanu" && sim.Weapon.shotShape == "bolt",
                PF("bear={0} weapon={1}", sim.ActiveCharacter.id, sim.Weapon.shotShape));

            bool boss4 = DefeatBoss("final-boss", "", true, true, "boss-rift-warden", "28-boss-rift-warden", "29-boss-rift-warden-p2", out lastBossDetail);
            Check("Rift Warden shifts to phase 2, plays phase-2 music and is defeated", boss4, lastBossDetail);
            Check("Rift Warden uses gem ease: 9 segments in both phases and 0.85 phase-2 tempo",
                lastGemEase && lastPhase1Segments == 9 && lastPhase2Segments == 9 &&
                Math.Abs(lastPhase2Tempo - 0.85f) < 0.01f,
                PF("gemEase={0} phase1Segments={1} phase2Segments={2} phase2Tempo={3:0.00}",
                    lastGemEase, lastPhase1Segments, lastPhase2Segments, lastPhase2Tempo));
            bool exit4 = ExitBossStage("30-clear-final");
            Check("Final boss door and exit mark the save complete with all gems",
                exit4 && saves.HasBeatenBoss("final-boss") && saves.HasClearedLevel("w4-final") &&
                saves.IsGemCollected("w1") && saves.IsGemCollected("w2") && saves.IsGemCollected("w3") &&
                saves.CurrentProgress().completed,
                PF("exit={0} complete={1} gems={2}/{3}/{4}", exit4, saves.CurrentProgress() != null && saves.CurrentProgress().completed,
                    saves.IsGemCollected("w1"), saves.IsGemCollected("w2"), saves.IsGemCollected("w3")));

            // Ending and Credits, then automatic return to Title.
            HandleStageClear(false, false, true, false);
            Check("Final STAGE CLEAR opens the Ending with the ending music",
                mode == UiMode.Ending && audio != null && audio.CurrentMusic == "ending",
                PF("mode={0} music={1}", mode, audio != null ? audio.CurrentMusic : "null"));
            Shot("31-ending-1");
            HandleEnding(true, false);
            Shot("32-ending-2");
            HandleEnding(true, false);
            Shot("32a-ending-3");
            HandleEnding(true, false);
            Check("All three ending slides lead to Credits with the credits music",
                mode == UiMode.Credits && audio != null && audio.CurrentMusic == "credits",
                PF("mode={0} music={1}", mode, audio != null ? audio.CurrentMusic : "null"));
            int creditTicks = 0;
            bool creditsShot = false;
            while (mode == UiMode.Credits && creditTicks < 500)
            {
                if (!creditsShot && creditsScroll >= 90f) { creditsShot = true; Shot("33-credits"); }
                AdvanceCredits(0.1f);
                creditTicks++;
            }
            Check("Credits scroll to the end and return to Title",
                mode == UiMode.Title && creditTicks > 0 && creditsShot,
                PF("mode={0} ticks={1} shot={2}", mode, creditTicks, creditsShot));
            Shot("34-title-after-credits");
            string[] afterTitles = TitleOptions();
            Check("Title after completion offers CONTINUE, NEW GAME and LOAD FILE",
                afterTitles.Length >= 5 && afterTitles[0] == "CONTINUE" && afterTitles[1] == "NEW GAME" &&
                afterTitles[2] == "LOAD FILE" && saves.HasAnySave(),
                PF("options=[{0}]", string.Join(",", afterTitles)));

            SaveProgress disk = saves.GetSlot(0);
            Check("Save slot 1 on disk holds completion, bosses, sisters, world gems and World 3 clears",
                File.Exists(slotPath) && disk != null && disk.completed &&
                disk.beatenBosses.Contains("scorch-sphinx") && disk.beatenBosses.Contains("glacier-mammoth") &&
                disk.beatenBosses.Contains("miasma-mecha") && disk.beatenBosses.Contains("final-boss") &&
                disk.unlockedSisters.Contains("kanu") && disk.unlockedSisters.Contains("cinder") &&
                disk.unlockedSisters.Contains("lumi") && disk.unlockedSisters.Contains("posey") &&
                disk.gems.Contains("w1") && disk.gems.Contains("w2") && disk.gems.Contains("w3") &&
                disk.clearedLevels.Contains("w3-1") && disk.clearedLevels.Contains("w3-2") &&
                disk.clearedLevels.Contains("w3-3") && disk.clearedLevels.Contains("w3-4") &&
                disk.clearedLevels.Contains("w4-final"),
                PF("slot={0} bosses={1} cleared={2} sisters={3} gems={4}", File.Exists(slotPath),
                    disk != null ? disk.beatenBosses.Count : -1, disk != null ? disk.clearedLevels.Count : -1,
                    disk != null ? disk.unlockedSisters.Count : -1, disk != null ? string.Join(",", disk.gems) : "-"));
        }

        // ---------- Phase 2: relaunch, load save and options from disk ----------

        private void RunPlaytestContinue()
        {
            string[] titles = TitleOptions();
            Check("Second launch boots to Title and offers CONTINUE, NEW GAME and LOAD FILE",
                mode == UiMode.Title && saves != null && saves.HasAnySave() &&
                titles.Length >= 5 && titles[0] == "CONTINUE" && titles[1] == "NEW GAME" && titles[2] == "LOAD FILE",
                PF("mode={0} options=[{1}]", mode, string.Join(",", titles)));
            Shot("35-continue-title");

            bool optionsOk = Math.Abs(saves.Options.musicVolume - 0.65f) < 0.001f &&
                             Math.Abs(saves.Options.sfxVolume - 0.85f) < 0.001f &&
                             saves.Options.pixelScale == "1" && saves.Options.mazeMap;
            float wantMusicGain = Mathf.Clamp01(settings.audio.musicMaster * saves.Options.musicVolume);
            float wantSfxGain = Mathf.Clamp01(settings.audio.sfxMaster * saves.Options.sfxVolume);
            bool gainsOk = audio != null && Math.Abs(audio.MusicGain - wantMusicGain) < 0.001f &&
                           Math.Abs(audio.SfxGain - wantSfxGain) < 0.001f;
            string[] optLines = OptionLines();
            Check("Options reload from disk and apply to audio gains",
                optionsOk && gainsOk && optLines[0].Contains("65%") && optLines[1].Contains("85%") &&
                optLines[2].Contains("1") && optLines[3].Contains("ON"),
                PF("music={0:0.00} sfx={1:0.00} scale={2} map={3} mg={4:0.000} sg={5:0.000}",
                    saves.Options.musicVolume, saves.Options.sfxVolume, saves.Options.pixelScale, saves.Options.mazeMap,
                    audio != null ? audio.MusicGain : -1f, audio != null ? audio.SfxGain : -1f));

            SaveProgress loaded = saves.GetSlot(0);
            bool saveOk = loaded != null && loaded.completed &&
                          loaded.beatenBosses.Contains("scorch-sphinx") && loaded.beatenBosses.Contains("glacier-mammoth") &&
                          loaded.beatenBosses.Contains("miasma-mecha") && loaded.beatenBosses.Contains("final-boss") &&
                          loaded.unlockedSisters.Contains("kanu") && loaded.unlockedSisters.Contains("cinder") &&
                          loaded.unlockedSisters.Contains("lumi") && loaded.unlockedSisters.Contains("posey") &&
                          loaded.clearedLevels.Contains("w1-4") && loaded.clearedLevels.Contains("w2-4") &&
                          loaded.clearedLevels.Contains("w3-1") && loaded.clearedLevels.Contains("w3-2") &&
                          loaded.clearedLevels.Contains("w3-3") && loaded.clearedLevels.Contains("w3-4") &&
                          loaded.clearedLevels.Contains("w4-final") &&
                          loaded.gems.Contains("w1") && loaded.gems.Contains("w2") && loaded.gems.Contains("w3");
            Check("Save slot 1 reloads completion, all bosses, all sisters, world gems and stage clears",
                saveOk, PF("slot={0} bosses={1} cleared={2} sisters={3} gems={4} done={5}", loaded != null,
                    loaded != null ? loaded.beatenBosses.Count : -1, loaded != null ? loaded.clearedLevels.Count : -1,
                    loaded != null ? loaded.unlockedSisters.Count : -1, loaded != null ? string.Join(",", loaded.gems) : "-",
                    loaded != null && loaded.completed));

            bool loadPick = PickTitle("LOAD FILE");
            Check("Title LOAD FILE opens the file list", loadPick && mode == UiMode.Files && !filesForNew,
                PF("mode={0}", mode));
            Shot("36-continue-files");
            string[] files = FileOptions();
            Check("File list shows slot 1 completed with 4 bosses and 3 gems",
                files[0].Contains("BOSSES 4") && files[0].Contains("GEMS 3") && files[0].Contains("DONE"),
                files[0]);
            HandleFiles(false, false, true, false);
            Check("Choosing slot 1 loads the save and opens Stage Select",
                mode == UiMode.WorldSelect && saves.CurrentSlot == 0 && CanSelectFinal(),
                PF("mode={0} slot={1} final={2}", mode, saves.CurrentSlot, CanSelectFinal()));
            Shot("37-continue-world-select");
            bool movedLoadedFinal = MoveWorldSelection(3);
            Check("Completed save Stage Select shows the final rematch hint",
                movedLoadedFinal && StageSelectFooter() == "J: REMATCH THE FINAL BOSS",
                PF("moved={0} footer={1}", movedLoadedFinal, StageSelectFooter()));
            Shot("37b-continue-world-select-rematch");
            string[][] loadedCards = WorldCards();
            Check("Loaded save shows all three world gems FOUND on Stage Select",
                mode == UiMode.WorldSelect && loadedCards[0] != null && loadedCards[1] != null && loadedCards[2] != null &&
                loadedCards[0][2].Contains("FOUND") && loadedCards[1][2].Contains("FOUND") && loadedCards[2][2].Contains("FOUND"),
                PF("w1={0} w2={1} w3={2}", loadedCards[0] != null ? loadedCards[0][2] : "-",
                    loadedCards[1] != null ? loadedCards[1][2] : "-", loadedCards[2] != null ? loadedCards[2][2] : "-"));

            HandleWorldSelect(false, false, false, false, false, true);
            bool contPick = PickTitle("CONTINUE");
            Check("Title CONTINUE reopens Stage Select on the save",
                contPick && mode == UiMode.WorldSelect && saves.CurrentSlot == 0 && CanSelectFinal(),
                PF("mode={0} slot={1}", mode, saves.CurrentSlot));

            bool moved = MoveWorldSelection(2);
            HandleWorldSelect(false, false, false, false, true, false);
            string[] stageLines = StageOptions();
            bool allCleared = moved && mode == UiMode.StageList && stageLines.Length == 4;
            for (int i = 0; i < stageLines.Length; i++)
            {
                if (!stageLines[i].Contains("*")) allCleared = false;
            }
            Check("World 3 stage list shows all four stages cleared",
                allCleared, string.Join(" | ", stageLines));
            Shot("38-continue-w3-list");
            for (int g = 0; g < 8 && stageSelection != 3; g++)
            {
                HandleStageList(false, true, false, false, false, false);
            }
            HandleStageList(false, false, false, false, true, false);
            Check("Loaded save starts World 3-4 with saved captions, gems and music",
                mode == UiMode.Playing && slice.levelId == "w3-4" && sim.SavedGems == 3 && renderer.ShowRoomCaptions &&
                audio != null && audio.CurrentMusic == "stage-w3-4",
                PF("mode={0} level={1} savedGems={2} captions={3} music={4}", mode, slice != null ? slice.levelId : "-",
                    sim != null ? sim.SavedGems : -1, renderer != null && renderer.ShowRoomCaptions,
                    audio != null ? audio.CurrentMusic : "null"));

            lastBossDetail = "";
            bool lumi = SwitchFromPause("lumi", true, "39-continue-pause-map", "40-continue-switch-lumi");
            Check("After reload, pause map shows and switching to Lumi works",
                lumi && sim.ActiveCharacter.id == "lumi" && sim.Weapon.shotShape == "crystal",
                PF("bear={0} weapon={1}", sim.ActiveCharacter.id, sim.Weapon.shotShape));
            lastBossDetail = "";
            bool cinder = SwitchFromPause("cinder", true, null, null);
            Check("After reload, switching to Cinder works",
                cinder && sim.ActiveCharacter.id == "cinder" && sim.Weapon.shotShape == "flame",
                PF("bear={0} weapon={1}", sim.ActiveCharacter.id, sim.Weapon.shotShape));
            lastBossDetail = "";
            bool posey = SwitchFromPause("posey", true, null, "41-continue-switch-posey");
            Check("After reload, switching to Posey works",
                posey && sim.ActiveCharacter.id == "posey" && sim.Weapon.shotShape == "seed",
                PF("bear={0} weapon={1}", sim.ActiveCharacter.id, sim.Weapon.shotShape));
            lastBossDetail = "";
            bool kanu = SwitchFromPause("kanu", true, null, null);
            Check("After reload, switching back to Kanu resumes play",
                kanu && sim.ActiveCharacter.id == "kanu" && sim.Weapon.shotShape == "bolt" && mode == UiMode.Playing,
                PF("bear={0} weapon={1} mode={2}", sim.ActiveCharacter.id, sim.Weapon.shotShape, mode));
            Shot("42-continue-playing");
            RunFxScreenshotPass();
            RunGameOverCheck();
            RunMusicChecks();
        }

        private void RunGameOverCheck()
        {
            EnterGameOver();
            Shot("53-gameover");
            bool shown = mode == UiMode.GameOver && audio != null &&
                (audio.CurrentMusic == "gameover" || audio.PendingMusicId == "gameover");
            gameOverSelection = 0;
            HandleGameOver(false, true, false, false);
            bool downSelected = gameOverSelection == 1;
            HandleGameOver(false, false, false, true);
            bool backToSelect = mode == UiMode.WorldSelect;
            Check("Game Over overlay shows CONTINUE and STAGE SELECT, moves and exits to Stage Select",
                shown && downSelected && backToSelect,
                PF("shown={0} down={1} mode={2} music={3}", shown, downSelected, mode,
                    audio != null ? audio.CurrentMusic : "null"));
        }

        private void RunMusicChecks()
        {
            if (audio == null)
            {
                Check("Music caches tracks, crossfades, queues after-fade cues and layers phase 2 in sync",
                    false, "audio missing");
                return;
            }
            bool cacheOk = audio.LoadedMusic >= 24 && audio.LoadedSfx > 0;
            bool startOk = audio.PlayMusic("title") && audio.CurrentMusic == "title" && audio.HasMainVoice;
            audio.Update(1f);
            bool fadeInDone = Math.Abs(audio.MainVoiceGain - 1f) < 0.01f;
            bool crossOk = audio.PlayMusic("select", 0.45f, 0.35f) && audio.CurrentMusic == "select";
            bool crossStarted = audio.OutgoingVoiceCount >= 1 && audio.MainVoiceGain <= 0.01f;
            audio.Update(0.2f);
            bool crossMid = audio.MainVoiceGain > 0.1f && audio.MainVoiceGain < 0.9f && audio.OutgoingVoiceCount >= 1;
            audio.Update(1f);
            bool crossDone = Math.Abs(audio.MainVoiceGain - 1f) < 0.01f && audio.OutgoingVoiceCount == 0;
            bool queueOk = audio.PlayMusicAfterFade("stage-clear", 0.5f, 0.15f) &&
                           audio.CurrentMusic == "stage-clear" && audio.PendingMusicId == "stage-clear";
            audio.Update(0.3f);
            bool queueWaiting = audio.CurrentMusic == "stage-clear" &&
                                audio.PendingMusicId == "stage-clear" && audio.OutgoingVoiceCount >= 1;
            audio.Update(0.3f);
            bool queueStarted = audio.PendingMusicId == null && audio.MainVoiceId == "stage-clear" &&
                                audio.CurrentBaseMusic == "stage-clear";
            audio.Update(20f);
            bool jingleEnded = !audio.HasMainVoice && audio.CurrentMusic == null;
            bool baseOk = audio.PlayMusic("boss-rift-warden") && audio.CurrentMusic == "boss-rift-warden" &&
                          !audio.HasLayerVoice;
            bool layerOk = audio.SetLayer("boss-rift-warden-p2") &&
                           audio.CurrentLayer == "boss-rift-warden-p2" &&
                           audio.CurrentMusic == "boss-rift-warden-p2" &&
                           audio.CurrentBaseMusic == "boss-rift-warden" &&
                           audio.HasLayerVoice && audio.HasMainVoice;
            bool layerClear = audio.ClearLayer(0f) && audio.CurrentLayer == null &&
                              audio.CurrentMusic == "boss-rift-warden";
            bool layerPlay = audio.PlayMusic("boss-rift-warden-p2") &&
                             audio.CurrentLayer == "boss-rift-warden-p2" &&
                             audio.CurrentMusic == "boss-rift-warden-p2";
            bool fadeOutOk = audio.FadeOut(0.7f) && audio.CurrentMusic == null;
            audio.Update(1f);
            bool quiet = !audio.HasMainVoice && !audio.HasLayerVoice &&
                         audio.OutgoingVoiceCount == 0 && audio.CurrentMusic == null;
            Check("Music caches tracks, crossfades, queues after-fade cues and layers phase 2 in sync",
                cacheOk && startOk && fadeInDone && crossOk && crossStarted && crossMid && crossDone &&
                queueOk && queueWaiting && queueStarted && jingleEnded && baseOk && layerOk &&
                layerClear && layerPlay && fadeOutOk && quiet,
                PF("cache={0} start={1} fadeIn={2} cross={3}/{4}/{5}/{6} queue={7}/{8}/{9} end={10} base={11} layer={12}/{13}/{14} fade={15}/{16}",
                    cacheOk, startOk, fadeInDone, crossOk, crossStarted, crossMid, crossDone,
                    queueOk, queueWaiting, queueStarted, jingleEnded, baseOk, layerOk,
                    layerClear, layerPlay, fadeOutOk, quiet));
            audio.PlayMusic("title");
        }

        // ---------- Effect screenshot pass ----------

        // Builds a clean Sunbaked Dunes room with one sand-hopper for effect
        // shots. The enemy stays still because EnemiesEnabled is off after spawn.
        private EnemyState SetupFxScene(string characterId, float enemyX)
        {
            if (sim == null || slice == null || slice.levelId != "w1-1") LoadLevel(0, false);
            bool selected = sim.SelectCharacter(characterId);
            if (art != null) art.UseCharacter(characterId);
            sim.Teleport("r6", 64f, 224f);
            sim.Player.invincibleTimer = 9999f;
            sim.EnemiesEnabled = true;
            sim.Step(new InputState());
            sim.EnemiesEnabled = false;
            for (int t = 0; t < 150 && !sim.Player.onGround; t++) sim.Step(new InputState());
            EnemyState enemy = null;
            for (int i = 0; i < sim.EnemySystem.Enemies.Count; i++)
            {
                EnemyState cand = sim.EnemySystem.Enemies[i];
                if (cand != null && cand.RoomId == "r6" && cand.Spawned && !cand.Defeated)
                {
                    enemy = cand;
                    break;
                }
            }
            if (enemy != null)
            {
                enemy.X = enemyX;
                enemy.Y = 224f - enemy.H;
                enemy.BaseX = enemyX;
                enemy.BaseY = enemy.Y;
                enemy.Facing = -1;
                enemy.Mode = "wait";
                enemy.HopTimer = 0f;
                enemy.PauseTimer = 0f;
                enemy.Cooldown = 0f;
                enemy.Health = enemy.MaxHealth;
                enemy.ResetStatusFields();
            }
            sim.Weapon.energy = sim.Weapon.maxEnergy;
            if (!selected) Debug.Log("FX scene could not select " + characterId);
            UpdateMusic();
            return enemy;
        }

        private void FireFxShot(EnemyState enemy)
        {
            Aim aim = new Aim { dx = 1f, dy = 0f, ax = 1f, ay = 0f, suffix = "forward" };
            sim.Weapon.energy = sim.Weapon.maxEnergy;
            sim.Weapon.Launch(0, aim, sim.Player);
            for (int t = 0; t < 180 && sim.Weapon.shots.Count > 0; t++) sim.Step(new InputState());
            if (enemy != null && enemy.Active) enemy.Health = enemy.MaxHealth;
        }

        private void FxShieldShot(string characterId, string shotName)
        {
            SetupFxScene(characterId, 220f);
            PlayStep(new InputState { shieldPressed = true });
            Shot(shotName);
        }

        private void RunFxScreenshotPass()
        {
            // Cinder: real shot burns the hopper and leaves ground fire; add a
            // second fire near the player so the floor fire reads clearly.
            EnemyState enemy = SetupFxScene("cinder", 200f);
            FireFxShot(enemy);
            sim.Weapon.OnShotRemoved(new Shot
            {
                characterId = "cinder", powerKey = "fire", shape = "flame", level = 0,
                x = 122f, y = 196f, w = 10f, h = 8f
            }, "enemy");
            Shot("43-fx-cinder-fire");

            // Lumi crystal hit: ice burst and frozen enemy overlay.
            enemy = SetupFxScene("lumi", 200f);
            FireFxShot(enemy);
            Shot("44-fx-lumi-burst");

            // Posey seed hit: vine burst and held enemy overlay.
            enemy = SetupFxScene("posey", 200f);
            FireFxShot(enemy);
            Shot("45-fx-posey-burst");

            // Slowed and stunned enemy status overlays.
            enemy = SetupFxScene("kanu", 200f);
            if (enemy != null) { enemy.SlowTimer = 4f; enemy.SlowFactor = 0.5f; }
            Shot("46-fx-status-slow");

            enemy = SetupFxScene("kanu", 200f);
            if (enemy != null) enemy.StunTimer = 4f;
            Shot("47-fx-status-stun");

            // All four shield auras.
            FxShieldShot("kanu", "48-fx-shield-lightning");
            FxShieldShot("cinder", "49-fx-shield-fire");
            FxShieldShot("lumi", "50-fx-shield-ice");
            FxShieldShot("posey", "51-fx-shield-plant");

            // H hitbox overlay: player body/feet, shield box, enemy, and shot.
            enemy = SetupFxScene("kanu", 250f);
            PlayStep(new InputState { shieldPressed = true });
            Aim aim = new Aim { dx = 1f, dy = 0f, ax = 1f, ay = 0f, suffix = "forward" };
            sim.Weapon.energy = sim.Weapon.maxEnergy;
            sim.Weapon.Launch(0, aim, sim.Player);
            for (int t = 0; t < 6; t++) sim.Step(new InputState());
            if (enemy != null) enemy.Health = enemy.MaxHealth;
            bool hitboxBefore = showHitboxes;
            ToggleHitboxes();
            bool hitboxOn = showHitboxes != hitboxBefore && renderer != null && renderer.ShowHitboxes == showHitboxes;
            Shot("52-hitboxes");
            ToggleHitboxes();
            bool hitboxRestored = showHitboxes == hitboxBefore && renderer != null && renderer.ShowHitboxes == showHitboxes;
            Check("H hitbox toggle flips the overlay and restores it", hitboxOn && hitboxRestored,
                PF("before={0} on={1} restored={2}", hitboxBefore, hitboxOn, hitboxRestored));
        }
    }
}
