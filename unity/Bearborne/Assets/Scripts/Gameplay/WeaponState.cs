using System;
using System.Collections.Generic;

namespace Bearborne
{
    public struct Aim
    {
        public float dx;
        public float dy;
        public float ax;
        public float ay;
        public string suffix;
    }

    public class Shot
    {
        public int id;
        public int level;
        public string suffix;
        public float dx;
        public float dy;
        public float ax;
        public float ay;
        public float x;
        public float y;
        public float w;
        public float h;
        public float vx;
        public float vy;
        public float damage;
        public float age;
        public float life;
        public string weaponId;
        public string characterId = "kanu";
        public string powerKey = "lightning";
        public string shape = "bolt";
    }

    public class GroundFire
    {
        public int id;
        public float x, y, w, h, age, life, tickTimer, tickSeconds, damage;
        public string ownerId;
        public string powerKey;
    }

    public class ImpactBurst
    {
        public int id;
        public string type = "vines";
        public float x, y, age, life, radius;
        public string ownerId;
        public string powerKey;
    }

    public struct PendingShot
    {
        public int level;
        public Aim aim;
    }

    // Shared power weapon state, ported from src/combat/weapon.js.
    // Energy is one total from 0 to 60; each segment is one full 20-energy bar.
    public class WeaponState
    {
        private readonly WeaponCfg cfg;
        private LevelGrid grid;
        private readonly float screenW;
        private readonly float screenH;
        private readonly int maxShots;
        private string shotWeaponId;
        private string shotCharacterId = "kanu";
        private string shotPowerKey = "lightning";
        private WeaponDef weaponDef;
        public string shotShape = "bolt";
        public string shootSound = "shootLightning";

        public readonly int barEnergy;
        public readonly int energySegments;
        public readonly int maxEnergy;
        public int energy;
        public readonly List<Shot> shots = new List<Shot>();
        public readonly List<GroundFire> groundFires = new List<GroundFire>();
        public readonly List<ImpactBurst> impactBursts = new List<ImpactBurst>();
        public readonly List<string> Events = new List<string>();
        public PendingShot? pending;
        public bool charging;
        public float chargeTime;
        public int chargeLevel;
        public float emptyFlash;
        public int fired;
        public int lastLaunchLevel = -1;
        private int nextId = 1;
        private int nextEffectId = 1;

        public WeaponState(SettingsData settings, LevelGrid grid, string weaponId = "spark-shot", WeaponDef weapon = null)
        {
            cfg = settings.weapon;
            this.grid = grid;
            shotWeaponId = string.IsNullOrEmpty(weaponId) ? "spark-shot" : weaponId;
            weaponDef = weapon;
            shotShape = weaponDef != null && !string.IsNullOrEmpty(weaponDef.shape) ? weaponDef.shape : "bolt";
            ApplyWeaponIdentity();
            screenW = settings.screen.width;
            screenH = settings.screen.height;
            barEnergy = (int)Math.Round(cfg.energyMax);
            energySegments = Math.Max(1, cfg.energySegments);
            maxEnergy = barEnergy * energySegments;
            maxShots = Math.Max(1, cfg.maxShots);
            Reset();
        }

        public void Reset()
        {
            energy = barEnergy;
            charging = false;
            chargeTime = 0f;
            chargeLevel = 0;
            pending = null;
            shots.Clear();
            groundFires.Clear();
            impactBursts.Clear();
            nextId = 1;
            nextEffectId = 1;
            fired = 0;
            emptyFlash = 0f;
            lastLaunchLevel = -1;
            Events.Clear();
        }

        public void SetGrid(LevelGrid newGrid)
        {
            if (newGrid != null) grid = newGrid;
        }

        private void ApplyWeaponIdentity()
        {
            shotCharacterId = weaponDef != null && !string.IsNullOrEmpty(weaponDef.owner) ? weaponDef.owner : "kanu";
            shotPowerKey = weaponDef != null && !string.IsNullOrEmpty(weaponDef.powerKey) ? weaponDef.powerKey : "lightning";
        }

        public void SetWeapon(string weaponId, WeaponDef weapon)
        {
            shotWeaponId = string.IsNullOrEmpty(weaponId) ? "spark-shot" : weaponId;
            weaponDef = weapon;
            shotShape = weaponDef != null && !string.IsNullOrEmpty(weaponDef.shape) ? weaponDef.shape : "bolt";
            ApplyWeaponIdentity();
        }

        // Shots live in the room that fired them. Keep energy and charge input
        // when the room changes, but drop old-room shots and pending fire.
        public void ClearShotsForRoomChange()
        {
            shots.Clear();
            pending = null;
            groundFires.Clear();
            impactBursts.Clear();
        }

