// 5x7 bitmap pixel font for the title, menus, ending, and credits.
// Glyph pixels live in data/pixel-font.json; this module only draws them.
export class PixelFont {
  constructor(fontData) {
    this.glyphs = fontData?.glyphs ?? {};
    this.gw = fontData?.glyphWidth ?? 5;
    this.gh = fontData?.glyphHeight ?? 7;
  }

  // Width in canvas pixels. Spaces are narrower than letters.
  measure(text, scale = 1, spacing = 1) {
    const s = String(text ?? '').toUpperCase();
    let w = 0;
    let lastSpace = false;
    for (const ch of s) {
      if (ch === ' ') {
        w += 4 * scale;
        lastSpace = true;
      } else {
        w += (this.gw + spacing) * scale;
        lastSpace = false;
      }
    }
    return lastSpace ? Math.max(0, w - scale) : Math.max(0, w - spacing * scale);
  }

  // Draw one line of text. Options:
  //   scale, spacing, color, align ('left'|'center'|'right'),
  //   shadow (color), shadowOffset, outline (color), gradient { top, bottom, split }
  draw(ctx, text, x, y, opts = {}) {
    const {
      scale = 1,
      spacing = 1,
      color = '#fff3cf',
      align = 'left',
      shadow = null,
      shadowOffset = 1,
      outline = null,
      gradient = null
    } = opts;
    const s = String(text ?? '').toUpperCase();
    const totalW = this.measure(s, scale, spacing);
    let startX = Math.round(x);
    if (align === 'center') startX = Math.round(x - totalW / 2);
    else if (align === 'right') startX = Math.round(x - totalW);
    const top = Math.round(y);
    const step = (this.gw + spacing) * scale;
    const hit = (cx, cy, r, c) => ctx.fillRect(cx + c * scale, cy + r * scale, scale, scale);

    const paint = (dx, dy, resolve) => {
      let cx = startX + dx;
      for (const ch of s) {
        if (ch === ' ') {
          cx += 4 * scale;
          continue;
        }
        const g = this.glyphs[ch];
        if (!g) {
          cx += step;
          continue;
        }
        for (let r = 0; r < this.gh; r++) {
          const row = g[r] ?? '';
          for (let c = 0; c < this.gw; c++) {
            if (row[c] !== '1') continue;
            ctx.fillStyle = resolve(r, c);
            hit(cx, top + dy, r, c);
          }
        }
        cx += step;
      }
    };

    if (outline) {
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        paint(ox * scale, oy * scale, () => outline);
      }
    }
    if (shadow) paint(shadowOffset * scale, shadowOffset * scale, () => shadow);
    if (gradient) {
      const split = gradient.split ?? Math.floor(this.gh / 2);
      paint(0, 0, (r) => (r < split ? gradient.top : gradient.bottom));
    } else {
      paint(0, 0, () => color);
    }
    return totalW;
  }
}
