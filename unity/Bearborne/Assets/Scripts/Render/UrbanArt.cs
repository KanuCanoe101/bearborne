using System;
using UnityEngine;

namespace Bearborne
{
    // World 3 and Rift art helpers, adapted from src/render/urban-backdrops.js,
    // src/render/urban-art.js and src/render/boss-art.js. Rooms are fixed
    // 480x272 views, so parallax camera offsets are treated as zero.
    public static class UrbanArt
    {
        private const int W = 480;
        private const int H = 272;

        private static int R(float v) { return PixelCanvas.RoundI(v); }
        private static int Mod(int n, int m) { return ((n % m) + m) % m; }
        private static float ModF(float n, float m) { return ((n % m) + m) % m; }
        private static Color32 Hex(string s) { return PixelCanvas.Hex(s); }
        private static Color32 Rgba(int r, int g, int b, int a) { return PixelCanvas.Rgba(r, g, b, a); }
        private static Color32 WithAlpha(Color32 col, int a)
        {
            return new Color32(col.r, col.g, col.b, (byte)Math.Max(0, Math.Min(255, a)));
        }
        private static Color32 HexA(string hex, int alpha)
        {
            Color32 col = Hex(hex);
            col.a = (byte)Math.Max(0, Math.Min(255, alpha));
            return col;
        }

        private static void ClipRect(PixelCanvas c, int x, int y, int w, int h, int cx, int cy, int cw, int ch, Color32 color)
        {
            int x0 = Math.Max(x, cx), y0 = Math.Max(y, cy);
            int x1 = Math.Min(x + w, cx + cw), y1 = Math.Min(y + h, cy + ch);
            if (x0 < x1 && y0 < y1) c.FillRect(x0, y0, x1 - x0, y1 - y0, color);
        }

        private static void ClipCircleRect(PixelCanvas c, int x, int y, int w, int h, int cx, int cy, int radius, Color32 color)
        {
            int rr = radius * radius;
            for (int py = y; py < y + h; py++)
            {
                for (int px = x; px < x + w; px++)
                {
                    int dx = px - cx, dy = py - cy;
                    if (dx * dx + dy * dy <= rr) c.SetPixel(px, py, color);
                }
            }
        }

        public static void DrawCityBackdrop(PixelCanvas c, float time)
        {
            Color32 skyTop = Hex("#241b44"), skyMid = Hex("#4a2c5c"), skyLow = Hex("#8f4a5c"), skyGlow = Hex("#d87a5c");
            Color32 far = Hex("#2a2448"), farDark = Hex("#1e1a36");
            Color32 winA = Hex("#ffe28a"), winB = Hex("#ffb86a"), winC = Hex("#7fe8ff");
            Color32 mid = Hex("#5c3040"), midDark = Hex("#42222f"), midLight = Hex("#75435a"), glassDark = Hex("#2f3a5c");
            Color32 near = Hex("#1a1628"), nearEdge = Hex("#2c2740");
            Color32[] neon = { Hex("#ff5bd1"), Hex("#39e8ff"), Hex("#ffe66b") };

            c.FillRect(0, 0, W, 46, skyTop);
            c.FillRect(0, 46, W, 54, skyMid);
            c.FillRect(0, 100, W, 50, skyLow);
            c.FillRect(0, 150, W, H - 150, skyGlow);
            c.CircleStep(356, 158, 34, HexA("#ffbe78", 64), 4);
            c.CircleStep(356, 158, 22, Hex("#ffd8a0"), 3);
            for (int i = 0; i < 16; i++)
            {
                int sx = Mod(i * 73, W);
                int sy = 8 + Mod(i * 29, 52);
                bool tw = Mod((int)Math.Floor(time * 2f + i), 4) == 0;
                Color32 col = tw ? Hex("#ffffff") : Hex("#cfd8ff");
                int sz = 1 + (i % 2);
                c.FillRect(sx, sy, sz, sz, col);
            }

            // Far skyline towers.
            const int perFar = 86;
            for (int i = -1; i < W / perFar + 2; i++)
            {
                int bx = i * perFar;
                int bw = 52 + Mod(i * 13 + 5, 3) * 10;
                int top = 96 + Mod(i * 7 + 2, 4) * 14;
                c.FillRect(bx, top, bw, H - top, far);
                c.FillRect(bx + bw - 8, top, 8, H - top, farDark);
                c.FillRect(bx + 10, top - 8, 2, 8, farDark);
                for (int wy = top + 8; wy < 190; wy += 11)
                {
                    for (int wx = bx + 6; wx < bx + bw - 10; wx += 9)
                    {
                        int k = Mod(wx * 7 + wy * 13 + i * 5, 11);
                        if (k < 5) c.FillRect(wx, wy, 4, 5, k < 2 ? winA : winB);
                        else if (k == 7) c.FillRect(wx, wy, 4, 5, winC);
                    }
                }
            }

            // Mid brick buildings with lit windows and neon signs.
            const int perMid = 152;
            for (int i = -1; i < W / perMid + 2; i++)
            {
                int bx = i * perMid;
                int bw = 104 + Mod(i * 5 + 1, 3) * 10;
                int top = 112 + Mod(i * 11 + 3, 3) * 16;
                c.FillRect(bx, top, bw, H - top, mid);
                for (int sy = top + 10; sy < H; sy += 14)
                {
                    c.FillRect(bx, sy, bw, 2, midDark);
                    for (int sx = bx + (Mod(sy / 14, 2) == 1 ? 12 : 4); sx < bx + bw - 6; sx += 22)
                        c.FillRect(sx, sy - 10, 2, 10, midDark);
                }
                c.FillRect(bx - 4, top - 6, bw + 8, 8, midLight);
                c.FillRect(bx + 14, top - 24, 26, 18, midDark);
                c.FillRect(bx + 18, top - 30, 18, 6, midDark);
                c.FillRect(bx + 16, top - 6, 2, 8, midDark);
                c.FillRect(bx + 36, top - 6, 2, 8, midDark);
                for (int wy = top + 16; wy < 200; wy += 28)
                {
                    for (int wx = bx + 10; wx < bx + bw - 22; wx += 24)
                    {
                        int k = Mod(wx * 3 + wy * 7 + i * 3, 9);
                        bool lit = k < 4;
                        c.FillRect(wx - 2, wy - 2, 20, 22, Hex("#1c1426"));
                        c.FillRect(wx, wy, 16, 18, lit ? (k == 0 ? winC : winA) : glassDark);
                        if (lit)
                        {
                            c.FillRect(wx + 2, wy + 2, 4, 6, Rgba(255, 255, 255, 115));
                            c.FillRect(wx + 7, wy, 2, 18, midDark);
                            c.FillRect(wx, wy + 8, 16, 2, midDark);
                        }
                    }
                }
                Color32 ncol = neon[Mod(i, neon.Length)];
                int nx = bx + bw - 44, ny = top + 12;
                if (Mod((int)Math.Floor(time * 9f + i * 2), 13) != 0)
                {
                    c.FillRect(nx - 5, ny - 5, 38, 24, WithAlpha(ncol, 61));
                    c.FillRect(nx - 2, ny - 2, 32, 18, Hex("#141020"));
                    c.FillRect(nx, ny, 28, 2, ncol);
                    c.FillRect(nx, ny + 12, 28, 2, ncol);
                    c.FillRect(nx, ny, 2, 14, ncol);
                    c.FillRect(nx + 26, ny, 2, 14, ncol);
                    Color32 litCol = Hex("#fff6cf");
                    if (i % 2 == 0)
                    {
                        c.FillRect(nx + 5, ny + 5, 18, 3, litCol);
                        c.FillRect(nx + 11, ny + 3, 6, 8, litCol);
                    }
                    else
                    {
                        c.FillRect(nx + 6, ny + 4, 4, 4, litCol);
                        c.FillRect(nx + 11, ny + 8, 4, 4, litCol);
                        c.FillRect(nx + 16, ny + 4, 4, 4, litCol);
                    }
                }
                if (i % 2 == 0)
                {
                    c.FillRect(bx + 6, top + 40, 2, 80, Hex("#1c1426"));
                    c.FillRect(bx + 16, top + 40, 2, 80, Hex("#1c1426"));
                    for (int ly = top + 44; ly < top + 118; ly += 8) c.FillRect(bx + 6, ly, 12, 2, Hex("#1c1426"));
                }
            }

            // Street-level lamps, traffic lights, cans and hydrants.
            const int perSt = 124;
            for (int i = -1; i < W / perSt + 2; i++)
            {
                int sx = i * perSt, bas = 214;
                if (i % 2 == 0)
                {
                    c.FillRect(sx + 9, 150, 3, bas - 150, Hex("#141020"));
                    c.FillRect(sx + 9, 148, 18, 3, Hex("#141020"));
                    c.FillRect(sx + 12, 150, 2, bas - 152, Hex("#3a3450"));
                    bool flick = Mod((int)Math.Floor(time * 3f + i), 9) == 0;
                    if (!flick)
                    {
                        c.CircleStep(sx + 25, 154, 16, HexA("#ffd682", 41), 4);
                        c.CircleStep(sx + 25, 154, 8, HexA("#ffd682", 76), 3);
                    }
                    c.FillRect(sx + 21, 151, 8, 3, flick ? Hex("#6a5a40") : winA);
                    c.FillRect(sx + 34, bas - 15, 12, 15, Hex("#2a2f3c"));
                    c.FillRect(sx + 35, bas - 15, 3, 14, Hex("#55627a"));
                    c.FillRect(sx + 33, bas - 17, 14, 3, Hex("#8a96a6"));
                }
                else
                {
                    c.FillRect(sx + 20, 138, 3, bas - 138, Hex("#141020"));
                    c.FillRect(sx + 10, 136, 16, 34, Hex("#141020"));
                    c.FillRect(sx + 11, 137, 14, 32, Hex("#2a2f3c"));
                    int cyc = Mod((int)Math.Floor(time * 0.8f + i), 3);
                    c.CircleStep(sx + 18, 143, 3, cyc == 0 ? Hex("#ff5b4a") : Hex("#4a2028"), 1);
                    c.CircleStep(sx + 18, 151, 3, cyc == 1 ? Hex("#ffe14a") : Hex("#4a4020"), 1);
                    c.CircleStep(sx + 18, 159, 3, cyc == 2 ? Hex("#6ff06a") : Hex("#1c3a28"), 1);
                    c.FillRect(sx + 36, bas - 10, 6, 10, Hex("#b03a3a"));
                    c.FillRect(sx + 34, bas - 7, 10, 2, Hex("#b03a3a"));
                }
            }

            // Near rooftop silhouettes.
            const int perNear = 176;
            for (int i = -1; i < W / perNear + 2; i++)
            {
                int nx = i * perNear, top = 226 + Mod(i * 5, 3) * 4;
                c.FillRect(nx, top, 132, H - top, near);
                c.FillRect(nx, top, 132, 3, nearEdge);
                if (i % 2 == 0)
                {
                    c.FillRect(nx + 28, top - 10, 16, 10, near);
                    c.FillRect(nx + 90, top - 18, 2, 18, near);
                    c.FillRect(nx + 86, top - 14, 10, 2, near);
                }
            }
        }

