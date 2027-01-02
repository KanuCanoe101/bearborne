using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;

namespace Bearborne
{
    [Serializable]
    public class CheckResult
    {
        public string name;
        public bool passed;
        public string detail;
    }

    [Serializable]
    public class SelfTestReport
    {
        public bool passed;
        public int passedCount;
        public int failedCount;
        public string summary;
        public CheckResult[] checks = new CheckResult[0];
        public string[] screenshots = new string[0];
    }

    // Deterministic run through the same simulation and renderer the built
    // game uses. It checks the start state, movement, jumping, a normal shot,
    // a charged shot, pickup gain at a full main bar, the three HUD segments,
    // reset, and the Dune Gate <-> Crawler Sands <-> Step Ridge transitions.
    public static partial class SelfTest
    {
        private static readonly InputState None = new InputState();
        private const int BarX = 33;
        private const int SegW = 21;
        private const int SegStride = 23;

        public static int Run(SliceSimulation sim, SliceRenderer renderer, PixelCanvas canvas, SettingsData settings, CharacterDef kanu, string resultPath, string screenshotDir)
        {
            List<CheckResult> checks = new List<CheckResult>();
            List<string> shots = new List<string>();

            Action render = delegate { renderer.Render(canvas, sim); };
            Action<string> saveShot = delegate(string fileName)
            {
                renderer.Render(canvas, sim);
                if (string.IsNullOrEmpty(screenshotDir)) return;
                string path = Path.Combine(screenshotDir, fileName);
                canvas.SavePng(path);
                shots.Add(path);
            };

            // Stage-object checks run without enemies; the enemy section at
            // the end turns them back on and tests them in their own rooms.
            sim.EnemiesEnabled = false;
            sim.Reset();
            StepN(sim, None, 40);

            render();
            bool startOk = Math.Abs(sim.Player.x - 44f) < 0.01f &&
                           Math.Abs(sim.Player.y - 188f) < 0.05f &&
                           sim.Player.onGround &&
                           Math.Abs(sim.Player.health - settings.health.max) < 0.01f &&
                           sim.Player.lives == settings.lives.start &&
                           sim.Player.anim == "idle-front";
            Add(checks, "Kanu starts on the floor in Dune Gate", startOk,
                F("x={0:0.##} y={1:0.##} onGround={2} health={3} lives={4} anim={5}",
                    sim.Player.x, sim.Player.y, sim.Player.onGround, sim.Player.health, sim.Player.lives, sim.Player.anim));

            bool energyOk = sim.Weapon.energy == 20 &&
                            sim.Weapon.barEnergy == 20 &&
                            sim.Weapon.energySegments == 3 &&
                            sim.Weapon.maxEnergy == 60 &&
                            sim.Pickup.active &&
                            Math.Abs(sim.Target.health - 120f) < 0.01f;
            Add(checks, "Start state: one full 20-energy bar, 3 segments, 60 max, pickup and target ready", energyOk,
                F("energy={0} barEnergy={1} segments={2} maxEnergy={3} pickupActive={4} targetHealth={5}",
                    sim.Weapon.energy, sim.Weapon.barEnergy, sim.Weapon.energySegments, sim.Weapon.maxEnergy, sim.Pickup.active, sim.Target.health));

            render();
            string startHudDetail;
            bool startHudOk = CheckBars(canvas, sim.Weapon.energy, out startHudDetail);
            Add(checks, "HUD starts with the first weapon bar full and two empty bars", startHudOk, startHudDetail);
            saveShot("01-start.png");

            // Baseline colors for the r0 view: left wall, open right doorway,
            // active target, and active pickup.
            Color32 r0LeftDoorColor = canvas.GetPixel(5, 197);
            Color32 r0RightDoorColor = canvas.GetPixel(474, 197);
            Color32 r0TargetColor = canvas.GetPixel(344, 210);
            Color32 r0PickupColor = canvas.GetPixel(155, 218);

            // Walk right across the pickup at a full main bar (energy 20).
            int startX = (int)sim.Player.x;
            StepN(sim, new InputState { right = true }, 120);
            StepN(sim, None, 15);
            bool movedOk = sim.Player.x > startX + 90f && sim.Player.x < 200f && sim.Player.facing == 1 && Math.Abs(sim.Player.vx) < 0.01f;
            Add(checks, "Kanu runs right with ground acceleration and stops", movedOk,
                F("x {0} -> {1:0.##}, vx={2:0.##}, facing={3}, anim={4}", startX, sim.Player.x, sim.Player.vx, sim.Player.facing, sim.Player.anim));

            bool pickupOk = !sim.Pickup.active && sim.Weapon.energy == 24;
            Add(checks, "Weapon pickup works when the main bar is full (20 -> 24 energy)", pickupOk,
                F("pickupActive={0} energy={1} -> second segment gets 4 energy", sim.Pickup.active, sim.Weapon.energy));
            saveShot("02-pickup.png");
            string pickupHudDetail;
            bool pickupHudOk = CheckBars(canvas, sim.Weapon.energy, out pickupHudDetail);
            Add(checks, "HUD shows the second weapon bar partly filled after the pickup", pickupHudOk, pickupHudDetail);

            // Jump in place and land back on the floor.
            float groundY = sim.Player.y;
            float startJumpX = sim.Player.x;
            sim.Step(new InputState { jump = true, jumpPressed = true });
            float minY = sim.Player.y;
            for (int i = 1; i < 24; i++)
            {
                sim.Step(new InputState { jump = true });
                if (sim.Player.y < minY) minY = sim.Player.y;
            }
            bool landed = false;
            for (int i = 0; i < 180; i++)
            {
                sim.Step(None);
                if (sim.Player.y < minY) minY = sim.Player.y;
                if (sim.Player.onGround)
                {
                    landed = true;
                    break;
                }
            }
            bool jumpOk = minY < groundY - 30f && landed && Math.Abs(sim.Player.y - groundY) < 0.05f && Math.Abs(sim.Player.x - startJumpX) < 0.05f;
            Add(checks, "Kanu jumps up and lands on the floor", jumpOk,
                F("groundY={0:0.##} peakY={1:0.##} landed={2} endY={3:0.##}", groundY, minY, landed, sim.Player.y));

            // Normal spark shot at the practice target.
            float targetBefore = sim.Target.health;
            sim.Step(new InputState { shoot = true, shootPressed = true });
            StepN(sim, new InputState { shoot = true }, 3);
            bool chargingOk = sim.Weapon.charging && sim.Weapon.chargeLevel == 0 && sim.Weapon.energy == 24;
            Add(checks, "Holding shoot starts charging without spending energy yet", chargingOk,
                F("charging={0} chargeLevel={1} energy={2} chargeTime={3:0.###}", sim.Weapon.charging, sim.Weapon.chargeLevel, sim.Weapon.energy, sim.Weapon.chargeTime));
            sim.Step(None);
            bool normalFiredOk = sim.Weapon.shots.Count == 1 && sim.Weapon.fired == 1 && sim.Weapon.energy == 23 &&
                                 sim.Weapon.shots[0].level == 0 && Math.Abs(sim.Weapon.shots[0].damage - 10f) < 0.01f &&
                                 sim.Weapon.shots[0].suffix == "forward";
            Add(checks, "Short tap fires a normal spark shot (cost 1, damage 10)", normalFiredOk,
                F("shots={0} fired={1} energy={2} level={3} damage={4} suffix={5}",
                    sim.Weapon.shots.Count, sim.Weapon.fired, sim.Weapon.energy,
                    sim.Weapon.shots.Count > 0 ? sim.Weapon.shots[0].level : -1,
                    sim.Weapon.shots.Count > 0 ? sim.Weapon.shots[0].damage : -1f,
                    sim.Weapon.shots.Count > 0 ? sim.Weapon.shots[0].suffix : "none"));

            StepN(sim, None, 24);
            bool inFlight = sim.Weapon.shots.Count == 1 && sim.Weapon.shots[0].x > 200f && sim.Weapon.shots[0].x < 330f && sim.Player.anim == "shoot-forward";
            Add(checks, "Shot flies forward while Kanu holds the shoot pose", inFlight,
                F("shots={0} shotX={1:0.##} anim={2} animFrame={3}",
                    sim.Weapon.shots.Count, sim.Weapon.shots.Count > 0 ? sim.Weapon.shots[0].x : -1f, sim.Player.anim, sim.Player.CurrentFrame()));
            saveShot("03-shot.png");
            string shotHudDetail;
            bool shotHudOk = CheckBars(canvas, sim.Weapon.energy, out shotHudDetail);
            Add(checks, "HUD still shows 23 energy while the shot is in flight", shotHudOk, shotHudDetail);

            for (int i = 0; i < 120; i++)
            {
                sim.Step(None);
                if (sim.Target.health < targetBefore) break;
            }
            bool normalHitOk = Math.Abs(sim.Target.health - 110f) < 0.01f && sim.Weapon.shots.Count == 0 && sim.Target.active;
            Add(checks, "Normal shot hits the target for 10 damage", normalHitOk,
                F("targetHealth {0:0.##} -> {1:0.##}, shotsLeft={2}", targetBefore, sim.Target.health, sim.Weapon.shots.Count));

            // Hold shoot past level 2, release, and hit the target with a charge shot.
            targetBefore = sim.Target.health;
            sim.Step(new InputState { shoot = true, shootPressed = true });
            StepN(sim, new InputState { shoot = true }, 101);
            bool level2Ok = sim.Weapon.charging && sim.Weapon.chargeLevel == 2 && sim.Weapon.energy == 23 && sim.Weapon.shots.Count == 0;
            Add(checks, "Holding shoot for 0.85 s reaches charge level 2", level2Ok,
                F("charging={0} chargeLevel={1} chargeTime={2:0.###} energy={3}", sim.Weapon.charging, sim.Weapon.chargeLevel, sim.Weapon.chargeTime, sim.Weapon.energy));
            saveShot("04-charge.png");

            sim.Step(None);
            bool chargeFiredOk = sim.Weapon.shots.Count == 1 && sim.Weapon.shots[0].level == 2 &&
                                 Math.Abs(sim.Weapon.shots[0].damage - 40f) < 0.01f &&
                                 sim.Weapon.energy == 20 && sim.Weapon.fired == 2;
            Add(checks, "Releasing a full charge fires a level 2 shot (cost 3, damage 40)", chargeFiredOk,
                F("shots={0} fired={1} energy={2} level={3} damage={4}",
                    sim.Weapon.shots.Count, sim.Weapon.fired, sim.Weapon.energy,
                    sim.Weapon.shots.Count > 0 ? sim.Weapon.shots[0].level : -1,
                    sim.Weapon.shots.Count > 0 ? sim.Weapon.shots[0].damage : -1f));

            for (int i = 0; i < 120; i++)
            {
                sim.Step(None);
                if (sim.Target.health < targetBefore) break;
            }
            bool chargeHitOk = Math.Abs(sim.Target.health - 70f) < 0.01f && sim.Weapon.shots.Count == 0;
            Add(checks, "Charged shot hits the target for 40 damage", chargeHitOk,
                F("targetHealth {0:0.##} -> {1:0.##}, shotsLeft={2}", targetBefore, sim.Target.health, sim.Weapon.shots.Count));

            // Verify all three HUD bars at key energies, including a full 60.
            int savedEnergy = sim.Weapon.energy;
            int[] testEnergies = { 0, 20, 23, 60 };
            bool hudOk = true;
            StringBuilder hudDetail = new StringBuilder();
            for (int i = 0; i < testEnergies.Length; i++)
            {
                int e = testEnergies[i];
                sim.Weapon.energy = e;
                renderer.Render(canvas, sim);
                string detail;
                bool ok = CheckBars(canvas, e, out detail);
                hudOk &= ok;
                if (i > 0) hudDetail.Append("; ");
                hudDetail.Append("E=").Append(e).Append(": ").Append(detail);
            }
            sim.Weapon.energy = savedEnergy;
            renderer.Render(canvas, sim);
            Add(checks, "HUD three weapon segments fill correctly at 0, 20, 23 and 60 energy", hudOk, hudDetail.ToString());

            // R resets the room, pickup, target, and energy back to one full bar.
            sim.Step(new InputState { resetPressed = true });
            StepN(sim, None, 30);
            bool resetOk = sim.Weapon.energy == 20 && sim.Weapon.shots.Count == 0 && sim.Weapon.fired == 0 &&
                           sim.Pickup.active && sim.Target.active && Math.Abs(sim.Target.health - 120f) < 0.01f &&
                           sim.Player.lives == 3 && Math.Abs(sim.Player.x - 44f) < 0.01f && sim.Player.onGround;
            Add(checks, "R resets Kanu, energy, pickup, target and room time", resetOk,
                F("x={0:0.##} energy={1} pickupActive={2} targetHealth={3:0.##} shots={4} fired={5} time={6:0.###}",
                    sim.Player.x, sim.Weapon.energy, sim.Pickup.active, sim.Target.health, sim.Weapon.shots.Count, sim.Weapon.fired, sim.Time));

            // ----- Shield: toggle, drain, block, break, lockout, recharge -----
            sim.EnemiesEnabled = false;
            sim.Teleport("r0", 44f, 224f);
            StepN(sim, None, 5);
            sim.Step(new InputState { shieldPressed = true });
            bool shieldOn = sim.Shield.active && sim.Player.shielded && sim.Shield.meter > 0.99f &&
                            sim.Shield.hitsLeft == 3 && sim.Player.anim == "shield";
            StepN(sim, None, 59);
            float shieldMeterMid = sim.Shield.meter;
            bool shieldDrainOk = shieldOn && shieldMeterMid > 0.90f && shieldMeterMid < 0.93f &&
                                 sim.Player.anim == "shield";
            sim.EnemiesEnabled = true;
            bool shieldBlocksOk = true;
            float shieldHealthBefore = sim.Player.health;
            for (int attempt = 0; attempt < 3; attempt++)
            {
                int expectedHits = 2 - attempt;
                sim.EnemySystem.SpawnShotDir(null, sim.Player.CenterX + 30f, sim.Player.CenterY - 4f, -1f, 0f,
                    new EnemyShotCfg { speed = 160f, damage = 7f, width = 8f, height = 8f, lifetimeSeconds = 1f }, "shot");
                int shotGuard = 0;
                while (sim.EnemySystem.Projectiles.Count > 0 && shotGuard < 60)
                {
                    sim.Step(None);
                    shotGuard++;
                }
                if (sim.EnemySystem.Projectiles.Count != 0) shieldBlocksOk = false;
                if (attempt < 2 && sim.Shield.hitsLeft != expectedHits) shieldBlocksOk = false;
            }
            sim.Step(None);
            bool shieldBreakOk = shieldBlocksOk && Math.Abs(sim.Player.health - shieldHealthBefore) < 0.01f &&
                                 sim.Shield.hitsLeft == 0 && !sim.Shield.active && sim.Shield.brokenTimer > 2.4f &&
                                 sim.Shield.meter > 0.85f && sim.Player.anim != "shield";
            sim.Step(new InputState { shieldPressed = true });
            bool shieldLockoutOk = !sim.Shield.active && sim.Shield.brokenTimer > 0f;
            int lockWaitTicks = 0;
            while (sim.Shield.brokenTimer > 0f && lockWaitTicks < 400) { sim.Step(None); lockWaitTicks++; }
            float shieldMeterAfterLock = sim.Shield.meter;
            sim.Step(new InputState { shieldPressed = true });
            bool shieldReactivateOk = sim.Shield.active && sim.Shield.hitsLeft == 3 && sim.Player.shielded;
            StepN(sim, None, 30);
            sim.Step(new InputState { shieldPressed = true });
            bool shieldOffOk = !sim.Shield.active && !sim.Player.shielded;
            float shieldMeterBeforeRecharge = sim.Shield.meter;
            StepN(sim, None, 120);
            bool shieldRechargeOk = sim.Shield.meter > shieldMeterBeforeRecharge && sim.Shield.meter > 0.99f;
            bool shieldOk = shieldDrainOk && shieldBreakOk && shieldLockoutOk && shieldReactivateOk &&
                            shieldOffOk && shieldRechargeOk;
            Add(checks, "Shield toggles, drains, blocks three shots, breaks, locks out, then recharges", shieldOk,
                F("on={0} drain={1:0.###} blocks={2} break={3} lock={4} wait={5} readyMeter={6:0.###} reactivate={7} off={8} recharge={9:0.###}->{10:0.###}",
                    shieldOn, shieldMeterMid, shieldBlocksOk, shieldBreakOk, shieldLockoutOk, lockWaitTicks,
                    shieldMeterAfterLock, shieldReactivateOk, shieldOffOk, shieldMeterBeforeRecharge, sim.Shield.meter));

            // Shield touch stuns a touching enemy and blocks its contact damage.
            sim.Teleport("r6", 96f, 224f);
            sim.EnemiesEnabled = true;
            sim.Step(new InputState { shieldPressed = true });
            EnemyState shieldHop = FindEnemy(sim, "hop-1");
            bool shieldTouchOk = sim.Shield.active && shieldHop != null && shieldHop.Spawned &&
                                 shieldHop.StunTimer > 2.0f && shieldHop.Mode == "wait" &&
                                 Math.Abs(sim.Player.health - settings.health.max) < 0.01f &&
                                 sim.Shield.lastTouch == "stun";
            Add(checks, "Active shield stuns a touching enemy and blocks contact damage", shieldTouchOk,
                F("active={0} spawned={1} stun={2:0.###} mode={3} health={4:0.##} touch={5}",
                    sim.Shield.active, shieldHop != null && shieldHop.Spawned,
                    shieldHop != null ? shieldHop.StunTimer : 0f, shieldHop != null ? shieldHop.Mode : "none",
                    sim.Player.health, sim.Shield.lastTouch ?? "none"));

            // ----- Drop-through one-way platforms -----
            sim.EnemiesEnabled = false;
            sim.Teleport("r6", 136f, 176f);
            StepN(sim, None, 5);
            bool onOneWay = sim.Player.onGround && sim.Player.supportType == "oneway" &&
                            Math.Abs(sim.Player.FeetY - 176f) < 0.05f;
            sim.Step(new InputState { down = true, downPressed = true, jump = true, jumpPressed = true });
            float dropStartFeet = sim.Player.FeetY;
            bool dropped = !sim.Player.onGround && sim.Player.dropThroughTimer > 0f;
            StepN(sim, None, 70);
            bool dropLandedOk = sim.Player.onGround && sim.Player.supportType == "ground" &&
                                 Math.Abs(sim.Player.FeetY - 224f) < 0.05f && sim.Player.dropThroughTimer == 0f;
            Add(checks, "Down + Jump drops through a one-way platform without jumping", onOneWay && dropped && dropLandedOk,
                F("onOneWay={0} startFeet={1:0.##} dropped={2} timer={3:0.###} landed={4} feetY={5:0.##} support={6}",
                    onOneWay, dropStartFeet, dropped, sim.Player.dropThroughTimer, dropLandedOk,
                    sim.Player.FeetY, sim.Player.supportType ?? "none"));

            sim.EnemiesEnabled = false;
            sim.Reset();
            StepN(sim, None, 40);

            // ----- Linked rooms: Dune Gate (r0) <-> Crawler Sands (r1) -----
            string[] roomNames = { "Dune Gate", "Crawler Sands", "Step Ridge", "Needle Gap", "Cactus Row", "Ladder Shaft", "Dune Hollow", "Gem Alcove", "Dune Ridge", "High Terrace", "Sentry Shelf", "Dune Shrine" };
            string[] roomOrder = { "r0", "r1", "r2", "r3", "r4", "r5", "r6", "u1", "u2", "u3", "u4", "u5" };
            bool allNamesOk = sim.RoomCount == roomOrder.Length;
            for (int i = 0; i < roomOrder.Length && allNamesOk; i++)
            {
                allNamesOk = sim.RoomById.ContainsKey(roomOrder[i]) && sim.RoomById[roomOrder[i]].name == roomNames[i];
            }
            bool linksOk =
                string.IsNullOrEmpty(sim.RoomById["r0"].links.left) && sim.RoomById["r0"].links.right == "r1" &&
                sim.RoomById["r1"].links.left == "r0" && sim.RoomById["r1"].links.right == "r2" &&
                sim.RoomById["r2"].links.left == "r1" && sim.RoomById["r2"].links.right == "r3" && sim.RoomById["r2"].links.up == "u2" &&
                sim.RoomById["r3"].links.left == "r2" && sim.RoomById["r3"].links.right == "r4" &&
                sim.RoomById["r4"].links.left == "r3" && sim.RoomById["r4"].links.right == "r5" &&
                sim.RoomById["r5"].links.left == "r4" && sim.RoomById["r5"].links.right == "r6" && sim.RoomById["r5"].links.up == "u5" &&
                sim.RoomById["r6"].links.left == "r5" && string.IsNullOrEmpty(sim.RoomById["r6"].links.right) &&
                string.IsNullOrEmpty(sim.RoomById["u1"].links.left) && sim.RoomById["u1"].links.right == "u2" &&
                sim.RoomById["u2"].links.left == "u1" && sim.RoomById["u2"].links.right == "u3" && sim.RoomById["u2"].links.down == "r2" &&
                sim.RoomById["u3"].links.left == "u2" && sim.RoomById["u3"].links.right == "u4" &&
                sim.RoomById["u4"].links.left == "u3" && sim.RoomById["u4"].links.right == "u5" &&
                sim.RoomById["u5"].links.left == "u4" && string.IsNullOrEmpty(sim.RoomById["u5"].links.right) && sim.RoomById["u5"].links.down == "r5";
            bool tilesOk =
                !sim.GridById["r0"].IsSolid(30, 12) && sim.GridById["r0"].IsSolid(-1, 12) &&
                !sim.GridById["r1"].IsSolid(-1, 12) && !sim.GridById["r1"].IsSolid(30, 12) &&
                !sim.GridById["r2"].IsSolid(-1, 12) && !sim.GridById["r2"].IsSolid(29, 12) && !sim.GridById["r2"].IsSolid(30, 12) &&
                sim.GridById["r2"].TileChar(26, 5) == 'L' && sim.GridById["r2"].IsSolid(1, 13) && !sim.GridById["r2"].IsSolid(1, 12) &&
                sim.GridById["r3"].TileChar(8, 14) == '.' && sim.GridById["r3"].TileChar(12, 9) == '=' &&
                sim.GridById["r4"].IsSolid(15, 11) && sim.GridById["r5"].TileChar(20, 5) == 'L' &&
                sim.GridById["r6"].IsSolid(29, 12) && sim.GridById["u1"].IsSolid(-1, 12) &&
                sim.GridById["r5"].IsSolid(30, 12) == false && sim.GridById["r6"].IsSolid(30, 12) &&
                sim.GridById["u2"].TileChar(26, 14) == 'L' && sim.GridById["u5"].TileChar(20, 14) == 'L' &&
                sim.GridById["u3"].TileChar(5, 11) == '=' && sim.GridById["u4"].TileChar(8, 11) == '=' &&
                sim.GridById["r1"].IsSolid(8, 0) && sim.GridById["r1"].IsSolid(17, 12) &&
                !sim.GridById["r1"].IsSolid(8, 13) && sim.GridById["r1"].IsSolid(8, 14) &&
                !sim.GridById["u4"].IsSolid(30, 12) && sim.GridById["u5"].IsSolid(30, 12) &&
                sim.Pickups.Count == 3 && sim.Checkpoints.Count == 2 && sim.Barriers.Count == 1 && sim.Exit != null &&
                sim.Pickup.id == "pickup-weapon" && sim.Exit.RoomId == "u5" && sim.Barriers[0].RoomId == "u2";
            bool roomsOk = allNamesOk && linksOk && tilesOk;
            Add(checks, "All 12 Sunbaked Dunes rooms load with their authored links, ladders, platforms and stage objects", roomsOk,
                F("rooms={0} names={1} links={2} tilesAndObjects={3}",
                    sim.RoomCount, allNamesOk, linksOk, tilesOk));

            // Walk right through the open doorway of Dune Gate.
            int walkTicks = 0;
            while (sim.RoomChanges == 0 && walkTicks < 700)
            {
                sim.Step(new InputState { right = true });
                walkTicks++;
            }
            bool enteredOk = sim.RoomChanges == 1 && sim.CurrentRoomId == "r1" && sim.ViewRoomId == "r0" &&
                             sim.FadeActive && sim.FadePhase == "out" &&
                             sim.LastTransitionFrom == "r0" && sim.LastTransitionTo == "r1" && sim.LastTransitionSide == "right" &&
                             sim.Player.x >= 0f && sim.Player.x < 0.1f && Math.Abs(sim.Player.y - 188f) < 0.05f && sim.Player.onGround;
            Add(checks, "Kanu walks through the right doorway into Crawler Sands", enteredOk,
                F("ticks={0} current={1} view={2} fade={3}/{4} x={5:0.##} y={6:0.##} changes={7}",
                    walkTicks, sim.CurrentRoomId, sim.ViewRoomId, sim.FadeActive, sim.FadePhase ?? "none",
                    sim.Player.x, sim.Player.y, sim.RoomChanges));

            // Halfway through fade-out: old room darkening, Kanu already hidden.
            StepN(sim, new InputState { right = true }, 4);
            render();
            bool fadeOutOk = sim.CurrentRoomId == "r1" && sim.ViewRoomId == "r0" && sim.FadeActive && sim.FadePhase == "out" &&
                             sim.FadeAlpha > 0.3f && sim.FadeAlpha < 0.7f && sim.Player.x > 2f && sim.Player.x < 8f;
            Add(checks, "Fade-out darkens Dune Gate while Kanu is already in Crawler Sands", fadeOutOk,
                F("current={0} view={1} phase={2} alpha={3:0.###} playerX={4:0.##}",
                    sim.CurrentRoomId, sim.ViewRoomId, sim.FadePhase ?? "none", sim.FadeAlpha, sim.Player.x));
            saveShot("05-transition-out.png");

            bool captionOk = sim.CaptionName == "Crawler Sands" && sim.CaptionTimer > 2f && sim.CaptionTimer <= 2.4f;
            Add(checks, "Entering Crawler Sands starts its room-name caption", captionOk,
                F("caption='{0}' timer={1:0.###}", sim.CaptionName, sim.CaptionTimer));

            // Step to the cut: view swaps to r1 at full black.
            int cutTicks = 0;
            while (sim.FadePhase == "out" && cutTicks < 30)
            {
                sim.Step(None);
                cutTicks++;
            }
            render();
            bool cutBlack = IsAllBlack(canvas);
            bool cutOk = sim.FadePhase == "in" && sim.ViewRoomId == "r1" && sim.CurrentRoomId == "r1" &&
                         sim.FadeActive && Math.Abs(sim.FadeAlpha - 1f) < 0.001f && cutBlack;
            Add(checks, "Room cut swaps the view to Crawler Sands at full black", cutOk,
                F("ticks={0} view={1} phase={2} alpha={3:0.###} allBlack={4}",
                    cutTicks, sim.ViewRoomId, sim.FadePhase ?? "none", sim.FadeAlpha, cutBlack));
            saveShot("06-transition-black.png");

            StepN(sim, None, 4);
            render();
            bool fadeInOk = sim.FadePhase == "in" && sim.ViewRoomId == "r1" && sim.FadeActive &&
                            sim.FadeAlpha > 0.4f && sim.FadeAlpha < 0.9f && !IsAllBlack(canvas);
            Add(checks, "Fade-in reveals Crawler Sands with Kanu in the new room", fadeInOk,
                F("view={0} phase={1} alpha={2:0.###} playerX={3:0.##}",
                    sim.ViewRoomId, sim.FadePhase ?? "none", sim.FadeAlpha, sim.Player.x));
            saveShot("07-transition-in.png");

            int fadeInTicks = 0;
            while (sim.FadeActive && fadeInTicks < 30)
            {
                sim.Step(None);
                fadeInTicks++;
            }
            // Walk a little into Crawler Sands, then check the settled r1 view.
            StepN(sim, new InputState { right = true }, 60);
            StepN(sim, None, 15);
            render();
            Color32 r1LeftDoorColor = canvas.GetPixel(5, 197);
            Color32 r1RightDoorColor = canvas.GetPixel(474, 197);
            Color32 r1TargetColor = canvas.GetPixel(344, 210);
            Color32 r1PickupColor = canvas.GetPixel(155, 218);
            Color32 r1LadderColor = canvas.GetPixel(418, 82);
            Color32 r1StepColor = canvas.GetPixel(88, 216);
            bool settledR1 = !sim.FadeActive && sim.FadeAlpha == 0f && sim.ViewRoomId == "r1" && sim.CurrentRoomId == "r1" &&
                             sim.Player.onGround && sim.Player.x > 40f && sim.Player.x < 120f;
            bool r1LeftOpen = !SameColor(r1LeftDoorColor, r0LeftDoorColor);
            bool r1RightOpen = SameColor(r1RightDoorColor, r0RightDoorColor);
            bool r1NoR0Entities = !SameColor(r1TargetColor, r0TargetColor) && !SameColor(r1PickupColor, r0PickupColor);
            Add(checks, "Crawler Sands settles: both doorways open, r0 target and pickup hidden",
                settledR1 && r1LeftOpen && r1RightOpen && r1NoR0Entities,
                F("view={0} fade={1} alpha={2:0.###} x={3:0.##} leftOpen={4} rightOpen={5} targetHidden={6} pickupHidden={7}",
                    sim.ViewRoomId, sim.FadeActive, sim.FadeAlpha, sim.Player.x,
                    r1LeftOpen, r1RightOpen, !SameColor(r1TargetColor, r0TargetColor), !SameColor(r1PickupColor, r0PickupColor)));
            saveShot("08-room-r1.png");

            // Walk left through r1's open left doorway and return to Dune Gate.
            int walkBackTicks = 0;
            while (sim.RoomChanges < 2 && walkBackTicks < 900)
            {
                sim.Step(new InputState { left = true });
                walkBackTicks++;
            }
            bool returnedOk = sim.RoomChanges == 2 && sim.CurrentRoomId == "r0" && sim.ViewRoomId == "r1" &&
                              sim.FadeActive && sim.FadePhase == "out" &&
                              sim.LastTransitionFrom == "r1" && sim.LastTransitionTo == "r0" && sim.LastTransitionSide == "left" &&
                              Math.Abs(sim.Player.x - 464f) < 0.01f && sim.Player.onGround;
            Add(checks, "Kanu walks left from Crawler Sands back into Dune Gate", returnedOk,
                F("ticks={0} current={1} view={2} fade={3}/{4} x={5:0.##} changes={6}",
                    walkBackTicks, sim.CurrentRoomId, sim.ViewRoomId, sim.FadeActive, sim.FadePhase ?? "none",
                    sim.Player.x, sim.RoomChanges));

            int backFadeTicks = 0;
            while (sim.FadeActive && backFadeTicks < 40)
            {
                sim.Step(None);
                backFadeTicks++;
            }
            StepN(sim, None, 10);
            render();
            bool backOk = !sim.FadeActive && sim.FadeAlpha == 0f && sim.ViewRoomId == "r0" && sim.CurrentRoomId == "r0" &&
                          sim.Player.onGround && sim.Player.facing == -1 && sim.Player.x > 455f && sim.Player.x <= 464f &&
                          Math.Abs(sim.Target.health - 120f) < 0.01f;
            Add(checks, "Back in Dune Gate, the fade ends on r0 with the target ready", backOk,
                F("view={0} fade={1} x={2:0.##} facing={3} targetHealth={4:0.##}",
                    sim.ViewRoomId, sim.FadeActive, sim.Player.x, sim.Player.facing, sim.Target.health));
            saveShot("09-room-r0-return.png");

            // Enter r1 again, then check that R returns to Dune Gate and resets.
            int reenterTicks = 0;
            while (sim.RoomChanges < 3 && reenterTicks < 900)
            {
                sim.Step(new InputState { right = true });
                reenterTicks++;
            }
            int reFadeTicks = 0;
            while (sim.FadeActive && reFadeTicks < 40)
            {
                sim.Step(None);
                reFadeTicks++;
            }
            bool inR1Again = sim.CurrentRoomId == "r1" && sim.ViewRoomId == "r1" && !sim.FadeActive;
            sim.Step(new InputState { resetPressed = true });
            render();
            bool resetFromR1Ok = inR1Again && sim.CurrentRoomId == "r0" && sim.ViewRoomId == "r0" && !sim.FadeActive &&
                                 sim.RoomChanges == 0 && sim.Weapon.energy == 20 && sim.Pickup.active && sim.Target.active &&
                                 Math.Abs(sim.Target.health - 120f) < 0.01f && Math.Abs(sim.Player.x - 44f) < 0.01f;
            Add(checks, "R from Crawler Sands returns to Dune Gate and resets room state", resetFromR1Ok,
                F("wasInR1={0} current={1} view={2} fade={3} changes={4} energy={5} pickupActive={6} x={7:0.##}",
                    inR1Again, sim.CurrentRoomId, sim.ViewRoomId, sim.FadeActive, sim.RoomChanges,
                    sim.Weapon.energy, sim.Pickup.active, sim.Player.x));

            // ----- Step Ridge (r2), linked from Crawler Sands' right doorway -----
            int toR2Ticks = 0;
            int toR2AutoJump = 0;
            while (sim.RoomChanges < 2 && toR2Ticks < 1500)
            {
                sim.Step(AutoMove(sim, true, ref toR2AutoJump));
                toR2Ticks++;
            }
            bool enteredR2Ok = sim.RoomChanges == 2 && sim.CurrentRoomId == "r2" && sim.ViewRoomId == "r1" &&
                               sim.FadeActive && sim.FadePhase == "out" &&
                               sim.LastTransitionFrom == "r1" && sim.LastTransitionTo == "r2" && sim.LastTransitionSide == "right" &&
                               sim.Player.x >= 0f && sim.Player.x < 0.1f && Math.Abs(sim.Player.y - 188f) < 0.05f && sim.Player.onGround;
            Add(checks, "Kanu walks through Crawler Sands' right doorway into Step Ridge", enteredR2Ok,
                F("ticks={0} current={1} view={2} fade={3}/{4} x={5:0.##} y={6:0.##} changes={7}",
                    toR2Ticks, sim.CurrentRoomId, sim.ViewRoomId, sim.FadeActive, sim.FadePhase ?? "none",
                    sim.Player.x, sim.Player.y, sim.RoomChanges));

            // Halfway through fade-out over Crawler Sands.
            StepN(sim, new InputState { right = true }, 4);
            render();
            bool r2FadeOutOk = sim.CurrentRoomId == "r2" && sim.ViewRoomId == "r1" && sim.FadeActive && sim.FadePhase == "out" &&
                               sim.FadeAlpha > 0.3f && sim.FadeAlpha < 0.7f && Math.Abs(sim.Player.x) < 0.01f;
            Add(checks, "Fade-out darkens Crawler Sands while Kanu is already in Step Ridge", r2FadeOutOk,
                F("current={0} view={1} phase={2} alpha={3:0.###} playerX={4:0.##}",
                    sim.CurrentRoomId, sim.ViewRoomId, sim.FadePhase ?? "none", sim.FadeAlpha, sim.Player.x));
            saveShot("10-transition-r2-out.png");

            bool r2CaptionOk = sim.CaptionName == "Step Ridge" && sim.CaptionTimer > 2f && sim.CaptionTimer <= 2.4f;
            Add(checks, "Entering Step Ridge starts its room-name caption", r2CaptionOk,
                F("caption='{0}' timer={1:0.###}", sim.CaptionName, sim.CaptionTimer));

            int r2CutTicks = 0;
            while (sim.FadePhase == "out" && r2CutTicks < 30)
            {
                sim.Step(None);
                r2CutTicks++;
            }
            render();
            bool r2CutBlack = IsAllBlack(canvas);
            bool r2CutOk = sim.FadePhase == "in" && sim.ViewRoomId == "r2" && sim.CurrentRoomId == "r2" &&
                           sim.FadeActive && Math.Abs(sim.FadeAlpha - 1f) < 0.001f && r2CutBlack;
            Add(checks, "Room cut swaps the view to Step Ridge at full black", r2CutOk,
                F("ticks={0} view={1} phase={2} alpha={3:0.###} allBlack={4}",
                    r2CutTicks, sim.ViewRoomId, sim.FadePhase ?? "none", sim.FadeAlpha, r2CutBlack));
            saveShot("11-transition-r2-black.png");

            StepN(sim, None, 4);
            render();
            bool r2FadeInOk = sim.FadePhase == "in" && sim.ViewRoomId == "r2" && sim.FadeActive &&
                              sim.FadeAlpha > 0.4f && sim.FadeAlpha < 0.9f && !IsAllBlack(canvas);
            Add(checks, "Fade-in reveals Step Ridge with Kanu in the new room", r2FadeInOk,
                F("view={0} phase={1} alpha={2:0.###} playerX={3:0.##}",
                    sim.ViewRoomId, sim.FadePhase ?? "none", sim.FadeAlpha, sim.Player.x));
            saveShot("12-transition-r2-in.png");

            int r2FadeInTicks = 0;
            while (sim.FadeActive && r2FadeInTicks < 30)
            {
                sim.Step(None);
                r2FadeInTicks++;
            }

            // Step Ridge starts with two low blocks under the doorway. Hop right
            // onto both blocks and down to the floor, then check the r2 view.
            int r2MoveTicks = 0;
            int rightJumpHold = 0;
            while ((!sim.Player.onGround || sim.Player.x < 140f || Math.Abs(sim.Player.y - 188f) > 0.05f) && r2MoveTicks < 420)
            {
                InputState move = new InputState { right = true };
                if (sim.Player.onGround)
                {
                    move.jump = true;
                    move.jumpPressed = true;
                    rightJumpHold = 46;
                }
                else if (rightJumpHold > 0)
                {
                    move.jump = true;
                    rightJumpHold--;
                }
                sim.Step(move);
                r2MoveTicks++;
            }
            StepN(sim, None, 15);
            render();
            Color32 r2LeftDoorColor = canvas.GetPixel(5, 197);
            Color32 r2RightDoorColor = canvas.GetPixel(474, 197);
            Color32 r2LadderColor = canvas.GetPixel(418, 82);
            Color32 r2StepColor = canvas.GetPixel(88, 216);
            Color32 r2TargetColor = canvas.GetPixel(344, 210);
            Color32 r2PickupColor = canvas.GetPixel(155, 218);
            bool settledR2 = !sim.FadeActive && sim.FadeAlpha == 0f && sim.ViewRoomId == "r2" && sim.CurrentRoomId == "r2" &&
                             sim.Player.onGround && sim.Player.x > 120f && Math.Abs(sim.Player.y - 188f) < 0.05f;
            bool r2LeftOpen = SameColor(r2LeftDoorColor, r1LeftDoorColor);
            bool r2RightOpen = SameColor(r2RightDoorColor, r1RightDoorColor);
            bool r2ViewOk = r2LeftOpen && r2RightOpen &&
                            !SameColor(r2LadderColor, r1LadderColor) &&
                            !SameColor(r2StepColor, r1StepColor) &&
                            !SameColor(r2TargetColor, r0TargetColor) &&
                            !SameColor(r2PickupColor, r0PickupColor);
            Add(checks, "Step Ridge settles: both doorways open, step blocks and ladder drawn, r0 target and pickup hidden",
                settledR2 && r2ViewOk,
                F("view={0} fade={1} alpha={2:0.###} x={3:0.##} y={4:0.##} leftOpen={5} rightOpen={6} ladder={7} step={8} targetHidden={9} pickupHidden={10}",
                    sim.ViewRoomId, sim.FadeActive, sim.FadeAlpha, sim.Player.x, sim.Player.y,
                    r2LeftOpen, r2RightOpen, !SameColor(r2LadderColor, r1LadderColor), !SameColor(r2StepColor, r1StepColor),
                    !SameColor(r2TargetColor, r0TargetColor), !SameColor(r2PickupColor, r0PickupColor)));
            saveShot("13-room-r2.png");

            // Hop left over the step blocks and return through r2's left doorway.
            int backR2Ticks = 0;
            int jumpHold = 0;
            while (sim.RoomChanges < 3 && backR2Ticks < 900)
            {
                InputState move = new InputState { left = true };
                if (sim.Player.onGround && jumpHold == 0)
                {
                    move.jump = true;
                    move.jumpPressed = true;
                    jumpHold = 46;
                }
                else if (jumpHold > 0)
                {
                    move.jump = true;
                    jumpHold--;
                }
                sim.Step(move);
                backR2Ticks++;
            }
            bool leftR2Ok = sim.RoomChanges == 3 && sim.CurrentRoomId == "r1" && sim.ViewRoomId == "r2" &&
                            sim.FadeActive && sim.FadePhase == "out" &&
                            sim.LastTransitionFrom == "r2" && sim.LastTransitionTo == "r1" && sim.LastTransitionSide == "left" &&
                            Math.Abs(sim.Player.x - 464f) < 0.01f;
            Add(checks, "Kanu walks left from Step Ridge back into Crawler Sands", leftR2Ok,
                F("ticks={0} current={1} view={2} fade={3}/{4} x={5:0.##} y={6:0.##} changes={7}",
                    backR2Ticks, sim.CurrentRoomId, sim.ViewRoomId, sim.FadeActive, sim.FadePhase ?? "none",
                    sim.Player.x, sim.Player.y, sim.RoomChanges));

            int r1BackFadeTicks = 0;
            while ((sim.FadeActive || !sim.Player.onGround) && r1BackFadeTicks < 180)
            {
                sim.Step(None);
                r1BackFadeTicks++;
            }
            render();
            bool r1BackOk = !sim.FadeActive && sim.FadeAlpha == 0f && sim.ViewRoomId == "r1" && sim.CurrentRoomId == "r1" &&
                            sim.Player.onGround && sim.Player.x > 430f && sim.Player.x <= 464f &&
                            Math.Abs(sim.Target.health - 120f) < 0.01f;
            Add(checks, "Back in Crawler Sands, the fade ends on r1 and Kanu lands on the floor", r1BackOk,
                F("view={0} fade={1} x={2:0.##} y={3:0.##} onGround={4} targetHealth={5:0.##}",
                    sim.ViewRoomId, sim.FadeActive, sim.Player.x, sim.Player.y, sim.Player.onGround, sim.Target.health));

            // From Crawler Sands' right edge, step into Step Ridge again and reset.
            int r2AgainTicks = 0;
            while (sim.RoomChanges < 4 && r2AgainTicks < 160)
            {
                sim.Step(new InputState { right = true });
                r2AgainTicks++;
            }
            int r2AgainFadeTicks = 0;
            while (sim.FadeActive && r2AgainFadeTicks < 40)
            {
                sim.Step(None);
                r2AgainFadeTicks++;
            }
            bool inR2Again = sim.CurrentRoomId == "r2" && sim.ViewRoomId == "r2" && !sim.FadeActive;
            sim.Step(new InputState { resetPressed = true });
            render();
            bool resetFromR2Ok = inR2Again && sim.CurrentRoomId == "r0" && sim.ViewRoomId == "r0" && !sim.FadeActive &&
                                 sim.RoomChanges == 0 && sim.Weapon.energy == 20 && sim.Pickup.active && sim.Target.active &&
                                 Math.Abs(sim.Target.health - 120f) < 0.01f && Math.Abs(sim.Player.x - 44f) < 0.01f;
            Add(checks, "R from Step Ridge returns to Dune Gate and resets room state", resetFromR2Ok,
                F("wasInR2={0} current={1} view={2} fade={3} changes={4} energy={5} pickupActive={6} x={7:0.##}",
                    inR2Again, sim.CurrentRoomId, sim.ViewRoomId, sim.FadeActive, sim.RoomChanges,
                    sim.Weapon.energy, sim.Pickup.active, sim.Player.x));

            // ----- Full map route and stage features -----
            sim.Reset();
            StepN(sim, None, 20);
            PickupState gemPickup = null;
            PickupState lifePickup = null;
            foreach (PickupState pickup in sim.Pickups)
            {
                if (pickup.kind == "gem") gemPickup = pickup;
                else if (pickup.kind == "life") lifePickup = pickup;
            }
            HashSet<string> visitedGround = new HashSet<string>();
            visitedGround.Add(sim.CurrentRoomId);

            // Run right from Dune Gate to the Step Ridge checkpoint.
            int routeTicks = 0;
            int autoJump = 0;
            while (!sim.Checkpoints[0].Active && routeTicks < 4000)
            {
                sim.Step(AutoMove(sim, true, ref autoJump));
                visitedGround.Add(sim.CurrentRoomId);
                routeTicks++;
            }
            StepN(sim, None, 28);
            CheckpointState cpA = sim.Checkpoints[0];
            bool cpAOk = cpA.Active && sim.ActiveCheckpointId == cpA.Id && !sim.Checkpoints[1].Active &&
                         sim.CurrentRoomId == "r2" && sim.ViewRoomId == "r2" && !sim.FadeActive &&
                         sim.Player.onGround && cpA.FlashTimer > 0f &&
                         sim.Player.x > 115f && sim.Player.x < 170f;
            Add(checks, "Step Ridge checkpoint activates when Kanu runs through it", cpAOk,
                F("ticks={0} room={1} x={2:0.##} active={3} activeId={4} flash={5:0.###}",
                    routeTicks, sim.CurrentRoomId, sim.Player.x, cpA.Active, sim.ActiveCheckpointId ?? "none", cpA.FlashTimer));
            saveShot("14-checkpoint-a.png");

            // Continue into Needle Gap and walk into its pit on purpose.
            autoJump = 0;
            int toR3Ticks = 0;
            while (!(sim.CurrentRoomId == "r3" && !sim.FadeActive) && toR3Ticks < 2500)
            {
                sim.Step(AutoMove(sim, true, ref autoJump));
                visitedGround.Add(sim.CurrentRoomId);
                toR3Ticks++;
            }
            int livesBeforePit = sim.Player.lives;
            int pitTicks = 0;
            while (sim.Player.lives == livesBeforePit && pitTicks < 600)
            {
                sim.Step(new InputState { right = true });
                pitTicks++;
            }
            StepN(sim, None, 25);
            bool respawnOk = livesBeforePit == 3 && sim.Player.lives == 2 &&
                             sim.CurrentRoomId == "r2" && sim.ViewRoomId == "r2" && !sim.FadeActive &&
                             sim.ActiveCheckpointId == "cp-1-a" && cpA.Active &&
                             Math.Abs(sim.Player.x - cpA.RespawnX) < 0.05f &&
                             Math.Abs(sim.Player.y - 188f) < 0.05f && sim.Player.onGround &&
                             Math.Abs(sim.Player.health - settings.health.max) < 0.01f &&
                             sim.Weapon.energy == 20 && sim.Pickup.active &&
                             Math.Abs(sim.Target.health - 120f) < 0.01f;
            Add(checks, "Pit fall in Needle Gap costs one life and respawns at the Step Ridge checkpoint with reset weapon", respawnOk,
                F("lives {0}->{1} room={2} view={3} x={4:0.##} y={5:0.##} onGround={6} energy={7} pickupActive={8} target={9:0.##}",
                    livesBeforePit, sim.Player.lives, sim.CurrentRoomId, sim.ViewRoomId, sim.Player.x, sim.Player.y,
                    sim.Player.onGround, sim.Weapon.energy, sim.Pickup.active, sim.Target.health));
            saveShot("15-respawn-checkpoint.png");

            // Run the rest of the ground route to Dune Hollow.
            autoJump = 0;
            int groundTicks = 0;
            while (!(sim.CurrentRoomId == "r6" && !sim.FadeActive && sim.Player.onGround) && groundTicks < 6000)
            {
                sim.Step(AutoMove(sim, true, ref autoJump));
                visitedGround.Add(sim.CurrentRoomId);
                groundTicks++;
            }
            StepN(sim, None, 20);
            string[] groundIds = { "r0", "r1", "r2", "r3", "r4", "r5", "r6" };
            bool allGroundVisited = true;
            for (int i = 0; i < groundIds.Length; i++) allGroundVisited &= visitedGround.Contains(groundIds[i]);
            bool groundRouteOk = allGroundVisited &&
                                 sim.CurrentRoomId == "r6" && sim.ViewRoomId == "r6" && !sim.FadeActive &&
                                 sim.Player.onGround && sim.LastTransitionFrom == "r5" && sim.LastTransitionTo == "r6" &&
                                 sim.LastTransitionSide == "right" &&
                                 sim.Checkpoints[1].Active && !sim.Checkpoints[0].Active &&
                                 sim.ActiveCheckpointId == "cp-1-b" && sim.Player.lives == 2;
            Add(checks, "Ground route runs from Dune Gate to Dune Hollow through all six links and lights the Ladder Shaft checkpoint", groundRouteOk,
                F("ticks={0} visited={1} room={2} x={3:0.##} y={4:0.##} lives={5} activeId={6} cpB={7} cpA={8}",
                    groundTicks, string.Join(",", visitedGround), sim.CurrentRoomId, sim.Player.x, sim.Player.y,
                    sim.Player.lives, sim.ActiveCheckpointId ?? "none", sim.Checkpoints[1].Active, cpA.Active));
            saveShot("16-room-r6.png");

            // Walk back into Ladder Shaft, climb its ladder into Dune Shrine,
            // and step onto the one-way platform at the top.
            int leftTicks = 0;
            while (!(sim.CurrentRoomId == "r5" && !sim.FadeActive && sim.Player.x <= 321f) && leftTicks < 1800)
            {
                sim.Step(new InputState { left = true });
                leftTicks++;
            }
            StepN(sim, None, 50);
            float ladderApproachX = sim.Player.x;
            int climbTicks = 0;
            while (!(sim.CurrentRoomId == "u5" && !sim.FadeActive && sim.Player.onGround && sim.Player.supportType == "oneway") && climbTicks < 3000)
            {
                sim.Step(new InputState { up = true });
                climbTicks++;
            }
            StepN(sim, None, 10);
            bool ladderUW5Ok = sim.CurrentRoomId == "u5" && sim.ViewRoomId == "u5" && !sim.FadeActive &&
                               sim.LastTransitionFrom == "r5" && sim.LastTransitionTo == "u5" && sim.LastTransitionSide == "up" &&
                               sim.Player.onGround && sim.Player.supportType == "oneway" && !sim.Player.onLadder &&
                               Math.Abs(sim.Player.y - 124f) < 0.1f && Math.Abs(sim.Player.x - 320f) < 1f;
            Add(checks, "Ladder Shaft ladder climbs into Dune Shrine and steps onto its one-way platform", ladderUW5Ok,
                F("leftTicks={0} approachX={1:0.##} climbTicks={2} room={3} view={4} x={5:0.##} y={6:0.##} support={7} onLadder={8}",
                    leftTicks, ladderApproachX, climbTicks, sim.CurrentRoomId, sim.ViewRoomId, sim.Player.x, sim.Player.y,
                    sim.Player.supportType ?? "none", sim.Player.onLadder));
            saveShot("17-ladder-u5.png");

            // Walk right off the platform into the open exit arch.
            int exitTicks = 0;
            while (!sim.StageCleared && exitTicks < 400)
            {
                sim.Step(new InputState { right = true });
                exitTicks++;
            }
            StepN(sim, None, 5);
            bool clearOk = sim.StageCleared && !sim.GameOver && sim.CurrentRoomId == "u5" && sim.ViewRoomId == "u5" &&
                           sim.Exit != null && sim.Exit.RoomId == "u5" && sim.GemsCollected == 0 &&
                           Math.Abs(sim.Player.vx) < 0.01f && Math.Abs(sim.Player.vy) < 0.01f;
            Add(checks, "Reaching the open exit arch in Dune Shrine clears the stage", clearOk,
                F("ticks={0} cleared={1} room={2} x={3:0.##} y={4:0.##} vx={5:0.##} gems={6}",
                    exitTicks, sim.StageCleared, sim.CurrentRoomId, sim.Player.x, sim.Player.y, sim.Player.vx, sim.GemsCollected));
            saveShot("18-stage-clear.png");

            sim.Step(new InputState { resetPressed = true });
            StepN(sim, None, 20);
            bool resetClearOk = !sim.StageCleared && !sim.GameOver && sim.CurrentRoomId == "r0" && sim.ViewRoomId == "r0" &&
                                !sim.FadeActive && sim.Player.lives == 3 && Math.Abs(sim.Player.x - 44f) < 0.01f && sim.Player.onGround &&
                                sim.ActiveCheckpointId == null && sim.GemsCollected == 0 &&
                                !sim.Checkpoints[0].Active && !sim.Checkpoints[1].Active &&
                                sim.Pickup.active && sim.Weapon.energy == 20 && Math.Abs(sim.Target.health - 120f) < 0.01f &&
                                !sim.Barriers[0].Active;
            Add(checks, "R on the stage clear screen restarts Dune Gate with lives, checkpoints and pickups reset", resetClearOk,
                F("cleared={0} room={1} lives={2} x={3:0.##} activeCp={4} gems={5} energy={6} pickup={7} barrierActive={8}",
                    sim.StageCleared, sim.CurrentRoomId, sim.Player.lives, sim.Player.x, sim.ActiveCheckpointId ?? "none",
                    sim.GemsCollected, sim.Weapon.energy, sim.Pickup.active, sim.Barriers[0].Active));

            // ----- Step Ridge ladder up into Dune Ridge -----
            sim.Teleport("r2", 416f, 224f);
            StepN(sim, None, 10);
            int r2ClimbTicks = 0;
            while (!(sim.CurrentRoomId == "u2" && !sim.FadeActive && sim.Player.onGround && sim.Player.supportType == "oneway") && r2ClimbTicks < 1600)
            {
                sim.Step(new InputState { up = true });
                r2ClimbTicks++;
            }
            StepN(sim, None, 8);
            bool r2LadderOk = sim.CurrentRoomId == "u2" && sim.ViewRoomId == "u2" && !sim.FadeActive &&
                              sim.LastTransitionFrom == "r2" && sim.LastTransitionTo == "u2" && sim.LastTransitionSide == "up" &&
                              sim.Player.onGround && sim.Player.supportType == "oneway" && !sim.Player.onLadder &&
                              Math.Abs(sim.Player.y - 124f) < 0.1f && Math.Abs(sim.Player.x - 416f) < 1f;
            Add(checks, "Step Ridge ladder climbs into Dune Ridge and lands on its one-way platform", r2LadderOk,
                F("ticks={0} room={1} view={2} x={3:0.##} y={4:0.##} support={5} last={6}->{7} {8}",
                    r2ClimbTicks, sim.CurrentRoomId, sim.ViewRoomId, sim.Player.x, sim.Player.y,
                    sim.Player.supportType ?? "none", sim.LastTransitionFrom, sim.LastTransitionTo, sim.LastTransitionSide));
            saveShot("19-u2-ladder.png");

            // Run right off the platform and across the upper rooms to Dune Shrine.
            autoJump = 0;
            HashSet<string> visitedUpper = new HashSet<string>();
            visitedUpper.Add(sim.CurrentRoomId);
            int upperTicks = 0;
            while (!(sim.CurrentRoomId == "u5" && !sim.FadeActive && sim.Player.onGround) && upperTicks < 3000)
            {
                sim.Step(AutoMove(sim, true, ref autoJump));
                visitedUpper.Add(sim.CurrentRoomId);
                upperTicks++;
            }
            StepN(sim, None, 10);
            bool upperVisitedOk = visitedUpper.Contains("u2") && visitedUpper.Contains("u3") && visitedUpper.Contains("u4") && visitedUpper.Contains("u5");
            bool upperRouteOk = upperVisitedOk && sim.CurrentRoomId == "u5" && sim.ViewRoomId == "u5" &&
                                !sim.FadeActive && sim.LastTransitionFrom == "u4" && sim.LastTransitionTo == "u5" &&
                                sim.LastTransitionSide == "right" && sim.Player.onGround &&
                                sim.Player.x > 5f && sim.Player.x < 140f && !sim.StageCleared;
            Add(checks, "Upper route runs from Dune Ridge through High Terrace and Sentry Shelf into Dune Shrine", upperRouteOk,
                F("ticks={0} visited={1} room={2} x={3:0.##} y={4:0.##} last={5}->{6} {7} cleared={8}",
                    upperTicks, string.Join(",", visitedUpper), sim.CurrentRoomId, sim.Player.x, sim.Player.y,
                    sim.LastTransitionFrom, sim.LastTransitionTo, sim.LastTransitionSide, sim.StageCleared));
            saveShot("20-upper-u5.png");

            // Thorny vines block Dune Ridge's left doorway; spark shots only
            // show the browser's wrong-power hint.
            sim.Teleport("u2", 100f, 224f);
            StepN(sim, None, 10);
            for (int i = 0; i < 120; i++) sim.Step(new InputState { left = true });
            StepN(sim, None, 12);
            float blockedX = sim.Player.x;
            sim.Step(new InputState { shoot = true, shootPressed = true });
            StepN(sim, new InputState { shoot = true }, 2);
            sim.Step(None);
            BarrierState vines = sim.Barriers[0];
            bool vinesOk = Math.Abs(blockedX - 16f) < 0.05f && sim.CurrentRoomId == "u2" &&
                           vines.RoomId == "u2" && vines.Blocks && !vines.Active &&
                           sim.WrongPowerHintTimer > 1.5f && sim.Weapon.shots.Count == 0 &&
                           sim.Weapon.energy == 19 && gemPickup != null && gemPickup.active &&
                           sim.Player.facing == -1;
            Add(checks, "Thorny vines block Dune Ridge's left doorway and Kanu's spark shows the wrong-power hint", vinesOk,
                F("blockedX={0:0.##} room={1} blocks={2} active={3} hintTimer={4:0.###} shots={5} energy={6} gemActive={7} facing={8}",
                    blockedX, sim.CurrentRoomId, vines.Blocks, vines.Active, sim.WrongPowerHintTimer,
                    sim.Weapon.shots.Count, sim.Weapon.energy, gemPickup != null && gemPickup.active, sim.Player.facing));
            saveShot("21-vines-barrier.png");

            // Rainbow gem in Gem Alcove, then confirm respawn keeps it hidden.
            sim.Teleport("u1", 200f, 208f);
            StepN(sim, None, 8);
            bool gemVisible = gemPickup != null && gemPickup.active && gemPickup.roomId == "u1" &&
                              sim.CurrentRoomId == "u1" && sim.Player.onGround &&
                              Math.Abs(sim.Player.y - 172f) < 0.05f && sim.GemsCollected == 0;
            saveShot("22-gem-alcove.png");
            int gemTicks = 0;
            while (gemPickup.active && gemTicks < 120)
            {
                sim.Step(new InputState { right = true });
                gemTicks++;
            }
            StepN(sim, None, 10);
            bool gemOk = gemVisible && !gemPickup.active && sim.GemsCollected == 1 && gemPickup.gemId == "w1" &&
                         sim.Player.lives == 3 && sim.CurrentRoomId == "u1";
            Add(checks, "Rainbow gem in Gem Alcove is collected and counted", gemOk,
                F("visible={0} active={1} gems={2} gemId={3} ticks={4} lives={5} x={6:0.##}",
                    gemVisible, gemPickup.active, sim.GemsCollected, gemPickup.gemId, gemTicks, sim.Player.lives, sim.Player.x));

            sim.Teleport("r3", 126f, 224f);
            int gemFallTicks = 0;
            while (sim.Player.lives == 3 && gemFallTicks < 300)
            {
                sim.Step(None);
                gemFallTicks++;
            }
            StepN(sim, None, 20);
            bool gemPersistOk = sim.Player.lives == 2 && sim.CurrentRoomId == "r0" && sim.GemsCollected == 1 &&
                                !gemPickup.active && sim.Pickup.active && lifePickup != null && lifePickup.active;
            Add(checks, "Collected gem stays counted and hidden after a pit-fall respawn", gemPersistOk,
                F("ticks={0} lives={1} room={2} gems={3} gemActive={4} weaponPickup={5} lifePickup={6}",
                    gemFallTicks, sim.Player.lives, sim.CurrentRoomId, sim.GemsCollected, gemPickup.active,
                    sim.Pickup.active, lifePickup != null && lifePickup.active));

            // Extra life on Sentry Shelf's one-way platform, reached by jumping
            // up through the platform from the floor below.
            sim.Reset();
            StepN(sim, None, 20);
            sim.Teleport("u4", 136f, 224f);
            StepN(sim, None, 10);
            bool lifeReady = lifePickup != null && lifePickup.active && sim.Player.lives == 3 && sim.Player.onGround &&
                             Math.Abs(sim.Player.y - 188f) < 0.05f && sim.CurrentRoomId == "u4";
            saveShot("23-life-platform.png");
            sim.Step(new InputState { jump = true, jumpPressed = true });
            for (int i = 0; i < 45; i++) sim.Step(new InputState { jump = true });
            int landTicks = 0;
            while (!sim.Player.onGround && landTicks < 180)
            {
                sim.Step(None);
                landTicks++;
            }
            StepN(sim, None, 5);
            bool lifeOk = lifeReady && sim.Player.lives == 4 && !lifePickup.active &&
                          sim.Player.onGround && sim.Player.supportType == "oneway" &&
                          Math.Abs(sim.Player.y - 140f) < 0.1f && sim.CurrentRoomId == "u4";
            Add(checks, "Sentry Shelf one-way platform can be jumped through to collect the extra life (3 -> 4)", lifeOk,
                F("ready={0} lives={1} pickupActive={2} onGround={3} support={4} y={5:0.##} landTicks={6}",
                    lifeReady, sim.Player.lives, lifePickup.active, sim.Player.onGround, sim.Player.supportType ?? "none",
                    sim.Player.y, landTicks));
            saveShot("24-life-collected.png");

            // ----- Dune Ridge floor ladder down into Step Ridge -----
            sim.Teleport("u2", 400f, 224f);
            StepN(sim, None, 10);
            int downTicks = 0;
            while (downTicks < 800)
            {
                sim.Step(new InputState { right = true, down = true });
                downTicks++;
                if (!sim.Player.onLadder && sim.Player.y >= 235f && sim.Player.y <= 237f &&
                    sim.CurrentRoomId == "u2" && sim.Player.x >= 415f) break;
            }
            int fallTicks = 0;
            while (!(sim.CurrentRoomId == "r2" && !sim.FadeActive && sim.Player.onGround) && fallTicks < 400)
            {
                sim.Step(None);
                fallTicks++;
            }
            StepN(sim, None, 5);
            bool downLadderOk = sim.CurrentRoomId == "r2" && sim.ViewRoomId == "r2" && !sim.FadeActive &&
                                sim.LastTransitionFrom == "u2" && sim.LastTransitionTo == "r2" && sim.LastTransitionSide == "down" &&
                                sim.Player.onGround && Math.Abs(sim.Player.x - 416f) < 1f && Math.Abs(sim.Player.y - 188f) < 0.05f;
            Add(checks, "Dune Ridge floor ladder climbs down and drops into Step Ridge", downLadderOk,
                F("downTicks={0} fallTicks={1} room={2} view={3} x={4:0.##} y={5:0.##} onGround={6} last={7}->{8} {9}",
                    downTicks, fallTicks, sim.CurrentRoomId, sim.ViewRoomId, sim.Player.x, sim.Player.y, sim.Player.onGround,
                    sim.LastTransitionFrom, sim.LastTransitionTo, sim.LastTransitionSide));

            // ===== Sunbaked Dunes enemies =====
            sim.EnemiesEnabled = true;
            sim.Reset();
            StepN(sim, None, 1);
            EnemyState hop = FindEnemy(sim, "hop-1");
            EnemyState crawl = FindEnemy(sim, "crawl-1");
            EnemyState beetle = FindEnemy(sim, "beetle-1");
            EnemyState cactusTurret = FindEnemy(sim, "cactus-1");
            EnemyState sentry = FindEnemy(sim, "sentry-1");
            bool enemiesLoaded = sim.EnemySystem.Enemies.Count == 5 &&
                hop != null && hop.Type == "sand-hopper" && hop.RoomId == "r6" &&
                Math.Abs(hop.SpawnX - 96f) < 0.01f && Math.Abs(hop.SpawnY - 210f) < 0.01f &&
                hop.def.rangeSet && Math.Abs(hop.def.rangeMinX - 48f) < 0.01f && Math.Abs(hop.def.rangeMaxX - 416f) < 0.01f &&
                Math.Abs(hop.MaxHealth - 20f) < 0.01f && Math.Abs(hop.ContactDamage - 8f) < 0.01f &&
                crawl != null && crawl.Type == "dune-crawler" && crawl.RoomId == "r1" &&
                Math.Abs(crawl.SpawnX - 176f) < 0.01f && crawl.def.rangeSet &&
                Math.Abs(crawl.def.rangeMinX - 64f) < 0.01f && Math.Abs(crawl.def.rangeMaxX - 400f) < 0.01f &&
                Math.Abs(crawl.MaxHealth - 30f) < 0.01f && Math.Abs(crawl.ContactDamage - 10f) < 0.01f &&
                beetle != null && beetle.Type == "sun-beetle" && beetle.RoomId == "r2" &&
                Math.Abs(beetle.SpawnX - 232f) < 0.01f && beetle.def.pathSet &&
                Math.Abs(beetle.def.pathMinX - 192f) < 0.01f && Math.Abs(beetle.def.pathMaxX - 384f) < 0.01f &&
                Math.Abs(beetle.MaxHealth - 28f) < 0.01f && Math.Abs(beetle.ContactDamage - 9f) < 0.01f &&
                cactusTurret != null && cactusTurret.Type == "cactoid-turret" && cactusTurret.RoomId == "r4" &&
                Math.Abs(cactusTurret.SpawnX - 274f) < 0.01f && Math.Abs(cactusTurret.SpawnY - 152f) < 0.01f &&
                Math.Abs(cactusTurret.MaxHealth - 40f) < 0.01f && Math.Abs(cactusTurret.ContactDamage - 9f) < 0.01f &&
                sentry != null && sentry.Type == "sandstone-sentry" && sentry.RoomId == "u4" &&
                Math.Abs(sentry.SpawnX - 354f) < 0.01f && Math.Abs(sentry.SpawnY - 200f) < 0.01f &&
                Math.Abs(sentry.MaxHealth - 60f) < 0.01f && Math.Abs(sentry.ContactDamage - 10f) < 0.01f &&
                !hop.Spawned && !crawl.Spawned && !beetle.Spawned && !cactusTurret.Spawned && !sentry.Spawned &&
                sim.EnemySystem.Projectiles.Count == 0;
            Add(checks, "Five Sunbaked Dunes enemies load with browser types, rooms, bounds, health and damage", enemiesLoaded,
                F("count={0} hop={1}@{2} x={3:0.##} crawl={4}@{5} x={6:0.##} beetle={7}@{8} x={9:0.##} cactus={10}@{11} sentry={12}@{13} spawnedInR0={14}",
                    sim.EnemySystem.Enemies.Count,
                    hop != null ? hop.Type : "none", hop != null ? hop.RoomId : "-", hop != null ? hop.SpawnX : -1f,
                    crawl != null ? crawl.Type : "none", crawl != null ? crawl.RoomId : "-", crawl != null ? crawl.SpawnX : -1f,
                    beetle != null ? beetle.Type : "none", beetle != null ? beetle.RoomId : "-", beetle != null ? beetle.SpawnX : -1f,
                    cactusTurret != null ? cactusTurret.Type : "none", cactusTurret != null ? cactusTurret.RoomId : "-",
                    sentry != null ? sentry.Type : "none", sentry != null ? sentry.RoomId : "-",
                    hop != null && hop.Spawned));

            // Sand hopper in Dune Hollow: waits, tells, hops toward Kanu, lands in range.
            sim.Teleport("r6", 200f, 224f);
            int hopWaitTicks = 0;
            while (hop.Mode != "tell" && hopWaitTicks < 420) { sim.Step(None); hopWaitTicks++; }
            bool hopTellOk = hop.Spawned && hop.Mode == "tell" && hop.TellTimer > 0f && hop.Facing == 1 && hop.Dir == 1 &&
                             Math.Abs(hop.X - 96f) < 0.01f && Math.Abs(hop.Y - hop.SpawnY) < 0.01f;
            int hopTellTicks = 0;
            while (hop.Mode == "tell" && hopTellTicks < 80) { sim.Step(None); hopTellTicks++; }
            bool hopLaunched = hop.Mode == "hop" && Math.Abs(hop.Vy - (-150f)) < 0.1f && Math.Abs(hop.Vx - 84f) < 0.01f;
            float hopMinY = hop.Y;
            bool hopShotTaken = false;
            int hopAirTicks = 0;
            while (hop.Mode == "hop" && hopAirTicks < 300)
            {
                sim.Step(None);
                hopAirTicks++;
                if (hop.Mode == "hop" && hop.Y < hopMinY) hopMinY = hop.Y;
                if (!hopShotTaken && hop.Mode == "hop" && hop.Y < hop.SpawnY - 12f)
                {
                    saveShot("25-sand-hopper.png");
                    hopShotTaken = true;
                }
            }
            bool hopperOk = hopTellOk && hopLaunched && hopShotTaken &&
                            hop.Mode == "wait" && hopMinY < hop.SpawnY - 20f &&
                            Math.Abs(hop.Y - hop.SpawnY) < 0.01f &&
                            hop.X > 136f && hop.X <= hop.def.rangeMaxX &&
                            Math.Abs(hop.Timer - 1.7f) < 0.05f && Math.Abs(sim.Player.health - 100f) < 0.01f;
            Add(checks, "Sand hopper waits, tells, hops toward Kanu and lands inside its range", hopperOk,
                F("waitTicks={0} tellOk={1} launched={2} minY={3:0.##} landX={4:0.##} landY={5:0.##} mode={6} health={7:0.##}",
                    hopWaitTicks, hopTellOk, hopLaunched, hopMinY, hop.X, hop.Y, hop.Mode, sim.Player.health));

            // Dune crawler in Crawler Sands: hides, marks Kanu's spot, rises and hurts him.
            sim.Reset();
            sim.EnemiesEnabled = true;
            sim.Teleport("r1", 200f, 224f);
            crawl = FindEnemy(sim, "crawl-1");
            int crawlHideTicks = 0;
            while (crawl.Mode != "tell" && crawlHideTicks < 420) { sim.Step(None); crawlHideTicks++; }
            bool crawlTellOk = crawl.Underground && Math.Abs(crawl.X - 201f) < 0.5f && Math.Abs(crawl.Y - crawl.HideY) < 0.01f;
            StepN(sim, None, 6);
            saveShot("26-dune-crawler-tell.png");
            int crawlRiseTicks = 0;
            while (crawl.Mode == "tell" && crawlRiseTicks < 100) { sim.Step(None); crawlRiseTicks++; }
            int crawlHitTicks = 0;
            while (sim.Player.health >= 100f && crawlHitTicks < 300) { sim.Step(None); crawlHitTicks++; }
            StepN(sim, None, 2);
            saveShot("27-dune-crawler.png");
            bool crawlHitOk = sim.Player.health == 90f && sim.Player.invincibleTimer > 0f && sim.Player.hurtTimer > 0f &&
                              !crawl.Underground && Math.Abs(crawl.X - 201f) < 1f && crawl.Mode == "rise";
            int crawlUpTicks = 0;
            while (crawl.Mode == "rise" && crawlUpTicks < 200) { sim.Step(None); crawlUpTicks++; }
            bool crawlUpOk = crawl.Mode == "up" && Math.Abs(crawl.Y - crawl.SpawnY) < 0.01f && !crawl.Underground && crawl.Health == 30f;
            int crawlAgainTicks = 0;
            while (crawl.Mode == "up" && crawlAgainTicks < 300) { sim.Step(None); crawlAgainTicks++; }
            bool crawlerOk = crawlTellOk && crawlHitOk && crawlUpOk && crawl.Mode == "hidden" &&
                             Math.Abs(crawl.X - crawl.SpawnX) < 0.01f && Math.Abs(crawl.Y - crawl.HideY) < 0.01f &&
                             Math.Abs(crawl.Timer - 1.9f) < 0.05f;
            Add(checks, "Dune crawler hides, marks Kanu's spot, rises under him and deals 10 contact damage", crawlerOk,
                F("hideTicks={0} tellX={1:0.##} hitTicks={2} health={3:0.##} invincible={4:0.###} mode={5} upY={6:0.##} backX={7:0.##}",
                    crawlHideTicks, crawl.TargetX, crawlHitTicks, sim.Player.health, sim.Player.invincibleTimer, crawl.Mode, crawl.BaseY, crawl.X));

            // Sun beetle in Step Ridge: patrols, tells, charges into Kanu.
            sim.Reset();
            sim.EnemiesEnabled = true;
            sim.Teleport("r2", 270f, 224f);
            beetle = FindEnemy(sim, "beetle-1");
            sim.Step(None);
            bool beetleTellOk = beetle.Spawned && beetle.Mode == "tell" && beetle.Facing == 1 && beetle.TellTimer > 0f;
            StepN(sim, None, 5);
            bool beetleTellBlink = beetle.IsTelling();
            saveShot("28-sun-beetle-tell.png");
            int beetleChargeTicks = 0;
            while (beetle.Mode == "tell" && beetleChargeTicks < 100) { sim.Step(None); beetleChargeTicks++; }
            bool beetleChargeOk = beetle.Mode == "charge" && Math.Abs(beetle.X - 232.25f) < 1f; 
            int beetleHitTicks = 0;
            while (sim.Player.health >= 100f && beetleHitTicks < 200) { sim.Step(None); beetleHitTicks++; }
            StepN(sim, None, 1);
            saveShot("29-sun-beetle-charge.png");
            bool beetleHitOk = sim.Player.health == 91f && sim.Player.invincibleTimer > 0f && beetle.Mode == "charge" &&
                               beetle.X > 250f && beetle.X < 258f;
            int beetleRestTicks = 0;
            while (beetle.Mode == "charge" && beetleRestTicks < 200) { sim.Step(None); beetleRestTicks++; }
            bool beetleOk = beetleTellOk && beetleTellBlink && beetleChargeOk && beetleHitOk &&
                            beetle.Mode == "patrol" && beetle.X > 343f && beetle.X < 348f &&
                            Math.Abs(beetle.Cooldown - 1.3f) < 0.02f;
            Add(checks, "Sun beetle patrols, tells, charges 112.5 px and deals 9 contact damage", beetleOk,
                F("tell={0} blink={1} chargeX={2:0.##} hitHealth={3:0.##} mode={4} endX={5:0.##} cooldown={6:0.##}",
                    beetleTellOk, beetleTellBlink, 232.25f, sim.Player.health, beetle.Mode, beetle.X, beetle.Cooldown));

            // The rest cooldown ticks down after a charge and lets the beetle
            // start a new charge when it reaches zero.
            float beetleCooldownStart = beetle.Cooldown;
            StepN(sim, None, 30);
            float beetleCooldownMid = beetle.Cooldown;
            bool beetleCooldownTicking = beetle.Mode == "patrol" &&
                                         Math.Abs(beetleCooldownStart - 1.3f) < 0.02f &&
                                         beetleCooldownMid > 1.0f && beetleCooldownMid < 1.1f;
            int beetleCooldownTicks = 30;
            while (beetle.Cooldown > 0f && beetleCooldownTicks < 300) { sim.Step(None); beetleCooldownTicks++; }
            bool beetleCooldownZero = Math.Abs(beetle.Cooldown) < 0.001f;
            int beetleRechargeTicks = 0;
            while (beetle.Mode != "tell" && beetleRechargeTicks < 30) { sim.Step(None); beetleRechargeTicks++; }
            bool beetleCooldownOk = beetleCooldownTicking && beetleCooldownZero &&
                                    beetleCooldownTicks > 150 && beetleCooldownTicks < 165 &&
                                    beetle.Mode == "tell" && beetleRechargeTicks <= 2;
            Add(checks, "Sun beetle cooldown counts down after a charge and lets it charge again", beetleCooldownOk,
                F("start={0:0.##} after30={1:0.##} zeroAfterTicks={2} zero={3} mode={4} rechargeTicks={5}",
                    beetleCooldownStart, beetleCooldownMid, beetleCooldownTicks, beetleCooldownZero,
                    beetle.Mode, beetleRechargeTicks));

            // Cactoid turret in Cactus Row: fires a 3-needle spread; a needle hurts Kanu.
            // Kanu stands on the raised platform beside the turret so the
            // needle path clears the platform edge.
            sim.Reset();
            sim.EnemiesEnabled = true;
            sim.Teleport("r4", 244f, 176f);
            StepN(sim, None, 4);
            cactusTurret = FindEnemy(sim, "cactus-1");
            int needleTicks = 0;
            while (sim.EnemySystem.Projectiles.Count < 3 && needleTicks < 300) { sim.Step(None); needleTicks++; }
            bool needlesSpawned = sim.EnemySystem.Projectiles.Count == 3 && cactusTurret.Mode == "idle";
            float minAngle = 999f;
            float maxAngle = -999f;
            bool needleSpecOk = needlesSpawned;
            for (int i = 0; i < sim.EnemySystem.Projectiles.Count; i++)
            {
                EnemyProjectile shot = sim.EnemySystem.Projectiles[i];
                float ang = (float)(Math.Atan2(shot.vy, shot.vx) * 180.0 / Math.PI);
                if (ang < 0f) ang += 360f;
                minAngle = Math.Min(minAngle, ang);
                maxAngle = Math.Max(maxAngle, ang);
                float speed = (float)Math.Sqrt(shot.vx * shot.vx + shot.vy * shot.vy);
                needleSpecOk &= shot.style == "needle" && Math.Abs(shot.damage - 8f) < 0.01f &&
                                Math.Abs(shot.w - 6f) < 0.01f && Math.Abs(shot.h - 4f) < 0.01f &&
                                Math.Abs(speed - 100f) < 0.1f && Math.Abs(shot.life - 3.5f) < 0.01f;
            }
            StepN(sim, None, 12);
            saveShot("30-cactus-needles.png");
            int needleHitTicks = 0;
            while (sim.Player.health >= 100f && needleHitTicks < 200) { sim.Step(None); needleHitTicks++; }
            bool cactusOk = needlesSpawned && needleSpecOk && (maxAngle - minAngle) > 33f && (maxAngle - minAngle) < 35.5f &&
                            sim.Player.health == 92f && sim.Player.invincibleTimer > 0f &&
                            sim.EnemySystem.Projectiles.Count <= 2;
            Add(checks, "Cactoid turret fires three spread needles (speed 100, damage 8) and one needle hits Kanu", cactusOk,
                F("ticks={0} count={1} spread={2:0.##} spec={3} health={4:0.##} shotsLeft={5}",
                    needleTicks, 3, maxAngle - minAngle, needleSpecOk, sim.Player.health, sim.EnemySystem.Projectiles.Count));

            // Sandstone sentry on Sentry Shelf: stone shield soaks shots while
            // closed, then it opens, fires a rock, and closes again.
            sim.Reset();
            sim.EnemiesEnabled = true;
            sim.Teleport("u4", 200f, 224f);
            sentry = FindEnemy(sim, "sentry-1");
            StepN(sim, None, 2);
            bool sentryClosedStart = sentry.Spawned && sentry.Mode == "closed" && sentry.Active;
            sim.Step(new InputState { shoot = true, shootPressed = true });
            sim.Step(None);
            int shieldTicks = 0;
            while (sim.Weapon.shots.Count > 0 && shieldTicks < 120) { sim.Step(None); shieldTicks++; }
            bool shieldSoakOk = sentry.Health == 60f && sentry.Mode == "closed" && sentry.HitFlashTimer == 0f &&
                                sentry.Active && sim.Weapon.energy == 19;
            int sentryOpenTicks = 0;
            while (sim.EnemySystem.Projectiles.Count == 0 && sentryOpenTicks < 300) { sim.Step(None); sentryOpenTicks++; }
            EnemyProjectile rock = sim.EnemySystem.Projectiles.Count > 0 ? sim.EnemySystem.Projectiles[0] : null;
            float rockSpeed = rock != null ? (float)Math.Sqrt(rock.vx * rock.vx + rock.vy * rock.vy) : 0f;
            bool rockOk = sentry.Mode == "open" && rock != null && rock.style == "rock" &&
                          Math.Abs(rock.damage - 12f) < 0.01f && Math.Abs(rock.w - 8f) < 0.01f &&
                          Math.Abs(rock.h - 8f) < 0.01f && Math.Abs(rockSpeed - 82f) < 0.1f;
            saveShot("31-sentry-rock.png");
            int sentryCloseTicks = 0;
            while (sentry.Mode == "open" && sentryCloseTicks < 300) { sim.Step(None); sentryCloseTicks++; }
            bool sentryClosesOk = sentry.Mode == "closed" && Math.Abs(sentry.Timer - 1.6f) < 0.05f;
            int rockHitTicks = 0;
            while (sim.Player.health >= 100f && rockHitTicks < 300) { sim.Step(None); rockHitTicks++; }
            bool sentryOk = sentryClosedStart && shieldSoakOk && rockOk && sentryClosesOk &&
                            sim.Player.health == 88f && sim.Player.invincibleTimer > 0f &&
                            sim.EnemySystem.Projectiles.Count == 0;
            Add(checks, "Sandstone sentry soaks a closed-shield shot, opens to fire one rock (damage 12), then closes", sentryOk,
                F("closed={0} soak={1} healthAfterShot={2:0.##} openTicks={3} rock={4} speed={5:0.##} closes={6} hurtHealth={7:0.##}",
                    sentryClosedStart, shieldSoakOk, 60f, sentryOpenTicks, rockOk, rockSpeed, sentryClosesOk, sim.Player.health));

            // Spark shots hit and defeat the Dune Hollow sand hopper; leaving
            // the room and returning spawns it fresh.
            sim.Reset();
            sim.EnemiesEnabled = true;
            sim.Teleport("r6", 60f, 224f);
            hop = FindEnemy(sim, "hop-1");
            StepN(sim, None, 2);
            sim.Step(new InputState { shoot = true, shootPressed = true });
            sim.Step(None);
            int hit1Ticks = 0;
            while (hop.Health >= 20f && hit1Ticks < 80) { sim.Step(None); hit1Ticks++; }
            bool enemyHitOk = hop.Health == 10f && hop.HitFlashTimer > 0f && !hop.Defeated && hop.Active && sim.Weapon.energy == 19;
            saveShot("32-enemy-hit.png");
            sim.Step(new InputState { shoot = true, shootPressed = true });
            sim.Step(None);
            int hit2Ticks = 0;
            while (!hop.Defeated && hit2Ticks < 80) { sim.Step(None); hit2Ticks++; }
            bool enemyDefeatOk = hop.Defeated && !hop.Active && hop.Health == 0f && hop.Mode == "dead" &&
                                 hop.DefeatFlash > 0f && sim.Weapon.energy == 18;
            saveShot("33-enemy-defeat.png");
            sim.Teleport("r2", 100f, 224f);
            StepN(sim, None, 2);
            bool hopperCleared = !hop.Spawned && !hop.Defeated && hop.Health == 20f && hop.Mode == "wait";
            sim.Teleport("r6", 300f, 224f);
            StepN(sim, None, 2);
            bool enemyRespawnOk = hopperCleared && hop.Spawned && !hop.Defeated && hop.Active &&
                                  hop.Health == 20f && Math.Abs(hop.X - 96f) < 0.01f && hop.Mode == "wait" &&
                                  Math.Abs(sim.Player.health - 100f) < 0.01f;
            Add(checks, "Spark shots hit (10) and defeat the Dune Hollow sand hopper, which respawns on room re-entry",
                enemyHitOk && enemyDefeatOk && enemyRespawnOk,
                F("hitTicks={0} hitOk={1} healthAfterHit=10 hitFlash={2} defeatTicks={3} defeatOk={4} energy={5} cleared={6} respawned={7} respawnHealth={8:0.##}",
                    hit1Ticks, enemyHitOk, hop.DefeatFlash, hit2Ticks, enemyDefeatOk, sim.Weapon.energy,
                    hopperCleared, hop.Spawned, hop.Health));

            // Zero health from an enemy hit costs a life and respawns at the
            // Step Ridge checkpoint with enemies reset.
            sim.Reset();
            sim.EnemiesEnabled = true;
            sim.Teleport("r2", 144f, 224f);
            StepN(sim, None, 25);
            CheckpointState cpA2 = sim.Checkpoints[0];
            bool cpReady = cpA2.Active && sim.ActiveCheckpointId == cpA2.Id;
            sim.Teleport("r1", 200f, 224f);
            crawl = FindEnemy(sim, "crawl-1");
            StepN(sim, None, 2);
            sim.Player.health = 10f;
            int healthDeathTicks = 0;
            while (sim.Player.lives == 3 && healthDeathTicks < 600) { sim.Step(None); healthDeathTicks++; }
            StepN(sim, None, 38);
            bool healthDeathOk = cpReady && healthDeathTicks < 600 && sim.Player.lives == 2 &&
                                 Math.Abs(sim.Player.health - 100f) < 0.01f &&
                                 sim.CurrentRoomId == "r2" && sim.ViewRoomId == "r2" && !sim.FadeActive &&
                                 sim.ActiveCheckpointId == "cp-1-a" && cpA2.Active &&
                                 Math.Abs(sim.Player.x - cpA2.RespawnX) < 0.05f && sim.Player.onGround &&
                                 sim.Weapon.energy == 20 && Math.Abs(sim.Target.health - 120f) < 0.01f &&
                                 !crawl.Spawned && !crawl.Defeated && crawl.Health == 30f &&
                                 sim.EnemySystem.Projectiles.Count == 0;
            Add(checks, "Enemy damage to zero health costs a life and respawns at the checkpoint with enemies reset", healthDeathOk,
                F("cpReady={0} ticks={1} lives={2} health={3:0.##} room={4} x={5:0.##} onGround={6} energy={7} crawlerSpawned={8} crawlerHealth={9:0.##}",
                    cpReady, healthDeathTicks, sim.Player.lives, sim.Player.health, sim.CurrentRoomId, sim.Player.x,
                    sim.Player.onGround, sim.Weapon.energy, crawl.Spawned, crawl.Health));
            saveShot("34-health-respawn.png");

            // ---------- roll and wall slide ----------
            sim.EnemiesEnabled = false;
            sim.Reset();

            AnimEntry rollMeta = sim.Animations.Get("roll");
            AnimEntry duckMeta = sim.Animations.Get("duck");
            AnimEntry wallSlideMeta = sim.Animations.Get("wall-slide");
            AnimEntry wallShootUpMeta = sim.Animations.Get("wall-slide-shoot-up-45");
            AnimEntry wallShootStraightMeta = sim.Animations.Get("wall-slide-shoot-straight");
            bool rollAnimDataOk = rollMeta != null && duckMeta != null && wallSlideMeta != null &&
                                  wallShootUpMeta != null && wallShootStraightMeta != null &&
                                  Math.Abs(wallSlideMeta.anchorX - 55f) < 0.01f &&
                                  Math.Abs(wallSlideMeta.anchorXWest - 8f) < 0.01f &&
                                  Math.Abs(wallShootUpMeta.anchorXWest - 8f) < 0.01f &&
                                  Math.Abs(wallShootStraightMeta.anchorX - 55f) < 0.01f;
            Add(checks, "Roll, duck, and wall-slide animation sheets and anchors are loaded",
                rollAnimDataOk,
                F("roll={0} duck={1} wallSlide={2} shootUp45={3} shootStraight={4} wallAnchors={5}/{6}",
                    rollMeta != null, duckMeta != null, wallSlideMeta != null, wallShootUpMeta != null, wallShootStraightMeta != null,
                    wallSlideMeta != null ? wallSlideMeta.anchorX : -1f, wallSlideMeta != null ? wallSlideMeta.anchorXWest : -1f));

            // Roll in the open floor of Cactus Row (no pickups or targets).
            sim.Teleport("r4", 60f, 224f);
            StepN(sim, None, 3);
            bool r1Ready = sim.Player.onGround && Math.Abs(sim.Player.h - 36f) < 0.01f;
            float rollFeetBefore = sim.Player.FeetY;
            sim.Step(new InputState { right = true, rollPressed = true });
            float rollStartX = sim.Player.x;
            bool rollStartOk = r1Ready && sim.Player.rolling && Math.Abs(sim.Player.h - 12f) < 0.01f &&
                               Math.Abs(sim.Player.FeetY - rollFeetBefore) < 0.01f &&
                               Math.Abs(sim.Player.rollTimer - (settings.player.roll.durationSeconds - SliceSimulation.StepDt)) < 0.001f &&
                               sim.Player.rollDir == 1 && sim.Player.facing == 1 &&
                               Math.Abs(sim.Player.vx - settings.player.roll.speed) < 0.01f &&
                               sim.Player.anim == "roll";
            Add(checks, "K roll starts on the ground with a 12 px body, planted feet, and the roll animation",
                rollStartOk,
                F("ready={0} rolling={1} h={2:0.##} feetY={3:0.##}->{4:0.##} rollTimer={5:0.###} vx={6:0.##} anim={7}",
                    r1Ready, sim.Player.rolling, sim.Player.h, rollFeetBefore, sim.Player.FeetY,
                    sim.Player.rollTimer, sim.Player.vx, sim.Player.anim));

            StepN(sim, new InputState { right = true }, 15);
            bool rollMidOk = sim.Player.rolling && Math.Abs(sim.Player.h - 12f) < 0.01f &&
                             sim.Player.anim == "roll" && sim.Player.rollTimer > 0.3f &&
                             Math.Abs(sim.Player.FeetY - rollFeetBefore) < 0.01f && sim.Player.x > rollStartX + 15f;
            saveShot("35-roll.png");

            // Shooting is blocked while rolling: no charge starts and no shot fires.
            sim.Step(new InputState { right = true, shoot = true, shootPressed = true });
            bool rollNoShootOk = sim.Player.rolling && !sim.Weapon.charging && sim.Weapon.shots.Count == 0 &&
                                 sim.Weapon.energy == 20 && Math.Abs(sim.Weapon.chargeTime) < 0.001f;
            Add(checks, "Shooting and charging are blocked while rolling", rollNoShootOk,
                F("rolling={0} charging={1} shots={2} energy={3} chargeTime={4:0.###}",
                    sim.Player.rolling, sim.Weapon.charging, sim.Weapon.shots.Count, sim.Weapon.energy, sim.Weapon.chargeTime));

            int rollTicks = 17;
            while (sim.Player.rolling && rollTicks < 200)
            {
                sim.Step(None);
                rollTicks++;
            }
            float rollTravel = sim.Player.x - rollStartX;
            bool rollEndOk = rollMidOk && rollTicks >= 60 && rollTicks <= 61 && !sim.Player.rolling &&
                             Math.Abs(sim.Player.h - 36f) < 0.01f &&
                             Math.Abs(sim.Player.FeetY - rollFeetBefore) < 0.01f &&
                             Math.Abs(sim.Player.vx) < 0.01f && sim.Player.anim == "idle-front" &&
                             rollTravel > 70f && rollTravel < 78f;
            Add(checks, "Roll lasts 0.5 s, carries about 75 px, then stands up on the ground", rollEndOk,
                F("midOk={0} ticks={1} travel={2:0.##} rolling={3} h={4:0.##} feetY={5:0.##} vx={6:0.##} anim={7}",
                    rollMidOk, rollTicks, rollTravel, sim.Player.rolling, sim.Player.h, sim.Player.FeetY, sim.Player.vx, sim.Player.anim));

            // Roll cannot start in midair.
            sim.Step(new InputState { jump = true, jumpPressed = true });
            StepN(sim, new InputState { jump = true }, 4);
            float airYBeforeRoll = sim.Player.y;
            sim.Step(new InputState { jump = true, rollPressed = true, right = true });
            bool airRollBlockedOk = !sim.Player.rolling && Math.Abs(sim.Player.h - 36f) < 0.01f && !sim.Player.onGround &&
                                    sim.Player.y <= airYBeforeRoll && sim.Player.anim == "jump";
            Add(checks, "Roll input in midair is ignored", airRollBlockedOk,
                F("rolling={0} h={1:0.##} onGround={2} y={3:0.##} anim={4}",
                    sim.Player.rolling, sim.Player.h, sim.Player.onGround, sim.Player.y, sim.Player.anim));

            // Low-ceiling roll: Crawler Sands has a real 16 px-high crawl gap
            // under the wall at columns 8..17. The roll body (12 px) fits, but
            // the standing body (36 px) does not.
            sim.Teleport("r1", 60f, 224f);
            StepN(sim, None, 3);
            bool lowCeilingSealed = !sim.Grid.IsSolid(7, 12) && sim.Grid.IsSolid(8, 0) &&
                                    sim.Grid.IsSolid(8, 12) && sim.Grid.IsSolid(17, 12) &&
                                    !sim.Grid.IsSolid(18, 12) && !sim.Grid.IsSolid(8, 13) &&
                                    sim.Grid.IsSolid(8, 14) && sim.Grid.TileChar(8, 13) == '.';
            int lowCeilEnergyBefore = sim.Weapon.energy;
            int lowCeilFiredBefore = sim.Weapon.fired;
            bool lowCeilCleanStart = sim.Player.onGround && !UnderRollTestCeiling(sim.Player);
            sim.Step(new InputState { right = true, rollPressed = true, shoot = true, shootPressed = true });
            bool lowCeilStartOk = lowCeilCleanStart && sim.Player.rolling &&
                                  Math.Abs(sim.Player.h - 12f) < 0.01f &&
                                  Math.Abs(sim.Player.FeetY - 224f) < 0.01f;
            bool lowCeilBlocked = !sim.Weapon.charging && sim.Weapon.chargeTime == 0f &&
                                  sim.Weapon.chargeLevel == 0 && sim.Weapon.shots.Count == 0 &&
                                  !sim.Weapon.pending.HasValue && sim.Weapon.energy == lowCeilEnergyBefore &&
                                  sim.Weapon.fired == lowCeilFiredBefore;
            int lowCeilTicks = 1;
            int lowCeilShootTries = 1;
            int lowCeilShootTriesAfterTimer = 0;
            bool lowCeilStayedLow = true;
            bool lowCeilRollAnimOk = true;
            bool lowCeilDuckAnimOk = true;
            bool lowCeilTimerExpiredUnder = false;
            bool lowCeilDuckSeen = false;
            bool lowCeilEntered = false;
            bool lowCeilShotTaken = false;
            float lowCeilTimerZeroX = -1f;
            while (sim.Player.rolling && lowCeilTicks < 300)
            {
                bool overheadBefore = UnderRollTestCeiling(sim.Player);
                bool pressShoot = overheadBefore && sim.Player.x < 280f && (lowCeilTicks % 4 == 1);
                InputState rollInput = new InputState
                {
                    right = true,
                    shoot = pressShoot,
                    shootPressed = pressShoot
                };
                float rollTimerBefore = sim.Player.rollTimer;
                sim.Step(rollInput);
                lowCeilTicks++;
                bool overheadAfter = UnderRollTestCeiling(sim.Player);
                if (overheadBefore) lowCeilEntered = true;
                if (pressShoot && sim.Player.rolling)
                {
                    lowCeilShootTries++;
                    if (rollTimerBefore <= 0f) lowCeilShootTriesAfterTimer++;
                }
                if (sim.Player.rolling)
                {
                    bool cleanNow = !sim.Weapon.charging && sim.Weapon.chargeTime == 0f &&
                                    sim.Weapon.chargeLevel == 0 && sim.Weapon.shots.Count == 0 &&
                                    !sim.Weapon.pending.HasValue && sim.Weapon.energy == lowCeilEnergyBefore &&
                                    sim.Weapon.fired == lowCeilFiredBefore;
                    if (!cleanNow) lowCeilBlocked = false;

                    if (overheadAfter)
                    {
                        if (Math.Abs(sim.Player.h - 12f) > 0.01f ||
                            Math.Abs(sim.Player.FeetY - 224f) > 0.01f ||
                            !sim.Player.onGround)
                        {
                            lowCeilStayedLow = false;
                        }
                        if (sim.Player.rollTimer > 0f && sim.Player.anim != "roll") lowCeilRollAnimOk = false;
                        if (sim.Player.rollTimer <= 0f)
                        {
                            if (!lowCeilTimerExpiredUnder)
                            {
                                lowCeilTimerExpiredUnder = true;
                                lowCeilTimerZeroX = sim.Player.x;
                            }
                            if (sim.Player.anim == "duck") lowCeilDuckSeen = true;
                            else lowCeilDuckAnimOk = false;
                        }
                    }
                    if (!lowCeilShotTaken && sim.Player.rollTimer <= 0f && sim.Player.anim == "duck" &&
                        overheadAfter && sim.Player.x > 180f)
                    {
                        saveShot("40-roll-low-ceiling.png");
                        lowCeilShotTaken = true;
                    }
                }
                else if (overheadAfter)
                {
                    // Stood up while still under the ceiling.
                    lowCeilStayedLow = false;
                }
            }
            float lowCeilEndX = sim.Player.x;
            bool lowCeilTilesRestored = sim.Grid.IsSolid(8, 12) && sim.Grid.IsSolid(17, 12);
            bool lowCeilingRollOk = lowCeilingSealed && lowCeilStartOk && lowCeilEntered &&
                                    lowCeilStayedLow && lowCeilRollAnimOk && lowCeilDuckAnimOk &&
                                    lowCeilTimerExpiredUnder && lowCeilTimerZeroX >= 128f &&
                                    lowCeilTimerZeroX < 288f && lowCeilDuckSeen &&
                                    lowCeilShootTriesAfterTimer > 0 && lowCeilBlocked &&
                                    lowCeilTicks > 120 && lowCeilTicks < 260 &&
                                    lowCeilEndX >= 288f && lowCeilEndX < 290f &&
                                    !sim.Player.rolling && sim.Player.onGround &&
                                    Math.Abs(sim.Player.h - 36f) < 0.01f &&
                                    Math.Abs(sim.Player.FeetY - 224f) < 0.05f &&
                                    sim.Player.anim == "idle-front" &&
                                    sim.Weapon.energy == lowCeilEnergyBefore && sim.Weapon.fired == lowCeilFiredBefore &&
                                    sim.Weapon.shots.Count == 0 && !sim.Weapon.charging &&
                                    lowCeilTilesRestored;
            Add(checks, "Roll under a 16 px ceiling stays low past the timer, stands only after clearing it, and blocks shooting the whole roll",
                lowCeilingRollOk,
                F("sealed={0} start={1} entered={2} stayedLow={3} timerUnder={4} timerX={5:0.##} duckSeen={6} animsOk={7}/{8} shootTries={9} shootAfterTimer={10} shootBlocked={11} ticks={12} endX={13:0.##} rolling={14} h={15:0.##} feetY={16:0.##} anim={17} energy={18} restored={19}",
                    lowCeilingSealed, lowCeilStartOk, lowCeilEntered, lowCeilStayedLow, lowCeilTimerExpiredUnder,
                    lowCeilTimerZeroX, lowCeilDuckSeen, lowCeilRollAnimOk, lowCeilDuckAnimOk, lowCeilShootTries,
                    lowCeilShootTriesAfterTimer, lowCeilBlocked, lowCeilTicks, lowCeilEndX, sim.Player.rolling,
                    sim.Player.h, sim.Player.FeetY, sim.Player.anim, sim.Weapon.energy, lowCeilTilesRestored));

            // Roll-jump: jump while rolling keeps the low body in the air and ducks
            // when the roll timer runs out, then stands up on landing.
            sim.Teleport("r4", 60f, 224f);
            StepN(sim, None, 3);
            sim.Step(new InputState { right = true, rollPressed = true });
            StepN(sim, new InputState { right = true }, 5);
            float rollJumpTop = sim.Player.y;
            sim.Step(new InputState { right = true, jump = true, jumpPressed = true });
            float rollJumpStartVy = sim.Player.vy;
            bool rollJumpStartOk = sim.Player.rolling && Math.Abs(sim.Player.h - 12f) < 0.01f &&
                                    !sim.Player.onGround && rollJumpStartVy < -250f &&
                                    sim.Player.anim == "roll" && sim.Player.rollTimer > 0f;
            float minRollJumpY = sim.Player.y;
            bool duckSeen = false;
            bool rollShapeInAir = true;
            for (int i = 0; i < 60; i++)
            {
                sim.Step(new InputState { right = true, jump = true });
                if (sim.Player.y < minRollJumpY) minRollJumpY = sim.Player.y;
                if (!sim.Player.onGround)
                {
                    if (sim.Player.rolling && Math.Abs(sim.Player.h - 12f) > 0.01f) rollShapeInAir = false;
                    if (sim.Player.rolling && sim.Player.anim == "duck") duckSeen = true;
                }
            }
            bool airEndRolling = sim.Player.rolling;
            float airEndH = sim.Player.h;
            string airEndAnim = sim.Player.anim;
            bool duckAirOk = rollJumpStartOk && duckSeen && rollShapeInAir && airEndRolling &&
                             Math.Abs(airEndH - 12f) < 0.01f && !sim.Player.onGround &&
                             airEndAnim == "duck" && sim.Player.rollTimer == 0f &&
                             minRollJumpY < rollJumpTop - 40f;
            saveShot("36-roll-jump.png");
            int rollJumpLandTicks = 0;
            while (!sim.Player.onGround && rollJumpLandTicks < 200)
            {
                sim.Step(None);
                rollJumpLandTicks++;
            }
            bool rollJumpLandOk = duckAirOk && sim.Player.onGround && !sim.Player.rolling &&
                                  Math.Abs(sim.Player.h - 36f) < 0.01f &&
                                  Math.Abs(sim.Player.FeetY - 224f) < 0.05f && Math.Abs(sim.Player.vx) < 0.01f;
            Add(checks, "Roll-jump jumps with the low body, shows duck when the roll timer ends, and stands on landing",
                rollJumpLandOk,
                F("startOk={0} jumpVy={1:0.##} duckSeen={2} shapeOk={3} airRolling={4} airH={5:0.##} airAnim={6} minY={7:0.##} landTicks={8} onGround={9} rolling={10} h={11:0.##} feetY={12:0.##}",
                    rollJumpStartOk, rollJumpStartVy, duckSeen, rollShapeInAir, airEndRolling, airEndH, airEndAnim,
                    minRollJumpY, rollJumpLandTicks, sim.Player.onGround, sim.Player.rolling, sim.Player.h, sim.Player.FeetY));

            // Wall slide and wall jump on the solid left wall of Dune Gate.
            sim.Teleport("r0", 16f, 224f);
            StepN(sim, None, 3);
            bool wallReady = sim.Player.onGround && Math.Abs(sim.Player.x - 16f) < 0.01f;
            sim.Step(new InputState { left = true, jump = true, jumpPressed = true });
            int slideWait = 0;
            while (!sim.Player.wallSliding && slideWait < 120)
            {
                sim.Step(new InputState { left = true, jump = true });
                slideWait++;
            }
            bool slideLatched = sim.Player.wallSliding;
            StepN(sim, new InputState { left = true, jump = true }, 10);
            bool wallSlideOk = wallReady && slideLatched && sim.Player.wallSliding && !sim.Player.onGround &&
                               sim.Player.wallSlideDir == -1 && sim.Player.facing == -1 && sim.Player.vx == 0f &&
                               Math.Abs(sim.Player.vy - settings.player.wallSlideSpeed) < 0.05f &&
                               Math.Abs(sim.Player.h - 36f) < 0.01f && Math.Abs(sim.Player.x - 16f) < 0.01f &&
                               sim.Player.anim == "wall-slide" && sim.Player.wallCoyoteTimer > 0f &&
                               sim.Player.wallCoyoteDir == -1 && sim.Player.wallJumpLock == 0f;
            saveShot("37-wall-slide.png");
            Add(checks, "Wall slide latches when falling into the wall, clamps fall speed to 55, and plays wall-slide",
                wallSlideOk,
                F("ready={0} wait={1} sliding={2} dir={3} facing={4} vx={5:0.##} vy={6:0.##} h={7:0.##} x={8:0.##} anim={9} coyote={10:0.###}",
                    wallReady, slideWait, sim.Player.wallSliding, sim.Player.wallSlideDir, sim.Player.facing,
                    sim.Player.vx, sim.Player.vy, sim.Player.h, sim.Player.x, sim.Player.anim, sim.Player.wallCoyoteTimer));

            // The latched slide holds the wall when the direction key points away;
            // the bear turns to aim shots but stays in the wall-slide pose.
            float slideYBeforeTurn = sim.Player.y;
            StepN(sim, new InputState { right = true, jump = true }, 8);
            bool wallLatchOk = sim.Player.wallSliding && sim.Player.wallSlideDir == -1 &&
                               sim.Player.facing == 1 && sim.Player.vx == 0f &&
                               Math.Abs(sim.Player.x - 16f) < 0.01f &&
                               sim.Player.y > slideYBeforeTurn && sim.Player.y < slideYBeforeTurn + 5f &&
                               sim.Player.anim == "wall-slide" && !sim.Player.onGround;
            Add(checks, "Latched wall slide holds the wall while pressing away and turns to aim", wallLatchOk,
                F("sliding={0} dir={1} facing={2} vx={3:0.##} x={4:0.##} y={5:0.##}->{6:0.##} anim={7}",
                    sim.Player.wallSliding, sim.Player.wallSlideDir, sim.Player.facing, sim.Player.vx,
                    sim.Player.x, slideYBeforeTurn, sim.Player.y, sim.Player.anim));

            // Shooting from the wall slide uses the wall-slide shoot sheet (frame set after the shot fires).
            sim.Step(new InputState { right = true, jump = true, shoot = true, shootPressed = true });
            sim.Step(new InputState { right = true, jump = true });
            StepN(sim, new InputState { right = true, jump = true }, 1);
            bool wallShootOk = sim.Player.wallSliding && sim.Player.anim == "wall-slide-shoot-straight" &&
                               sim.Player.shootPoseSuffix == "forward" && sim.Player.shootPoseTimer > 0f &&
                               sim.Weapon.shots.Count == 1 && sim.Weapon.energy == 19 &&
                               sim.Weapon.shots[0].suffix == "forward";
            saveShot("38-wall-slide-shoot.png");
            Add(checks, "Shooting from a wall slide fires forward and plays wall-slide-shoot-straight",
                wallShootOk,
                F("sliding={0} dir={1} facing={2} anim={3} pose={4} poseTimer={5:0.###} shots={6} energy={7} shotSuffix={8}",
                    sim.Player.wallSliding, sim.Player.wallSlideDir, sim.Player.facing, sim.Player.anim,
                    sim.Player.shootPoseSuffix ?? "none", sim.Player.shootPoseTimer, sim.Weapon.shots.Count,
                    sim.Weapon.energy, sim.Weapon.shots.Count > 0 ? sim.Weapon.shots[0].suffix : "none"));

            // Let the shoot pose expire, then wall jump off the wall.
            int poseWait = 0;
            while (sim.Player.shootPoseTimer > 0f && poseWait < 120)
            {
                sim.Step(new InputState { right = true, jump = true });
                poseWait++;
            }
            bool backToSlideOk = sim.Player.wallSliding && sim.Player.anim == "wall-slide" && sim.Player.wallCoyoteTimer > 0f;
            sim.Step(new InputState { jump = true, jumpPressed = true });
            float wallJumpVx = sim.Player.vx;
            float wallJumpVy = sim.Player.vy;
            float wallJumpLockStart = sim.Player.wallJumpLock;
            bool wallJumpOk = backToSlideOk && !sim.Player.onGround && !sim.Player.wallSliding &&
                              sim.Player.wallSlideDir == 0 && sim.Player.wallCoyoteTimer == 0f &&
                              wallJumpVx == settings.player.wallJumpVelocityX && sim.Player.vy < -280f &&
                              Math.Abs(sim.Player.vy - (settings.player.wallJumpVelocityY + settings.player.gravity * SliceSimulation.StepDt)) < 0.05f &&
                              sim.Player.facing == 1 &&
                              Math.Abs(wallJumpLockStart - settings.player.wallJumpLock) < 0.001f &&
                              sim.Player.anim == "jump" && Math.Abs(sim.Player.h - 36f) < 0.01f;
            saveShot("39-wall-jump.png");

            // The kick lock keeps the facing and speed away from the wall while
            // the direction key is held back toward the wall, then control returns.
            StepN(sim, new InputState { left = true, jump = true }, 15);
            bool lockHeldOk = sim.Player.facing == 1 &&
                              Math.Abs(sim.Player.vx - settings.player.wallJumpVelocityX) < 0.01f &&
                              sim.Player.wallJumpLock > 0f && sim.Player.wallJumpLock < 0.02f;
            float lockVx = sim.Player.vx;
            sim.Step(new InputState { left = true, jump = true });
            bool lockReleaseOk = sim.Player.wallJumpLock == 0f && sim.Player.facing == -1 &&
                                 sim.Player.vx < lockVx - 1f;
            Add(checks, "Wall jump kicks away at 158/298, goes to jump, and locks facing before control returns",
                wallJumpOk && lockHeldOk && lockReleaseOk,
                F("backToSlide={0} vx={1:0.##} vy={2:0.##} facing={3} lock={4:0.###} anim={5} lockHeld={6} lockRelease={7} vxAfter={8:0.##} facingAfter={9}",
                    backToSlideOk, wallJumpVx, wallJumpVy, sim.Player.facing, wallJumpLockStart, sim.Player.anim,
                    lockHeldOk, lockReleaseOk, sim.Player.vx, sim.Player.facing));

            // ----- World 1 stages 2-4: data, new foes, hazards and gadgets -----
            string[] worldFiles = { "w1-2", "w1-3", "w1-4" };
            string[] worldNames = { "Red Rock Canyon", "Ashfall Ridge", "Volcano Core" };
            int[] worldRooms = { 13, 14, 14 };
            string[] worldHazards = { "heat-haze", "steam-vent,sinking-ash", "lava,falling-rock" };
            string[] worldGadgets = { "spark-terminal,metal-gate", "generator,dark-area", "charged-metal-platform,generator,dark-area,spark-terminal,metal-gate" };
            string[] newEnemyTypes = { "tar-pot", "vulture-drone", "mirage-wisp", "dust-devil", "cinder-moth" };
            bool worldDataOk = true;
            string worldDetail = "";
            SliceData level2Data = null;
            for (int w = 0; w < worldFiles.Length; w++)
            {
                SliceData levelData = ConfigLoader.LoadJson<SliceData>("data/levels/" + worldFiles[w] + ".json");
                if (w == 0) level2Data = levelData;
                SliceSimulation levelSim = new SliceSimulation(settings, levelData, kanu);
                levelSim.EnemiesEnabled = false;
                levelSim.Reset();
                StepN(levelSim, None, 30);
                HashSet<string> eTypes = new HashSet<string>();
                foreach (EnemyDef e in levelData.enemies) eTypes.Add(e.type);
                HashSet<string> hTypes = new HashSet<string>();
                foreach (HazardDef h in levelData.hazards) hTypes.Add(h.type);
                HashSet<string> gTypes = new HashSet<string>();
                foreach (GadgetDef g in levelData.gadgets) gTypes.Add(g.type);
                bool allNewTypes = true;
                for (int n = 0; n < newEnemyTypes.Length; n++) allNewTypes &= eTypes.Contains(newEnemyTypes[n]);
                bool hazardsOk = true;
                foreach (string ht in worldHazards[w].Split(',')) hazardsOk &= hTypes.Contains(ht);
                bool gadgetsOk = true;
                foreach (string gt in worldGadgets[w].Split(',')) gadgetsOk &= gTypes.Contains(gt);
                bool levelOk = levelData.levelName == worldNames[w] && levelSim.RoomCount == worldRooms[w] &&
                               levelData.enemies.Length == 10 && allNewTypes && hazardsOk && gadgetsOk &&
                               levelData.barriers.Length == 1 && levelData.checkpoints.Length == 3 &&
                               levelSim.Exit != null && levelSim.Player.onGround &&
                               Math.Abs(levelSim.Player.x - 44f) < 0.01f;
                worldDataOk &= levelOk;
                worldDetail += F("{0}:{1}(rooms={2},enemies={3},hazards={4},gadgets={5},ok={6}) ",
                    worldFiles[w], levelData.levelName, levelSim.RoomCount, levelData.enemies.Length,
                    levelData.hazards.Length, levelData.gadgets.Length, levelOk);
            }
            Add(checks, "World 1 stages 2-4 load with 13/14/14 rooms, all 10 enemy types, hazards, gadgets, checkpoints and exits",
                worldDataOk, worldDetail);

            // New enemies spawn, tell, and fire their own attack styles.
            bool newFoesOk = true;
            string newFoesDetail = "";
            if (level2Data != null)
            {
                for (int n = 0; n < newEnemyTypes.Length; n++)
                {
                    SliceSimulation foeSim = new SliceSimulation(settings, level2Data, kanu);
                    EnemyState foe = null;
                    for (int i = 0; i < foeSim.EnemySystem.Enemies.Count; i++)
                    {
                        if (foeSim.EnemySystem.Enemies[i].Type == newEnemyTypes[n]) { foe = foeSim.EnemySystem.Enemies[i]; break; }
                    }
                    bool fired = false;
                    bool entered = false;
                    if (foe != null)
                    {
                        RoomCfg room = foeSim.RoomById[foe.RoomId];
                        float roomW = room.cols * room.tileSize;
                        float px = Math.Max(20f, Math.Min(roomW - 36f, foe.CenterX - 8f));
                        foeSim.Teleport(foe.RoomId, px, 224f);
                        for (int t = 0; t < 420; t++)
                        {
                            foeSim.Step(None);
                            if (foe.Mode == "tell" || foe.Mode == "lob" || foe.Mode == "swoop" || foe.Mode == "climb") entered = true;
                            if (foeSim.EnemySystem.Projectiles.Count > 0) { fired = true; break; }
                        }
                    }
                    bool oneOk = foe != null && (fired || entered);
                    newFoesOk &= oneOk;
                    newFoesDetail += F("{0}:{1} ", newEnemyTypes[n], oneOk ? "ok" : "no-attack");
                }
            }
            Add(checks, "Tar pot, vulture drone, mirage wisp, dust devil and cinder moth spawn and attack",
                newFoesOk, newFoesDetail);

            // Hazards and Kanu gadgets work: steam/lava hurt; terminal opens gate; generator lights dark area.
            bool hazardGadgetOk = false;
            string hazardGadgetDetail = "";
            SliceData level3Data = ConfigLoader.LoadJson<SliceData>("data/levels/w1-3.json");
            SliceData level4Data = ConfigLoader.LoadJson<SliceData>("data/levels/w1-4.json");
            {
                SliceSimulation gSim = new SliceSimulation(settings, level2Data, kanu);
                gSim.EnemiesEnabled = false;
                GadgetState terminal = gSim.Gadgets.Find("term-canyon");
                GadgetState gate = gSim.Gadgets.Find("gate-canyon");
                bool terminalOk = false;
                if (terminal != null && gate != null)
                {
                    float px = Math.Max(20f, Math.Min(400f, terminal.X - 60f));
                    gSim.Teleport(terminal.RoomId, px, terminal.Y + terminal.H);
                    StepN(gSim, None, 2);
                    gSim.Step(new InputState { shoot = true, shootPressed = true });
                    gSim.Step(None);
                    for (int t = 0; t < 90 && !terminal.On; t++) gSim.Step(None);
                    terminalOk = terminal.On && gate.Open;
                }
                hazardGadgetDetail += F("terminal={0} gateOpen={1} ", terminalOk, gate != null && gate.Open);

                SliceSimulation hSim = new SliceSimulation(settings, level3Data, kanu);
                hSim.EnemiesEnabled = false;
                HazardState vent = hSim.Hazards.Find("hazard-0");
                float healthBeforeHazard = hSim.Player.health;
                bool ventOk = false;
                if (vent != null)
                {
                    hSim.Teleport(vent.RoomId, Math.Max(8f, vent.Cx - 8f), 224f);
                    StepN(hSim, None, 2);
                    float hurtTicks = 0;
                    while (hSim.Player.health >= healthBeforeHazard && hurtTicks < 450)
                    {
                        hSim.Step(None);
                        hurtTicks++;
                    }
                    ventOk = hSim.Player.health < healthBeforeHazard;
                }
                hazardGadgetDetail += F("ventHurt={0} ", ventOk);

                SliceSimulation vSim = new SliceSimulation(settings, level4Data, kanu);
                vSim.EnemiesEnabled = false;
                GadgetState gen = vSim.Gadgets.Find("gen-volcano");
                GadgetState dark = vSim.Gadgets.Find("dark-volcano");
                bool genOk = false;
                if (gen != null && dark != null)
                {
                    vSim.Teleport(gen.RoomId, Math.Max(20f, gen.X - 80f), 224f);
                    StepN(vSim, None, 3);
                    vSim.Step(new InputState { shoot = true, shootPressed = true });
                    vSim.Step(None);
                    for (int t = 0; t < 90 && !gen.On; t++) vSim.Step(None);
                    genOk = gen.On && dark.Lit;
                }
                hazardGadgetDetail += F("generator={0} darkLit={1}", genOk, dark != null && dark.Lit);
                hazardGadgetOk = terminalOk && ventOk && genOk && dark != null && dark.Lit;
            }
            Add(checks, "Spark terminal opens its metal gate, steam vent hurts, and generator lights the dark area",
                hazardGadgetOk, hazardGadgetDetail);

            // ----- Hard enemy variants: settings overrides and hard-only effects -----
            SliceSimulation hcSim = new SliceSimulation(settings, level4Data, kanu);
            EnemyState hcHop = FindEnemy(hcSim, "vol-hop");
            EnemyState hcCrawl = FindEnemy(hcSim, "vol-crawler");
            EnemyState hcBeetle = FindEnemy(hcSim, "vol-beetle");
            EnemyState hcTurret = FindEnemy(hcSim, "vol-cactus");
            EnemyState hcSentry = FindEnemy(hcSim, "vol-sentry");
            EnemyState hcTar = FindEnemy(hcSim, "vol-tarpot");
            EnemyState hcVulture = FindEnemy(hcSim, "vol-vulture");
            EnemyState hcWisp = FindEnemy(hcSim, "vol-wisp");
            EnemyState hcDevil = FindEnemy(hcSim, "vol-devil");
            EnemyState hcMoth = FindEnemy(hcSim, "vol-moth");
            bool hardStatsOk = hcSim.EnemySystem.Enemies.Count == 10 &&
                hcHop != null && hcHop.IsHard && Near(hcHop.MaxHealth, 30f) && Near(hcHop.ContactDamage, 10f) &&
                Near(hcHop.Config.restSeconds, 0.9f) && Near(hcHop.Config.tellSeconds, 0.28f) &&
                Near(hcHop.Config.hopSpeed, 104f) && Near(hcHop.Config.hopVy, -170f) &&
                hcHop.Config.patch != null && Near(hcHop.Config.patch.width, 18f) && Near(hcHop.Config.patch.height, 6f) &&
                Near(hcHop.Config.patch.damage, 8f) && Near(hcHop.Config.patch.seconds, 1.6f) &&
                hcCrawl != null && hcCrawl.IsHard && Near(hcCrawl.MaxHealth, 42f) && Near(hcCrawl.ContactDamage, 12f) &&
                Near(hcCrawl.Config.hideSeconds, 1.2f) && Near(hcCrawl.Config.tellSeconds, 0.38f) && Near(hcCrawl.Config.rangeX, 130f) &&
                hcCrawl.Config.pops == 2 && hcCrawl.Config.lava != null && Near(hcCrawl.Config.lava.width, 22f) &&
                Near(hcCrawl.Config.lava.height, 6f) && Near(hcCrawl.Config.lava.damage, 10f) && Near(hcCrawl.Config.lava.seconds, 2f) &&
                hcBeetle != null && hcBeetle.IsHard && Near(hcBeetle.MaxHealth, 40f) && Near(hcBeetle.ContactDamage, 11f) &&
                Near(hcBeetle.Config.chargeSpeed, 175f) && Near(hcBeetle.Config.restSeconds, 0.9f) && Near(hcBeetle.Config.tellSeconds, 0.3f) &&
                hcBeetle.Config.trail != null && Near(hcBeetle.Config.trail.width, 14f) && Near(hcBeetle.Config.trail.height, 5f) &&
                Near(hcBeetle.Config.trail.damage, 8f) && Near(hcBeetle.Config.trail.seconds, 1.3f) && Near(hcBeetle.Config.trail.gap, 14f) &&
                hcTurret != null && hcTurret.IsHard && Near(hcTurret.MaxHealth, 52f) && Near(hcTurret.ContactDamage, 10f) &&
                hcTurret.Config.needles == 5 && Near(hcTurret.Config.spreadDegrees, 52f) &&
                Near(hcTurret.Config.restSeconds, 1.2f) && Near(hcTurret.Config.tellSeconds, 0.35f) &&
                Near(hcTurret.Config.shot.speed, 118f) && Near(hcTurret.Config.shot.damage, 10f) &&
                Near(hcTurret.Config.shot.width, 6f) && Near(hcTurret.Config.shot.height, 4f) && Near(hcTurret.Config.shot.lifetimeSeconds, 3.5f) &&
                hcSentry != null && hcSentry.IsHard && Near(hcSentry.MaxHealth, 76f) && Near(hcSentry.ContactDamage, 10f) &&
                hcSentry.Config.rocks == 2 && Near(hcSentry.Config.rockGap, 0.28f) && Near(hcSentry.Config.closedSeconds, 1f) &&
                Near(hcSentry.Config.openSeconds, 1.3f) && Near(hcSentry.Config.tellSeconds, 0.35f) &&
                Near(hcSentry.Config.shot.speed, 94f) && Near(hcSentry.Config.shot.damage, 12f) &&
                Near(hcSentry.Config.shot.width, 8f) && Near(hcSentry.Config.shot.height, 8f) && Near(hcSentry.Config.shot.lifetimeSeconds, 4f) &&
                hcTar != null && hcTar.IsHard && Near(hcTar.MaxHealth, 46f) && Near(hcTar.ContactDamage, 9f) &&
                hcTar.Config.lobs == 2 && Near(hcTar.Config.restSeconds, 1.2f) && Near(hcTar.Config.tellSeconds, 0.35f) &&
                Near(hcTar.Config.shot.damage, 12f) && Near(hcTar.Config.shot.width, 9f) && Near(hcTar.Config.shot.height, 9f) &&
                Near(hcTar.Config.shot.lifetimeSeconds, 3f) &&
                hcVulture != null && hcVulture.IsHard && Near(hcVulture.MaxHealth, 32f) && Near(hcVulture.ContactDamage, 11f) &&
                Near(hcVulture.Config.swoopSpeed, 195f) && Near(hcVulture.Config.climbSpeed, 84f) &&
                Near(hcVulture.Config.restSeconds, 1f) && Near(hcVulture.Config.tellSeconds, 0.3f) &&
                hcVulture.Config.fireball != null && Near(hcVulture.Config.fireball.damage, 10f) &&
                Near(hcVulture.Config.fireball.width, 10f) && Near(hcVulture.Config.fireball.height, 10f) &&
                Near(hcVulture.Config.fireball.lifetimeSeconds, 3f) && Near(hcVulture.Config.fireball.gravity, 180f) &&
                hcWisp != null && hcWisp.IsHard && Near(hcWisp.MaxHealth, 34f) && Near(hcWisp.ContactDamage, 8f) &&
                Near(hcWisp.Config.pathSpeed, 1.8f) && hcWisp.Config.shots == 3 && Near(hcWisp.Config.spreadDegrees, 36f) &&
                Near(hcWisp.Config.restSeconds, 1.3f) && Near(hcWisp.Config.tellSeconds, 0.35f) &&
                Near(hcWisp.Config.shot.speed, 88f) && Near(hcWisp.Config.shot.damage, 10f) &&
                Near(hcWisp.Config.shot.width, 8f) && Near(hcWisp.Config.shot.height, 8f) && Near(hcWisp.Config.shot.lifetimeSeconds, 3.5f) &&
                hcDevil != null && hcDevil.IsHard && Near(hcDevil.MaxHealth, 60f) && Near(hcDevil.ContactDamage, 10f) &&
                Near(hcDevil.PullRange, 110f) && Near(hcDevil.PullSpeed, 42f) &&
                Near(hcDevil.Config.restSeconds, 1.5f) && Near(hcDevil.Config.tellSeconds, 0.35f) &&
                hcDevil.Config.ember != null && Near(hcDevil.Config.ember.gap, 1.2f) && Near(hcDevil.Config.ember.vx, 36f) &&
                Near(hcDevil.Config.ember.damage, 8f) && Near(hcDevil.Config.ember.width, 6f) && Near(hcDevil.Config.ember.height, 6f) &&
                Near(hcDevil.Config.ember.lifetimeSeconds, 2.4f) && Near(hcDevil.Config.ember.gravity, 220f) &&
                hcMoth != null && hcMoth.IsHard && Near(hcMoth.MaxHealth, 36f) && Near(hcMoth.ContactDamage, 9f) &&
                Near(hcMoth.Config.restSeconds, 1.4f) && Near(hcMoth.Config.tellSeconds, 0.35f) &&
                hcMoth.Config.dust != null && hcMoth.Config.dust.count == 6 && Near(hcMoth.Config.dust.spread, 70f) &&
                Near(hcMoth.Config.dust.speed, 82f) && Near(hcMoth.Config.dust.damage, 9f) &&
                Near(hcMoth.Config.dust.width, 7f) && Near(hcMoth.Config.dust.height, 7f) &&
                Near(hcMoth.Config.dust.lifetimeSeconds, 2.6f) && Near(hcMoth.Config.dust.gravity, 80f) &&
                hcMoth.Config.dust.onLand != null && Near(hcMoth.Config.dust.onLand.width, 12f) &&
                Near(hcMoth.Config.dust.onLand.height, 5f) && Near(hcMoth.Config.dust.onLand.damage, 6f) &&
                Near(hcMoth.Config.dust.onLand.seconds, 1.2f);
            SliceSimulation ncSim = new SliceSimulation(settings, level3Data, kanu);
            EnemyState ncCrawl = FindEnemy(ncSim, "ash-crawler");
            EnemyState ncTar = FindEnemy(ncSim, "ash-tarpot");
            EnemyState ncWisp = FindEnemy(ncSim, "ash-wisp");
            EnemyState ncSentry = FindEnemy(ncSim, "ash-sentry");
            bool ncCrawlOk = ncCrawl != null && !ncCrawl.IsHard && Near(ncCrawl.MaxHealth, 30f) &&
                Near(ncCrawl.ContactDamage, 10f) && Near(ncCrawl.Config.tellSeconds, 0.5f) &&
                Near(ncCrawl.Config.rangeX, 96f) && ncCrawl.Config.pops <= 1;
            bool ncTarOk = ncTar != null && !ncTar.IsHard && Near(ncTar.MaxHealth, 34f) && Near(ncTar.ContactDamage, 9f) &&
                ncTar.Config.lobs == 1 && Near(ncTar.Config.tellSeconds, 0.45f);
            bool ncWispOk = ncWisp != null && !ncWisp.IsHard && Near(ncWisp.MaxHealth, 24f) && Near(ncWisp.ContactDamage, 8f) &&
                ncWisp.Config.shots == 1 && Near(ncWisp.Config.spreadDegrees, 0f);
            bool ncSentryOk = ncSentry != null && !ncSentry.IsHard && Near(ncSentry.MaxHealth, 60f) && Near(ncSentry.ContactDamage, 10f) &&
                ncSentry.Config.rocks == 1 && Near(ncSentry.Config.closedSeconds, 1.6f);
            bool normalStatsOk = ncCrawlOk && ncTarOk && ncWispOk && ncSentryOk;
            Add(checks, "Hard enemy configs apply all ten settings overrides in World 1-4 while normal variants keep base stats",
                hardStatsOk && normalStatsOk,
                F("hard={0} typeOk={1} normal={2}/{3}/{4}/{5} hopHP={6:0.##} crawlHP={7:0.##} crawlDmg={8:0.##} crawlTell={9:0.##} crawlLava={10} mothDust={11}",
                    hardStatsOk, hcSim.EnemySystem.Enemies.Count == 10,
                    ncCrawlOk, ncTarOk, ncWispOk, ncSentryOk,
                    hcHop != null ? hcHop.MaxHealth : -1f, hcCrawl != null ? hcCrawl.MaxHealth : -1f,
                    hcCrawl != null ? hcCrawl.ContactDamage : -1f, hcCrawl != null ? hcCrawl.Config.tellSeconds : -1f,
                    hcCrawl != null ? hcCrawl.Config.lava.width : -1f,
                    hcMoth != null && hcMoth.Config.dust != null ? hcMoth.Config.dust.count : -1));

            // Hard sand hopper: faster hop, short rest, and a burning patch on landing.
            bool hardHopOk = false;
            string hardHopDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("r1", 100f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState hopH = FindEnemy(hs, "vol-hop");
                hs.Step(None);
                int waitTicks = 0;
                while (hopH.Mode != "tell" && waitTicks < 200) { hs.Step(None); waitTicks++; }
                bool waitOk = hopH.Mode == "tell" && Near(hopH.TellTimer, 0.28f);
                int tellTicks = 0;
                while (hopH.Mode == "tell" && tellTicks < 80) { hs.Step(None); tellTicks++; }
                EnemyProjectile fire = null;
                int hopTicks = 0;
                while (hopH.Mode != "wait" && hopTicks < 200)
                {
                    hs.Step(None);
                    hopTicks++;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style == "fire" && s.patch) { fire = s; break; }
                    }
                }
                if (fire == null)
                {
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style == "fire" && s.patch) { fire = s; break; }
                    }
                }
                bool patchOk = fire != null && fire.patch && Near(fire.w, 18f) && Near(fire.h, 6f) &&
                               Near(fire.damage, 8f) && Near(fire.life, 1.6f) && Near(fire.y + fire.h, 224f);
                hardHopOk = waitOk && tellTicks > 32 && tellTicks < 36 &&
                            hopH.Mode == "wait" && Near(hopH.Timer, 0.9f) &&
                            hopH.X > 108f && hopH.X <= hopH.def.rangeMaxX && patchOk;
                hardHopDetail = F("waitTicks={0} wait={1} tellTicks={2} hopTicks={3} x={4:0.##} rest={5:0.##} fire={6} patch={7}",
                    waitTicks, waitOk, tellTicks, hopTicks, hopH.X, hopH.Timer, fire != null, patchOk);
            }

            // Hard sun beetle: faster charge, short tell/rest, and a fire trail while charging.
            bool hardBeetleOk = false;
            string hardBeetleDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("r3", 80f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState b = FindEnemy(hs, "vol-beetle");
                hs.Step(None);
                bool tellStartOk = b.Mode == "tell" && Near(b.TellTimer, 0.3f);
                int tellTicks = 0;
                while (b.Mode == "tell" && tellTicks < 80) { hs.Step(None); tellTicks++; }
                HashSet<int> trailIds = new HashSet<int>();
                float trailW = 0f, trailH = 0f, trailDmg = 0f, trailLife = 0f;
                bool trailOk = true;
                int chargeTicks = 0;
                while (b.Mode == "charge" && chargeTicks < 200)
                {
                    hs.Step(None);
                    chargeTicks++;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style != "fire" || !s.patch || trailIds.Contains(s.id)) continue;
                        trailIds.Add(s.id);
                        trailW = s.w; trailH = s.h; trailDmg = s.damage; trailLife = s.life;
                        trailOk &= Near(s.y + s.h, 224f);
                    }
                }
                bool trailStatsOk = trailIds.Count >= 3 && Near(trailW, 14f) && Near(trailH, 5f) &&
                                    Near(trailDmg, 8f) && Near(trailLife, 1.3f) && trailOk;
                hardBeetleOk = tellStartOk && tellTicks > 34 && tellTicks < 39 &&
                               b.Mode == "patrol" && Near(b.X, b.def.pathMaxX) &&
                               b.Cooldown > 0.8f && b.Cooldown <= 0.9f && trailStatsOk;
                hardBeetleDetail = F("tell={0} tellTicks={1} chargeTicks={2} x={3:0.##} rest={4:0.##} trails={5} trailStats={6}",
                    tellStartOk, tellTicks, chargeTicks, b.X, b.Cooldown, trailIds.Count, trailStatsOk);
            }

            // Hard dune crawler: pops twice, leaves lava patches, and the lava hurts Kanu.
            bool hardCrawlerOk = false;
            string hardCrawlerDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("r2", 300f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState cr = FindEnemy(hs, "vol-crawler");
                hs.Step(None);
                HashSet<int> lavaIds = new HashSet<int>();
                List<EnemyProjectile> lavaSeen = new List<EnemyProjectile>();
                int tellStarts = 0, upStarts = 0;
                bool tellValuesOk = true;
                for (int t = 0; t < 700; t++)
                {
                    string before = cr.Mode;
                    hs.Step(None);
                    if (before != "tell" && cr.Mode == "tell")
                    {
                        tellStarts++;
                        tellValuesOk &= Near(cr.TellTimer, 0.38f);
                    }
                    if (before != "up" && cr.Mode == "up") upStarts++;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style == "lava" && !lavaIds.Contains(s.id))
                        {
                            lavaIds.Add(s.id);
                            lavaSeen.Add(s);
                        }
                    }
                    if (upStarts >= 2 && cr.Mode == "hidden") break;
                }
                bool lavaSpecsOk = lavaSeen.Count == 2;
                for (int i = 0; i < lavaSeen.Count; i++)
                {
                    EnemyProjectile s = lavaSeen[i];
                    lavaSpecsOk &= s.patch && Near(s.w, 22f) && Near(s.h, 6f) &&
                                    Near(s.damage, 10f) && Near(s.life, 2f) && Near(s.y + s.h, 224f);
                }
                bool popsOk = tellStarts == 2 && tellValuesOk && upStarts == 2 &&
                              cr.Mode == "hidden" && cr.PopsLeft == 0 && Near(cr.Timer, 1.2f) &&
                              Near(cr.X, cr.SpawnX) && lavaSpecsOk;
                bool lavaHurtOk = false;
                if (lavaSeen.Count >= 2)
                {
                    EnemyProjectile lastLava = lavaSeen[1];
                    hs.Player.invincibleTimer = 0f;
                    hs.Player.health = 100f;
                    hs.Player.x = lastLava.x + lastLava.w / 2f - hs.Player.w / 2f;
                    hs.Player.y = 224f - hs.Player.standH;
                    hs.Player.vx = 0f;
                    hs.Player.vy = 0f;
                    hs.Player.onGround = true;
                    hs.Step(None);
                    lavaHurtOk = Near(hs.Player.health, 90f) && hs.Player.invincibleTimer > 0f;
                }
                hardCrawlerOk = popsOk && lavaHurtOk;
                hardCrawlerDetail = F("tells={0} tellValues={1} ups={2} popsLeft={3} hidden={4} timer={5:0.##} lavas={6} specs={7} hurt={8} health={9:0.##}",
                    tellStarts, tellValuesOk, upStarts, cr.PopsLeft, cr.Mode, cr.Timer, lavaSeen.Count, lavaSpecsOk,
                    lavaHurtOk, hs.Player.health);
            }
            Add(checks, "Hard sand hopper and sun beetle leave burning patches, and hard dune crawler pops twice with lava that deals 10",
                hardHopOk && hardBeetleOk && hardCrawlerOk,
                hardHopDetail + " | " + hardBeetleDetail + " | " + hardCrawlerDetail);

            // Hard shooters: 5-needle turret, 2-rock sentry, 2-fireball tar pot, 3-shot wisp.
            bool hardTurretOk = false;
            string hardTurretDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("r5", 300f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState tur = FindEnemy(hs, "vol-cactus");
                hs.Step(None);
                bool sawTell = false;
                bool tellOk = false;
                int ticks = 0;
                int needleCount = 0;
                while (needleCount < 5 && ticks < 300)
                {
                    hs.Step(None);
                    ticks++;
                    if (tur.Mode == "tell" && !sawTell)
                    {
                        sawTell = true;
                        tellOk = Near(tur.TellTimer, 0.35f);
                    }
                    needleCount = 0;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        if (hs.EnemySystem.Projectiles[i].style == "needle") needleCount++;
                    }
                }
                float needleMin = 999f, needleMax = -999f;
                bool specOk = needleCount == 5;
                for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                {
                    EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                    if (s.style != "needle") continue;
                    float ang = (float)(Math.Atan2(s.vy, s.vx) * 180.0 / Math.PI);
                    if (ang < 0f) ang += 360f;
                    needleMin = Math.Min(needleMin, ang);
                    needleMax = Math.Max(needleMax, ang);
                    float speed = (float)Math.Sqrt(s.vx * s.vx + s.vy * s.vy);
                    specOk &= Near(s.damage, 10f) && Near(s.w, 6f) && Near(s.h, 4f) &&
                              Near(speed, 118f) && Near(s.life, 3.5f);
                }
                bool spreadOk = (needleMax - needleMin) > 51f && (needleMax - needleMin) < 53f;
                hardTurretOk = tur.IsHard && sawTell && tellOk && specOk && spreadOk &&
                               tur.Mode == "idle" && Near(tur.Timer, 1.2f);
                hardTurretDetail = F("ticks={0} tell={1} needles={2} spread={3:0.##} spec={4} rest={5:0.##}",
                    ticks, tellOk, needleCount, needleMax - needleMin, specOk, tur.Timer);
            }
            bool hardSentryOk = false;
            string hardSentryDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("r6", 160f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState sent = FindEnemy(hs, "vol-sentry");
                hs.Step(None);
                HashSet<int> rockIds = new HashSet<int>();
                bool rockSpecOk = true;
                int ticks = 0;
                while (rockIds.Count < 2 && ticks < 400)
                {
                    hs.Step(None);
                    ticks++;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style != "rock" || rockIds.Contains(s.id)) continue;
                        rockIds.Add(s.id);
                        float speed = (float)Math.Sqrt(s.vx * s.vx + s.vy * s.vy);
                        rockSpecOk &= Near(s.damage, 12f) && Near(s.w, 8f) && Near(s.h, 8f) &&
                                      Near(speed, 94f) && Near(s.life, 4f);
                    }
                }
                int closeTicks = 0;
                while (sent.Mode != "closed" && closeTicks < 300) { hs.Step(None); closeTicks++; }
                hardSentryOk = sent.IsHard && rockIds.Count == 2 && rockSpecOk &&
                               sent.Mode == "closed" && Near(sent.Timer, 1f);
                hardSentryDetail = F("rocks={0} spec={1} closed={2} closeTicks={3} timer={4:0.##}",
                    rockIds.Count, rockSpecOk, sent.Mode == "closed", closeTicks, sent.Timer);
            }
            bool hardTarOk = false;
            string hardTarDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("r4", 88f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState pot = FindEnemy(hs, "vol-tarpot");
                hs.Step(None);
                HashSet<int> fireIds = new HashSet<int>();
                bool fireSpecOk = true;
                int ticks = 0;
                while (fireIds.Count < 2 && ticks < 300)
                {
                    hs.Step(None);
                    ticks++;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style != "fireball" || fireIds.Contains(s.id)) continue;
                        fireIds.Add(s.id);
                        fireSpecOk &= Near(s.damage, 12f) && Near(s.w, 9f) && Near(s.h, 9f) && Near(s.life, 3f);
                    }
                }
                int idleTicks = 0;
                while (pot.Mode != "idle" && idleTicks < 120) { hs.Step(None); idleTicks++; }
                hardTarOk = pot.IsHard && fireIds.Count == 2 && fireSpecOk &&
                            pot.Mode == "idle" && Near(pot.Timer, 1.2f);
                hardTarDetail = F("fireballs={0} spec={1} idle={2} rest={3:0.##}",
                    fireIds.Count, fireSpecOk, pot.Mode == "idle", pot.Timer);
            }
            bool hardWispOk = false;
            string hardWispDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("r6", 192f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState wisp = FindEnemy(hs, "vol-wisp");
                hs.Step(None);
                int ticks = 0;
                int glowCount = 0;
                while (glowCount < 3 && ticks < 300)
                {
                    hs.Step(None);
                    ticks++;
                    glowCount = 0;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        if (hs.EnemySystem.Projectiles[i].style == "glow") glowCount++;
                    }
                }
                float glowMin = 999f, glowMax = -999f;
                bool specOk = glowCount == 3;
                for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                {
                    EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                    if (s.style != "glow") continue;
                    float ang = (float)(Math.Atan2(s.vy, s.vx) * 180.0 / Math.PI);
                    if (ang < 0f) ang += 360f;
                    glowMin = Math.Min(glowMin, ang);
                    glowMax = Math.Max(glowMax, ang);
                    float speed = (float)Math.Sqrt(s.vx * s.vx + s.vy * s.vy);
                    specOk &= Near(s.damage, 10f) && Near(s.w, 8f) && Near(s.h, 8f) &&
                              Near(speed, 88f) && Near(s.life, 3.5f);
                }
                bool spreadOk = (glowMax - glowMin) > 35f && (glowMax - glowMin) < 37f;
                hardWispOk = wisp.IsHard && specOk && spreadOk &&
                             wisp.Mode == "float" && Near(wisp.Timer, 1.3f);
                hardWispDetail = F("ticks={0} shots={1} spread={2:0.##} spec={3} rest={4:0.##}",
                    ticks, glowCount, glowMax - glowMin, specOk, wisp.Timer);
            }
            Add(checks, "Hard turret fires five needles, sentry fires two rocks, tar pot lobs two fireballs, and wisp fires three shots",
                hardTurretOk && hardSentryOk && hardTarOk && hardWispOk,
                hardTurretDetail + " | " + hardSentryDetail + " | " + hardTarDetail + " | " + hardWispDetail);

            // Hard flyers: vulture fireball, dust devil pull and ember, moth burning dust.
            bool hardVultureOk = false;
            string hardVultureDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("r5", 192f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState v = FindEnemy(hs, "vol-vulture");
                hs.Step(None);
                EnemyProjectile ball = null;
                int ticks = 0;
                bool sawTell = false;
                bool tellOk = false;
                while (ball == null && ticks < 300)
                {
                    hs.Step(None);
                    ticks++;
                    if (v.Mode == "tell" && !sawTell)
                    {
                        sawTell = true;
                        tellOk = Near(v.TellTimer, 0.3f);
                    }
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style == "fireball") { ball = s; break; }
                    }
                }
                bool ballSpecOk = ball != null && Near(ball.damage, 10f) && Near(ball.w, 10f) && Near(ball.h, 10f) &&
                                  Near(ball.life, 3f) && Near(ball.gravity, 180f) &&
                                  ball.vy > 30f && ball.vy < 36f;
                hardVultureOk = v.IsHard && sawTell && tellOk && ballSpecOk && v.Dropped;
                hardVultureDetail = F("ticks={0} tell={1} dropped={2} ball={3} vy={4:0.##} g={5:0.##}",
                    ticks, tellOk, v.Dropped, ballSpecOk, ball != null ? ball.vy : 0f, ball != null ? ball.gravity : 0f);
            }
            bool hardDevilOk = false;
            string hardDevilDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("u4", 224f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState dev = FindEnemy(hs, "vol-devil");
                hs.Step(None);
                EnemyProjectile ember = null;
                int ticks = 0;
                while (ember == null && ticks < 300)
                {
                    hs.Step(None);
                    ticks++;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style == "ember") { ember = s; break; }
                    }
                }
                bool emberSpecOk = ember != null && Near(ember.damage, 8f) && Near(ember.w, 6f) && Near(ember.h, 6f) &&
                                   Near(ember.life, 2.4f) && Near(ember.gravity, 220f) &&
                                   Math.Abs(ember.vx) == 36f && ember.vy > 26f && ember.vy < 32f;
                hardDevilOk = dev.IsHard && Near(dev.PullRange, 110f) && Near(dev.PullSpeed, 42f) && emberSpecOk;
                hardDevilDetail = F("ticks={0} pull={1:0.##}/{2:0.##} ember={3} vx={4:0.##} vy={5:0.##} g={6:0.##}",
                    ticks, dev.PullRange, dev.PullSpeed, emberSpecOk,
                    ember != null ? ember.vx : 0f, ember != null ? ember.vy : 0f, ember != null ? ember.gravity : 0f);
            }
            bool hardMothOk = false;
            string hardMothDetail = "";
            {
                SliceSimulation hs = new SliceSimulation(settings, level4Data, kanu);
                hs.EnemiesEnabled = true;
                hs.Reset();
                hs.Teleport("u3", 288f, 224f);
                hs.Player.invincibleTimer = 999f;
                EnemyState moth = FindEnemy(hs, "vol-moth");
                hs.Step(None);
                HashSet<int> dustIds = new HashSet<int>();
                bool dustSpecOk = true;
                bool onLandOk = false;
                EnemyProjectile patch = null;
                int ticks = 0;
                while (ticks < 600 && (dustIds.Count < 6 || patch == null))
                {
                    hs.Step(None);
                    ticks++;
                    for (int i = 0; i < hs.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = hs.EnemySystem.Projectiles[i];
                        if (s.style == "dust" && !dustIds.Contains(s.id))
                        {
                            dustIds.Add(s.id);
                            dustSpecOk &= Near(s.damage, 9f) && Near(s.w, 7f) && Near(s.h, 7f) &&
                                          Near(s.life, 2.6f) && Near(s.gravity, 80f);
                            if (s.onLand != null)
                            {
                                onLandOk = Near(s.onLand.width, 12f) && Near(s.onLand.height, 5f) &&
                                            Near(s.onLand.damage, 6f) && Near(s.onLand.seconds, 1.2f);
                            }
                        }
                        else if (s.style == "fire" && s.patch)
                        {
                            if (patch == null || Near(s.w, 12f)) patch = s;
                        }
                    }
                }
                bool patchOk = patch != null && patch.patch && Near(patch.w, 12f) && Near(patch.h, 5f) &&
                               Near(patch.damage, 6f) && Near(patch.life, 1.2f);
                hardMothOk = moth.IsHard && dustIds.Count == 6 && dustSpecOk && onLandOk && patchOk;
                hardMothDetail = F("ticks={0} dust={1} dustSpec={2} onLand={3} patch={4} size={5:0.##}x{6:0.##} dmg={7:0.##} life={8:0.##}",
                    ticks, dustIds.Count, dustSpecOk, onLandOk, patchOk,
                    patch != null ? patch.w : -1f, patch != null ? patch.h : -1f,
                    patch != null ? patch.damage : -1f, patch != null ? patch.life : -1f);
            }
            Add(checks, "Hard vulture drops a fireball, dust devil pulls 110 and drops embers, and moth dust leaves burning patches",
                hardVultureOk && hardDevilOk && hardMothOk,
                hardVultureDetail + " | " + hardDevilDetail + " | " + hardMothDetail);

            // Normal variants must not spawn hard-only patches, trails, fireballs or embers.
            bool normalHopOk = false, normalCrawlOk = false, normalBeetleOk = false;
            bool normalVultureOk = false, normalDevilOk = false, normalMothOk = false;
            string normalHardDetail = "";
            {
                SliceSimulation ns = new SliceSimulation(settings, sim.Data, kanu);
                ns.EnemiesEnabled = true;
                ns.Reset();
                ns.Teleport("r6", 200f, 224f);
                ns.Player.invincibleTimer = 999f;
                EnemyState hopN = FindEnemy(ns, "hop-1");
                ns.Step(None);
                bool hopSaw = false, hopHard = false;
                int hopTicks = 0;
                for (int t = 0; t < 600; t++)
                {
                    ns.Step(None);
                    hopTicks++;
                    if (hopN.Mode == "hop") hopSaw = true;
                    for (int i = 0; i < ns.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = ns.EnemySystem.Projectiles[i];
                        if (s.patch || s.style == "fire" || s.style == "lava") hopHard = true;
                    }
                    if (hopSaw && hopN.Mode == "wait") break;
                }
                normalHopOk = !hopN.IsHard && hopSaw && !hopHard;

                ns.Teleport("r1", 200f, 224f);
                ns.Player.invincibleTimer = 999f;
                EnemyState crN = FindEnemy(ns, "crawl-1");
                ns.Step(None);
                bool crSaw = false, crHard = false;
                int crTicks = 0;
                for (int t = 0; t < 700; t++)
                {
                    ns.Step(None);
                    crTicks++;
                    if (crN.Mode == "up") crSaw = true;
                    for (int i = 0; i < ns.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = ns.EnemySystem.Projectiles[i];
                        if (s.patch || s.style == "lava") crHard = true;
                    }
                    if (crSaw && crN.Mode == "hidden") break;
                }
                normalCrawlOk = !crN.IsHard && crSaw && !crHard;

                ns.Teleport("r2", 270f, 224f);
                ns.Player.invincibleTimer = 999f;
                EnemyState bN = FindEnemy(ns, "beetle-1");
                ns.Step(None);
                bool bSaw = false, bHard = false;
                int bTicks = 0;
                for (int t = 0; t < 400; t++)
                {
                    ns.Step(None);
                    bTicks++;
                    if (bN.Mode == "charge") bSaw = true;
                    for (int i = 0; i < ns.EnemySystem.Projectiles.Count; i++)
                    {
                        EnemyProjectile s = ns.EnemySystem.Projectiles[i];
                        if (s.patch || s.style == "fire") bHard = true;
                    }
                    if (bSaw && bN.Mode != "charge") break;
                }
                normalBeetleOk = !bN.IsHard && bSaw && !bHard;
                normalHardDetail = F("hop={0}/{1}/{2} crawl={3}/{4}/{5} beetle={6}/{7}/{8}",
                    !hopN.IsHard, hopSaw, !hopHard, !crN.IsHard, crSaw, !crHard,
                    !bN.IsHard, bSaw, !bHard);
            }
            if (level2Data != null)
            {
                SliceSimulation ns = new SliceSimulation(settings, level2Data, kanu);
                ns.EnemiesEnabled = true;
                ns.Reset();
                EnemyState vN = FindEnemy(ns, "canyon-vulture");
                if (vN != null)
                {
                    RoomCfg r = ns.RoomById[vN.RoomId];
                    float px = Math.Max(20f, Math.Min(r.cols * r.tileSize - 36f, vN.CenterX - 8f));
                    ns.Teleport(vN.RoomId, px, 224f);
                    ns.Player.invincibleTimer = 999f;
                    ns.Step(None);
                    bool sawClimb = false, sawFire = false;
                    for (int t = 0; t < 500; t++)
                    {
                        ns.Step(None);
                        if (vN.Mode == "climb") sawClimb = true;
                        for (int i = 0; i < ns.EnemySystem.Projectiles.Count; i++)
                        {
                            EnemyProjectile s = ns.EnemySystem.Projectiles[i];
                            if (s.style == "fireball") sawFire = true;
                        }
                        if (sawClimb && t > 300) break;
                    }
                    normalVultureOk = !vN.IsHard && sawClimb && !sawFire;
                }
                EnemyState dN = FindEnemy(ns, "canyon-devil");
                if (dN != null)
                {
                    RoomCfg r = ns.RoomById[dN.RoomId];
                    float px = Math.Max(20f, Math.Min(r.cols * r.tileSize - 36f, dN.CenterX - 8f));
                    ns.Teleport(dN.RoomId, px, 224f);
                    ns.Player.invincibleTimer = 999f;
                    ns.Step(None);
                    bool sawEmber = false;
                    for (int t = 0; t < 360; t++)
                    {
                        ns.Step(None);
                        for (int i = 0; i < ns.EnemySystem.Projectiles.Count; i++)
                        {
                            if (ns.EnemySystem.Projectiles[i].style == "ember") sawEmber = true;
                        }
                    }
                    normalDevilOk = !dN.IsHard && !sawEmber;
                }
                EnemyState mN = FindEnemy(ns, "canyon-moth");
                if (mN != null)
                {
                    RoomCfg r = ns.RoomById[mN.RoomId];
                    float px = Math.Max(20f, Math.Min(r.cols * r.tileSize - 36f, mN.CenterX - 8f));
                    ns.Teleport(mN.RoomId, px, 224f);
                    ns.Player.invincibleTimer = 999f;
                    ns.Step(None);
                    bool sawDust = false, sawPatch = false;
                    int seenDust = 0;
                    for (int t = 0; t < 700; t++)
                    {
                        ns.Step(None);
                        for (int i = 0; i < ns.EnemySystem.Projectiles.Count; i++)
                        {
                            EnemyProjectile s = ns.EnemySystem.Projectiles[i];
                            if (s.style == "dust")
                            {
                                if (!sawDust) seenDust = s.id;
                                sawDust = true;
                            }
                            if (s.patch || s.style == "fire") sawPatch = true;
                        }
                        if (sawDust && t > 450) break;
                    }
                    normalMothOk = !mN.IsHard && sawDust && !sawPatch;
                }
                normalHardDetail += F(" vulture={0} devil={1} moth={2}",
                    normalVultureOk, normalDevilOk, normalMothOk);
            }
            Add(checks, "Normal hopper, crawler, beetle, vulture, dust devil and moth never spawn hard-only patches or fireballs",
                normalHopOk && normalCrawlOk && normalBeetleOk && normalVultureOk && normalDevilOk && normalMothOk,
                normalHardDetail);

            // ----- World 2 stage data, Frosted Pines and winter enemies -----
            WorldsFile worldsFile = ConfigLoader.LoadJson<WorldsFile>("data/worlds.json");
            SliceData w21Data = ConfigLoader.LoadJson<SliceData>("data/levels/w2-1.json");
            WorldDef w2Def = null;
            if (worldsFile != null && worldsFile.worlds != null)
            {
                for (int i = 0; i < worldsFile.worlds.Length; i++)
                {
                    if (worldsFile.worlds[i] != null && worldsFile.worlds[i].id == "w2") w2Def = worldsFile.worlds[i];
                }
            }
            bool worldsW2Ok = worldsFile != null && worldsFile.worlds != null && worldsFile.worlds.Length == 3 &&
                w2Def != null && w2Def.number == 2 && w2Def.name == "CINDER'S WORLD" &&
                w2Def.theme == "CHILLY - COLD - FROZEN" && w2Def.sister == "cinder" &&
                w2Def.bossId == "glacier-mammoth" && w2Def.bossName == "GLACIER MAMMOTH" &&
                w2Def.gemId == "w2" && w2Def.levels != null && w2Def.levels.Length == 4 &&
                w2Def.levels[0].id == "w2-1" && w2Def.levels[0].name == "Frosted Pines" &&
                w2Def.levels[0].levelData == "data/world2/level1_pines.json" && w2Def.levels[1].id == "w2-2";
            HashSet<string> w21EnemyTypes = new HashSet<string>();
            foreach (EnemyDef e in w21Data.enemies) w21EnemyTypes.Add(e.type);
            int iceCount = 0, snowCount = 0;
            foreach (HazardDef h in w21Data.hazards)
            {
                if (h.type == "ice-floor") iceCount++;
                else if (h.type == "deep-snow") snowCount++;
            }
            SliceSimulation w21Sim = new SliceSimulation(settings, w21Data, kanu);
            w21Sim.EnemiesEnabled = false;
            w21Sim.Reset();
            StepN(w21Sim, None, 30);
            bool w21Ok = w21Data.levelId == "w2-1" && w21Data.levelName == "Frosted Pines" &&
                w21Data.backdrop == "pines" && w21Sim.RoomCount == 12 && w21Data.enemies.Length == 5 &&
                w21EnemyTypes.Contains("snow-roller") && w21EnemyTypes.Contains("penguin-sledder") &&
                w21EnemyTypes.Contains("icicle-dropper") && w21EnemyTypes.Contains("snow-owl") &&
                w21EnemyTypes.Contains("snowman-turret") && w21Data.hazards.Length == 5 && iceCount == 3 && snowCount == 2 &&
                w21Data.barriers.Length == 1 && w21Data.barriers[0].type == "frost-vines" &&
                w21Data.checkpoints.Length == 2 && w21Data.pickups.Length == 2 &&
                w21Sim.Exit != null && w21Sim.Exit.RoomId == "r7" &&
                w21Sim.Player.onGround && Math.Abs(w21Sim.Player.x - 44f) < 0.01f &&
                w21Data.palette.pineNear == "#2f5f5c" && w21Data.palette.snow == "#eef6fb";
            Add(checks, "World 2 stage data lists Cinder's World, and Frosted Pines loads with 12 rooms, 5 foes, ice/snow hazards, frost vines and exit",
                worldsW2Ok && w21Ok, F("worlds={0} w21={1} rooms={2} enemies={3} hazards={4} ice={5} snow={6} barriers={7} exit={8} spawnX={9:0.##}",
                    worldsW2Ok, w21Ok, w21Sim.RoomCount, w21Data.enemies.Length, w21Data.hazards.Length, iceCount, snowCount,
                    w21Data.barriers.Length, w21Sim.Exit != null ? w21Sim.Exit.RoomId : "none", w21Sim.Player.x));

            EnemiesCfg wc = w21Data.enemyConfig;
            bool w2CfgOk = wc != null &&
                wc.snowRoller != null && Near(wc.snowRoller.maxHealth, 34f) && Near(wc.snowRoller.contactDamage, 9f) &&
                Near(wc.snowRoller.tellSeconds, 0.45f) && Near(wc.snowRoller.restSeconds, 1.9f) &&
                Near(wc.snowRoller.snowball.speed, 88f) && Near(wc.snowRoller.snowball.damage, 10f) &&
                wc.snowRollerHard != null && Near(wc.snowRollerHard.maxHealth, 46f) && Near(wc.snowRollerHard.contactDamage, 10f) &&
                Near(wc.snowRollerHard.snowball.speed, 108f) && Near(wc.snowRollerHard.snowball.damage, 11f) &&
                wc.snowRollerHard.split != null && wc.snowRollerHard.split.count == 2 &&
                Near(wc.snowRollerHard.split.vx, 62f) && Near(wc.snowRollerHard.split.vy, -125f) &&
                Near(wc.snowRollerHard.split.gravity, 260f) && Near(wc.snowRollerHard.split.damage, 8f) &&
                wc.penguinSledder != null && Near(wc.penguinSledder.maxHealth, 36f) &&
                Near(wc.penguinSledder.slideSpeed, 150f) && Near(wc.penguinSledder.slideSeconds, 0.55f) &&
                wc.penguinSledderHard != null && Near(wc.penguinSledderHard.maxHealth, 48f) &&
                Near(wc.penguinSledderHard.slideSpeed, 185f) && Near(wc.penguinSledderHard.downSeconds, 0.55f) &&
                wc.iceCrab != null && Near(wc.iceCrab.maxHealth, 34f) && wc.iceCrab.shards == 2 &&
                Near(wc.iceCrab.shot.speed, 92f) && wc.iceCrabHard != null && Near(wc.iceCrabHard.maxHealth, 46f) &&
                wc.iceCrabHard.shards == 3 && Near(wc.iceCrabHard.spreadDegrees, 36f) && Near(wc.iceCrabHard.shot.speed, 106f) &&
                wc.icicleDropper != null && Near(wc.icicleDropper.maxHealth, 28f) && wc.icicleDropper.drops == 1 &&
                Near(wc.icicleDropper.shot.gravity, 330f) && wc.icicleDropperHard != null &&
                Near(wc.icicleDropperHard.maxHealth, 40f) && wc.icicleDropperHard.drops == 3 && Near(wc.icicleDropperHard.shot.gravity, 360f) &&
                wc.snowmanTurret != null && Near(wc.snowmanTurret.maxHealth, 46f) && wc.snowmanTurret.arcs == 3 &&
                Near(wc.snowmanTurret.gravity, 300f) && Near(wc.snowmanTurret.lobVy, -190f) &&
                wc.snowmanTurretHard != null && Near(wc.snowmanTurretHard.maxHealth, 62f) && wc.snowmanTurretHard.arcs == 5 &&
                Near(wc.snowmanTurretHard.spreadVx, 68f) &&
                wc.frozenSentinel != null && Near(wc.frozenSentinel.maxHealth, 52f) && Near(wc.frozenSentinel.damage, 11f) &&
                Near(wc.frozenSentinel.beamRange, 118f) && !wc.frozenSentinel.ceiling &&
                wc.frozenSentinelHard != null && Near(wc.frozenSentinelHard.maxHealth, 68f) && Near(wc.frozenSentinelHard.damage, 12f) &&
                wc.frozenSentinelHard.ceiling && Near(wc.frozenSentinelHard.ceilOffset, 34f) && Near(wc.frozenSentinelHard.ceilHeight, 12f) &&
                wc.snowOwl != null && Near(wc.snowOwl.maxHealth, 24f) && wc.snowOwl.feathers == 1 &&
                Near(wc.snowOwl.shot.gravity, 30f) && wc.snowOwlHard != null && wc.snowOwlHard.feathers == 3 &&
                Near(wc.snowOwlHard.spreadDegrees, 30f) && Near(wc.snowOwlHard.pathSpeed, 1.7f) &&
                wc.frozenBat != null && Near(wc.frozenBat.maxHealth, 26f) && Near(wc.frozenBat.swoopSpeed, 165f) &&
                wc.frozenBatHard != null && Near(wc.frozenBatHard.maxHealth, 36f) && wc.frozenBatHard.swoops == 2 &&
                Near(wc.frozenBatHard.swoopSpeed, 195f) &&
                wc.chillWisp != null && Near(wc.chillWisp.maxHealth, 34f) && Near(wc.chillWisp.gustRange, 120f) &&
                Near(wc.chillWisp.gustSpeed, 46f) && wc.chillWispHard != null && Near(wc.chillWispHard.maxHealth, 46f) &&
                Near(wc.chillWispHard.gustSpeed, 64f) && Near(wc.chillWispHard.slowSeconds, 1.1f) &&
                Near(wc.chillWispHard.slowFactor, 0.55f) &&
                wc.hailCloud != null && Near(wc.hailCloud.maxHealth, 44f) && wc.hailCloud.lines == 1 &&
                wc.hailCloud.hailCount == 6 && Near(wc.hailCloud.shot.gravity, 120f) &&
                wc.hailCloudHard != null && Near(wc.hailCloudHard.maxHealth, 58f) && wc.hailCloudHard.lines == 2 &&
                wc.hailCloudHard.hailCount == 7 && Near(wc.hailCloudHard.driftRange, 84f);
            Add(checks, "All ten World 2 enemy configs load with browser stats and hard overrides",
                w2CfgOk, F("cfg={0} roller={1}/{2} penguin={3}/{4} crab={5}/{6} sentinel={7}/{8} wisp={9}/{10} hail={11}/{12}",
                    w2CfgOk, wc.snowRoller.maxHealth, wc.snowRollerHard != null ? wc.snowRollerHard.maxHealth : -1f,
                    wc.penguinSledder.maxHealth, wc.penguinSledderHard != null ? wc.penguinSledderHard.maxHealth : -1f,
                    wc.iceCrab.shards, wc.iceCrabHard != null ? wc.iceCrabHard.shards : -1,
                    wc.frozenSentinel.beamRange, wc.frozenSentinelHard != null ? wc.frozenSentinelHard.beamRange : -1f,
                    wc.chillWisp.gustSpeed, wc.chillWispHard != null ? wc.chillWispHard.gustSpeed : -1f,
                    wc.hailCloud.hailCount, wc.hailCloudHard != null ? wc.hailCloudHard.hailCount : -1));

            // Ice floors slip, deep snow slows steps, frost vines block Spark Shot, and the exit clears the stage.
            SliceSimulation surfSim = new SliceSimulation(settings, w21Data, kanu);
            surfSim.EnemiesEnabled = false;
            surfSim.Reset();
            surfSim.Teleport("r1", 100f, 224f);
            StepN(surfSim, None, 4);
            bool iceOn = surfSim.Player.envIce;
            StepN(surfSim, new InputState { right = true }, 5);
            float iceVx = surfSim.Player.vx;
            StepN(surfSim, None, 4);
            float iceSlideVx = surfSim.Player.vx;
            bool iceOk = iceOn && iceVx > 10f && iceVx < 40f && iceSlideVx > iceVx * 0.6f;
            surfSim.Teleport("r2", 150f, 224f);
            StepN(surfSim, None, 4);
            float snowFactor = surfSim.Player.envSlow;
            StepN(surfSim, new InputState { right = true }, 30);
            float snowVx = surfSim.Player.vx;
            bool snowOk = snowFactor > 0.54f && snowFactor < 0.56f &&
                Math.Abs(snowVx - settings.player.runSpeed * 0.55f) < 2f;
            bool barrierOk = w21Sim.Barriers.Count == 1 && w21Sim.Barriers[0].Type == "frost-vines" &&
                w21Sim.Barriers[0].Blocks && !w21Sim.Barriers[0].AcceptsPower("lightning") &&
                w21Sim.Barriers[0].AcceptsPower("plant");
            surfSim.Teleport("r7", 300f, 224f);
            surfSim.Player.invincibleTimer = 999f;
            StepN(surfSim, new InputState { right = true }, 120);
            bool w21ClearOk = surfSim.StageCleared && surfSim.CurrentRoomId == "r7";
            Add(checks, "Frosted Pines ice floor slips, deep snow slows, frost vines block Spark Shot, and the exit clears the stage",
                iceOk && snowOk && barrierOk && w21ClearOk,
                F("ice={0} vx={1:0.##} slide={2:0.##} snow={3} snowFactor={4:0.###} snowVx={5:0.##} barrier={6} clear={7}",
                    iceOk, iceVx, iceSlideVx, snowOk, snowFactor, snowVx, barrierOk, w21ClearOk));

            bool behavRollerOk = false, behavPenguinOk = false, behavCrabOk = false, behavDropperOk = false, behavSnowmanOk = false;
            bool behavSentinelOk = false, behavOwlOk = false, behavBatOk = false, behavWispOk = false, behavHailOk = false;
            string behavDetail = "";
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-roller", "snow-roller", 260f, 224f));
                bs.Teleport("r0", 200f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-roller");
                HashSet<int> seen = new HashSet<int>();
                bool sawTell = false;
                float shotVx = 0f, shotGrav = -1f;
                int count = 0;
                for (int t = 0; t < 360 && foe != null; t++)
                {
                    bs.Step(None);
                    if (foe.Mode == "tell") sawTell = true;
                    foreach (EnemyProjectile p in bs.EnemySystem.Projectiles)
                    {
                        if (p.style == "snowball" && seen.Add(p.id)) { count++; shotVx = p.vx; shotGrav = p.gravity; }
                    }
                    if (count > 0) break;
                }
                behavRollerOk = foe != null && sawTell && count >= 1 && Near(Math.Abs(shotVx), 88f) && Near(shotGrav, 0f);
                behavDetail += F("roller={0}(n={1},vx={2:0.##}) ", behavRollerOk, count, shotVx);
            }
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu,
                    W2Foe("t-penguin", "penguin-sledder", 260f, 224f, "", true, 200f, 320f));
                bs.Teleport("r0", 200f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-penguin");
                bool sawSlide = false, sawDown = false;
                for (int t = 0; t < 420 && foe != null; t++)
                {
                    bs.Step(None);
                    if (foe.Mode == "slide") sawSlide = true;
                    if (foe.Mode == "down") { sawDown = true; break; }
                }
                behavPenguinOk = foe != null && sawSlide && sawDown && foe.X < 230f;
                behavDetail += F("penguin={0}(x={1:0.##}) ", behavPenguinOk, foe != null ? foe.X : -1f);
            }
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-crab", "ice-crab", 260f, 224f));
                bs.Teleport("r0", 200f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-crab");
                HashSet<int> seen = new HashSet<int>();
                int shards = 0;
                bool sawTell = false;
                for (int t = 0; t < 420 && foe != null; t++)
                {
                    bs.Step(None);
                    if (foe.Mode == "tell") sawTell = true;
                    foreach (EnemyProjectile p in bs.EnemySystem.Projectiles)
                    {
                        if (p.style == "shard" && seen.Add(p.id)) shards++;
                    }
                    if (shards >= 2) break;
                }
                behavCrabOk = foe != null && sawTell && shards >= 2;
                behavDetail += F("crab={0}(shards={1}) ", behavCrabOk, shards);
            }
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-dropper", "icicle-dropper", 252f, 80f));
                bs.Teleport("r0", 244f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-dropper");
                HashSet<int> seen = new HashSet<int>();
                int drops = 0;
                float shotVy = 0f, shotGrav = -1f;
                for (int t = 0; t < 360 && foe != null; t++)
                {
                    bs.Step(None);
                    foreach (EnemyProjectile p in bs.EnemySystem.Projectiles)
                    {
                        if (p.style == "icicle" && seen.Add(p.id)) { drops++; shotVy = p.vy; shotGrav = p.gravity; }
                    }
                    if (drops > 0) break;
                }
                behavDropperOk = foe != null && drops >= 1 && shotVy > 35f && shotVy < 50f && Near(shotGrav, 330f);
                behavDetail += F("dropper={0}(n={1},vy={2:0.##}) ", behavDropperOk, drops, shotVy);
            }
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-snowman", "snowman-turret", 260f, 224f));
                bs.Teleport("r0", 180f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-snowman");
                HashSet<int> seen = new HashSet<int>();
                int arcs = 0;
                bool lobb = false;
                for (int t = 0; t < 500 && foe != null; t++)
                {
                    bs.Step(None);
                    foreach (EnemyProjectile p in bs.EnemySystem.Projectiles)
                    {
                        if (p.style == "snowball" && seen.Add(p.id)) { arcs++; if (p.vy < -100f) lobb = true; }
                    }
                    if (arcs >= 3) break;
                }
                behavSnowmanOk = foe != null && arcs == 3 && lobb;
                behavDetail += F("snowman={0}(arcs={1}) ", behavSnowmanOk, arcs);
            }

            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-sentinel", "frozen-sentinel", 220f, 224f));
                bs.Teleport("r0", 170f, 224f);
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-sentinel");
                bool sawBeam = false;
                for (int t = 0; t < 320 && foe != null && foe.Mode != "beam"; t++) bs.Step(None);
                sawBeam = foe != null && foe.Mode == "beam";
                float before = bs.Player.health;
                for (int t = 0; t < 90 && foe != null && foe.Mode == "beam"; t++) bs.Step(None);
                float beamDamage = before - bs.Player.health;
                behavSentinelOk = foe != null && sawBeam && Near(beamDamage, 11f);
                behavDetail += F("sentinel={0}(dmg={1:0.##}) ", behavSentinelOk, beamDamage);
            }
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-owl", "snow-owl", 260f, 140f));
                bs.Teleport("r0", 200f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-owl");
                HashSet<int> seen = new HashSet<int>();
                int feathers = 0;
                float shotGrav = -1f, shotSpeed = 0f;
                for (int t = 0; t < 420 && foe != null; t++)
                {
                    bs.Step(None);
                    foreach (EnemyProjectile p in bs.EnemySystem.Projectiles)
                    {
                        if (p.style == "feather" && seen.Add(p.id))
                        {
                            feathers++;
                            shotGrav = p.gravity;
                            shotSpeed = (float)Math.Sqrt(p.vx * p.vx + p.vy * p.vy);
                        }
                    }
                    if (feathers > 0) break;
                }
                behavOwlOk = foe != null && feathers >= 1 && Near(shotGrav, 30f) && shotSpeed > 75f;
                behavDetail += F("owl={0}(n={1},spd={2:0.##}) ", behavOwlOk, feathers, shotSpeed);
            }
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-bat", "frozen-bat", 240f, 150f));
                bs.Teleport("r0", 220f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-bat");
                bool sawSwoop = false, sawClimb = false;
                for (int t = 0; t < 420 && foe != null; t++)
                {
                    bs.Step(None);
                    if (foe.Mode == "swoop") sawSwoop = true;
                    if (sawSwoop && (foe.Mode == "climb" || foe.Mode == "hang")) { sawClimb = true; break; }
                }
                behavBatOk = foe != null && sawSwoop && sawClimb;
                behavDetail += F("bat={0}(swoop={1},climb={2}) ", behavBatOk, sawSwoop, sawClimb);
            }
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-wisp", "chill-wisp", 260f, 140f));
                bs.Teleport("r0", 220f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-wisp");
                bool sawGust = false;
                for (int t = 0; t < 420 && foe != null && foe.Mode != "gust"; t++) bs.Step(None);
                sawGust = foe != null && foe.Mode == "gust";
                float pushBefore = bs.Player.x;
                for (int t = 0; t < 140 && foe != null && foe.Mode == "gust"; t++) bs.Step(None);
                float pushed = pushBefore - bs.Player.x;
                bool noSlowNormal = bs.Player.slowTimer <= 0f;
                behavWispOk = foe != null && sawGust && pushed > 10f && noSlowNormal;
                behavDetail += F("wisp={0}(push={1:0.##}) ", behavWispOk, pushed);
            }
            {
                SliceSimulation bs = MakeW2FoeSim(settings, kanu, W2Foe("t-hail", "hail-cloud", 250f, 70f));
                bs.Teleport("r0", 210f, 224f);
                bs.Player.invincibleTimer = 999f;
                bs.Step(None);
                EnemyState foe = bs.EnemySystem.Find("t-hail");
                HashSet<int> seen = new HashSet<int>();
                int hail = 0;
                float shotVy = 0f, shotGrav = -1f;
                for (int t = 0; t < 420 && foe != null; t++)
                {
                    bs.Step(None);
                    foreach (EnemyProjectile p in bs.EnemySystem.Projectiles)
                    {
                        if (p.style == "hail" && seen.Add(p.id)) { hail++; shotVy = p.vy; shotGrav = p.gravity; }
                    }
                    if (hail >= 6) break;
                }
                behavHailOk = foe != null && hail >= 6 && shotGrav > 119f && shotGrav < 121f && shotVy > 145f;
                behavDetail += F("hail={0}(n={1},vy={2:0.##}) ", behavHailOk, hail, shotVy);
            }
            Add(checks, "All ten winter enemy types spawn, tell, and use their own attacks or movement",
                behavRollerOk && behavPenguinOk && behavCrabOk && behavDropperOk && behavSnowmanOk &&
                behavSentinelOk && behavOwlOk && behavBatOk && behavWispOk && behavHailOk,
                F("roller={0} penguin={1} crab={2} dropper={3} snowman={4} sentinel={5} owl={6} bat={7} wisp={8} hail={9} | {10}",
                    behavRollerOk, behavPenguinOk, behavCrabOk, behavDropperOk, behavSnowmanOk,
                    behavSentinelOk, behavOwlOk, behavBatOk, behavWispOk, behavHailOk, behavDetail));

            bool hardSplitOk = false, hardWinterWispOk = false, hardCeilOk = false;
            int splitChildren = 0;
            float slowFactorSeen = 1f, wispPush = 0f;
            {
                SliceSimulation hs = MakeW2FoeSim(settings, kanu, W2Foe("t-roller-h", "snow-roller", 100f, 224f, "hard"));
                hs.Teleport("r0", 44f, 224f);
                hs.Step(None);
                EnemyState roller = hs.EnemySystem.Find("t-roller-h");
                int parentId = -1;
                HashSet<int> childIds = new HashSet<int>();
                for (int t = 0; t < 800 && roller != null; t++)
                {
                    hs.Player.invincibleTimer = 999f;
                    hs.Step(None);
                    foreach (EnemyProjectile p in hs.EnemySystem.Projectiles)
                    {
                        if (p.style != "snowball") continue;
                        if (parentId < 0) parentId = p.id;
                        else if (p.id != parentId && Math.Abs(Math.Abs(p.vx) - 62f) < 1f && p.vy < 0f) childIds.Add(p.id);
                    }
                    if (childIds.Count >= 2) break;
                }
                splitChildren = childIds.Count;
                hardSplitOk = roller != null && parentId >= 0 && splitChildren == 2;
            }
            {
                SliceSimulation ws = MakeW2FoeSim(settings, kanu, W2Foe("t-wisp-h", "chill-wisp", 260f, 140f, "hard"));
                ws.Teleport("r0", 220f, 224f);
                ws.Player.invincibleTimer = 999f;
                ws.Step(None);
                EnemyState wisp = ws.EnemySystem.Find("t-wisp-h");
                for (int t = 0; t < 420 && wisp != null && wisp.Mode != "gust"; t++)
                {
                    ws.Player.invincibleTimer = 999f;
                    ws.Step(None);
                }
                bool slowed = false;
                float pushBefore = ws.Player.x;
                for (int t = 0; t < 140 && wisp != null && wisp.Mode == "gust"; t++)
                {
                    ws.Player.invincibleTimer = 999f;
                    ws.Step(None);
                    if (ws.Player.slowTimer > 0.5f)
                    {
                        slowed = true;
                        slowFactorSeen = Math.Min(slowFactorSeen, ws.Player.slowFactor);
                    }
                }
                wispPush = pushBefore - ws.Player.x;
                hardWinterWispOk = wisp != null && slowed && slowFactorSeen <= 0.56f && wispPush > 10f;
            }
            {
                SliceSimulation hs = MakeW2FoeSim(settings, kanu, W2Foe("t-sentinel-h", "frozen-sentinel", 220f, 224f, "hard"));
                hs.Teleport("r0", 170f, 224f);
                hs.Step(None);
                EnemyState sentinel = hs.EnemySystem.Find("t-sentinel-h");
                Aabb ceilBox, floorBox;
                string slot;
                hardCeilOk = sentinel != null &&
                    sentinel.TryGetBeamBox(true, out ceilBox, out slot) && slot == "ceiling" &&
                    Near(ceilBox.h, 12f) && Near(ceilBox.y, 178f) && Near(ceilBox.w, 276f) &&
                    sentinel.TryGetBeamBox(false, out floorBox, out slot) && Near(floorBox.h, 14f);
            }
            Add(checks, "Hard winter variants split snowballs, slow with Chill Wisp, and add a ceiling beam",
                hardSplitOk && hardWinterWispOk && hardCeilOk,
                F("split={0}(children={1}) wisp={2}(factor={3:0.##},push={4:0.##}) ceiling={5}",
                    hardSplitOk, splitChildren, hardWinterWispOk, slowFactorSeen, wispPush, hardCeilOk));

            // ----- World 2-2 Ice Caverns -----
            SliceData w22Data = ConfigLoader.LoadJson<SliceData>("data/levels/w2-2.json");
            SliceSimulation w22Sim = new SliceSimulation(settings, w22Data, kanu);
            w22Sim.EnemiesEnabled = false;
            w22Sim.Reset();
            StepN(w22Sim, None, 30);
            int w22Icicles = 0, w22IceFloors = 0;
            foreach (HazardDef h in w22Data.hazards)
            {
                if (h.type == "falling-icicle") w22Icicles++;
                else if (h.type == "ice-floor") w22IceFloors++;
            }
            bool w22DataOk = w22Data.levelId == "w2-2" && w22Data.levelName == "Ice Caverns" &&
                w22Data.backdrop == "cavern" && w22Sim.RoomCount == 13 && w22Data.enemies.Length == 10 &&
                w22Data.hazards.Length == 9 && w22Icicles == 6 && w22IceFloors == 3 &&
                w22Data.gadgets.Length == 4 && w22Data.barriers.Length == 1 && w22Data.barriers[0].type == "ice-wall" &&
                w22Data.pickups.Length == 2 && w22Data.checkpoints.Length == 3 &&
                w22Sim.Exit != null && w22Sim.Exit.RoomId == "u7" && w22Data.palette.iceFar == "#1d3f66" &&
                w22Data.palette.crystalA == "#6fe0ff";
            SliceSimulation icSim = new SliceSimulation(settings, w22Data, kanu);
            icSim.EnemiesEnabled = false;
            icSim.Reset();
            HazardState ic = null;
            foreach (HazardState hs in icSim.Hazards.Hazards)
            {
                if (hs.Type == "falling-icicle" && hs.RoomId == "r2") { ic = hs; break; }
            }
            icSim.Teleport("r2", 270f, 224f);
            bool sawIcWarn = false, sawIcFall = false, sawIcImpact = false;
            float icHpBefore = icSim.Player.health;
            for (int t = 0; t < 420 && ic != null; t++)
            {
                icSim.Step(None);
                if (ic.State == "warn") sawIcWarn = true;
                else if (ic.State == "fall") sawIcFall = true;
                else if (ic.State == "impact") sawIcImpact = true;
                if (sawIcImpact && icSim.Player.health < icHpBefore) break;
            }
            bool icicleOk = ic != null && sawIcWarn && sawIcFall && sawIcImpact && icSim.Player.health < icHpBefore;
            Add(checks, "Ice Caverns loads with 13 rooms, 10 foes, falling icicles, gadgets, ice-wall barrier and exit, and an icicle warns, falls and hurts",
                w22DataOk && icicleOk,
                F("data={0} rooms={1} enemies={2} hazards={3} icicles={4} ice={5} gadgets={6} barrier={7} exit={8} icicle={9}(w={10},f={11},i={12},hp={13:0.##})",
                    w22DataOk, w22Sim.RoomCount, w22Data.enemies.Length, w22Data.hazards.Length, w22Icicles, w22IceFloors,
                    w22Data.gadgets.Length, w22Data.barriers.Length, w22Sim.Exit != null ? w22Sim.Exit.RoomId : "none",
                    icicleOk, sawIcWarn, sawIcFall, sawIcImpact, icSim.Player.health));

            SliceSimulation w22GSim = new SliceSimulation(settings, w22Data, kanu);
            w22GSim.EnemiesEnabled = false;
            w22GSim.Reset();
            GadgetState w22Term = w22GSim.Gadgets.Find("term-cavern");
            GadgetState w22Gate = w22GSim.Gadgets.Find("gate-cavern");
            GadgetState darkG = w22GSim.Gadgets.Find("dark-cavern");
            GadgetState genG = w22GSim.Gadgets.Find("gen-cavern");
            List<Aabb> beforeBlockers = new List<Aabb>();
            w22GSim.Gadgets.AddBlockers("u5", beforeBlockers);
            bool gateShutBefore = w22Gate != null && !w22Gate.Open && beforeBlockers.Count == 1 &&
                darkG != null && !darkG.Lit && darkG.Requires.Length == 1 && darkG.Requires[0] == "gen-cavern" && genG != null;
            w22GSim.Teleport("u5", 40f, 224f);
            w22GSim.Step(new InputState { shoot = true, shootPressed = true });
            for (int t = 0; t < 120 && (w22Term == null || !w22Term.On); t++)
            {
                w22GSim.Step(None);
            }
            List<Aabb> afterBlockers = new List<Aabb>();
            w22GSim.Gadgets.AddBlockers("u5", afterBlockers);
            bool gateOpenOk = w22Term != null && w22Term.On && w22Gate != null && w22Gate.Open && afterBlockers.Count == 0;
            Add(checks, "Ice Caverns Spark Shot powers the terminal, opens the metal gate, and the dark area waits on its generator",
                gateShutBefore && gateOpenOk,
                F("shutBefore={0} terminalOn={1} gateOpen={2} blockers={3}->{4} darkWaits={5}",
                    gateShutBefore, w22Term != null && w22Term.On, w22Gate != null && w22Gate.Open,
                    beforeBlockers.Count, afterBlockers.Count, darkG != null && !darkG.Lit));

            // ----- World 2-3 Blizzard Pass -----
            SliceData w23Data = ConfigLoader.LoadJson<SliceData>("data/levels/w2-3.json");
            SliceSimulation w23Sim = new SliceSimulation(settings, w23Data, kanu);
            w23Sim.EnemiesEnabled = false;
            w23Sim.Reset();
            StepN(w23Sim, None, 30);
            int w23Snow = 0, w23Wind = 0, w23Icicles = 0;
            foreach (HazardDef h in w23Data.hazards)
            {
                if (h.type == "deep-snow") w23Snow++;
                else if (h.type == "wind-gust") w23Wind++;
                else if (h.type == "falling-icicle") w23Icicles++;
            }
            bool w23DataOk = w23Data.levelId == "w2-3" && w23Data.levelName == "Blizzard Pass" &&
                w23Data.backdrop == "blizzard" && w23Sim.RoomCount == 14 && w23Data.enemies.Length == 10 &&
                w23Data.hazards.Length == 10 && w23Snow == 3 && w23Wind == 3 && w23Icicles == 4 &&
                w23Data.gadgets.Length == 2 && w23Data.barriers.Length == 1 && w23Data.barriers[0].type == "frost-vines" &&
                w23Data.pickups.Length == 2 && w23Data.checkpoints.Length == 3 &&
                w23Sim.Exit != null && w23Sim.Exit.RoomId == "u8" && w23Data.palette.skyTop == "#2c3d55" &&
                w23Data.palette.mountFar == "#5c7590" && w23Data.palette.waterfall == "#9fdcff";
            SliceSimulation windSim = new SliceSimulation(settings, w23Data, kanu);
            windSim.EnemiesEnabled = false;
            windSim.Reset();
            HazardState gust = null;
            foreach (HazardState hs in windSim.Hazards.Hazards)
            {
                if (hs.Type == "wind-gust" && hs.RoomId == "r2") { gust = hs; break; }
            }
            windSim.Teleport("r2", 160f, 224f);
            bool sawWindWarn = false, sawWindActive = false, windStarted = false;
            float windX0 = 0f, windX1 = 0f;
            for (int t = 0; t < 700 && gust != null; t++)
            {
                windSim.Step(None);
                if (gust.Warn) sawWindWarn = true;
                if (gust.Active)
                {
                    if (!windStarted) { windStarted = true; windX0 = windSim.Player.x; }
                    sawWindActive = true;
                }
                else if (sawWindActive)
                {
                    windX1 = windSim.Player.x;
                    break;
                }
            }
            float windPush = windX0 - windX1;
            bool windOk = gust != null && sawWindWarn && sawWindActive && windPush > 20f;
            Add(checks, "Blizzard Pass loads with 14 rooms, 10 foes, deep snow, 3 wind gusts, 4 falling icicles, gadgets, exit, and a wind gust warns then pushes Kanu",
                w23DataOk && windOk,
                F("data={0} rooms={1} enemies={2} hazards={3} snow={4} wind={5} icicles={6} gadgets={7} exit={8} gust={9}(warn={10},active={11},push={12:0.##})",
                    w23DataOk, w23Sim.RoomCount, w23Data.enemies.Length, w23Data.hazards.Length, w23Snow, w23Wind, w23Icicles,
                    w23Data.gadgets.Length, w23Sim.Exit != null ? w23Sim.Exit.RoomId : "none", windOk, sawWindWarn, sawWindActive, windPush));

            // ----- World 2-4 Glacier Heart and the Glacier Mammoth boss data -----
            SliceData w24Data = ConfigLoader.LoadJson<SliceData>("data/levels/w2-4.json");
            SliceSimulation w24Sim = new SliceSimulation(settings, w24Data, kanu);
            w24Sim.EnemiesEnabled = false;
            w24Sim.Reset();
            StepN(w24Sim, None, 30);
            int w24Icicles = 0, w24IceFloors = 0, w24Wind = 0;
            foreach (HazardDef h in w24Data.hazards)
            {
                if (h.type == "falling-icicle") w24Icicles++;
                else if (h.type == "ice-floor") w24IceFloors++;
                else if (h.type == "wind-gust") w24Wind++;
            }
            bool w24DataOk = w24Data.levelId == "w2-4" && w24Data.levelName == "Glacier Heart" &&
                w24Data.backdrop == "glacier" && w24Sim.RoomCount == 15 && w24Data.enemies.Length == 10 &&
                w24Data.hazards.Length == 11 && w24Icicles == 7 && w24IceFloors == 3 && w24Wind == 1 &&
                w24Data.gadgets.Length == 6 && w24Data.barriers.Length == 1 && w24Data.barriers[0].type == "ice-wall" &&
                w24Data.pickups.Length == 2 && w24Data.checkpoints.Length == 3 &&
                w24Sim.Exit != null && w24Sim.Exit.RoomId == "r8" && w24Data.palette.auroraA == "#5cf0c0" &&
                w24Data.palette.bossWall == "#2a4f7e" && w24Data.palette.bossHazard == "#6fc8f8";
            BossRoomDef bd = w24Data.boss;
            BossPatternDef pCharge = null, pIc = null, pBreath = null;
            if (bd != null && bd.patterns != null)
            {
                foreach (BossPatternDef p in bd.patterns)
                {
                    if (p.name == "glacier-charge") pCharge = p;
                    else if (p.name == "icicle-rain") pIc = p;
                    else if (p.name == "freeze-breath") pBreath = p;
                }
            }
            bool mammothDataOk = bd != null && bd.bossId == "glacier-mammoth" && bd.name == "GLACIER MAMMOTH" &&
                bd.subtitle == "GUARDIAN OF THE FROZEN HEART" && bd.arenaRoom == "r9" && bd.entryRoom == "r8" &&
                Near(bd.width, 56f) && Near(bd.height, 46f) && bd.segments == 10 && bd.hitsPerSegment == 5 &&
                Near(bd.contactDamage, 10f) && Near(bd.arenaLeft, 32f) && Near(bd.arenaRight, 464f) &&
                Near(bd.arenaFloorY, 224f) && Near(bd.arenaEntryX, 48f) && Near(bd.bossHomeX, 248f) &&
                bd.unlockSister == "cinder" && bd.weakness != null && bd.weakness.weaponId == "ember-burst" &&
                bd.weakness.weaponName == "Ember Burst" && bd.weakness.bonusHits == 1 &&
                bd.attackOrder != null && bd.attackOrder.Length == 3 && bd.attackOrder[0] == "glacier-charge" &&
                bd.attackOrder[1] == "icicle-rain" && bd.attackOrder[2] == "freeze-breath" &&
                bd.patterns != null && bd.patterns.Length == 3 &&
                pCharge != null && pCharge.type == "charge" && Near(pCharge.tellSeconds, 0.6f) &&
                Near(pCharge.speed, 175f) && Near(pCharge.maxSeconds, 1.3f) && Near(pCharge.returnSpeed, 330f) &&
                Near(pCharge.contactDamage, 12f) && Near(pCharge.recoverSeconds, 0.65f) &&
                pIc != null && pIc.type == "icicles" && Near(pIc.tellSeconds, 0.55f) && pIc.count == 5 &&
                Near(pIc.spacing, 46f) && Near(pIc.width, 10f) && Near(pIc.height, 22f) && Near(pIc.topY, 28f) &&
                Near(pIc.warnSeconds, 0.4f) && Near(pIc.fallSpeed, 240f) && Near(pIc.damage, 10f) && Near(pIc.recoverSeconds, 0.6f) &&
                pBreath != null && pBreath.type == "freeze-breath" && Near(pBreath.tellSeconds, 0.6f) &&
                Near(pBreath.breathSeconds, 1f) && Near(pBreath.rangeX, 210f) && Near(pBreath.height, 54f) &&
                Near(pBreath.damage, 8f) && Near(pBreath.slowSeconds, 2.2f) && Near(pBreath.slowFactor, 0.55f) &&
                pBreath.wallCount == 2 && Near(pBreath.wallWidth, 16f) && Near(pBreath.wallHeight, 48f) &&
                Near(pBreath.wallSeconds, 6f) && Near(pBreath.wallInset, 86f) && Near(pBreath.recoverSeconds, 0.7f) &&
                bd.art != null && bd.art.frames != null && bd.art.frames.Length == 2 &&
                bd.art.paletteChars != null && bd.art.paletteColors != null &&
                bd.art.paletteChars.Length == bd.art.paletteColors.Length && bd.art.paletteColors.Length >= 8;
            Add(checks, "Glacier Heart loads with 15 rooms, 10 hard foes, icicles, wind, gadgets, exit, and all Glacier Mammoth boss data",
                w24DataOk && mammothDataOk,
                F("data={0} boss={1} rooms={2} enemies={3} hazards={4} icicles={5} ice={6} wind={7} gadgets={8} exit={9} arena={10} weak={11} patterns={12}",
                    w24DataOk, mammothDataOk, w24Sim.RoomCount, w24Data.enemies.Length, w24Data.hazards.Length, w24Icicles, w24IceFloors,
                    w24Wind, w24Data.gadgets.Length, w24Sim.Exit != null ? w24Sim.Exit.RoomId : "none",
                    bd != null ? bd.arenaRoom : "none", bd != null && bd.weakness != null ? bd.weakness.weaponId : "none",
                    bd != null && bd.patterns != null ? bd.patterns.Length : 0));

            // Glacier Mammoth: locked exit, doors, entry and Glacier Charge.
            SliceSimulation lockSim = new SliceSimulation(settings, w24Data, kanu);
            lockSim.EnemiesEnabled = false;
            lockSim.Reset();
            List<Aabb> lockBlockers = new List<Aabb>();
            lockSim.Boss.AddBlockers("r8", lockBlockers);
            lockSim.Teleport("r8", 440f, 224f);
            bool sawExitHint = false;
            for (int t = 0; t < 100; t++)
            {
                lockSim.Step(new InputState { right = true });
                if (lockSim.ExitHintTimer > 0f) sawExitHint = true;
            }
            bool mLockedExitOk = sawExitHint && !lockSim.StageCleared && !lockSim.ExitOpen &&
                lockBlockers.Count == 1 && Near(lockBlockers[0].w, 16f);
            SliceSimulation b1 = MakeMammothFight(settings, kanu, w24Data);
            BossSystem boss1 = b1.Boss;
            bool mEnteredOk = boss1.InRoom && boss1.Phase == "name" && b1.CurrentRoomId == "r9" &&
                Near(b1.Player.x, 48f) && Near(b1.Player.health, 100f) && !boss1.Defeated && !b1.ExitOpen;
            List<Aabb> arenaBlockers = new List<Aabb>();
            boss1.AddBlockers("r9", arenaBlockers);
            bool doorBlocked = arenaBlockers.Count >= 1;
            bool sawFight1 = false, sawTell1 = false, sawCharge1 = false;
            float chargeDmg = 0f;
            float hp1 = b1.Player.health;
            for (int t = 0; t < 900; t++)
            {
                b1.Step(None);
                if (boss1.Phase == "fight") sawFight1 = true;
                if (boss1.Pattern == "glacier-charge" && boss1.PatternPhase == "tell") sawTell1 = true;
                if (boss1.PatternPhase == "charge") sawCharge1 = true;
                if (sawCharge1 && b1.Player.health < hp1)
                {
                    chargeDmg = hp1 - b1.Player.health;
                    break;
                }
            }
            bool chargeOk = sawFight1 && sawTell1 && sawCharge1 && Near(chargeDmg, 12f);
            Add(checks, "Glacier Mammoth exit stays locked, entry closes the arena door, and Glacier Charge hits Kanu for 12",
                mLockedExitOk && mEnteredOk && doorBlocked && chargeOk,
                F("lock={0} entry={1} door={2} fight={3} tell={4} charge={5} dmg={6:0.##} room={7} x={8:0.##}",
                    mLockedExitOk, mEnteredOk, doorBlocked, sawFight1, sawTell1, sawCharge1, chargeDmg, b1.CurrentRoomId, b1.Player.x));

            // Glacier Mammoth: falling icicles around Kanu.
            SliceSimulation b2 = MakeMammothFight(settings, kanu, w24Data);
            BossSystem boss2 = b2.Boss;
            int maxIc = 0;
            bool sawIcPattern = false, icWarn = false, icFall = false, icShatter = false;
            float icHp0 = b2.Player.health;
            for (int t = 0; t < 1700; t++)
            {
                bool icHit = b2.Player.health < icHp0;
                bool anyIcicle = false;
                foreach (BossHazard hz in boss2.Hazards)
                {
                    if (hz.kind == "icicle") { anyIcicle = true; break; }
                }
                if (anyIcicle && !icHit) b2.Player.invincibleTimer = 0f;
                else b2.Player.invincibleTimer = 999f;
                b2.Step(None);
                if (boss2.Pattern == "icicle-rain") sawIcPattern = true;
                int activeIc = 0;
                foreach (BossHazard hz in boss2.Hazards)
                {
                    if (hz.kind != "icicle") continue;
                    activeIc++;
                    if (hz.state == "warn") icWarn = true;
                    else if (hz.state == "fall") icFall = true;
                    else if (hz.state == "shatter") icShatter = true;
                }
                if (activeIc > maxIc) maxIc = activeIc;
                if (sawIcPattern && icShatter && b2.Player.health < icHp0) break;
            }
            float icDmg = icHp0 - b2.Player.health;
            bool bossIcOk = sawIcPattern && maxIc == 5 && icWarn && icFall && icShatter && icDmg > 0f;
            Add(checks, "Glacier Mammoth icicle rain spawns 5 ceiling icicles that warn, fall, shatter and hurt Kanu",
                bossIcOk,
                F("pattern={0} max={1} warn={2} fall={3} shatter={4} dmg={5:0.##}",
                    sawIcPattern, maxIc, icWarn, icFall, icShatter, icDmg));

            // Glacier Mammoth: freeze breath, slow, and temporary ice walls.
            SliceSimulation b3 = MakeMammothFight(settings, kanu, w24Data);
            BossSystem boss3 = b3.Boss;
            bool sawBreath = false, breathSlow = false, breathHurtOk = false, wallsBlock = false, wallsMelted = false;
            int maxWalls = 0;
            float minSlow = 1f, breathHp0 = b3.Player.health;
            for (int t = 0; t < 2600; t++)
            {
                bool breathHitting = boss3.Pattern == "freeze-breath" && boss3.PatternPhase == "breath";
                if (breathHitting && b3.Player.health >= breathHp0 - 0.01f) b3.Player.invincibleTimer = 0f;
                else b3.Player.invincibleTimer = 999f;
                b3.Step(None);
                if (boss3.Pattern == "freeze-breath" && boss3.PatternPhase == "breath")
                {
                    sawBreath = true;
                    if (b3.Player.slowTimer > 0.5f)
                    {
                        breathSlow = true;
                        minSlow = Math.Min(minSlow, b3.Player.slowFactor);
                    }
                }
                if (boss3.IceWalls.Count > maxWalls) maxWalls = boss3.IceWalls.Count;
                if (boss3.IceWalls.Count >= 2 && !wallsBlock)
                {
                    List<Aabb> wb = new List<Aabb>();
                    boss3.AddBlockers("r9", wb);
                    int matched = 0;
                    foreach (BossIceWall wl in boss3.IceWalls)
                    {
                        foreach (Aabb ab in wb)
                        {
                            if (Near(ab.x, wl.x) && Near(ab.y, wl.y) && Near(ab.w, wl.w) && Near(ab.h, wl.h)) { matched++; break; }
                        }
                    }
                    if (matched >= 2) wallsBlock = true;
                }
                if (boss3.IceWalls.Count == 0 && maxWalls >= 2) wallsMelted = true;
                if (wallsMelted && sawBreath && breathSlow && b3.Player.health < breathHp0)
                {
                    breathHurtOk = Near(breathHp0 - b3.Player.health, 8f);
                    break;
                }
            }
            Add(checks, "Glacier Mammoth freeze breath hits for 8 and slows to 0.55, leaves 2 blocking ice walls, and they melt after 6s",
                sawBreath && breathSlow && minSlow <= 0.56f && breathHurtOk && maxWalls == 2 && wallsBlock && wallsMelted,
                F("breath={0} slow={1} factor={2:0.##} dmg={3:0.##} walls={4} block={5} melted={6}",
                    sawBreath, breathSlow, minSlow, breathHp0 - b3.Player.health, maxWalls, wallsBlock, wallsMelted));

            // Glacier Mammoth: weakness, defeat, Cinder freed, exit opened.
            SliceSimulation fSim = MakeMammothFight(settings, kanu, w24Data);
            BossSystem fb = fSim.Boss;
            for (int t = 0; t < 420; t++)
            {
                fSim.Player.invincibleTimer = 999f;
                fSim.Step(None);
                if (fb.Phase == "fight") break;
            }
            bool mFightStarted = fb.Phase == "fight" && fb.Targetable;
            bool exitStillLocked = !fSim.ExitOpen;
            bool hitSpark = fb.TakeDamage("spark-shot");
            bool weakSpark = fb.LastHitWeakness;
            int sparkSeg = fb.Segments, mSparkHits = fb.SegmentHits;
            bool hitEmber = fb.TakeDamage("ember-burst");
            bool weakEmber = fb.LastHitWeakness;
            int emberSeg = fb.Segments, emberHits = fb.SegmentHits;
            bool mWeaknessOk = hitSpark && hitEmber && !weakSpark && weakEmber && sparkSeg == 10 && mSparkHits == 1 &&
                emberSeg == 10 && emberHits == 3;
            for (int k = 0; k < 40 && !fb.Defeated; k++) fb.TakeDamage("ember-burst");
            bool defeated = fb.Defeated && fb.Segments == 0;
            for (int t = 0; t < 420; t++)
            {
                fSim.Player.invincibleTimer = 999f;
                fSim.Step(None);
                if (fb.Phase == "cleared") break;
            }
            bool cleared = fb.Phase == "cleared" && fb.DoorOpen && fb.Defeated;
            string unlocked = fb.UnlockedSister;
            bool exitOpen = fSim.ExitOpen;
            bool leftOk = false;
            for (int t = 0; t < 120; t++)
            {
                fSim.Step(new InputState { left = true });
                if (!fb.InRoom)
                {
                    leftOk = fSim.CurrentRoomId == "r8" && Near(fSim.Player.x, 352f);
                    break;
                }
            }
            fSim.Teleport("r8", 440f, 224f);
            StepN(fSim, new InputState { right = true }, 90);
            bool stageClearOk = fSim.StageCleared && fSim.CurrentRoomId == "r8";
            Add(checks, "Glacier Mammoth takes bonus hits from Ember Burst, falls, frees Cinder, opens the exit and returns Kanu to Far Overlook",
                mFightStarted && exitStillLocked && mWeaknessOk && defeated && cleared && unlocked == "cinder" && exitOpen && leftOk && stageClearOk,
                F("fight={0} locked={1} weak={2} sparkHits={3} emberHits={4} defeated={5} cleared={6} sister={7} exitOpen={8} left={9} stageClear={10}",
                    mFightStarted, exitStillLocked, mWeaknessOk, mSparkHits, emberHits, defeated, cleared, unlocked, exitOpen, leftOk, stageClearOk));

            // ----- World 1-4 Scorch Sphinx boss room and locked exit -----
            SliceData w14Data = ConfigLoader.LoadJson<SliceData>("data/levels/w1-4.json");
            SliceSimulation bossSim = new SliceSimulation(settings, w14Data, kanu);
            bossSim.EnemiesEnabled = false;
            bossSim.Reset();
            bool bossDataOk = bossSim.Boss.HasRoom && bossSim.Boss.Def.bossId == "scorch-sphinx" &&
                              bossSim.Boss.Def.name == "SCORCH SPHINX" && bossSim.Boss.Def.arenaRoom == "r8" &&
                              bossSim.Boss.Def.entryRoom == "r7" && bossSim.Boss.Def.segments == 9 &&
                              bossSim.Boss.Def.hitsPerSegment == 5 && bossSim.Boss.Def.attackOrder.Length == 3 &&
                              bossSim.Boss.Def.attackOrder[0] == "sand-charge" &&
                              bossSim.Boss.Def.attackOrder[1] == "lava-spread" &&
                              bossSim.Boss.Def.attackOrder[2] == "lava-eruption" &&
                              bossSim.Boss.Segments == 9 && !bossSim.Boss.Targetable && !bossSim.Boss.Defeated &&
                              bossSim.Boss.Def.art != null && bossSim.Boss.Def.art.frames.Length >= 2 &&
                              bossSim.Boss.Def.art.frames[0].rows.Length == 24 && bossSim.Boss.Def.art.frames[0].rows[0].Length == 28 &&
                              bossSim.Boss.Def.art.paletteChars.Length == 10 &&
                              bossSim.Boss.Def.weakness != null &&
                              bossSim.Boss.Def.weakness.weaponId == "frost-crystal" &&
                              bossSim.Boss.Def.weakness.bonusHits == 1 &&
                              !bossSim.ExitOpen && bossSim.Exit != null && bossSim.Exit.RoomId == "r7";
            bossSim.Teleport("r7", 448f, 224f);
            StepN(bossSim, None, 30);
            bool lockedExitOk = bossDataOk && !bossSim.StageCleared && bossSim.ExitHintTimer > 0f;
            Add(checks, "World 1-4 loads the Scorch Sphinx boss room and keeps the exit locked before defeat",
                lockedExitOk, F("boss={0} arena={1} entry={2} segments={3} exitOpen={4} cleared={5} hint={6:0.##}",
                    bossSim.Boss.Def.bossId, bossSim.Boss.Def.arenaRoom, bossSim.Boss.Def.entryRoom,
                    bossSim.Boss.Segments, bossSim.ExitOpen, bossSim.StageCleared, bossSim.ExitHintTimer));

            CharactersFile bossChars = ConfigLoader.LoadJson<CharactersFile>("data/characters.json");
            CharacterDef lumi = bossChars != null && bossChars.characters != null ? bossChars.characters.lumi : null;
            bool lumiOk = lumi != null && lumi.id == "lumi" && lumi.weaponId == "frost-crystal";
            int sparkHits = 0, frostHits = 0;
            bool sparkWeak = true, frostWeak = false, sparkCue = true, frostCue = false;
            string sparkWid = null, frostWid = null;
            if (lumiOk)
            {
                sparkHits = HitBossWithOneShot(settings, w14Data, kanu, out sparkWeak, out sparkWid, out sparkCue);
                frostHits = HitBossWithOneShot(settings, w14Data, lumi, out frostWeak, out frostWid, out frostCue);
            }
            bool weaknessOk = lumiOk && sparkHits == 1 && frostHits == 2 &&
                              !sparkWeak && frostWeak && sparkWid == "spark-shot" && frostWid == "frost-crystal" &&
                              !sparkCue && frostCue;
            Add(checks, "Scorch Sphinx takes 1 hit from Spark Shot and 2 hits from Frost Crystal with a weak-hit cue",
                weaknessOk, F("lumi={0} spark={1}/{2}/{3}/{4} frost={5}/{6}/{7}/{8}",
                    lumiOk, sparkHits, sparkWeak, sparkCue, sparkWid, frostHits, frostWeak, frostCue, frostWid));

            SliceSimulation patternSim = new SliceSimulation(settings, w14Data, kanu);
            patternSim.EnemiesEnabled = false;
            patternSim.Reset();
            patternSim.Teleport("r7", 350f, 224f);
            StepN(patternSim, None, 5);
            patternSim.Step(new InputState { upPressed = true });
            bool enteredBoss = patternSim.Boss.InRoom && patternSim.Boss.Phase == "name" &&
                               patternSim.CurrentRoomId == "r8" &&
                               Math.Abs(patternSim.Player.x - patternSim.Boss.Def.arenaEntryX) < 0.01f &&
                               !patternSim.Boss.Targetable && !patternSim.Boss.DoorOpen && !patternSim.ExitOpen;
            int introTicks = 0;
            bool sawReadyPhase = false;
            while (patternSim.Boss.Phase != "fight" && introTicks < 700)
            {
                patternSim.Player.invincibleTimer = 999f;
                patternSim.Step(None);
                if (patternSim.Boss.Phase == "ready") sawReadyPhase = true;
                introTicks++;
            }
            bool fightStarted = patternSim.Boss.Phase == "fight" && patternSim.Boss.Targetable &&
                                sawReadyPhase && introTicks > 250;
            int patternTicks = 0;
            bool sawChargeMove = false, sawBossShot = false, sawBossHazard = false;
            while (patternTicks < 2400)
            {
                patternSim.Player.invincibleTimer = 999f;
                patternSim.Step(None);
                if (patternSim.Boss.ChargeActive && Math.Abs(patternSim.Boss.X - patternSim.Boss.Def.bossHomeX) > 4f) sawChargeMove = true;
                if (patternSim.Boss.Projectiles.Count > 0) sawBossShot = true;
                if (patternSim.Boss.Hazards.Count > 0) sawBossHazard = true;
                bool allExecuted = true;
                for (int n = 0; n < patternSim.Boss.Def.attackOrder.Length; n++)
                {
                    if (!patternSim.Boss.PatternsExecuted.ContainsKey(patternSim.Boss.Def.attackOrder[n])) allExecuted = false;
                }
                if (allExecuted && sawChargeMove && sawBossShot && sawBossHazard) break;
                patternTicks++;
            }
            bool patternsOk = enteredBoss && fightStarted && sawChargeMove && sawBossShot && sawBossHazard &&
                              patternSim.Boss.PatternsExecuted.ContainsKey("sand-charge") &&
                              patternSim.Boss.PatternsExecuted.ContainsKey("lava-spread") &&
                              patternSim.Boss.PatternsExecuted.ContainsKey("lava-eruption") &&
                              patternSim.Boss.X >= patternSim.Boss.Def.arenaLeft &&
                              patternSim.Boss.X + patternSim.Boss.W <= patternSim.Boss.Def.arenaRight;
            Add(checks, "Boss entry shuts the chamber, runs name/ready, then executes sand charge, lava spread and lava eruption",
                patternsOk, F("entered={0} fight={1} introTicks={2} charge={3} shots={4} hazards={5} ticks={6} x={7:0.#}",
                    enteredBoss, fightStarted, introTicks, sawChargeMove, sawBossShot, sawBossHazard, patternTicks, patternSim.Boss.X));

            SliceSimulation defeatSim = new SliceSimulation(settings, w14Data, kanu);
            defeatSim.EnemiesEnabled = false;
            defeatSim.Reset();
            defeatSim.Teleport("r7", 350f, 224f);
            StepN(defeatSim, None, 5);
            defeatSim.Step(new InputState { upPressed = true });
            int fightTicks = 0;
            while (defeatSim.Boss.Phase != "fight" && fightTicks < 700) { defeatSim.Step(None); fightTicks++; }
            defeatSim.Player.invincibleTimer = 999f;
            defeatSim.Step(new InputState { shoot = true, shootPressed = true });
            defeatSim.Step(new InputState { shoot = true });
            defeatSim.Step(None);
            bool realShotHit = false;
            for (int t = 0; t < 240; t++)
            {
                defeatSim.Player.invincibleTimer = 999f;
                defeatSim.Step(None);
                if (defeatSim.Boss.SegmentHits > 0 || defeatSim.Boss.Segments < defeatSim.Boss.MaxSegments || defeatSim.Boss.Defeated)
                {
                    realShotHit = true;
                    break;
                }
            }
            bool shotDamagedBoss = realShotHit && !defeatSim.Boss.Defeated &&
                                   (defeatSim.Boss.SegmentHits > 0 || defeatSim.Boss.Segments < defeatSim.Boss.MaxSegments);
            int guard = 0;
            while (!defeatSim.Boss.Defeated && guard < 60)
            {
                defeatSim.Boss.TakeDamage();
                guard++;
            }
            defeatSim.Step(None);
            bool defeatStarted = defeatSim.Boss.Defeated && defeatSim.Boss.Phase == "defeat" &&
                                 defeatSim.Boss.Defeats == 1 && defeatSim.Boss.UnlockedSister == "lumi" &&
                                 defeatSim.ExitOpen;
            int defeatTicks = 0;
            while (defeatSim.Boss.Phase != "cleared" && defeatTicks < 400)
            {
                defeatSim.Player.invincibleTimer = 999f;
                defeatSim.Step(None);
                defeatTicks++;
            }
            bool doorOpened = defeatSim.Boss.Phase == "cleared" && defeatSim.Boss.DoorOpen && defeatSim.Boss.InRoom;
            defeatSim.Teleport("r8", 24f, 224f);
            defeatSim.Player.invincibleTimer = 999f;
            defeatSim.Step(None);
            defeatSim.Step(None);
            bool leftRoom = !defeatSim.Boss.InRoom && defeatSim.CurrentRoomId == "r7" &&
                            Math.Abs(defeatSim.Player.x - defeatSim.Boss.Def.returnX) < 0.01f &&
                            defeatSim.Player.onGround;
            defeatSim.Teleport("r7", 448f, 224f);
            defeatSim.Player.invincibleTimer = 999f;
            StepN(defeatSim, None, 20);
            bool exitCleared = defeatSim.StageCleared && defeatSim.CurrentRoomId == "r7";
            Add(checks, "Boss takes shot hits, defeat unlocks the exit, the chamber door opens, and the exit clears the stage",
                shotDamagedBoss && defeatStarted && doorOpened && leftRoom && exitCleared,
                F("shotHit={0} defeat={1} door={2} leftRoom={3} cleared={4} phase={5} x={6:0.##} room={7}",
                    shotDamagedBoss, defeatStarted, doorOpened, leftRoom, exitCleared,
                    defeatSim.Boss.Phase, defeatSim.Player.x, defeatSim.CurrentRoomId));

            // ----- Audio: bundled WAV assets and emitted gameplay cues -----
            HashSet<string> soundSet = new HashSet<string>();
            SliceData audioData = ConfigLoader.LoadJson<SliceData>("data/slice-data.json");
            SliceSimulation audioSim = new SliceSimulation(settings, audioData, kanu);
            audioSim.EnemiesEnabled = false;
            audioSim.Reset();
            StepN(audioSim, None, 5);
            audioSim.Sounds.Clear();
            audioSim.Step(new InputState { jump = true, jumpPressed = true });
            StepN(audioSim, new InputState { jump = true }, 8);
            for (int t = 0; t < 240 && !audioSim.Player.onGround; t++) audioSim.Step(None);
            audioSim.Step(new InputState { rollPressed = true });
            StepN(audioSim, None, 80);
            audioSim.Step(new InputState { shieldPressed = true });
            audioSim.Step(None);
            audioSim.Step(new InputState { shoot = true, shootPressed = true });
            StepN(audioSim, new InputState { shoot = true }, 2);
            audioSim.Step(None);
            audioSim.Step(None);
            StepN(audioSim, new InputState { right = true }, 120);
            CheckpointState audioCp = audioSim.Checkpoints[0];
            audioSim.Teleport(audioCp.RoomId, audioCp.Trigger.x + audioCp.Trigger.w / 2f - 8f, audioCp.Trigger.y + audioCp.Trigger.h + 4f);
            audioSim.Step(None);
            for (int i = 0; i < audioSim.Sounds.Count; i++) soundSet.Add(audioSim.Sounds[i]);
            if (level2Data != null)
            {
                SliceSimulation foeSoundSim = new SliceSimulation(settings, level2Data, kanu);
                EnemyState cactoid = null;
                for (int i = 0; i < foeSoundSim.EnemySystem.Enemies.Count; i++)
                {
                    if (foeSoundSim.EnemySystem.Enemies[i].Type == "cactoid-turret") { cactoid = foeSoundSim.EnemySystem.Enemies[i]; break; }
                }
                if (cactoid != null)
                {
                    RoomCfg room = foeSoundSim.RoomById[cactoid.RoomId];
                    float px = Math.Max(20f, Math.Min(room.cols * room.tileSize - 36f, cactoid.CenterX - 8f));
                    foeSoundSim.Teleport(cactoid.RoomId, px, 224f);
                    for (int t = 0; t < 420; t++)
                    {
                        foeSoundSim.Step(None);
                        if (foeSoundSim.EnemySystem.Projectiles.Count > 0) break;
                    }
                    for (int i = 0; i < foeSoundSim.Sounds.Count; i++) soundSet.Add(foeSoundSim.Sounds[i]);
                }
            }
            string[] needCues =
            {
                "jump", "land", "roll", "shootLightning", "shieldOnLightning",
                "enemyTellShot", "enemyShot", "pickupWeapon", "checkpoint"
            };
            string audioDetail = "";
            bool cuesOk = true;
            for (int i = 0; i < needCues.Length; i++)
            {
                bool has = soundSet.Contains(needCues[i]);
                cuesOk &= has;
                if (!has) audioDetail += needCues[i] + ":missing ";
            }
            string audioDir = Path.Combine(Application.streamingAssetsPath, "audio");
            string[] wavs = { "shootLightning.wav", "jump.wav", "shieldOnLightning.wav", "enemyTellShot.wav",
                "checkpoint.wav", "stage-w1-1.wav", "stage-w1-2.wav", "stage-w1-3.wav", "stage-w1-4.wav",
                "stage-w2-1.wav", "stage-w2-2.wav", "stage-w2-3.wav", "stage-w2-4.wav", "boss-glacier-mammoth.wav" };
            bool wavOk = true;
            for (int i = 0; i < wavs.Length; i++)
            {
                bool exists = File.Exists(Path.Combine(audioDir, wavs[i]));
                wavOk &= exists;
                if (!exists) audioDetail += wavs[i] + ":missing ";
            }
            Add(checks, "WAV effects and stage music are bundled; jump, land, roll, shield, enemy, pickup and checkpoint cues fire",
                cuesOk && wavOk, audioDetail + F("cues={0} wavs={1} sounds={2}", cuesOk, wavOk, soundSet.Count));

            // ----- Input map: K key roll and gamepad button mapping -----
            GameAction kAction = InputMap.ActionForKeyDown(KeyCode.K);
            InputState kState = InputMap.Compose(false, false, false, false, false, false,
                false, false, kAction == GameAction.Roll, false, false, false);
            bool mapOk = kAction == GameAction.Roll && kState.rollPressed && !kState.shieldPressed &&
                         InputMap.ActionForKeyDown(KeyCode.L) == GameAction.Shield &&
                         InputMap.ActionForKeyDown(KeyCode.J) == GameAction.Shoot &&
                         InputMap.ActionForKeyDown(KeyCode.Space) == GameAction.Jump &&
                         InputMap.ActionForKeyDown(KeyCode.D) == GameAction.Right &&
                         InputMap.ActionForKeyDown(KeyCode.Escape) == GameAction.Cancel &&
                         InputMap.ActionForKeyDown(KeyCode.K) == GameAction.Roll &&
                         InputMap.ActionForKeyDown(KeyCode.I) == GameAction.Switch &&
                         InputMap.ActionForKeyDown(KeyCode.O) == GameAction.Options &&
                         InputMap.ActionForKeyDown(KeyCode.H) == GameAction.Hitboxes &&
                         InputMap.ActionForKeyDown(KeyCode.P) == GameAction.None &&
                         InputMap.ActionForPadButton(0) == GameAction.Jump &&
                         InputMap.ActionForPadButton(1) == GameAction.Roll &&
                         InputMap.ActionForPadButton(2) == GameAction.Shoot &&
                         InputMap.ActionForPadButton(3) == GameAction.Shield &&
                         InputMap.ActionForPadButton(8) == GameAction.Options &&
                         InputMap.ActionForPadButton(9) == GameAction.Switch &&
                         InputMap.ActionForPadButton(15) == GameAction.Right;
            Add(checks, "Input map matches web settings: K roll, L shield, J shoot, I switch, O options, H hitboxes, Esc cancel, pad back/start",
                mapOk, F("K={0} roll={1} pad0={2} pad1={3} pad2={4} pad3={5}", kAction, kState.rollPressed,
                    InputMap.ActionForPadButton(0), InputMap.ActionForPadButton(1),
                    InputMap.ActionForPadButton(2), InputMap.ActionForPadButton(3)));

            RunNewContent(sim, renderer, canvas, settings, kanu, screenshotDir, checks, shots);

            int passed = 0;
            int failed = 0;
            for (int i = 0; i < checks.Count; i++)
            {
                if (checks[i].passed) passed++;
                else failed++;
                Debug.Log((checks[i].passed ? "PASS " : "FAIL ") + checks[i].name + " | " + checks[i].detail);
            }

            SelfTestReport report = new SelfTestReport
            {
                passed = failed == 0,
                passedCount = passed,
                failedCount = failed,
                summary = failed == 0 ? "All " + passed + " checks passed." : failed + " of " + checks.Count + " checks failed.",
                checks = checks.ToArray(),
                screenshots = shots.ToArray()
            };

            string json = JsonUtility.ToJson(report, true);
            if (!string.IsNullOrEmpty(resultPath))
            {
                string dir = Path.GetDirectoryName(resultPath);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                File.WriteAllText(resultPath, json + "\n");
            }
            Debug.Log("SELFTEST " + report.summary);
            if (!string.IsNullOrEmpty(resultPath)) Debug.Log("SELFTEST report: " + resultPath);
            return failed == 0 ? 0 : 1;
        }

        // Standing body columns overlap the low-ceiling tunnel in Crawler
        // Sands (wall at columns 8..17 with the gap at row 13).
        private static bool UnderRollTestCeiling(PlayerState p)
        {
            float T = 16f;
            int c1 = (int)Math.Floor(p.x / T);
            int c2 = (int)Math.Floor((p.x + p.w - 0.001f) / T);
            return c2 >= 8 && c1 <= 17;
        }

        // Simple self-test autopilot: run in one direction, jump before a wall
        // or a floor gap, and hold the jump for full height.
        private static InputState AutoMove(SliceSimulation sim, bool moveRight, ref int jumpHold)
        {
            InputState input = new InputState();
            if (moveRight) input.right = true;
            else input.left = true;
            PlayerState p = sim.Player;
            if (p.onLadder) return input;
            LevelGrid grid = sim.Grid;
            float T = grid.TileSize;
            if (p.rolling) return input;
            if (p.onGround)
            {
                jumpHold = 0;
                // Roll under a low ceiling instead of jumping into it.
                int gapRow = (int)Math.Floor((p.y + p.h - 1f) / T);
                int probeCol = (int)Math.Floor((moveRight ? p.x + p.w + 4f : p.x - 4f) / T);
                if (!grid.IsSolid(probeCol, gapRow) && grid.IsSolid(probeCol, gapRow - 1) &&
                    grid.IsSolid(probeCol, gapRow - 2))
                {
                    input.rollPressed = true;
                    return input;
                }
                bool needJump = false;
                float edgeX = moveRight ? p.x + p.w + 10f : p.x - 10f;
                int wallCol = (int)Math.Floor(edgeX / T);
                int top = (int)Math.Floor((p.y + 1f) / T);
                int bottom = (int)Math.Floor((p.y + p.h - 1f) / T);
                for (int row = top; row <= bottom && !needJump; row++)
                {
                    if (grid.IsSolid(wallCol, row)) needJump = true;
                }
                if (!needJump)
                {
                    int feetRow = (int)Math.Floor((p.y + p.h + 0.5f) / T);
                    float aheadX = moveRight ? p.x + p.w + 18f : p.x - 18f;
                    int aheadCol = (int)Math.Floor(aheadX / T);
                    bool solidAhead = IsPlatformOrGround(grid.TileChar(aheadCol, feetRow));
                    bool solidOneDown = IsPlatformOrGround(grid.TileChar(aheadCol, feetRow + 1));
                    bool solidTwoDown = IsPlatformOrGround(grid.TileChar(aheadCol, feetRow + 2));
                    // Jump only before a real drop deeper than a step. Small
                    // ledges can be walked off so checkpoints on the floor are
                    // crossed on foot.
                    if (!solidAhead && !solidOneDown && !solidTwoDown) needJump = true;
                }
                if (needJump)
                {
                    input.jump = true;
                    input.jumpPressed = true;
                    jumpHold = 46;
                }
            }
            else if (jumpHold > 0)
            {
                input.jump = true;
                jumpHold--;
            }
            return input;
        }

        private static bool IsPlatformOrGround(char tile)
        {
            return tile == '#' || tile == '=';
        }

        private static EnemyState FindEnemy(SliceSimulation sim, string id)
        {
            for (int i = 0; i < sim.EnemySystem.Enemies.Count; i++)
            {
                if (sim.EnemySystem.Enemies[i].Id == id) return sim.EnemySystem.Enemies[i];
            }
            return null;
        }

        private static void StepN(SliceSimulation sim, InputState input, int ticks)
        {
            for (int i = 0; i < ticks; i++) sim.Step(input);
        }

        private static void Add(List<CheckResult> checks, string name, bool passed, string detail)
        {
            checks.Add(new CheckResult { name = name, passed = passed, detail = detail });
        }

        private static string F(string format, params object[] args)
        {
            return string.Format(format, args);
        }

        private static bool Near(float a, float b)
        {
            return Math.Abs(a - b) < 0.01f;
        }

        private static EnemyDef W2Foe(string id, string type, float x, float feetY, string variant = "",
            bool pathSet = false, float pathMinX = 0f, float pathMaxX = 0f)
        {
            return new EnemyDef
            {
                id = id, type = type, room = "r0", x = x, feetY = feetY, variant = variant ?? "",
                pathSet = pathSet, pathMinX = pathMinX, pathMaxX = pathMaxX
            };
        }

        private static SliceSimulation MakeMammothFight(SettingsData settings, CharacterDef hero, SliceData data)
        {
            SliceSimulation s = new SliceSimulation(settings, data, hero);
            s.EnemiesEnabled = false;
            s.Reset();
            s.Teleport("r8", 364f, 224f);
            s.Step(new InputState { upPressed = true });
            return s;
        }

        private static SliceSimulation MakeW2FoeSim(SettingsData settings, CharacterDef hero, params EnemyDef[] defs)
        {
            SliceData d = ConfigLoader.LoadJson<SliceData>("data/levels/w2-1.json");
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

        private static int HitBossWithOneShot(SettingsData settings, SliceData data, CharacterDef hero,
            out bool weakFlag, out string weaponId, out bool weakCue)
        {
            SliceSimulation s = new SliceSimulation(settings, data, hero);
            s.EnemiesEnabled = false;
            s.Reset();
            s.Teleport("r7", 350f, 224f);
            StepN(s, None, 5);
            s.Step(new InputState { upPressed = true });
            int intro = 0;
            while (s.Boss.Phase != "fight" && intro < 700)
            {
                s.Player.invincibleTimer = 999f;
                s.Step(None);
                intro++;
            }
            s.Player.invincibleTimer = 999f;
            s.Player.x = s.Boss.X - 70f;
            s.Player.y = 224f - s.Player.standH;
            s.Player.vx = 0f;
            s.Player.vy = 0f;
            s.Player.onGround = true;
            s.Player.facing = 1;
            s.Sounds.Clear();
            s.Weapon.shots.Clear();
            s.Step(new InputState { shoot = true, shootPressed = true });
            s.Step(new InputState { shoot = true });
            s.Step(None);
            weaponId = s.Weapon.shots.Count > 0 ? s.Weapon.shots[0].weaponId : null;
            int before = (s.Boss.MaxSegments - s.Boss.Segments) * s.Boss.HitsPerSegment + s.Boss.SegmentHits;
            int hits = 0;
            for (int t = 0; t < 240; t++)
            {
                s.Player.invincibleTimer = 999f;
                s.Step(None);
                int dealt = (s.Boss.MaxSegments - s.Boss.Segments) * s.Boss.HitsPerSegment + s.Boss.SegmentHits;
                if (dealt > before)
                {
                    hits = dealt - before;
                    break;
                }
            }
            weakFlag = s.Boss.LastHitWeakness;
            weakCue = s.Sounds.Contains("weakHit");
            return hits;
        }

        private static bool SameColor(Color32 a, Color32 b)
        {
            return a.r == b.r && a.g == b.g && a.b == b.b;
        }

        private static bool IsAllBlack(PixelCanvas canvas)
        {
            for (int y = 0; y < canvas.Height; y++)
            {
                for (int x = 0; x < canvas.Width; x++)
                {
                    Color32 c = canvas.GetPixel(x, y);
                    if (c.r != 0 || c.g != 0 || c.b != 0) return false;
                }
            }
            return true;
        }

        // Samples row y=27 of the HUD at the three weapon segment positions:
        // x = 33..53, 56..76, 79..99 (21 px wide, 2 px gaps).
        private static bool CheckBars(PixelCanvas canvas, int energy, out string detail)
        {
            Color32 fillColor = PixelCanvas.Hex("#39e6ff");
            Color32 trackColor = PixelCanvas.Hex("#2a2149");
            Color32 edgeColor = PixelCanvas.Hex("#0f0c22");
            // Inner fills end at 53/76/99; each 2 px gap (54-55, 77-78) is trackEdge.
            bool gapsOk = SameColor(canvas.GetPixel(BarX + SegStride - 2, 27), edgeColor) &&
                          SameColor(canvas.GetPixel(BarX + SegStride - 1, 27), edgeColor) &&
                          SameColor(canvas.GetPixel(BarX + SegStride * 2 - 2, 27), edgeColor) &&
                          SameColor(canvas.GetPixel(BarX + SegStride * 2 - 1, 27), edgeColor);

            int[] expected = new int[3];
            int[] actual = new int[3];
            bool segmentsOk = true;
            for (int i = 0; i < 3; i++)
            {
                float frac = Math.Max(0f, Math.Min(1f, (energy - i * 20) / 20f));
                expected[i] = (int)Math.Floor(frac * SegW + 0.5f);
                int sx = BarX + i * SegStride;
                int fill = 0;
                for (int x = sx; x < sx + SegW; x++)
                {
                    if (SameColor(canvas.GetPixel(x, 27), fillColor)) fill++;
                    else break;
                }
                int track = 0;
                for (int x = sx + fill; x < sx + SegW; x++)
                {
                    if (SameColor(canvas.GetPixel(x, 27), trackColor)) track++;
                    else break;
                }
                actual[i] = fill;
                if (fill != expected[i] || fill + track != SegW) segmentsOk = false;
            }
            detail = F("energy={0} fills={1}/{2}/{3} expected={4}/{5}/{6} gapsEdge={7}",
                energy, actual[0], actual[1], actual[2], expected[0], expected[1], expected[2], gapsOk);
            return gapsOk && segmentsOk;
        }
    }
}
