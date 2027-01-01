// The birds. Every one is built the way a bird is: a body of overlapping contour
// feathers, a wing with an arm and a hand, and separate flight feathers that slide
// over each other as the wing opens and shuts. Units: one body length.
const h2 = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
const C = {}; export const c = (h) => (typeof h === 'string' ? (C[h] ??= h2(h)) : h); export const mix = (a, b, t) => { a = c(a); b = c(b); t = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const ss = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

/* how a wing beats, unless a kind says otherwise. angles in radians
   arm, hand: how far each swings. lag: how late the hand follows. fold: how much is drawn in on the way up
   hold: how arm and hand are held in a glide, curl: how the tips bend up in it, heave: how the body rides
   fore, back: how the arm reaches forward and the hand sweeps back. fan: where the feathers point at wrist and tip
   give: how the feathers bend, twist: how the blade turns, ease: how softly the wrist rounds */
export const WING = { arm: 0.62, hand: 0.86, lag: 0.55, fold: 0.58, hold: [0.08, -0.02], curl: 0.15, heave: 0.012, fore: 0.22, back: 0.14, fan: [1.28, 0.06], give: 0.42, twist: 0.34, ease: 0.42 };

// body: rows of [z, y, half width, half height] from the face to the root of the tail
// skin(z, up): colour and finish there. up is 1 along the back, -1 along the belly
// finish: [scallops, pale tips, bars, gloss]
export const SPECIES = {
  starling: {
    name: 'Starling', size: 0.62, freq: 7.2, amp: 0.82, bound: 1, glide: 0.42, speed: 1,
    body: [[-0.43, 0.030, 0.030, 0.028], [-0.40, 0.037, 0.062, 0.058], [-0.345, 0.045, 0.089, 0.087], [-0.28, 0.037, 0.097, 0.096], [-0.20, 0.018, 0.115, 0.113], [-0.09, 0, 0.140, 0.135], [0.03, -0.006, 0.142, 0.134], [0.14, 0.002, 0.113, 0.101], [0.24, 0.014, 0.072, 0.058], [0.32, 0.020, 0.044, 0.028]],
    bill: { z: -0.425, y: 0.026, len: 0.165, w: 0.024, h: 0.026, droop: 0.012, col: '#c9a132', tip: '#8a6a22' }, eye: { z: -0.365, y: 0.052, r: 0.0155 },
    wing: {}, fine: 1.3,
    shoulder: [0.078, 0.060, -0.165], arm: 0.25, hand: 0.17, chord: 0.31, prim: 9, sec: 9, pLen: [0.24, 0.47], psi: [1.22, 0.10], tail: { n: 12, len: 0.24, fork: -0.01, w: 0.030, wide: 0.42 },
    skin: (z, u) => ({ c: mix('#232120', '#2a2623', ss(-0.3, 0.2, z)), f: [1, 0.75 * ss(-0.36, -0.05, z) * (0.45 + 0.55 * ss(0.4, -0.6, u)) + 0.35, 0, 1] }),
    cov: () => ({ c: '#201f1e', f: [1, 0.42, 0, 0.7] }), pri: (i, x) => ({ c: mix('#2b2926', '#1d1c1e', x), e: '#8a7250', f: [0, 0, 0, 0.12] }), sc: () => ({ c: '#272523', e: '#7f6a4c', f: [0, 0, 0, 0.25] }), tl: () => ({ c: '#242220', e: '#7f6a4c', f: [0, 0, 0, 0.3] }), under: ['#4a443e', 0.55],
  },
  swallow: {
    name: 'Barn swallow', size: 0.60, freq: 5.6, amp: 0.86, bound: 0.4, glide: 0.62, speed: 1.12,
    body: [[-0.385, 0.030, 0.026, 0.020], [-0.365, 0.034, 0.050, 0.044], [-0.32, 0.040, 0.076, 0.070], [-0.25, 0.034, 0.080, 0.078], [-0.17, 0.018, 0.094, 0.090], [-0.06, 0.002, 0.112, 0.106], [0.06, 0, 0.104, 0.094], [0.17, 0.010, 0.076, 0.062], [0.27, 0.018, 0.046, 0.034], [0.35, 0.022, 0.030, 0.018]],
    bill: { z: -0.382, y: 0.026, len: 0.048, w: 0.026, h: 0.014, droop: 0.004, col: '#1c1b1d', tip: '#141315' }, eye: { z: -0.335, y: 0.046, r: 0.0145 },
    wing: { arm: 0.56, hand: 0.80, back: 0.36, fan: [1.26, 0.02], hold: [0.06, -0.04], curl: 0.05 },
    shoulder: [0.064, 0.052, -0.155], arm: 0.19, hand: 0.17, chord: 0.235, prim: 9, sec: 8, pLen: [0.20, 0.62], psi: [1.20, 0.06], tail: { n: 12, len: 0.25, fork: 0.44, w: 0.022, wide: 0.36, streamer: 1 },
    skin: (z, u) => { const band = ss(-0.235, -0.215, z) * ss(-0.150, -0.175, z), back = ss(-0.02, 0.16, u), th = ss(-0.215, -0.235, z) * ss(0.10, -0.06, u), fr = ss(-0.350, -0.362, z); let k = mix('#eadbc4', '#121d38', back); k = mix(k, '#121d38', band); k = mix(k, '#8c3518', Math.max(th, fr)); return { c: k, f: [0.8, 0, 0, Math.max(back, band) * (1 - Math.max(th, fr))] }; },
    cov: () => ({ c: '#141f3a', f: [0.9, 0, 0, 0.9] }), pri: (i, x) => ({ c: mix('#1d2029', '#15161b', x), f: [0, 0, 0, 0.25] }), sc: () => ({ c: '#181c28', f: [0, 0, 0, 0.4] }), tl: (i, x) => ({ c: i > 0.15 && x > 0.50 && x < 0.64 ? '#e9e6dd' : '#141a2a', f: [0, 0, 0, 0.5] }), under: ['#8f8474', 0.45],
  },
  dove: {
    name: 'Rock dove', size: 0.80, freq: 5.2, amp: 0.92, bound: 0, glide: 0.45, speed: 1.05,
    body: [[-0.42, 0.052, 0.022, 0.020], [-0.40, 0.056, 0.044, 0.042], [-0.355, 0.064, 0.066, 0.066], [-0.30, 0.054, 0.070, 0.074], [-0.22, 0.022, 0.100, 0.106], [-0.10, -0.004, 0.142, 0.138], [0.03, -0.006, 0.146, 0.134], [0.16, 0.002, 0.112, 0.098], [0.27, 0.014, 0.068, 0.056], [0.35, 0.020, 0.044, 0.028]],
    bill: { z: -0.418, y: 0.046, len: 0.068, w: 0.015, h: 0.016, droop: 0.010, col: '#e4ddd2', tip: '#2b2a2c', at: 0.35 }, eye: { z: -0.370, y: 0.072, r: 0.0140, ring: '#c8571e' },
    wing: { arm: 0.70, hand: 0.94, fold: 0.50, hold: [0.20, 0.10] }, round: 0.06,
    shoulder: [0.088, 0.066, -0.155], arm: 0.25, hand: 0.18, chord: 0.34, prim: 10, sec: 11, pLen: [0.27, 0.47], psi: [1.24, 0.12], tail: { n: 12, len: 0.32, fork: -0.05, w: 0.040, wide: 0.62 },
    skin: (z, u) => { const head = ss(-0.27, -0.31, z), neck = ss(-0.305, -0.275, z) * ss(-0.13, -0.19, z), rump = ss(0.13, 0.17, z) * ss(0.33, 0.28, z) * ss(0, 0.5, u); let k = mix('#79818f', '#8f96a3', ss(-0.1, 0.1, z)); k = mix(k, '#4c5563', head); k = mix(k, '#3f4a55', neck); k = mix(k, '#e2e3e4', rump); return { c: k, f: [0.7, 0, 0, neck * 1.0] }; },
    cov: (r, x) => ({ c: '#a6adb8', f: [0.7, 0, 0, 0] }), gc: (r, x) => ({ c: r < 0.9 && x > 0.55 ? '#1d1e23' : '#a3aab5', f: [0, 0, 0, 0] }), pri: (i, x) => ({ c: mix('#7e858f', '#4a4c53', x * 0.7 + i * 0.3), f: [0, 0, 0, 0] }), sc: (i, x) => ({ c: x > 0.62 ? '#1c1d22' : '#98a0ab', f: [0, 0, 0, 0] }), tl: (i, x) => ({ c: x > 0.80 ? '#22242a' : '#7d8592', f: [0, 0, 0, 0] }), under: ['#e4e6e8', 0.85],
  },
  beeeater: {
    name: 'Bee-eater', size: 0.66, freq: 5.8, amp: 0.80, bound: 0.5, glide: 0.66, speed: 1.05,
    body: [[-0.35, 0.040, 0.026, 0.024], [-0.33, 0.046, 0.048, 0.048], [-0.285, 0.050, 0.070, 0.068], [-0.22, 0.040, 0.076, 0.076], [-0.14, 0.018, 0.094, 0.094], [-0.03, 0, 0.112, 0.106], [0.09, 0.002, 0.100, 0.090], [0.20, 0.012, 0.070, 0.058], [0.29, 0.020, 0.044, 0.032], [0.36, 0.024, 0.030, 0.018]],
    bill: { z: -0.345, y: 0.034, len: 0.205, w: 0.016, h: 0.017, droop: 0.050, col: '#17171a', tip: '#101012' }, eye: { z: -0.300, y: 0.052, r: 0.0140, ring: '#7a1f14' },
    wing: { arm: 0.58, hand: 0.82, back: 0.24, hold: [0.05, -0.02] },
    shoulder: [0.066, 0.056, -0.125], arm: 0.22, hand: 0.16, chord: 0.30, prim: 9, sec: 10, pLen: [0.25, 0.45], psi: [1.22, 0.10], tail: { n: 12, len: 0.32, fork: -0.02, w: 0.026, wide: 0.34, pin: 0.11 },
    skin: (z, u) => { const s = z - u * 0.02; let k = mix('#8a4420', '#c08f34', ss(-0.16, 0.02, z)); const low = ss(0.12, -0.12, u); let b = mix('#2f8f9e', '#58aeb4', ss(-0.1, 0.2, z)); b = mix(b, '#e0b32c', ss(-0.205, -0.220, z)); b = mix(b, '#15161a', ss(-0.222, -0.212, z) * ss(-0.190, -0.200, z)); k = mix(k, b, low); const mask = ss(0.34, 0.24, Math.abs(u - 0.08)) * ss(-0.20, -0.215, z) * ss(-0.352, -0.342, z); k = mix(k, '#121316', mask); k = mix(k, '#8fbdb0', ss(-0.330, -0.342, z) * ss(0.2, 0.4, u)); k = mix(k, '#4c8f6c', ss(0.18, 0.28, z) * (1 - low)); return { c: k, f: [0.75, 0, 0, 0.12] }; },
    cov: (r) => ({ c: r < 1 ? mix('#4f8f63', '#8a4a24', ss(0.05, 0.35, r)) : '#3d8f8a', f: [0.8, 0, 0, 0.1] }), pri: (i, x) => ({ c: x > 0.88 ? '#17181b' : mix('#2d8d95', '#3a8f7c', x), f: [0, 0, 0, 0.1] }), sc: (i, x) => ({ c: x > 0.80 ? '#17181b' : '#8d4b25', f: [0, 0, 0, 0] }), tl: (i, x) => ({ c: mix('#3a8a74', '#2b6f72', x), f: [0, 0, 0, 0.1] }), under: ['#c98a58', 0.8],
  },
  gull: {
    name: 'Herring gull', size: 1.08, freq: 2.2, amp: 0.62, bound: 0, glide: 0.72, speed: 0.95,
    body: [[-0.45, 0.034, 0.024, 0.024], [-0.425, 0.040, 0.050, 0.048], [-0.375, 0.046, 0.068, 0.068], [-0.31, 0.038, 0.072, 0.074], [-0.22, 0.018, 0.092, 0.096], [-0.08, 0, 0.122, 0.116], [0.06, -0.002, 0.118, 0.106], [0.19, 0.006, 0.084, 0.072], [0.29, 0.016, 0.052, 0.040], [0.37, 0.022, 0.036, 0.022]],
    bill: { z: -0.445, y: 0.028, len: 0.105, w: 0.017, h: 0.023, droop: 0.016, col: '#dfb13c', tip: '#c98f2c', hook: 1 }, eye: { z: -0.395, y: 0.056, r: 0.0120, ring: '#e3c14a' },
    wing: { arm: 0.40, hand: 0.62, lag: 0.80, fold: 0.30, hold: [0.27, -0.20], curl: -0.10, heave: 0.022, fore: 0.30, back: 0.30, fan: [1.28, 0.03], give: 0.45, twist: 0.26, ease: 0.36 }, fine: 1.35,
    shoulder: [0.070, 0.060, -0.165], arm: 0.43, hand: 0.26, chord: 0.29, prim: 10, sec: 13, pLen: [0.23, 0.52], psi: [1.24, 0.08], tail: { n: 12, len: 0.24, fork: -0.01, w: 0.036, wide: 0.55 },
    skin: (z, u) => ({ c: mix('#eceef0', '#a3acb8', ss(-0.20, -0.14, z) * ss(0.22, 0.14, z) * ss(0.25, 0.42, u)), f: [0.45, 0, 0, 0] }),
    cov: () => ({ c: '#a3acb8', f: [0.5, 0, 0, 0] }), pri: (i, x) => ({ c: i > 0.42 ? (x > 0.93 || (i > 0.82 && x > 0.74 && x < 0.84) ? '#f3f4f4' : x > 0.95 - i * 0.62 ? '#17181b' : '#a3acb8') : x > 0.86 ? '#f3f4f4' : '#a3acb8', f: [0, 0, 0, 0] }), sc: (i, x) => ({ c: x > 0.80 ? '#f3f4f4' : '#a3acb8', f: [0, 0, 0, 0] }), tl: () => ({ c: '#f0f1f2', f: [0, 0, 0, 0] }), under: ['#eceff1', 0.92],
  },
  goose: {
    name: 'Canada goose', size: 1.45, freq: 2.9, amp: 0.66, bound: 0, glide: 0.18, speed: 1.02,
    body: [[-0.6, 0.05, 0.018, 0.016], [-0.588, 0.054, 0.033, 0.031], [-0.552, 0.059, 0.0415, 0.043], [-0.512, 0.056, 0.0365, 0.0385], [-0.46, 0.046, 0.03, 0.032], [-0.39, 0.034, 0.0325, 0.035], [-0.32, 0.018, 0.046, 0.049], [-0.25, 0.002, 0.072, 0.074], [-0.16, -0.01, 0.1, 0.098], [-0.03, -0.014, 0.118, 0.112], [0.1, -0.008, 0.106, 0.096], [0.21, 0.005, 0.077, 0.066], [0.3, 0.016, 0.051, 0.038], [0.37, 0.022, 0.034, 0.022]],
    bill: { z: -0.598, y: 0.046, len: 0.075, w: 0.020, h: 0.020, droop: 0.008, col: '#1b1b1d', tip: '#121214', flat: 1 }, eye: { z: -0.562, y: 0.066, r: 0.0085 },
    wing: { arm: 0.46, hand: 0.72, lag: 0.75, fold: 0.30, hold: [0.06, -0.10], curl: 0.25, heave: 0.028, fore: 0.16, back: 0.16, fan: [1.28, 0.10], twist: 0.28 }, round: 0.08, fine: 1.35,
    shoulder: [0.074, 0.052, -0.165], arm: 0.33, hand: 0.21, chord: 0.32, prim: 10, sec: 14, pLen: [0.25, 0.43], psi: [1.24, 0.14], tail: { n: 14, len: 0.16, fork: -0.04, w: 0.026, wide: 0.55 },
    skin: (z, u) => { const n = ss(-0.27, -0.30, z), chin = ss(-0.515, -0.530, z) * ss(-0.578, -0.565, z) * ss(0.42, 0.22, u); let k = mix('#b9a88f', '#6a5642', ss(-0.35, 0.35, u)); k = mix(k, '#ece9e2', ss(0.15, 0.20, z) * ss(0.30, -0.10, u)); k = mix(k, '#17171a', n); k = mix(k, '#eeece6', chin); k = mix(k, '#1b1a1b', ss(0.24, 0.28, z) * ss(0, 0.4, u)); return { c: k, f: [n > 0.5 ? 0.25 : 1, 0, n > 0.5 ? 0 : 0.18, n * 0.12] }; },
    cov: () => ({ c: '#6e5945', f: [1, 0.12, 0, 0] }), pri: (i, x) => ({ c: mix('#4a3d32', '#231f1d', x * 0.6 + i * 0.4), f: [0, 0, 0, 0] }), sc: () => ({ c: '#4a3e34', e: '#8e7c66', f: [0, 0, 0, 0] }), tl: () => ({ c: '#1c1b1b', f: [0, 0, 0, 0] }), under: ['#8d8173', 0.6],
  },
  flamingo: {
    name: 'Flamingo', size: 1.62, freq: 2.7, amp: 0.68, bound: 0, glide: 0.15, speed: 1,
    body: [[-0.735, -0.022, 0.015, 0.015], [-0.722, -0.013, 0.025, 0.0245], [-0.694, -0.004, 0.029, 0.03], [-0.66, -0.004, 0.023, 0.0245], [-0.6, -0.012, 0.016, 0.017], [-0.5, -0.017, 0.015, 0.016], [-0.4, -0.012, 0.0175, 0.019], [-0.31, -0.004, 0.027, 0.03], [-0.23, 0.0, 0.05, 0.053], [-0.14, -0.002, 0.08, 0.078], [-0.03, -0.004, 0.093, 0.087], [0.07, 0.002, 0.078, 0.07], [0.15, 0.01, 0.054, 0.045], [0.22, 0.016, 0.034, 0.024]],
    bill: { z: -0.730, y: -0.024, len: 0.090, w: 0.015, h: 0.020, droop: 0.062, col: '#e3a79a', tip: '#17161a', at: 0.55, bent: 1 }, eye: { z: -0.702, y: 0.004, r: 0.0070, ring: '#ecd28a' },
    wing: { arm: 0.46, hand: 0.66, lag: 0.70, fold: 0.28, hold: [0.04, -0.08], curl: 0.20, heave: 0.022, fore: 0.14, back: 0.14, fan: [1.28, 0.10], twist: 0.28 }, round: 0.08, fine: 1.5,
    shoulder: [0.060, 0.044, -0.165], arm: 0.32, hand: 0.19, chord: 0.27, prim: 11, sec: 14, pLen: [0.21, 0.34], psi: [1.24, 0.14], tail: { n: 10, len: 0.08, fork: 0, w: 0.020, wide: 0.45 }, legs: { len: 0.56, col: '#d9788a', r: 0.0085, y: -0.022, z: 0.12 },
    skin: (z, u) => ({ c: mix('#eab9ad', '#e08f86', ss(-0.3, 0.1, z) * 0.55 + 0.35 * ss(-0.62, -0.70, z)), f: [0.7, 0, 0, 0] }),
    cov: (r) => ({ c: mix('#d8605f', '#e39a92', ss(0.2, 1.4, r) * 0.6), f: [0.8, 0, 0, 0] }), gc: () => ({ c: '#cb5254', f: [0, 0, 0, 0] }), pri: () => ({ c: '#17161a', f: [0, 0, 0, 0] }), sc: () => ({ c: '#1a181c', f: [0, 0, 0, 0] }), tl: () => ({ c: '#eaa79d', f: [0, 0, 0, 0] }), under: ['#c98680', 0.45], lining: '#d98a82',
  },
  crane: {
    name: 'Red-crowned crane', size: 1.85, freq: 1.95, amp: 0.66, bound: 0, glide: 0.40, speed: 0.98,
    body: [[-0.7, 0.021, 0.013, 0.012], [-0.686, 0.024, 0.0235, 0.0225], [-0.657, 0.028, 0.0285, 0.0285], [-0.62, 0.026, 0.024, 0.0245], [-0.56, 0.018, 0.0185, 0.0195], [-0.47, 0.011, 0.0195, 0.0205], [-0.38, 0.006, 0.024, 0.026], [-0.3, 0.0, 0.036, 0.039], [-0.22, -0.006, 0.062, 0.064], [-0.12, -0.01, 0.088, 0.085], [0.0, -0.01, 0.098, 0.091], [0.1, -0.002, 0.083, 0.074], [0.19, 0.009, 0.058, 0.048], [0.27, 0.016, 0.038, 0.027]],
    bill: { z: -0.695, y: 0.018, len: 0.130, w: 0.011, h: 0.013, droop: 0.006, col: '#8b8a76', tip: '#b3ad92' }, eye: { z: -0.668, y: 0.033, r: 0.0068 },
    wing: { arm: 0.42, hand: 0.62, lag: 0.80, fold: 0.24, hold: [0.08, 0.00], curl: 0.35, heave: 0.032, fore: 0.10, back: 0.08, fan: [1.28, 0.14], twist: 0.24 }, round: 0.16, slot: 0.38, fine: 1.6,
    shoulder: [0.062, 0.046, -0.165], arm: 0.43, hand: 0.24, chord: 0.36, prim: 10, sec: 16, pLen: [0.27, 0.42], psi: [1.22, 0.16], tail: { n: 12, len: 0.13, fork: -0.02, w: 0.028, wide: 0.5 }, legs: { len: 0.44, col: '#23252a', r: 0.0085, y: -0.022, z: 0.14 },
    skin: (z, u) => { const cap = ss(-0.632, -0.642, z) * ss(-0.692, -0.684, z) * ss(0.55, 0.75, u), nk = ss(-0.638, -0.622, z) * ss(-0.355, -0.385, z); let k = mix('#f0f0ee', '#1d1e22', nk * (z < -0.56 ? ss(0.75, 0.45, u) : 1)); k = mix(k, '#1d1e22', ss(-0.655, -0.668, z) * ss(0.45, 0.25, u)); return { c: mix(k, '#b32a20', cap), f: [0.5, 0, 0, 0] }; },
    cov: () => ({ c: '#eeefee', f: [0.5, 0, 0, 0] }), pri: () => ({ c: '#f1f1ef', f: [0, 0, 0, 0] }), sc: (i, x) => ({ c: x < 0.3 ? '#eeefee' : '#1b1c20', f: [0, 0, 0, 0] }), tl: () => ({ c: '#f0f0ee', f: [0, 0, 0, 0] }), under: ['#eeeeec', 0.9],
  },
  falcon: {
    name: 'Peregrine falcon', size: 2.0, freq: 3.7, amp: 0.60, bound: 0, glide: 0.55, speed: 1.3,
    body: [[-0.395, 0.030, 0.024, 0.026], [-0.375, 0.040, 0.052, 0.052], [-0.325, 0.048, 0.078, 0.074], [-0.265, 0.040, 0.082, 0.082], [-0.18, 0.018, 0.108, 0.108], [-0.07, 0, 0.142, 0.134], [0.05, -0.004, 0.134, 0.122], [0.17, 0.004, 0.098, 0.084], [0.27, 0.014, 0.064, 0.050], [0.35, 0.020, 0.046, 0.028]],
    bill: { z: -0.390, y: 0.030, len: 0.058, w: 0.021, h: 0.030, droop: 0.034, col: '#d9b23c', tip: '#2a2d33', at: 0.35, hook: 1 }, eye: { z: -0.340, y: 0.056, r: 0.0165, ring: '#dcb53a' },
    wing: { arm: 0.46, hand: 0.72, lag: 0.60, fold: 0.42, hold: [0.05, -0.06], curl: 0.10, heave: 0.016, fore: 0.28, back: 0.30, fan: [1.26, 0.03] }, fine: 1.3,
    shoulder: [0.082, 0.062, -0.165], arm: 0.27, hand: 0.22, chord: 0.30, prim: 10, sec: 12, pLen: [0.25, 0.55], psi: [1.22, 0.08], tail: { n: 12, len: 0.34, fork: -0.02, w: 0.034, wide: 0.55 }, feet: '#d9b23c',
    skin: (z, u) => { const back = ss(-0.02, 0.22, u), hood = ss(-0.225, -0.245, z), cheek = ss(0.10, -0.06, u) * ss(-0.225, -0.24, z), mous = ss(0.045, 0.02, Math.abs(z + 0.325 + (u - 0.1) * 0.03)) * ss(-0.75, -0.5, u); let k = mix('#ded5c4', '#414b58', back); k = mix(k, '#1f242b', hood * ss(-0.1, 0.12, u)); k = mix(k, '#ebe6da', cheek * ss(-0.1, -0.3, u) * 0.6); k = mix(k, '#1f242b', mous * hood); return { c: k, f: [0.8 * back + 0.35, 0, (1 - back) * ss(-0.20, -0.08, z) * 0.9 + back * 0.16, 0] }; },
    cov: () => ({ c: '#444e5b', f: [0.9, 0.08, 0.12, 0] }), pri: (i, x) => ({ c: mix('#3a424d', '#23272e', x), f: [0, 0, 0.5, 0] }), sc: (i, x) => ({ c: '#3d4652', e: '#8d9198', f: [0, 0, 0.5, 0] }), tl: (i, x) => ({ c: x > 0.93 ? '#cfcabf' : '#4d5865', f: [0, 0, 0.9, 0] }), under: ['#b9b4aa', 0.75],
  },
  crow: {
    name: 'Carrion crow', size: 1.02, freq: 2.9, amp: 0.68, bound: 0, glide: 0.34, speed: 1,
    body: [[-0.43, 0.036, 0.026, 0.026], [-0.405, 0.042, 0.054, 0.054], [-0.355, 0.048, 0.076, 0.076], [-0.29, 0.040, 0.079, 0.081], [-0.20, 0.018, 0.104, 0.104], [-0.08, 0, 0.134, 0.126], [0.05, -0.004, 0.130, 0.118], [0.17, 0.004, 0.098, 0.084], [0.28, 0.014, 0.060, 0.048], [0.36, 0.020, 0.040, 0.024]],
    bill: { z: -0.425, y: 0.034, len: 0.135, w: 0.021, h: 0.030, droop: 0.022, col: '#1b1b1e', tip: '#101012' }, eye: { z: -0.368, y: 0.058, r: 0.0130 },
    wing: { arm: 0.48, hand: 0.72, lag: 0.70, fold: 0.38, hold: [0.10, 0.02], curl: 0.30, heave: 0.020, fore: 0.16, back: 0.12, fan: [1.28, 0.15] }, round: 0.18, slot: 0.36, fine: 1.15,
    shoulder: [0.078, 0.062, -0.165], arm: 0.36, hand: 0.21, chord: 0.35, prim: 10, sec: 12, pLen: [0.28, 0.46], psi: [1.24, 0.20], tail: { n: 12, len: 0.29, fork: -0.05, w: 0.036, wide: 0.60 },
    skin: () => ({ c: '#25252a', f: [0.75, 0, 0, 0.26] }), cov: () => ({ c: '#27272d', f: [0.8, 0, 0, 0.30] }), pri: (i, x) => ({ c: mix('#1d1d21', '#141416', x), f: [0, 0, 0, 0.2] }), sc: () => ({ c: '#1b1b1f', f: [0, 0, 0, 0.35] }), tl: () => ({ c: '#19191c', f: [0, 0, 0, 0.35] }), under: ['#2c2b2e', 0.6],
  },
  puffin: {
    name: 'Atlantic puffin', size: 0.74, freq: 8.4, amp: 0.80, bound: 0, glide: 0.06, speed: 1.05,
    body: [[-0.41, 0.036, 0.022, 0.036], [-0.385, 0.042, 0.060, 0.070], [-0.335, 0.046, 0.090, 0.092], [-0.27, 0.036, 0.096, 0.098], [-0.18, 0.012, 0.122, 0.124], [-0.05, -0.006, 0.150, 0.144], [0.09, -0.006, 0.140, 0.128], [0.21, 0.004, 0.096, 0.082], [0.30, 0.014, 0.060, 0.044], [0.37, 0.020, 0.038, 0.022]],
    bill: { z: -0.400, y: 0.030, len: 0.115, w: 0.019, h: 0.056, droop: 0.018, col: '#46566a', tip: '#d8622c', at: 0.34, hook: 1 }, eye: { z: -0.345, y: 0.062, r: 0.0125, ring: '#c65a2e' },
    wing: { arm: 0.70, hand: 0.76, lag: 0.35, fold: 0.30, hold: [0.02, -0.06], give: 0.35, fore: 0.16, back: 0.26 },
    shoulder: [0.086, 0.060, -0.150], arm: 0.20, hand: 0.15, chord: 0.225, prim: 10, sec: 9, pLen: [0.17, 0.33], psi: [1.22, 0.12], tail: { n: 12, len: 0.11, fork: -0.03, w: 0.026, wide: 0.42 }, feet: '#d8662c',
    skin: (z, u) => { const face = ss(-0.255, -0.275, z) * ss(0.66, 0.52, u) * ss(-0.62, -0.46, u), low = ss(0.06, -0.10, u) * ss(-0.225, -0.205, z); let k = mix('#1c1c20', '#eceae4', low); k = mix(k, '#d9d9d6', face); return { c: k, f: [0.55, 0, 0, 0.15 * (1 - low) * (1 - face)] }; },
    cov: () => ({ c: '#202024', f: [0.6, 0, 0, 0.1] }), pri: () => ({ c: '#1c1c20', f: [0, 0, 0, 0] }), sc: () => ({ c: '#212126', f: [0, 0, 0, 0] }), tl: () => ({ c: '#1d1d21', f: [0, 0, 0, 0] }), under: ['#8a8b8e', 0.6],
  },
  swan: {
    name: 'Mute swan', size: 1.95, freq: 2.15, amp: 0.64, bound: 0, glide: 0.12, speed: 1,
    body: [[-0.74, 0.028, 0.012, 0.012], [-0.725, 0.032, 0.024, 0.022], [-0.694, 0.037, 0.0315, 0.0325], [-0.655, 0.036, 0.0275, 0.0295], [-0.6, 0.029, 0.0225, 0.0245], [-0.5, 0.02, 0.0235, 0.0255], [-0.41, 0.012, 0.0285, 0.0315], [-0.33, 0.002, 0.042, 0.0465], [-0.25, -0.01, 0.07, 0.074], [-0.15, -0.018, 0.101, 0.1], [-0.02, -0.02, 0.116, 0.112], [0.11, -0.012, 0.104, 0.096], [0.22, 0.002, 0.076, 0.066], [0.31, 0.014, 0.05, 0.038], [0.38, 0.022, 0.033, 0.021]],
    bill: { z: -0.732, y: 0.026, len: 0.088, w: 0.018, h: 0.019, droop: 0.012, col: '#1b1b1d', tip: '#cf6d33', at: 0.22, flat: 1 }, eye: { z: -0.700, y: 0.044, r: 0.0072 },
    wing: { arm: 0.44, hand: 0.70, lag: 0.85, fold: 0.27, hold: [0.05, -0.06], curl: 0.30, heave: 0.034, fore: 0.14, back: 0.14, fan: [1.28, 0.11], twist: 0.26 }, round: 0.12, slot: 0.20, fine: 1.6,
    shoulder: [0.074, 0.050, -0.165], arm: 0.42, hand: 0.24, chord: 0.345, prim: 11, sec: 16, pLen: [0.26, 0.42], psi: [1.24, 0.15], tail: { n: 14, len: 0.15, fork: -0.05, w: 0.028, wide: 0.50 },
    skin: (z) => ({ c: mix('#f1f0ec', '#e9e2d2', ss(-0.5, -0.7, z) * 0.6), f: [0.6, 0, 0, 0] }), cov: () => ({ c: '#f1f1ee', f: [0.65, 0, 0, 0] }), pri: () => ({ c: '#eeeeeb', f: [0, 0, 0, 0] }), sc: () => ({ c: '#f0f0ed', f: [0, 0, 0, 0] }), tl: () => ({ c: '#f0f0ed', f: [0, 0, 0, 0] }), under: ['#ecebe6', 0.9],
  },
  parakeet: {
    name: 'Ring-necked parakeet', size: 0.80, freq: 6.6, amp: 0.74, bound: 0, glide: 0.20, speed: 1.12,
    body: [[-0.355, 0.034, 0.030, 0.034], [-0.335, 0.042, 0.058, 0.062], [-0.290, 0.048, 0.076, 0.076], [-0.225, 0.038, 0.078, 0.080], [-0.15, 0.018, 0.094, 0.094], [-0.04, 0, 0.112, 0.106], [0.08, 0, 0.100, 0.088], [0.18, 0.010, 0.070, 0.056], [0.26, 0.018, 0.044, 0.032], [0.33, 0.022, 0.030, 0.018]],
    bill: { z: -0.348, y: 0.038, len: 0.060, w: 0.024, h: 0.040, droop: 0.046, col: '#a8322c', tip: '#6e2320', hook: 1 }, eye: { z: -0.312, y: 0.058, r: 0.0120, ring: '#cf8d72' },
    wing: { arm: 0.56, hand: 0.78, fold: 0.50, back: 0.24, fan: [1.26, 0.04] },
    shoulder: [0.066, 0.054, -0.130], arm: 0.24, hand: 0.17, chord: 0.27, prim: 10, sec: 10, pLen: [0.23, 0.50], psi: [1.22, 0.06], tail: { n: 12, len: 0.50, fork: -0.27, w: 0.024, wide: 0.24, pin: 0.10 },
    skin: (z, u) => { let k = mix('#6d8c4a', '#8fa364', ss(0.1, -0.5, u)); k = mix(k, '#7d9f7c', ss(-0.27, -0.31, z) * ss(0.1, 0.5, u) * 0.7); const ring = ss(-0.232, -0.222, z) * ss(-0.200, -0.212, z); k = mix(k, '#c98078', ring * ss(-0.3, 0.1, u)); k = mix(k, '#1e211d', ss(-0.262, -0.252, z) * ss(-0.224, -0.232, z) * ss(-0.2, -0.4, u)); return { c: k, f: [0.7, 0, 0, 0.1] }; },
    cov: (r) => ({ c: mix('#5f8042', '#748f50', ss(0.4, 0, r)), f: [0.7, 0, 0, 0.1] }), pri: (i, x) => ({ c: mix('#3f6d3c', '#2c4a34', x), f: [0, 0, 0, 0] }), sc: () => ({ c: '#557643', f: [0, 0, 0, 0] }), tl: (i, x) => ({ c: mix('#4f8a6a', '#3d7f92', x), f: [0, 0, 0, 0.1] }), under: ['#93a05c', 0.6],
  },
  kingfisher: {
    name: 'Kingfisher', size: 0.56, freq: 8.0, amp: 0.80, bound: 0, glide: 0.10, speed: 1.2,
    body: [[-0.375, 0.036, 0.028, 0.030], [-0.350, 0.044, 0.066, 0.066], [-0.300, 0.050, 0.096, 0.094], [-0.225, 0.040, 0.100, 0.098], [-0.13, 0.014, 0.112, 0.112], [-0.01, -0.002, 0.126, 0.120], [0.10, 0, 0.108, 0.096], [0.19, 0.010, 0.070, 0.056], [0.26, 0.016, 0.042, 0.028]],
    bill: { z: -0.370, y: 0.034, len: 0.255, w: 0.019, h: 0.024, droop: 0.004, col: '#1a1a1d', tip: '#111113' }, eye: { z: -0.315, y: 0.062, r: 0.0150 },
    wing: { arm: 0.68, hand: 0.86, fold: 0.50 }, round: 0.06,
    shoulder: [0.074, 0.058, -0.130], arm: 0.19, hand: 0.14, chord: 0.27, prim: 10, sec: 10, pLen: [0.22, 0.36], psi: [1.22, 0.14], tail: { n: 12, len: 0.13, fork: -0.01, w: 0.026, wide: 0.40 },
    skin: (z, u) => { const back = ss(0.02, 0.20, u); let k = mix('#ac6636', '#29596e', back); k = mix(k, '#5fa3b4', back * ss(0.55, 0.92, u) * ss(-0.16, -0.05, z)); const cheek = ss(-0.215, -0.235, z) * ss(0.42, 0.30, u) * ss(-0.35, -0.15, u); k = mix(k, '#bd672c', cheek); k = mix(k, '#ece6da', ss(-0.250, -0.235, z) * ss(-0.175, -0.195, z) * ss(0.40, 0.28, u) * ss(-0.12, 0.02, u)); k = mix(k, '#ece6da', ss(-0.21, -0.24, z) * ss(-0.45, -0.70, u)); return { c: k, f: [0.7, 0.25 * back, 0, 0.45 * back] }; },
    cov: () => ({ c: '#2a5f73', f: [0.7, 0.45, 0, 0.35] }), pri: (i, x) => ({ c: mix('#20566c', '#25363f', x), f: [0, 0, 0, 0.1] }), sc: () => ({ c: '#225f78', f: [0, 0, 0, 0.2] }), tl: () => ({ c: '#1f6f95', f: [0, 0, 0, 0.3] }), under: ['#b77345', 0.7],
  },
  owl: {
    name: 'Barn owl', size: 1.04, freq: 2.4, amp: 0.70, bound: 0, glide: 0.48, speed: 0.9,
    body: [[-0.392, 0.020, 0.018, 0.022], [-0.384, 0.021, 0.050, 0.056], [-0.362, 0.023, 0.082, 0.090], [-0.322, 0.026, 0.107, 0.112], [-0.26, 0.026, 0.113, 0.115], [-0.19, 0.014, 0.110, 0.112], [-0.08, 0, 0.122, 0.118], [0.05, 0, 0.108, 0.098], [0.16, 0.008, 0.074, 0.060], [0.25, 0.016, 0.044, 0.030]],
    bill: { z: -0.384, y: 0.010, len: 0.026, w: 0.011, h: 0.024, droop: 0.026, col: '#d8c8b2', tip: '#b9a58c', hook: 1 }, eye: { z: -0.3875, y: 0.036, r: 0.0165, x: 0.040, turn: 0.95 },
    wing: { arm: 0.50, hand: 0.74, lag: 0.70, fold: 0.34, hold: [0.14, 0.06], curl: 0.25, heave: 0.024, fore: 0.14, back: 0.10, fan: [1.28, 0.12] }, round: 0.12, fine: 1.2,
    shoulder: [0.080, 0.056, -0.145], arm: 0.35, hand: 0.22, chord: 0.37, prim: 10, sec: 13, pLen: [0.31, 0.45], psi: [1.22, 0.16], tail: { n: 12, len: 0.17, fork: -0.01, w: 0.034, wide: 0.55 },
    skin: (z, u) => { const face = ss(-0.338, -0.350, z), low = ss(0.10, -0.10, u); let k = mix('#c08d4f', '#a79a8a', 0.35 + 0.3 * ss(0.4, 0.9, u)); k = mix(k, '#efe7d8', low); k = mix(k, '#8d5f35', ss(-0.326, -0.338, z)); k = mix(k, '#f3eee4', face); return { c: k, f: [0.6 * (1 - face), 0.35 * (1 - low) * (1 - face), 0, 0] }; },
    cov: (r) => ({ c: mix('#c49358', '#ad9a82', ss(0.2, 1, r) * 0.6), f: [0.7, 0.35, 0, 0] }), pri: (i, x) => ({ c: mix('#d3a566', '#bd9159', x), f: [0, 0, 0.55, 0] }), sc: () => ({ c: '#cfa365', f: [0, 0, 0.5, 0] }), tl: () => ({ c: '#d6b07a', f: [0, 0, 0.6, 0] }), under: ['#f1ebdf', 0.92],
  },
  eagle: {
    name: 'Golden eagle', size: 3.1, freq: 1.7, amp: 0.56, bound: 0, glide: 0.70, speed: 1.2,
    body: [[-0.425, 0.034, 0.026, 0.030], [-0.400, 0.044, 0.056, 0.056], [-0.345, 0.050, 0.076, 0.074], [-0.275, 0.040, 0.084, 0.086], [-0.18, 0.016, 0.116, 0.116], [-0.06, -0.002, 0.142, 0.134], [0.07, -0.004, 0.130, 0.118], [0.18, 0.004, 0.094, 0.082], [0.28, 0.014, 0.060, 0.048], [0.36, 0.020, 0.044, 0.026]],
    bill: { z: -0.418, y: 0.034, len: 0.092, w: 0.022, h: 0.040, droop: 0.050, col: '#d6ab3a', tip: '#26262b', at: 0.34, hook: 1 }, eye: { z: -0.358, y: 0.060, r: 0.0135, ring: '#c98f34' },
    wing: { arm: 0.38, hand: 0.62, lag: 0.85, fold: 0.28, hold: [0.16, 0.10], curl: 0.50, heave: 0.030, fore: 0.12, back: 0.05, fan: [1.26, 0.20], twist: 0.22 }, round: 0.20, slot: 0.50, fine: 1.5,
    shoulder: [0.082, 0.062, -0.170], arm: 0.44, hand: 0.24, chord: 0.38, prim: 10, sec: 16, pLen: [0.32, 0.50], psi: [1.26, 0.30], tail: { n: 12, len: 0.32, fork: -0.04, w: 0.040, wide: 0.62 }, feet: '#d6ab3a',
    skin: (z, u) => { let k = mix('#3a2a1e', '#4b3627', ss(-0.4, 0.5, u)); k = mix(k, '#b0823f', ss(-0.17, -0.27, z) * ss(-0.30, 0.25, u) * ss(-0.40, -0.36, z)); k = mix(k, '#6e4f2e', ss(-0.35, -0.39, z)); return { c: k, f: [0.95, 0.10, 0, 0] }; },
    cov: (r) => ({ c: mix('#46331f', '#8a6a44', ss(0.15, 0.6, r) * ss(1.2, 0.7, r)), f: [0.95, 0.15, 0, 0] }), pri: (i, x) => ({ c: mix('#4d4136', '#1d1815', ss(0.25, 0.6, x)), f: [0, 0, 0.35, 0] }), sc: (i, x) => ({ c: mix('#5b4936', '#2a211b', ss(0.55, 0.85, x)), f: [0, 0, 0.5, 0] }), tl: (i, x) => ({ c: mix('#6a5742', '#241c17', ss(0.55, 0.75, x)), f: [0, 0, 0.5, 0] }), under: ['#4a392a', 0.55],
  },
};
// once in a long while one is born without any colour at all
SPECIES.white = { ...SPECIES.starling, name: 'White starling', size: 0.70, skin: (z, u) => ({ c: mix('#f6f3ec', '#ece6da', ss(0.3, -0.6, u)), f: [1, 0, 0, 0] }), cov: () => ({ c: '#f5f2eb', f: [1, 0, 0, 0] }), pri: () => ({ c: '#f2eee6', f: [0, 0, 0, 0] }), sc: () => ({ c: '#f3efe8', f: [0, 0, 0, 0] }), tl: () => ({ c: '#f3efe8', f: [0, 0, 0, 0] }), under: ['#f4f0e8', 0.9], bill: { ...SPECIES.starling.bill, col: '#d9a14a', tip: '#c48a3a' } };
export const FLOCKERS = ['starling', 'swallow', 'dove', 'beeeater', 'gull', 'goose', 'flamingo', 'crane', 'crow', 'puffin', 'swan', 'parakeet', 'kingfisher', 'owl'];

/* ---------------------------------------------------------- geometry
   kinds: 0 body, 1 flesh and small feathers of the wing, 3 a feather of the wing, 4 many of them at once, 5 tail feather
   aK: kind, side, root along the wing (0 shoulder, 1 wrist, 2 fingertip), place in the fan (the same scale)
   aF: along, across, height, root behind the bone      aP: scallops, pale tips, fringe, gloss
   uv: pattern coordinates                               aC: place on the kind's colour chart      */
const h7 = (x) => { const v = Math.sin(x * 12.9898) * 43758.5453; return v - Math.floor(v); };
const catmull = (P, t) => { const n = P.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(n, i + 2)]; return b.map((v, k) => 0.5 * (2 * v + (d[k] - a[k]) * f + (2 * a[k] - 5 * v + 4 * d[k] - e[k]) * f * f + (3 * v - a[k] - 3 * d[k] + e[k]) * f * f * f)); };

