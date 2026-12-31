// The birds. Every one is built the way a bird is: a body of overlapping contour
// feathers, a wing with an arm and a hand, and separate flight feathers that slide
// over each other as the wing opens and shuts. Units: one body length.
const h2 = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
const C = {}, c = (h) => (typeof h === 'string' ? (C[h] ??= h2(h)) : h), mix = (a, b, t) => { a = c(a); b = c(b); t = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const ss = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

// body: rows of [z, y, half width, half height] from the face to the root of the tail
// skin(z, up): colour and finish there. up is 1 along the back, -1 along the belly
// finish: [scallops, pale tips, bars, gloss]
export const SPECIES = {
  starling: {
    name: 'Starling', size: 0.62, freq: 7.2, amp: 0.82, bound: 1, glide: 0.42, speed: 1,
    body: [[-0.43, 0.030, 0.030, 0.028], [-0.40, 0.036, 0.058, 0.055], [-0.345, 0.044, 0.082, 0.080], [-0.28, 0.036, 0.088, 0.086], [-0.20, 0.018, 0.105, 0.102], [-0.08, 0, 0.138, 0.130], [0.05, -0.006, 0.140, 0.130], [0.17, 0.002, 0.108, 0.094], [0.28, 0.014, 0.064, 0.050], [0.37, 0.020, 0.040, 0.024]],
    bill: { z: -0.425, y: 0.026, len: 0.165, w: 0.024, h: 0.026, droop: 0.012, col: '#c9a132', tip: '#8a6a22' }, eye: { z: -0.365, y: 0.052, r: 0.0155 },
    shoulder: [0.078, 0.060, -0.165], arm: 0.25, hand: 0.17, chord: 0.31, prim: 9, sec: 9, pLen: [0.24, 0.47], psi: [1.22, 0.10], tail: { n: 12, len: 0.24, fork: -0.01, w: 0.030, wide: 0.42 },
    skin: (z, u) => ({ c: mix('#1b1a19', '#211e1c', ss(-0.3, 0.2, z)), f: [1, 0.75 * ss(-0.36, -0.05, z) * (0.45 + 0.55 * ss(0.4, -0.6, u)) + 0.35, 0, 1] }),
    cov: () => ({ c: '#201f1e', f: [1, 0.42, 0, 0.7] }), pri: (i, x) => ({ c: mix('#2b2926', '#1d1c1e', x), e: '#8a7250', f: [0, 0, 0, 0.12] }), sc: () => ({ c: '#272523', e: '#7f6a4c', f: [0, 0, 0, 0.25] }), tl: () => ({ c: '#242220', e: '#7f6a4c', f: [0, 0, 0, 0.3] }), under: ['#4a443e', 0.55],
  },
  swallow: {
    name: 'Barn swallow', size: 0.60, freq: 5.6, amp: 0.86, bound: 0.4, glide: 0.62, speed: 1.12,
    body: [[-0.385, 0.030, 0.026, 0.020], [-0.365, 0.034, 0.050, 0.044], [-0.32, 0.040, 0.076, 0.070], [-0.25, 0.034, 0.080, 0.078], [-0.17, 0.018, 0.094, 0.090], [-0.06, 0.002, 0.112, 0.106], [0.06, 0, 0.104, 0.094], [0.17, 0.010, 0.076, 0.062], [0.27, 0.018, 0.046, 0.034], [0.35, 0.022, 0.030, 0.018]],
    bill: { z: -0.382, y: 0.026, len: 0.048, w: 0.026, h: 0.014, droop: 0.004, col: '#1c1b1d', tip: '#141315' }, eye: { z: -0.335, y: 0.046, r: 0.0145 },
    shoulder: [0.064, 0.052, -0.155], arm: 0.19, hand: 0.17, chord: 0.235, prim: 9, sec: 8, pLen: [0.20, 0.62], psi: [1.20, 0.06], tail: { n: 12, len: 0.25, fork: 0.44, w: 0.022, wide: 0.36, streamer: 1 },
    skin: (z, u) => { const band = ss(-0.235, -0.215, z) * ss(-0.150, -0.175, z), back = ss(-0.02, 0.16, u), th = ss(-0.215, -0.235, z) * ss(0.10, -0.06, u), fr = ss(-0.350, -0.362, z); let k = mix('#eadbc4', '#121d38', back); k = mix(k, '#121d38', band); k = mix(k, '#8c3518', Math.max(th, fr)); return { c: k, f: [0.8, 0, 0, Math.max(back, band) * (1 - Math.max(th, fr))] }; },
    cov: () => ({ c: '#141f3a', f: [0.9, 0, 0, 0.9] }), pri: (i, x) => ({ c: mix('#1d2029', '#15161b', x), f: [0, 0, 0, 0.25] }), sc: () => ({ c: '#181c28', f: [0, 0, 0, 0.4] }), tl: (i, x) => ({ c: i > 0.15 && x > 0.50 && x < 0.64 ? '#e9e6dd' : '#141a2a', f: [0, 0, 0, 0.5] }), under: ['#8f8474', 0.45],
  },
  dove: {
    name: 'Rock dove', size: 0.80, freq: 5.2, amp: 0.92, bound: 0, glide: 0.45, speed: 1.05,
    body: [[-0.42, 0.052, 0.022, 0.020], [-0.40, 0.056, 0.044, 0.042], [-0.355, 0.064, 0.066, 0.066], [-0.30, 0.054, 0.070, 0.074], [-0.22, 0.022, 0.100, 0.106], [-0.10, -0.004, 0.142, 0.138], [0.03, -0.006, 0.146, 0.134], [0.16, 0.002, 0.112, 0.098], [0.27, 0.014, 0.068, 0.056], [0.35, 0.020, 0.044, 0.028]],
    bill: { z: -0.418, y: 0.046, len: 0.068, w: 0.015, h: 0.016, droop: 0.010, col: '#e4ddd2', tip: '#2b2a2c', at: 0.35 }, eye: { z: -0.370, y: 0.072, r: 0.0140, ring: '#c8571e' },
    shoulder: [0.088, 0.066, -0.155], arm: 0.25, hand: 0.18, chord: 0.34, prim: 10, sec: 11, pLen: [0.27, 0.47], psi: [1.24, 0.12], tail: { n: 12, len: 0.32, fork: -0.05, w: 0.040, wide: 0.62 },
    skin: (z, u) => { const head = ss(-0.27, -0.31, z), neck = ss(-0.305, -0.275, z) * ss(-0.13, -0.19, z), rump = ss(0.13, 0.17, z) * ss(0.33, 0.28, z) * ss(0, 0.5, u); let k = mix('#79818f', '#8f96a3', ss(-0.1, 0.1, z)); k = mix(k, '#4c5563', head); k = mix(k, '#3f4a55', neck); k = mix(k, '#e2e3e4', rump); return { c: k, f: [0.7, 0, 0, neck * 1.0] }; },
    cov: (r, x) => ({ c: '#a6adb8', f: [0.7, 0, 0, 0] }), gc: (r, x) => ({ c: r < 0.9 && x > 0.55 ? '#1d1e23' : '#a3aab5', f: [0, 0, 0, 0] }), pri: (i, x) => ({ c: mix('#7e858f', '#4a4c53', x * 0.7 + i * 0.3), f: [0, 0, 0, 0] }), sc: (i, x) => ({ c: x > 0.62 ? '#1c1d22' : '#98a0ab', f: [0, 0, 0, 0] }), tl: (i, x) => ({ c: x > 0.80 ? '#22242a' : '#7d8592', f: [0, 0, 0, 0] }), under: ['#e4e6e8', 0.85],
  },
  beeeater: {
    name: 'Bee-eater', size: 0.66, freq: 5.8, amp: 0.80, bound: 0.5, glide: 0.66, speed: 1.05,
    body: [[-0.35, 0.040, 0.026, 0.024], [-0.33, 0.046, 0.048, 0.048], [-0.285, 0.050, 0.070, 0.068], [-0.22, 0.040, 0.076, 0.076], [-0.14, 0.018, 0.094, 0.094], [-0.03, 0, 0.112, 0.106], [0.09, 0.002, 0.100, 0.090], [0.20, 0.012, 0.070, 0.058], [0.29, 0.020, 0.044, 0.032], [0.36, 0.024, 0.030, 0.018]],
    bill: { z: -0.345, y: 0.034, len: 0.205, w: 0.016, h: 0.017, droop: 0.050, col: '#17171a', tip: '#101012' }, eye: { z: -0.300, y: 0.052, r: 0.0140, ring: '#7a1f14' },
    shoulder: [0.066, 0.056, -0.125], arm: 0.22, hand: 0.16, chord: 0.30, prim: 9, sec: 10, pLen: [0.25, 0.45], psi: [1.22, 0.10], tail: { n: 12, len: 0.32, fork: -0.02, w: 0.026, wide: 0.34, pin: 0.11 },
    skin: (z, u) => { const s = z - u * 0.02; let k = mix('#8a4420', '#c08f34', ss(-0.16, 0.02, z)); const low = ss(0.12, -0.12, u); let b = mix('#2f8f9e', '#58aeb4', ss(-0.1, 0.2, z)); b = mix(b, '#e0b32c', ss(-0.205, -0.220, z)); b = mix(b, '#15161a', ss(-0.222, -0.212, z) * ss(-0.190, -0.200, z)); k = mix(k, b, low); const mask = ss(0.34, 0.24, Math.abs(u - 0.08)) * ss(-0.20, -0.215, z) * ss(-0.352, -0.342, z); k = mix(k, '#121316', mask); k = mix(k, '#8fbdb0', ss(-0.330, -0.342, z) * ss(0.2, 0.4, u)); k = mix(k, '#4c8f6c', ss(0.18, 0.28, z) * (1 - low)); return { c: k, f: [0.75, 0, 0, 0.12] }; },
    cov: (r) => ({ c: r < 1 ? mix('#4f8f63', '#8a4a24', ss(0.05, 0.35, r)) : '#3d8f8a', f: [0.8, 0, 0, 0.1] }), pri: (i, x) => ({ c: x > 0.88 ? '#17181b' : mix('#2d8d95', '#3a8f7c', x), f: [0, 0, 0, 0.1] }), sc: (i, x) => ({ c: x > 0.80 ? '#17181b' : '#8d4b25', f: [0, 0, 0, 0] }), tl: (i, x) => ({ c: mix('#3a8a74', '#2b6f72', x), f: [0, 0, 0, 0.1] }), under: ['#c98a58', 0.8],
  },
  gull: {
    name: 'Herring gull', size: 1.08, freq: 2.9, amp: 0.62, bound: 0, glide: 0.72, speed: 0.95,
    body: [[-0.45, 0.034, 0.024, 0.024], [-0.425, 0.040, 0.050, 0.048], [-0.375, 0.046, 0.068, 0.068], [-0.31, 0.038, 0.072, 0.074], [-0.22, 0.018, 0.092, 0.096], [-0.08, 0, 0.122, 0.116], [0.06, -0.002, 0.118, 0.106], [0.19, 0.006, 0.084, 0.072], [0.29, 0.016, 0.052, 0.040], [0.37, 0.022, 0.036, 0.022]],
    bill: { z: -0.445, y: 0.028, len: 0.105, w: 0.017, h: 0.023, droop: 0.016, col: '#dfb13c', tip: '#c98f2c', hook: 1 }, eye: { z: -0.395, y: 0.056, r: 0.0120, ring: '#e3c14a' },
    shoulder: [0.070, 0.060, -0.165], arm: 0.43, hand: 0.26, chord: 0.29, prim: 10, sec: 13, pLen: [0.23, 0.52], psi: [1.24, 0.08], tail: { n: 12, len: 0.24, fork: -0.01, w: 0.036, wide: 0.55 },
    skin: (z, u) => ({ c: mix('#eceef0', '#a3acb8', ss(-0.20, -0.14, z) * ss(0.22, 0.14, z) * ss(0.25, 0.42, u)), f: [0.45, 0, 0, 0] }),
    cov: () => ({ c: '#a3acb8', f: [0.5, 0, 0, 0] }), pri: (i, x) => ({ c: i > 0.42 ? (x > 0.93 || (i > 0.82 && x > 0.74 && x < 0.84) ? '#f3f4f4' : x > 0.95 - i * 0.62 ? '#17181b' : '#a3acb8') : x > 0.86 ? '#f3f4f4' : '#a3acb8', f: [0, 0, 0, 0] }), sc: (i, x) => ({ c: x > 0.80 ? '#f3f4f4' : '#a3acb8', f: [0, 0, 0, 0] }), tl: () => ({ c: '#f0f1f2', f: [0, 0, 0, 0] }), under: ['#eceff1', 0.92],
  },
  goose: {
    name: 'Canada goose', size: 1.45, freq: 3.5, amp: 0.66, bound: 0, glide: 0.18, speed: 1.02,
    body: [[-0.60, 0.052, 0.020, 0.018], [-0.585, 0.056, 0.036, 0.034], [-0.548, 0.060, 0.044, 0.046], [-0.505, 0.054, 0.036, 0.038], [-0.44, 0.042, 0.030, 0.031], [-0.36, 0.028, 0.034, 0.036], [-0.28, 0.012, 0.060, 0.062], [-0.17, -0.004, 0.106, 0.104], [-0.03, -0.012, 0.128, 0.122], [0.11, -0.006, 0.112, 0.102], [0.23, 0.008, 0.074, 0.062], [0.32, 0.018, 0.046, 0.030]],
    bill: { z: -0.598, y: 0.046, len: 0.075, w: 0.020, h: 0.020, droop: 0.008, col: '#1b1b1d', tip: '#121214', flat: 1 }, eye: { z: -0.562, y: 0.066, r: 0.0085 },
    shoulder: [0.074, 0.052, -0.165], arm: 0.33, hand: 0.21, chord: 0.30, prim: 10, sec: 14, pLen: [0.25, 0.43], psi: [1.24, 0.14], tail: { n: 14, len: 0.16, fork: -0.04, w: 0.026, wide: 0.55 },
    skin: (z, u) => { const n = ss(-0.27, -0.30, z), chin = ss(-0.515, -0.530, z) * ss(-0.578, -0.565, z) * ss(0.42, 0.22, u); let k = mix('#b9a88f', '#6a5642', ss(-0.35, 0.35, u)); k = mix(k, '#ece9e2', ss(0.15, 0.20, z) * ss(0.30, -0.10, u)); k = mix(k, '#17171a', n); k = mix(k, '#eeece6', chin); k = mix(k, '#1b1a1b', ss(0.24, 0.28, z) * ss(0, 0.4, u)); return { c: k, f: [n > 0.5 ? 0.25 : 1, 0, n > 0.5 ? 0 : 0.18, n * 0.12] }; },
    cov: () => ({ c: '#6e5945', f: [1, 0.12, 0, 0] }), pri: (i, x) => ({ c: mix('#4a3d32', '#231f1d', x * 0.6 + i * 0.4), f: [0, 0, 0, 0] }), sc: () => ({ c: '#4a3e34', e: '#8e7c66', f: [0, 0, 0, 0] }), tl: () => ({ c: '#1c1b1b', f: [0, 0, 0, 0] }), under: ['#8d8173', 0.6],
  },
  flamingo: {
    name: 'Flamingo', size: 1.62, freq: 3.4, amp: 0.68, bound: 0, glide: 0.15, speed: 1,
    body: [[-0.735, -0.022, 0.016, 0.016], [-0.72, -0.012, 0.027, 0.027], [-0.69, -0.004, 0.031, 0.032], [-0.655, -0.006, 0.023, 0.024], [-0.58, -0.016, 0.0155, 0.0165], [-0.48, -0.018, 0.0155, 0.0165], [-0.38, -0.010, 0.0185, 0.020], [-0.29, 0, 0.034, 0.036], [-0.19, 0.002, 0.074, 0.074], [-0.07, -0.004, 0.102, 0.098], [0.05, 0, 0.088, 0.080], [0.15, 0.010, 0.054, 0.044], [0.22, 0.016, 0.034, 0.022]],
    bill: { z: -0.730, y: -0.024, len: 0.090, w: 0.015, h: 0.020, droop: 0.062, col: '#e3a79a', tip: '#17161a', at: 0.55, bent: 1 }, eye: { z: -0.702, y: 0.004, r: 0.0070, ring: '#ecd28a' },
    shoulder: [0.060, 0.044, -0.165], arm: 0.32, hand: 0.19, chord: 0.27, prim: 11, sec: 14, pLen: [0.21, 0.34], psi: [1.24, 0.14], tail: { n: 10, len: 0.08, fork: 0, w: 0.020, wide: 0.45 }, legs: { len: 0.56, col: '#d9788a', r: 0.0085, y: -0.022, z: 0.12 },
    skin: (z, u) => ({ c: mix('#eab9ad', '#e08f86', ss(-0.3, 0.1, z) * 0.55 + 0.35 * ss(-0.62, -0.70, z)), f: [0.7, 0, 0, 0] }),
    cov: (r) => ({ c: mix('#d64c54', '#e58a84', ss(0.2, 1.4, r) * 0.6), f: [0.8, 0, 0, 0] }), gc: () => ({ c: '#cf3f4c', f: [0, 0, 0, 0] }), pri: () => ({ c: '#17161a', f: [0, 0, 0, 0] }), sc: () => ({ c: '#1a181c', f: [0, 0, 0, 0] }), tl: () => ({ c: '#eaa79d', f: [0, 0, 0, 0] }), under: ['#d8485a', 0.35],
  },
  crane: {
    name: 'Red-crowned crane', size: 1.85, freq: 2.5, amp: 0.66, bound: 0, glide: 0.40, speed: 0.98,
    body: [[-0.70, 0.022, 0.014, 0.013], [-0.685, 0.025, 0.026, 0.025], [-0.655, 0.029, 0.031, 0.031], [-0.62, 0.025, 0.025, 0.025], [-0.55, 0.016, 0.019, 0.020], [-0.46, 0.010, 0.020, 0.021], [-0.37, 0.006, 0.024, 0.026], [-0.28, 0.002, 0.044, 0.046], [-0.17, -0.002, 0.084, 0.082], [-0.04, -0.006, 0.104, 0.098], [0.09, 0, 0.086, 0.078], [0.19, 0.010, 0.056, 0.046], [0.27, 0.016, 0.036, 0.024]],
    bill: { z: -0.695, y: 0.018, len: 0.130, w: 0.011, h: 0.013, droop: 0.006, col: '#8b8a76', tip: '#b3ad92' }, eye: { z: -0.668, y: 0.033, r: 0.0068 },
    shoulder: [0.062, 0.046, -0.165], arm: 0.43, hand: 0.24, chord: 0.34, prim: 10, sec: 16, pLen: [0.27, 0.42], psi: [1.22, 0.16], tail: { n: 12, len: 0.13, fork: -0.02, w: 0.028, wide: 0.5 }, legs: { len: 0.44, col: '#23252a', r: 0.0085, y: -0.022, z: 0.14 },
    skin: (z, u) => { const cap = ss(-0.632, -0.642, z) * ss(-0.692, -0.684, z) * ss(0.55, 0.75, u), nk = ss(-0.638, -0.622, z) * ss(-0.355, -0.385, z); let k = mix('#f0f0ee', '#1d1e22', nk * (z < -0.56 ? ss(0.75, 0.45, u) : 1)); k = mix(k, '#1d1e22', ss(-0.655, -0.668, z) * ss(0.45, 0.25, u)); return { c: mix(k, '#b32a20', cap), f: [0.5, 0, 0, 0] }; },
    cov: () => ({ c: '#eeefee', f: [0.5, 0, 0, 0] }), pri: () => ({ c: '#f1f1ef', f: [0, 0, 0, 0] }), sc: (i, x) => ({ c: x < 0.3 ? '#eeefee' : '#1b1c20', f: [0, 0, 0, 0] }), tl: () => ({ c: '#f0f0ee', f: [0, 0, 0, 0] }), under: ['#eeeeec', 0.9],
  },
  falcon: {
    name: 'Peregrine falcon', size: 2.0, freq: 4.4, amp: 0.60, bound: 0, glide: 0.55, speed: 1.3,
    body: [[-0.395, 0.030, 0.024, 0.026], [-0.375, 0.040, 0.052, 0.052], [-0.325, 0.048, 0.078, 0.074], [-0.265, 0.040, 0.082, 0.082], [-0.18, 0.018, 0.108, 0.108], [-0.07, 0, 0.142, 0.134], [0.05, -0.004, 0.134, 0.122], [0.17, 0.004, 0.098, 0.084], [0.27, 0.014, 0.064, 0.050], [0.35, 0.020, 0.046, 0.028]],
    bill: { z: -0.390, y: 0.030, len: 0.058, w: 0.021, h: 0.030, droop: 0.034, col: '#d9b23c', tip: '#2a2d33', at: 0.35, hook: 1 }, eye: { z: -0.340, y: 0.056, r: 0.0165, ring: '#dcb53a' },
    shoulder: [0.082, 0.062, -0.165], arm: 0.27, hand: 0.22, chord: 0.30, prim: 10, sec: 12, pLen: [0.25, 0.55], psi: [1.22, 0.08], tail: { n: 12, len: 0.34, fork: -0.02, w: 0.034, wide: 0.55 }, feet: '#d9b23c',
    skin: (z, u) => { const back = ss(-0.02, 0.22, u), hood = ss(-0.225, -0.245, z), cheek = ss(0.10, -0.06, u) * ss(-0.225, -0.24, z), mous = ss(0.045, 0.02, Math.abs(z + 0.325 + (u - 0.1) * 0.03)) * ss(-0.75, -0.5, u); let k = mix('#ded5c4', '#414b58', back); k = mix(k, '#1f242b', hood * ss(-0.1, 0.12, u)); k = mix(k, '#ebe6da', cheek * ss(-0.1, -0.3, u) * 0.6); k = mix(k, '#1f242b', mous * hood); return { c: k, f: [0.8 * back + 0.35, 0, (1 - back) * ss(-0.20, -0.08, z) * 0.9 + back * 0.16, 0] }; },
    cov: () => ({ c: '#444e5b', f: [0.9, 0.08, 0.12, 0] }), pri: (i, x) => ({ c: mix('#3a424d', '#23272e', x), f: [0, 0, 0.5, 0] }), sc: (i, x) => ({ c: '#3d4652', e: '#8d9198', f: [0, 0, 0.5, 0] }), tl: (i, x) => ({ c: x > 0.93 ? '#cfcabf' : '#4d5865', f: [0, 0, 0.9, 0] }), under: ['#b9b4aa', 0.75],
  },
  crow: {
    name: 'Carrion crow', size: 1.02, freq: 3.4, amp: 0.68, bound: 0, glide: 0.34, speed: 1,
    body: [[-0.43, 0.036, 0.026, 0.026], [-0.405, 0.042, 0.054, 0.054], [-0.355, 0.048, 0.076, 0.076], [-0.29, 0.040, 0.079, 0.081], [-0.20, 0.018, 0.104, 0.104], [-0.08, 0, 0.134, 0.126], [0.05, -0.004, 0.130, 0.118], [0.17, 0.004, 0.098, 0.084], [0.28, 0.014, 0.060, 0.048], [0.36, 0.020, 0.040, 0.024]],
    bill: { z: -0.425, y: 0.034, len: 0.135, w: 0.021, h: 0.030, droop: 0.022, col: '#1b1b1e', tip: '#101012' }, eye: { z: -0.368, y: 0.058, r: 0.0130 },
    shoulder: [0.078, 0.062, -0.165], arm: 0.36, hand: 0.21, chord: 0.35, prim: 10, sec: 12, pLen: [0.28, 0.46], psi: [1.24, 0.20], tail: { n: 12, len: 0.29, fork: -0.05, w: 0.036, wide: 0.60 },
    skin: () => ({ c: '#18181b', f: [0.75, 0, 0, 0.55] }), cov: () => ({ c: '#19191d', f: [0.8, 0, 0, 0.6] }), pri: (i, x) => ({ c: mix('#1d1d21', '#141416', x), f: [0, 0, 0, 0.2] }), sc: () => ({ c: '#1b1b1f', f: [0, 0, 0, 0.35] }), tl: () => ({ c: '#19191c', f: [0, 0, 0, 0.35] }), under: ['#2c2b2e', 0.6],
  },
  puffin: {
    name: 'Atlantic puffin', size: 0.74, freq: 8.4, amp: 0.80, bound: 0, glide: 0.06, speed: 1.05,
    body: [[-0.41, 0.036, 0.022, 0.036], [-0.385, 0.042, 0.060, 0.070], [-0.335, 0.046, 0.090, 0.092], [-0.27, 0.036, 0.096, 0.098], [-0.18, 0.012, 0.122, 0.124], [-0.05, -0.006, 0.150, 0.144], [0.09, -0.006, 0.140, 0.128], [0.21, 0.004, 0.096, 0.082], [0.30, 0.014, 0.060, 0.044], [0.37, 0.020, 0.038, 0.022]],
    bill: { z: -0.400, y: 0.030, len: 0.115, w: 0.019, h: 0.056, droop: 0.018, col: '#46566a', tip: '#d8622c', at: 0.34, hook: 1 }, eye: { z: -0.345, y: 0.062, r: 0.0125, ring: '#c65a2e' },
    shoulder: [0.086, 0.060, -0.150], arm: 0.20, hand: 0.15, chord: 0.225, prim: 10, sec: 9, pLen: [0.17, 0.33], psi: [1.22, 0.12], tail: { n: 12, len: 0.11, fork: -0.03, w: 0.026, wide: 0.42 }, feet: '#d8662c',
    skin: (z, u) => { const face = ss(-0.255, -0.275, z) * ss(0.66, 0.52, u) * ss(-0.62, -0.46, u), low = ss(0.06, -0.10, u) * ss(-0.225, -0.205, z); let k = mix('#1c1c20', '#eceae4', low); k = mix(k, '#d9d9d6', face); return { c: k, f: [0.55, 0, 0, 0.15 * (1 - low) * (1 - face)] }; },
    cov: () => ({ c: '#202024', f: [0.6, 0, 0, 0.1] }), pri: () => ({ c: '#1c1c20', f: [0, 0, 0, 0] }), sc: () => ({ c: '#212126', f: [0, 0, 0, 0] }), tl: () => ({ c: '#1d1d21', f: [0, 0, 0, 0] }), under: ['#8a8b8e', 0.6],
  },
  swan: {
    name: 'Mute swan', size: 1.95, freq: 2.7, amp: 0.64, bound: 0, glide: 0.12, speed: 1,
    body: [[-0.735, 0.030, 0.014, 0.014], [-0.72, 0.034, 0.027, 0.026], [-0.688, 0.039, 0.033, 0.035], [-0.645, 0.035, 0.026, 0.028], [-0.56, 0.025, 0.0215, 0.0235], [-0.46, 0.017, 0.0235, 0.0255], [-0.37, 0.009, 0.029, 0.032], [-0.28, 0.001, 0.056, 0.059], [-0.17, -0.007, 0.104, 0.104], [-0.03, -0.014, 0.128, 0.123], [0.11, -0.008, 0.110, 0.101], [0.22, 0.006, 0.072, 0.061], [0.31, 0.018, 0.044, 0.030]],
    bill: { z: -0.732, y: 0.026, len: 0.088, w: 0.018, h: 0.019, droop: 0.012, col: '#1b1b1d', tip: '#cf6d33', at: 0.22, flat: 1 }, eye: { z: -0.700, y: 0.044, r: 0.0072 },
    shoulder: [0.074, 0.050, -0.165], arm: 0.42, hand: 0.24, chord: 0.31, prim: 11, sec: 16, pLen: [0.26, 0.42], psi: [1.24, 0.15], tail: { n: 14, len: 0.15, fork: -0.05, w: 0.028, wide: 0.50 },
    skin: (z) => ({ c: mix('#f1f0ec', '#e9e2d2', ss(-0.5, -0.7, z) * 0.6), f: [0.6, 0, 0, 0] }), cov: () => ({ c: '#f1f1ee', f: [0.65, 0, 0, 0] }), pri: () => ({ c: '#eeeeeb', f: [0, 0, 0, 0] }), sc: () => ({ c: '#f0f0ed', f: [0, 0, 0, 0] }), tl: () => ({ c: '#f0f0ed', f: [0, 0, 0, 0] }), under: ['#ecebe6', 0.9],
  },
  parakeet: {
    name: 'Ring-necked parakeet', size: 0.80, freq: 6.6, amp: 0.74, bound: 0, glide: 0.20, speed: 1.12,
    body: [[-0.355, 0.034, 0.030, 0.034], [-0.335, 0.042, 0.058, 0.062], [-0.290, 0.048, 0.076, 0.076], [-0.225, 0.038, 0.078, 0.080], [-0.15, 0.018, 0.094, 0.094], [-0.04, 0, 0.112, 0.106], [0.08, 0, 0.100, 0.088], [0.18, 0.010, 0.070, 0.056], [0.26, 0.018, 0.044, 0.032], [0.33, 0.022, 0.030, 0.018]],
    bill: { z: -0.348, y: 0.038, len: 0.060, w: 0.024, h: 0.040, droop: 0.046, col: '#a8322c', tip: '#6e2320', hook: 1 }, eye: { z: -0.312, y: 0.058, r: 0.0120, ring: '#cf8d72' },
    shoulder: [0.066, 0.054, -0.130], arm: 0.24, hand: 0.17, chord: 0.27, prim: 10, sec: 10, pLen: [0.23, 0.50], psi: [1.22, 0.06], tail: { n: 12, len: 0.50, fork: -0.27, w: 0.024, wide: 0.24, pin: 0.10 },
    skin: (z, u) => { let k = mix('#6d8c4a', '#8fa364', ss(0.1, -0.5, u)); k = mix(k, '#7d9f7c', ss(-0.27, -0.31, z) * ss(0.1, 0.5, u) * 0.7); const ring = ss(-0.232, -0.222, z) * ss(-0.200, -0.212, z); k = mix(k, '#c98078', ring * ss(-0.3, 0.1, u)); k = mix(k, '#1e211d', ss(-0.262, -0.252, z) * ss(-0.224, -0.232, z) * ss(-0.2, -0.4, u)); return { c: k, f: [0.7, 0, 0, 0.1] }; },
    cov: (r) => ({ c: mix('#5f8042', '#748f50', ss(0.4, 0, r)), f: [0.7, 0, 0, 0.1] }), pri: (i, x) => ({ c: mix('#3f6d3c', '#2c4a34', x), f: [0, 0, 0, 0] }), sc: () => ({ c: '#557643', f: [0, 0, 0, 0] }), tl: (i, x) => ({ c: mix('#4f8a6a', '#3d7f92', x), f: [0, 0, 0, 0.1] }), under: ['#93a05c', 0.6],
  },
  kingfisher: {
    name: 'Kingfisher', size: 0.56, freq: 8.0, amp: 0.80, bound: 0, glide: 0.10, speed: 1.2,
    body: [[-0.375, 0.036, 0.028, 0.030], [-0.350, 0.044, 0.066, 0.066], [-0.300, 0.050, 0.096, 0.094], [-0.225, 0.040, 0.100, 0.098], [-0.13, 0.014, 0.112, 0.112], [-0.01, -0.002, 0.126, 0.120], [0.10, 0, 0.108, 0.096], [0.19, 0.010, 0.070, 0.056], [0.26, 0.016, 0.042, 0.028]],
    bill: { z: -0.370, y: 0.034, len: 0.255, w: 0.019, h: 0.024, droop: 0.004, col: '#1a1a1d', tip: '#111113' }, eye: { z: -0.315, y: 0.062, r: 0.0150 },
    shoulder: [0.074, 0.058, -0.130], arm: 0.19, hand: 0.14, chord: 0.27, prim: 10, sec: 10, pLen: [0.22, 0.36], psi: [1.22, 0.14], tail: { n: 12, len: 0.13, fork: -0.01, w: 0.026, wide: 0.40 },
    skin: (z, u) => { const back = ss(0.02, 0.20, u); let k = mix('#ac6636', '#29596e', back); k = mix(k, '#5fa3b4', back * ss(0.55, 0.92, u) * ss(-0.16, -0.05, z)); const cheek = ss(-0.215, -0.235, z) * ss(0.42, 0.30, u) * ss(-0.35, -0.15, u); k = mix(k, '#bd672c', cheek); k = mix(k, '#ece6da', ss(-0.250, -0.235, z) * ss(-0.175, -0.195, z) * ss(0.40, 0.28, u) * ss(-0.12, 0.02, u)); k = mix(k, '#ece6da', ss(-0.21, -0.24, z) * ss(-0.45, -0.70, u)); return { c: k, f: [0.7, 0.25 * back, 0, 0.45 * back] }; },
    cov: () => ({ c: '#2a5f73', f: [0.7, 0.45, 0, 0.35] }), pri: (i, x) => ({ c: mix('#20566c', '#25363f', x), f: [0, 0, 0, 0.1] }), sc: () => ({ c: '#225f78', f: [0, 0, 0, 0.2] }), tl: () => ({ c: '#1f6f95', f: [0, 0, 0, 0.3] }), under: ['#b77345', 0.7],
  },
  owl: {
    name: 'Barn owl', size: 1.04, freq: 2.9, amp: 0.70, bound: 0, glide: 0.48, speed: 0.9,
    body: [[-0.360, 0.022, 0.046, 0.052], [-0.352, 0.022, 0.082, 0.092], [-0.325, 0.026, 0.112, 0.118], [-0.265, 0.028, 0.120, 0.122], [-0.19, 0.014, 0.112, 0.114], [-0.08, 0, 0.122, 0.118], [0.05, 0, 0.108, 0.098], [0.16, 0.008, 0.074, 0.060], [0.25, 0.016, 0.044, 0.030]],
    bill: { z: -0.356, y: 0.012, len: 0.022, w: 0.012, h: 0.026, droop: 0.030, col: '#d8c8b2', tip: '#b9a58c', hook: 1 }, eye: { z: -0.349, y: 0.040, r: 0.0175 },
    shoulder: [0.080, 0.056, -0.145], arm: 0.35, hand: 0.22, chord: 0.37, prim: 10, sec: 13, pLen: [0.31, 0.45], psi: [1.22, 0.16], tail: { n: 12, len: 0.17, fork: -0.01, w: 0.034, wide: 0.55 },
    skin: (z, u) => { const face = ss(-0.330, -0.342, z), low = ss(0.10, -0.10, u); let k = mix('#c08d4f', '#a79a8a', 0.35 + 0.3 * ss(0.4, 0.9, u)); k = mix(k, '#efe7d8', low); k = mix(k, '#8d5f35', ss(-0.318, -0.330, z)); k = mix(k, '#f3eee4', face); return { c: k, f: [0.6 * (1 - face), 0.35 * (1 - low) * (1 - face), 0, 0] }; },
    cov: (r) => ({ c: mix('#c49358', '#ad9a82', ss(0.2, 1, r) * 0.6), f: [0.7, 0.35, 0, 0] }), pri: (i, x) => ({ c: mix('#d3a566', '#bd9159', x), f: [0, 0, 0.55, 0] }), sc: () => ({ c: '#cfa365', f: [0, 0, 0.5, 0] }), tl: () => ({ c: '#d6b07a', f: [0, 0, 0.6, 0] }), under: ['#f1ebdf', 0.92],
  },
  eagle: {
    name: 'Golden eagle', size: 3.1, freq: 2.2, amp: 0.56, bound: 0, glide: 0.70, speed: 1.2,
    body: [[-0.425, 0.034, 0.026, 0.030], [-0.400, 0.044, 0.056, 0.056], [-0.345, 0.050, 0.076, 0.074], [-0.275, 0.040, 0.084, 0.086], [-0.18, 0.016, 0.116, 0.116], [-0.06, -0.002, 0.142, 0.134], [0.07, -0.004, 0.130, 0.118], [0.18, 0.004, 0.094, 0.082], [0.28, 0.014, 0.060, 0.048], [0.36, 0.020, 0.044, 0.026]],
    bill: { z: -0.418, y: 0.034, len: 0.092, w: 0.022, h: 0.040, droop: 0.050, col: '#d6ab3a', tip: '#26262b', at: 0.34, hook: 1 }, eye: { z: -0.358, y: 0.060, r: 0.0135, ring: '#c98f34' },
    shoulder: [0.082, 0.062, -0.170], arm: 0.44, hand: 0.24, chord: 0.38, prim: 10, sec: 16, pLen: [0.32, 0.50], psi: [1.26, 0.30], tail: { n: 12, len: 0.32, fork: -0.04, w: 0.040, wide: 0.62 }, feet: '#d6ab3a',
    skin: (z, u) => { let k = mix('#3a2a1e', '#4b3627', ss(-0.4, 0.5, u)); k = mix(k, '#b0823f', ss(-0.17, -0.27, z) * ss(-0.30, 0.25, u) * ss(-0.40, -0.36, z)); k = mix(k, '#6e4f2e', ss(-0.35, -0.39, z)); return { c: k, f: [0.95, 0.10, 0, 0] }; },
    cov: (r) => ({ c: mix('#46331f', '#8a6a44', ss(0.15, 0.6, r) * ss(1.2, 0.7, r)), f: [0.95, 0.15, 0, 0] }), pri: (i, x) => ({ c: mix('#4d4136', '#1d1815', ss(0.25, 0.6, x)), f: [0, 0, 0.35, 0] }), sc: (i, x) => ({ c: mix('#5b4936', '#2a211b', ss(0.55, 0.85, x)), f: [0, 0, 0.5, 0] }), tl: (i, x) => ({ c: mix('#6a5742', '#241c17', ss(0.55, 0.75, x)), f: [0, 0, 0.5, 0] }), under: ['#4a392a', 0.55],
  },
};
// once in a long while one is born without any colour at all
SPECIES.white = { ...SPECIES.starling, name: 'White starling', size: 0.70, skin: (z, u) => ({ c: mix('#f6f3ec', '#ece6da', ss(0.3, -0.6, u)), f: [1, 0, 0, 0] }), cov: () => ({ c: '#f5f2eb', f: [1, 0, 0, 0] }), pri: () => ({ c: '#f2eee6', f: [0, 0, 0, 0] }), sc: () => ({ c: '#f3efe8', f: [0, 0, 0, 0] }), tl: () => ({ c: '#f3efe8', f: [0, 0, 0, 0] }), under: ['#f4f0e8', 0.9], bill: { ...SPECIES.starling.bill, col: '#d9a14a', tip: '#c48a3a' } };
export const FLOCKERS = ['starling', 'swallow', 'dove', 'beeeater', 'gull', 'goose', 'flamingo', 'crane', 'crow', 'puffin', 'swan', 'parakeet', 'kingfisher', 'owl'];

/* ---------------------------------------------------------- geometry
   kinds: 0 body, 1 arm, 2 hand, 3 feather on the arm, 4 feather on the hand, 5 tail feather
   aK: kind, side, root along the bone, spread angle      aF: along, across, height, root chord
   aP: scallops, pale tips, bars, gloss                    uv: pattern coordinates             */
const catmull = (P, t) => { const n = P.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(n, i + 2)]; return b.map((v, k) => 0.5 * (2 * v + (d[k] - a[k]) * f + (2 * a[k] - 5 * v + 4 * d[k] - e[k]) * f * f + (3 * v - a[k] - 3 * d[k] + e[k]) * f * f * f)); };