        public static void DrawFactoryBackdrop(PixelCanvas c, float time)
        {
            Color32 steelTop = Hex("#20242e"), steelFar = Hex("#343a46"), steelLow = Hex("#444c5a"), steelGlow = Hex("#5a6272");
            Color32 panel = Hex("#3c4452"), panelDark = Hex("#2b313c"), rivet = Hex("#7f8a9c");
            Color32 beam = Hex("#566070"), beamDark = Hex("#262c36"), beamLight = Hex("#7f8a9c");
            Color32 warnY = Hex("#ffb347"), warnD = Hex("#1c1e26");
            Color32 pipeA = Hex("#8a6a4a"), pipeADark = Hex("#4f3a28"), pipeB = Hex("#6a7a8c"), pipeBDark = Hex("#3a4654");
            Color32 belt = Hex("#3a4250"), beltDark = Hex("#181c24"), roller = Hex("#8a96a6");
            Color32 boxBody = Hex("#b08048"), boxLight = Hex("#e0b070"), boxTape = Hex("#f2d9a0");
            Color32 steam = Hex("#dfe8ee"), lamp = Hex("#ff9a3c");
            Color32 machineDark = Hex("#1e232c"), machineLight = Hex("#3c4656");
            c.FillRect(0, 0, W, 40, steelTop);
            c.FillRect(0, 40, W, 70, steelFar);
            c.FillRect(0, 110, W, 66, steelLow);
            c.FillRect(0, 176, W, H - 176, steelGlow);

            // Steel wall panels with rivets.
            for (int i = -1; i < W / 96 + 2; i++)
            {
                int wx = i * 96;
                c.FillRect(wx + 2, 46, 92, 160, panel);
                c.FillRect(wx + 2, 46, 92, 3, panelDark);
                c.FillRect(wx + 90, 46, 4, 160, panelDark);
                for (int ry = 58; ry < 200; ry += 26)
                {
                    c.FillRect(wx + 8, ry, 2, 2, rivet);
                    c.FillRect(wx + 84, ry, 2, 2, rivet);
                    c.FillRect(wx + 46, ry + 12, 2, 2, rivet);
                }
            }
            // Overhead truss with hazard stripes.
            for (int i = -1; i < W / 72 + 2; i++)
            {
                int bx = i * 72;
                c.FillRect(bx, 8, 72, 5, beam);
                c.FillRect(bx, 34, 72, 5, beam);
                for (int k = 0; k < 5; k++)
                {
                    c.FillRect(bx + k * 14 + 4, 13 + k * 4, 4, 4, beam);
                    c.FillRect(bx + k * 14 + 8, 13 + (4 - k) * 4, 4, 4, beam);
                }
                c.FillRect(bx, 8, 5, 31, beam);
            }
            for (int x = 0; x < W; x += 16)
            {
                c.FillRect(x, 39, 8, 3, warnY);
                c.FillRect(x + 8, 39, 8, 3, warnD);
            }
            // Vertical steel columns with hazard bases.
            for (int i = -1; i < W / 196 + 2; i++)
            {
                int cx = i * 196 + 24;
                c.FillRect(cx, 0, 22, H, beamDark);
                c.FillRect(cx + 2, 0, 18, H, beam);
                c.FillRect(cx + 3, 0, 3, H, beamLight);
                for (int ry = 26; ry < 210; ry += 22) c.FillRect(cx + 8, ry, 3, 8, beamDark);
                for (int sy = 190; sy < 214; sy += 8) c.FillRect(cx + 2, sy, 18, 4, warnY);
                for (int sy = 194; sy < 218; sy += 8) c.FillRect(cx + 2, sy, 18, 4, warnD);
            }
            // Wall pipes with flanges.
            for (int p = 0; p < 2; p++)
            {
                int py = p == 0 ? 74 : 86;
                Color32 col = p == 0 ? pipeA : pipeB;
                Color32 colDark = p == 0 ? pipeADark : pipeBDark;
                c.FillRect(0, py, W, 9, colDark);
                c.FillRect(0, py + 1, W, 6, col);
                c.FillRect(0, py + 2, W, 2, Rgba(255, 255, 255, 56));
                for (int i = -1; i < W / 64 + 2; i++)
                {
                    int fx = i * 64;
                    c.FillRect(fx, py - 2, 8, 13, colDark);
                    c.FillRect(fx + 1, py - 1, 6, 11, col);
                }
            }
            // Background conveyor belts moving boxes.
            for (int b = 0; b < 2; b++)
            {
                int by = b == 0 ? 132 : 176;
                int dir = b == 0 ? 1 : -1;
                c.FillRect(0, by, W, 12, beltDark);
                c.FillRect(0, by + 1, W, 9, belt);
                for (float x = -ModF(time * 40f * dir, 16f); x < W + 16; x += 16)
                    c.FillRect(R(x), by + 4, 6, 3, roller);
                float speed = 34f * dir;
                for (int i = -1; i < W / 90 + 2; i++)
                {
                    int bx = R(ModF(i * 90f + time * speed * 0.5f, W + 120f) - 60f);
                    c.FillRect(bx, by - 11, 18, 11, boxBody);
                    c.FillRect(bx + 1, by - 11, 16, 2, boxLight);
                    c.FillRect(bx + 7, by - 11, 3, 11, boxTape);
                }
                for (int x = 20; x < W + 120; x += 120) c.FillRect(x, by + 12, 4, 28, beamDark);
            }
            // Ambient steam bursts from wall vents.
            for (int i = -1; i < W / 128 + 2; i++)
            {
                int vx = i * 128 + 70;
                c.FillRect(vx - 7, 150, 14, 6, beamDark);
                c.FillRect(vx - 4, 151, 3, 2, rivet);
                c.FillRect(vx + 1, 151, 3, 2, rivet);
                float ph = ModF(time + i * 1.3f, 3.6f);
                if (ph < 1.2f)
                {
                    float k = ph / 1.2f;
                    for (int j = 0; j < 5; j++)
                    {
                        float age = k - j * 0.12f;
                        if (age <= 0f) continue;
                        int sy = R(150f - age * 46f - j * 2f);
                        int sx = R(vx + (float)Math.Sin(time * 4f + j * 1.7f + i) * (3f + age * 6f));
                        int r = R(3f + age * 7f);
                        c.CircleStep(sx, sy, r, WithAlpha(steam, R(0.5f * (1f - age) * 255f)), 2);
                    }
                }
            }
            // Blinking orange warning lamps.
            for (int i = -1; i < W / 148 + 2; i++)
            {
                int lx = i * 148 + 46, ly = 112;
                bool on = Mod((int)Math.Floor(time * 1.6f + i), 2) == 0;
                c.FillRect(lx - 5, ly - 5, 12, 12, beamDark);
                if (on)
                {
                    c.CircleStep(lx + 1, ly + 1, 13, HexA("#ff9632", 46), 3);
                    c.CircleStep(lx + 1, ly + 1, 6, HexA("#ff9632", 89), 2);
                }
                c.FillRect(lx - 2, ly - 2, 6, 6, on ? lamp : Hex("#5c3a20"));
                c.FillRect(lx - 1, ly - 1, 2, 2, on ? Hex("#fff0a8") : Hex("#3a2a1c"));
            }
            // Machinery silhouettes and floor steam.
            for (int i = -1; i < W / 164 + 2; i++)
            {
                int mx = i * 164, top = 204 + Mod(i * 3, 2) * 6;
                c.FillRect(mx, top, 84, H - top, machineDark);
                c.FillRect(mx + 12, top - 16, 26, 16, machineDark);
                c.FillRect(mx + 18, top - 24, 14, 8, machineDark);
                c.FillRect(mx + 4, top + 3, 72, 3, machineLight);
                c.CircleStep(mx + 60, top + 14, 7, machineDark, 2);
                c.CircleStep(mx + 60, top + 14, 5, Hex("#d6e0ea"), 2);
                c.FillRect(mx + 60, top + 10, 2, 5, Hex("#ff5b4a"));
                for (int sx = 6; sx < 74; sx += 12) c.FillRect(mx + sx, top + 22, 6, 4, warnY);
                c.CircleStep(mx + 96, 226 + R((float)Math.Sin(time * 1.5f + i) * 2f), 18, WithAlpha(steam, 46), 4);
            }
        }

