using System;
using System.Collections.Generic;

namespace Bearborne
{
    public class BossProjectile
    {
        public float x, y, w, h, vx, vy, damage, age, life;
        public string style = "";
        public int bounces;
        public Aabb Box() { return new Aabb { x = x, y = y, w = w, h = h }; }
    }

    public class BossHazard
    {
        public string kind = "zone";
        public string state = "warn";
        public float x, y, w, h, vx, age, life, push;
        public float warnTimer, warnSeconds;
        public float activeTimer, activeSeconds;
        public float fallSpeed, floorY, shatterTimer;
        public float damage;
        public Aabb Box() { return new Aabb { x = x, y = y, w = w, h = h }; }
    }

    public class BossIceWall
    {
        public float x, y, w, h, timer, flash;
        public Aabb Box() { return new Aabb { x = x, y = y, w = w, h = h }; }
    }

    // Boss room flow for World 1-4 (Scorch Sphinx) and World 2-4 (Glacier
    // Mammoth), ported from the browser BossSystem. Supports charge, spread,
    // ground-hazard, falling icicles and freeze breath with temporary ice walls.
    // The exit stays locked until the boss is defeated.
    public class BossSystem
    {
        public readonly BossRoomDef Def;
        private readonly BossCfg cfg;

        public bool InRoom { get; private set; }
        public string Phase { get; private set; } = "idle"; // idle, name, ready, fight, defeat, cleared
        public float PhaseTimer { get; private set; }
        public float Time { get; private set; }
        public float X, Y;
        public float W, H;
        public int Segments, MaxSegments, HitsPerSegment, SegmentHits;
        public bool Targetable, Defeated, ChargeActive, Retreating, LastHitWeakness;
        public int Facing = -1;
        public float Vx;
        public string Pattern;
        public string PatternPhase = "idle"; // gap, tell, charge, breath, recover
        public float AttackTimer;
        public int NextPatternIndex;
        public int Defeats;
        public string UnlockedSister = "";
        public float HitFlash, TellFlash, DoorOpenFlash;
        public readonly List<BossProjectile> Projectiles = new List<BossProjectile>();
        public readonly List<BossHazard> Hazards = new List<BossHazard>();
        public readonly List<BossIceWall> IceWalls = new List<BossIceWall>();
        public readonly Dictionary<string, int> PatternsExecuted = new Dictionary<string, int>();
        public float BreathTotal;
        public int BreathFacing = -1;
        public int PhaseIndex;
        public int PhaseChanges;
        public bool GemEaseActive;
        public float PhaseShiftTimer;

        public bool HasRoom { get { return Def != null && Def.segments > 0 && !string.IsNullOrEmpty(Def.arenaRoom); } }
        public float CenterX { get { return X + W / 2f; } }
        public float CenterY { get { return Y + H / 2f; } }
        public bool BarVisible
        {
            get { return InRoom && (Phase == "name" || Phase == "ready" || Phase == "fight" || Phase == "defeat"); }
        }
        public bool DoorOpen { get { return Defeated && Phase == "cleared"; } }
        public Aabb Box() { return new Aabb { x = X, y = Y, w = W, h = H }; }

        public BossSystem(SliceData data, SettingsData settings)
        {
            Def = data.boss;
            cfg = (settings ?? new SettingsData()).boss ?? new BossCfg();
            Reset();
        }

        private void ClearAttacks()
        {
            Projectiles.Clear();
            Hazards.Clear();
            IceWalls.Clear();
            BreathTotal = 0f;
            BreathFacing = -1;
        }

        public void Reset()
        {
            Time = 0f;
            InRoom = false;
            Phase = "idle";
            PhaseTimer = 0f;
            ClearAttacks();
            PatternsExecuted.Clear();
            DoorOpenFlash = 0f;
            if (Def == null) return;
            W = Def.width;
            H = Def.height;
            Defeats = 0;
            UnlockedSister = "";
            ResetBoss();
        }

        private void ResetBoss()
        {
            PhaseIndex = 0;
            PhaseChanges = 0;
            PhaseShiftTimer = 0f;
            BossPhaseDef ph = CurrentPhaseDef();
            int segs = ph != null && ph.segments > 0 ? ph.segments : Def.segments;
            if (GemEaseActive && Def.gemEaseSegments > 0f) segs = (int)Def.gemEaseSegments;
            MaxSegments = Math.Max(1, segs);
            HitsPerSegment = Math.Max(1, ph != null && ph.hitsPerSegment > 0 ? ph.hitsPerSegment : Def.hitsPerSegment);
            Segments = MaxSegments;
            SegmentHits = 0;
            Defeated = false;
            Targetable = false;
            ChargeActive = false;
            Retreating = false;
            Facing = -1;
            X = Def.bossHomeX;
            Y = Def.arenaFloorY - H;
            Vx = 0f;
            Pattern = null;
            PatternPhase = "idle";
            AttackTimer = 0f;
            NextPatternIndex = 0;
            HitFlash = 0f;
            TellFlash = 0f;
            LastHitWeakness = false;
        }

