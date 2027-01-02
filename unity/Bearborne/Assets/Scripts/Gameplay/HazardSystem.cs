using System;
using System.Collections.Generic;

namespace Bearborne
{
    // Stage hazards for World 1 and World 2, ported from src/world/hazards.js:
    // heat-haze, steam-vent, sinking-ash, lava, falling-rock, falling-icicle,
    // wind-gust, ice-floor, and deep-snow.
    public class HazardState
    {
        public readonly HazardDef def;
        public readonly string Id;
        public readonly string Type;
        public readonly string RoomId;
        public float X, Y, W, H, Cx, FeetY, TopY, FloorY, Phase;
        public string State = "idle";
        public bool Warn, Active;
        public float Timer, RockY, TickTimer;
        public float Dir, PeriodSeconds, ActiveSeconds, WarnSeconds, Strength;
        public float FallSpeed, Damage, TriggerRangeX, ImpactSeconds, RestSeconds;
        public float Speed, Length, Thickness, TickSeconds;
        public bool Touched;
        public Aabb Box;

        public HazardState(HazardDef d)
        {
            def = d;
            Id = d.id;
            Type = d.type;
            RoomId = string.IsNullOrEmpty(d.room) ? "r0" : d.room;
            Phase = d.phase;
            if (Type == "steam-vent" || Type == "steam-burst")
            {
                bool burst = Type == "steam-burst";
                W = d.w > 0f ? d.w : 16f;
                H = d.h > 0f ? d.h : (burst ? 56f : 64f);
                Cx = d.cx;
                FeetY = d.feetY;
                X = Cx - W / 2f;
                Y = FeetY - H;
                Timer = 0f;
                PeriodSeconds = d.periodSeconds > 0f ? d.periodSeconds : (burst ? 3.2f : 3.4f);
                ActiveSeconds = d.activeSeconds > 0f ? d.activeSeconds : (burst ? 0.9f : 1.0f);
                WarnSeconds = d.warnSeconds > 0f ? d.warnSeconds : (burst ? 0.5f : 0.55f);
                Damage = d.damage > 0f ? d.damage : 10f;
            }
            else if (Type == "conveyor-belt")
            {
                X = d.x; Y = d.y;
                W = d.w > 0f ? d.w : 48f;
                H = d.h > 0f ? d.h : 8f;
                Cx = X + W / 2f;
                FeetY = Y + H;
                Dir = d.dir != 0f ? d.dir : 1f;
                Speed = d.speed > 0f ? d.speed : 44f;
                if (d.w <= 0f) X = Cx - W / 2f;
            }
            else if (Type == "pipe-leak")
            {
                Dir = d.dir != 0f ? d.dir : 1f;
                Length = d.length > 0f ? d.length : 44f;
                Thickness = d.thickness > 0f ? d.thickness : 10f;
                W = Length;
                H = Thickness;
                X = Dir > 0f ? d.x : d.x - Length;
                Y = d.y - Thickness / 2f;
                Cx = X + W / 2f;
                FeetY = Y + H;
                PeriodSeconds = d.periodSeconds > 0f ? d.periodSeconds : 3.4f;
                ActiveSeconds = d.activeSeconds > 0f ? d.activeSeconds : 0.9f;
                WarnSeconds = d.warnSeconds > 0f ? d.warnSeconds : 0.55f;
                Damage = d.damage > 0f ? d.damage : 9f;
            }
            else if (Type == "wind-gust")
            {
                X = d.x; Y = d.y;
                W = d.w > 0f ? d.w : 96f;
                H = d.h > 0f ? d.h : 128f;
                Cx = X + W / 2f;
                FeetY = Y + H;
                Dir = d.dir != 0f ? d.dir : 1f;
                PeriodSeconds = d.periodSeconds > 0f ? d.periodSeconds : 4.4f;
                ActiveSeconds = d.activeSeconds > 0f ? d.activeSeconds : 1.5f;
                WarnSeconds = d.warnSeconds > 0f ? d.warnSeconds : 0.7f;
                Strength = d.strength > 0f ? d.strength : 46f;
            }
            else if (Type == "falling-rock" || Type == "falling-icicle")
            {
                bool icicle = Type == "falling-icicle";
                W = d.w > 0f ? d.w : (icicle ? 10f : 14f);
                H = d.h > 0f ? d.h : (icicle ? 18f : 14f);
                Cx = d.cx;
                TopY = d.topY;
                FloorY = d.floorY > 0f ? d.floorY : 224f;
                X = Cx - W / 2f;
                Y = TopY;
                RockY = TopY;
                PeriodSeconds = d.periodSeconds > 0f ? d.periodSeconds : (icicle ? 4f : 3.6f);
                WarnSeconds = d.warnSeconds > 0f ? d.warnSeconds : (icicle ? 0.6f : 0.65f);
                FallSpeed = d.fallSpeed > 0f ? d.fallSpeed : (icicle ? 250f : 230f);
                Damage = d.damage > 0f ? d.damage : (icicle ? 10f : 12f);
                TriggerRangeX = d.triggerRangeX > 0f ? d.triggerRangeX : (icicle ? 100f : 120f);
                ImpactSeconds = d.impactSeconds > 0f ? d.impactSeconds : (icicle ? 0.3f : 0.35f);
                RestSeconds = d.restSeconds > 0f ? d.restSeconds : 0.6f;
                Timer = RestSeconds;
            }
            else
            {
                X = d.x; Y = d.y; W = d.w; H = d.h;
                Cx = X + W / 2f;
                FeetY = Y + H;
                if (Type == "sludge-pool")
                {
                    Damage = d.damage > 0f ? d.damage : 7f;
                    TickSeconds = d.tickSeconds > 0f ? d.tickSeconds : 0.5f;
                }
            }
            Box = new Aabb { x = X, y = Y, w = W, h = H };
        }

