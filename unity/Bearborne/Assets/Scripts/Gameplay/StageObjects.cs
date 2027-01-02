using System;
using System.Collections.Generic;

namespace Bearborne
{
    // Stage checkpoint matching src/world/stage-flow.js. The trigger is a bit
    // wider and taller than the post, and only a later checkpoint can replace
    // the active one.
    public class CheckpointState
    {
        public readonly int Index;
        public readonly string Id;
        public readonly string RoomId;
        public readonly float X;
        public readonly float Y;
        public readonly float W;
        public readonly float H;
        public readonly float FeetY;
        public readonly float RespawnX;
        public readonly Aabb Trigger;
        public bool Active;
        public float FlashTimer;

        public CheckpointState(CheckpointDef def, int index, StageCfg cfg)
        {
            Index = index;
            Id = def.id;
            RoomId = string.IsNullOrEmpty(def.room) ? "r0" : def.room;
            X = def.x;
            FeetY = def.feetY;
            W = cfg.checkpointWidth;
            H = cfg.checkpointHeight;
            Y = FeetY - H;
            RespawnX = def.respawnX != 0f ? def.respawnX : def.x;
            float pad = cfg.checkpointTriggerPad;
            Trigger = new Aabb { x = X - pad, y = Y - 4f, w = W + pad * 2f, h = H + 4f };
        }

        public void Reset()
        {
            Active = false;
            FlashTimer = 0f;
        }

        public void Activate(float flashSeconds)
        {
            Active = true;
            FlashTimer = Math.Max(0f, flashSeconds);
        }
    }

    // Power barrier matching src/world/barrier-system.js. World x/y is kept so
    // the barrier also blocks the doorway from the neighbouring room, as in
    // the browser level's continuous world.
    public class BarrierState
    {
        public readonly string Id;
        public readonly string Type;
        public readonly string RoomId;
        public readonly float X;
        public readonly float Y;
        public readonly float W;
        public readonly float H;
        public bool Active;
        public float FlashTimer;

        public BarrierState(BarrierDef def)
        {
            Id = def.id;
            Type = string.IsNullOrEmpty(def.type) ? "vines" : def.type;
            RoomId = string.IsNullOrEmpty(def.room) ? "r0" : def.room;
            X = def.x;
            Y = def.y;
            W = def.w;
            H = def.h;
        }

        // Sunbaked Dunes only has closed thorny vines, and Kanu's spark does
        // not burn them. The method still follows the browser power rule.
        public bool Blocks { get { return !Active; } }

        public bool AcceptsPower(string power)
        {
            if (Type == "weak-wall" || Type == "frost-vines") return power == "plant";
            if (Type == "cracked-rock") return power == "fire" || power == "plant";
            if (Type == "ice-wall") return power == "ice";
            return (Type == "vines" || Type == "wood-barrier") && power == "fire";
        }

        public bool TryApplyPower(string power)
        {
            if (Active || !AcceptsPower(power)) return false;
            Active = true;
            FlashTimer = 0.6f;
            return true;
        }

        public void Reset()
        {
            Active = false;
            FlashTimer = 0f;
        }

        private static void RoomOrigin(RoomCfg room, out float originX, out float originY)
        {
            float roomW = room.cols * room.tileSize;
            float roomH = room.rows * room.tileSize;
            originX = room.col * roomW;
            originY = -room.row * roomH;
        }

        public Aabb BoxInRoom(RoomCfg room, RoomCfg owner)
        {
            float ownerOriginX, ownerOriginY;
            RoomOrigin(owner, out ownerOriginX, out ownerOriginY);
            float curOriginX, curOriginY;
            RoomOrigin(room, out curOriginX, out curOriginY);
            return new Aabb
            {
                x = ownerOriginX + X - curOriginX,
                y = ownerOriginY + Y - curOriginY,
                w = W,
                h = H
            };
        }
    }

    public class ExitState
    {
        public readonly string Id;
        public readonly string RoomId;
        public readonly Aabb Box;

        public ExitState(ExitDef def)
        {
            Id = def.id;
            RoomId = string.IsNullOrEmpty(def.room) ? "u5" : def.room;
            Box = new Aabb { x = def.x, y = def.y, w = def.w, h = def.h };
        }
    }
}
