// Power barrier and Kanu gadget sounds.
import { T, N, Q, R } from '../sfx-kit.js';

export const WORLD_RECIPES = {
  // ---------- ice and cold ----------
  freezeWater: R(
    N(0.3, 3200, 700, { attack: 0.02, decay: 0.12, sustain: 0.3, release: 0.07, vol: 0.65 }),
    T('tri', 480, 1400, 0.26, { vol: 0.55, release: 0.07 }), T('sine', 1760, 1760, 0.1, { at: 0.2, vol: 0.45 })
  ),
  coolPipes: R(
    N(0.32, 4200, 700, { attack: 0.02, decay: 0.14, sustain: 0.2, release: 0.08, vol: 0.7 }),
    T('saw', 210, 115, 0.2, { at: 0.1, vol: 0.45, release: 0.06 }), N(0.06, 2600, 1200, { at: 0.26, vol: 0.35 })
  ),
  coolRoom: R(
    N(0.46, 5200, 550, { attack: 0.1, decay: 0.14, sustain: 0.4, release: 0.12, vol: 0.65 }),
    T('sine', 720, 390, 0.4, { vol: 0.4, attack: 0.05, release: 0.1 }), N(0.08, 3000, 1500, { at: 0.34, vol: 0.3 })
  ),
  freezeSludge: R(
    N(0.24, 3000, 650, { vol: 0.65, release: 0.06 }), T('tri', 300, 940, 0.22, { vol: 0.6, release: 0.06 }),
    T('sine', 1400, 1400, 0.09, { at: 0.16, vol: 0.45 })
  ),
  shatterIce: R(
    N(0.1, 6200, 3800, { vol: 0.7, release: 0.04 }),
    Q([[2093, 0.04], [1568, 0.04], [1046, 0.06], [784, 0.12]], { wave: 'tri', at: 0.03, vol: 0.65, release: 0.05 }),
    N(0.12, 5200, 1800, { at: 0.08, vol: 0.5, release: 0.05 })
  ),
  freezeSeal: R(
    N(0.25, 4200, 800, { vol: 0.6, release: 0.07 }), T('sine', 1150, 1800, 0.22, { vol: 0.55, release: 0.07 }),
    T('tri', 2300, 2300, 0.09, { at: 0.16, vol: 0.4 })
  ),

  // ---------- fire, heat, burn, melt ----------
  extinguish: R(N(0.26, 3000, 260, { attack: 0.01, decay: 0.1, sustain: 0.3, release: 0.07, vol: 0.75 }), T('saw', 230, 80, 0.18, { vol: 0.5, release: 0.06 })),
  burnSludge: R(
    N(0.3, 800, 2600, { attack: 0.04, decay: 0.1, sustain: 0.35, release: 0.08, vol: 0.7 }),
    T('saw', 125, 58, 0.3, { vol: 0.55, release: 0.08 }), N(0.06, 2800, 1200, { at: 0.12, vol: 0.4 })
  ),
  burnVines: R(
    N(0.27, 1500, 3800, { attack: 0.03, decay: 0.1, sustain: 0.35, release: 0.08, vol: 0.65 }),
    N(0.08, 3800, 1800, { at: 0.11, vol: 0.5, release: 0.03 }), T('tri', 190, 90, 0.2, { vol: 0.4, release: 0.06 })
  ),
  burnWood: R(
    N(0.3, 2400, 420, { attack: 0.02, decay: 0.12, sustain: 0.3, release: 0.08, vol: 0.7 }),
    T('saw', 180, 70, 0.25, { vol: 0.55, release: 0.07 }), N(0.07, 3200, 1400, { at: 0.13, vol: 0.45 })
  ),
  burnScrap: R(
    N(0.22, 3600, 1200, { vol: 0.55, release: 0.06 }), T('metal', 420, 210, 0.2, { vol: 0.6, release: 0.06 }),
    N(0.07, 4200, 2000, { at: 0.14, vol: 0.5 })
  ),
  burnWaste: R(
    N(0.3, 1700, 300, { attack: 0.05, decay: 0.1, sustain: 0.35, release: 0.09, vol: 0.7 }),
    T('saw', 100, 48, 0.28, { vol: 0.55, release: 0.08 }), T('metal', 190, 110, 0.08, { at: 0.17, vol: 0.45 })
  ),
  meltRock: R(
    N(0.4, 1500, 240, { attack: 0.08, decay: 0.14, sustain: 0.4, release: 0.1, vol: 0.75 }),
    T('sine', 95, 45, 0.36, { vol: 0.7, release: 0.1 }), N(0.1, 2400, 700, { at: 0.28, vol: 0.5, release: 0.04 })
  ),
  meltGlass: R(
    T('tri', 2093, 1560, 0.09, { vol: 0.55, release: 0.04 }), N(0.22, 5600, 900, { at: 0.02, vol: 0.65, release: 0.08 }),
    Q([[1568, 0.04], [1046, 0.08]], { wave: 'tri', at: 0.1, vol: 0.45, release: 0.04 })
  ),
  meltIce: R(
    N(0.3, 3200, 380, { attack: 0.03, vol: 0.65, release: 0.08 }), T('tri', 620, 240, 0.26, { vol: 0.55, release: 0.08 }),
    N(0.08, 2200, 800, { at: 0.16, vol: 0.4 })
  ),
  meltSeal: R(
    N(0.3, 1900, 300, { attack: 0.04, decay: 0.12, sustain: 0.3, release: 0.08, vol: 0.7 }),
    T('saw', 240, 88, 0.26, { vol: 0.55, release: 0.08 }), N(0.07, 2800, 1100, { at: 0.14, vol: 0.45 }),
    N(0.06, 2200, 900, { at: 0.23, vol: 0.35 })
  ),
  lightFire: R(
    N(0.22, 650, 2400, { attack: 0.06, decay: 0.08, sustain: 0.35, release: 0.07, vol: 0.7 }),
    T('saw', 165, 330, 0.18, { vol: 0.45, attack: 0.03, release: 0.06 })
  ),
  lightFurnace: R(
    N(0.36, 300, 1500, { attack: 0.12, decay: 0.08, sustain: 0.5, release: 0.1, vol: 0.7 }),
    T('saw', 88, 180, 0.32, { vol: 0.6, attack: 0.05, release: 0.09 }), T('sine', 62, 62, 0.32, { vol: 0.5, attack: 0.06, release: 0.1 })
  ),
  heatSwitch: R(
    N(0.12, 2400, 1000, { vol: 0.5, release: 0.04 }), Q([[392, 0.06], [523, 0.06], [659, 0.12]], { wave: 'tri', at: 0.04, vol: 0.6, release: 0.05 }),
    N(0.05, 3600, 1800, { at: 0.14, vol: 0.35 })
  ),

  // ---------- plants and growth ----------
  purifySludge: R(
    Q([[523, 0.07], [659, 0.07], [784, 0.07], [1046, 0.17]], { wave: 'sine', vol: 0.65, release: 0.08 }),
    N(0.14, 2600, 1100, { at: 0.02, vol: 0.4, release: 0.06 }), T('tri', 1568, 1568, 0.12, { at: 0.24, vol: 0.4 })
  ),
  growVines: R(
    N(0.32, 750, 2500, { attack: 0.1, decay: 0.1, sustain: 0.35, release: 0.09, vol: 0.55 }),
    T('tri', 180, 530, 0.28, { vol: 0.65, vibRate: 12, vibDepth: 0.06, attack: 0.03, release: 0.07 })
  ),
  sproutLeaf: R(
    T('tri', 330, 800, 0.16, { vol: 0.7, decay: 0.06, sustain: 0.4, release: 0.05 }),
    N(0.12, 2100, 600, { at: 0.04, vol: 0.5, release: 0.05 }), T('sine', 1320, 1320, 0.07, { at: 0.13, vol: 0.35 })
  ),
  rootBreak: R(
    N(0.24, 950, 170, { attack: 0.01, decay: 0.1, sustain: 0.3, release: 0.07, vol: 0.8 }),
    T('saw', 135, 52, 0.26, { vol: 0.7, release: 0.08 }), T('tri', 185, 78, 0.2, { vol: 0.55, release: 0.07 }),
    N(0.07, 2600, 900, { at: 0.02, vol: 0.45 })
  ),

  // ---------- Kanu gadgets ----------
  generator: R(
    Q([[70, 0.06], [84, 0.06], [98, 0.06], [120, 0.16]], { wave: 'saw', vol: 0.65, release: 0.08 }),
    N(0.24, 1500, 700, { at: 0.02, vol: 0.45, release: 0.08 }), T('square', 240, 240, 0.1, { at: 0.2, vol: 0.35 })
  ),
  terminal: R(
    Q([[1320, 0.045], [1760, 0.045], [1320, 0.03], [2093, 0.1]], { wave: 'square', duty: 0.25, vol: 0.55, release: 0.04 }),
    N(0.035, 4400, 2800, { at: 0.03, vol: 0.3 })
  ),
  metalGate: R(
    T('saw', 140, 88, 0.3, { vol: 0.65, release: 0.08 }), T('metal', 225, 150, 0.26, { at: 0.02, vol: 0.6, release: 0.07 }),
    N(0.22, 1600, 600, { vol: 0.45, release: 0.07 }), T('square', 80, 60, 0.12, { at: 0.26, vol: 0.55 })
  ),
  lightsOn: R(
    Q([[523, 0.05], [784, 0.05], [1046, 0.11]], { wave: 'sine', vol: 0.65, release: 0.06 }),
    N(0.16, 6000, 3800, { at: 0.04, vol: 0.35, release: 0.08 }), T('tri', 2093, 2093, 0.12, { at: 0.1, vol: 0.4 })
  ),
  metalPlatform: R(
    T('square', 100, 155, 0.1, { duty: 0.4, vol: 0.7, release: 0.04 }), T('metal', 165, 240, 0.14, { at: 0.03, vol: 0.55, release: 0.05 }),
    N(0.05, 3200, 1600, { at: 0.01, vol: 0.4 }), T('tri', 330, 330, 0.09, { at: 0.11, vol: 0.4 })
  )
};