        public int AddEnergy(int amount)
        {
            int before = energy;
            energy = Math.Min(maxEnergy, energy + Math.Max(0, amount));
            return energy - before;
        }

        public int CostFor(int level)
        {
            if (level >= 2) return cfg.costs.charge2;
            if (level == 1) return cfg.costs.charge1;
            return cfg.costs.normal;
        }

        public int ChargeLevelFor(float time)
        {
            if (time >= cfg.chargeSeconds.level2) return 2;
            if (time >= cfg.chargeSeconds.level1) return 1;
            return 0;
        }

        public int AffordableLevel(int requested)
        {
            for (int level = requested; level >= 0; level--)
            {
                if (energy >= CostFor(level)) return level;
            }
            return -1;
        }

        public Aim AimFromInput(PlayerState player, InputState input)
        {
            int axis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
            if (input.up && axis != 0)
            {
                const float diag = 0.70710678f;
                return new Aim { dx = axis * diag, dy = -diag, ax = axis, ay = -1f, suffix = "45" };
            }
            if (input.up)
            {
                return new Aim { dx = 0f, dy = -1f, ax = 0f, ay = -1f, suffix = "up" };
            }
            int dir = player.facing >= 0 ? 1 : -1;
            return new Aim { dx = dir, dy = 0f, ax = dir, ay = 0f, suffix = "forward" };
        }

        private void ShotStats(int level, out float w, out float h, out float speed, out float damage, out float life)
        {
            if (weaponDef != null)
            {
                if (level >= 2)
                {
                    w = weaponDef.hitboxes.charge2.width; h = weaponDef.hitboxes.charge2.height;
                    speed = weaponDef.speeds.charge2; damage = weaponDef.damage.charge2; life = weaponDef.lifetimes.charge2;
                }
                else if (level == 1)
                {
                    w = weaponDef.hitboxes.charge1.width; h = weaponDef.hitboxes.charge1.height;
                    speed = weaponDef.speeds.charge1; damage = weaponDef.damage.charge1; life = weaponDef.lifetimes.charge1;
                }
                else
                {
                    w = weaponDef.hitboxes.normal.width; h = weaponDef.hitboxes.normal.height;
                    speed = weaponDef.speeds.normal; damage = weaponDef.damage.normal; life = weaponDef.lifetimes.normal;
                }
                return;
            }
            if (level >= 2)
            {
                w = cfg.hitboxes.charge2.width;
                h = cfg.hitboxes.charge2.height;
                speed = cfg.speeds.charge2;
                damage = cfg.damage.charge2;
                life = cfg.lifetimes.charge2;
            }
            else if (level == 1)
            {
                w = cfg.hitboxes.charge1.width;
                h = cfg.hitboxes.charge1.height;
                speed = cfg.speeds.charge1;
                damage = cfg.damage.charge1;
                life = cfg.lifetimes.charge1;
            }
            else
            {
                w = cfg.hitboxes.normal.width;
                h = cfg.hitboxes.normal.height;
                speed = cfg.speeds.normal;
                damage = cfg.damage.normal;
                life = cfg.lifetimes.normal;
            }
        }

        public bool Launch(int level, Aim aim, PlayerState player)
        {
            int cost = CostFor(level);
            if (energy < cost) return false;

            float w, h, speed, damage, life;
            ShotStats(level, out w, out h, out speed, out damage, out life);

            float cx;
            float cy;
            if (aim.suffix == "up")
            {
                cx = player.CenterX;
                cy = player.y - 2f;
            }
            else if (aim.suffix == "45")
            {
                cx = player.CenterX + aim.ax * (player.w / 2f + 2f);
                cy = player.y + 1f;
            }
            else
            {
                cx = player.CenterX + aim.ax * (player.w / 2f + 3f);
                cy = player.y + 12f;
            }

            energy -= cost;
            shots.Add(new Shot
            {
                id = nextId++,
                level = level,
                suffix = aim.suffix,
                dx = aim.dx,
                dy = aim.dy,
                ax = aim.ax,
                ay = aim.ay,
                x = cx - w / 2f,
                y = cy - h / 2f,
                w = w,
                h = h,
                vx = aim.dx * speed,
                vy = aim.dy * speed,
                damage = damage,
                age = 0f,
                life = life,
                weaponId = shotWeaponId,
                characterId = shotCharacterId,
                powerKey = shotPowerKey,
                shape = shotShape
            });
            fired++;
            lastLaunchLevel = level;
            Events.Add(string.IsNullOrEmpty(shootSound) ? "shootLightning" : shootSound);
            player.StartShootPose(aim.suffix, cfg.poseSeconds);
            return true;
        }

