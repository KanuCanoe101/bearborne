// Shield sounds for each of the four powers, plus shared off and ready cues.
import { T, N, Q, R } from '../sfx-kit.js';

export const SHIELD_RECIPES = {
  // Lightning (Kanu): crackling electric hum, zap touch, stun.
  shieldOnLightning: R(T('square', 660, 1320, 0.13, { duty: 0.3, vol: 0.75, release: 0.035 }), T('sine', 1980, 1980, 0.07, { at: 0.04, vol: 0.4 })),
  shieldBlockLightning: R(N(0.06, 4800, 2400, { vol: 0.65, release: 0.02 }), T('square', 1200, 620, 0.065, { duty: 0.3, vol: 0.6, release: 0.02 })),
  shieldTouchLightning: R(T('square', 1500, 320, 0.17, { duty: 0.25, vol: 0.7, vibRate: 48, vibDepth: 0.18, release: 0.04 }), N(0.09, 4400, 2200, { vol: 0.45, release: 0.04 })),
  shieldBreakLightning: R(T('saw', 380, 88, 0.24, { vol: 0.75, release: 0.06 }), N(0.16, 2600, 350, { vol: 0.55, release: 0.05 })),

  // Ice (Lumi): glassy chime on, tink block, freeze crackle, glassy break.
  shieldOnIce: R(T('sine', 990, 1480, 0.15, { vol: 0.75, release: 0.05 }), T('tri', 1980, 1980, 0.08, { at: 0.03, vol: 0.4 })),
  shieldBlockIce: R(N(0.08, 5600, 3800, { vol: 0.55, release: 0.03 }), T('sine', 1760, 1320, 0.075, { vol: 0.65, release: 0.03 })),
  shieldTouchIce: R(Q([[1568, 0.05], [1175, 0.05], [784, 0.11]], { wave: 'tri', vol: 0.65, release: 0.04 }), N(0.14, 5400, 3200, { at: 0.03, vol: 0.5, release: 0.06 })),
  shieldBreakIce: R(T('tri', 660, 215, 0.24, { vol: 0.75, release: 0.07 }), N(0.2, 3600, 420, { vol: 0.55, release: 0.07 })),

  // Fire (Cinder): hot whoomph on, sizzle block, burn whoosh, fire break.
  shieldOnFire: R(T('saw', 240, 480, 0.14, { vol: 0.7, release: 0.04 }), N(0.09, 1300, 600, { at: 0.01, vol: 0.45, release: 0.03 })),
  shieldBlockFire: R(N(0.09, 2200, 500, { vol: 0.75, release: 0.03 }), T('saw', 300, 150, 0.07, { vol: 0.45, release: 0.025 })),
  shieldTouchFire: R(N(0.18, 700, 2600, { attack: 0.03, decay: 0.1, sustain: 0.25, release: 0.05, vol: 0.7 }), T('saw', 220, 100, 0.15, { vol: 0.55, release: 0.05 })),
  shieldBreakFire: R(T('saw', 420, 88, 0.24, { vol: 0.75, release: 0.07 }), N(0.2, 2000, 300, { vol: 0.65, release: 0.06 })),

  // Plants (Posey): warm leafy hum, rustle block, vine wrap, leafy break.
  shieldOnPlant: R(T('sine', 520, 780, 0.15, { vol: 0.75, release: 0.05 }), T('tri', 1040, 1040, 0.07, { at: 0.03, vol: 0.4 })),
  shieldBlockPlant: R(N(0.07, 1900, 900, { vol: 0.55, release: 0.03 }), T('tri', 440, 560, 0.07, { vol: 0.65, release: 0.03 })),
  shieldTouchPlant: R(T('tri', 330, 680, 0.13, { vol: 0.7, vibRate: 14, vibDepth: 0.05, release: 0.04 }), N(0.11, 1500, 600, { at: 0.03, vol: 0.45, release: 0.05 })),
  shieldBreakPlant: R(T('tri', 380, 150, 0.24, { vol: 0.75, release: 0.07 }), N(0.18, 1300, 320, { vol: 0.6, release: 0.06 })),

  // Shared: shield timer ends and shield recharged for use again.
  shieldOff: R(T('tri', 880, 440, 0.13, { vol: 0.65, release: 0.05 }), T('sine', 440, 440, 0.08, { at: 0.05, vol: 0.35 })),
  shieldReady: R(Q([[660, 0.06], [880, 0.13]], { wave: 'sine', vol: 0.7, release: 0.05 }), T('tri', 1320, 1320, 0.09, { at: 0.06, vol: 0.35 }))
};