        public static void DrawChemPlantBackdrop(PixelCanvas c, float time)
        {
            Color32 chemTop = Hex("#16241c"), chemFar = Hex("#24382a"), chemLow = Hex("#33492f"), chemGlow = Hex("#455c36");
            Color32 glow = Hex("#b6ff5a"), panelDark = Hex("#1c2c20"), warnSign = Hex("#ffd23d");
            Color32 tankDark = Hex("#2a3a30"), tankBody = Hex("#7a8f62"), tankLight = Hex("#b6c98a"), tankRib = Hex("#4a5c40");
            Color32 pipeDark = Hex("#2c3a30"), pipeBody = Hex("#5c7a5a"), pipeLight = Hex("#9fc48a");
            Color32 sludge = Hex("#6fd83a"), sludgeLight = Hex("#c8ff8a"), sludgeDark = Hex("#2c5a24");
            c.FillRect(0, 0, W, 44, chemTop);
            c.FillRect(0, 44, W, 66, chemFar);
            c.FillRect(0, 110, W, 64, chemLow);
            c.FillRect(0, 174, W, H - 174, chemGlow);

            // Pulsing yellow-green glow patches.
            for (int i = -1; i < W / 170 + 2; i++)
            {
                int gx = i * 170 + 60, gy = 96 + Mod(i, 2) * 44;
                float glowPulse = 0.5f + 0.5f * (float)Math.Sin(time * 1.4f + i * 1.9f);
                int r = 44 + R(glowPulse * 8f);
                c.CircleStep(gx, gy, r, WithAlpha(glow, R((0.10f + glowPulse * 0.08f) * 255f)), 5);
                c.CircleStep(gx, gy, R(r * 0.55f), WithAlpha(glow, R((0.12f + glowPulse * 0.1f) * 255f)), 4);
            }
            // Panel seams and warning signs.
            for (int x = 0; x < W; x += 80) c.FillRect(x, 40, 2, 170, panelDark);
            for (int i = -1; i < W / 220 + 2; i++)
            {
                int sx = i * 220 + 30, sy = 68;
                c.FillRect(sx - 1, sy - 1, 22, 20, Hex("#15181a"));
                c.FillRect(sx, sy, 20, 18, warnSign);
                c.FillRect(sx + 8, sy + 2, 4, 4, Hex("#15181a"));
                c.FillRect(sx + 4, sy + 9, 12, 3, Hex("#15181a"));
                c.FillRect(sx + 6, sy + 5, 3, 3, Hex("#15181a"));
                c.FillRect(sx + 11, sy + 5, 3, 3, Hex("#15181a"));
                c.FillRect(sx + 2, sy + 14, 16, 2, Hex("#15181a"));
            }
            // Storage tanks.
            for (int i = -1; i < W / 158 + 2; i++)
            {
                int tx = i * 158 + 16, tw = 62 + Mod(i * 7 + 1, 2) * 10, top = 74 + Mod(i, 2) * 16;
                c.FillRect(tx, top + 10, tw, H - top, tankDark);
                c.FillRect(tx + 3, top + 12, tw - 6, H - top, tankBody);
                c.FillRect(tx + 6, top + 14, 6, H - top, tankLight);
                c.FillRect(tx + tw - 8, top + 12, 5, H - top, tankDark);
                for (int k = 0; k < 6; k++)
                {
                    int inset = R(Math.Abs(k - 2.5f) * 5f);
                    c.FillRect(tx + inset, top + 8 - k * 2, tw - inset * 2, 3, k % 2 == 1 ? tankBody : tankLight);
                }
                for (int ry = top + 36; ry < 208; ry += 26) c.FillRect(tx + 2, ry, tw - 4, 3, tankRib);
                c.FillRect(tx + tw - 16, top + 16, 2, 120, Hex("#1c241c"));
                c.FillRect(tx + tw - 8, top + 16, 2, 120, Hex("#1c241c"));
                for (int ly = top + 22; ly < top + 132; ly += 8) c.FillRect(tx + tw - 16, ly, 10, 2, Hex("#1c241c"));
                int gx = tx + 22, gy = top + 44;
                c.CircleStep(gx, gy, 10, tankDark, 2);
                c.CircleStep(gx, gy, 8, Hex("#e8e4c8"), 2);
                c.FillRect(gx - 1, gy - 6, 2, 6, Hex("#1c241c"));
                c.FillRect(gx, gy, 5, 2, Hex("#1c241c"));
                c.FillRect(tx + 12, top + 66, 20, 18, warnSign);
                c.FillRect(tx + 13, top + 67, 18, 2, Hex("#1c241c"));
                c.FillRect(tx + 13, top + 82, 18, 1, Hex("#1c241c"));
                c.FillRect(tx + 20, top + 71, 4, 8, sludge);
                c.FillRect(tx + 18, top + 74, 8, 5, sludge);
                c.FillRect(tx + tw - 24, top - 12, 6, 18, tankDark);
                c.FillRect(tx + tw - 28, top - 14, 14, 4, tankDark);
            }
            // Overhead pipes with dripping leaks.
            c.FillRect(0, 52, W, 12, pipeDark);
            c.FillRect(0, 54, W, 8, pipeBody);
            c.FillRect(0, 55, W, 2, pipeLight);
            for (int i = -1; i < W / 92 + 2; i++)
            {
                int fx = i * 92;
                c.FillRect(fx, 50, 9, 16, pipeDark);
                c.FillRect(fx + 1, 51, 7, 14, pipeBody);
                if (i % 2 == 0)
                {
                    int lx = fx + 18 + Mod(i * 23, 40);
                    c.FillRect(lx, 60, 5, 4, pipeDark);
                    for (int d = 0; d < 3; d++)
                    {
                        float ph = ModF(time * 0.9f + d * 0.33f + i * 0.2f, 1f);
                        int dy = R(64f + ph * 150f);
                        c.FillRect(lx + 1, dy, 3, 4 + (d % 2), sludgeLight);
                        c.FillRect(lx + 1, dy + 4, 3, 3, sludge);
                    }
                    if (Mod((int)Math.Floor(time * 1.2f + i), 4) == 0)
                        c.CircleStep(lx + 14, 62, 5, WithAlpha(glow, 89), 2);
                }
            }
            // Catwalk and leaking valves.
            c.FillRect(0, 168, W, 6, panelDark);
            c.FillRect(0, 168, W, 2, tankRib);
            for (int x = 0; x < W + 24; x += 24) c.FillRect(x, 152, 2, 16, panelDark);
            c.FillRect(0, 152, W, 2, panelDark);
            for (int i = -1; i < W / 126 + 2; i++)
            {
                int vx = i * 126 + 40;
                c.FillRect(vx - 6, 158, 12, 10, tankDark);
                c.FillRect(vx - 8, 156, 16, 4, Hex("#c8503a"));
                if (ModF(time + i * 0.8f, 2.4f) < 0.5f)
                {
                    for (int k = 1; k <= 4; k++)
                        c.CircleStep(vx - k * 6 - 4, 162 + k, 2 + k, WithAlpha(sludge, R((0.5f - k * 0.09f) * 255f)), 2);
                }
            }
            // Sludge channel and bubbles.
            c.FillRect(0, 198, W, 26, panelDark);
            for (int x = 0; x < W; x += 6)
            {
                int wave = R((float)Math.Sin(x * 0.03f + time * 2f) * 2f);
                c.FillRect(x, 204 + wave, 6, 20, sludgeDark);
                c.FillRect(x, 203 + wave, 6, 3, sludge);
            }
            for (int i = 0; i < 10; i++)
            {
                int bx = R(ModF(i * 67f + time * 8f, W));
                float ph = ModF(time * 0.7f + i * 0.3f, 1f);
                c.FillRect(bx, 203 - R(ph * 7f), 3, 3, sludgeLight);
            }
            c.FillRect(0, 178, W, 30, HexA("#9be05a", 26));
            float pulse = 0.5f + 0.5f * (float)Math.Sin(time * 1.1f);
            c.FillRect(0, 0, W, H, HexA("#aae65a", R((0.035f + pulse * 0.03f) * 255f)));
        }