        public int PhaseCount()
        {
            return Def != null && Def.phases != null && Def.phases.Length > 0 ? Def.phases.Length : 1;
        }

        public BossPhaseDef CurrentPhaseDef()
        {
            if (Def == null || Def.phases == null || Def.phases.Length == 0) return null;
            int idx = Math.Max(0, Math.Min(Def.phases.Length - 1, PhaseIndex));
            return Def.phases[idx];
        }

        public float Tempo()
        {
            if (GemEaseActive && PhaseIndex > 0 && Def != null && Def.gemEaseSecondTempo > 0f) return Def.gemEaseSecondTempo;
            BossPhaseDef ph = CurrentPhaseDef();
            return ph != null && ph.tempo > 0f ? ph.tempo : 1f;
        }

        private float PatternGap()
        {
            return Def.patternGapSeconds / Math.Max(0.1f, Tempo());
        }

        private BossPatternDef Paced(BossPatternDef p, float k)
        {
            if (p == null || k == 1f) return p;
            BossPatternDef s = p.Clone();
            s.tellSeconds /= k;
            s.recoverSeconds /= k;
            s.warnSeconds /= k;
            s.breathSeconds /= k;
            s.speed *= k;
            s.fallSpeed *= k;
            s.returnSpeed *= k;
            return s;
        }

        private BossPatternDef Paced(BossPatternDef p)
        {
            return Paced(p, Math.Max(0.1f, Tempo()));
        }

        private BossPatternDef FindPattern(string name)
        {
            if (Def == null || Def.patterns == null || string.IsNullOrEmpty(name)) return null;
            for (int i = 0; i < Def.patterns.Length; i++)
            {
                if (Def.patterns[i] != null && Def.patterns[i].name == name) return Def.patterns[i];
            }
            return null;
        }

        private Aabb EntryTrigger()
        {
            return new Aabb
            {
                x = Def.entryDoorX - Def.entryPadX,
                y = Def.entryDoorY - Def.entryPadY,
                w = Def.entryDoorW + Def.entryPadX * 2f,
                h = Def.entryDoorH + Def.entryPadY * 2f
            };
        }

        public Aabb EntryDoorBox()
        {
            return new Aabb { x = Def.entryDoorX, y = Def.entryDoorY, w = Def.entryDoorW, h = Def.entryDoorH };
        }

        public Aabb DoorBox()
        {
            return new Aabb { x = Def.doorX, y = Def.doorY, w = Def.doorW, h = Def.doorH };
        }

        public Aabb DoorExitTrigger()
        {
            return new Aabb { x = Def.doorX, y = Def.doorY, w = Def.doorW + 16f, h = Def.doorH };
        }

        public void AddBlockers(string roomId, List<Aabb> blockers)
        {
            if (!HasRoom || blockers == null) return;
            if (roomId == Def.entryRoom && !Defeated) blockers.Add(EntryDoorBox());
            if (InRoom && roomId == Def.arenaRoom && !DoorOpen) blockers.Add(DoorBox());
            if (InRoom && Phase == "fight" && roomId == Def.arenaRoom)
            {
                for (int i = 0; i < IceWalls.Count; i++) blockers.Add(IceWalls[i].Box());
            }
        }

        // Press Up at the stone boss door in Far Overlook to enter the arena.
        public bool TryEnter(SliceSimulation sim, InputState input)
        {
            if (!HasRoom || InRoom || Defeated || !input.upPressed) return false;
            if (sim.CurrentRoomId != Def.entryRoom) return false;
            if (!Aabb.Overlaps(sim.Player.BodyBox(), EntryTrigger())) return false;

            InRoom = true;
            Phase = "name";
            PhaseTimer = Def.introNameSeconds;
            ClearAttacks();
            PatternsExecuted.Clear();
            DoorOpenFlash = 0f;
            GemEaseActive = Def.gemEaseRequired > 0f && (sim.GemsCollected + sim.SavedGems) >= (int)Def.gemEaseRequired;
            ResetBoss();
            sim.ResetBossSupplyState();
            sim.Teleport(Def.arenaRoom, Def.arenaEntryX, Def.arenaFloorY);
            return true;
        }

