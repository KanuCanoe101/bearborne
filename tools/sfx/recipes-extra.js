// Checkpoint, stage gate, and the shield/gadget helper sounds that complete
// the list in data/sfx.json.
import { T, N, Q, R } from '../sfx-kit.js';

export const EXTRA_RECIPES = {
  checkpoint: R(
    Q([[523, 0.06], [784, 0.06], [1046, 0.16]], { wave: 'sine', vol: 0.7, release: 0.07 }),
    T('tri', 1568, 1568, 0.13, { at: 0.1, vol: 0.45 }), N(0.08, 4800, 3000, { at: 0.04, vol: 0.3, release: 0.04 })
  ),
  gateOpen: R(
    T('square', 220, 470, 0.12, { duty: 0.4, vol: 0.65, release: 0.04 }),
    T('saw', 90, 150, 0.22, { vol: 0.45, release: 0.06 }), N(0.16, 1400, 600, { at: 0.02, vol: 0.4, release: 0.05 })
  ),
  // Power barrier refuses a shot of the wrong power: a short falling
  // two-step zap and a low thunk. Different from the menu locked buzz.
  wrongPower: R(
    T('saw', 392, 262, 0.08, { vol: 0.6, release: 0.025 }),
    T('square', 196, 131, 0.12, { at: 0.09, duty: 0.3, vol: 0.62, release: 0.05 }),
    N(0.04, 1100, 500, { at: 0.09, vol: 0.3, release: 0.02 })
  )
};