        public static void DrawToxicDumpBackdrop(PixelCanvas c, float time)
        {
            Color32 smogTop = Hex("#2c2a18"), smogMid = Hex("#4a4420"), smogLow = Hex("#6a6428"), smogGlow = Hex("#8a8a34");
            Color32 smogSun = Hex("#e8e06a"), bankA = Hex("#5a5626"), bankB = Hex("#3c3a1c"), bankC = Hex("#767030");
            Color32 ruinFar = Hex("#46421e"), ruinFarDark = Hex("#2e2c14"), ruinWin = Hex("#1c1a0e");
            Color32 riverDark = Hex("#2a5a1e"), sludge = Hex("#6fd83a"), sludgeLight = Hex("#c8ff8a");
            Color32 machineDark = Hex("#262414"), machineBody = Hex("#4a4830"), warnY = Hex("#ffb347");
            Color32 tankBroken = Hex("#5c6a3a"), tankBrokenLight = Hex("#8a9a5a");
            c.FillRect(0, 0, W, 50, smogTop);
            c.FillRect(0, 50, W, 60, smogMid);
            c.FillRect(0, 110, W, 60, smogLow);
            c.FillRect(0, 170, W, H - 170, smogGlow);
            c.CircleStep(372, 74, 30, WithAlpha(smogSun, 89), 4);
            c.CircleStep(372, 74, 19, WithAlpha(smogSun, 128), 3);

            // Drifting smog banks.
            Color32[] bankCols = { bankA, bankB, bankC };
            for (int band = 0; band < 3; band++)
            {
                Color32 col = WithAlpha(bankCols[band], R((0.55f - band * 0.1f) * 255f));
                for (int x = 0; x < W; x += 5)
                {
                    float wx = x + time * (6f + band * 4f);
                    int y = 34 + band * 24 + R((float)Math.Sin(wx * 0.02f + band * 2f) * 8f + (float)Math.Sin(wx * 0.05f) * 4f);
                    c.FillRect(x, y, 5, 18, col);
                }
            }
            // Ruined skyline.
            for (int i = -1; i < W / 98 + 2; i++)
            {
                int bx = i * 98, bw = 40 + Mod(i * 9 + 1, 3) * 12, top = 118 + Mod(i * 5 + 2, 4) * 14;
                c.FillRect(bx, top, bw, H - top, ruinFar);
                c.FillRect(bx + 4, top - 6, 8, 6, ruinFar);
                c.FillRect(bx + bw - 16, top - 4, 6, 4, ruinFar);
                c.FillRect(bx + bw - 8, top, 8, H - top, ruinFarDark);
                for (int wy = top + 10; wy < 190; wy += 14)
                    for (int wx = bx + 6; wx < bx + bw - 8; wx += 12)
                        if (Mod(wx + wy + i, 3) != 0) c.FillRect(wx, wy, 5, 7, ruinWin);
            }
            // Glowing sludge river.
            for (int x = 0; x < W; x += 4)
            {
                int y = R(146f + (float)Math.Sin(x * 0.016f + 1f) * 8f + (float)Math.Sin(x * 0.04f) * 3f);
                c.FillRect(x, y, 4, 30, riverDark);
                c.FillRect(x, y, 4, 5, sludge);
                if (Mod((int)Math.Floor(x / 6f) + (int)Math.Floor(time * 3f), 5) == 0) c.FillRect(x, y + 1, 4, 2, sludgeLight);
            }
            c.FillRect(0, 138, W, 26, HexA("#9be05a", 41));
            for (int i = 0; i < 14; i++)
            {
                int bx = R(ModF(i * 53f - time * 12f, W));
                int by = 150 + Mod(i * 7, 14) - R(Math.Abs((float)Math.Sin(time * 2f + i)) * 3f);
                c.FillRect(bx, by, 3, 3, i % 3 == 0 ? Hex("#e8ffb0") : sludgeLight);
            }
            // Ruined machines.
            for (int i = -1; i < W / 190 + 2; i++)
            {
                int mx = i * 190 + 12, kind = Mod(i, 3);
                if (kind == 0)
                {
                    c.FillRect(mx, 130, 10, 96, machineDark);
                    for (int k = 0; k < 8; k++) c.FillRect(mx + 10 + k * 9, 130 + k * 4, 10, 6, machineDark);
                    c.FillRect(mx + 2, 130, 3, 92, machineBody);
                    c.FillRect(mx + 10, 138, 3, 3, machineBody);
                    c.FillRect(mx + 76, 158, 2, 22, machineDark);
                    c.FillRect(mx + 72, 180, 10, 6, machineDark);
                    c.FillRect(mx + 73, 184, 8, 3, sludge);
                }
                else if (kind == 1)
                {
                    c.FillRect(mx, 168, 74, 34, machineDark);
                    c.FillRect(mx + 10, 162, 16, 8, machineDark);
                    c.FillRect(mx + 3, 170, 68, 14, tankBroken);
                    c.FillRect(mx + 4, 171, 66, 3, tankBrokenLight);
                    c.FillRect(mx + 12, 184, 50, 18, machineDark);
                    c.FillRect(mx + 4, 176, 10, 8, sludge);
                    c.FillRect(mx - 2, 182, 8, 4, sludge);
                    float ph = ModF(time * 1.4f + i, 1f);
                    c.FillRect(mx - 4, 186 + R(ph * 14f), 4, 5, sludgeLight);
                }
                else
                {
                    c.FillRect(mx + 14, 140, 22, 86, machineDark);
                    c.FillRect(mx + 8, 134, 34, 8, machineDark);
                    c.FillRect(mx + 17, 142, 4, 84, machineBody);
                    c.FillRect(mx + 16, 132, 18, 4, sludge);
                    float puff = ModF(time * 0.9f + i * 0.4f, 1f);
                    c.CircleStep(mx + 25 + R((float)Math.Sin(time + i) * 6f), 126 - R(puff * 18f), 8 + R(puff * 8f), WithAlpha(bankC, R(0.28f * (1f - puff * 0.6f) * 255f)), 3);
                }
            }
            // Near pools and broken wall stumps.
            for (int i = -1; i < W / 170 + 2; i++)
            {
                int nx = i * 170, py = 212;
                c.CircleStep(nx + 42, py, 34, WithAlpha(sludge, R((0.22f + 0.06f * (float)Math.Sin(time * 2f + i)) * 255f)), 4);
                c.FillRect(nx + 4, py - 2, 76, 12, riverDark);
                c.FillRect(nx + 6, py - 3, 72, 5, sludge);
                for (int b = 0; b < 3; b++)
                {
                    float ph = ModF(time * 1.1f + b * 0.33f + i * 0.17f, 1f);
                    int r = ph < 0.5f ? 3 : 2;
                    c.FillRect(nx + 18 + b * 22, py - 4 - R(ph * 6f), r, r, sludgeLight);
                }
                c.FillRect(nx + 100, 196 + Mod(i, 2) * 6, 34, 34, machineDark);
                c.FillRect(nx + 103, 198 + Mod(i, 2) * 6, 26, 3, machineBody);
                c.FillRect(nx + 116, 192 + Mod(i, 2) * 6, 8, 8, machineBody);
                c.FillRect(nx + 103, 208 + Mod(i, 2) * 6, 20, 3, warnY);
            }
            c.FillRect(0, 0, W, H, HexA("#a0aa46", 26));
            for (int i = 0; i < 24; i++)
            {
                int sx = R(ModF(i * 97f + (float)Math.Sin(time * 0.6f + i) * 12f, W));
                int sy = 60 + R(ModF(i * 47f - time * 8f, 150f));
                c.FillRect(sx, sy, 2, 2, i % 3 == 0 ? HexA("#c8ff8a", 204) : HexA("#a0c85a", 115));
            }
        }

        private static readonly Color32 BossWall = Hex("#5a3140");
        private static readonly Color32 BossWallDark = Hex("#321c2c");
        private static readonly Color32 BossWallLight = Hex("#80505a");
        private static readonly Color32 BossStone = Hex("#c8955c");
        private static readonly Color32 BossStoneLight = Hex("#f2d39a");
        private static readonly Color32 BossStoneDark = Hex("#7d4f39");
        private static readonly Color32 BossGold = Hex("#ffcf5a");
        private static readonly Color32 BossGoldLight = Hex("#fff2b5");
        private static readonly Color32 BossCoreDark = Hex("#8f2f24");
        private static readonly Color32 BossCore = Hex("#ff7a33");
        private static readonly Color32 BossCoreLight = Hex("#ffe28a");
        private static readonly Color32 BossDoor = Hex("#8e6a55");
        private static readonly Color32 BossDoorLight = Hex("#f5d9a6");
        private static readonly Color32 BossDoorDark = Hex("#4b2f35");
        private static readonly Color32 BossOutline = Hex("#2a1c2e");

        public static void DrawRiftBackdrop(PixelCanvas c, float time)
        {
            Color32 wallDark = Hex("#1d0f30"), wall = Hex("#3a1c52"), coreDark = Hex("#7a1f66");
            Color32 core = Hex("#ff5bd1"), coreLight = Hex("#ffd0f4");
            c.FillRect(0, 0, W, H, wallDark);
            c.FillRect(0, 120, W, 60, wall);
            c.FillRect(0, 176, W, 26, WithAlpha(coreDark, 128));
            for (int i = 0; i < 46; i++)
            {
                int sx = Mod(i * 97 + 31, W);
                int sy = Mod(i * 53 + 13, 150);
                Color32 col = WithAlpha(i % 5 == 0 ? coreLight : Hex("#d8c8f0"), R((0.35f + 0.55f * Math.Abs((float)Math.Sin(time * (0.9f + (i % 4) * 0.3f) + i))) * 255f));
                int sz = i % 6 == 0 ? 2 : 1;
                c.FillRect(sx, sy, sz, sz, col);
            }
            int cx = 336, cy = 86;
            c.CircleStep(cx, cy, 74, HexA("#7a3fb0", 64), 5);
            c.CircleStep(cx, cy, 54, coreDark, 4);
            c.CircleStep(cx, cy, 36, wallDark, 4);
            c.CircleStep(cx, cy, 22, core, 3);
            c.CircleStep(cx, cy, 11, coreLight, 2);
            c.FillRect(cx - 2, cy - 2, 4, 4, Hex("#ffffff"));
            for (int arm = 0; arm < 3; arm++)
            {
                for (int s = 0; s < 16; s++)
                {
                    float a = arm * 2.09f + s * 0.2f + time * 0.7f;
                    float r = 10f + s * 3.4f;
                    c.FillRect(R(cx + (float)Math.Cos(a) * r) - 2, R(cy + (float)Math.Sin(a) * r * 0.72f) - 2, 3, 3, s < 8 ? coreLight : core);
                }
            }
            for (int i = 0; i < 5; i++)
            {
                int x = Mod(i * 131 + 40, W + 80) - 40;
                int iy = 178 + Mod(i * 23, 30) + R((float)Math.Sin(time * 1.4f + i) * 3f);
                c.FillRect(x, iy, 34 - i * 3, 6, BossStoneDark);
                c.FillRect(x + 2, iy, 28 - i * 3, 2, BossStone);
                c.FillRect(x + 8, iy + 6, 14 - i * 2, 4, BossStone);
                c.FillRect(x + 12, iy + 10, 6, 4, BossStone);
            }
            c.FillRect(0, 196, W, H - 196, HexA("#ff5bd1", 26));
        }