        public void Update(float dt, SliceSimulation sim)
        {
            Time += dt;
            HitFlash = Math.Max(0f, HitFlash - dt);
            TellFlash = Math.Max(0f, TellFlash - dt);
            DoorOpenFlash = Math.Max(0f, DoorOpenFlash - dt);
            PhaseShiftTimer = Math.Max(0f, PhaseShiftTimer - dt);
            if (!HasRoom || !InRoom) return;

            if (Phase == "name")
            {
                PhaseTimer = Math.Max(0f, PhaseTimer - dt);
                if (PhaseTimer <= 0f)
                {
                    Phase = "ready";
                    PhaseTimer = Def.introReadySeconds;
                }
                return;
            }

            if (Phase == "ready")
            {
                PhaseTimer = Math.Max(0f, PhaseTimer - dt);
                if (PhaseTimer <= 0f)
                {
                    Phase = "fight";
                    PhaseTimer = 0f;
                    Targetable = true;
                    PatternPhase = "gap";
                    AttackTimer = Def.firstAttackDelaySeconds / Math.Max(0.1f, Tempo());
                    Pattern = null;
                }
                return;
            }

            if (Phase == "defeat")
            {
                PhaseTimer = Math.Max(0f, PhaseTimer - dt);
                if (PhaseTimer <= 0f)
                {
                    Phase = "cleared";
                    DoorOpenFlash = cfg.doorOpenFlashSeconds;
                    Targetable = false;
                }
                return;
            }

            if (Phase == "cleared")
            {
                if (sim.CurrentRoomId == Def.arenaRoom &&
                    Aabb.Overlaps(sim.Player.BodyBox(), DoorExitTrigger()))
                {
                    LeaveRoom(sim);
                }
                return;
            }

            ResolveBossShots(sim);
            if (Defeated)
            {
                StartDefeat(sim);
                return;
            }

            if (PatternPhase == "shift")
            {
                AttackTimer = Math.Max(0f, AttackTimer - dt);
                UpdateProjectiles(dt, sim);
                UpdateHazards(dt, sim);
                if (AttackTimer <= 0f)
                {
                    PatternPhase = "gap";
                    AttackTimer = PatternGap();
                    Targetable = true;
                    Y = Def.arenaFloorY - H;
                }
                return;
            }

            if (PatternPhase != "charge" && !Retreating)
            {
                Facing = sim.Player.CenterX >= CenterX ? 1 : -1;
            }

            if (PatternPhase == "breath") UpdateBreath(dt, sim);
            else UpdateAttackTimeline(dt, sim);
            UpdateIceWalls(dt);
            UpdateMovement(dt);
            UpdateProjectiles(dt, sim);
            UpdateHazards(dt, sim);
            ApplyContact(sim);
        }

        private void ResolveBossShots(SliceSimulation sim)
        {
            if (!Targetable || Defeated) return;
            for (int s = sim.Weapon.shots.Count - 1; s >= 0; s--)
            {
                Shot shot = sim.Weapon.shots[s];
                if (!Aabb.Overlaps(shot.x, shot.y, shot.w, shot.h, X, Y, W, H)) continue;
                sim.Weapon.shots.RemoveAt(s);
                TakeDamage(shot.weaponId);
                sim.Weapon.OnShotRemoved(shot, "hit");
                sim.HandleBossHitDrop();
                sim.Sounds.Add(LastHitWeakness ? "weakHit" : "bossHit");
            }
        }

        public bool TakeDamage(string weaponId = null)
        {
            if (!Targetable || Defeated) return false;
            HitFlash = cfg.hitFlashSeconds;
            BossWeaknessDef weak = Def != null ? Def.weakness : null;
            bool weaknessHit = weak != null && !string.IsNullOrEmpty(weak.weaponId) && weaponId == weak.weaponId;
            LastHitWeakness = weaknessHit;
            AddHits(1 + (weaknessHit ? Math.Max(0, weak.bonusHits) : 0));
            return true;
        }

        private void AddHits(int hits)
        {
            int left = Math.Max(0, hits);
            while (left > 0 && Segments > 0)
            {
                int need = HitsPerSegment - SegmentHits;
                if (left >= need)
                {
                    Segments -= 1;
                    SegmentHits = 0;
                    left -= need;
                }
                else
                {
                    SegmentHits += left;
                    left = 0;
                }
            }
            if (Segments <= 0)
            {
                Segments = 0;
                SegmentHits = 0;
                ChargeActive = false;
                Retreating = false;
                Vx = 0f;
                if (PhaseIndex + 1 < PhaseCount())
                {
                    BeginPhaseShift();
                    return;
                }
                Defeated = true;
            }
        }

        private void BeginPhaseShift()
        {
            PhaseIndex++;
            PhaseChanges++;
            BossPhaseDef ph = CurrentPhaseDef();
            int segs = ph != null && ph.segments > 0 ? ph.segments : Def.segments;
            if (GemEaseActive && Def.gemEaseSegments > 0f) segs = (int)Def.gemEaseSegments;
            MaxSegments = Math.Max(1, segs);
            HitsPerSegment = Math.Max(1, ph != null && ph.hitsPerSegment > 0 ? ph.hitsPerSegment : Def.hitsPerSegment);
            Segments = MaxSegments;
            SegmentHits = 0;
            ClearAttacks();
            Pattern = null;
            PatternPhase = "shift";
            float wait = Def.phaseShiftSeconds > 0f ? Def.phaseShiftSeconds : 1.1f;
            AttackTimer = Math.Max(0.2f, wait);
            PhaseShiftTimer = AttackTimer;
            Targetable = false;
            NextPatternIndex = 0;
            X = Clamp(Def.bossHomeX, Def.arenaLeft, Def.arenaRight - W);
            Y = Def.arenaFloorY - H;
        }

