using System;
using System.Collections.Generic;
using UnityEngine;

namespace Bearborne
{
    public enum TextAlign
    {
        Left,
        Center,
        Right
    }

    // 5x7 bitmap pixel font copied from data/pixel-font.json.
    public class PixelFont
    {
        private readonly Dictionary<char, string[]> glyphs = new Dictionary<char, string[]>();
        private readonly int gw;
        private readonly int gh;

        public PixelFont(FontCfg cfg)
        {
            gw = cfg != null ? cfg.glyphWidth : 5;
            gh = cfg != null ? cfg.glyphHeight : 7;
            if (cfg == null || cfg.glyphs == null) return;
            foreach (GlyphDef glyph in cfg.glyphs)
            {
                if (glyph == null || string.IsNullOrEmpty(glyph.ch)) continue;
                glyphs[glyph.ch[0]] = glyph.rows ?? new string[0];
            }
        }

        public int Measure(string text)
        {
            string s = (text ?? string.Empty).ToUpperInvariant();
            int width = 0;
            bool lastSpace = false;
            foreach (char ch in s)
            {
                if (ch == ' ')
                {
                    width += 4;
                    lastSpace = true;
                }
                else
                {
                    width += gw + 1;
                    lastSpace = false;
                }
            }
            return lastSpace ? Math.Max(0, width - 1) : Math.Max(0, width - 1);
        }

        public int Draw(PixelCanvas canvas, string text, int x, int y, Color32 color, TextAlign align = TextAlign.Left)
        {
            return Draw(canvas, text, x, y, color, align, false, default(Color32), 1);
        }

        public int Draw(PixelCanvas canvas, string text, int x, int y, Color32 color, TextAlign align, bool shadow, Color32 shadowColor, int shadowOffset = 1)
        {
            string s = (text ?? string.Empty).ToUpperInvariant();
            int totalW = Measure(s);
            int startX = x;
            if (align == TextAlign.Center) startX = PixelCanvas.RoundI(x - totalW / 2f);
            else if (align == TextAlign.Right) startX = PixelCanvas.RoundI(x - totalW);
            int top = y;
            if (shadow)
            {
                Paint(canvas, s, startX, top, shadowColor, shadowOffset, shadowOffset);
            }
            Paint(canvas, s, startX, top, color, 0, 0);
            return totalW;
        }

        // Scaled pixel text for the stage-clear and game-over titles.
        public int DrawScaled(PixelCanvas canvas, string text, int x, int y, int scale, Color32 color, TextAlign align = TextAlign.Center)
        {
            if (scale < 1) scale = 1;
            string s = (text ?? string.Empty).ToUpperInvariant();
            int totalW = Measure(s) * scale;
            int startX = x;
            if (align == TextAlign.Center) startX = PixelCanvas.RoundI(x - totalW / 2f);
            else if (align == TextAlign.Right) startX = PixelCanvas.RoundI(x - totalW);
            int cx = startX;
            foreach (char ch in s)
            {
                if (ch == ' ')
                {
                    cx += 4 * scale;
                    continue;
                }
                string[] rows;
                if (!glyphs.TryGetValue(ch, out rows))
                {
                    cx += (gw + 1) * scale;
                    continue;
                }
                for (int r = 0; r < gh; r++)
                {
                    if (r >= rows.Length) continue;
                    string row = rows[r] ?? string.Empty;
                    for (int c = 0; c < gw; c++)
                    {
                        if (c < row.Length && row[c] == '1')
                        {
                            canvas.FillRect(cx + c * scale, y + r * scale, scale, scale, color);
                        }
                    }
                }
                cx += (gw + 1) * scale;
            }
            return totalW;
        }

        private void Paint(PixelCanvas canvas, string s, int startX, int top, Color32 color, int offX, int offY)
        {
            int cx = startX;
            foreach (char ch in s)
            {
                if (ch == ' ')
                {
                    cx += 4;
                    continue;
                }
                string[] rows;
                if (!glyphs.TryGetValue(ch, out rows))
                {
                    cx += gw + 1;
                    continue;
                }
                for (int r = 0; r < gh; r++)
                {
                    if (r >= rows.Length) continue;
                    string row = rows[r] ?? string.Empty;
                    for (int c = 0; c < gw; c++)
                    {
                        if (c < row.Length && row[c] == '1')
                        {
                            canvas.FillRect(cx + c + offX, top + r + offY, 1, 1, color);
                        }
                    }
                }
                cx += gw + 1;
            }
        }
    }
}