        public void Reset()
        {
            State = "idle";
            Warn = false;
            Active = false;
            TickTimer = 0f;
            Touched = false;
            if (Type == "steam-vent" || Type == "steam-burst")
            {
                Timer = 0f;
            }
            else if (Type == "falling-rock" || Type == "falling-icicle")
            {
                Timer = RestSeconds;
                RockY = TopY;
                Y = TopY;
                Box.y = Y;
            }
            else
            {
                Timer = 0f;
            }
        }

        public void UpdateActiveWindow()
        {
            float period = Math.Max(0.1f, PeriodSeconds);
            float t = (HazardSystem.Time + Phase * period) % period;
            if (t < 0f) t += period;
            float warnStart = period - ActiveSeconds - WarnSeconds;
            float activeStart = period - ActiveSeconds;
            Warn = t >= warnStart && t < activeStart;
            Active = t >= activeStart;
            State = Active ? "active" : (Warn ? "warn" : "idle");
        }

        public void UpdateFallingRock(float dt, PlayerState player, bool alive)
        {
            if (State == "idle")
            {
                Timer -= dt;
                bool near = alive && Math.Abs(player.CenterX - Cx) <= TriggerRangeX;
                if (Timer <= 0f && near)
                {
                    State = "warn";
                    Timer = WarnSeconds;
                }
            }
            else if (State == "warn")
            {
                Timer -= dt;
                if (Timer <= 0f)
                {
                    State = "fall";
                    RockY = TopY;
                }
            }
            else if (State == "fall")
            {
                RockY += FallSpeed * dt;
                if (RockY + H >= FloorY)
                {
                    RockY = FloorY - H;
                    State = "impact";
                    Timer = ImpactSeconds;
                }
            }
            else if (State == "impact")
            {
                Timer -= dt;
                if (Timer <= 0f)
                {
                    State = "idle";
                    Timer = PeriodSeconds;
                    RockY = TopY;
                }
            }
            X = Cx - W / 2f;
            Y = RockY;
            Box = new Aabb { x = X, y = Y, w = W, h = H };
            if ((State == "fall" || State == "impact") && alive &&
                Aabb.Overlaps(player.BodyBox(), Box))
            {
                player.TakeHit(Damage, Cx);
            }
        }

    }

    public class HazardSystem
    {
        public static float Time;
        public readonly List<HazardState> Hazards = new List<HazardState>();
        private readonly SliceData data;