        private void UpdateAttackTimeline(float dt, SliceSimulation sim)
        {
            if (PatternPhase == "charge") return;
            AttackTimer -= dt;
            if (AttackTimer > 0f) return;
            AttackTimer = 0f;

            if (PatternPhase == "gap")
            {
                BeginPattern(sim);
            }
            else if (PatternPhase == "tell")
            {
                ExecutePattern(sim);
            }
            else if (PatternPhase == "recover")
            {
                PatternPhase = "gap";
                AttackTimer = PatternGap();
                Pattern = null;
            }
        }

        private void BeginPattern(SliceSimulation sim)
        {
            BossPhaseDef ph = CurrentPhaseDef();
            string[] order = ph != null && ph.attackOrder != null && ph.attackOrder.Length > 0 ? ph.attackOrder : (Def.attackOrder ?? new string[0]);
            if (order.Length == 0)
            {
                PatternPhase = "gap";
                AttackTimer = PatternGap();
                return;
            }
            string name = order[NextPatternIndex % order.Length];
            NextPatternIndex = (NextPatternIndex + 1) % order.Length;
            BossPatternDef raw = FindPattern(name);
            if (raw == null)
            {
                PatternPhase = "gap";
                AttackTimer = PatternGap();
                return;
            }
            BossPatternDef p = Paced(raw);
            Pattern = name;
            PatternPhase = "tell";
            AttackTimer = p.tellSeconds;
            TellFlash = p.tellSeconds;
            Vx = 0f;
            ChargeActive = false;
            Retreating = false;
            Facing = sim.Player.CenterX >= CenterX ? 1 : -1;
        }

        private void ExecutePattern(SliceSimulation sim)
        {
            BossPatternDef raw = FindPattern(Pattern);
            if (raw == null)
            {
                PatternPhase = "recover";
                AttackTimer = PatternGap();
                return;
            }
            BossPatternDef p = Paced(raw);
            int count;
            PatternsExecuted.TryGetValue(Pattern, out count);
            PatternsExecuted[Pattern] = count + 1;

            if (p.type == "charge")
            {
                Facing = sim.Player.CenterX >= CenterX ? 1 : -1;
                Vx = Facing * p.speed;
                ChargeActive = true;
                Retreating = false;
                PatternPhase = "charge";
                AttackTimer = p.maxSeconds;
                return;
            }
            if (p.type == "spread")
            {
                SpawnSpread(p, sim.Player);
                FinishTimedAttack(p);
                return;
            }
            if (p.type == "ground-hazard")
            {
                SpawnGroundHazards(p, sim.Player);
                FinishTimedAttack(p);
                return;
            }
            if (p.type == "icicles")
            {
                SpawnIcicles(p, sim.Player);
                FinishTimedAttack(p);
                return;
            }
            if (p.type == "sludge-wave")
            {
                SpawnSludgeWaves(p);
                FinishTimedAttack(p);
                return;
            }
            if (p.type == "saw")
            {
                SpawnSaws(p, sim.Player);
                FinishTimedAttack(p);
                return;
            }
            if (p.type == "sand-gust")
            {
                SpawnSandGusts(p);
                FinishTimedAttack(p);
                return;
            }
            if (p.type == "freeze-breath")
            {
                ChargeActive = false;
                PatternPhase = "breath";
                AttackTimer = p.breathSeconds > 0f ? p.breathSeconds : 0.8f;
                BreathTotal = AttackTimer;
                BreathFacing = Facing;
                SpawnIceWalls(p, sim.Player);
                return;
            }
            FinishTimedAttack(p);
        }

        private void FinishTimedAttack(BossPatternDef p)
        {
            ChargeActive = false;
            PatternPhase = "recover";
            AttackTimer = p.recoverSeconds;
        }

        private void FinishCharge()
        {
            BossPatternDef p = Paced(FindPattern(Pattern));
            float returnSpeed = p != null ? p.returnSpeed : 360f;
            float homeX = Def.bossHomeX;
            Vx = Math.Abs(homeX - X) > 0.5f ? Math.Sign(homeX - X) * returnSpeed : 0f;
            ChargeActive = false;
            Retreating = Math.Abs(Vx) > 0f;
            PatternPhase = "recover";
            AttackTimer = p != null ? p.recoverSeconds : 0.55f;
        }