        public static void DrawToxicChamber(PixelCanvas c, float time)
        {
            Color32 wallDark = Hex("#1a2820"), wall = Hex("#253c2c"), wallLight = Hex("#3c5a42");
            Color32 steelDark = Hex("#263a2e"), steel = Hex("#4f6a50"), steelLight = Hex("#8aa684");
            Color32 door = Hex("#3a5a44"), doorDark = Hex("#1c2c20"), doorLight = Hex("#9fc48a");
            Color32 outline = Hex("#101814"), gold = Hex("#ffcf4a"), goldLight = Hex("#fff2a0");
            Color32 coreDark = Hex("#2c5a24"), core = Hex("#6fd83a"), coreLight = Hex("#c8ff8a");
            c.FillRect(0, 0, W, H, wallDark);
            const int pw = 40, ph = 34;
            for (int row = 0; row < 6; row++)
            {
                int y = 8 + row * ph;
                int off = row % 2 == 1 ? pw / 2 : 0;
                for (int x = -pw + off; x < W + pw; x += pw)
                {
                    int k = row * 5 + R((x - off) / (float)pw);
                    c.FillRect(x + 1, y + 1, pw - 2, ph - 2, Mod(k, 3) == 0 ? wall : wallDark);
                    c.FillRect(x + 1, y + 1, pw - 2, 2, wallLight);
                    c.FillRect(x + 1, y + ph - 3, pw - 2, 2, doorDark);
                    c.FillRect(x + 4, y + 4, 2, 2, doorLight);
                    c.FillRect(x + pw - 6, y + 4, 2, 2, doorLight);
                    c.FillRect(x + 4, y + ph - 6, 2, 2, doorLight);
                    c.FillRect(x + pw - 6, y + ph - 6, 2, 2, doorLight);
                }
            }
            for (int x = 0; x < W; x += 16) c.FillRect(x, 190, 16, 6, Mod(x / 16, 2) == 0 ? gold : outline);
            int cx = 240;
            c.FillRect(cx - 66, 20, 132, 164, doorDark);
            c.FillRect(cx - 60, 26, 120, 152, steelDark);
            c.FillRect(cx - 56, 30, 112, 8, steel);
            c.FillRect(cx - 56, 30, 112, 2, doorLight);
            for (int i = 0; i < 3; i++)
            {
                int gx = cx - 50 + i * 34, gy = 46, gw = 30, gh = 82;
                c.FillRect(gx - 2, gy - 2, gw + 4, gh + 4, outline);
                c.FillRect(gx, gy, gw, gh, coreDark);
                int wave = R((float)Math.Sin(time * 3f + i * 1.7f) * 2f);
                c.FillRect(gx, gy + 18 + wave, gw, gh - 18 - wave, core);
                c.FillRect(gx, gy + 18 + wave, gw, 3, coreLight);
                for (int b = 0; b < 4; b++)
                {
                    float p2 = ModF(time * 0.9f + b * 0.27f + i * 0.3f, 1f);
                    int r = p2 < 0.5f ? 3 : 2;
                    c.FillRect(gx + 4 + Mod(b * 7 + i * 3, gw - 8), gy + gh - 6 - R(p2 * (gh - 26)), r, r, coreLight);
                }
                c.FillRect(gx + 3, gy + 4, 3, gh - 12, Rgba(255, 255, 255, 56));
            }
            int[] pipeX = { cx - 72, cx + 62 };
            for (int i = 0; i < 2; i++)
            {
                int px = pipeX[i];
                c.FillRect(px - 1, 0, 12, H, outline);
                c.FillRect(px, 0, 10, H, door);
                c.FillRect(px, 0, 2, H, doorLight);
                for (int py = 18; py < H; py += 38) c.FillRect(px - 2, py, 14, 4, outline);
            }
            c.FillRect(cx - 62, 132, 124, 5, gold);
            c.FillRect(cx - 62, 132, 124, 1, goldLight);
            for (int bx = cx - 56; bx < cx + 58; bx += 14) c.FillRect(bx, 134, 3, 2, outline);
            int[] pillar = { 44, 414 };
            for (int i = 0; i < 2; i++)
            {
                int px = pillar[i];
                c.FillRect(px, 12, 22, 212, doorDark);
                c.FillRect(px, 12, 4, 212, steelDark);
                c.FillRect(px + 4, 12, 2, 212, doorLight);
                for (int fy = 40; fy < 210; fy += 24) c.FillRect(px + 10, fy, 2, 14, outline);
                c.FillRect(px - 3, 20, 28, 5, gold);
                c.FillRect(px - 3, 206, 28, 5, gold);
                int ly = 92;
                float pulse = 0.5f + 0.5f * (float)Math.Sin(time * 6f + i * 2.1f);
                c.CircleStep(px + 11, ly, 18, Rgba(255, 207, 74, R(0.08f + pulse * 0.08f)), 4);
                c.FillRect(px + 3, ly - 12, 16, 24, outline);
                c.FillRect(px + 5, ly - 10, 12, 8, WithAlpha(i == 0 ? gold : core, R((0.55f + pulse * 0.45f) * 255f)));
                c.FillRect(px + 5, ly + 2, 12, 8, WithAlpha(i == 0 ? gold : core, R((0.55f + pulse * 0.45f) * 255f)));
                c.FillRect(px + 7, ly - 9, 3, 2, goldLight);
            }
            c.FillRect(0, 196, W, H - 196, HexA("#7fd83a", 31));
        }

        public static void DrawRiftChamber(PixelCanvas c, float time)
        {
            Color32 wallDark = Hex("#160b26"), wall = Hex("#3c1d58"), wallLight = Hex("#7a4a9a");
            Color32 coreDark = Hex("#5a1c66"), core = Hex("#ff5bd1"), coreLight = Hex("#ffd0f4");
            Color32 stoneDark = Hex("#3c2a5c"), doorDark = Hex("#24163a"), doorLight = Hex("#9a78c0");
            Color32 gold = Hex("#ffcf5a"), goldLight = Hex("#fff2b5");
            Color32 riftOrange = Hex("#ff8a3d"), riftIce = Hex("#7fd8ff"), riftGreen = Hex("#8fe05a");
            c.FillRect(0, 0, W, H, wallDark);
            for (int i = 0; i < 70; i++)
            {
                int sx = Mod(i * 97 + 31, W), sy = Mod(i * 53 + 17, 190);
                float tw = 0.4f + 0.6f * Math.Abs((float)Math.Sin(time * (1f + (i % 4) * 0.3f) + i));
                Color32 col = WithAlpha(i % 5 == 0 ? coreLight : (i % 3 == 0 ? Hex("#9fdcff") : Hex("#e8dcff")), R(tw * 255f));
                int sz = i % 7 == 0 ? 2 : 1;
                c.FillRect(sx, sy, sz, sz, col);
            }
            int cx = 240, cy = 104;
            c.CircleStep(cx, cy, 92, HexA("#7a3fb0", 56), 5);
            c.CircleStep(cx, cy, 74, wall, 5);
            c.CircleStep(cx, cy, 58, coreDark, 4);
            c.CircleStep(cx, cy, 46, wallDark, 4);
            c.CircleStep(cx, cy, 34, coreDark, 3);
            for (int arm = 0; arm < 3; arm++)
            {
                for (int s = 0; s < 26; s++)
                {
                    float a = arm * (float)(Math.PI * 2.0 / 3.0) + s * 0.16f + time * 0.9f;
                    float r = 14f + s * 2.6f;
                    int sx = R(cx + (float)Math.Cos(a) * r) - 2;
                    int sy = R(cy + (float)Math.Sin(a) * r * 0.72f) - 2;
                    Color32 col = s < 12 ? coreLight : (s < 20 ? core : wallLight);
                    int sz = s < 12 ? 4 : 3;
                    c.FillRect(sx, sy, sz, sz, col);
                }
            }
            int pulse = R((float)Math.Sin(time * 4f) * 2f);
            c.CircleStep(cx, cy, 16 + pulse, core, 2);
            c.CircleStep(cx, cy, 10 + pulse, coreLight, 2);
            c.CircleStep(cx, cy, 5, Hex("#ffffff"), 2);
            Color32[] orbs = { riftOrange, riftIce, riftGreen };
            for (int i = 0; i < 3; i++)
            {
                float a = time * 1.1f + i * (float)(Math.PI * 2.0 / 3.0);
                int ox = R(cx + (float)Math.Cos(a) * 82f);
                int oy = R(cy + (float)Math.Sin(a) * 46f);
                c.CircleStep(ox, oy, 13, Rgba(255, 255, 255, 26), 4);
                c.CircleStep(ox, oy, 8, BossOutline, 2);
                c.CircleStep(ox, oy, 6, orbs[i], 2);
                c.CircleStep(ox - 2, oy - 2, 2, Hex("#ffffff"), 2);
            }
            int[] pillars = { 40, 418 };
            for (int i = 0; i < 2; i++)
            {
                int px = pillars[i];
                c.FillRect(px, 10, 22, 214, doorDark);
                c.FillRect(px, 10, 4, 214, stoneDark);
                c.FillRect(px + 4, 10, 2, 214, doorLight);
                for (int fy = 38; fy < 212; fy += 24) c.FillRect(px + 10, fy, 2, 14, BossOutline);
                c.FillRect(px - 3, 16, 28, 5, gold);
                c.FillRect(px - 3, 208, 28, 5, gold);
                int ly = 94;
                float lp = 0.5f + 0.5f * (float)Math.Sin(time * 5f + i * 2.2f);
                c.CircleStep(px + 11, ly, 18, Rgba(255, 91, 209, R(0.08f + lp * 0.1f)), 4);
                c.FillRect(px + 5, ly - 12, 12, 24, BossOutline);
                c.FillRect(px + 7, ly - 10, 8, 9, WithAlpha(i == 0 ? riftOrange : riftIce, R((0.55f + lp * 0.45f) * 255f)));
                c.FillRect(px + 7, ly + 1, 8, 9, WithAlpha(i == 0 ? riftOrange : riftIce, R((0.55f + lp * 0.45f) * 255f)));
                c.FillRect(px + 9, ly - 9, 2, 2, goldLight);
            }
            c.FillRect(0, 190, W, 4, BossOutline);
            for (int x = 0; x < W; x += 16) c.FillRect(x, 190, 16, 4, Mod(x / 16, 2) == 0 ? gold : doorDark);
            c.FillRect(0, 194, W, H - 194, HexA("#ff5bd1", 26));
        }

