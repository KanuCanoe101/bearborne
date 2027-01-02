using System;
using System.Collections.Generic;

namespace Bearborne
{
    // Reusable shield matching src/combat/shield.js. A character shield
    // blocks enemy shots, applies its power to touching enemies, drains while
    // active, breaks after three hits, locks out, then recharges.
    public class ShieldState
    {
        public readonly ShieldCfg cfg;
        public readonly List<string> Events = new List<string>();
        public CharacterDef characterDef;
        public string characterId = "kanu";
        public string shieldType = "lightning";
        public string shieldName = "Lightning Shield";
        public float meter = 1f;
        public bool active;
        public int hitsLeft = 3;
        public float brokenTimer;
        public float pulseTime;
        public float activateFlash;
        public float blockFlash;
        public float breakFlash;
        public string lastTouch;

        public ShieldState(ShieldCfg config, CharacterDef def = null)
        {
            cfg = config ?? new ShieldCfg();
            hitsLeft = cfg.maxHits;
            SetCharacter(def, false);
        }

        public void SetCharacter(CharacterDef def, bool deactivate = true)
        {
            characterDef = def;
            characterId = def != null && !string.IsNullOrEmpty(def.id) ? def.id : "kanu";
            shieldType = def != null && !string.IsNullOrEmpty(def.shieldType) ? def.shieldType : "lightning";
            shieldName = def != null && !string.IsNullOrEmpty(def.shieldName) ? def.shieldName : "Lightning Shield";
            if (deactivate) Close();
        }

        public void Close()
        {
            active = false;
            hitsLeft = MaxHits;
            Events.Clear();
        }

        public int MaxHits { get { return Math.Max(1, cfg.maxHits); } }
        public float Radius { get { return cfg.radius; } }

        public void Reset()
        {
            meter = 1f;
            active = false;
            hitsLeft = MaxHits;
            brokenTimer = 0f;
            pulseTime = 0f;
            activateFlash = 0f;
            blockFlash = 0f;
            breakFlash = 0f;
            lastTouch = null;
            Events.Clear();
        }

        public void Update(float dt, InputState input, PlayerState player)
        {
            pulseTime += dt;
            activateFlash = Math.Max(0f, activateFlash - dt);
            blockFlash = Math.Max(0f, blockFlash - dt);
            breakFlash = Math.Max(0f, breakFlash - dt);

            if (input.shieldPressed)
            {
                if (active)
                {
                    active = false;
                    Events.Add("off");
                }
                else if (brokenTimer <= 0f && meter >= cfg.minActivateMeter)
                {
                    active = true;
                    hitsLeft = MaxHits;
                    activateFlash = 0.18f;
                    Events.Add("on");
                }
            }

            if (active)
            {
                meter = Math.Max(0f, meter - dt / Math.Max(0.01f, cfg.durationSeconds));
                if (meter <= 0f)
                {
                    active = false;
                    Events.Add("off");
                }
            }
            else
            {
                bool wasBroken = brokenTimer > 0f;
                brokenTimer = Math.Max(0f, brokenTimer - dt);
                if (wasBroken && brokenTimer == 0f) Events.Add("ready");
                meter = Math.Min(1f, meter + dt / Math.Max(0.01f, cfg.rechargeSeconds));
            }

            player.shielded = active;
        }

        public bool AbsorbHit()
        {
            if (!active) return false;
            hitsLeft = Math.Max(0, hitsLeft - 1);
            blockFlash = cfg.blockFlashSeconds;
            Events.Add("block");
            if (hitsLeft <= 0) BreakShield();
            return true;
        }

        public void BreakShield()
        {
            active = false;
            hitsLeft = 0;
            brokenTimer = cfg.breakLockoutSeconds;
            breakFlash = cfg.breakFlashSeconds;
            Events.Add("break");
        }

        public void NotifyTouch()
        {
            lastTouch = "stun";
            Events.Add("touch");
        }

        // Apply this character's shield effect to a touching enemy. Shield
        // burn cannot kill, and the enemy gets a short re-touch grace.
        public bool ApplyTouchEffect(EnemyState target)
        {
            CharacterShieldEffect se = characterDef != null ? characterDef.shieldEffect : null;
            if (se == null || target == null) return false;
            WeaponEffectDef effect = new WeaponEffectDef
            {
                type = se.type,
                seconds = se.shieldSeconds > 0f ? se.shieldSeconds : 1f,
                size = se.size,
                slowSeconds = se.slowSeconds,
                slowFactor = se.slowFactor > 0f ? se.slowFactor : 0.5f,
                tickSeconds = se.tickSeconds > 0f ? se.tickSeconds : 0.5f,
                tickDamage = se.tickDamage,
                canKill = se.canKill
            };
            bool applied = target.ApplyStatusEffect(effect, "shield");
            if (!applied) return false;
            float grace = Math.Max(effect.seconds, se.slowSeconds);
            if (grace < 0.6f) grace = 0.6f;
            target.ShieldGraceTimer = Math.Max(target.ShieldGraceTimer, grace);
            lastTouch = se.type;
            Events.Add("touch");
            return true;
        }

        public Aabb Box(PlayerState player)
        {
            float r = cfg.radius;
            float cx = player.CenterX;
            float cy = player.y + player.h / 2f;
            return new Aabb { x = cx - r, y = cy - r, w = r * 2f, h = r * 2f };
        }
    }
}