        private void SpawnSpread(BossPatternDef p, PlayerState player)
        {
            float cx = CenterX;
            float cy = CenterY - 2f;
            float tx = player.CenterX;
            float ty = player.y + player.h / 2f;
            float baseAngle = (float)Math.Atan2(ty - cy, tx - cx);
            int count = Math.Max(1, p.projectileCount);
            float spread = p.spreadDegrees * (float)Math.PI / 180f;
            float pw = p.width > 0f ? p.width : 8f;
            float ph = p.height > 0f ? p.height : 8f;
            for (int i = 0; i < count; i++)
            {
                float t = count > 1 ? (i / (float)(count - 1) - 0.5f) : 0f;
                float angle = baseAngle + t * spread;
                float dx = (float)Math.Cos(angle);
                float dy = (float)Math.Sin(angle);
                Projectiles.Add(new BossProjectile
                {
                    x = cx - pw / 2f + dx * (W / 2f - 6f),
                    y = cy - ph / 2f + dy * (H / 2f - 6f),
                    w = pw,
                    h = ph,
                    vx = dx * p.speed,
                    vy = dy * p.speed,
                    damage = p.damage,
                    age = 0f,
                    life = p.lifetimeSeconds,
                    style = p.style ?? ""
                });
            }
        }

        private void SpawnGroundHazards(BossPatternDef p, PlayerState player)
        {
            int count = Math.Max(1, p.count);
            float hw = p.width > 0f ? p.width : 22f;
            float hh = p.height > 0f ? p.height : 48f;
            float spacing = p.spacing;
            float minCx = Def.arenaLeft + hw / 2f;
            float maxCx = Def.arenaRight - hw / 2f;
            float baseCx = Clamp(player.CenterX, minCx, maxCx);
            for (int i = 0; i < count; i++)
            {
                float offset = (i - (count - 1) / 2f) * spacing;
                float cx = Clamp(baseCx + offset, minCx, maxCx);
                Hazards.Add(new BossHazard
                {
                    kind = string.IsNullOrEmpty(p.kind) ? "zone" : p.kind,
                    x = cx - hw / 2f,
                    y = Def.arenaFloorY - hh,
                    w = hw,
                    h = hh,
                    warnTimer = p.warnSeconds,
                    activeSeconds = p.activeSeconds,
                    damage = p.damage
                });
            }
        }

        // Miasma Mecha / Rift Warden: toxic sludge waves roll in along the floor
        // from both arena edges.
        private void SpawnSludgeWaves(BossPatternDef p)
        {
            int count = Math.Max(1, p.count);
            float w = p.width > 0f ? p.width : 28f;
            float h = p.height > 0f ? p.height : 22f;
            float speed = p.speed > 0f ? p.speed : 135f;
            float life = p.lifeSeconds > 0f ? p.lifeSeconds : 5f;
            for (int i = 0; i < count; i++)
            {
                bool fromLeft = i % 2 == 0;
                Hazards.Add(new BossHazard
                {
                    kind = "wave",
                    state = "active",
                    x = fromLeft ? Def.arenaLeft : Def.arenaRight - w,
                    y = Def.arenaFloorY - h,
                    w = w, h = h,
                    vx = fromLeft ? speed : -speed,
                    damage = p.damage,
                    age = 0f,
                    life = life
                });
            }
        }

        // Miasma Mecha: spinning saw blades fan out from the boss and bounce.
        private void SpawnSaws(BossPatternDef p, PlayerState player)
        {
            float cx = CenterX;
            float cy = CenterY - 2f;
            int count = Math.Max(1, p.count);
            float size = p.size > 0f ? p.size : 20f;
            float speed = p.speed > 0f ? p.speed : 120f;
            float spread = p.spreadDegrees * (float)Math.PI / 180f;
            float tx = player != null ? player.CenterX : cx;
            float ty = player != null ? player.y + player.h / 2f : cy + 10f;
            float baseAngle = (float)Math.Atan2(ty - cy, tx - cx);
            for (int i = 0; i < count; i++)
            {
                float t = count > 1 ? (i / (float)(count - 1) - 0.5f) : 0f;
                float angle = baseAngle + t * spread;
                float dx = (float)Math.Cos(angle);
                float dy = (float)Math.Sin(angle);
                Projectiles.Add(new BossProjectile
                {
                    style = "saw",
                    x = Math.Max(Def.arenaLeft + 4f, Math.Min(Def.arenaRight - size - 4f, cx - size / 2f + dx * (W / 2f))),
                    y = Math.Max(20f, Math.Min(Def.arenaFloorY - size - 2f, cy - size / 2f + dy * (H / 2f))),
                    w = size, h = size,
                    vx = dx * speed,
                    vy = dy * speed,
                    damage = p.damage,
                    age = 0f,
                    life = p.lifetimeSeconds,
                    bounces = p.bounces
                });
            }
        }

