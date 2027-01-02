using System;
using UnityEngine;

namespace Bearborne
{
    public struct RoomMapCell
    {
        public string name;
        public int col;
        public int row;
        public bool visited;
        public bool current;
    }

    public struct FileSlotView
    {
        public bool exists;
        public bool completed;
        public bool current;
        public int gems;
        public int worldsCleared;
        public int bosses;
        public int levelsCleared;
        public string sisters;
        public long updatedAt;
    }

    public struct LevelRowView
    {
        public string label;
        public string name;
        public string desc;
        public bool isTest;
        public bool cleared;
    }

    public struct CreditLineView
    {
        public string style;
        public string text;
    }

    public struct StageWorldCardView
    {
        public string id;
        public int number;
        public string name;
        public string theme;
        public string sister;
        public string bossName;
        public string firstStageLabel;
        public string firstStageName;
        public int playableStages;
        public bool hasLevels;
        public bool cleared;
        public bool sisterFree;
        public bool gemCollected;
        public string sky, mid, ground, accent;
        public string[] iconChars, iconColors, iconRows;
    }

    public struct StageFinalCardView
    {
        public string name;
        public string subtitle;
        public string sky, mid, ground, accent;
        public string[] iconChars, iconColors, iconRows;
        public int sistersFreed;
        public int sistersNeeded;
        public bool unlocked;
        public bool cleared;
    }

    public partial class SliceRenderer
    {
        public void RenderCards(PixelCanvas c, string title, string[][] cards, int selected, string footer)
        {
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(10, 7, 24, 205));
            const int panelW = 416;
            const int panelH = 224;
            int px = R((W - panelW) / 2f);
            int py = R((H - panelH) / 2f);
            c.FillRect(px + 3, py + 3, panelW, panelH, PixelCanvas.Rgba(6, 4, 16, 150));
            c.FillRect(px, py, panelW, panelH, PixelCanvas.Rgba(22, 16, 42, 245));
            c.StrokeRect(px, py, panelW, panelH, sparkGold);
            font.Draw(c, title, W / 2, py + 10, sparkCore, TextAlign.Center, true, hintShadow, 1);
            c.FillRect(px + 14, py + 26, panelW - 28, 1, primary);
            int count = cards != null ? cards.Length : 0;
            const int cardW = 190;
            const int cardH = 72;
            for (int i = 0; i < count && i < 4; i++)
            {
                int col = i % 2;
                int row = i / 2;
                int cx = px + 12 + col * (cardW + 12);
                int cy = py + 34 + row * (cardH + 8);
                bool sel = i == selected;
                c.FillRect(cx, cy, cardW, cardH, sel ? PixelCanvas.Rgba(57, 230, 255, 42) : PixelCanvas.Rgba(12, 9, 28, 190));
                c.StrokeRect(cx, cy, cardW, cardH, sel ? sparkGold : border);
                string[] lines = cards[i];
                if (lines == null) continue;
                for (int k = 0; k < lines.Length && k < 6; k++)
                {
                    font.Draw(c, lines[k] ?? "", cx + 7, cy + 7 + k * 10, sel || k == 0 ? sparkCore : text,
                        TextAlign.Left, true, hintShadow, 1);
                }
            }
            if (!string.IsNullOrEmpty(footer))
            {
                font.Draw(c, footer, W / 2, py + panelH - 15, sparkGold, TextAlign.Center, true, hintShadow, 1);
            }
        }