export function birdMesh(sp, lod) {
  const V = { position: [], normal: [], color: [], aK: [], aF: [], aP: [], uv: [], aC: [] }, I = []; let n = 0;
  const L = [{ ring: 34, seg: 18, arm: 14, around: 10 }, { ring: 15, seg: 10, arm: 5, around: 6 }, { ring: 8, seg: 6 }][lod];
  const put = (p, nn, col, k, f, pt, uv, ch = [-1, 0]) => { V.position.push(...p); V.normal.push(...nn); V.color.push(...c(col)); V.aK.push(...k); V.aF.push(...f); V.aP.push(...pt); V.uv.push(...uv); V.aC.push(...ch); return n++; };
  const body0 = [0, 0, 0, 0], f0 = [0, 0, 0, 0], z0 = sp.body[0][0], z1 = sp.body[sp.body.length - 1][0], fine = (sp.fine ?? 1) / 8;

  // a skin over rows of ovals
  const skin = (rows, N, seg, paint, uvk = [1, 1], chart = false) => {
    const start = n, R = []; for (let i = 0; i <= N; i++) R.push(catmull(rows, i / N));
    for (let i = 0; i <= N; i++) { const [z, y, w, h] = R[i], a = R[Math.max(0, i - 1)], b = R[Math.min(N, i + 1)], dz = b[0] - a[0] || 1e-4; for (let j = 0; j <= seg; j++) { const th = -Math.PI / 2 + (j / seg) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), slope = -(cs * cs * (b[2] - a[2]) + sn * sn * (b[3] - a[3])) / dz - sn * (b[1] - a[1]) / dz, nx = cs / Math.max(1e-4, w), ny = sn / Math.max(1e-4, h), l = Math.hypot(nx, ny), q = paint(z, sn, cs), N3 = [nx / l, ny / l, slope], m = Math.hypot(...N3); put([cs * w, y + sn * h, z], N3.map((v) => v / m), q.c, body0, f0, q.f || [0, 0, 0, 0], [(j / seg) * uvk[0], z * uvk[1]], chart ? [(0.5 + 63 * (1 - Math.abs((2 * j) / seg - 1))) / 128, (0.5 + 255 * Math.max(0, Math.min(1, (z - z0) / (z1 - z0)))) / 256] : undefined); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < seg; j++) { const a = start + i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    for (const e of [0, N]) { const [z, y] = R[e], q = paint(z, 0, 1), m = put([0, y, z], [0, 0, e ? 1 : -1], q.c, body0, f0, [0, 0, 0, 0], [0, 0]); for (let j = 0; j < seg; j++) { const a = start + e * (seg + 1) + j; e ? I.push(a, a + 1, m) : I.push(a + 1, a, m); } }
  };
  // the last of the body thins away over the roots of the tail
  const [ez, ey, ew, eh] = sp.body[sp.body.length - 1], tl = Math.min(0.08, sp.tail.len * 0.35); skin([...sp.body, [ez + tl * 0.5, ey + 0.004, ew * 0.92, eh * 0.50], [ez + tl, ey + 0.007, ew * 0.60, 0.006]], L.ring, L.seg, sp.skin, [Math.round(16 * fine * 8) / 8, 21 * fine], lod < 2);

  // bill: two halves with the line of the mouth between them
  const B = sp.bill, bs = lod ? 4 - lod : 10, bat = B.at ?? 0.7, row = (i) => { const x = i / bs, dn = B.bent ? B.droop * ss(0.25, 1, x) * 1.2 : B.droop * x ** (B.hook ? 2.8 : 2), t = B.flat ? 1 - 0.35 * x - 0.5 * ss(0.85, 1, x) : (1 - x) ** (B.hook ? 0.55 : 0.8); return [B.z - B.len * x * (B.bent ? 1 - 0.25 * x : 1), B.y - dn, Math.max(0.0015, B.w * (B.flat ? 1 - 0.10 * x - 0.55 * ss(0.8, 1, x) : t)), Math.max(0.0015, B.h * t * (B.flat ? 0.75 : 1))]; };
  { const rows = []; for (let i = bs; i >= 0; i--) rows.push(row(i)); skin(rows, bs, lod ? 5 - lod : 10, (z, sn) => { const x = (B.z - z) / B.len, k = mix(B.col, B.tip, ss(bat - 0.08, bat + 0.08, x)); return { c: lod ? k : mix(k, '#141012', 0.75 * ss(0.17, 0.04, Math.abs(sn + 0.22)) * ss(0.98, 0.8, x) + 0.10 * ss(-0.2, -0.9, sn)), f: [0, 0, 0, 0.35] }; }, [0, 0]); }
  // eyes: a pupil, an iris, a rim of bare skin
  if (lod < 2) { const E = sp.eye; let k = 0; for (let i = 0; i < L.ring; i++) { const r = catmull(sp.body, i / L.ring); if (r[0] <= E.z) k = i; } const r = catmull(sp.body, (k + 0.5) / L.ring), dy = E.y - r[1], x = E.x ?? r[2] * Math.sqrt(Math.max(0, 1 - (dy / r[3]) ** 2)), ct = Math.cos(E.turn || 0), st = Math.sin(E.turn || 0);
    const orb = (sg, rad, out, flat, paint, gl) => { const s = n, A = lod ? 6 : flat < 0.5 ? 12 : 10, H = lod ? 2 : flat < 0.5 ? 3 : 6; for (let i = 0; i <= H; i++) for (let j = 0; j <= A; j++) { const a = (i / H) * Math.PI / 2, b = (j / A) * Math.PI * 2, f = Math.cos(a), v = Math.sin(a) * Math.sin(b), w = Math.sin(a) * Math.cos(b), g = out + f * rad * flat, nn = [sg * (f * ct + w * st), v, w * ct - f * st]; put([sg * (x + g * ct + w * rad * st), E.y + v * rad * 0.94, E.z + w * rad * ct - g * st], nn, paint(i / H), body0, f0, [0, 0, 0, gl], [0, 0]); } for (let i = 0; i < H; i++) for (let j = 0; j < A; j++) { const a = s + i * (A + 1) + j, b = a + A + 1; sg > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } };
    for (const sg of [1, -1]) { if (!lod) orb(sg, E.r * (E.ring ? 1.22 : 1.14), -E.r * 0.24, 0.40, () => E.ring || '#1d1815', 0); orb(sg, E.r, -E.r * 0.12, 0.62, (t) => (lod ? mix('#0b0a0c', E.iris || '#1a100b', 0.35) : t < 0.55 ? '#050506' : mix(E.iris || '#20130c', '#0a0808', ss(0.80, 0.95, t))), 2); } }
  if (sp.legs) { const G = sp.legs; for (const sg of lod === 2 ? [0] : [1, -1]) { const s = n; skin([[G.z, G.y, G.r * 2.4, G.r * 2.4], [G.z + G.len * 0.16, G.y - 0.006, G.r * 1.25, G.r * 1.25], [G.z + G.len * 0.42, G.y - 0.012, G.r * 0.9, G.r * 0.9], [G.z + G.len * 0.46, G.y - 0.013, G.r * 1.35, G.r * 1.35], [G.z + G.len * 0.5, G.y - 0.012, G.r * 0.85, G.r * 0.85], [G.z + G.len * 0.9, G.y - 0.004, G.r * 0.8, G.r * 0.8], [G.z + G.len, G.y, G.r * 1.6, G.r * 0.6], [G.z + G.len * 1.16, G.y + 0.002, G.r * 0.5, G.r * 0.3]], lod ? 7 : 21, lod ? 4 : 8, (z) => ({ c: mix(G.col, '#2a2224', 0.35 * ss(G.z + G.len * 0.9, G.z + G.len, z)), f: [0, 0, 0, 0.1] }), [0, 0]); for (let i = s; i < n; i++) V.position[i * 3] += sg * 0.016; } }
  // feet drawn up under the tail: a shank in its feathers and a loosely closed fist of toes
  if (sp.feet && lod < 2) for (const sg of [1, -1]) { const s = n, K = sp.footY ?? 0, leg = (rows, N, S, col) => skin(rows, N, S, () => ({ c: col, f: [0, 0, 0, 0.05] }), [0, 0]); leg([[0.13, -0.070 + K, 0.014, 0.018], [0.20, -0.060 + K, 0.018, 0.018], [0.25, -0.048 + K, 0.009, 0.009]], lod ? 3 : 8, lod ? 4 : 8, sp.trouser || mix(sp.feet, '#2b2622', 0.5)); for (const q of lod ? [0] : [-1, 0, 1]) { const b = n; leg([[0.235, -0.050 + K, 0.0065, 0.0065], [0.265, -0.047 + K, 0.0070, 0.0065], [0.295, -0.046 + K, 0.0055, 0.0050], [0.315, -0.050 + K, 0.0018, 0.0022]], lod ? 3 : 9, lod ? 3 : 6, mix(sp.feet, '#3a3026', 0.25)); for (let i = b; i < n; i++) V.position[i * 3] += q * 0.0075 * (1 + (V.position[i * 3 + 2] - 0.235) * 6); } for (let i = s; i < n; i++) V.position[i * 3] += sg * 0.034; }

  const tri = (sg, a, b, d) => (sg > 0 ? I.push(a, b, d) : I.push(a, d, b));
  const [p0, p1] = sp.pLen, cd = sp.chord, round = sp.round ?? 0, slot = sp.slot ?? 0;
  // the outline of the open wing: how long a feather is, by its place in the fan
  const reach = (e) => (e <= 1 ? cd * (0.80 + 0.06 * Math.sin(e * 2.6)) + (p0 - cd * 0.85) * ss(0.55, 1, e) : (p0 + (p1 - p0) * (e - 1) ** 0.82) * (1 - round * ss(0.55, 1, e - 1) ** 1.6));
  // one feather, a vane either side of the shaft, drawn from the root to a rounded tip
  const feather = (kind, sg, root, e, rc, len, w, y, paint, col, o = {}) => {
    const tip = o.point ?? 0.8, X = lod === 0 ? (o.short ? [0, 0.45, tip, tip + (1 - tip) * 0.62, 1] : [0, 0.20, 0.52, tip, tip + (1 - tip) * 0.5, tip + (1 - tip) * 0.85, 1]).sort((a, b) => a - b) : [0, tip, 1], start = n, mid = lod === 0 && !o.short, lead = o.lead ?? 0.42, seed = h7(root * 91 + kind * 7 + (o.id || 0)), last = X.length - 1;
    for (let i = 0; i <= last; i++) {
      const x = X[i], q0 = Math.max(0, (x - tip) / (1 - tip)), cap = i === last ? (lod ? 0.42 : 0.12) : Math.sqrt(Math.max(0, 1 - q0 ** 2.3)), wd = w * (0.55 + 0.45 * ss(0, 0.25, x)) * cap * (1 - (o.slot || 0) * ss(0.38, 0.62, x)), al = x * len, q = paint(x), k = [kind, sg, root, e];
      const at = (t, nn, u) => put([0, 0, 0], nn, q.c, k, [al, t, y + (mid && u === 0 ? 0.0022 : 0), rc], [q.f[0], q.f[1], q.e ? 1 : q.fr || 0, q.f[3]], lod ? [u, x] : [u * 0.5 + 0.5, x * len * 4.2 + seed * 5], lod ? undefined : [(col + 0.5) / 128, (0.5 + 255 * x) / 256]);
      at(-wd * 2 * lead, [-0.05, 0.99, 0], -1); if (mid) at(0, [0.06, 1, 0], 0); at(wd * 2 * (1 - lead), [0.20, 0.97, 0], 1);   // the narrow vane is the one that meets the air
    }
    const m = mid ? 3 : 2; for (let i = 0; i < last; i++) for (let j = 0; j < m - 1; j++) { const a = start + i * m + j, b = a + m; tri(sg, a, a + 1, b); tri(sg, a + 1, b + 1, b); }
  };
  // many feathers as one sheet, for birds further off. rows: how far along, how high, what colour
  const sheet = (sg, E, rows, count) => { const s = n, m = rows.length; for (const e of E) for (const r of rows) { const q = r.paint(e); put([0, 0, 0], r.n || [0, 1, 0], q.c, [4, sg, e, e], [r.front ? -cd * 0.13 * (1 - 0.80 * ss(1, 2, e)) : reach(e) * r.x, 0, r.y || 0, 0], [q.f[0], q.f[1], 0, q.f[3]], [e * count, r.front ? 0 : r.x]); } for (let i = 0; i < E.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = s + i * m + j, b = a + m; tri(sg, a, a + 1, b); tri(sg, a + 1, b + 1, b); } };
  const remex = (e, x) => (e < 1 ? sp.sc(e, x) : sp.pri(e - 1, x));
  for (const sg of [1, -1]) {
    if (lod === 2) { sheet(sg, [0, 0.5, 1, 1.25, 1.5, 1.75, 2], [{ front: 1, n: [0, 0.8, -0.6], paint: (e) => sp.cov(e, 0.1) }, { x: 0.16, y: 0.018, paint: (e) => sp.cov(e, 0.6) }, { x: 0.52, y: 0.004, paint: (e) => remex(e, 0.45) }, { x: 1, paint: (e) => remex(e, 0.88) }], sp.sec); continue; }
    // flesh and small feathers: a thin rounded aerofoil from the shoulder to near the fingertip, lined underneath
    { const s = n, N = L.arm, M = L.around, lining = c(sp.lining || sp.under[0]); for (let i = 0; i <= N; i++) { const U = -0.24 + 2.16 * (i / N), g = Math.max(0, U), hd = ss(0.9, 2, U), fat = (1 - 0.30 * Math.min(1, g)) * (1 - 0.86 * hd), front = -cd * (0.095 + 0.050 * Math.sin(Math.min(1, g) * 2.6)) * (1 - 0.72 * hd) - 0.004, back = cd * (0.34 - 0.03 * Math.min(1, g)) * (1 - 0.84 * hd) + 0.012;
        for (let j = 0; j <= M; j++) { const a = (j / M) * Math.PI * 2, u = 0.5 - 0.5 * Math.cos(a), t = front + (back - front) * u, prof = Math.sqrt(u) * (1 - u) * 2.6, top = Math.sin(a) >= -0.001, th = top ? cd * 0.082 * fat * prof + 0.010 : -cd * 0.045 * fat * prof - 0.004, dz = Math.max(0.02, u), sl = (0.5 / Math.sqrt(dz) - 1.5 * Math.sqrt(dz)) * 2.6 * cd * 0.082 * fat / (back - front), nn = [top ? -sl : -sl * 0.5, top ? 1 : -1, 0], l = Math.hypot(...nn), edge = u < 0.01, q = sp.cov(Math.min(2, g), u);
          put([0, 0, 0], edge ? [-0.95, 0.3, 0] : nn.map((v) => v / l), top ? q.c : mix(q.c, lining, sp.under[1]), [1, sg, U, Math.max(0, U)], [t, 0, th, 0], [q.f[0], q.f[1], 0, q.f[3]], [(Math.min(1, U) * sp.arm + Math.max(0, U - 1) * sp.hand) * 20 * fine, t * 22 * fine], lod ? undefined : [(64.5 + 7.5 * Math.min(2, g)) / 128, (0.5 + 255 * u) / 256]); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = s + i * (M + 1) + j, b = a + M + 1; tri(sg, a, a + 1, b); tri(sg, a + 1, b + 1, b); } }
    const nP = lod ? Math.min(8, sp.prim) : sp.prim, nS = sp.sec, wide = (sp.arm / nS);
    if (lod) sheet(sg, [0, 0.2, 0.4, 0.6, 0.8, 1, 1.12], [{ x: 0.05, y: 0.006, paint: (e) => remex(e, 0.1) }, { x: 0.42, y: 0.003, paint: (e) => remex(e, 0.4) }, { x: 0.74, paint: (e) => remex(e, 0.72) }, { x: 1, paint: (e) => remex(e, 0.94) }], sp.sec);
    else for (let i = 0; i < nS; i++) { const u = (i + 0.5) / nS, e = u * 0.98; feather(3, sg, 0.01 + u * 0.98, e, cd * 0.04, reach(e), wide * 0.92, 0.0015 - i * 0.0006, (x) => sp.sc(u, x), 80 + 15 * u, { point: 0.86, id: i }); }
    // the long ones of the hand, fanning out to the tip
    for (let i = 0; i < nP; i++) { const u = (i + 0.35) / (nP - 0.65), e = 1 + u, len = reach(e); feather(3, sg, 1.02 + u * 0.96, e, cd * 0.05 * (1 - u), len, (lod ? 1.25 * 10 / nP / 1.25 : 1) * (0.021 + 0.021 * (len / 0.45)) * (cd / 0.30) ** 0.6 * (1 - 0.20 * u) * (sp.vane ?? 1), -0.0045 - i * 0.0007, (x) => sp.pri(u, x), 96 + 15 * u, { point: (sp.tip ?? 0.62) + 0.20 * (1 - u), lead: 0.42 - 0.20 * u, slot: slot * ss(0.30, 0.62, u), id: i }); }
    if (lod) continue;
    // rows of coverts over the roots, each softer than the last
    const gc = sp.gc || ((r, x) => sp.cov(r, 1)), fr = (q, v) => ({ ...q, fr: v });
    for (let i = 0; i < nS; i++) { const u = (i + 0.5) / nS, e = u * 0.98; feather(3, sg, 0.01 + u * 0.98, e, cd * 0.07, cd * 0.43, wide * 0.90, 0.0065 - i * 0.0003, (x) => fr(gc(u, x), 0.35), 64 + 7.5 * u, { point: 0.70, short: 1, id: i + 40 }); feather(3, sg, u, e, cd * 0.07, cd * 0.33, wide * 0.95, 0.0105 - i * 0.0003, () => fr(sp.cov(u, 0.7), 0.30), 64 + 7.5 * u, { point: 0.62, short: 1, id: i + 80 }); }
    for (let i = 0; i < nP; i++) { const u = (i + 0.35) / (nP - 0.65); feather(3, sg, 1.01 + u * 0.93, 1 + u, cd * 0.05 * (1 - u), Math.min(reach(1 + u) * 0.42, cd * 0.46), 0.021 * (cd / 0.30), 0.0040 - i * 0.0003, (x) => fr(gc(1 + u, x), 0.25), 64 + 7.5 * (1 + u), { point: 0.62, short: 1, lead: 0.34, id: i + 120 }); }
    for (const [i, r, l] of [[0, -0.10, 0.60], [1, -0.02, 0.70], [2, 0.05, 0.74], [3, 0.12, 0.74]]) feather(3, sg, r, 0.02 * i, cd * 0.04, cd * l, 0.032 * (cd / 0.30), 0.0165 - i * 0.0022, (x) => fr(sp.sc(0, x * 0.6), 0.5), 80, { point: 0.72, id: i + 160 });   // tertials, closing the gap to the body
  }
  // tail: the middle pair on top
  const T = sp.tail, nT = lod === 2 ? 3 : lod === 1 ? 6 : T.n, end = sp.body[sp.body.length - 1];
  for (let i = 0; i < nT; i++) { const a = nT === 1 ? 0 : (i / (nT - 1)) * 2 - 1, o = Math.abs(a), str = T.streamer && o > 0.99 ? 1 : 0, len = T.len + T.fork * o ** (T.streamer ? 3.2 : 1.6) + (T.pin && o < 0.12 ? T.pin : 0); feather(5, a < 0 ? -1 : 1, a, 0, end[0] - 0.09, len + 0.09, (T.w * (lod === 2 ? 3 : lod === 1 ? 1.8 : 1.12)) * (str ? 0.7 : 1), end[1] + 0.008 - o * 0.008, (x) => sp.tl(o, x), 112 + 15 * o, { point: str ? 0.25 : T.pin && o < 0.12 ? 0.35 : 0.84, lead: a === 0 ? 0.5 : 0.38, id: i + 200 }); }
  return { V, I };
}