        // Final boss: sand gusts roll along the floor and push the player.
        private void SpawnSandGusts(BossPatternDef p)
        {
            int count = Math.Max(1, p.count);
            float w = p.width > 0f ? p.width : 34f;
            float h = p.height > 0f ? p.height : 56f;
            float speed = p.speed > 0f ? p.speed : 150f;
            float life = p.lifeSeconds > 0f ? p.lifeSeconds : (Def.arenaRight - Def.arenaLeft) / Math.Max(1f, speed) + 0.5f;
            for (int i = 0; i < count; i++)
            {
                bool fromLeft = i % 2 == 0;
                Hazards.Add(new BossHazard
                {
                    kind = "gust",
                    state = "active",
                    x = fromLeft ? Def.arenaLeft : Def.arenaRight - w,
                    y = Def.arenaFloorY - h,
                    w = w, h = h,
                    vx = fromLeft ? speed : -speed,
                    push = p.push > 0f ? p.push : 90f,
                    damage = p.damage,
                    age = 0f,
                    life = life
                });
            }
        }

        // Falling icicles (Glacier Mammoth): warn at the ceiling, drop, shatter.
        private void SpawnIcicles(BossPatternDef p, PlayerState player)
        {
            int count = Math.Max(1, p.count);
            float w = p.width > 0f ? p.width : 10f;
            float h = p.height > 0f ? p.height : 22f;
            float spacing = p.spacing > 0f ? p.spacing : 46f;
            float minCx = Def.arenaLeft + w / 2f + 8f;
            float maxCx = Def.arenaRight - w / 2f - 8f;
            float baseCx = Clamp(player != null ? player.CenterX : (Def.arenaLeft + Def.arenaRight) / 2f, minCx, maxCx);
            float warn = p.warnSeconds > 0f ? p.warnSeconds : 0.4f;
            float fallSpeed = p.fallSpeed > 0f ? p.fallSpeed : 240f;
            for (int i = 0; i < count; i++)
            {
                float offset = (i - (count - 1) / 2f) * spacing;
                float cx = Clamp(baseCx + offset, minCx, maxCx);
                Hazards.Add(new BossHazard
                {
                    kind = "icicle",
                    state = "warn",
                    x = cx - w / 2f,
                    y = p.topY,
                    w = w,
                    h = h,
                    warnTimer = warn,
                    warnSeconds = warn,
                    fallSpeed = fallSpeed,
                    floorY = Def.arenaFloorY,
                    damage = p.damage
                });
            }
        }

        // Freeze breath leaves short-lived ice walls on the arena floor.
        private void SpawnIceWalls(BossPatternDef p, PlayerState player)
        {
            int count = p.wallCount;
            if (count <= 0) return;
            float w = p.wallWidth > 0f ? p.wallWidth : 16f;
            float h = p.wallHeight > 0f ? p.wallHeight : 48f;
            float inset = p.wallInset > 0f ? p.wallInset : 86f;
            float duration = p.wallSeconds > 0f ? p.wallSeconds : 6f;
            float span = Def.arenaRight - Def.arenaLeft - inset * 2f - w;
            for (int i = 0; i < count; i++)
            {
                float t = count == 1 ? 0.5f : i / (float)(count - 1);
                float x = (float)Math.Round(Def.arenaLeft + inset + span * t);
                Aabb box = new Aabb { x = x, y = Def.arenaFloorY - h, w = w, h = h };
                if (player != null && Aabb.Overlaps(player.BodyBox(), box)) continue;
                if (Aabb.Overlaps(Box(), box)) continue;
                bool tooClose = false;
                for (int k = 0; k < IceWalls.Count; k++)
                {
                    if (Math.Abs(IceWalls[k].x - x) < w + 8f) { tooClose = true; break; }
                }
                if (tooClose) continue;
                IceWalls.Add(new BossIceWall
                {
                    x = x, y = box.y, w = w, h = h,
                    timer = duration, flash = 0.35f
                });
            }
        }

        private void UpdateIceWalls(float dt)
        {
            for (int i = IceWalls.Count - 1; i >= 0; i--)
            {
                BossIceWall wall = IceWalls[i];
                wall.timer -= dt;
                wall.flash = Math.Max(0f, wall.flash - dt);
                if (wall.timer <= 0f) IceWalls.RemoveAt(i);
            }
        }

        // Rectangle in front of the mammoth where the freeze breath blows.
        public Aabb BreathBox()
        {
            if (PatternPhase != "breath") return new Aabb();
            BossPatternDef p = FindPattern(Pattern);
            if (p == null) return new Aabb();
            float range = p.rangeX > 0f ? p.rangeX : 200f;
            float h = p.height > 0f ? p.height : 54f;
            int dir = BreathFacing;
            if (dir >= 0)
            {
                float x1 = X + W;
                float x2 = Math.Min(Def.arenaRight, x1 + range);
                return new Aabb { x = x1, y = Def.arenaFloorY - h, w = Math.Max(0f, x2 - x1), h = h };
            }
            float left = Math.Max(Def.arenaLeft, X - range);
            return new Aabb { x = left, y = Def.arenaFloorY - h, w = Math.Max(0f, X - left), h = h };
        }