        public static void DrawEnemy(PixelCanvas c, string type, bool hard, int x, int y, int w, int h, int facing, string mode, float timer, float time)
        {
            Color32 body, light, dark, eye;
            switch (type)
            {
                case "trash-can-bot": body = Hex("#8a96a6"); light = Hex("#d6e0ea"); dark = Hex("#3c4756"); eye = Hex("#ffd45e"); break;
                case "pipe-snake": body = Hex("#7a8f5a"); light = Hex("#c8e08a"); dark = Hex("#3a4a2c"); eye = Hex("#ffd45e"); break;
                case "sewer-rat": body = Hex("#7c7486"); light = Hex("#c6bad4"); dark = Hex("#3a3344"); eye = Hex("#ff5b6b"); break;
                case "roller-drum": body = Hex("#c9863a"); light = Hex("#ffc86a"); dark = Hex("#6a3f1c"); eye = Hex("#2a1c2e"); break;
                case "traffic-light-turret": body = Hex("#3c4654"); light = Hex("#9fb0c4"); dark = Hex("#1c2430"); eye = Hex("#ffd45e"); break;
                case "neon-sign": body = Hex("#3a2a5c"); light = Hex("#ff7ad9"); dark = Hex("#1a1030"); eye = Hex("#39e8ff"); break;
                case "steam-valve": body = Hex("#b06a3a"); light = Hex("#ffc48a"); dark = Hex("#5c321c"); eye = Hex("#e8eef2"); break;
                case "scrap-pigeon": body = Hex("#8f9bb0"); light = Hex("#dfe8f5"); dark = Hex("#4a5568"); eye = Hex("#ffd45e"); break;
                case "patrol-drone": body = Hex("#5a6a86"); light = Hex("#a8c4e8"); dark = Hex("#28344c"); eye = Hex("#39e8ff"); break;
                default: body = Hex("#6fd83a"); light = Hex("#c8ff8a"); dark = Hex("#2c6a24"); eye = Hex("#ffe66b"); break;
            }
            Color32 hardGlow = Hex("#b6ff5a");
            if (hard) { body = Hex("#3a2a55"); light = hardGlow; dark = Hex("#150f24"); }
            int cx = x + w / 2, cy = y + h / 2, face = facing >= 0 ? 1 : -1;
            bool telling = mode == "tell" && ((int)Math.Floor(time * 14f) % 2 == 0);
            Color32 warnCol = Hex("#ffd45e");

            if (type == "trash-can-bot")
            {
                bool hidden = mode == "hidden";
                int canTop = y + h - 18;
                if (!hidden)
                {
                    c.FillRect(cx - 6, y + 1, 12, 10, body);
                    c.FillRect(cx - 4, y + 2, 8, 3, light);
                    c.FillRect(cx - 9, y + 6, 4, 3, dark);
                    c.FillRect(cx + 5, y + 6, 4, 3, dark);
                    c.FillRect(cx - 4 + (face > 0 ? 1 : -1), y + 5, 3, 3, eye);
                    c.FillRect(cx + 1 + (face > 0 ? 1 : -1), y + 5, 3, 3, eye);
                    c.FillRect(face > 0 ? x + w - 3 : x - 5, y + 12, 8, 3, dark);
                    c.FillRect(face > 0 ? x + w - 2 : x - 4, y + 12, 5, 1, light);
                }
                c.FillRect(x + 1, canTop, w - 2, 18, dark);
                c.FillRect(x + 2, canTop + 1, w - 4, 16, body);
                c.FillRect(x + 3, canTop + 2, 2, 14, light);
                c.FillRect(x + 2, canTop + 5, w - 4, 1, dark);
                c.FillRect(x + 2, canTop + 10, w - 4, 1, dark);
                c.FillRect(x + 2, canTop + 15, w - 4, 1, dark);
                c.FillRect(x, canTop + 3, 2, 4, light);
                c.FillRect(x + w - 2, canTop + 3, 2, 4, light);
                if (hidden)
                {
                    int jig = timer < 0.3f ? R((float)Math.Sin(time * 50f)) : 0;
                    c.FillRect(x, canTop - 3 + jig, w, 3, dark);
                    c.FillRect(x + 2, canTop - 3 + jig, w - 4, 1, light);
                    c.FillRect(cx - 2, canTop - 5 + jig, 4, 2, body);
                }
                else if (telling) c.FillRect(cx - 2, y - 4, 4, 3, warnCol);
            }
            else if (type == "pipe-snake")
            {
                if (mode == "hidden" || mode == "tell")
                {
                    c.FillRect(x + 1, y + 2, w - 2, h, dark);
                    c.FillRect(x + 2, y + 2, w - 4, h - 2, body);
                    c.FillRect(x + 2, y + 3, w - 4, 2, light);
                    c.FillRect(x + 3, y + 4, w - 6, h - 5, Hex("#101418"));
                    c.FillRect(x + 1, y, w - 2, 3, light);
                    if (mode == "tell")
                    {
                        bool blink = ((int)Math.Floor(time * 16f)) % 2 == 0;
                        Color32 glint = blink ? warnCol : eye;
                        c.FillRect(x + w - 8, y + 8, 2, 2, glint);
                        c.FillRect(x + w - 12, y + 9, 2, 2, glint);
                    }
                }
                else
                {
                    // Tail rings trailing behind the head.
                    for (int i = 0; i < 3; i++)
                    {
                        int seg = cx - face * (w + i * 6);
                        int sy = y + 4 + R((float)Math.Sin(time * 18f + i) * 1.5f);
                        c.FillRect(seg, sy, 6, h - 6, i % 2 == 1 ? body : light);
                    }
                    c.FillRect(x - 1, y + 2, w + 2, h - 4, dark);
                    c.FillRect(x, y + 3, w, h - 6, body);
                    c.FillRect(x + 2, y + 4, w - 6, 3, light);
                    c.FillRect(face > 0 ? x + w - 7 : x + 3, y + 6, 3, 2, eye);
                    c.FillRect(face > 0 ? x + w : x - 4, y + h - 6 + R((float)Math.Sin(time * 20f)), 4, 2, Hex("#ff5b6b"));
                    if (telling) c.FillRect(cx - 2, y - 4, 4, 3, warnCol);
                }
            }
            else if (type == "sewer-rat")
            {
                int leg = (int)Math.Floor(time * 18f) % 2;
                c.FillRect(face > 0 ? x - 6 : x + w, y + 6, 6, 2, Hex("#d68a9a"));
                c.FillRect(face > 0 ? x - 8 : x + w + 2, y + 4, 2, 2, Hex("#d68a9a"));
                c.FillRect(x + 3, y + h - 2, 3, 2 + (leg == 1 ? 1 : 0), dark);
                c.FillRect(x + w - 6, y + h - 2, 3, 2 + (leg == 0 ? 1 : 0), dark);
                c.FillRect(x + 1, y + 2, w - 2, h - 4, dark);
                c.FillRect(x + 2, y + 3, w - 4, h - 6, body);
                c.FillRect(x + 4, y + 3, w - 8, 2, light);
                c.FillRect(face > 0 ? x + w - 6 : x, y + 1, 6, 5, body);
                c.FillRect(cx - 3, y, 4, 3, dark);
                c.FillRect(face > 0 ? x + w - 5 : x + 3, y + 4, 2, 2, eye);
                if (hard)
                {
                    int drip = (int)Math.Floor(time * 6f) % 2;
                    c.FillRect(x + 5, y + h - 2 + drip, 2, 2, hardGlow);
                    c.FillRect(x + w - 8, y + h - 1, 2, 2, hardGlow);
                }
            }
            else if (type == "roller-drum")
            {
                int r = w / 2;
                c.CircleStep(cx, cy, r, dark, 2);
                c.CircleStep(cx, cy, r - 2, body, 2);
                int roll = R(x * 0.25f) + (int)(time * 30f);
                for (int i = -3; i <= 3; i++)
                {
                    int sx = cx + Mod(i * 8 - roll, 24) - 12;
                    ClipCircleRect(c, sx, cy - 10, 4, 20, cx, cy, Math.Max(1, r - 2), warnCol);
                }
                for (int i = -3; i <= 3; i++)
                {
                    int sx = cx + Mod(i * 8 - roll + 4, 24) - 12;
                    ClipCircleRect(c, sx, cy - 10, 4, 20, cx, cy, Math.Max(1, r - 2), dark);
                }
                c.FillRect(cx - 3, y + 1, 6, 3, light);
                c.FillRect(cx - 1 + face * 2, cy - 1, 3, 3, eye);
                if (hard)
                {
                    int drip = (int)Math.Floor(time * 7f) % 2;
                    c.FillRect(cx - 6, y + h - 1 + drip, 2, 2, hardGlow);
                    c.FillRect(cx + 4, y + h - 2, 2, 2, hardGlow);
                }
            }
            else if (type == "traffic-light-turret")
            {
                c.FillRect(x + 2, y + h - 4, w - 4, 4, dark);
                c.FillRect(cx - 2, y + 14, 4, h - 16, dark);
                c.FillRect(cx - 1, y + 14, 2, h - 17, body);
                c.FillRect(x, y - 1, w, h - 19, warnCol);
                c.FillRect(x + 1, y + 1, w - 2, h - 23, dark);
                c.FillRect(x + 2, y + 2, w - 4, h - 25, body);
                int lampX = x + w / 2 - 3;
                bool greenOn = mode == "idle", yellowOn = mode == "yellow" && (int)Math.Floor(time * 16f) % 2 == 0, redOn = mode == "burst";
                c.CircleStep(lampX + 3, y + 5, 4, redOn ? Hex("#ff5b4a") : Hex("#4a2028"), 1);
                if (redOn) c.CircleStep(lampX + 3, y + 5, 2, Hex("#ffd0b0"), 1);
                c.CircleStep(lampX + 3, y + 11, 4, yellowOn ? Hex("#ffe14a") : Hex("#4a4020"), 1);
                if (yellowOn) c.FillRect(lampX + 2, y + 10, 2, 2, Hex("#fff6cf"));
                c.CircleStep(lampX + 3, y + 17, 4, greenOn ? Hex("#6ff06a") : Hex("#1c3a28"), 1);
                if (greenOn) c.FillRect(lampX + 2, y + 16, 2, 2, Hex("#d8ffd0"));
                c.FillRect(x + 2, y + 2, w - 4, 2, dark);
                c.FillRect(x + 2, y + 8, w - 4, 1, dark);
                c.FillRect(x + 2, y + 14, w - 4, 1, dark);
            }
            else if (type == "neon-sign")
            {
                bool flick = mode == "tell" ? (int)Math.Floor(time * 22f) % 2 == 0 : (int)Math.Floor(time * 7f) % 5 != 0;
                bool hot = mode == "fire";
                bool on = mode == "idle" ? flick : true;
                c.FillRect(x + 4, y - 6, 2, 6, dark);
                c.FillRect(x + w - 6, y - 6, 2, 6, dark);
                c.FillRect(x, y, w, h, dark);
                c.FillRect(x + 2, y + 2, w - 4, h - 4, body);
                if (on || hot) c.FillRect(x - 3, y - 3, w + 6, h + 6, HexA("#ff7ad9", hot ? 102 : 64));
                Color32 lineCol = telling ? Hex("#fff6cf") : (hot ? Hex("#ffe66b") : light);
                c.FillRect(x + 3, y + 3, w - 6, 2, lineCol);
                c.FillRect(x + 3, y + h - 5, w - 6, 2, lineCol);
                c.FillRect(x + 3, y + 3, 2, h - 6, lineCol);
                c.FillRect(x + w - 5, y + 3, 2, h - 6, lineCol);
                Color32 arrow = hot ? Hex("#ffe66b") : eye;
                int ax = cx + (on ? 0 : 1);
                c.FillRect(ax - 5, y + 12, 8, 3, arrow);
                c.FillRect(ax - 2, y + 8, 3, 3, arrow);
                c.FillRect(ax + 1, y + 15, 3, 3, arrow);
                c.FillRect(ax - 2, y + 18, 3, 3, arrow);
                if (hard)
                {
                    c.FillRect(x + 5, y + 6, 3, 3, hardGlow);
                    c.FillRect(x + w - 9, y + 21, 3, 3, hardGlow);
                }
            }
            else if (type == "steam-valve")
            {
                c.FillRect(x - 2, y + h - 5, w + 4, 5, dark);
                c.FillRect(x - 1, y + h - 5, w + 2, 2, body);
                c.FillRect(x + 2, y + h - 5, 2, 1, light);
                c.FillRect(x + w - 4, y + h - 5, 2, 1, light);
                c.FillRect(cx - 3, y + 6, 6, h - 10, dark);
                c.FillRect(cx - 2, y + 6, 4, h - 10, body);
                int wob = mode == "tell" ? R((float)Math.Sin(time * 40f)) : 0;
                c.FillRect(cx - 7 + wob, y + 2, 14, 5, Hex("#d64a3a"));
                c.FillRect(cx - 7 + wob, y + 2, 14, 2, Hex("#ffb08a"));
                c.FillRect(cx - 2 + wob, y + 1, 4, 7, warnCol);
                c.FillRect(cx - 1, y + 3, 2, 2, dark);
                if (mode == "burst")
                {
                    Color32 puff = hard ? hardGlow : Hex("#e8f4f8");
                    int p = (int)Math.Floor(time * 20f) % 2;
                    c.FillRect(cx - 4, y - 2 - p, 3, 3, puff);
                    c.FillRect(cx + 1, y - 3 + p, 3, 3, puff);
                }
            }
            else if (type == "scrap-pigeon")
            {
                bool dive = mode == "dive", flap = (int)Math.Floor(time * 12f) % 2 == 0;
                int wy = y + (dive ? 0 : (flap ? 1 : 6));
                c.FillRect(x - 2, wy, 8, 4, dark);
                c.FillRect(x + w - 6, wy, 8, 4, dark);
                c.FillRect(x - 1, wy, 5, 1, light);
                c.FillRect(x + w - 4, wy, 5, 1, light);
                c.FillRect(x + 3, y + 3, w - 6, h - 6, dark);
                c.FillRect(x + 4, y + 4, w - 8, h - 8, body);
                c.FillRect(x + 6, y + 4, w - 14, 2, light);
                c.FillRect(face > 0 ? x + w - 4 : x, y + 1, 4, 5, body);
                c.FillRect(face > 0 ? x + w : x - 2, y + 4, 2, 2, warnCol);
                c.FillRect(cx - 2, y + 5, 3, 3, eye);
                c.FillRect(cx - 1, y + 6, 1, 1, dark);
                c.FillRect(cx + 4, y + 9, 2, 2, dark);
                if (telling) c.FillRect(cx - 2, y + h + 1, 4, 3, warnCol);
            }
            else if (type == "patrol-drone")
            {
                int bob = R((float)Math.Sin(time * 6f + x * 0.1f));
                int rotor = (int)Math.Floor(time * 24f) % 2;
                c.FillRect(x + 1, y - 3 + bob, w - 2 - rotor * 4, 2, dark);
                c.FillRect(cx - 1, y - 1 + bob, 2, 3, dark);
                c.FillRect(x, y + 2 + bob, w, h - 5, dark);
                c.FillRect(x - 2, y + 6 + bob, 3, 4, dark);
                c.FillRect(x + w - 1, y + 6 + bob, 3, 4, dark);
                c.FillRect(x + 1, y + 3 + bob, w - 2, h - 7, body);
                c.FillRect(x + 3, y + 4 + bob, w - 8, 2, light);
                c.FillRect(face > 0 ? x + w - 7 : x + 3, y + 6 + bob, 4, 3, eye);
                c.FillRect(x + 4, y + h - 5 + bob, w - 8, 2, warnCol);
                if (hard) c.FillRect(cx - 2, y + 9 + bob, 4, 2, hardGlow);
                if (telling) c.FillRect(cx - 2, y - 7 + bob, 4, 3, warnCol);
            }
            else
            {
                int bob = R((float)Math.Sin(time * 5f + x * 0.08f) * 1.5f);
                int rx = w / 2 - 1, ry = h / 2 - 1;
                c.CircleStep(cx, cy + bob, ry, dark, 2);
                c.FillRect(x, cy + bob, w, ry, dark);
                c.CircleStep(cx, cy - 1 + bob, ry - 1, body, 2);
                c.FillRect(x + 2, cy - 1 + bob, w - 4, ry, body);
                c.FillRect(cx - rx + 3, cy - ry + 1 + bob, Math.Max(3, rx - 3), 3, light);
                c.FillRect(cx - rx + 2, cy - ry + 4 + bob, 2, 2, light);
                int drip = (int)Math.Floor(time * 5f + x) % 3;
                c.FillRect(cx - rx + 2, cy + bob + ry - 1 + drip, 3, 2, body);
                c.FillRect(cx + rx - 5, cy + bob + ry - 1 + (drip == 0 ? 1 : 0), 2, 2, body);
                c.FillRect(cx - 4 + (face > 0 ? 1 : 0), cy - 2 + bob, 3, 3, eye);
                c.FillRect(cx + 1 + (face > 0 ? 1 : 0), cy - 2 + bob, 3, 3, eye);
                c.FillRect(cx - 3 + (face > 0 ? 1 : 0), cy - 1 + bob, 1, 2, dark);
                c.FillRect(cx + 2 + (face > 0 ? 1 : 0), cy - 1 + bob, 1, 2, dark);
                if (hard)
                {
                    int bub = (int)Math.Floor(time * 6f + x * 0.2f) % 3;
                    c.FillRect(cx - rx + 3, cy - 1 + bob + bub * 2, 2, 2, hardGlow);
                    c.FillRect(cx + rx - 4, cy + 1 + bob - bub, 2, 2, hardGlow);
                }
                if (telling || mode == "spit") c.FillRect(cx - 2, y - 5 + bob, 4, 3, warnCol);
            }

            if (hard)
            {
                bool pulse = (int)Math.Floor(time * 8f) % 2 == 0;
                c.FillRect(cx - 1, y - 17, 2, 8, hardGlow);
                c.FillRect(cx - 3, y - 15, 6, 4, hardGlow);
                c.FillRect(cx - 1, y - 15, 2, 2, pulse ? Hex("#ffffff") : warnCol);
            }
        }

