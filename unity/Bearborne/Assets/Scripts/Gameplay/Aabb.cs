using System;

namespace Bearborne
{
    public struct Aabb
    {
        public float x;
        public float y;
        public float w;
        public float h;

        public static bool Overlaps(Aabb a, Aabb b)
        {
            return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        }

        public static bool Overlaps(float ax, float ay, float aw, float ah, float bx, float by, float bw, float bh)
        {
            return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
        }
    }
}
