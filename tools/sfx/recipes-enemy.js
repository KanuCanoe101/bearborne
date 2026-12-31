// Enemy tells and shots, and every boss cue (tells, attacks, doors, roar,
// phases, defeat, and the final boss phase 2 change).
import { T, N, Q, R } from '../sfx-kit.js';

export const ENEMY_RECIPES = {
  // ---------- enemy tells (one per attack family) ----------
  enemyTellCharge: R(T('square', 250, 560, 0.14, { duty: 0.4, vol: 0.6, vibRate: 26, vibDepth: 0.05, release: 0.04 })),
  enemyTellDive: R(T('tri', 900, 1500, 0.11, { vol: 0.65, release: 0.03 }), T('tri', 1500, 900, 0.08, { at: 0.1, vol: 0.5, release: 0.03 })),
  enemyTellShot: R(T('square', 740, 740, 0.035, { duty: 0.5, vol: 0.55, release: 0.012 }), T('square', 740, 740, 0.035, { at: 0.085, duty: 0.5, vol: 0.45, release: 0.012 })),

  // ---------- enemy shots ----------
  enemyShot: R(T('square', 520, 300, 0.09, { duty: 0.35, vol: 0.65, release: 0.025 }), T('tri', 260, 190, 0.07, { at: 0.01, vol: 0.45 })),
  enemyShotIce: R(T('sine', 1300, 800, 0.11, { vol: 0.65, release: 0.04 }), N(0.05, 5200, 3600, { vol: 0.4, release: 0.02 })),
  enemyShotFire: R(T('saw', 300, 140, 0.11, { vol: 0.65, release: 0.035 }), N(0.08, 1500, 480, { vol: 0.55, release: 0.03 })),

  // ---------- boss attack tells (one per pattern type) ----------
  bossTellCharge: R(T('saw', 120, 320, 0.3, { vol: 0.7, vibRate: 22, vibDepth: 0.06, release: 0.06 }), N(0.22, 700, 350, { vol: 0.45, release: 0.05 })),
  bossTellSpread: R(Q([[180, 0.08], [240, 0.08], [180, 0.13]], { wave: 'square', duty: 0.4, vol: 0.65, release: 0.05 })),
  bossTellHazard: R(N(0.36, 320, 180, { attack: 0.05, vol: 0.75, release: 0.08 }), T('sine', 58, 44, 0.36, { vol: 0.7, release: 0.08, attack: 0.04 })),
  bossTellIcicles: R(Q([[1568, 0.05], [1175, 0.06], [880, 0.09]], { wave: 'tri', vol: 0.65, release: 0.04 }), N(0.16, 6000, 4200, { at: 0.04, vol: 0.4, release: 0.06 })),
  bossTellBreath: R(N(0.38, 520, 2400, { attack: 0.16, decay: 0.08, sustain: 0.5, release: 0.06, vol: 0.7 })),
  bossTellSludge: R(N(0.3, 500, 240, { vol: 0.6, release: 0.08 }), T('saw', 95, 58, 0.3, { vol: 0.65, vibRate: 18, vibDepth: 0.1, release: 0.07 })),
  bossTellSaw: R(T('saw', 200, 620, 0.28, { vol: 0.65, vibRate: 42, vibDepth: 0.14, release: 0.05 }), N(0.22, 2600, 1400, { vol: 0.4, release: 0.05 })),
  bossTellGust: R(N(0.32, 420, 2000, { attack: 0.14, decay: 0.08, sustain: 0.45, release: 0.07, vol: 0.65 })),

  // ---------- boss actions, doors, entrance, phases, defeat ----------
  bossCharge: R(T('saw', 160, 540, 0.2, { vol: 0.7, release: 0.05 }), N(0.18, 1100, 450, { vol: 0.5, release: 0.04 })),
  bossShoot: R(T('square', 420, 180, 0.12, { duty: 0.35, vol: 0.7, release: 0.035 }), N(0.09, 1600, 700, { vol: 0.45, release: 0.03 })),
  bossHazard: R(N(0.17, 1000, 200, { vol: 0.75, release: 0.05 }), T('sine', 72, 40, 0.26, { vol: 0.8, release: 0.08 })),
  bossDoorClose: R(T('saw', 110, 54, 0.29, { vol: 0.8, release: 0.07 }), N(0.22, 520, 150, { vol: 0.6, release: 0.06 }), T('square', 72, 50, 0.2, { at: 0.1, vol: 0.5, release: 0.06 })),
  bossDoorOpen: R(T('saw', 70, 135, 0.3, { vol: 0.75, release: 0.07 }), N(0.26, 300, 950, { vol: 0.55, release: 0.08 }), T('tri', 130, 265, 0.24, { at: 0.08, vol: 0.5, release: 0.07 })),
  bossRoar: R(
    T('saw', 185, 88, 0.56, { vol: 0.8, vibRate: 17, vibDepth: 0.09, attack: 0.04, decay: 0.2, sustain: 0.65, release: 0.14 }),
    T('square', 112, 60, 0.5, { vol: 0.45, vibRate: 11, vibDepth: 0.06, attack: 0.04, release: 0.14 }),
    N(0.52, 950, 380, { attack: 0.05, decay: 0.2, sustain: 0.45, release: 0.12, vol: 0.55 })
  ),
  bossReady: R(Q([[440, 0.07], [660, 0.07], [880, 0.16]], { wave: 'square', duty: 0.4, vol: 0.6, release: 0.07 }), T('sine', 1320, 1320, 0.2, { at: 0.14, vol: 0.5 })),
  bossPhase: R(
    Q([[220, 0.08], [330, 0.08], [440, 0.15]], { wave: 'square', duty: 0.4, vol: 0.65, release: 0.06 }),
    T('saw', 140, 290, 0.3, { vol: 0.6, release: 0.07 }), N(0.22, 2400, 900, { at: 0.02, vol: 0.45, release: 0.06 })
  ),
  finalPhase2: R(
    N(0.6, 220, 1900, { attack: 0.06, decay: 0.18, sustain: 0.45, release: 0.16, vol: 0.7 }),
    Q([[82, 0.16], [110, 0.16], [165, 0.28]], { wave: 'saw', vol: 0.75, release: 0.1 }),
    Q([[660, 0.06], [880, 0.06], [1320, 0.22]], { wave: 'tri', at: 0.12, vol: 0.6, release: 0.08 }),
    T('sine', 55, 55, 0.62, { vol: 0.8, attack: 0.03, release: 0.16 })
  ),
  bossDefeat: R(
    N(0.55, 3400, 150, { attack: 0.004, decay: 0.25, sustain: 0.25, release: 0.14, vol: 0.9 }),
    T('saw', 320, 42, 0.5, { vol: 0.8, release: 0.14 }),
    N(0.16, 2600, 500, { at: 0.14, vol: 0.75, release: 0.06 }),
    N(0.2, 2000, 260, { at: 0.3, vol: 0.8, release: 0.08 }),
    T('square', 180, 60, 0.28, { at: 0.14, vol: 0.45, release: 0.1 }),
    T('sine', 60, 38, 0.55, { vol: 0.6, attack: 0.01, release: 0.15 })
  )
};
