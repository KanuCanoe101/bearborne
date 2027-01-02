using System;
using System.IO;
using UnityEngine;

namespace Bearborne
{
    // CPU pixel buffer in the same 480x272 top-down space as the browser canvas.
    // The buffer is uploaded to one Unity texture for display.
    public class PixelCanvas
    {
        public readonly int Width;
        public readonly int Height;
        private readonly Color32[] pixels;
        private Color32[] upload;
        private int clipX0, clipY0, clipX1, clipY1;

        public PixelCanvas(int width, int height)
        {
            Width = width;
            Height = height;
            pixels = new Color32[width * height];
            ClearClip();
        }

        public static int RoundI(float value)
        {
            return (int)Math.Floor(value + 0.5f);
        }

        public static Color32 Hex(string hex)
        {
            if (string.IsNullOrEmpty(hex)) return new Color32(255, 0, 255, 255);
            Color color;
            if (!ColorUtility.TryParseHtmlString(hex, out color))
            {
                return new Color32(255, 0, 255, 255);
            }
            return color;
        }

        public static Color32 Rgba(int r, int g, int b, int a)
        {
            return new Color32((byte)r, (byte)g, (byte)b, (byte)a);
        }

        private static Color32 Over(Color32 src, Color32 dst)
        {
            if (src.a == 255) return src;
            if (src.a == 0) return dst;
            int sa = src.a;
            int da = dst.a;
            int outA = sa + (da * (255 - sa) + 127) / 255;
            if (outA <= 0) return new Color32(0, 0, 0, 0);
            int inv = 255 - sa;
            int r = (src.r * sa * 255 + dst.r * da * inv + (255 * outA) / 2) / (255 * outA);
            int g = (src.g * sa * 255 + dst.g * da * inv + (255 * outA) / 2) / (255 * outA);
            int b = (src.b * sa * 255 + dst.b * da * inv + (255 * outA) / 2) / (255 * outA);
            return new Color32((byte)Math.Min(255, r), (byte)Math.Min(255, g), (byte)Math.Min(255, b), (byte)Math.Min(255, outA));
        }

        public void Clear(Color32 color)
        {
            for (int i = 0; i < pixels.Length; i++) pixels[i] = color;
        }

        // Limit drawing to a rectangle until ClearClip is called.
        public void SetClip(int x, int y, int w, int h)
        {
            clipX0 = Math.Max(0, x);
            clipY0 = Math.Max(0, y);
            clipX1 = Math.Min(Width, x + w);
            clipY1 = Math.Min(Height, y + h);
        }

        public void ClearClip()
        {
            clipX0 = 0;
            clipY0 = 0;
            clipX1 = Width;
            clipY1 = Height;
        }

        public void SetPixel(int x, int y, Color32 color)
        {
            if (x < clipX0 || x >= clipX1 || y < clipY0 || y >= clipY1) return;
            int index = y * Width + x;
            pixels[index] = color.a == 255 ? color : Over(color, pixels[index]);
        }

        public Color32 GetPixel(int x, int y)
        {
            if (x < 0 || x >= Width || y < 0 || y >= Height) return new Color32(0, 0, 0, 0);
            return pixels[y * Width + x];
        }

        public void FillRect(int x, int y, int w, int h, Color32 color)
        {
            if (w <= 0 || h <= 0 || color.a == 0) return;
            int x0 = Math.Max(x, clipX0);
            int y0 = Math.Max(y, clipY0);
            int x1 = Math.Min(x + w, clipX1);
            int y1 = Math.Min(y + h, clipY1);
            if (x0 >= x1 || y0 >= y1) return;
            if (color.a == 255)
            {
                for (int py = y0; py < y1; py++)
                {
                    int row = py * Width;
                    for (int px = x0; px < x1; px++) pixels[row + px] = color;
                }
                return;
            }
            for (int py = y0; py < y1; py++)
            {
                for (int px = x0; px < x1; px++) SetPixel(px, py, color);
            }
        }

        public void StrokeRect(int x, int y, int w, int h, Color32 color)
        {
            if (w <= 0 || h <= 0) return;
            FillRect(x, y, w, 1, color);
            FillRect(x, y + h - 1, w, 1, color);
            FillRect(x, y, 1, h, color);
            FillRect(x + w - 1, y, 1, h, color);
        }

        // Same stepped circle as the browser renderer's pxCircle().
        public void CircleStep(int cx, int cy, int r, Color32 color, int step = 3)
        {
            int rr = r * r;
            for (int y = -r; y <= r; y += step)
            {
                for (int x = -r; x <= r; x += step)
                {
                    if (x * x + y * y <= rr) FillRect(cx + x, cy + y, step, step, color);
                }
            }
        }

        // Blit a top-down RGBA sprite region with alpha blending.
        public void BlitTopDown(Color32[] src, int srcW, int srcH, int sx, int sy, int sw, int sh, int dx, int dy)
        {
            for (int row = 0; row < sh; row++)
            {
                int srcY = sy + row;
                int dstY = dy + row;
                if (srcY < 0 || srcY >= srcH || dstY < 0 || dstY >= Height) continue;
                int srcRow = srcY * srcW;
                for (int col = 0; col < sw; col++)
                {
                    int srcX = sx + col;
                    int dstX = dx + col;
                    if (srcX < 0 || srcX >= srcW || dstX < 0 || dstX >= Width) continue;
                    Color32 c = src[srcRow + srcX];
                    if (c.a == 0) continue;
                    SetPixel(dstX, dstY, c);
                }
            }
        }

        public void ToTexture(Texture2D texture)
        {
            if (upload == null || upload.Length != pixels.Length) upload = new Color32[pixels.Length];
            for (int y = 0; y < Height; y++)
            {
                // Top-down rows in the buffer become bottom-up rows in Unity.
                Array.Copy(pixels, y * Width, upload, (Height - 1 - y) * Width, Width);
            }
            texture.SetPixels32(upload);
            texture.Apply(false, false);
        }

        public void SavePng(string path)
        {
            string dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            Texture2D tex = new Texture2D(Width, Height, TextureFormat.RGBA32, false);
            try
            {
                ToTexture(tex);
                byte[] png = ImageConversion.EncodeToPNG(tex);
                File.WriteAllBytes(path, png);
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(tex);
            }
        }
    }
}