        public static void DrawEnemyShot(PixelCanvas c, string style, int x, int y, int w, int h, float vx, float vy, float time)
        {
            int cx = x + w / 2, cy = y + h / 2;
            if (style == "trash")
            {
                c.FillRect(cx - 4, cy - 4, 8, 8, Hex("#3c4756"));
                c.FillRect(cx - 3, cy - 3, 6, 5, Hex("#9fb0c4"));
                c.FillRect(cx - 2, cy - 3, 3, 2, Hex("#d6e0ea"));
                c.FillRect(cx + 1, cy + 1, 2, 2, Hex("#ffd45e"));
                return;
            }
            if (style == "can")
            {
                c.FillRect(x, y, w, h, Hex("#3c4756"));
                c.FillRect(x + 1, y + 1, w - 2, h - 2, Hex("#a8b6c8"));
                c.FillRect(x + 2, y + 1, 2, h - 3, Hex("#e0e8f2"));
                c.FillRect(x + 1, y + 3, w - 2, 1, Hex("#8a96a6"));
                c.FillRect(x + 1, y + h - 4, w - 2, 1, Hex("#8a96a6"));
                c.FillRect(x + w - 3, y + 5, 2, 2, Hex("#ffd45e"));
                c.FillRect(cx - 1, y - 6, 2, 5, HexA("#e6f0fa", 102));
                return;
            }
            if (style == "steam" || style == "gas")
            {
                bool gas = style == "gas";
                int r = Math.Max(4, w / 2);
                c.CircleStep(cx, cy, r, gas ? Hex("#6fae2e") : Hex("#c8d4dc"), 2);
                c.CircleStep(cx - 1, cy - 1, Math.Max(2, r - 2), gas ? Hex("#b6f05a") : Hex("#eef4f8"), 2);
                c.FillRect(cx - 3, cy - 3, 3, 2, gas ? Hex("#e8ffb0") : Hex("#ffffff"));
                if (gas) c.FillRect(cx, cy + 1, 2, 2, Hex("#3a6a1c"));
                return;
            }
            if (style == "light")
            {
                c.CircleStep(cx, cy, 6, HexA("#ff5a46", 64), 2);
                c.CircleStep(cx, cy, 4, Hex("#ff8a3d"), 1);
                c.CircleStep(cx, cy, 3, Hex("#ffd45e"), 1);
                c.FillRect(cx - 1, cy - 1, 2, 2, Hex("#fff6cf"));
                int sx = Math.Sign(vx), sy = Math.Sign(vy);
                c.FillRect(cx - sx * 6 - 1, cy - sy * 6 - 1, 3, 3, Hex("#ff5b4a"));
                return;
            }
            if (style == "neon")
            {
                c.CircleStep(cx, cy, 6, HexA("#ff7ad9", 61), 2);
                c.FillRect(cx - 4, cy - 2, 8, 4, Hex("#ff5bd1"));
                c.FillRect(cx - 2, cy - 4, 4, 8, Hex("#ff5bd1"));
                c.FillRect(cx - 2, cy - 1, 4, 2, Hex("#ffd0f4"));
                c.FillRect(cx - 1, cy - 1, 2, 2, Hex("#39e8ff"));
                int sx = Math.Sign(vx), sy = Math.Sign(vy);
                c.FillRect(cx - sx * 8 - 1, cy - sy * 8 - 1, 2, 2, Hex("#39e8ff"));
                return;
            }
            if (style == "drone")
            {
                c.CircleStep(cx, cy, 5, HexA("#39e8ff", 56), 2);
                c.CircleStep(cx, cy, 3, Hex("#39b6ff"), 2);
                c.FillRect(cx - 1, cy - 1, 3, 3, Hex("#ffd45e"));
                c.FillRect(cx - 1, cy - 2, 2, 2, Hex("#eaf6ff"));
                return;
            }
            if (style == "sludge")
            {
                c.CircleStep(cx, cy, Math.Max(4, w / 2), Hex("#2c6a24"), 2);
                c.CircleStep(cx, cy - 1, Math.Max(3, w / 2 - 1), Hex("#6fd83a"), 2);
                c.FillRect(cx - 3, cy - 3, 3, 2, Hex("#c8ff8a"));
                c.FillRect(cx + 1, cy + 2, 2, 2, Hex("#3a7a28"));
                c.FillRect(cx - 4, cy - h / 2 - 3, 2, 3, HexA("#6fd83a", 153));
                return;
            }
            c.CircleStep(cx, cy, Math.Max(3, w / 2), Hex("#a8b6c8"), 2);
        }

