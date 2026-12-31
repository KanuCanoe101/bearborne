// Small helpers for the sound effect recipes in tools/sfx/. A recipe is
// { layers: [...] }; each layer is a tone, a noise burst, or a sequence.
// wave: square | pulse | saw | tri | sine | noise | metal
// tone fields: f0, f1 (pitch glide), dur, at (delay), vol, duty, attack, decay,
//   sustain, release, vibRate, vibDepth, fmRatio, fmIndex, fmDecay, lp0/lp1,
//   hp0. Noise layers use f0/f1 as a filter cutoff glide.

export const T = (wave, f0, f1, dur, opts = {}) => ({ wave, f0, f1, dur, ...opts });
export const N = (dur, f0, f1, opts = {}) => ({ wave: 'noise', f0, f1, dur, ...opts });
export const Q = (seq, opts = {}) => ({ seq, ...opts });
export const R = (...layers) => ({ layers });