        public HazardSystem(SliceData data)
        {
            this.data = data;
            HazardDef[] defs = data.hazards ?? new HazardDef[0];
            foreach (HazardDef def in defs)
            {
                if (def != null && !string.IsNullOrEmpty(def.type)) Hazards.Add(new HazardState(def));
            }
            Time = 0f;
        }

        public void Reset()
        {
            Time = 0f;
            for (int i = 0; i < Hazards.Count; i++) Hazards[i].Reset();
        }

        public HazardState Find(string id)
        {
            for (int i = 0; i < Hazards.Count; i++)
            {
                if (Hazards[i].Id == id) return Hazards[i];
            }
            return null;
        }

        // Surface effects for World 2: ice floors make Kanu slip and deep snow
        // slows his steps. Call before Player.Update each tick.
        public void ApplyEnvironment(PlayerState player, string roomId, float dt)
        {
            if (player == null) return;
            player.envIce = false;
            player.envSlow = 1f;
            if (player.health <= 0f) return;
            Aabb feet = player.FeetBox();
            Aabb body = player.BodyBox();
            for (int i = 0; i < Hazards.Count; i++)
            {
                HazardState h = Hazards[i];
                if (h.RoomId != roomId) continue;
                if (h.Type == "ice-floor" && Aabb.Overlaps(feet, h.Box)) player.envIce = true;
                else if (h.Type == "conveyor-belt" && Aabb.Overlaps(feet, h.Box))
                {
                    player.NudgeX(h.Dir * h.Speed * dt);
                }
                else if (h.Type == "deep-snow" && Aabb.Overlaps(feet, h.Box))
                {
                    player.envSlow = Math.Min(player.envSlow, 0.55f);
                }
                else if (h.Type == "wind-gust")
                {
                    float period = Math.Max(0.1f, h.PeriodSeconds);
                    float t = (Time + h.Phase * period) % period;
                    if (t < 0f) t += period;
                    float activeStart = period - h.ActiveSeconds;
                    if (t >= activeStart && Aabb.Overlaps(body, h.Box))
                    {
                        player.NudgeX(h.Dir * h.Strength * dt);
                    }
                }
            }
        }

        public void Update(float dt, PlayerState player, string roomId)
        {
            Time += dt;
            bool alive = player != null && player.health > 0f;
            for (int i = 0; i < Hazards.Count; i++)
            {
                HazardState h = Hazards[i];
                if (h.RoomId != roomId) continue;
                if (h.Type == "heat-haze" || h.Type == "ice-floor" || h.Type == "deep-snow" || h.Type == "conveyor-belt") continue;
                if (h.Type == "wind-gust" || h.Type == "steam-vent" || h.Type == "steam-burst" || h.Type == "pipe-leak")
                {
                    h.UpdateActiveWindow();
                    bool steam = h.Type == "steam-vent" || h.Type == "steam-burst";
                    if ((steam || h.Type == "pipe-leak") && h.Active && alive && Aabb.Overlaps(player.BodyBox(), h.Box))
                    {
                        player.TakeHit(h.Damage, h.Cx);
                    }
                    continue;
                }
                if (h.Type == "sinking-ash" || h.Type == "lava" || h.Type == "sludge-pool")
                {
                    bool inside = alive && Aabb.Overlaps(player.BodyBox(), h.Box);
                    float tickSeconds = h.TickSeconds > 0f ? h.TickSeconds : (h.Type == "lava" ? 0.45f : 0.55f);
                    float damage = h.Damage > 0f ? h.Damage : (h.Type == "lava" ? 8f : 6f);
                    if (inside)
                    {
                        if (!h.Touched) { h.Touched = true; h.TickTimer = 0f; }
                        h.TickTimer -= dt;
                        if (h.TickTimer <= 0f)
                        {
                            h.TickTimer = tickSeconds;
                            player.TakeHit(damage, player.CenterX + player.facing * 2f);
                        }
                    }
                    else
                    {
                        h.Touched = false;
                        h.TickTimer = 0f;
                    }
                    continue;
                }
                if (h.Type == "falling-rock" || h.Type == "falling-icicle")
                {
                    h.UpdateFallingRock(dt, player, alive);
                }
            }
        }
    }
}