        public static void DrawHazard(PixelCanvas c, string type, int x, int y, int w, int h, string state, bool warn, bool active, int dir, float time)
        {
            if (type == "conveyor-belt")
            {
                c.FillRect(x, y - 2, w, 8, Hex("#1c2430"));
                c.FillRect(x, y - 2, w, 2, Hex("#3c4a5e"));
                c.FillRect(x, y - 2, w, 1, Hex("#ffd45e"));
                c.FillRect(x, y + 4, w, 1, Hex("#ffd45e"));
                float off = ModF(time * 44f * dir, 14f);
                for (float sx = x - 14 + (dir > 0 ? off : -off); sx < x + w + 2; sx += 14)
                {
                    int ex = R(sx), clipX = x + 1, clipY = y - 1, clipW = w - 2, clipH = 6;
                    ClipRect(c, ex, y, 3, 2, clipX, clipY, clipW, clipH, Hex("#ffb347"));
                    ClipRect(c, ex + 3 * dir, y + 2, 3, 2, clipX, clipY, clipW, clipH, Hex("#ffb347"));
                    ClipRect(c, ex, y + 4, 3, 2, clipX, clipY, clipW, clipH, Hex("#ffb347"));
                }
                c.FillRect(x - 1, y - 3, 4, 10, Hex("#8a96a6"));
                c.FillRect(x + w - 3, y - 3, 4, 10, Hex("#8a96a6"));
                return;
            }
            if (type == "steam-burst")
            {
                int cx = x + w / 2, fy = y + h;
                c.FillRect(cx - 10, fy - 4, 20, 4, Hex("#1c2430"));
                c.FillRect(cx - 8, fy - 4, 4, 2, Hex("#8a96a6"));
                c.FillRect(cx - 2, fy - 4, 4, 2, Hex("#8a96a6"));
                c.FillRect(cx + 4, fy - 4, 4, 2, Hex("#8a96a6"));
                if (warn)
                {
                    float k = 0.5f + 0.5f * (float)Math.Sin(time * 22f);
                    c.FillRect(cx - 5, fy - 8, 10, 3, Hex("#ffd45e"));
                    Color32 puff = HexA("#eef4f8", R((0.35f + k * 0.3f) * 255f));
                    c.FillRect(cx - 3, fy - 14 - R(k * 6f), 6, 6, puff);
                    c.FillRect(cx - 1, fy - 22 - R(k * 8f), 4, 5, puff);
                }
                if (active)
                {
                    c.FillRect(x - 2, y, w + 4, h, HexA("#e2eef4", 140));
                    for (int yy = y + 4; yy < fy - 4; yy += 11)
                    {
                        int off = R((float)Math.Sin(time * 14f + yy * 0.3f) * 2f);
                        c.FillRect(x + 2 + off, yy, w - 4, 6, HexA("#ffffff", 217));
                    }
                    c.FillRect(cx - 2, fy - 5, 4, 3, Hex("#ffd45e"));
                }
                return;
            }
            if (type == "pipe-leak")
            {
                int mouthX = dir > 0 ? x : x + w;
                int hh = h;
                c.FillRect(mouthX - (dir > 0 ? 8 : -2), y - 5, 10, hh + 10, Hex("#1c2430"));
                c.FillRect(mouthX - (dir > 0 ? 7 : -1), y - 4, 8, hh + 8, Hex("#8a96a6"));
                c.FillRect(mouthX - (dir > 0 ? 6 : 0), y - 3, 3, hh + 6, Hex("#d6e0ea"));
                c.FillRect(mouthX - (dir > 0 ? 3 : 1), y - 1, 2, hh + 2, Hex("#101418"));
                if (warn)
                {
                    bool blink = (int)Math.Floor(time * 16f) % 2 == 0;
                    c.FillRect(mouthX + dir * 3, y + hh / 2 - 2, 4, 4, blink ? Hex("#ffd45e") : Hex("#ff7a3d"));
                    c.FillRect(dir > 0 ? x : x + w - 8, y + 2, 8, hh - 4, HexA("#eef4f8", 102));
                }
                if (active)
                {
                    c.FillRect(x, y - 1, w, hh + 2, HexA("#e2eef4", 128));
                    int jets = Math.Max(2, w / 9);
                    for (int i = 0; i < jets; i++)
                    {
                        float t = ModF(time * 90f + i * 13f, w);
                        int sx = dir > 0 ? x + R(t) : x + w - R(t);
                        int wob = R((float)Math.Sin(time * 18f + i * 2f) * 2f);
                        c.FillRect(sx, y + hh / 2 - 2 + wob, 7, 4, HexA("#ffffff", 224));
                    }
                    c.FillRect(mouthX - 2, y + hh / 2 - 2, 4, 4, Hex("#ffd45e"));
                }
                return;
            }
            if (type == "sludge-pool")
            {
                int wave = R((float)Math.Sin(time * 4f + x * 0.09f) * 1.2f);
                c.FillRect(x - 2, y - 5, w + 4, h + 5, HexA("#9be05a", 56));
                c.FillRect(x, y + wave, w, h - wave, Hex("#2c6a24"));
                c.FillRect(x, y + wave + 1, w, 4, Hex("#6fd83a"));
                for (int sx = 2; sx < w - 3; sx += 9)
                {
                    int off = R((float)Math.Sin(time * 5f + sx) * 1.5f);
                    c.FillRect(x + sx, y + 1 + off, 4, 1, Hex("#c8ff8a"));
                }
                int bubbles = Math.Max(1, w / 16);
                for (int i = 0; i < bubbles; i++)
                {
                    float ph = ModF(time * 0.9f + i * 0.37f, 1f);
                    int r = ph < 0.5f ? 3 : 2;
                    c.FillRect(x + 4 + i * 15, y - 1 - R(ph * 6f), r, r, Hex("#c8ff8a"));
                }
            }
        }

        // __END__
    }
}
