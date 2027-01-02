using System;
using UnityEngine;

namespace Bearborne
{
    // Whole-pixel viewport fit, ported from src/core/display.js computeFit.
    // Auto uses the largest whole-number scale that fits (1x..6x in the web
    // options); a fixed scale is clamped down to the largest scale that fits.
    // Windows too small for 1x fall back to a fractional fit.
    public struct DisplayFitResult
    {
        public float scale;
        public int cssW;
        public int cssH;
        public bool integerFit;
        public bool fixedScale;
        public int requestedScale;
        public int maxScale;
    }

    public static class DisplayFit
    {
        public static DisplayFitResult Compute(int viewW, int viewH, int availW, int availH, string fixedScale)
        {
            DisplayFitResult fit = new DisplayFitResult();
            if (viewW <= 0 || viewH <= 0 || availW <= 0 || availH <= 0)
            {
                fit.scale = 1f;
                fit.integerFit = true;
                return fit;
            }

            float maxScale = Mathf.Min(availW / (float)viewW, availH / (float)viewH);
            int fixedValue;
            bool hasFixed = TryParseFixedScale(fixedScale, out fixedValue);
            fit.fixedScale = hasFixed;
            fit.requestedScale = hasFixed ? fixedValue : 0;

            if (maxScale >= 1f)
            {
                int maxInteger = Mathf.Max(1, Mathf.FloorToInt(maxScale + 1e-6f));
                int scale = maxInteger;
                if (hasFixed) scale = Mathf.Max(1, Mathf.Min(fixedValue, maxInteger));
                fit.scale = scale;
                fit.cssW = viewW * scale;
                fit.cssH = viewH * scale;
                fit.integerFit = true;
                fit.maxScale = maxInteger;
                return fit;
            }

            float fraction = Mathf.Max(0.1f, maxScale);
            fit.scale = fraction;
            fit.cssW = Mathf.FloorToInt(viewW * fraction);
            fit.cssH = Mathf.FloorToInt(viewH * fraction);
            fit.integerFit = false;
            fit.maxScale = 0;
            return fit;
        }

        public static bool TryParseFixedScale(string value, out int scale)
        {
            scale = 0;
            if (string.IsNullOrEmpty(value)) return false;
            string text = value.Trim();
            if (string.Equals(text, "auto", StringComparison.OrdinalIgnoreCase)) return false;
            int parsed;
            if (!int.TryParse(text, out parsed)) return false;
            if (parsed < 1) return false;
            scale = parsed;
            return true;
        }
    }
}