export function birdMesh(sp, lod) {
  const V = { position: [], normal: [], color: [], aK: [], aF: [], aP: [], uv: [] }, I = []; let n = 0;
  const L = [{ ring: 30, seg: 18, feather: 6, arm: 9, around: 9, cov: 1, eye: 1 }, { ring: 13, seg: 9, feather: 2, arm: 3, around: 5, cov: 0, eye: 1 }, { ring: 6, seg: 5, feather: 1, arm: 1, around: 3, cov: 0, eye: 0 }][lod];
  const put = (p, nn, col, k, f, pt, uv) => { V.position.push(...p); V.normal.push(...nn); V.color.push(...c(col)); V.aK.push(...k); V.aF.push(...f); V.aP.push(...pt); V.uv.push(...uv); return n++; };
  const body0 = [0, 0, 0, 0], f0 = [0, 0, 0, 0];

  // a skin over rows of ovals
  const skin = (rows, N, seg, paint, uvk = [1, 1], close = true) => {
    const start = n, R = []; for (let i = 0; i <= N; i++) R.push(catmull(rows, i / N));
    for (let i = 0; i <= N; i++) { const [z, y, w, h] = R[i], a = R[Math.max(0, i - 1)], b = R[Math.min(N, i + 1)], dz = b[0] - a[0] || 1e-4; for (let j = 0; j <= seg; j++) { const th = -Math.PI / 2 + (j / seg) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), slope = -(cs * cs * (b[2] - a[2]) + sn * sn * (b[3] - a[3])) / dz - sn * (b[1] - a[1]) / dz, nx = cs / Math.max(1e-4, w), ny = sn / Math.max(1e-4, h), l = Math.hypot(nx, ny), q = paint(z, sn, cs), N3 = [nx / l, ny / l, slope], m = Math.hypot(...N3); put([cs * w, y + sn * h, z], N3.map((v) => v / m), q.c, body0, f0, q.f || [0, 0, 0, 0], [(j / seg) * uvk[0], z * uvk[1]]); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < seg; j++) { const a = start + i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    if (close) for (const e of [0, N]) { const [z, y] = R[e], q = paint(z, 0, 1), m = put([0, y, z], [0, 0, e ? 1 : -1], q.c, body0, f0, [0, 0, 0, 0], [0, 0]); for (let j = 0; j < seg; j++) { const a = start + e * (seg + 1) + j; e ? I.push(a, a + 1, m) : I.push(a + 1, a, m); } }
  };
  skin(sp.body, L.ring, L.seg, sp.skin, [sp.neck ? 14 : 16, 21]);

  // bill, eyes, legs
  const B = sp.bill, bs = lod ? 2 : 6, bat = B.at ?? 0.7, row = (i) => { const x = i / bs, dn = B.bent ? B.droop * ss(0.25, 1, x) * 1.2 : B.droop * x * x, t = B.flat ? 1 - 0.35 * x : (1 - x) ** (B.hook ? 0.6 : 0.85); return [B.z - B.len * x * (B.bent ? 1 - 0.25 * x : 1), B.y - dn, Math.max(0.002, B.w * (B.flat ? (1 - 0.15 * x) : t)), Math.max(0.002, B.h * t * (B.flat ? 0.75 : 1))]; };
  { const rows = []; for (let i = bs; i >= 0; i--) rows.push(row(i)); skin(rows, bs, lod ? 4 : 8, (z) => ({ c: mix(B.col, B.tip, ss(bat - 0.08, bat + 0.08, (B.z - z) / B.len)), f: [0, 0, 0, 0.35] }), [0, 0]); }
  if (L.eye) { const E = sp.eye; let k = 0; for (let i = 0; i < L.ring; i++) { const r = catmull(sp.body, i / L.ring); if (r[0] <= E.z) k = i; } const r = catmull(sp.body, (k + 0.5) / L.ring), dy = E.y - r[1], x = r[2] * Math.sqrt(Math.max(0, 1 - (dy / r[3]) ** 2));
    const orb = (sg, rad, out, col, gl) => { const s = n, A = lod ? 5 : 10, H = lod ? 3 : 5; for (let i = 0; i <= H; i++) for (let j = 0; j <= A; j++) { const a = (i / H) * Math.PI / 2, b = (j / A) * Math.PI * 2, nn = [Math.cos(a) * sg, Math.sin(a) * Math.sin(b), Math.sin(a) * Math.cos(b)]; put([sg * (x + out) + nn[0] * rad * 0.62, E.y + nn[1] * rad, E.z + nn[2] * rad], nn, col, body0, f0, [0, 0, 0, gl], [0, 0]); } for (let i = 0; i < H; i++) for (let j = 0; j < A; j++) { const a = s + i * (A + 1) + j, b = a + A + 1; sg > 0 ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); } };
    for (const sg of [1, -1]) { if (E.ring && !lod) orb(sg, E.r * 1.26, -E.r * 0.42, E.ring, 0); orb(sg, E.r, -E.r * 0.10, '#0b0a0c', 2); } }
  if (sp.legs) { const G = sp.legs, sg2 = lod === 2 ? [0] : [1, -1]; for (const sg of sg2) skin([[G.z, G.y, G.r * 1.6, G.r * 1.6], [G.z + G.len * 0.42, G.y - 0.012, G.r * 0.9, G.r * 0.9], [G.z + G.len * 0.46, G.y - 0.013, G.r * 1.35, G.r * 1.35], [G.z + G.len * 0.5, G.y - 0.012, G.r * 0.85, G.r * 0.85], [G.z + G.len * 0.9, G.y - 0.004, G.r * 0.8, G.r * 0.8], [G.z + G.len, G.y, G.r * 1.7, G.r * 0.6], [G.z + G.len * 1.16, G.y + 0.002, G.r * 0.5, G.r * 0.3]].map(([z, y, w, h]) => [z, y, w, h]), lod ? 6 : 14, lod ? 3 : 6, () => ({ c: G.col, f: [0, 0, 0, 0.1] }), [0, 0]); if (lod < 2) for (let q = 0; q < V.position.length; q += 3); }
  if (sp.legs && lod < 2) { // stand the two legs side by side
    const per = (lod ? 7 * 4 : 15 * 7) + 2, a = n - per * 2; for (let i = a; i < n; i++) V.position[i * 3] += i < a + per ? 0.017 : -0.017; }
  if (sp.feet && lod < 2) for (const sg of [1, -1]) { const s = n; skin([[0.16, -0.085, 0.012, 0.014], [0.24, -0.066, 0.024, 0.020], [0.30, -0.050, 0.030, 0.018], [0.36, -0.040, 0.012, 0.008]], 5, 6, () => ({ c: sp.feet, f: [0, 0, 0, 0] }), [0, 0]); for (let i = s; i < n; i++) V.position[i * 3] += sg * 0.036; }

  const tri = (sg, a, b, d) => (sg > 0 ? I.push(a, b, d) : I.push(a, d, b));
  // one feather: a vane either side of the shaft
  const feather = (kind, sg, root, rc, psi, len, w, y, paint, o = {}) => {
    const S = o.seg ?? L.feather, start = n, mid = lod === 0 && !o.flat, lead = o.lead ?? 0.42;
    for (let i = 0; i <= S; i++) {
      const x0 = S === 1 ? i : i / S, x = S > 2 ? 1 - (1 - x0) ** 1.5 : x0, tip = o.point ?? 0.5, wd = w * (0.55 + 0.45 * ss(0, 0.25, x)) * (x > tip ? Math.sqrt(Math.max(0, 1 - ((x - tip) / (1 - tip)) ** 2)) : 1), al = x * len, q = paint(x), e = q.e && lod === 0 ? 1 : 0;
      const wf = Math.max(wd, i === S ? w * (lod ? 0.35 : 0.10) : 0), k = [kind, sg, root, psi], at = (t, nn, u) => put([0, 0, 0], nn, e && Math.abs(u) > 0.9 ? mix(q.c, q.e, 0.7) : q.c, k, [al, t, y + (mid && u === 0 ? 0.0035 : 0), rc], q.f, [u, x + 2]);
      // the narrow vane is the one that meets the air
      at(-wf * 2 * lead, [0.28, 0.96, 0], -1); if (mid) at(0, [0, 1, 0], 0); at(wf * 2 * (1 - lead), [-0.28, 0.96, 0], 1);
    }
    const m = mid ? 3 : 2; for (let i = 0; i < S; i++) for (let j = 0; j < m - 1; j++) { const a = start + i * m + j, b = a + m; tri(sg, a, a + 1, b); tri(sg, a + 1, b + 1, b); }
  };
  const [p0, p1] = sp.pLen, [s0, s1] = sp.psi, cd = sp.chord;
  for (const sg of [1, -1]) {
    // flesh and small coverts, a thin rounded slab
    for (const [kind, r0, r1] of [[1, -0.16, 1], [2, 0, 0.94]]) {
      const start = n, N = L.arm, M = L.around; for (let i = 0; i <= N; i++) { const r = r0 + (r1 - r0) * (i / N), fat = kind === 1 ? 1 - 0.38 * Math.max(0, r) : 0.62 - 0.46 * r, front = -cd * (kind === 1 ? 0.10 + 0.075 * Math.sin(Math.max(0, r) * 2.6) : 0.139 * (1 - r) ** 0.7 + 0.012), back = cd * (kind === 1 ? 0.36 - 0.04 * r : 0.32 * (1 - r) ** 0.8 + 0.03);
        for (let j = 0; j <= M; j++) { const a = (j / M) * Math.PI * 2, u = 0.5 - 0.5 * Math.cos(a), t = front + (back - front) * u, th = Math.sin(a) * cd * 0.095 * fat * Math.sqrt(Math.max(0, 1 - u)) * (0.35 + 0.65 * Math.min(1, u * 5)) + (a < Math.PI ? 0.014 : 0.002), q = sp.cov(kind === 1 ? Math.max(0, r) : 1 + r, u), up = Math.sin(a) >= -0.001; put([0, 0, 0], [0, up ? 0.95 : -0.95, u < 0.12 ? -0.6 : 0.12], q.c, [kind, sg, r, 0], [t, 0, th, 0], q.f, [(kind === 1 ? r * sp.arm : sp.arm + r * sp.hand) * 17, t * 21]); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = start + i * (M + 1) + j, b = a + M + 1; tri(sg, a, a + 1, b); tri(sg, a + 1, b + 1, b); }
    }
    const nP = lod === 2 ? 3 : lod === 1 ? Math.min(7, sp.prim) : sp.prim, nS = lod === 2 ? 2 : lod === 1 ? 4 : sp.sec;
    // secondaries, from the body outwards, each lying over the next
    for (let i = 0; i < nS; i++) { const u = (i + 0.5) / nS, len = cd * (0.80 + 0.05 * Math.sin(u * 3)); feather(3, sg, 0.02 + u * 0.96, cd * 0.10, 1.52 - 0.22 * u, len, (sp.arm / nS) * (lod === 2 ? 0.80 : 1.15), 0.002 - u * 0.004, (x) => sp.sc(u, x), { point: 0.74 }); }
    // primaries, fanning out to the tip
    for (let i = 0; i < nP; i++) { const u = nP === 1 ? 1 : i / (nP - 1), len = p0 + (p1 - p0) * (u ** 0.85) * (u > 0.93 ? 0.97 : 1), psi = s0 + (s1 - s0) * u ** 0.88; feather(4, sg, 0.05 + u * 0.93, cd * 0.08 * (1 - u), psi, len, (lod === 2 ? 0.090 : lod === 1 ? 0.056 : 0.043) * (cd / 0.30) * (0.80 + 0.35 * (len / 0.45)) * (1 - 0.26 * u), -0.004 - u * 0.004, (x) => sp.pri(u, x), { point: 0.56 + 0.20 * (1 - u), lead: 0.40 - 0.22 * u }); }
    if (L.cov) { // greater coverts over the roots, then a softer row above
      const gc = sp.gc || ((r, x) => sp.cov(r, 1)); for (let i = 0; i < nS; i++) { const u = (i + 0.5) / nS; feather(3, sg, 0.02 + u * 0.96, cd * 0.14, 1.52 - 0.18 * u, cd * 0.42, (sp.arm / nS) * 1.12, 0.010 - u * 0.003, (x) => gc(u, x), { point: 0.55, seg: 3, flat: 1 }); feather(3, sg, u * 0.98, cd * 0.10, 1.50 - 0.15 * u, cd * 0.26, (sp.arm / nS) * 1.2, 0.017 - u * 0.004, () => sp.cov(u, 0.6), { point: 0.45, seg: 2, flat: 1 }); }
      for (let i = 0; i < nP; i++) { const u = i / (nP - 1); feather(4, sg, 0.03 + u * 0.92, cd * 0.10 * (1 - u), s0 + (s1 - s0) * u, cd * (0.38 - 0.06 * u), 0.026 * (cd / 0.30), 0.006, (x) => gc(1 + u, x), { point: 0.5, seg: 3, flat: 1 }); }
      for (const [r, l, a] of [[0.02, 0.62, 1.56], [0.10, 0.66, 1.54], [0.20, 0.64, 1.52]]) feather(3, sg, r - 0.05, cd * 0.05, a, cd * l, 0.040 * (cd / 0.30), 0.016, (x) => sp.sc(0, x * 0.5), { point: 0.6, seg: 4 });   // tertials, closing the gap to the body
      // the thumb
      for (let i = 0; i < 3; i++) feather(4, sg, 0.04, -cd * 0.13, 0.55 - i * 0.14, cd * (0.30 - i * 0.03), 0.013 * (cd / 0.30), 0.010 + i * 0.002, (x) => sp.pri(0.8, x), { point: 0.4, seg: 2, flat: 1 });
    }
  }
  // tail: the middle pair on top
  const T = sp.tail, nT = lod === 2 ? 3 : lod === 1 ? 6 : T.n, end = sp.body[sp.body.length - 1];
  for (let i = 0; i < nT; i++) { const a = nT === 1 ? 0 : (i / (nT - 1)) * 2 - 1, o = Math.abs(a), str = T.streamer && o > 0.99 ? 1 : 0, len = T.len * (1 + (T.fork > 0 ? 0 : 0)) + T.fork * o ** (T.streamer ? 3.2 : 1.6) + (T.pin && o < 0.12 ? T.pin : 0); feather(5, a < 0 ? -1 : 1, a, end[0] - 0.07, 0, len + 0.07, (T.w * (lod === 2 ? 3 : lod === 1 ? 1.8 : 1)) * (str ? 0.8 : 1), end[1] + 0.010 - o * 0.006, (x) => sp.tl(o, x), { point: str ? 0.25 : T.pin && o < 0.12 ? 0.35 : 0.80, seg: str && lod < 2 ? L.feather + 3 : undefined, lead: a === 0 ? 0.5 : 0.36 }); }
  return { V, I };
}
