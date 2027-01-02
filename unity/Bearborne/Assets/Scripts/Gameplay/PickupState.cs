using System;

namespace Bearborne
{
    // A pickup is consumed only when it can do something, as in src/world/pickups.js.
    // Level pickups are rainbow gems and extra lives; the slice also keeps the
    // practice weapon pickup in Dune Gate. Defeated enemies and bosses can add
    // transient health, weapon and large supply drops.
    public class PickupState
    {
        private readonly PickupsCfg cfg;
        public readonly string id;
        public readonly string roomId;
        public readonly string kind;
        public readonly string gemId;
        public readonly float spawnX;
        public readonly float spawnFeetY;
        public readonly float w;
        public readonly float h;
        public readonly bool transient;
        public float x;
        public float y;
        public bool active = true;

        public PickupState(PickupDef def, PickupsCfg cfg)
            : this(def.id, string.IsNullOrEmpty(def.room) ? "r0" : def.room,
                string.IsNullOrEmpty(def.kind) ? "weapon" : def.kind, def.gemId ?? string.Empty,
                def.x, def.feetY, 0f, 0f, false, cfg)
        {
        }

        public PickupState(string id, string roomId, string kind, string gemId,
            float spawnX, float spawnFeetY, float w, float h, bool transient, PickupsCfg cfg)
        {
            this.cfg = cfg ?? new PickupsCfg();
            this.id = id ?? string.Empty;
            this.roomId = string.IsNullOrEmpty(roomId) ? "r0" : roomId;
            this.kind = string.IsNullOrEmpty(kind) ? "weapon" : kind;
            this.gemId = gemId ?? string.Empty;
            this.spawnX = spawnX;
            this.spawnFeetY = spawnFeetY;
            this.transient = transient;
            if (w > 0f && h > 0f)
            {
                this.w = w;
                this.h = h;
            }
            else if (this.kind == "gem")
            {
                this.w = this.cfg.gemWidth;
                this.h = this.cfg.gemHeight;
            }
            else if (this.kind == "large")
            {
                this.w = this.cfg.largeWidth;
                this.h = this.cfg.largeHeight;
            }
            else
            {
                this.w = this.cfg.width;
                this.h = this.cfg.height;
            }
            Reset();
            if (transient)
            {
                x = spawnX;
                y = spawnFeetY - h;
                active = true;
            }
        }

        public void Reset()
        {
            if (transient)
            {
                active = false;
                return;
            }
            x = spawnX;
            y = spawnFeetY - h;
            active = true;
        }

        public bool Update(PlayerState player, WeaponState weapon)
        {
            if (!active || player == null || player.health <= 0f) return false;
            if (!Aabb.Overlaps(player.x, player.y, player.w, player.h, x, y, w, h)) return false;

            if (kind == "gem")
            {
                active = false;
                return true;
            }
            if (kind == "weapon")
            {
                if (weapon.energy < weapon.maxEnergy)
                {
                    weapon.AddEnergy((int)Math.Round(cfg.weaponEnergyAmount));
                    active = false;
                    return true;
                }
            }
            else if (kind == "health")
            {
                if (player.health < player.maxHealth)
                {
                    player.health = Math.Min(player.maxHealth, player.health + cfg.healthAmount);
                    active = false;
                    return true;
                }
            }
            else if (kind == "large")
            {
                bool used = false;
                if (player.health < player.maxHealth)
                {
                    player.health = Math.Min(player.maxHealth, player.health + cfg.largeHealthAmount);
                    used = true;
                }
                if (weapon.energy < weapon.maxEnergy)
                {
                    weapon.AddEnergy((int)Math.Round(cfg.largeWeaponEnergyAmount));
                    used = true;
                }
                if (used)
                {
                    active = false;
                    return true;
                }
            }
            else if (kind == "life")
            {
                if (player.lives < player.maxLives)
                {
                    player.lives = Math.Min(player.maxLives, player.lives + (int)Math.Round(cfg.lifeAmount));
                    active = false;
                    return true;
                }
            }
            return false;
        }
    }
}
