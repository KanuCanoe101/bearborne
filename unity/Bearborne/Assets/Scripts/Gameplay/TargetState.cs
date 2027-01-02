using System;

namespace Bearborne
{
    // Passive practice target for the slice. It takes damage from shots and
    // shows a health bar above its head, matching the browser test target art.
    public class TargetState
    {
        private readonly TestTargetCfg cfg;
        public readonly string id;
        public readonly string roomId;
        public float x;
        public float y;
        public readonly float w;
        public readonly float h;
        public readonly float maxHealth;
        public float health;
        public bool active = true;
        public float hitFlashTimer;
        public float FrozenTimer;
        public float HoldTimer;
        public float SlowTimer;
        public float SlowFactor = 1f;
        public float BurnTimer;
        public float BurnTickTimer;
        public float BurnTickSeconds = 0.5f;
        public float BurnTickDamage;
        public bool BurnCanKill = true;
        public string LastStatus = "";

        public TargetState(TargetDef def, TestTargetCfg cfg)
        {
            this.cfg = cfg;
            id = def.id;
            roomId = string.IsNullOrEmpty(def.room) ? "r0" : def.room;
            w = cfg.width;
            h = cfg.height;
            x = def.x;
            y = def.feetY - h;
            maxHealth = cfg.maxHealth;
            Reset();
        }

        public Aabb Box() { return new Aabb { x = x, y = y, w = w, h = h }; }

        public void Reset()
        {
            health = maxHealth;
            active = true;
            hitFlashTimer = 0f;
            FrozenTimer = 0f;
            HoldTimer = 0f;
            SlowTimer = 0f;
            SlowFactor = 1f;
            BurnTimer = 0f;
            BurnTickTimer = 0f;
            BurnTickSeconds = 0.5f;
            BurnTickDamage = 0f;
            BurnCanKill = true;
            LastStatus = "";
        }

        public void TakeDamage(float amount)
        {
            if (!active) return;
            health = Math.Max(0f, health - Math.Max(0f, amount));
            hitFlashTimer = cfg.hitFlashSeconds;
            if (health <= 0f) active = false;
        }

        public bool TakeBurnDamage(float amount, bool canKill)
        {
            if (!active) return false;
            if (!canKill && health <= 1f) return false;
            health = Math.Max(canKill ? 0f : 1f, health - Math.Max(0f, amount));
            hitFlashTimer = Math.Max(hitFlashTimer, 0.06f);
            if (health <= 0f) active = false;
            return true;
        }

        public bool ApplyStatusEffect(WeaponEffectDef effect, string source)
        {
            if (!active || effect == null || string.IsNullOrEmpty(effect.type)) return false;
            string src = source ?? "weapon";
            switch (effect.type)
            {
                case "stun":
                    return false; // targets have no stun timer in this port
                case "freeze":
                {
                    bool wantsAll = string.IsNullOrEmpty(effect.size) || effect.size == "all";
                    if (wantsAll || effect.size == "small")
                    {
                        float seconds = Math.Max(0f, effect.seconds);
                        if (seconds <= 0f) return false;
                        FrozenTimer = Math.Max(FrozenTimer, seconds);
                        LastStatus = "freeze";
                        return true;
                    }
                    if (effect.slowSeconds > 0f)
                    {
                        SlowTimer = Math.Max(SlowTimer, effect.slowSeconds);
                        SlowFactor = Math.Min(SlowFactor, effect.slowFactor > 0f ? effect.slowFactor : 0.5f);
                        LastStatus = "slow";
                        return true;
                    }
                    return false;
                }
                case "slow":
                {
                    float seconds = Math.Max(0f, effect.seconds);
                    if (seconds <= 0f) return false;
                    SlowTimer = Math.Max(SlowTimer, seconds);
                    SlowFactor = Math.Min(SlowFactor, effect.slowFactor > 0f ? effect.slowFactor : 0.5f);
                    LastStatus = "slow";
                    return true;
                }
                case "hold":
                {
                    bool allowed = string.IsNullOrEmpty(effect.size) || effect.size == "all" || effect.size == "small";
                    if (!allowed) return false;
                    float seconds = Math.Max(0f, effect.seconds);
                    if (seconds <= 0f) return false;
                    HoldTimer = Math.Max(HoldTimer, seconds);
                    LastStatus = "hold";
                    return true;
                }
                case "burn":
                {
                    float seconds = Math.Max(0f, effect.seconds);
                    if (seconds <= 0f) return false;
                    float tickSeconds = Math.Max(0.05f, effect.tickSeconds);
                    BurnTimer = Math.Max(BurnTimer, seconds);
                    BurnTickSeconds = tickSeconds;
                    BurnTickTimer = BurnTickTimer > 0f ? Math.Min(BurnTickTimer, tickSeconds) : tickSeconds;
                    BurnTickDamage = Math.Max(0f, effect.tickDamage);
                    BurnCanKill = src != "shield" && effect.canKill;
                    LastStatus = "burn";
                    return true;
                }
                default:
                    return false;
            }
        }

        public void Update(float dt)
        {
            hitFlashTimer = Math.Max(0f, hitFlashTimer - dt);
            if (!active) return;
            if (BurnTimer > 0f)
            {
                BurnTimer = Math.Max(0f, BurnTimer - dt);
                BurnTickTimer -= dt;
                int guard = 0;
                while (BurnTimer > 0f && BurnTickTimer <= 0f && guard < 4)
                {
                    BurnTickTimer += BurnTickSeconds > 0f ? BurnTickSeconds : 0.5f;
                    guard++;
                    if (BurnTickDamage > 0f)
                    {
                        TakeBurnDamage(BurnTickDamage, BurnCanKill);
                        if (!active) break;
                    }
                }
                if (BurnTimer <= 0f) BurnTickTimer = 0f;
            }
            FrozenTimer = Math.Max(0f, FrozenTimer - dt);
            HoldTimer = Math.Max(0f, HoldTimer - dt);
            if (SlowTimer > 0f)
            {
                SlowTimer = Math.Max(0f, SlowTimer - dt);
                if (SlowTimer <= 0f)
                {
                    SlowTimer = 0f;
                    SlowFactor = 1f;
                }
            }
        }
    }
}