        private void UpdateBreath(float dt, SliceSimulation sim)
        {
            BossPatternDef p = FindPattern(Pattern);
            AttackTimer = Math.Max(0f, AttackTimer - dt);
            if (p != null && sim.Player != null && sim.Player.health > 0f)
            {
                Aabb box = BreathBox();
                if (box.w > 0f && Aabb.Overlaps(sim.Player.BodyBox(), box))
                {
                    sim.Player.TakeHit(p.damage > 0f ? p.damage : 8f, CenterX);
                    sim.Player.slowTimer = Math.Max(sim.Player.slowTimer, p.slowSeconds > 0f ? p.slowSeconds : 2f);
                    sim.Player.slowFactor = Math.Min(sim.Player.slowFactor, p.slowFactor > 0f ? p.slowFactor : 0.55f);
                }
            }
            if (AttackTimer <= 0f)
            {
                PatternPhase = "recover";
                AttackTimer = p != null ? p.recoverSeconds : 0.6f;
            }
        }

        private void UpdateMovement(float dt)
        {
            float minX = Def.arenaLeft;
            float maxX = Def.arenaRight - W;
            if (PatternPhase == "charge")
            {
                AttackTimer -= dt;
                X += Vx * dt;
                bool hitEdge = false;
                if (X <= minX) { X = minX; hitEdge = true; }
                else if (X >= maxX) { X = maxX; hitEdge = true; }
                if (hitEdge || AttackTimer <= 0f)
                {
                    AttackTimer = 0f;
                    FinishCharge();
                }
            }
            else if (Retreating)
            {
                float homeX = Clamp(Def.bossHomeX, minX, maxX);
                X += Vx * dt;
                if ((Vx > 0f && X >= homeX) || (Vx < 0f && X <= homeX))
                {
                    X = homeX;
                    Vx = 0f;
                    Retreating = false;
                }
                X = Clamp(X, minX, maxX);
            }
            else
            {
                X = Clamp(X, minX, maxX);
            }
            Y = Def.arenaFloorY - H;
        }

        private void UpdateProjectiles(float dt, SliceSimulation sim)
        {
            LevelGrid grid;
            sim.GridById.TryGetValue(Def.arenaRoom, out grid);
            for (int i = Projectiles.Count - 1; i >= 0; i--)
            {
                BossProjectile shot = Projectiles[i];
                shot.age += dt;
                shot.x += shot.vx * dt;
                shot.y += shot.vy * dt;
                bool remove = shot.age >= shot.life || shot.x + shot.w < 0f || shot.x > 480f ||
                              shot.y + shot.h < 0f || shot.y > 272f;
                if (!remove && shot.style == "saw")
                {
                    const float top = 16f;
                    bool hitBound = false;
                    if (shot.x < Def.arenaLeft) { shot.x = Def.arenaLeft; shot.vx = Math.Abs(shot.vx); hitBound = true; }
                    else if (shot.x + shot.w > Def.arenaRight) { shot.x = Def.arenaRight - shot.w; shot.vx = -Math.Abs(shot.vx); hitBound = true; }
                    if (shot.y < top) { shot.y = top; shot.vy = Math.Abs(shot.vy); hitBound = true; }
                    else if (shot.y + shot.h > Def.arenaFloorY) { shot.y = Def.arenaFloorY - shot.h; shot.vy = -Math.Abs(shot.vy); hitBound = true; }
                    if (hitBound)
                    {
                        shot.bounces--;
                        if (shot.bounces < 0) remove = true;
                    }
                }
                else if (!remove)
                {
                    if (!DoorOpen && Aabb.Overlaps(shot.Box(), DoorBox())) remove = true;
                    if (!remove && grid != null && HitsSolid(grid, shot.Box())) remove = true;
                }
                if (!remove && sim.Shield.active &&
                    Aabb.Overlaps(shot.Box(), sim.Shield.Box(sim.Player)))
                {
                    sim.Shield.AbsorbHit();
                    remove = true;
                }
                else if (!remove && Aabb.Overlaps(shot.Box(), sim.Player.BodyBox()))
                {
                    sim.Player.TakeHit(shot.damage, shot.x + shot.w / 2f);
                    remove = true;
                }
                if (remove) Projectiles.RemoveAt(i);
            }
        }

