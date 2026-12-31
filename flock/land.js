// The country itself. One function of x and z, with no edge: how high the ground is
// and how much of each kind of place is there. Every environment is a neighbour of
// every other, and the border between two is a few hundred metres wide.
export const MEADOW = 0, FOREST = 1, CITY = 2, CANYON = 3, SEA = 4, PEAKS = 5, MARSH = 6;
export const NAMES = ['Farmland', 'Forest', 'City', 'Canyon', 'Sea', 'Mountains', 'Wetland'];
const PLACE = [MEADOW, PEAKS, CITY, MARSH, FOREST, SEA, CANYON];
const CELL = 1150, TAU = Math.PI * 2;

export const ih = (i, j, s = 0) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s + 11, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const fl = Math.floor;
export const ss = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
// smooth noise, about -1 to 1
const GX = new Float64Array(256), GY = new Float64Array(256), PM = new Uint8Array(512);
{ for (let i = 0; i < 256; i++) { const a = ih(i, 7) * TAU; GX[i] = Math.cos(a) * 1.5; GY[i] = Math.sin(a) * 1.5; PM[i] = i; } for (let i = 255; i > 0; i--) { const j = fl(ih(i, 99) * (i + 1)), t = PM[i]; PM[i] = PM[j]; PM[j] = t; } for (let i = 0; i < 256; i++) PM[i + 256] = PM[i]; }
export function noise(x, y) {
  const i = fl(x), j = fl(y), u = x - i, v = y - j, a = i & 255, b = j & 255, su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const p = PM[a] + b, q = PM[a + 1] + b, g0 = PM[p & 511], g1 = PM[q & 511], g2 = PM[(p + 1) & 511], g3 = PM[(q + 1) & 511];
  const n0 = GX[g0] * u + GY[g0] * v, n1 = GX[g1] * (u - 1) + GY[g1] * v, n2 = GX[g2] * u + GY[g2] * (v - 1), n3 = GX[g3] * (u - 1) + GY[g3] * (v - 1), k = n0 + (n1 - n0) * su; return k + (n2 + (n3 - n2) * su - k) * sv;
}
const fbm = (x, y, o) => { let s = 0, a = 0.5, n = 0; for (let k = 0; k < o; k++) { s += noise(x, y) * a; n += a; a *= 0.5; const t = x * 1.62 - y * 1.21 + 17.3; y = x * 1.21 + y * 1.62 + 5.1; x = t; } return s / n; };
const ridged = (x, y, o) => { let s = 0, a = 0.5, n = 0, w = 1; for (let k = 0; k < o; k++) { let r = 1 - Math.abs(noise(x, y)) * 1.35; r = r < 0 ? 0 : r * r; s += r * a * w; n += a; w = r < 0.15 ? 0.15 : r > 1 ? 1 : r; a *= 0.52; const t = x * 1.58 - y * 1.27 + 9.7; y = x * 1.27 + y * 1.58 + 3.3; x = t; } return s / n; };

// how far from the middle of the nearest river, roughly in metres
const rv = (x, z) => { const w = noise(x / 310 + 4.2, z / 310) * 0.16 + noise(x / 120, z / 120 + 9) * 0.035; return noise(x / 1250 + 0.37 + w, z / 1250 - 0.21 + w); };
export const river = (x, z) => { const v = rv(x, z), a = Math.abs(v); if (a > 0.66) return 999; const gx = rv(x + 24, z) - v, gz = rv(x, z + 24) - v; return a / Math.max(0.00042, Math.sqrt(gx * gx + gz * gz) / 24); };

