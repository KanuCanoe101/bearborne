// Movement, shots, impacts, pickups, damage, menus, and stage flow sounds.
import { T, N, Q, R } from '../sfx-kit.js';

export const MOVE_RECIPES = {
  // ---------- player movement ----------
  jump: R(T('square', 320, 660, 0.11, { decay: 0.06, sustain: 0.35, release: 0.03 }), T('tri', 660, 990, 0.07, { vol: 0.4, at: 0.02 })),
  land: R(T('square', 150, 85, 0.06, { release: 0.02 }), N(0.045, 600, 260, { vol: 0.5, release: 0.02 })),
  footstep: R(N(0.035, 1100, 300, { vol: 0.5, release: 0.015 }), T('tri', 170, 90, 0.035, { vol: 0.55, release: 0.012 })),
  wallSlide: R(T('tri', 230, 180, 0.09, { vol: 0.55, release: 0.04 }), N(0.06, 1500, 700, { vol: 0.35, release: 0.03 })),
  wallJump: R(T('square', 260, 540, 0.09, { decay: 0.05, sustain: 0.4, release: 0.025 }), N(0.05, 1800, 900, { vol: 0.4, release: 0.02 })),
  ladder: R(T('tri', 440, 500, 0.035, { vol: 0.6, release: 0.012 })),
  roll: R(N(0.24, 1900, 280, { attack: 0.05, decay: 0.14, sustain: 0.15, release: 0.05, vol: 0.7 }), T('tri', 190, 85, 0.2, { vol: 0.45, attack: 0.03, release: 0.05 })),

  // ---------- character shots: normal (short) and charged (big) ----------
  shootLightning: R(T('pulse', 1050, 1550, 0.085, { duty: 0.25, vol: 0.85, release: 0.02 }), N(0.05, 4200, 2600, { vol: 0.4, release: 0.02 })),
  chargeLightning: R(
    T('saw', 420, 1500, 0.1, { vol: 0.7 }), T('square', 1500, 680, 0.16, { at: 0.07, vol: 0.65, release: 0.05 }),
    N(0.24, 3600, 1800, { vol: 0.5, attack: 0.01, decay: 0.1, sustain: 0.25, release: 0.06 }),
    T('tri', 190, 85, 0.3, { vol: 0.5, at: 0.06, release: 0.08 }), T('sine', 2400, 2400, 0.06, { at: 0.12, vol: 0.35 })
  ),
  shootIce: R(T('sine', 1500, 1150, 0.1, { vol: 0.8, release: 0.03 }), T('sine', 2300, 1900, 0.06, { at: 0.01, vol: 0.4, release: 0.02 })),
  chargeIce: R(
    T('tri', 700, 1700, 0.12, { vol: 0.65 }),
    Q([[1320, 0.06], [1760, 0.06], [2340, 0.13]], { wave: 'sine', at: 0.08, vol: 0.65, release: 0.03 }),
    N(0.17, 5200, 3400, { at: 0.14, vol: 0.4, release: 0.05 }), T('sine', 880, 880, 0.2, { at: 0.06, vol: 0.35 })
  ),
  shootFire: R(T('saw', 330, 170, 0.09, { vol: 0.75, release: 0.025 }), N(0.085, 1700, 480, { vol: 0.65, attack: 0.005, release: 0.03 })),
  chargeFire: R(
    N(0.3, 650, 2900, { attack: 0.04, decay: 0.1, sustain: 0.3, release: 0.08, vol: 0.75 }),
    T('saw', 150, 68, 0.28, { vol: 0.65, release: 0.08 }), N(0.14, 1100, 350, { at: 0.2, vol: 0.65, release: 0.05 }),
    T('square', 90, 45, 0.1, { at: 0.3, vol: 0.6 })
  ),
  shootPlant: R(T('tri', 520, 780, 0.09, { vol: 0.85, release: 0.025 }), N(0.055, 2600, 900, { vol: 0.35, release: 0.02 })),
  chargePlant: R(
    T('tri', 260, 640, 0.14, { vol: 0.7 }), N(0.1, 1500, 600, { at: 0.04, vol: 0.5 }),
    T('tri', 160, 68, 0.24, { at: 0.12, vol: 0.8, decay: 0.1, sustain: 0.3, release: 0.06 }), T('square', 520, 520, 0.05, { at: 0.16, vol: 0.35 })
  ),
  chargeCue1: R(T('square', 880, 1320, 0.075, { duty: 0.5, vol: 0.8, release: 0.02 }), T('tri', 1320, 1320, 0.06, { at: 0.02, vol: 0.5 })),
  chargeCue2: R(
    Q([[880, 0.05], [1175, 0.05], [1568, 0.14]], { wave: 'square', vol: 0.7, release: 0.05 }),
    T('sine', 2349, 2349, 0.16, { at: 0.09, vol: 0.5, vibRate: 18, vibDepth: 0.02 })
  ),

  // ---------- shot impacts and hits ----------
  shotHit: R(T('square', 760, 320, 0.05, { duty: 0.4, vol: 0.8, release: 0.015 }), N(0.04, 3400, 1500, { vol: 0.5, release: 0.015 })),
  weakHit: R(
    Q([[1568, 0.04], [2093, 0.05], [2637, 0.14]], { wave: 'sine', vol: 0.75, release: 0.05 }),
    N(0.09, 6200, 4200, { at: 0.02, vol: 0.5, release: 0.04 }), T('square', 3136, 3136, 0.08, { at: 0.09, vol: 0.35, vibRate: 24, vibDepth: 0.03 })
  ),
  shotWallLightning: R(N(0.06, 3200, 700, { vol: 0.75, release: 0.02 }), T('square', 950, 220, 0.055, { vol: 0.6, release: 0.015 })),
  shotWallIce: R(N(0.07, 5200, 2000, { vol: 0.65, release: 0.03 }), T('tri', 1800, 900, 0.055, { vol: 0.6, release: 0.02 })),
  shotWallFire: R(N(0.085, 2400, 420, { vol: 0.8, release: 0.03 }), T('saw', 240, 110, 0.06, { vol: 0.4, release: 0.02 })),
  shotWallPlant: R(N(0.06, 1300, 360, { vol: 0.75, release: 0.02 }), T('tri', 250, 130, 0.06, { vol: 0.65, release: 0.02 })),
  enemyHit: R(T('square', 900, 480, 0.045, { duty: 0.4, vol: 0.75, release: 0.012 }), N(0.03, 3200, 1800, { vol: 0.4, release: 0.012 })),
  enemyDefeat: R(T('saw', 520, 110, 0.16, { vol: 0.75, release: 0.04 }), N(0.15, 2400, 280, { vol: 0.65, release: 0.05 }), T('square', 260, 90, 0.12, { vol: 0.4, release: 0.04 })),
  bossHit: R(T('square', 195, 110, 0.075, { duty: 0.35, vol: 0.9, release: 0.025 }), N(0.05, 1000, 420, { vol: 0.5, release: 0.02 })),

  // ---------- damage, lives, pause ----------
  hurt: R(T('saw', 245, 88, 0.19, { vol: 0.85, release: 0.05 }), N(0.11, 1700, 320, { vol: 0.6, release: 0.04 }), T('square', 120, 70, 0.15, { vol: 0.35 })),
  loseLife: R(T('saw', 340, 68, 0.4, { vol: 0.8, release: 0.12 }), N(0.22, 1900, 220, { vol: 0.55, release: 0.08 }), T('tri', 230, 80, 0.36, { vol: 0.6, release: 0.1 }), Q([[392, 0.09], [330, 0.09], [262, 0.14]], { wave: 'square', at: 0.06, vol: 0.4, release: 0.06 })),
  lowHealth: R(T('square', 880, 880, 0.055, { duty: 0.5, vol: 0.55, release: 0.02 }), T('square', 880, 880, 0.055, { at: 0.11, vol: 0.45, release: 0.02 })),
  gameOver: R(T('saw', 220, 70, 0.45, { vol: 0.8, release: 0.12 }), T('square', 110, 55, 0.5, { at: 0.1, vol: 0.5, release: 0.15 }), Q([[330, 0.1], [262, 0.1], [196, 0.16]], { wave: 'tri', at: 0.06, vol: 0.55, release: 0.08 })),
  continue: R(Q([[440, 0.07], [660, 0.07], [880, 0.15]], { wave: 'square', vol: 0.7, decay: 0.05, sustain: 0.5, release: 0.06 }), T('tri', 1320, 1320, 0.1, { at: 0.14, vol: 0.55 })),

  // ---------- pickups ----------
  pickupHealth: R(Q([[523, 0.055], [659, 0.055], [784, 0.1]], { wave: 'tri', vol: 0.75, release: 0.04 }), T('sine', 1046, 1046, 0.1, { at: 0.1, vol: 0.55, vibRate: 10, vibDepth: 0.01 })),
  pickupWeapon: R(Q([[660, 0.045], [880, 0.045], [1320, 0.09]], { wave: 'pulse', duty: 0.3, vol: 0.7, release: 0.035 }), N(0.03, 4200, 2600, { at: 0.09, vol: 0.35 })),
  pickupLife: R(Q([[784, 0.06], [988, 0.06], [1175, 0.06], [1568, 0.18]], { wave: 'tri', vol: 0.75, release: 0.07 }), T('sine', 2349, 2349, 0.16, { at: 0.18, vol: 0.45, vibRate: 14, vibDepth: 0.015 })),
  gem: R(Q([[1318, 0.06], [1760, 0.06], [2637, 0.2]], { wave: 'sine', vol: 0.75, release: 0.08 }), T('tri', 2637, 2637, 0.22, { at: 0.1, vol: 0.4, vibRate: 16, vibDepth: 0.02 }), N(0.12, 6500, 5000, { at: 0.05, vol: 0.3, release: 0.06 })),
  gemCount: R(Q([[1046, 0.055], [1318, 0.055], [1568, 0.12]], { wave: 'tri', vol: 0.6, release: 0.05 }), T('sine', 2093, 2093, 0.1, { at: 0.11, vol: 0.35 })),

  // ---------- menus and screens ----------
  menuMove: R(T('square', 560, 620, 0.032, { duty: 0.25, vol: 0.6, release: 0.012 })),
  menuConfirm: R(Q([[660, 0.05], [990, 0.09]], { wave: 'tri', vol: 0.75, release: 0.035 })),
  menuCancel: R(T('square', 330, 215, 0.075, { duty: 0.4, vol: 0.65, release: 0.025 }), T('tri', 165, 140, 0.06, { at: 0.02, vol: 0.4 })),
  pause: R(T('tri', 440, 660, 0.075, { vol: 0.7, release: 0.03 }), T('sine', 880, 880, 0.055, { at: 0.03, vol: 0.4 })),
  pauseClose: R(T('tri', 660, 440, 0.08, { vol: 0.7, release: 0.03 }), T('sine', 440, 440, 0.055, { at: 0.03, vol: 0.4 })),
  save: R(Q([[784, 0.055], [1175, 0.11]], { wave: 'tri', vol: 0.75, release: 0.04 }), N(0.04, 5200, 3600, { at: 0.05, vol: 0.3 })),
  stageClear: R(Q([[1046, 0.05], [1318, 0.05], [1568, 0.05], [2093, 0.16]], { wave: 'tri', vol: 0.75, release: 0.07 }), T('sine', 2637, 2637, 0.18, { at: 0.15, vol: 0.4, vibRate: 14, vibDepth: 0.02 })),
  stageReady: R(Q([[523, 0.06], [659, 0.06], [784, 0.12]], { wave: 'square', duty: 0.4, vol: 0.6, release: 0.05 }), T('sine', 1568, 1568, 0.16, { at: 0.12, vol: 0.5 })),
  transition: R(N(0.13, 420, 2200, { attack: 0.04, decay: 0.06, sustain: 0.25, release: 0.05, vol: 0.55 }), T('tri', 480, 240, 0.11, { vol: 0.45 })),
  stageIntro: R(N(0.32, 260, 2800, { attack: 0.13, decay: 0.1, sustain: 0.35, release: 0.09, vol: 0.65 }), T('tri', 240, 740, 0.26, { vol: 0.45, attack: 0.06 })),

  // ---------- character switch and locked buzz ----------
  switchKanu: R(T('tri', 780, 1040, 0.09, { vol: 0.7, release: 0.03 }), N(0.04, 4800, 3000, { at: 0.01, vol: 0.35 })),
  switchCinder: R(T('tri', 620, 880, 0.09, { vol: 0.7, release: 0.03 }), N(0.06, 1000, 420, { at: 0.01, vol: 0.4 })),
  switchLumi: R(T('tri', 880, 1320, 0.09, { vol: 0.7, release: 0.03 }), T('sine', 1760, 1760, 0.07, { at: 0.02, vol: 0.4 })),
  switchPosey: R(T('tri', 760, 1140, 0.09, { vol: 0.7, release: 0.03 }), N(0.05, 1700, 700, { at: 0.01, vol: 0.35 })),
  locked: R(T('square', 185, 155, 0.1, { duty: 0.4, vol: 0.7, release: 0.03 }), T('square', 155, 132, 0.1, { at: 0.12, duty: 0.4, vol: 0.6, release: 0.03 }))
};
