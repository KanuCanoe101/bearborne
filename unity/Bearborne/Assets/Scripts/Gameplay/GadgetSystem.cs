using System;
using System.Collections.Generic;

namespace Bearborne
{
    // Kanu's gadget objects for optional shortcuts, ported from src/world/gadgets.js:
    // generator, spark-terminal, metal-gate, dark-area and charged-metal-platform.
    public class GadgetState
    {
        public readonly GadgetDef def;
        public readonly string Id;
        public readonly string Type;
        public readonly string RoomId;
        public readonly float X, Y, W, H;
        public readonly string[] Gates;
        public readonly string[] Requires;
        public bool On;
        public bool Open;
        public bool Powered;
        public bool Lit;
        public float Flash;

        public GadgetState(GadgetDef d)
        {
            def = d;
            Id = d.id;
            Type = d.type;
            RoomId = string.IsNullOrEmpty(d.room) ? "r0" : d.room;
            X = d.x; Y = d.y; W = d.w; H = d.h;
            Gates = d.gates ?? new string[0];
            Requires = d.requires ?? new string[0];
        }

        public Aabb Box() { return new Aabb { x = X, y = Y, w = W, h = H }; }

        public void Reset()
        {
            On = false;
            Open = false;
            Powered = false;
            Lit = false;
            Flash = 0f;
        }
    }

    public class GadgetSystem
    {
        public readonly List<GadgetState> Items = new List<GadgetState>();
        public float Time;

        public GadgetSystem(SliceData data)
        {
            GadgetDef[] defs = data.gadgets ?? new GadgetDef[0];
            foreach (GadgetDef def in defs)
            {
                if (def != null && !string.IsNullOrEmpty(def.type)) Items.Add(new GadgetState(def));
            }
        }

        public void Reset()
        {
            Time = 0f;
            for (int i = 0; i < Items.Count; i++) Items[i].Reset();
            Refresh();
        }

        public GadgetState Find(string id)
        {
            for (int i = 0; i < Items.Count; i++)
            {
                if (Items[i].Id == id) return Items[i];
            }
            return null;
        }

        public bool FlagsOn(string[] ids)
        {
            if (ids == null || ids.Length == 0) return true;
            for (int i = 0; i < ids.Length; i++)
            {
                GadgetState g = Find(ids[i]);
                if (g == null || !g.On) return false;
            }
            return true;
        }

        public void Refresh()
        {
            for (int i = 0; i < Items.Count; i++)
            {
                GadgetState item = Items[i];
                if (item.Type == "dark-area")
                {
                    item.Lit = item.Requires.Length > 0 && FlagsOn(item.Requires);
                }
                else if (item.Type == "spark-terminal")
                {
                    item.Powered = FlagsOn(item.Requires);
                    if (!item.Powered) item.On = false;
                }
            }
            for (int i = 0; i < Items.Count; i++)
            {
                GadgetState item = Items[i];
                if (item.Type != "generator" && item.Type != "spark-terminal") continue;
                if (!item.On) continue;
                for (int g = 0; g < item.Gates.Length; g++)
                {
                    GadgetState gate = Find(item.Gates[g]);
                    if (gate != null && gate.Type == "metal-gate") gate.Open = true;
                }
            }
        }

        public void Update(float dt, PlayerState player, WeaponState weapon, ShieldState shield, string roomId)
        {
            Time += dt;
            for (int i = 0; i < Items.Count; i++)
            {
                if (Items[i].Flash > 0f) Items[i].Flash = Math.Max(0f, Items[i].Flash - dt);
            }
            if (player == null || player.health <= 0f) return;

            // Shots power generators and terminals, then stop on the gadget.
            if (weapon != null && weapon.shots.Count > 0)
            {
                for (int s = weapon.shots.Count - 1; s >= 0; s--)
                {
                    Shot shot = weapon.shots[s];
                    for (int i = 0; i < Items.Count; i++)
                    {
                        GadgetState item = Items[i];
                        if (item.RoomId != roomId) continue;
                        if (item.On || item.Type == "metal-gate" || item.Type == "dark-area" || item.Type == "charged-metal-platform") continue;
                        if (item.Type == "spark-terminal" && !FlagsOn(item.Requires)) continue;
                        if (!Aabb.Overlaps(shot.x - 2f, shot.y - 4f, shot.w + 4f, shot.h + 8f,
                                item.X, item.Y, item.W, item.H)) continue;
                        item.On = true;
                        item.Flash = 0.5f;
                        Refresh();
                        weapon.shots.RemoveAt(s);
                        break;
                    }
                }
            }
            if (shield != null && shield.active)
            {
                Aabb box = shield.Box(player);
                PowerBox(box, roomId);
            }
        }

        private void PowerBox(Aabb box, string roomId)
        {
            for (int i = 0; i < Items.Count; i++)
            {
                GadgetState item = Items[i];
                if (item.RoomId != roomId) continue;
                if (item.On || item.Type == "metal-gate" || item.Type == "dark-area" || item.Type == "charged-metal-platform") continue;
                if (item.Type == "spark-terminal" && !FlagsOn(item.Requires)) continue;
                if (!Aabb.Overlaps(box, item.Box())) continue;
                item.On = true;
                item.Flash = 0.5f;
                Refresh();
                return;
            }
        }

        public void AddBlockers(string roomId, List<Aabb> blockers)
        {
            for (int i = 0; i < Items.Count; i++)
            {
                GadgetState item = Items[i];
                if (item.RoomId != roomId || item.Type != "metal-gate" || item.Open) continue;
                blockers.Add(item.Box());
            }
        }

        public List<Aabb> PlatformBoxesForRoom(string roomId)
        {
            List<Aabb> result = null;
            for (int i = 0; i < Items.Count; i++)
            {
                GadgetState item = Items[i];
                if (item.RoomId != roomId || item.Type != "charged-metal-platform") continue;
                if (result == null) result = new List<Aabb>(2);
                result.Add(item.Box());
            }
            return result;
        }
    }
}