const W = new Float64Array(7), DD = new Float64Array(9), DB = new Int32Array(9);
export const at = { h: 0, w: W, r: 0 };
export function places(x, z) {
  const wx = x + noise(x / 420, z / 420 + 31) * 150 + noise(x / 130 + 7, z / 130) * 34, wz = z + noise(x / 420 + 57, z / 420) * 150 + noise(x / 130, z / 130 + 77) * 34;
  const ci = Math.round(wx / CELL), cj = Math.round(wz / CELL); let m = 1e9, n = 0;
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { const c0 = i === 0 && j === 0, px = (i + (c0 ? 0 : (ih(i, j, 1) - 0.5) * 0.42)) * CELL, pz = (j + (c0 ? 0 : (ih(i, j, 2) - 0.5) * 0.42)) * CELL, d = Math.hypot(wx - px, wz - pz); DD[n] = d; DB[n++] = PLACE[(((i + 3 * j) % 7) + 7) % 7]; if (d < m) m = d; }
  W.fill(0); let s = 0; for (let k = 0; k < 9; k++) { let v = 1 - (DD[k] - m) / 330; if (v > 0) { v = v * v * (3 - 2 * v); W[DB[k]] += v; s += v; } } for (let k = 0; k < 7; k++) W[k] /= s; return W;
}
const terrace = (h, st, k) => { const a = h / st, i = fl(a), f = a - i; return (i + f * (1 - k) + ss(0.62, 0.98, f) * k) * st; };
const BANK = [70, 80, 7, 34, 60, 170, 50], WIDE = [15, 15, 21, 13, 20, 15, 22];

export function land(x, z) {
  const w = places(x, z); let h = 0, v;
  if ((v = w[0]) > 0) h += v * (15 + 19 * fbm(x / 460, z / 460, 3) + 3.2 * fbm(x / 96, z / 96, 2));
  if ((v = w[1]) > 0) { const b = 25 + 34 * fbm(x / 390 + 3, z / 390, 4) + 5 * fbm(x / 84, z / 84, 2), l = ss(0.20, 0.40, noise(x / 470 + 0.5, z / 470 + 8.4)); h += v * (b + (-7 - b) * l); }
  if ((v = w[2]) > 0) h += v * (7.5 + 1.6 * noise(x / 520, z / 520));
  if ((v = w[3]) > 0) { const m = fbm(x / 290 + 11, z / 290 - 4, 4), top = 58 + 26 * noise(x / 640, z / 640 + 3), low = 9 + 9 * fbm(x / 150, z / 150, 3), k = ss(-0.10, 0.03, m), k2 = ss(0.16, 0.24, m); h += v * terrace(low + (top - low) * (k * 0.66 + k2 * 0.34) + 5 * fbm(x / 60, z / 60, 2), 9.5, 0.80); }
  if ((v = w[4]) > 0) { const n = fbm(x / 360 + 2.1, z / 360 + 6, 4), k = ss(0.16, 0.42, n); h += v * (-24 + 62 * k * (0.55 + n) + 9 * ss(0.05, 0.3, n)); }
  if ((v = w[5]) > 0) { const r = ridged(x / 720 + 1.7, z / 720, 6), b = 0.5 + 0.5 * noise(x / 900, z / 900 + 5); h += v * (18 + 250 * Math.pow(r, 1.75) * (0.45 + 0.75 * b)); }
  if ((v = w[6]) > 0) h += v * (0.35 + 1.9 * fbm(x / 88, z / 88, 3) + 0.7 * noise(x / 21, z / 21));
  // the river cuts through whatever is there
  const r = river(x, z); at.r = r; if (r < 200) { let b = 0, wd = 0; for (let k = 0; k < 7; k++) { b += w[k] * BANK[k]; wd += w[k] * WIDE[k]; } const t = ss(wd, wd + b, r), bed = -3.6 - 1.6 * (1 - r / 200); if (t < 1) h = h < bed ? h : bed + (h - bed) * t; }
  at.h = h; return h;
}

// the pattern of fields, the same sums here and in the ground's shader. everything repeats every 4096 m
export const FIELD = { nx: 40, nz: 52 };
export function field(x, z) {
  const k = TAU / 4096, wx = x + 17 * Math.sin(z * k * 9 + 1) + 8 * Math.sin(z * k * 23), wz = z + 15 * Math.sin(x * k * 11) + 6 * Math.sin(x * k * 29 + 2);
  const u = wx * 40 / 4096, i = fl(u), im = ((i % 40) + 40) % 40, v = wz * 52 / 4096 + ih(im, 3, 5), j = fl(v), jm = ((j % 52) + 52) % 52; const fx = u - i, fz = v - j;
  return { i: im, j: jm, e: Math.min(Math.min(fx, 1 - fx) * 102.4, Math.min(fz, 1 - fz) * 78.77), kind: ih(im, jm, 9) };
}