        public void RenderTwoColumnList(PixelCanvas c, string title, string[] options, int selected, string footer)
        {
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(10, 7, 24, 205));
            const int panelW = 436;
            const int panelH = 212;
            int px = R((W - panelW) / 2f);
            int py = R((H - panelH) / 2f);
            c.FillRect(px + 3, py + 3, panelW, panelH, PixelCanvas.Rgba(6, 4, 16, 150));
            c.FillRect(px, py, panelW, panelH, PixelCanvas.Rgba(22, 16, 42, 245));
            c.StrokeRect(px, py, panelW, panelH, sparkGold);
            font.Draw(c, title, W / 2, py + 10, sparkCore, TextAlign.Center, true, hintShadow, 1);
            c.FillRect(px + 14, py + 26, panelW - 28, 1, primary);
            int count = options != null ? options.Length : 0;
            const int colW = 208;
            for (int i = 0; i < count; i++)
            {
                int col = i % 2;
                int row = i / 2;
                int cx = px + 10 + col * colW;
                int cy = py + 38 + row * 17;
                bool sel = i == selected;
                if (sel) c.FillRect(cx, cy - 3, colW - 4, 14, PixelCanvas.Rgba(57, 230, 255, 48));
                string label = (sel ? "> " : "  ") + (options[i] ?? "");
                font.Draw(c, label, cx, cy, selected < 0 ? text : (sel ? sparkCore : dim), TextAlign.Left, true, hintShadow, 1);
            }
            if (!string.IsNullOrEmpty(footer))
            {
                font.Draw(c, footer, W / 2, py + panelH - 15, sparkGold, TextAlign.Center, true, hintShadow, 1);
            }
        }

        private static readonly string[] GemIconRows =
        {
            "....1....",
            "...121...",
            "..12321..",
            ".1234321.",
            "123454321",
            "123454321",
            ".2345432.",
            "..23432..",
            "...343...",
            "....4...."
        };

        private static readonly string[] GemRainbow = { "#ff6b6b", "#ffb347", "#ffe14a", "#6fd85a", "#39e6ff", "#b07cff" };
        private static readonly string[] GemDim = { "#3a3358", "#342e52", "#2e284a", "#292342", "#241f3c", "#1f1b36" };

        private void DrawGemIcon(PixelCanvas c, int cx, int cy, bool collected, int scale = 1)
        {
            int cols = 9, rows = GemIconRows.Length;
            int x0 = R(cx - (cols * scale) / 2f);
            int y0 = R(cy - (rows * scale) / 2f);
            string[] colors = collected ? GemRainbow : GemDim;
            for (int r = 0; r < rows; r++)
            {
                string row = GemIconRows[r];
                for (int col = 0; col < cols && col < row.Length; col++)
                {
                    char ch = row[col];
                    if (ch == '.') continue;
                    int band = ch - '1';
                    if (band < 0 || band >= colors.Length) band = 0;
                    c.FillRect(x0 + col * scale, y0 + r * scale, scale, scale, Hex(colors[band]));
                }
            }
            if (collected)
            {
                c.FillRect(x0 + 3 * scale, y0 + 2 * scale, scale, scale, Hex("#ffffff"));
                c.FillRect(x0 + 4 * scale, y0 + 1 * scale, scale, scale, Hex("#ffffff"));
            }
        }

        // Web pause / switch screen from overlays.js drawSwitchScreen.
        public void RenderSwitchScreen(PixelCanvas c, CharacterDef[] roster, string activeId, int selected,
            bool[] unlocked, string message, RoomMapCell[] rooms,
            bool showMap, int gemCount, int gemTotal)
        {
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(10, 7, 24, 224));
            c.FillRect(0, 0, W, 30, PixelCanvas.Rgba(22, 16, 42, 240));
            c.FillRect(0, 29, W, 1, sparkGold);
            font.Draw(c, "PAUSE  -  SWITCH CHARACTER", W / 2, 11, sparkCore, TextAlign.Center, true, Hex("#1a1226"), 1);

            int count = roster != null ? roster.Length : 0;
            int cardW = showMap ? 296 : 300;
            const int cardH = 34;
            const int gap = 5;
            int x = showMap ? 12 : R(W / 2f - cardW / 2f);
            const int startY = 36;
            for (int i = 0; i < count && i < 4; i++)
            {
                CharacterDef def = roster[i];
                if (def == null) continue;
                int y = startY + i * (cardH + gap);
                bool isUnlocked = unlocked == null || i >= unlocked.Length || unlocked[i];
                bool isActive = def.id == activeId;
                bool sel = i == selected;
                Color32 primary = isUnlocked ? Hex(def.colors != null && !string.IsNullOrEmpty(def.colors.primary) ? def.colors.primary : "#39e6ff") : Hex("#6b6385");
                Color32 light = isUnlocked ? Hex(def.colors != null && !string.IsNullOrEmpty(def.colors.light) ? def.colors.light : "#d6fbff") : Hex("#9b93b4");
                Color32 dark = isUnlocked ? Hex(def.colors != null && !string.IsNullOrEmpty(def.colors.dark) ? def.colors.dark : "#2a2149") : Hex("#2a2440");
                Color32 core = isUnlocked ? Hex(def.colors != null && !string.IsNullOrEmpty(def.colors.core) ? def.colors.core : "#ffffff") : Hex("#4a4463");
                Color32 gold = isUnlocked ? Hex(def.colors != null && !string.IsNullOrEmpty(def.colors.gold) ? def.colors.gold : "#ffe14a") : Hex("#3a3552");

                c.FillRect(x, y, cardW, cardH, sel ? PixelCanvas.Rgba(52, 42, 92, 245) : PixelCanvas.Rgba(24, 18, 46, 237));
                if (sel)
                {
                    c.StrokeRect(x, y, cardW, cardH, primary);
                    c.FillRect(x - 10, y + 10, 3, 14, primary);
                    c.FillRect(x - 7, y + 12, 3, 10, primary);
                    c.FillRect(x - 4, y + 14, 2, 6, primary);
                }
                else
                {
                    c.StrokeRect(x, y, cardW, cardH, Hex("#55467f"));
                }

                // Power colour swatch.
                c.FillRect(x + 8, y + 8, 18, 18, dark);
                c.FillRect(x + 10, y + 10, 14, 14, primary);
                c.FillRect(x + 13, y + 13, 8, 8, core);
                c.FillRect(x + 12, y + 12, 3, 3, gold);

                string name = string.IsNullOrEmpty(def.name) ? def.id.ToUpperInvariant() : def.name.ToUpperInvariant();
                font.Draw(c, name, x + 34, y + 7, light, TextAlign.Left, true, hintShadow, 1);
                if (isUnlocked)
                {
                    string line = (def.power ?? "").ToUpperInvariant() + " - " + (def.weaponName ?? "").ToUpperInvariant() + " - " + (def.shieldName ?? "").ToUpperInvariant();
                    font.Draw(c, line, x + 34, y + 21, light, TextAlign.Left, true, hintShadow, 1);
                }
                else
                {
                    font.Draw(c, "LOCKED - DEFEAT HER WORLD BOSS", x + 34, y + 21, Hex("#a79fbe"), TextAlign.Left, true, hintShadow, 1);
                }

                if (isUnlocked && isActive)
                {
                    font.Draw(c, "ACTIVE", x + cardW - 10, y + 7, gold, TextAlign.Right, true, hintShadow, 1);
                }
                else if (!isUnlocked)
                {
                    int lx = x + cardW - 24;
                    int ly = y + 9;
                    Color32 lockCol = Hex("#8b84a3");
                    c.FillRect(lx + 2, ly, 10, 3, lockCol);
                    c.FillRect(lx, ly + 2, 2, 7, lockCol);
                    c.FillRect(lx + 12, ly + 2, 2, 7, lockCol);
                    c.FillRect(lx, ly + 8, 14, 11, Hex("#6b6385"));
                    c.FillRect(lx + 6, ly + 12, 2, 4, Hex("#231a2b"));
                    c.FillRect(lx + 5, ly + 11, 4, 2, Hex("#a79fbe"));
                }
            }

            if (showMap && rooms != null && rooms.Length > 0) DrawRoomMap(c, rooms);

            if (!string.IsNullOrEmpty(message))
            {
                font.Draw(c, message.ToUpperInvariant(), W / 2, 194, Hex("#ff9b6a"), TextAlign.Center, true, Hex("#1a1226"), 1);
            }

            // Rainbow gem row.
            int gy = 216;
            c.FillRect(W / 2 - 108, gy - 12, 216, 24, PixelCanvas.Rgba(22, 16, 42, 224));
            c.StrokeRect(W / 2 - 108, gy - 12, 216, 24, Hex("#55467f"));
            font.Draw(c, "RAINBOW GEMS", W / 2 - 99, gy - 3, sparkGold, TextAlign.Left, true, hintShadow, 1);
            int total = Math.Max(1, gemTotal);
            int gemStart = W / 2 + 10;
            for (int i = 0; i < total; i++)
            {
                DrawGemIcon(c, gemStart + i * 12 + 3, gy - 1, i < gemCount, 1);
            }
            font.Draw(c, gemCount + "/" + gemTotal, W / 2 + 99, gy - 3, sparkCore, TextAlign.Right, true, hintShadow, 1);
            font.Draw(c, "W/S SELECT  -  J / SPACE CONFIRM  -  I RESUME  -  K STAGE SELECT",
                W / 2, 246, Hex("#cfc6e4"), TextAlign.Center, true, Hex("#1a1226"), 1);
        }

        private void DrawRoomMap(PixelCanvas c, RoomMapCell[] rooms)
        {
            // Room-grid map from overlays.js drawRoomMap: cells sit on each
            // room's column and row, with row 0 at the bottom.
            int minCol = int.MaxValue, maxCol = int.MinValue, minRow = int.MaxValue, maxRow = int.MinValue;
            string currentName = "";
            for (int i = 0; i < rooms.Length; i++)
            {
                RoomMapCell r = rooms[i];
                if (r.col < minCol) minCol = r.col;
                if (r.col > maxCol) maxCol = r.col;
                if (r.row < minRow) minRow = r.row;
                if (r.row > maxRow) maxRow = r.row;
                if (r.current && string.IsNullOrEmpty(currentName)) currentName = r.name ?? "";
            }
            int px = 312, py = 36, pw = W - px - 6;
            int maxGridW = pw - 10;
            int cols = maxCol - minCol + 1;
            int rowsCount = maxRow - minRow + 1;
            int cellW = Math.Max(3, Math.Min(12, (maxGridW - (cols - 1)) / cols));
            int cellH = Math.Max(3, Math.Min(11, (84 - (rowsCount - 1)) / rowsCount));
            int gridW = cols * cellW + (cols - 1);
            int gridH = rowsCount * cellH + (rowsCount - 1);
            int ph = 12 + gridH + 18;
            c.FillRect(px, py, pw, ph, PixelCanvas.Rgba(20, 14, 40, 237));
            c.StrokeRect(px, py, pw, ph, Hex("#55467f"));
            font.Draw(c, "ROOMS", px + 8, py + 7, sparkGold, TextAlign.Left, true, hintShadow, 1);

            int mapX = px + (pw - gridW) / 2;
            int mapY = py + 18;
            for (int i = 0; i < rooms.Length; i++)
            {
                RoomMapCell r = rooms[i];
                if (!r.visited && !r.current) continue;
                int rx = mapX + (r.col - minCol) * (cellW + 1);
                int ry = mapY + (maxRow - r.row) * (cellH + 1);
                if (r.current)
                {
                    c.FillRect(rx, ry, cellW, cellH, sparkCore);
                    c.FillRect(rx, ry, cellW, 2, sparkGold);
                }
                else
                {
                    c.FillRect(rx, ry, cellW, cellH, Hex("#4a3d7a"));
                    c.StrokeRect(rx, ry, cellW - 1, cellH - 1, Hex("#7561aa"));
                }
            }
            if (!string.IsNullOrEmpty(currentName))
            {
                font.Draw(c, currentName.ToUpperInvariant(), px + pw / 2, py + ph - 13, sparkCore, TextAlign.Center, true, hintShadow, 1);
            }
        }

        // Web stage select with header counts, three world gem slots, card
        // borders by cleared/unlocked state, and locked/final message hints.
        // Card text comes from BearborneGame.WorldCards.
        public void RenderStageSelect(PixelCanvas c, string[][] cards, int selected, int worldsCleared,
            bool[] gems, bool[] sisters, bool[] cleared, bool finalUnlocked, string fileLabel,
            string footer, string message)
        {
            c.FillRect(0, 0, W, H, Hex("#0d0920"));
            c.FillRect(0, 26, W, H - 26, Hex("#151030"));
            c.FillRect(0, 0, W, 26, Hex("#120c28"));
            c.FillRect(0, 25, W, 1, sparkGold);
            font.DrawScaled(c, "STAGE SELECT", 12, 7, 2, sparkCore, TextAlign.Left);
            if (!string.IsNullOrEmpty(fileLabel))
            {
                font.Draw(c, fileLabel, W - 12, 5, Hex("#cfc6e4"), TextAlign.Right, true, hintShadow, 1);
            }
            const int gemTotal = 3;
            int found = 0;
            for (int i = 0; i < gemTotal; i++) if (gems != null && i < gems.Length && gems[i]) found++;
            font.Draw(c, "WORLDS " + worldsCleared + "/3   GEMS " + found + "/" + gemTotal,
                W - 12, 15, sparkGold, TextAlign.Right, true, hintShadow, 1);

            int[] xs = { 10, 244, 10, 244 };
            int[] ys = { 32, 32, 134, 134 };
            const int cw = 226, ch = 96;
            for (int i = 0; i < 4; i++)
            {
                int x = xs[i], y = ys[i];
                bool sel = i == selected;
                bool have = i < gemTotal && gems != null && i < gems.Length && gems[i];
                bool isCleared = cleared != null && i < cleared.Length && cleared[i];
                if (sel) c.FillRect(x - 2, y - 2, cw + 4, ch + 4, WithAlpha(sparkGold, 52));
                c.FillRect(x, y, cw, ch, Hex("#150f2c"));
                Color32 borderCol = sel
                    ? sparkGold
                    : (i < 3
                        ? (isCleared ? Hex("#75f0a4") : Hex("#55467f"))
                        : (finalUnlocked ? (isCleared ? Hex("#75f0a4") : Hex("#ff5bd1")) : Hex("#55467f")));
                c.StrokeRect(x, y, cw, ch, borderCol);
                c.FillRect(x + 2, y + 2, cw - 4, 30, Hex("#241a44"));
                if (cards != null && i < cards.Length && cards[i] != null)
                {
                    string[] lines = cards[i];
                    for (int k = 0; k < lines.Length && k < 5; k++)
                    {
                        int ly = k == 0 ? y + 8 : y + 22 + (k - 1) * 14;
                        Color32 col;
                        if (k == 0) col = Hex("#fff3cf");
                        else if (k == 1) col = sparkGold;
                        else if (k == 2)
                        {
                            col = i == 3
                                ? (finalUnlocked ? Hex("#9be05a") : Hex("#a79fbe"))
                                : (have ? Hex("#75f0a4") : Hex("#a79fbe"));
                        }
                        else
                        {
                            col = i == 3
                                ? (finalUnlocked ? Hex("#cfc6e4") : Hex("#756c94"))
                                : Hex("#9be05a");
                        }
                        font.Draw(c, lines[k] ?? "", x + 8, ly, col, TextAlign.Left, true, hintShadow, 1);
                    }
                }
                if (i == 3)
                {
                    // Sister seal pips replace the gem slot on the final card.
                    int freed = 0;
                    if (sisters != null)
                    {
                        for (int s = 1; s < sisters.Length && s < 4; s++) if (sisters[s]) freed++;
                    }
                    for (int p = 0; p < 3; p++)
                    {
                        int sx = x + cw - 14 - p * 12;
                        int sy = y + 9;
                        bool sealedPip = p < (3 - freed);
                        c.FillRect(sx, sy, 10, 10, Hex("#0d0920"));
                        c.FillRect(sx + 1, sy + 1, 8, 8, sealedPip ? Hex("#ff5b6b") : Hex("#75f0a4"));
                        c.FillRect(sx + 4, sy + 3, 2, 4, Hex("#0d0920"));
                    }
                }
                else
                {
                    // Gem icon slot in the top-right corner.
                    DrawGemIcon(c, x + cw - 18, y + 14, have, 1);
                }
            }

            // Bottom bar: sisters and the three world gem slots.
            c.FillRect(0, 234, W, H - 234, Hex("#120c28"));
            c.FillRect(0, 234, W, 1, Hex("#55467f"));
            font.Draw(c, "SISTERS", 10, 240, sparkGold, TextAlign.Left, true, hintShadow, 1);
            int scount = sisters != null ? Math.Min(4, sisters.Length) : 0;
            for (int i = 0; i < scount; i++)
            {
                int bx = 64 + i * 26;
                bool unlocked = sisters[i];
                c.FillRect(bx, 238, 22, 20, Hex("#0d0920"));
                c.StrokeRect(bx, 238, 22, 20, unlocked ? Hex("#55467f") : Hex("#2c2548"));
                if (unlocked)
                {
                    Color32 tail = i == 0 ? Hex("#39e6ff") : Hex("#a79fbe");
                    c.FillRect(bx + 6, 243, 10, 10, tail);
                    c.FillRect(bx + 8, 241, 2, 3, tail);
                    c.FillRect(bx + 12, 241, 2, 3, tail);
                    c.FillRect(bx + 8, 246, 2, 2, Hex("#1a1226"));
                    c.FillRect(bx + 12, 246, 2, 2, Hex("#1a1226"));
                    if (i != 0) c.FillRect(bx + 18, 240, 2, 2, Hex("#75f0a4"));
                }
                else
                {
                    c.FillRect(bx + 8, 243, 8, 3, Hex("#8b84a3"));
                    c.FillRect(bx + 7, 246, 10, 7, Hex("#5b5478"));
                    c.FillRect(bx + 11, 248, 2, 3, Hex("#241d36"));
                }
            }
            font.Draw(c, "GEMS", 372, 240, sparkGold, TextAlign.Left, true, hintShadow, 1);
            for (int i = 0; i < gemTotal; i++)
            {
                bool have = gems != null && i < gems.Length && gems[i];
                DrawGemIcon(c, 404 + i * 15, 247, have, 1);
            }
            font.Draw(c, found + "/" + gemTotal, 444, 240, Hex("#fff3cf"), TextAlign.Left, true, hintShadow, 1);
            if (!string.IsNullOrEmpty(message))
            {
                font.Draw(c, message, W / 2, 262, Hex("#ff9b6a"), TextAlign.Center, true, hintShadow, 1);
            }
            else if (!string.IsNullOrEmpty(footer))
            {
                font.Draw(c, footer, W / 2, 262, Hex("#b9afd2"), TextAlign.Center, true, hintShadow, 1);
            }
        }

        // Web stage select, ported from menu-screens.js drawSelect,
        // drawWorldCard and drawFinalCard.
        public void RenderStageSelect(PixelCanvas c, string heading, string fileLabel, int worldsCleared,
            int gemsFound, int gemTotal, bool[] gems, StageWorldCardView[] worlds, StageFinalCardView finalCard,
            bool[] sisters, int selected, string footer, string message)
        {
            float t = Time.unscaledTime;
            c.FillRect(0, 0, W, H, Hex("#0d0920"));
            c.FillRect(0, 26, W, H - 26, Hex("#151030"));
            Color32 stripe = PixelCanvas.Rgba(255, 255, 255, 6);
            for (int i = -H; i < W; i += 24)
            {
                for (int y = 0; y < H; y += 4) c.FillRect(i + y, y, 8, 2, stripe);
            }
            c.FillRect(0, 0, W, 26, Hex("#120c28"));
            c.FillRect(0, 25, W, 1, sparkGold);
            string title = string.IsNullOrEmpty(heading) ? "STAGE SELECT" : heading;
            font.DrawScaled(c, title, 14, 10, 2, Hex("#3a1f5c"), TextAlign.Left);
            font.DrawScaled(c, title, 12, 8, 2, Hex("#ffe66b"), TextAlign.Left);
            if (!string.IsNullOrEmpty(fileLabel))
            {
                font.Draw(c, fileLabel, W - 12, 6, Hex("#cfc6e4"), TextAlign.Right, true, hintShadow, 1);
            }
            int total = Math.Max(1, gemTotal);
            font.Draw(c, "WORLDS " + worldsCleared + "/3   GEMS " + gemsFound + "/" + total,
                W - 12, 16, Hex("#ffe66b"), TextAlign.Right, true, hintShadow, 1);

            int[] xs = { 10, 244, 10, 244 };
            int[] ys = { 32, 32, 134, 134 };
            const int cw = 226, ch = 96;
            for (int i = 0; i < 4; i++)
            {
                int x = xs[i], y = ys[i];
                bool sel = i == selected;
                if (sel)
                {
                    float pulse = 0.5f + 0.5f * (float)Math.Sin(t * 5f);
                    c.FillRect(x - 2, y - 2, cw + 4, ch + 4,
                        WithAlpha(sparkGold, R((0.18f + pulse * 0.14f) * 255f)));
                }
                if (i < 3)
                {
                    StageWorldCardView w = worlds != null && i < worlds.Length ? worlds[i] : new StageWorldCardView();
                    DrawStageWorldCard(c, w, x, y, cw, ch, sel, t);
                }
                else
                {
                    DrawStageFinalCard(c, finalCard, x, y, cw, ch, sel, t);
                }
            }

            // Bottom bar: sisters, gems, message and hints.
            c.FillRect(0, 234, W, H - 234, Hex("#120c28"));
            c.FillRect(0, 234, W, 1, Hex("#55467f"));
            font.Draw(c, "SISTERS", 10, 242, sparkGold, TextAlign.Left, true, hintShadow, 1);
            string[] bears = { "kanu", "cinder", "lumi", "posey" };
            for (int i = 0; i < 4; i++)
            {
                int bx = 64 + i * 26;
                bool unlocked = sisters == null || i >= sisters.Length || sisters[i];
                c.FillRect(bx, 238, 22, 20, Hex("#0d0920"));
                Color32 border = unlocked ? Hex("#55467f") : Hex("#2c2548");
                c.FillRect(bx, 238, 22, 1, border);
                c.FillRect(bx, 257, 22, 1, border);
                c.FillRect(bx, 238, 1, 20, border);
                c.FillRect(bx + 21, 238, 1, 20, border);
                MenuBear(c, bears[i], "idle-front", 0, bx + 11, 258, 26, unlocked ? 1f : 0.22f);
                if (!unlocked) MenuPadlock(c, bx + 7, 244, 1, "#8b84a3", "#3a3358");
                if (unlocked && i != 0) c.FillRect(bx + 18, 240, 2, 2, Hex("#75f0a4"));
            }
            font.Draw(c, "GEMS", 372, 242, sparkGold, TextAlign.Left, true, hintShadow, 1);
            for (int i = 0; i < total; i++)
            {
                bool have = gems != null && i < gems.Length && gems[i];
                DrawGemIcon(c, 402 + i * 15, 247, have, 1);
            }
            font.Draw(c, gemsFound + "/" + total, 442, 243, Hex("#fff3cf"), TextAlign.Left, true, hintShadow, 1);
            if (!string.IsNullOrEmpty(message))
            {
                MenuOutlined(c, message, W / 2, 261, Hex("#ff9b6a"), Hex("#120a28"), TextAlign.Center);
            }
            else if (!string.IsNullOrEmpty(footer))
            {
                MenuOutlined(c, footer, W / 2, 261, Hex("#b9afd2"), Hex("#120a28"), TextAlign.Center);
            }
        }

        private void DrawStageWorldCard(PixelCanvas c, StageWorldCardView w, int x, int y, int cw, int ch,
            bool selected, float t)
        {
            Color32 accent = Hex(string.IsNullOrEmpty(w.accent) ? "#ffd45e" : w.accent);
            Color32 border = selected ? sparkGold : (w.cleared ? Hex("#75f0a4") : Hex("#55467f"));
            MenuPanel(c, x, y, cw, ch, Hex("#150f2c"), border,
                selected ? PixelCanvas.Rgba(255, 230, 107, 89) : PixelCanvas.Rgba(255, 255, 255, 13));
            c.FillRect(x + 2, y + 2, cw - 4, 38, Hex(string.IsNullOrEmpty(w.sky) ? "#241a44" : w.sky));
            c.FillRect(x + 2, y + 26, cw - 4, 22,
                WithAlpha(Hex(string.IsNullOrEmpty(w.mid) ? "#4a3a78" : w.mid), 140));
            Color32 accentA = WithAlpha(accent, 77);
            if (w.id == "w1")
            {
                for (int dx = 0; dx < cw - 4; dx += 4)
                {
                    int dy = R(10f + (float)Math.Sin(dx * 0.07f + 0.5f) * 4f);
                    c.FillRect(x + 2 + dx, y + 2 + 20 - dy + 12, 4, 40, accentA);
                }
            }
            else if (w.id == "w2")
            {
                for (int i = 0; i < 5; i++)
                {
                    int peakX = x + 100 + i * 26;
                    int ph = 14 + (i % 3) * 7;
                    for (int k = 0; k < ph; k++) c.FillRect(peakX - k + ph, y + 28 - k + 12, k * 2 + 1, 1, accentA);
                }
            }
            else
            {
                for (int i = 0; i < 6; i++)
                {
                    int bx = x + 146 + i * 13;
                    int bh = 10 + ((i * 7) % 13);
                    c.FillRect(bx, y + 40 - bh, 9, bh, accentA);
                }
            }
            c.FillRect(x + 2, y + ch - 16, cw - 4, 14,
                WithAlpha(Hex(string.IsNullOrEmpty(w.ground) ? "#3a2a5a" : w.ground), 128));

            int px = x + 6, py = y + 9;
            const int ps = 58;
            MenuPanel(c, px, py, ps, ps, Hex("#0d0920"), accent, default(Color32));
            c.FillRect(px + 2, py + 2, ps - 4, 14, PixelCanvas.Rgba(255, 255, 255, 10));
            DrawMenuBossIcon(c, w.iconChars, w.iconColors, w.iconRows, px + 5, py + 9, 3);
            c.FillRect(px, py, 12, 11, accent);
            font.Draw(c, w.number > 0 ? w.number.ToString() : "", px + 4, py + 2, Hex("#150f2c"));
            if (w.cleared)
            {
                c.FillRect(px - 1, py + ps - 12, ps + 2, 12, sparkGold);
                font.Draw(c, "CLEARED", px + ps / 2, py + ps - 10, Hex("#2a1a08"), TextAlign.Center);
            }
            DrawGemIcon(c, x + cw - 18, y + 14, w.gemCollected, 1);
            if (w.gemCollected)
            {
                int sp = ((int)Math.Floor(t * 6f)) % 4;
                if (sp < 0) sp += 4;
                c.FillRect(x + cw - 26 + sp, y + 5 + (sp % 2), 1, 1, Hex("#ffffff"));
            }

            int tx = x + 70;
            font.Draw(c, w.name ?? "", tx, y + 9, Hex("#fff3cf"));
            font.Draw(c, w.theme ?? "", tx, y + 21, accent);
            font.Draw(c, "BOSS " + (w.bossName ?? ""), tx, y + 33, sparkGold);
            if (w.cleared) font.Draw(c, "CLEARED", tx, y + 45, Hex("#75f0a4"));
            else if (w.hasLevels)
            {
                int count = Math.Max(1, w.playableStages);
                string openText = count > 1 ? "OPEN - " + count + " STAGES" : "OPEN - PLAY STAGE";
                font.Draw(c, openText, tx, y + 45, Hex("#9be05a"));
            }
            else font.Draw(c, "COMING SOON", tx, y + 45, Hex("#a79fbe"));
            font.Draw(c, "SISTER " + (w.sister ?? "").ToUpperInvariant() + ": " + (w.sisterFree ? "FREE" : "LOCKED"),
                tx, y + 57, w.sisterFree ? accent : Hex("#a79fbe"));
            string firstLabel = string.IsNullOrEmpty(w.firstStageLabel) ? "STAGE" : w.firstStageLabel;
            string stageText = w.hasLevels ? firstLabel + ": " + (w.firstStageName ?? "") : "NO STAGES LOADED YET";
            font.Draw(c, stageText, x + 9, y + ch - 11, w.hasLevels ? Hex("#cfc6e4") : Hex("#756c94"));
            if (w.playableStages > 0)
            {
                font.Draw(c, w.playableStages + " STAGE" + (w.playableStages == 1 ? "" : "S"), x + cw - 8, y + ch - 11,
                    Hex("#cfc6e4"), TextAlign.Right);
            }
        }

        private void DrawStageFinalCard(PixelCanvas c, StageFinalCardView f, int x, int y, int cw, int ch,
            bool selected, float t)
        {
            Color32 border = selected ? sparkGold : (f.unlocked ? (f.cleared ? Hex("#75f0a4") : Hex("#ff5bd1")) : Hex("#55467f"));
            MenuPanel(c, x, y, cw, ch, Hex("#100a22"), border,
                selected ? PixelCanvas.Rgba(255, 230, 107, 89) : PixelCanvas.Rgba(255, 255, 255, 13));
            c.FillRect(x + 2, y + 2, cw - 4, 40, Hex(string.IsNullOrEmpty(f.sky) ? "#1a0b2e" : f.sky));
            c.FillRect(x + 2, y + 28, cw - 4, 24,
                WithAlpha(Hex(string.IsNullOrEmpty(f.mid) ? "#4a1250" : f.mid), 153));

            int px = x + 6, py = y + 9;
            const int ps = 58;
            MenuPanel(c, px, py, ps, ps, Hex("#0b0718"), f.unlocked ? Hex("#ff5bd1") : Hex("#5a4a86"), default(Color32));
            DrawMenuBossIcon(c, f.iconChars, f.iconColors, f.iconRows, px + 5, py + 9, 3);
            float pulse = 0.5f + 0.5f * (float)Math.Sin(t * 5f);
            if (!f.unlocked)
            {
                c.FillRect(px + 1, py + 1, ps - 2, ps - 2, PixelCanvas.Rgba(8, 5, 18, 158));
                Color32 chain = Hex("#8b84a3");
                for (int i = 0; i < 5; i++)
                {
                    c.FillRect(px + 15 + i * 7, py + 12, 5, 3, chain);
                    c.FillRect(px + 15 + i * 7, py + 43, 5, 3, chain);
                }
                c.FillRect(px + 10, py + 23, 38, 3, chain);
                c.FillRect(px + 10, py + 32, 38, 3, chain);
                MenuPadlock(c, px + 20, py + 18, 2, "#c9c2de", "#4a4463");
            }
            else
            {
                int alpha = R((0.35f + pulse * 0.4f) * 255f);
                c.FillRect(px + 1, py + 1, ps - 2, 2, WithAlpha(Hex("#ff5bd1"), alpha));
                c.FillRect(px + 1, py + ps - 3, ps - 2, 2, WithAlpha(Hex("#ff5bd1"), alpha));
            }
            c.FillRect(px, py, 20, 11, f.unlocked ? Hex("#ff5bd1") : Hex("#5a4a86"));
            font.Draw(c, "FB", px + 4, py + 2, f.unlocked ? Hex("#2a0a24") : Hex("#d6cfe8"));

            int need = f.sistersNeeded > 0 ? f.sistersNeeded : 3;
            for (int i = 0; i < need; i++)
            {
                int sx = x + cw - 14 - i * 12;
                int sy = y + 9;
                bool sealedPip = i < (need - f.sistersFreed);
                c.FillRect(sx, sy, 10, 10, Hex("#0d0920"));
                c.FillRect(sx + 1, sy + 1, 8, 8, sealedPip ? Hex("#ff5b6b") : Hex("#75f0a4"));
                c.FillRect(sx + 4, sy + 3, 2, 4, Hex("#0d0920"));
            }

            int tx = x + 70;
            font.Draw(c, string.IsNullOrEmpty(f.name) ? "FINAL BOSS" : f.name, tx, y + 9, Hex("#fff3cf"));
            font.Draw(c, f.subtitle ?? "", tx, y + 21, Hex("#ff8ad8"));
            font.Draw(c, "SISTERS FREED " + f.sistersFreed + "/" + need, tx, y + 33, sparkGold);
            if (f.unlocked)
            {
                if (f.cleared) font.Draw(c, "CLEARED", tx, y + 45, Hex("#75f0a4"));
                else font.Draw(c, "OPEN - ALL SISTERS FREE", tx, y + 45, pulse > 0.4f ? Hex("#ffe66b") : Hex("#ff9be0"));
            }
            else font.Draw(c, "LOCKED", tx, y + 45, Hex("#ff7a6b"));
            font.Draw(c, f.unlocked ? (f.cleared ? "GAME COMPLETE" : "FINAL BATTLE") : "FREE ALL 3 SISTERS",
                tx, y + 57, f.unlocked ? (f.cleared ? sparkGold : Hex("#9be05a")) : Hex("#a79fbe"));
            font.Draw(c, f.unlocked ? (f.cleared ? "FINAL BOSS DEFEATED" : "ENTER THE HEART OF THE RIFT") : "SEALED BY THREE SISTERS",
                x + 9, y + ch - 11, f.unlocked ? Hex("#cfc6e4") : Hex("#756c94"));
        }

        private void DrawMenuBossIcon(PixelCanvas c, string[] chars, string[] colors, string[] rows, int x, int y, int scale)
        {
            if (rows == null) return;
            for (int r = 0; r < rows.Length; r++)
            {
                string row = rows[r] ?? "";
                for (int col = 0; col < row.Length; col++)
                {
                    char ch = row[col];
                    if (ch == '.' || ch == ' ') continue;
                    int idx = -1;
                    if (chars != null)
                    {
                        for (int k = 0; k < chars.Length; k++)
                        {
                            if (!string.IsNullOrEmpty(chars[k]) && chars[k][0] == ch) { idx = k; break; }
                        }
                    }
                    if (idx < 0 || colors == null || idx >= colors.Length) continue;
                    c.FillRect(x + col * scale, y + r * scale, scale, scale, Hex(colors[idx]));
                }
            }
        }

        private static uint OptionsHash32(uint n)
        {
            unchecked
            {
                uint x = n + 0x7ed55d16u;
                x ^= x << 13;
                x ^= x >> 17;
                x ^= x << 5;
                return x;
            }
        }

        private void DrawOptionsStars(PixelCanvas c, float t)
        {
            for (int i = 0; i < 24; i++)
            {
                uint h = OptionsHash32((uint)(i * 17 + 3));
                int x = (int)(h % (uint)W);
                int y = (int)((h >> 9) % 70u);
                float tw = 0.45f + 0.55f * Math.Abs((float)Math.Sin(t * (1.2f + (i % 5) * 0.35f) + i));
                int size = ((h >> 17) % 7u == 0u) ? 2 : 1;
                Color32 col = i % 9 == 0 ? Hex("#ffe66b") : (i % 4 == 0 ? Hex("#9fdcff") : Hex("#fff6e0"));
                c.FillRect(x, y, size, size, WithAlpha(col, PixelCanvas.RoundI(0.5f * tw * 255f)));
            }
        }

        private void DrawOptionsBolt(PixelCanvas c, int x, int y, Color32 color)
        {
            c.FillRect(x + 3, y, 3, 2, color);
            c.FillRect(x + 2, y + 2, 3, 2, color);
            c.FillRect(x + 1, y + 4, 5, 2, color);
            c.FillRect(x + 2, y + 6, 3, 2, color);
            c.FillRect(x + 1, y + 8, 2, 2, color);
        }

        private void DrawOptionsOutlined(PixelCanvas c, string text, int x, int y, Color32 color, Color32 outline)
        {
            for (int oy = -1; oy <= 1; oy++)
            {
                for (int ox = -1; ox <= 1; ox++)
                {
                    if (ox == 0 && oy == 0) continue;
                    font.Draw(c, text, x + ox, y + oy, outline, TextAlign.Center);
                }
            }
            font.Draw(c, text, x, y, color, TextAlign.Center);
        }

        // Web Options layout: starfield header, left labels with a bolt cursor,
        // volume bars, arrow rows, contextual notes and no BACK row.
        public void RenderOptions(PixelCanvas c, SaveOptions opts, int selected, bool hasCurrentProgress, int currentSlot)
        {
            SaveOptions o = opts ?? new SaveOptions();
            int sel = ((selected % 4) + 4) % 4;
            c.FillRect(0, 0, W, H, Hex("#0d0920"));
            c.FillRect(0, 34, W, H - 34, Hex("#151030"));
            DrawOptionsStars(c, Time.unscaledTime);
            c.FillRect(0, 0, W, 32, Hex("#120c28"));
            c.FillRect(0, 31, W, 1, Hex("#ffd45e"));
            font.DrawScaled(c, "OPTIONS", 14, 8, 2, Hex("#3a1f5c"), TextAlign.Left);
            font.DrawScaled(c, "OPTIONS", 12, 6, 2, Hex("#ffe66b"), TextAlign.Left);

            int px = 44, py = 46, pw = W - 88, ph = 164;
            c.FillRect(px, py, pw, ph, Hex("#17122e"));
            Color32 inner = PixelCanvas.Rgba(255, 255, 255, 15);
            c.FillRect(px + 1, py + 1, pw - 2, 1, inner);
            c.FillRect(px + 1, py + 1, 1, ph - 2, inner);
            c.StrokeRect(px, py, pw, ph, Hex("#6a55a0"));

            string[] labels = { "MUSIC VOLUME", "SOUND VOLUME", "PIXEL SCALE", "MAZE MAP" };
            for (int i = 0; i < 4; i++)
            {
                int y = 62 + i * 38;
                bool isSel = sel == i;
                if (isSel)
                {
                    c.FillRect(50, y - 8, W - 100, 34, PixelCanvas.Rgba(255, 212, 94, 23));
                    DrawOptionsBolt(c, 54, y + 1, Hex("#ffe66b"));
                }
                Color32 labelColor = isSel ? Hex("#ffe66b") : Hex("#fff3cf");
                font.DrawScaled(c, labels[i], 72, y + 2, 2, Hex("#120a2a"), TextAlign.Left);
                font.DrawScaled(c, labels[i], 70, y, 2, labelColor, TextAlign.Left);

                if (i <= 1)
                {
                    float value = i == 0 ? o.musicVolume : o.sfxVolume;
                    if (float.IsNaN(value)) value = 0f;
                    value = Math.Max(0f, Math.Min(1f, value));
                    int bx = 260, bw = 128, bh = 12, by = y + 1;
                    c.FillRect(bx - 2, by - 2, bw + 4, bh + 4, Hex("#0d0920"));
                    c.FillRect(bx, by, bw, bh, Hex("#2a2149"));
                    int fill = PixelCanvas.RoundI(value * bw);
                    if (fill > 0)
                    {
                        c.FillRect(bx, by, fill, bh, i == 0 ? Hex("#39e6ff") : Hex("#ffd45e"));
                        c.FillRect(bx, by, fill, 2, i == 0 ? Hex("#d6fbff") : Hex("#fff3a8"));
                    }
                    c.StrokeRect(bx - 2, by - 2, bw + 4, bh + 4, isSel ? Hex("#ffe66b") : Hex("#55467f"));
                    font.DrawScaled(c, PixelCanvas.RoundI(value * 100f) + "%", 446, y, 2, Hex("#fff3cf"), TextAlign.Right);
                }
                else
                {
                    string val;
                    if (i == 2)
                    {
                        string ps = o.pixelScale ?? "auto";
                        val = string.Equals(ps, "auto", StringComparison.OrdinalIgnoreCase) ? "AUTO" : ps.ToUpperInvariant() + "X";
                    }
                    else
                    {
                        val = o.mazeMap ? "ON" : "OFF";
                    }
                    Color32 arrowColor = isSel ? Hex("#39e6ff") : Hex("#756c94");
                    Color32 valueColor = isSel ? Hex("#39e6ff") : Hex("#cfc6e4");
                    font.DrawScaled(c, "<", 320, y, 2, arrowColor, TextAlign.Left);
                    font.DrawScaled(c, val, 372, y, 2, valueColor, TextAlign.Center);
                    font.DrawScaled(c, ">", 420, y, 2, arrowColor, TextAlign.Left);
                }
            }

            string note = sel == 2
                ? "AUTO FITS THE WINDOW WITH WHOLE-PIXEL SCALING"
                : (sel == 3 ? "VISITED ROOMS MAP ON PAUSE AND ROOM NAMES" : "CHANGES SAVE AUTOMATICALLY");
            DrawOptionsOutlined(c, note, W / 2, 220, Hex("#cfc6e4"), Hex("#120a28"));
            string desc = hasCurrentProgress
                ? "SAVED IN FILE " + (currentSlot + 1) + " AND FOR THE NEXT START"
                : "SAVED FOR THE NEXT START";
            DrawOptionsOutlined(c, desc, W / 2, 232, Hex("#756c94"), Hex("#120a28"));
            DrawOptionsOutlined(c, "W/S ROW   A/D CHANGE   K BACK", W / 2, 258, Hex("#b9afd2"), Hex("#120a28"));
        }

        // Web How To Play layout: header band with page counter, centred title,
        // divider, centred lines, page dots and keyboard/gamepad footers.
        public void RenderHowTo(PixelCanvas c, string title, string[] lines, int pageIndex, int pageCount)
        {
            int total = Math.Max(1, pageCount);
            int idx = Math.Max(0, Math.Min(total - 1, pageIndex));
            c.FillRect(0, 0, W, H, Hex("#0d0920"));
            c.FillRect(0, 32, W, H - 32, Hex("#151030"));
            DrawOptionsStars(c, Time.unscaledTime);
            c.FillRect(0, 0, W, 32, Hex("#120c28"));
            c.FillRect(0, 31, W, 1, Hex("#ffd45e"));
            font.DrawScaled(c, "HOW TO PLAY", 14, 8, 2, Hex("#3a1f5c"), TextAlign.Left);
            font.DrawScaled(c, "HOW TO PLAY", 12, 6, 2, Hex("#ffe66b"), TextAlign.Left);
            font.Draw(c, (idx + 1) + " / " + total, W - 12, 10, Hex("#cfc6e4"), TextAlign.Right);

            int px = 26, py = 42, pw = W - 52, ph = 182;
            c.FillRect(px, py, pw, ph, Hex("#17122e"));
            Color32 inner = PixelCanvas.Rgba(255, 255, 255, 15);
            c.FillRect(px + 1, py + 1, pw - 2, 1, inner);
            c.FillRect(px + 1, py + 1, 1, ph - 2, inner);
            c.StrokeRect(px, py, pw, ph, Hex("#6a55a0"));
            string heading = title ?? "";
            font.DrawScaled(c, heading, W / 2 + 2, 56, 2, Hex("#3a1f5c"), TextAlign.Center);
            font.DrawScaled(c, heading, W / 2, 54, 2, Hex("#ffe66b"), TextAlign.Center);
            c.FillRect(48, 74, W - 96, 1, Hex("#55467f"));
            if (lines != null)
            {
                for (int i = 0; i < lines.Length; i++)
                {
                    if (lines[i] == null) continue;
                    font.Draw(c, lines[i], W / 2, 86 + i * 17, Hex("#f4efe4"), TextAlign.Center);
                }
            }
            for (int i = 0; i < total; i++)
            {
                int x = W / 2 - (total * 10) / 2 + i * 10 + 3;
                c.FillRect(x, 206, 5, 5, i == idx ? Hex("#ffe66b") : Hex("#55467f"));
            }
            DrawOptionsOutlined(c, "A/D: PAGE   J: NEXT   K: BACK", W / 2, 236, Hex("#b9afd2"), Hex("#120a2a"));
            DrawOptionsOutlined(c, "GAMEPAD: D-PAD LEFT/RIGHT: PAGE   A: NEXT   B: BACK", W / 2, 252, Hex("#b9afd2"), Hex("#120a2a"));
        }

        // ---------- shared web menu helpers ----------

        private PixelCanvas menuScratch;

        private void MenuPanel(PixelCanvas c, int x, int y, int w, int h, Color32 fill, Color32 border, Color32 inner)
        {
            c.FillRect(x, y, w, h, fill);
            if (inner.a > 0)
            {
                c.FillRect(x + 1, y + 1, w - 2, 1, inner);
                c.FillRect(x + 1, y + 1, 1, h - 2, inner);
            }
            c.StrokeRect(x, y, w, h, border);
        }

        private void MenuStars(PixelCanvas c, float t, int count, int maxY, float alpha)
        {
            if (maxY < 1) maxY = 1;
            for (int i = 0; i < count; i++)
            {
                uint h = OptionsHash32((uint)(i * 17 + 3));
                int x = (int)(h % (uint)W);
                int y = (int)((h >> 9) % (uint)maxY);
                float tw = 0.45f + 0.55f * Math.Abs((float)Math.Sin(t * (1.2f + (i % 5) * 0.35f) + i));
                int size = ((h >> 17) % 7u == 0u) ? 2 : 1;
                Color32 col = i % 9 == 0 ? Hex("#ffe66b") : (i % 4 == 0 ? Hex("#9fdcff") : Hex("#fff6e0"));
                c.FillRect(x, y, size, size, WithAlpha(col, PixelCanvas.RoundI(alpha * tw * 255f)));
            }
        }

        private void MenuDuneStrip(PixelCanvas c, float baseY, float amp, float freq, float phase, string colorHex, string shadeHex)
        {
            Color32 col = Hex(colorHex);
            Color32 shade = string.IsNullOrEmpty(shadeHex) ? default(Color32) : Hex(shadeHex);
            for (int x = 0; x < W; x += 4)
            {
                float wave = (float)Math.Sin(x * freq + phase) * amp +
                             (float)Math.Sin(x * freq * 2.3f + phase * 1.7f) * amp * 0.3f;
                int y = R(baseY + wave);
                c.FillRect(x, y, 4, H - y, col);
                if (shade.a > 0) c.FillRect(x, y, 4, 2, shade);
            }
        }

        private void MenuCircle(PixelCanvas c, int cx, int cy, int radius, Color32 color)
        {
            int rr = radius * radius;
            for (int y = -radius; y <= radius; y++)
            {
                for (int x = -radius; x <= radius; x++)
                {
                    if (x * x + y * y <= rr) c.FillRect(cx + x, cy + y, 1, 1, color);
                }
            }
        }

        private void MenuPadlock(PixelCanvas c, int x, int y, int scale, string colorHex, string bodyHex)
        {
            Color32 color = Hex(colorHex);
            Color32 body = Hex(bodyHex);
            c.FillRect(x + 2 * scale, y, 5 * scale, scale, color);
            c.FillRect(x + scale, y + scale, 2 * scale, scale, color);
            c.FillRect(x + 6 * scale, y + scale, 2 * scale, scale, color);
            c.FillRect(x, y + 2 * scale, scale, 5 * scale, color);
            c.FillRect(x + 8 * scale, y + 2 * scale, scale, 5 * scale, color);
            c.FillRect(x, y + 6 * scale, 9 * scale, 5 * scale, body);
            Color32 key = Hex("#241d36");
            c.FillRect(x + 4 * scale, y + 8 * scale, scale, 2 * scale, key);
            c.FillRect(x + 3 * scale, y + 8 * scale, 3 * scale, scale, key);
        }

        private void MenuBoltLine(PixelCanvas c, int[] pts, string colorHex, int thick, Color32 glow)
        {
            if (pts == null || pts.Length < 4) return;
            Color32 color = Hex(colorHex);
            if (glow.a > 0)
            {
                for (int i = 0; i + 3 < pts.Length; i += 2)
                {
                    int x1 = pts[i], y1 = pts[i + 1], x2 = pts[i + 2], y2 = pts[i + 3];
                    int steps = Math.Max(1, R(Math.Max(Math.Abs(x2 - x1), Math.Abs(y2 - y1))));
                    for (int s = 0; s <= steps; s++)
                    {
                        int x = R(x1 + ((x2 - x1) * s) / (float)steps);
                        int y = R(y1 + ((y2 - y1) * s) / (float)steps);
                        c.FillRect(x - thick - 1, y - thick - 1, thick * 2 + 2, thick * 2 + 2, glow);
                    }
                }
            }
            for (int i = 0; i + 3 < pts.Length; i += 2)
            {
                int x1 = pts[i], y1 = pts[i + 1], x2 = pts[i + 2], y2 = pts[i + 3];
                int steps = Math.Max(1, R(Math.Max(Math.Abs(x2 - x1), Math.Abs(y2 - y1))));
                for (int s = 0; s <= steps; s++)
                {
                    int x = R(x1 + ((x2 - x1) * s) / (float)steps);
                    int y = R(y1 + ((y2 - y1) * s) / (float)steps);
                    c.FillRect(x - 1, y - 1, thick, thick, color);
                }
            }
        }

        private void MenuOutlined(PixelCanvas c, string text, int x, int y, Color32 color, Color32 outline, TextAlign align)
        {
            for (int oy = -1; oy <= 1; oy++)
            {
                for (int ox = -1; ox <= 1; ox++)
                {
                    if (ox == 0 && oy == 0) continue;
                    font.Draw(c, text, x + ox, y + oy, outline, align);
                }
            }
            font.Draw(c, text, x, y, color, align);
        }

        private void MenuScaledOutlined(PixelCanvas c, string text, int x, int y, int scale, Color32 color,
            Color32 outline, Color32 shadow, int shadowOffset, TextAlign align)
        {
            int off = Math.Max(1, scale);
            for (int oy = -1; oy <= 1; oy++)
            {
                for (int ox = -1; ox <= 1; ox++)
                {
                    if (ox == 0 && oy == 0) continue;
                    font.DrawScaled(c, text, x + ox * off, y + oy * off, scale, outline, align);
                }
            }
            if (shadow.a > 0)
            {
                font.DrawScaled(c, text, x + shadowOffset * off, y + shadowOffset * off, scale, shadow, align);
            }
            font.DrawScaled(c, text, x, y, scale, color, align);
        }

        private void MenuScaledShadow(PixelCanvas c, string text, int x, int y, int scale, Color32 color, Color32 shadow, TextAlign align)
        {
            font.DrawScaled(c, text, x + scale, y + scale, scale, shadow, align);
            font.DrawScaled(c, text, x, y, scale, color, align);
        }

        private void MenuStampScratch(PixelCanvas c, int destX, int destY, int limitW, int limitH, Color32 color)
        {
            for (int py = 0; py < limitH; py++)
            {
                for (int px = 0; px < limitW; px++)
                {
                    if (menuScratch.GetPixel(px, py).a == 0) continue;
                    c.SetPixel(destX + px, destY + py, color);
                }
            }
        }

        private void MenuGradientText(PixelCanvas c, string text, int x, int y, int scale, string topHex, string bottomHex,
            int split, string outlineHex, string shadowHex, int shadowOffset, TextAlign align)
        {
            if (string.IsNullOrEmpty(text)) return;
            int tw = font.Measure(text) * scale;
            int th = 7 * scale;
            int sw = tw + 8 * scale + 4;
            int sh = th + 8 * scale + 4;
            if (menuScratch == null || menuScratch.Width < sw || menuScratch.Height < sh)
            {
                menuScratch = new PixelCanvas(Math.Max(sw, 320), Math.Max(sh, 48));
            }
            menuScratch.Clear(new Color32(0, 0, 0, 0));
            font.DrawScaled(menuScratch, text, 0, 0, scale, new Color32(255, 255, 255, 255), TextAlign.Left);
            int startX = x;
            if (align == TextAlign.Center) startX = R(x - tw / 2f);
            else if (align == TextAlign.Right) startX = R(x - tw);
            int limitW = Math.Min(menuScratch.Width, tw + 4 * scale);
            int limitH = Math.Min(menuScratch.Height, th + 4 * scale);
            Color32 outline = Hex(outlineHex);
            if (outline.a > 0)
            {
                for (int oy = -1; oy <= 1; oy++)
                {
                    for (int ox = -1; ox <= 1; ox++)
                    {
                        if (ox == 0 && oy == 0) continue;
                        MenuStampScratch(c, startX + ox * scale, y + oy * scale, limitW, limitH, outline);
                    }
                }
            }
            Color32 shadow = Hex(shadowHex);
            if (shadow.a > 0)
            {
                MenuStampScratch(c, startX + shadowOffset * scale, y + shadowOffset * scale, limitW, limitH, shadow);
            }
            Color32 top = Hex(topHex);
            Color32 bottom = Hex(bottomHex);
            int splitY = split * scale;
            for (int py = 0; py < limitH; py++)
            {
                for (int px = 0; px < limitW; px++)
                {
                    if (menuScratch.GetPixel(px, py).a == 0) continue;
                    c.SetPixel(startX + px, y + py, py < splitY ? top : bottom);
                }
            }
        }

        private int MenuBearFrame(string action, float time)
        {
            AnimEntry meta = animations != null ? animations.Get(action) : null;
            if (meta == null || meta.frames <= 0) return 0;
            float fps = meta.fps > 0f ? meta.fps : 8f;
            int raw = (int)Math.Floor(time * fps);
            return ((raw % meta.frames) + meta.frames) % meta.frames;
        }

        private void MenuBear(PixelCanvas c, string bear, string action, int frame, int cx, int bottomY, int size, float alpha = 1f)
        {
            SpriteSheet sheet = null;
            if (art != null)
            {
                art.UseCharacter(bear);
                sheet = art.Get("east", action);
            }
            int destX = R(cx - size / 2f);
            int destY = R(bottomY - size);
            if (sheet == null || sheet.pixels == null)
            {
                c.FillRect(destX + size / 4, destY + size / 4, Math.Max(1, size / 2), Math.Max(1, size / 2),
                    WithAlpha(Hex("#7561aa"), R(89f * alpha)));
                return;
            }
            int cell = Math.Max(1, sheet.height);
            int frames = Math.Max(1, sheet.width / cell);
            int f = ((frame % frames) + frames) % frames;
            int sx0 = f * cell;
            for (int dy = 0; dy < size; dy++)
            {
                int sy = Math.Min(cell - 1, (dy * cell) / size);
                int row = sy * sheet.width;
                for (int dx = 0; dx < size; dx++)
                {
                    int sx = sx0 + Math.Min(cell - 1, (dx * cell) / size);
                    if (sx < 0 || sx >= sheet.width) continue;
                    Color32 px = sheet.pixels[row + sx];
                    if (px.a == 0) continue;
                    if (alpha < 0.999f)
                    {
                        px = new Color32(px.r, px.g, px.b, (byte)Math.Max(0, Math.Min(255, R(px.a * alpha))));
                    }
                    c.SetPixel(destX + dx, destY + dy, px);
                }
            }
        }

        private static Color32 MenuNoteColor(int kind)
        {
            if (kind == 1) return Hex("#ff9b6a");
            if (kind == 2) return Hex("#9be05a");
            return Hex("#ffe66b");
        }

        // ---------- web title screen ----------

        public void RenderTitle(PixelCanvas c, string[] labels, bool[] enabled, int selected, string note, int noteKind)
        {
            float t = Time.unscaledTime;
            c.FillRect(0, 0, W, 126, Hex("#0e0a24"));
            c.FillRect(0, 126, W, 40, Hex("#25164a"));
            c.FillRect(0, 166, W, 30, Hex("#5b2a63"));
            c.FillRect(0, 196, W, 18, Hex("#c2544f"));
            c.FillRect(0, 214, W, 14, Hex("#ff9a4a"));
            MenuStars(c, t, 54, 132, 1f);

            MenuCircle(c, 44, 44, 15, Hex("#fff0c0"));
            MenuCircle(c, 52, 40, 14, Hex("#0e0a24"));

            float flashPhase = t % 3.4f;
            bool flashing = flashPhase < 0.16f || (flashPhase > 0.24f && flashPhase < 0.32f);
            if (flashing)
            {
                c.FillRect(0, 0, W, 214, PixelCanvas.Rgba(255, 240, 150, 31));
                MenuBoltLine(c, new[] { 62, 0, 84, 34, 66, 38, 96, 78, 80, 82, 108, 128 }, "#fff8c0", 3,
                    PixelCanvas.Rgba(255, 225, 74, 89));
                MenuBoltLine(c, new[] { 430, 8, 414, 30, 428, 34, 408, 62 }, "#fff8c0", 2,
                    PixelCanvas.Rgba(255, 225, 74, 77));
            }

            Color32 ruin = Hex("#1d1238");
            c.FillRect(24, 180, 12, 44, ruin);
            c.FillRect(40, 172, 14, 52, ruin);
            c.FillRect(18, 174, 42, 8, ruin);
            c.FillRect(446, 184, 12, 40, ruin);
            c.FillRect(430, 190, 12, 34, ruin);
            MenuDuneStrip(c, 232f, 5f, 0.021f, 0.6f, "#241544", "#3a2258");
            MenuDuneStrip(c, 246f, 4f, 0.03f, 2.2f, "#180f30", "#2a1a48");

            float aura = 0.5f + 0.5f * (float)Math.Sin(t * 6f);
            int auraA = R((0.25f + aura * 0.35f) * 255f);
            c.FillRect(384 - 34, 150, 3, 3, WithAlpha(Hex("#39e6ff"), auraA));
            c.FillRect(384 + 30, 130, 3, 3, WithAlpha(Hex("#39e6ff"), auraA));
            c.FillRect(384 - 40, 190, 2, 2, WithAlpha(Hex("#39e6ff"), auraA));
            c.FillRect(384 + 20, 104, 2, 2, WithAlpha(Hex("#39e6ff"), auraA));
            c.FillRect(384 - 24, 118, 2, 2, WithAlpha(Hex("#ffe14a"), auraA));
            c.FillRect(384 + 36, 172, 2, 2, WithAlpha(Hex("#ffe14a"), auraA));
            c.FillRect(356, 226, 60, 5, PixelCanvas.Rgba(10, 6, 24, 115));
            MenuBear(c, "kanu", "idle-front", MenuBearFrame("idle-front", t), 384, 236, 128);

            MenuGradientText(c, "BEARBORNE", W / 2, 18, 5, "#fff3a8", "#ffb02e", 3, "#120a2a", "#3c1f5c", 1, TextAlign.Center);
            c.FillRect(W / 2 - 138, 57, 276, 1, Hex("#ffd45e"));
            c.FillRect(W / 2 - 132, 58, 264, 1, Hex("#3a1f5c"));
            MenuScaledOutlined(c, "LIGHTNING QUEST", W / 2, 64, 2, Hex("#39e6ff"), Hex("#120a2a"), Hex("#0c1930"), 1, TextAlign.Center);
            MenuOutlined(c, "A 16-BIT BEAR ACTION PLATFORMER", W / 2, 86, Hex("#cfc6e4"), Hex("#120a2a"), TextAlign.Center);

            MenuPanel(c, 58, 106, 214, 122, PixelCanvas.Rgba(20, 13, 44, 219), Hex("#6a55a0"), PixelCanvas.Rgba(255, 255, 255, 15));
            int count = labels != null ? labels.Length : 0;
            int sel = count > 0 ? Math.Max(0, Math.Min(count - 1, selected)) : 0;
            for (int i = 0; i < count && i < 5; i++)
            {
                int y = 118 + i * 20;
                bool isSel = i == sel;
                bool isEnabled = enabled == null || i >= enabled.Length || enabled[i];
                Color32 col = isSel
                    ? (isEnabled ? Hex("#ffe66b") : Hex("#b08a8f"))
                    : (isEnabled ? Hex("#fff3cf") : Hex("#5f5878"));
                if (isSel)
                {
                    DrawOptionsBolt(c, 70, y - 1, isEnabled ? Hex("#ffe66b") : Hex("#b08a8f"));
                    c.FillRect(84, y - 4, 180, 17, PixelCanvas.Rgba(255, 212, 94, 26));
                }
                font.DrawScaled(c, labels[i] ?? "", 94, y + 2, 2, Hex("#120a2a"), TextAlign.Left);
                font.DrawScaled(c, labels[i] ?? "", 92, y, 2, col, TextAlign.Left);
                if (!isEnabled) MenuPadlock(c, 242, y + 2, 1, "#7d7499", "#4a4463");
            }
            if (!string.IsNullOrEmpty(note))
            {
                MenuOutlined(c, note, W / 2, 238, MenuNoteColor(noteKind), Hex("#120c28"), TextAlign.Center);
            }
            MenuOutlined(c, "W/S SELECT   J / SPACE CONFIRM", W / 2, 252, Hex("#b9afd2"), Hex("#120a2a"), TextAlign.Center);
        }

        // ---------- web save / load files screen ----------

        private static void MenuFileAction(int mode, bool exists, bool isCurrent, bool pending, out string text, out string colorHex)
        {
            if (mode == 0)
            {
                if (!exists) { text = "EMPTY"; colorHex = "#756c94"; }
                else if (isCurrent) { text = "CURRENT"; colorHex = "#ffe66b"; }
                else { text = "LOAD"; colorHex = "#9be05a"; }
                return;
            }
            if (mode == 2)
            {
                if (!exists) { text = "START HERE"; colorHex = "#9be05a"; }
                else if (pending) { text = "PRESS J AGAIN"; colorHex = "#ff7a6b"; }
                else { text = "OVERWRITE"; colorHex = "#ff9b6a"; }
                return;
            }
            if (!exists) { text = "SAVE HERE"; colorHex = "#9be05a"; }
            else if (isCurrent) { text = "SAVE AGAIN"; colorHex = "#9be05a"; }
            else if (pending) { text = "PRESS J AGAIN"; colorHex = "#ff7a6b"; }
            else { text = "OVERWRITE"; colorHex = "#ff9b6a"; }
        }

        public void RenderFiles(PixelCanvas c, FileSlotView[] slots, int selected, int mode, int pendingOverwrite,
            int gemTotal, int worldsTotal, string message, int noteKind)
        {
            string heading = mode == 2 ? "NEW GAME - CHOOSE FILE" : (mode == 1 ? "SAVE FILES" : "LOAD FILE");
            string sub = mode == 2 ? "PICK A FILE FOR YOUR NEW ADVENTURE" : (mode == 1 ? "PICK A FILE TO SAVE YOUR PROGRESS" : "PICK A FILE TO LOAD");
            c.FillRect(0, 0, W, H, Hex("#0d0920"));
            c.FillRect(0, 40, W, H - 40, Hex("#151030"));
            c.FillRect(0, 0, W, 38, Hex("#120c28"));
            c.FillRect(0, 37, W, 1, Hex("#ffd45e"));
            font.DrawScaled(c, heading, 14, 9, 2, Hex("#3a1f5c"), TextAlign.Left);
            font.DrawScaled(c, heading, 12, 7, 2, Hex("#ffe66b"), TextAlign.Left);
            MenuOutlined(c, sub, W - 12, 22, Hex("#b9afd2"), Hex("#120c28"), TextAlign.Right);

            int count = slots != null ? Math.Min(3, slots.Length) : 0;
            int sel = count > 0 ? Math.Max(0, Math.Min(count - 1, selected)) : 0;
            int total = Math.Max(1, gemTotal);
            for (int i = 0; i < count; i++)
            {
                FileSlotView s = slots[i];
                int x = 14, y = 44 + i * 58, w = W - 28, h = 52;
                bool isSel = i == sel;
                bool has = s.exists;
                bool pending = pendingOverwrite == i;
                string actionText, actionHex;
                MenuFileAction(mode, has, s.current, pending, out actionText, out actionHex);
                MenuPanel(c, x, y, w, h,
                    Hex(isSel ? "#251c4c" : "#181230"),
                    Hex(isSel ? "#ffe66b" : (has ? "#55467f" : "#342c55")),
                    isSel ? PixelCanvas.Rgba(255, 230, 107, 77) : PixelCanvas.Rgba(255, 255, 255, 10));
                if (isSel) DrawOptionsBolt(c, x - 11, y + 20, Hex("#ffe66b"));

                font.DrawScaled(c, "FILE " + (i + 1), x + 14, y + 11, 2, Hex("#120a2a"), TextAlign.Left);
                font.DrawScaled(c, "FILE " + (i + 1), x + 12, y + 9, 2, Hex(has ? "#fff3cf" : "#8b84a3"), TextAlign.Left);
                font.Draw(c, has ? (s.sisters ?? "").ToUpperInvariant() : "EMPTY", x + 12, y + 32, Hex(has ? "#9fdcff" : "#756c94"));

                int g = Math.Max(0, s.gems);
                DrawGemIcon(c, x + 166, y + 19, g > 0, 1);
                string gemText = "GEMS " + g + "/" + total;
                font.DrawScaled(c, gemText, x + 184, y + 12, 2, Hex("#120a2a"), TextAlign.Left);
                font.DrawScaled(c, gemText, x + 182, y + 10, 2, Hex(g > 0 ? "#ffe66b" : "#8b84a3"), TextAlign.Left);
                if (has && s.completed)
                {
                    font.Draw(c, "COMPLETE", x + 297, y + 13, Hex("#120a2a"));
                    font.Draw(c, "COMPLETE", x + 296, y + 12, Hex("#75f0a4"));
                }
                string stat = "WORLDS " + s.worldsCleared + "/" + worldsTotal + "   BOSSES " + s.bosses + "   LEVELS " + s.levelsCleared;
                font.Draw(c, stat, x + 182, y + 32, Hex("#b9afd2"));

                font.Draw(c, actionText, x + w - 12, y + 10, Hex(actionHex), TextAlign.Right);
                if (s.current)
                {
                    c.FillRect(x + w - 56, y + 24, 44, 11, Hex("#ffe66b"));
                    font.Draw(c, "CURRENT", x + w - 34, y + 26, Hex("#2a1a08"), TextAlign.Center);
                }
                if (has && s.updatedAt > 0)
                {
                    DateTime time = DateTimeOffset.FromUnixTimeMilliseconds(s.updatedAt).LocalDateTime;
                    string stamp = string.Format("{0:00}/{1:00} {2:00}:{3:00}", time.Month, time.Day, time.Hour, time.Minute);
                    font.Draw(c, stamp, x + w - 12, y + 36, Hex("#756c94"), TextAlign.Right);
                }
            }

            if (!string.IsNullOrEmpty(message))
            {
                MenuOutlined(c, message.ToUpperInvariant(), W / 2, 228, MenuNoteColor(noteKind), Hex("#120c28"), TextAlign.Center);
            }
            else if (pendingOverwrite >= 0)
            {
                MenuOutlined(c, "PRESS J AGAIN TO OVERWRITE FILE " + (pendingOverwrite + 1), W / 2, 228,
                    Hex("#ff9b6a"), Hex("#120c28"), TextAlign.Center);
            }
            else
            {
                FileSlotView cur = count > 0 ? slots[sel] : default(FileSlotView);
                string note = "";
                if (mode == 0 && !cur.exists) note = "THIS FILE IS EMPTY";
                else if (mode == 2 && !cur.exists) note = "EMPTY FILE - PRESS J TO START HERE";
                else if (mode == 2 && cur.exists) note = "FILE HAS A SAVE - PRESS J TWICE TO OVERWRITE";
                else if (mode == 1 && cur.current) note = "CURRENT FILE - PRESS J TO SAVE AGAIN";
                if (!string.IsNullOrEmpty(note))
                {
                    MenuOutlined(c, note, W / 2, 228, Hex("#b9afd2"), Hex("#120c28"), TextAlign.Center);
                }
            }
            MenuOutlined(c, "W/S FILE   J CONFIRM   K BACK", W / 2, 252, Hex("#b9afd2"), Hex("#120a28"), TextAlign.Center);
            MenuOutlined(c, "SAVE FILES HOLD: LEVELS, BOSSES, SISTERS, GEMS, SETTINGS", W / 2, 263, Hex("#756c94"), Hex("#120a28"), TextAlign.Center);
        }

        // ---------- web stage list screen ----------

        public void RenderStageList(PixelCanvas c, string worldName, string accentHex, string fileLabel,
            int gemsFound, int gemTotal, int clearedCount, int playableCount, LevelRowView[] levels,
            int selected, bool worldGemFound, string message, int noteKind)
        {
            float t = Time.unscaledTime;
            Color32 accent = Hex(string.IsNullOrEmpty(accentHex) ? "#ffd45e" : accentHex);
            c.FillRect(0, 0, W, H, Hex("#0d0920"));
            c.FillRect(0, 26, W, H - 26, Hex("#151030"));
            for (int i = -H; i < W; i += 24)
            {
                for (int y = 0; y < H; y += 4) c.FillRect(i + y, y, 8, 2, PixelCanvas.Rgba(255, 255, 255, 6));
            }
            c.FillRect(0, 0, W, 26, Hex("#120c28"));
            c.FillRect(0, 25, W, 1, accent);
            font.DrawScaled(c, worldName ?? "LEVEL SELECT", 14, 10, 2, Hex("#3a1f5c"), TextAlign.Left);
            font.DrawScaled(c, worldName ?? "LEVEL SELECT", 12, 8, 2, Hex("#ffe66b"), TextAlign.Left);
            if (!string.IsNullOrEmpty(fileLabel))
            {
                font.Draw(c, fileLabel, W - 12, 6, Hex("#cfc6e4"), TextAlign.Right);
            }
            string counts = "GEMS " + gemsFound + "/" + gemTotal + "   CLEARED " + clearedCount + "/" + playableCount;
            font.Draw(c, counts, W - 12, 16, Hex("#ffe66b"), TextAlign.Right);

            int count = levels != null ? levels.Length : 0;
            int sel = count > 0 ? Math.Max(0, Math.Min(count - 1, selected)) : 0;
            const int x = 14, rh = 30, gap = 3, top = 34;
            int w = W - 28;
            for (int i = 0; i < count; i++)
            {
                LevelRowView lv = levels[i];
                int y = top + i * (rh + gap);
                bool isSel = i == sel;
                bool cleared = lv.cleared;
                MenuPanel(c, x, y, w, rh,
                    Hex(isSel ? "#1d1642" : "#150f2c"),
                    isSel ? Hex("#ffe66b") : (cleared ? Hex("#75f0a4") : Hex("#55467f")),
                    isSel ? PixelCanvas.Rgba(255, 230, 107, 89) : PixelCanvas.Rgba(255, 255, 255, 13));
                if (isSel)
                {
                    float pulse = 0.5f + 0.5f * (float)Math.Sin(t * 5f);
                    c.FillRect(x - 2, y - 2, w + 4, rh + 4, PixelCanvas.Rgba(255, 230, 107, R(0.14f + pulse * 0.12f)));
                    c.FillRect(x - 9, y + 11, 5, 2, Hex("#ffe66b"));
                    c.FillRect(x - 7, y + 13, 5, 2, Hex("#ffe66b"));
                    c.FillRect(x - 9, y + 15, 5, 2, Hex("#ffe66b"));
                }
                c.FillRect(x + 6, y + 6, 18, 18, lv.isTest ? Hex("#5b5478") : accent);
                font.Draw(c, lv.isTest ? "T" : (i + 1).ToString(), x + 15, y + 11,
                    Hex(lv.isTest ? "#fff3cf" : "#150f2c"), TextAlign.Center);
                font.Draw(c, lv.isTest ? "TEST STAGE" : (lv.label ?? ("STAGE " + (i + 1))), x + 32, y + 5,
                    lv.isTest ? Hex("#b9afd2") : accent, TextAlign.Left);
                font.Draw(c, lv.name ?? "", x + 32, y + 16, Hex("#fff3cf"), TextAlign.Left);
                if (cleared)
                {
                    font.Draw(c, "CLEARED", x + w - 34, y + 11, Hex("#75f0a4"), TextAlign.Right);
                }
                else if (!lv.isTest)
                {
                    font.Draw(c, "TO PLAY", x + w - 34, y + 11, Hex("#9be05a"), TextAlign.Right);
                }
                if (!lv.isTest) DrawGemIcon(c, x + w - 16, y + 15, worldGemFound, 1);
            }

            int iy = top + count * (rh + gap) + 2;
            int ih = 264 - iy;
            if (ih > 0)
            {
                MenuPanel(c, x, iy, w, ih, Hex("#120c28"), Hex("#3a3160"), default(Color32));
                if (count > 0)
                {
                    LevelRowView lv = levels[sel];
                    string desc = !string.IsNullOrEmpty(lv.desc) ? lv.desc : (lv.isTest ? "STEP 1-7 CHECKS" : (lv.name ?? ""));
                    font.Draw(c, desc, x + 8, iy + 6, Hex("#cfc6e4"), TextAlign.Left);
                    if (!lv.isTest)
                    {
                        font.Draw(c, worldGemFound ? "RAINBOW GEM FOUND - SECRET PEDESTALS ARE EMPTY" : "FIND THE SECRET AREA FOR THE RAINBOW GEM",
                            x + 8, iy + 18, worldGemFound ? Hex("#9be05a") : accent, TextAlign.Left);
                    }
                }
            }
            if (!string.IsNullOrEmpty(message))
            {
                MenuOutlined(c, message.ToUpperInvariant(), W / 2, 261, MenuNoteColor(noteKind), Hex("#120a28"), TextAlign.Center);
            }
            else
            {
                MenuOutlined(c, "W/S: CHOOSE   J: START   K: BACK", W / 2, 261, Hex("#b9afd2"), Hex("#120a28"), TextAlign.Center);
            }
        }

        // ---------- web intro, ending and credits screens ----------

        public void RenderIntro(PixelCanvas c, string heading, string[] lines, string artType, int slideIndex, int slideCount)
        {
            float t = Time.unscaledTime;
            int total = Math.Max(1, slideCount);
            int idx = Math.Max(0, Math.Min(total - 1, slideIndex));
            string art = string.IsNullOrEmpty(artType) ? "gems" : artType.ToLowerInvariant();
            int cx = W / 2;
            c.FillRect(0, 0, W, H, Hex("#0e0a24"));
            c.FillRect(0, 104, W, 64, Hex("#25164a"));
            c.FillRect(0, 168, W, 30, Hex("#3c1f5c"));
            MenuStars(c, t, 46, 150, 1f);
            MenuDuneStrip(c, 150f, 4f, 0.03f, 1.4f, "#170f30", "#2b1a4c");
            MenuOutlined(c, "INTRO", 12, 8, Hex("#756c94"), Hex("#120a2a"), TextAlign.Left);

            if (art == "sisters")
            {
                string[] bears = { "lumi", "cinder", "posey" };
                string[] colors = { "#7fd8ff", "#ff7a2e", "#6fd85a" };
                int[] xs = { 128, 240, 352 };
                for (int i = 0; i < 3; i++)
                {
                    int sx = xs[i];
                    Color32 cage = Hex(colors[i]);
                    c.FillRect(sx - 40, 118, 80, 6, Hex("#120c28"));
                    MenuBear(c, bears[i], "idle-front", MenuBearFrame("idle-front", t), sx, 122, 96);
                    c.FillRect(sx - 36, 34, 72, 88, WithAlpha(cage, 71));
                    for (int bx = sx - 34; bx <= sx + 30; bx += 16) c.FillRect(bx, 32, 3, 90, WithAlpha(cage, 217));
                    c.FillRect(sx - 38, 56, 76, 3, WithAlpha(cage, 128));
                    c.FillRect(sx - 38, 96, 76, 3, WithAlpha(cage, 128));
                    MenuPadlock(c, sx - 6, 26, 2, "#c9c2de", "#4a4463");
                }
            }
            else if (art == "kanu")
            {
                float glow = 0.5f + 0.5f * (float)Math.Sin(t * 5f);
                c.FillRect(cx - 70, 30, 140, 96, WithAlpha(Hex("#39e6ff"), R((0.14f + glow * 0.12f) * 255f)));
                MenuBear(c, "kanu", "idle-front", MenuBearFrame("idle-front", t), cx, 124, 128);
                MenuBoltLine(c, new[] { cx - 78, 34, cx - 62, 54, cx - 74, 58, cx - 58, 86 }, "#ffe14a", 2,
                    PixelCanvas.Rgba(57, 230, 255, 102));
                MenuBoltLine(c, new[] { cx + 78, 30, cx + 62, 50, cx + 76, 56, cx + 58, 90 }, "#39e6ff", 2,
                    PixelCanvas.Rgba(255, 225, 74, 102));
                if (((int)Math.Floor(t * 10f) & 1) != 0)
                {
                    c.FillRect(cx - 92, 66, 3, 3, Hex("#fff8c0"));
                    c.FillRect(cx + 88, 44, 3, 3, Hex("#fff8c0"));
                }
            }
            else
            {
                float bob = (float)Math.Sin(t * 2.2f) * 3f;
                int[] xs = { 150, 240, 330 };
                for (int i = 0; i < 3; i++)
                {
                    int gy = R(78f + (float)Math.Sin(t * 2.2f + i * 1.3f) * 4f + bob * 0.2f);
                    Color32 glow = Hex(GemRainbow[(i * 2) % GemRainbow.Length]);
                    c.FillRect(xs[i] - 26, gy - 26, 52, 52, WithAlpha(glow, 51));
                    DrawGemIcon(c, xs[i], gy, true, 4);
                    float sp = (t * 3f + i * 1.7f) % 3f;
                    if (sp < 1f)
                    {
                        int spx = xs[i] - 24 + ((i * 13 + (int)Math.Floor(t * 12f)) % 30);
                        int spy = gy - 24 + ((i * 7 + (int)Math.Floor(t * 9f)) % 30);
                        c.FillRect(spx, spy, 2, 2, Hex("#ffffff"));
                    }
                }
            }

            MenuPanel(c, 34, 150, W - 68, 78, PixelCanvas.Rgba(16, 11, 36, 235), Hex("#6a55a0"), PixelCanvas.Rgba(255, 255, 255, 15));
            font.DrawScaled(c, heading ?? "", W / 2 + 2, 163, 2, Hex("#3a1f5c"), TextAlign.Center);
            font.DrawScaled(c, heading ?? "", W / 2, 161, 2, Hex("#ffe66b"), TextAlign.Center);
            if (lines != null)
            {
                for (int i = 0; i < lines.Length; i++)
                {
                    if (string.IsNullOrEmpty(lines[i])) continue;
                    font.Draw(c, lines[i], W / 2, 185 + i * 12, Hex("#f4efe4"), TextAlign.Center);
                }
            }
            for (int i = 0; i < total; i++)
            {
                int dx = W / 2 - (total * 10) / 2 + i * 10 + 3;
                c.FillRect(dx, 240, 5, 5, i == idx ? Hex("#ffe66b") : Hex("#55467f"));
            }
            MenuOutlined(c, "J / SPACE: NEXT   K: SKIP", W / 2, 254, Hex("#b9afd2"), Hex("#120a2a"), TextAlign.Center);
        }

        public void RenderEnding(PixelCanvas c, string heading, string[] lines, string artType, int slideIndex, int slideCount)
        {
            float t = Time.unscaledTime;
            int total = Math.Max(1, slideCount);
            int idx = Math.Max(0, Math.Min(total - 1, slideIndex));
            string art = string.IsNullOrEmpty(artType) ? "heroes" : artType.ToLowerInvariant();
            c.FillRect(0, 0, W, 92, Hex("#1a1240"));
            c.FillRect(0, 92, W, 34, Hex("#3c2060"));
            c.FillRect(0, 126, W, 24, Hex("#7a326e"));
            c.FillRect(0, 150, W, 18, Hex("#c2546a"));
            c.FillRect(0, 168, W, 14, Hex("#ff8f5a"));
            c.FillRect(0, 182, W, 14, Hex("#ffcf7a"));
            c.FillRect(0, 196, W, H - 196, Hex("#ffcf7a"));
            MenuStars(c, t, 26, 80, 0.7f);
            MenuCircle(c, W / 2, 186, 24, Hex("#fff0b0"));
            Color32 glow = PixelCanvas.Rgba(255, 240, 176, 51);
            for (int y = -36; y <= 36; y += 2)
            {
                for (int x = -36; x <= 36; x += 2)
                {
                    int r2 = x * x + y * y;
                    if (r2 <= 1296 && r2 > 576) c.FillRect(W / 2 + x, 186 + y, 2, 2, glow);
                }
            }
            MenuDuneStrip(c, 196f, 4f, 0.024f, 0.8f, "#2e1a4a", "#4a2a66");
            MenuDuneStrip(c, 204f, 3f, 0.03f, 2.4f, "#1d1136", "#33205a");

            if (art == "gems")
            {
                for (int i = 0; i < 3; i++)
                {
                    int gx = 70 + i * 170;
                    int gy = R(96f + (float)Math.Sin(t * 2f + i * 1.4f) * 5f);
                    Color32 gemGlow = Hex(GemRainbow[(i * 2) % GemRainbow.Length]);
                    c.FillRect(gx - 18, gy - 20, 36, 40, WithAlpha(gemGlow, 46));
                    DrawGemIcon(c, gx, gy, true, 3);
                }
            }
            string[] bears = { "cinder", "lumi", "posey", "kanu" };
            int[] xs = { 120, 200, 280, 360 };
            for (int i = 0; i < bears.Length; i++)
            {
                c.FillRect(xs[i] - 14, 198, 28, 3, PixelCanvas.Rgba(12, 8, 28, 102));
                MenuBear(c, bears[i], "idle-front", MenuBearFrame("idle-front", t + i * 0.2f), xs[i], 200, 72);
            }

            MenuPanel(c, 26, 206, W - 52, 52, PixelCanvas.Rgba(14, 10, 30, 230), Hex("#ffd45e"), PixelCanvas.Rgba(255, 212, 94, 64));
            font.DrawScaled(c, heading ?? "", W / 2 + 2, 213, 2, Hex("#3a1f5c"), TextAlign.Center);
            font.DrawScaled(c, heading ?? "", W / 2, 211, 2, Hex("#ffe66b"), TextAlign.Center);
            if (lines != null)
            {
                for (int i = 0; i < lines.Length; i++)
                {
                    if (string.IsNullOrEmpty(lines[i])) continue;
                    font.Draw(c, lines[i], W / 2, 229 + i * 10, Hex("#f4efe4"), TextAlign.Center);
                }
            }
            for (int i = 0; i < total; i++)
            {
                int dx = W / 2 - (total * 8) / 2 + i * 8 + 2;
                c.FillRect(dx, 262, 4, 4, i == idx ? Hex("#ffe66b") : Hex("#55467f"));
            }
            MenuOutlined(c, "J / SPACE: NEXT   K: SKIP", W - 8, 261, Hex("#b9afd2"), Hex("#120a28"), TextAlign.Right);
        }

        public void RenderCredits(PixelCanvas c, CreditLineView[] lines, float scroll)
        {
            float t = Time.unscaledTime;
            c.FillRect(0, 0, W, H, Hex("#0b0820"));
            MenuStars(c, t, 60, H, 0.85f);
            c.FillRect(0, 0, W, 16, PixelCanvas.Rgba(11, 8, 32, 184));
            c.FillRect(0, H - 16, W, 16, PixelCanvas.Rgba(11, 8, 32, 184));
            c.FillRect(0, 15, W, 1, Hex("#ffd45e"));
            c.FillRect(0, H - 16, W, 1, Hex("#ffd45e"));
            font.Draw(c, "J: FAST FORWARD   K: FINISH", W / 2, 5, Hex("#b9afd2"), TextAlign.Center);

            // Keep the scrolling credit lines between the two yellow border lines.
            c.SetClip(0, 16, W, H - 32);
            int count = lines != null ? lines.Length : 0;
            for (int i = 0; i < count; i++)
            {
                CreditLineView line = lines[i];
                int y = R(40f + i * 14f - scroll);
                if (line.style == "gap") continue;
                string text = line.text ?? "";
                if (line.style == "title")
                {
                    MenuScaledOutlined(c, text, W / 2, y, 2, Hex("#ffe66b"), Hex("#3a1f5c"), Hex("#120a2a"), 1, TextAlign.Center);
                }
                else if (line.style == "head")
                {
                    MenuOutlined(c, text, W / 2, y, Hex("#39e6ff"), Hex("#120a2a"), TextAlign.Center);
                }
                else
                {
                    MenuOutlined(c, text, W / 2, y, Hex("#f4efe4"), Hex("#120a2a"), TextAlign.Center);
                }
            }
            c.ClearClip();
            font.Draw(c, "CREDITS", 8, H - 12, Hex("#756c94"));
        }

        // ---------- web game over and stage clear overlays ----------

        public void RenderGameOver(PixelCanvas c, string[] items, int selected, int gems, int gemTotal, int worldsCleared)
        {
            float t = Time.unscaledTime;
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(12, 5, 16, 219));
            c.FillRect(0, 52, W, 66, Hex("#3a0f1a"));
            c.FillRect(0, 52, W, 2, Hex("#ff5b6b"));
            c.FillRect(0, 116, W, 2, Hex("#ff5b6b"));
            MenuGradientText(c, "GAME OVER", W / 2, 66, 4, "#ffd6a8", "#ff5a4a", 3, "#2a0a14", "#5a1420", 1, TextAlign.Center);
            font.Draw(c, "OUT OF LIVES", W / 2, 104, Hex("#ffb0a0"), TextAlign.Center);
            font.Draw(c, "GEMS " + gems + "/" + gemTotal + "   WORLDS CLEARED " + worldsCleared + "/3", W / 2, 134,
                Hex("#b9afd2"), TextAlign.Center);
            int count = items != null ? items.Length : 0;
            int sel = count > 0 ? Math.Max(0, Math.Min(count - 1, selected)) : 0;
            for (int i = 0; i < count; i++)
            {
                string label = items[i] ?? "";
                int y = 162 + i * 24;
                bool isSel = i == sel;
                if (isSel)
                {
                    float pulse = 0.5f + 0.5f * (float)Math.Sin(t * 6f);
                    int tw = font.Measure(label) * 2;
                    DrawOptionsBolt(c, W / 2 - tw / 2 - 20, y - 2, pulse > 0.3f ? Hex("#ffe66b") : Hex("#ffd45e"));
                }
                font.DrawScaled(c, label, W / 2 + 2, y + 2, 2, Hex("#120a2a"), TextAlign.Center);
                font.DrawScaled(c, label, W / 2, y, 2, Hex(isSel ? "#ffe66b" : "#fff3cf"), TextAlign.Center);
            }
            MenuOutlined(c, "CONTINUE: 3 LIVES AT THE LAST CHECKPOINT", W / 2, 216, Hex("#cfc6e4"), Hex("#120a28"), TextAlign.Center);
            MenuOutlined(c, "W/S SELECT   J CONFIRM   R RETRY STAGE", W / 2, 248, Hex("#b9afd2"), Hex("#120a28"), TextAlign.Center);
        }

        public void RenderStageClear(PixelCanvas c, int gems, int gemTotal, int sistersFree, int sistersNeeded)
        {
            float t = Time.unscaledTime;
            c.FillRect(0, 0, W, H, PixelCanvas.Rgba(10, 7, 24, 153));
            c.FillRect(0, 60, W, 92, PixelCanvas.Rgba(18, 13, 36, 235));
            c.FillRect(0, 60, W, 2, Hex("#ffd45e"));
            c.FillRect(0, 150, W, 2, Hex("#ffd45e"));
            MenuGradientText(c, "STAGE CLEAR", W / 2, 72, 3, "#d6fbff", "#39e6ff", 3, "#120a2a", "#3a1f5c", 1, TextAlign.Center);
            font.Draw(c, "LEVEL CLEARED - PROGRESS SAVED", W / 2, 108, Hex("#ffe66b"), TextAlign.Center);
            font.Draw(c, "GEMS " + gems + "/" + gemTotal + "   SISTERS FREE " + sistersFree + "/" + sistersNeeded,
                W / 2, 122, Hex("#cfc6e4"), TextAlign.Center);
            font.Draw(c, "J: STAGE SELECT   R: PLAY AGAIN", W / 2, 135, Hex("#fff3cf"), TextAlign.Center);
            for (int i = 0; i < 10; i++)
            {
                int x = (int)(OptionsHash32((uint)(i * 31 + 5)) % (uint)W);
                uint yh = OptionsHash32((uint)(i * 13 + 7)) + (uint)Math.Floor(t * 18f);
                int y = 60 + (int)(yh % 92u);
                c.FillRect(x, y, 2, 2, i % 2 == 0 ? Hex("#ffe66b") : Hex("#39e6ff"));
            }
        }

    }
}