        private void UpdateHazards(float dt, SliceSimulation sim)
        {
            for (int i = Hazards.Count - 1; i >= 0; i--)
            {
                BossHazard haz = Hazards[i];
                if (haz.kind == "gust")
                {
                    haz.age += dt;
                    haz.x += haz.vx * dt;
                    if (sim.Player.health > 0f && Aabb.Overlaps(sim.Player.BodyBox(), haz.Box()))
                    {
                        sim.Player.NudgeX(Math.Sign(haz.vx) * haz.push * dt);
                        sim.Player.TakeHit(haz.damage, haz.x + haz.w / 2f);
                    }
                    if (haz.age >= haz.life || haz.x + haz.w <= Def.arenaLeft || haz.x >= Def.arenaRight)
                    {
                        Hazards.RemoveAt(i);
                    }
                    continue;
                }
                if (haz.kind == "wave")
                {
                    haz.age += dt;
                    haz.x += haz.vx * dt;
                    if (sim.Player.health > 0f && Aabb.Overlaps(sim.Player.BodyBox(), haz.Box()))
                    {
                        sim.Player.TakeHit(haz.damage, haz.x + haz.w / 2f);
                    }
                    if (haz.age >= haz.life || haz.x + haz.w <= Def.arenaLeft || haz.x >= Def.arenaRight)
                    {
                        Hazards.RemoveAt(i);
                    }
                    continue;
                }
                if (haz.kind == "icicle")
                {
                    if (haz.state == "warn")
                    {
                        haz.warnTimer = Math.Max(0f, haz.warnTimer - dt);
                        if (haz.warnTimer <= 0f) haz.state = "fall";
                    }
                    else if (haz.state == "fall")
                    {
                        haz.y += haz.fallSpeed * dt;
                        if (haz.y + haz.h >= haz.floorY)
                        {
                            haz.y = haz.floorY - haz.h;
                            haz.state = "shatter";
                            haz.shatterTimer = 0.18f;
                        }
                        if (sim.Player.health > 0f && Aabb.Overlaps(sim.Player.BodyBox(), haz.Box()))
                        {
                            sim.Player.TakeHit(haz.damage, haz.x + haz.w / 2f);
                        }
                    }
                    else if (haz.state == "shatter")
                    {
                        haz.shatterTimer -= dt;
                        if (haz.shatterTimer <= 0f) Hazards.RemoveAt(i);
                    }
                    continue;
                }
                if (haz.state == "warn")
                {
                    haz.warnTimer = Math.Max(0f, haz.warnTimer - dt);
                    if (haz.warnTimer <= 0f)
                    {
                        haz.state = "active";
                        haz.activeTimer = haz.activeSeconds;
                    }
                }
                if (haz.state == "active")
                {
                    if (sim.Player.health > 0f &&
                        Aabb.Overlaps(sim.Player.BodyBox(), haz.Box()))
                    {
                        sim.Player.TakeHit(haz.damage, haz.x + haz.w / 2f);
                    }
                    haz.activeTimer -= dt;
                    if (haz.activeTimer <= 0f) Hazards.RemoveAt(i);
                }
            }
        }

        private void ApplyContact(SliceSimulation sim)
        {
            if (sim.Player.health <= 0f) return;
            if (!Aabb.Overlaps(sim.Player.BodyBox(), Box())) return;
            BossPatternDef p = FindPattern(Pattern);
            float damage = ChargeActive && p != null && p.contactDamage > 0f ? p.contactDamage : Def.contactDamage;
            sim.Player.TakeHit(damage, CenterX);
        }

        private static bool HitsSolid(LevelGrid grid, Aabb box)
        {
            int t = grid.TileSize;
            int c1 = (int)Math.Floor(box.x / t);
            int c2 = (int)Math.Floor((box.x + box.w - 0.001f) / t);
            int r1 = (int)Math.Floor(box.y / t);
            int r2 = (int)Math.Floor((box.y + box.h - 0.001f) / t);
            for (int r = r1; r <= r2; r++)
            {
                for (int c = c1; c <= c2; c++)
                {
                    if (grid.IsSolid(c, r)) return true;
                }
            }
            return false;
        }

        private void StartDefeat(SliceSimulation sim)
        {
            Targetable = false;
            Defeated = true;
            Segments = 0;
            SegmentHits = 0;
            ChargeActive = false;
            Retreating = false;
            Vx = 0f;
            X = Clamp(X, Def.arenaLeft, Def.arenaRight - W);
            Y = Def.arenaFloorY - H;
            Phase = "defeat";
            PhaseTimer = Def.defeatSeconds;
            PhaseShiftTimer = 0f;
            ClearAttacks();
            Pattern = null;
            PatternPhase = "idle";
            AttackTimer = 0f;
            Defeats++;
            UnlockedSister = Def.unlockSister ?? "";
            sim.Sounds.Add("bossHit");
            sim.Sounds.Add("bossDefeat");
        }

        private void LeaveRoom(SliceSimulation sim)
        {
            InRoom = false;
            Phase = "idle";
            PhaseTimer = 0f;
            ClearAttacks();
            Pattern = null;
            PatternPhase = "idle";
            AttackTimer = 0f;
            float feetY = Def.returnY + sim.Player.standH;
            sim.Teleport(Def.entryRoom, Def.returnX, feetY);
        }

        public void AbortFight()
        {
            if (!InRoom) return;
            InRoom = false;
            Phase = "idle";
            PhaseTimer = 0f;
            ClearAttacks();
            Pattern = null;
            PatternPhase = "idle";
            AttackTimer = 0f;
            DoorOpenFlash = 0f;
            if (!Defeated) ResetBoss();
        }

        private static float Clamp(float value, float min, float max)
        {
            return value < min ? min : (value > max ? max : value);
        }
    }
}