        public bool RequestShot(int requestedLevel, Aim aim, PlayerState player)
        {
            int level = AffordableLevel(requestedLevel);
            if (level < 0)
            {
                emptyFlash = 0.25f;
                return false;
            }
            if (shots.Count < maxShots)
            {
                return Launch(level, aim, player);
            }
            pending = new PendingShot { level = level, aim = aim };
            return false;
        }

        public void Update(float dt, InputState input, PlayerState player, List<TargetState> targets,
            List<EnemyState> enemies = null, string roomId = null)
        {
            emptyFlash = Math.Max(0f, emptyFlash - dt);
            UpdateShots(dt, targets, enemies, roomId);
            UpdateEffects(dt, targets, enemies, roomId);

            if (pending.HasValue && shots.Count < maxShots)
            {
                PendingShot request = pending.Value;
                pending = null;
                int level = AffordableLevel(request.level);
                if (level >= 0) Launch(level, request.aim, player);
                else emptyFlash = 0.25f;
            }

            bool canShoot = !player.rolling && !player.onLadder && player.hurtStunTimer <= 0f && player.health > 0f;
            if (!canShoot)
            {
                charging = false;
                chargeTime = 0f;
                chargeLevel = 0;
                return;
            }

            if (input.shootPressed)
            {
                if (energy >= CostFor(0))
                {
                    charging = true;
                    chargeTime = 0f;
                }
                else
                {
                    charging = false;
                    chargeTime = 0f;
                    emptyFlash = 0.25f;
                }
            }

            if (charging)
            {
                if (input.shoot)
                {
                    chargeTime += dt;
                }
                else
                {
                    int level = ChargeLevelFor(chargeTime);
                    Aim aim = AimFromInput(player, input);
                    charging = false;
                    chargeTime = 0f;
                    chargeLevel = 0;
                    RequestShot(level, aim, player);
                    return;
                }
            }

            chargeLevel = charging ? ChargeLevelFor(chargeTime) : 0;
        }

        private void UpdateShots(float dt, List<TargetState> targets, List<EnemyState> enemies, string roomId)
        {
            for (int i = shots.Count - 1; i >= 0; i--)
            {
                Shot shot = shots[i];
                shot.age += dt;
                shot.x += shot.vx * dt;
                shot.y += shot.vy * dt;

                bool remove = false;
                string impact = null;
                if (shot.age >= shot.life)
                {
                    remove = true;
                    impact = "expire";
                }
                else if (HitsSolid(shot))
                {
                    remove = true;
                    impact = "solid";
                }
                else
                {
                    for (int t = 0; t < targets.Count; t++)
                    {
                        TargetState target = targets[t];
                        if (!target.active) continue;
                        if (!Aabb.Overlaps(shot.x, shot.y, shot.w, shot.h, target.x, target.y, target.w, target.h)) continue;
                        target.TakeDamage(shot.damage);
                        ApplyHitEffect(shot, target);
                        Events.Add("shotHit");
                        remove = true;
                        impact = "hit";
                        break;
                    }
                    if (!remove && enemies != null)
                    {
                        for (int e = 0; e < enemies.Count; e++)
                        {
                            EnemyState enemy = enemies[e];
                            if (!enemy.Active) continue;
                            if (roomId != null && enemy.RoomId != roomId) continue;
                            Aabb box = enemy.HurtBox();
                            if (!Aabb.Overlaps(shot.x, shot.y, shot.w, shot.h, box.x, box.y, box.w, box.h)) continue;
                            bool wasDefeated = enemy.Defeated;
                            enemy.TakeDamage(shot.damage);
                            ApplyHitEffect(shot, enemy);
                            Events.Add(enemy.Defeated && !wasDefeated ? "enemyDefeat" : "shotHit");
                            remove = true;
                            impact = "hit";
                            break;
                        }
                    }
                }

                if (!remove)
                {
                    if (shot.x + shot.w < -24f || shot.x > screenW + 24f ||
                        shot.y + shot.h < -24f || shot.y > screenH + 24f)
                    {
                        remove = true;
                        impact = "offscreen";
                    }
                }

                if (remove)
                {
                    if (impact != "offscreen") OnShotRemoved(shot, impact);
                    shots.RemoveAt(i);
                }
            }
        }

        private WeaponEffectDef HitEffectFor(Shot shot)
        {
            if (weaponDef == null || weaponDef.effects == null) return null;
            if (shot.level >= 2) return weaponDef.effects.charge2;
            if (shot.level == 1) return weaponDef.effects.charge1;
            return weaponDef.effects.normal;
        }

        private void ApplyHitEffect(Shot shot, TargetState target)
        {
            WeaponEffectDef effect = HitEffectFor(shot);
            if (effect != null) target.ApplyStatusEffect(effect, "weapon");
        }

