using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Bearborne
{
    public class SpriteSheet
    {
        public int width;
        public int height;
        public Color32[] pixels;
    }

    // Loads bear sprite sheets from StreamingAssets/Bears/<id>/<dir>/<action>.png
    // into top-down pixel arrays. One active bear is exposed through Get().
    public class ArtBank
    {
        private readonly Dictionary<string, Dictionary<string, SpriteSheet>> banks =
            new Dictionary<string, Dictionary<string, SpriteSheet>>();
        private string active = "kanu";

        public void LoadKanu(AnimEntry[] animations, float cell)
        {
            LoadCharacter("kanu", animations, cell, true);
        }

        public void LoadCharacter(string id, AnimEntry[] animations, float cell, bool makeActive = false)
        {
            if (string.IsNullOrEmpty(id) || animations == null) return;
            Dictionary<string, SpriteSheet> sheets;
            if (!banks.TryGetValue(id, out sheets))
            {
                sheets = new Dictionary<string, SpriteSheet>();
                banks[id] = sheets;
            }
            int cellSize = (int)cell;
            foreach (AnimEntry entry in animations)
            {
                if (entry == null || string.IsNullOrEmpty(entry.name)) continue;
                LoadSheet(id, sheets, "east", entry.name, entry.frames, cellSize);
                LoadSheet(id, sheets, "west", entry.name, entry.frames, cellSize);
            }
            if (makeActive || !banks.ContainsKey(active)) active = id;
        }

        public void UseCharacter(string id)
        {
            if (!string.IsNullOrEmpty(id) && banks.ContainsKey(id)) active = id;
        }

        private static void LoadSheet(string bear, Dictionary<string, SpriteSheet> sheets, string dir, string action, int frames, int cell)
        {
            string path = Path.Combine(Application.streamingAssetsPath, "Bears", bear, dir, action + ".png");
            if (!File.Exists(path))
            {
                throw new FileNotFoundException("Missing bear sprite sheet: " + path);
            }
            byte[] bytes = File.ReadAllBytes(path);
            Texture2D texture = new Texture2D(2, 2, TextureFormat.RGBA32, false);
            try
            {
                if (!ImageConversion.LoadImage(texture, bytes, false))
                {
                    throw new InvalidDataException("Could not decode bear sprite sheet: " + path);
                }
                int w = texture.width;
                int h = texture.height;
                if (w != frames * cell || h != cell)
                {
                    throw new InvalidDataException("Unexpected sheet size for " + action + " (" + dir + "): " + w + "x" + h + ", expected " + (frames * cell) + "x" + cell);
                }
                Color32[] raw = texture.GetPixels32();
                Color32[] topDown = new Color32[w * h];
                for (int y = 0; y < h; y++)
                {
                    Array.Copy(raw, (h - 1 - y) * w, topDown, y * w, w);
                }
                sheets[dir + "/" + action] = new SpriteSheet { width = w, height = h, pixels = topDown };
            }
            finally
            {
                UnityEngine.Object.Destroy(texture);
            }
        }

        public SpriteSheet Get(string dir, string action)
        {
            Dictionary<string, SpriteSheet> sheets;
            if (!banks.TryGetValue(active, out sheets)) return null;
            SpriteSheet sheet;
            return sheets.TryGetValue(dir + "/" + action, out sheet) ? sheet : null;
        }
    }
}
