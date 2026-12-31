// Pixel-perfect canvas fitting.
// The canvas is always drawn internally at 480x272. On screen it uses the
// largest whole-number scale that fits, so every game pixel becomes the same
// square N x N block. Only windows too small for 1x fall back to fit-to-window.
// Step 7 adds an optional fixed pixel scale from the options screen; it is
// clamped to the largest scale that fits so the stage never clips off screen.

export function computeFit(viewW, viewH, availW, availH, fixedScale = 'auto') {
  const maxScale = Math.min(availW / viewW, availH / viewH);
  const fixed = Number.isFinite(Number(fixedScale)) && Number(fixedScale) >= 1 ? Math.round(Number(fixedScale)) : null;
  if (maxScale >= 1) {
    let scale = Math.floor(maxScale + 1e-6);
    if (fixed != null) scale = Math.max(1, Math.min(fixed, scale));
    return {
      scale,
      cssW: viewW * scale,
      cssH: viewH * scale,
      integer: true,
      fixed: fixed != null,
      requestedScale: fixed ?? 'auto',
      maxScale: Math.floor(maxScale + 1e-6)
    };
  }
  const scale = Math.max(0.1, maxScale);
  return {
    scale,
    cssW: Math.floor(viewW * scale),
    cssH: Math.floor(viewH * scale),
    integer: false,
    fixed: fixed != null,
    requestedScale: fixed ?? 'auto',
    maxScale: 0
  };
}

export function fitCanvas(canvas, settings) {
  const viewW = settings.screen.width;
  const viewH = settings.screen.height;
  const frame = canvas.closest('.stage-frame');
  const playArea = frame.parentElement;

  // Leave room for the frame (7px padding + 2px border on each side) and the
  // status bar plus page padding below the stage.
  const availW = Math.max(160, playArea.clientWidth - 20);
  const frameTop = frame.getBoundingClientRect().top;
  const availH = Math.max(140, window.innerHeight - frameTop - 84);

  const fixedScale = settings.video?.pixelScale ?? 'auto';
  const fit = computeFit(viewW, viewH, availW, availH, fixedScale);
  canvas.style.width = `${fit.cssW}px`;
  canvas.style.height = `${fit.cssH}px`;

  return { ...fit, viewW, viewH };
}