        private void ApplyHitEffect(Shot shot, EnemyState enemy)
        {
            WeaponEffectDef effect = HitEffectFor(shot);
            if (effect != null) enemy.ApplyStatusEffect(effect, "weapon");
        }

        // Cinder leaves a short fire on the ground. Posey and Lumi leave a small
        // impact burst in their power's look.
        public void OnShotRemoved(Shot shot, string impact)
        {
            if (shot == null) return;
            FirePatchDef fp = weaponDef != null ? weaponDef.firePatch : null;
            if (fp != null && fp.enabled)
            {
                float cx = shot.x + shot.w / 2f;
                float T = grid.TileSize;
                int col = (int)Math.Floor(cx / T);
                int startRow = (int)Math.Floor((shot.y + shot.h - 0.01f) / T);
                float fireY = shot.y + shot.h - fp.height;
                int lastRow = Math.Min(grid.Rows - 1, startRow + 5);
                for (int r = startRow; r <= lastRow; r++)
                {
                    if (grid.IsSolid(col, r))
                    {
                        fireY = r * T - fp.height;
                        break;
                    }
                }
                groundFires.Add(new GroundFire
                {
                    id = nextEffectId++,
                    x = cx - fp.width / 2f,
                    y = fireY,
                    w = fp.width,
                    h = fp.height,
                    age = 0f,
                    life = fp.seconds,
                    tickTimer = fp.tickSeconds,
                    tickSeconds = fp.tickSeconds,
                    damage = fp.damage,
                    ownerId = shot.characterId,
                    powerKey = shot.powerKey
                });
            }

            VineBurstDef vb = weaponDef != null ? weaponDef.vineBurst : null;
            if ((vb != null && vb.enabled) || shot.shape == "crystal")
            {
                impactBursts.Add(new ImpactBurst
                {
                    id = nextEffectId++,
                    type = shot.shape == "crystal" ? "ice" : "vines",
                    x = shot.x + shot.w / 2f,
                    y = shot.y + shot.h / 2f,
                    age = 0f,
                    life = vb != null && vb.seconds > 0f ? vb.seconds : 0.35f,
                    radius = vb != null && vb.radius > 0f ? vb.radius : 14f + shot.level * 4f,
                    ownerId = shot.characterId,
                    powerKey = shot.powerKey
                });
            }
        }

        private void UpdateEffects(float dt, List<TargetState> targets, List<EnemyState> enemies, string roomId)
        {
            for (int i = groundFires.Count - 1; i >= 0; i--)
            {
                GroundFire fire = groundFires[i];
                fire.age += dt;
                fire.tickTimer -= dt;
                int guard = 0;
                while (fire.tickTimer <= 0f && guard < 4)
                {
                    fire.tickTimer += fire.tickSeconds > 0f ? fire.tickSeconds : 0.3f;
                    guard++;
                    if (targets != null)
                    {
                        for (int t = 0; t < targets.Count; t++)
                        {
                            TargetState target = targets[t];
                            if (!target.active) continue;
                            if (!Aabb.Overlaps(fire.x, fire.y, fire.w, fire.h, target.x, target.y, target.w, target.h)) continue;
                            target.TakeDamage(fire.damage);
                            target.hitFlashTimer = Math.Max(target.hitFlashTimer, 0.06f);
                        }
                    }
                    if (enemies != null)
                    {
                        for (int e = 0; e < enemies.Count; e++)
                        {
                            EnemyState enemy = enemies[e];
                            if (!enemy.Active) continue;
                            if (roomId != null && enemy.RoomId != roomId) continue;
                            Aabb box = enemy.Box();
                            if (!Aabb.Overlaps(fire.x, fire.y, fire.w, fire.h, box.x, box.y, box.w, box.h)) continue;
                            enemy.TakeDamage(fire.damage);
                            enemy.HitFlashTimer = Math.Max(enemy.HitFlashTimer, 0.06f);
                        }
                    }
                }
                if (fire.age >= fire.life) groundFires.RemoveAt(i);
            }
            for (int i = impactBursts.Count - 1; i >= 0; i--)
            {
                ImpactBurst burst = impactBursts[i];
                burst.age += dt;
                if (burst.age >= burst.life) impactBursts.RemoveAt(i);
            }
        }

        private bool HitsSolid(Shot shot)
        {
            float T = grid.TileSize;
            int c1 = (int)Math.Floor(shot.x / T);
            int c2 = (int)Math.Floor((shot.x + shot.w - 0.001f) / T);
            int r1 = (int)Math.Floor(shot.y / T);
            int r2 = (int)Math.Floor((shot.y + shot.h - 0.001f) / T);
            for (int r = r1; r <= r2; r++)
            {
                for (int c = c1; c <= c2; c++)
                {
                    if (grid.IsSolid(c, r)) return true;
                }
            }
            return false;
        }
    }
}
