// Works in the background: shapes the ground a tile at a time and decides what grows,
// stands and was built there. The same spot always comes out the same.
import { land, at, places, field, noise, ih, ss } from './land.js';
const N = 32, M = 64, fl = Math.floor, PI = Math.PI;

/* ---------- ground */
function tile({ id, x, z, size }) {
  const s = size / M, w = M + 3, H = new Float32Array(w * w), hm = new Float32Array((N + 1) * (N + 1) * 2), wt = new Uint8Array((N + 1) * (N + 1) * 8), nm = new Uint8Array((M + 1) * (M + 1) * 4), rough = new Float32Array(w * w), rv = new Float32Array(w * w); let lo = 1e9, hi = -1e9;
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const px = x + (i - 1) * s, pz = z + (j - 1) * s, h = land(px, pz), k = j * w + i, a = at.w; H[k] = h; rv[k] = at.r; if (h < lo) lo = h; if (h > hi) hi = h;
    // finer than the mesh can carry: gullies and broken rock, for the light only
    const cr = a[3] + a[5] * ss(20, 70, h) + a[4] * ss(3, 9, h) * 0.7; rough[k] = cr > 0.02 && size <= 512 ? cr * (noise(px / 11, pz / 11) * 1.5 + noise(px / 4.6, pz / 4.6) * 0.6) * Math.min(1, 14 / (s * 6)) : 0;
    if (i && j && i <= M + 1 && j <= M + 1 && (i - 1) % 2 === 0 && (j - 1) % 2 === 0) { const q = ((j - 1) / 2 * (N + 1) + (i - 1) / 2); hm[q * 2] = h; for (let e = 0; e < 7; e++) wt[q * 4 + (e > 3 ? 4 * (N + 1) * (N + 1) + e - 4 : e)] = a[e] * 255; wt[q * 4 + 4 * (N + 1) * (N + 1) + 3] = Math.max(0, 255 - at.r * 2.5); }
  }
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const q = j * (N + 1) + i, g = (a, b) => hm[(b * (N + 1) + a) * 2]; hm[q * 2 + 1] = i & 1 ? (j & 1 ? (g(i + 1, j - 1) + g(i - 1, j + 1)) / 2 : (g(i - 1, j) + g(i + 1, j)) / 2) : j & 1 ? (g(i, j - 1) + g(i, j + 1)) / 2 : g(i, j); }
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const k = (j + 1) * w + i + 1, e = (a) => H[a] + rough[a], nx = (e(k - 1) - e(k + 1)) / (2 * s), nz = (e(k - w) - e(k + w)) / (2 * s), l = Math.sqrt(nx * nx + nz * nz + 1), q = (j * (M + 1) + i) * 4; nm[q] = (nx / l * 0.5 + 0.5) * 255; nm[q + 1] = (nz / l * 0.5 + 0.5) * 255; const cv = (H[k - 1] + H[k + 1] + H[k - w] + H[k + w]) / 4 - H[k]; nm[q + 2] = Math.max(0, Math.min(255, 128 - cv / s * 340)); nm[q + 3] = Math.max(0, Math.min(255, 128 + rough[k] * 50)); }
  postMessage({ k: 'tile', id, hm, wt, nm, lo, hi }, [hm.buffer, wt.buffer, nm.buffer]);
}

/* ---------- what stands on it. cells are 128 m */
export const KIND = { oak: 0, birch: 1, poplar: 2, pine: 3, snowpine: 4, palm: 5, juniper: 6, willow: 7, bush: 8, saguaro: 9, reed: 10, rock: 11, redrock: 12 };
const S = 128, K = KIND;
function cell({ id, i, j }) {
  let seed = fl(ih(i, j, 77) * 2147483646) + 1; const R = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const x0 = i * S, z0 = j * S, T = [], B = [], F = [], C = [], P = [], G = [], w = new Float64Array(7), keep = () => { for (let k = 0; k < 7; k++) w[k] = at.w[k]; };
  const tree = (k, x, y, z, s, t = R()) => T.push(x - x0, y, z - z0, s, R() * 6.283, k, t, 0);
  const slope = (x, z, h) => { const a = land(x + 2.5, z) - h, b = land(x, z + 2.5) - h; return Math.sqrt(a * a + b * b) / 2.5; };
  const cx = x0 + 64, cz = z0 + 64, near = new Float64Array(7); for (const [a, b] of [[8, 8], [120, 8], [8, 120], [120, 120], [64, 64]]) { places(x0 + a, z0 + b); for (let k = 0; k < 7; k++) near[k] = Math.max(near[k], at.w[k]); }

  for (let b = 0; b < 16; b++) for (let a = 0; a < 16; a++) {
    const x = x0 + (a + 0.1 + 0.8 * R()) * 8, z = z0 + (b + 0.1 + 0.8 * R()) * 8, h = land(x, z), r = at.r; keep(); if (h < 0.7) continue; let q = R(), k = 0; while (k < 6 && (q -= w[k]) > 0) k++; const d = R();
    if (k === 0) { const f = field(x, z), cp = noise(x / 230 + 3, z / 230); if (r < 62 && d < 0.30) tree(d < 0.12 ? K.poplar : K.willow, x, h, z, 0.8 + R() * 0.5); else if (f.kind < 0.64 && f.e > 3.5) { /* crops */ } else if (cp > 0.36 && d < 0.75) tree(d < 0.45 ? K.oak : K.birch, x, h, z, 0.75 + R() * 0.55); else if (d < 0.010 && f.e > 8) tree(K.oak, x, h, z, 1.1 + R() * 0.4); }
    else if (k === 1) { const cl = ss(-0.62, -0.25, noise(x / 150 + 9, z / 150)); if (d < 0.93 * cl) { const m = noise(x / 260, z / 260 + 3) + (h - 34) * 0.018 + (R() - 0.5) * 0.7; tree(m > 0.12 ? K.pine : m > -0.32 ? K.oak : K.birch, x, h, z, 0.75 + R() * 0.65); } else if (d < 0.97) tree(K.bush, x, h, z, 0.7 + R() * 0.7); }
    else if (k === 3) { if (r < 48 && h < 12 && d < 0.4) tree(K.poplar, x, h, z, 0.6 + R() * 0.4, 0.8 + R() * 0.2); else if (d < 0.16) { const sl = slope(x, z, h); if (sl < 0.5) { if (d < 0.055) tree(K.juniper, x, h, z, 0.7 + R() * 0.7); else if (d < 0.085 && h < 34) tree(K.saguaro, x, h, z, 0.8 + R() * 0.6); else if (d < 0.13) tree(K.redrock, x, h, z, 0.4 + R() * R() * 2.6); } } }
    else if (k === 4) { if (d < 0.6 && slope(x, z, h) < 0.75) tree(h < 8 ? (d < 0.33 ? K.palm : K.bush) : d < 0.36 ? K.pine : d < 0.45 ? K.palm : K.bush, x, h, z, 0.7 + R() * 0.6); else if (d < 0.72) tree(K.rock, x, h, z, 0.5 + R() * R() * 2.6); }
    else if (k === 5) { const ln = 84 + 22 * noise(x / 120, z / 120); if (h < ln && d < 0.72 * ss(-0.75, 0.1, noise(x / 130 + 5, z / 130) + 0.25)) { if (slope(x, z, h) < 0.95) tree(h > 46 + 10 * R() ? K.snowpine : K.pine, x, h - 0.2, z, (0.75 + R() * 0.6) * (1 - 0.45 * ss(40, 100, h))); } else if (d > 0.965) tree(K.rock, x, h, z, 0.5 + R() * R() * 3); }
    else if (k === 6) { if (h > 0.9 && d < 0.10) tree(K.willow, x, h, z, 0.6 + R() * 0.5); else if (h > 0.8 && d < 0.22) tree(K.bush, x, h, z, 0.5 + R() * 0.5); }
  }
  // hedges along the fields
  if (near[0] > 0.12) for (let b = 0; b < 37; b++) for (let a = 0; a < 37; a++) { const x = x0 + (a + R()) * 3.46, z = z0 + (b + R()) * 3.46, f = field(x, z); if (f.e > 2.0) { R(); continue; } const row = ih(f.i, f.j, 21); if (R() > (row < 0.16 ? 0.25 : 0.86)) continue; const h = land(x, z); if (h < 2 || at.w[0] < 0.4 + R() * 0.3 || at.r < 34) continue; const q = R(); if (row < 0.16) tree(K.poplar, x, h, z, 0.75 + R() * 0.3); else if (q < 0.035) tree(K.oak, x, h, z, 0.7 + R() * 0.4); else tree(K.bush, x, h - 0.1, z, 0.75 + R() * 0.5, 0.2 + R() * 0.5); }
  // reeds where the water is shallow, stones along the shore
  if (near[6] > 0.15) { let c = 0; for (let b = 0; b < 44 && c < 760; b++) for (let a = 0; a < 44; a++) { const x = x0 + (a + R()) * 2.91, z = z0 + (b + R()) * 2.91, q = R(); if (q > 0.75) continue; const h = land(x, z); if (h > -0.55 && h < 0.42 && at.w[6] > 0.3 && noise(x / 34, z / 34 + 7) > -0.15) { tree(K.reed, x, Math.max(h, -0.35), z, 0.7 + R() * 0.7); c++; } } }
  for (let q = 0; q < 46; q++) { const x = x0 + R() * S, z = z0 + R() * S, h = land(x, z); keep(); if (h > -2.6 && h < 2.2 && w[2] < 0.3 && R() < 0.12 + w[4] * 0.8 + w[5] * 0.7 + w[3] * 0.4) tree(w[3] > 0.4 ? K.redrock : K.rock, x, h - 0.2, z, 0.4 + R() * R() * 2.8); }

  /* buildings: boxes, pitched roofs and drums. x y z w h d turn style seed */
  const box = (x, y, z, a, h, b, st, sd, t = 0) => B.push(x - x0, y, z - z0, a, h, b, t, st, sd), roof = (x, y, z, a, h, b, st, sd, t = 0) => F.push(x - x0, y, z - z0, a, h, b, t, st, sd), drum = (x, y, z, a, h, st, sd) => C.push(x - x0, y, z - z0, a, h, a, 0, st, sd);
  // styles: 0 stone, 1 dressed masonry, 2 glass, 3 brick, 4 metal, 5 timber, 6 render, 7 roof felt, 8 shopfront, 9 tile, 10 slate, 11 bridge
  if (near[2] > 0.3) for (let bj = 0; bj < 2; bj++) for (let bi = 0; bi < 2; bi++) {
    const gx = i * 2 + bi, gz = j * 2 + bj, bx = gx * 64, bz = gz * 64, h0 = land(bx + 32, bz + 32); keep(); const cw = w[2]; if (cw < 0.4 + ih(gx, gz, 31) * 0.25) continue;
    const core = ss(0.55, 1, cw) * ss(-0.35, 0.45, noise(gx * 0.21 + 3, gz * 0.21)), kind = ih(((gx % 64) + 64) % 64, ((gz % 64) + 64) % 64, 32);
    const wet = (x, z) => land(x, z) < 4.6;
    // trees and lamps along the pavement
    for (let e = 0; e < 4; e++) for (let q = 0; q < 4; q++) { const u = 11 + q * 14, X = bx + (e === 0 ? 8.6 : e === 1 ? 55.4 : u), Z = bz + (e === 2 ? 8.6 : e === 3 ? 55.4 : u), h = land(X, Z); if (h < 4.6) continue; if ((q + e) % 2) { if (ih(gx * 9 + e, gz * 9 + q, 3) < 0.75) tree(K.birch, X, h, Z, 0.42 + R() * 0.16); } else { box(X, h, Z, 0.16, 6.2, 0.16, 4, 0.2); box(X + (e === 0 ? -0.8 : e === 1 ? 0.8 : 0), h + 6.1, Z + (e === 2 ? -0.8 : e === 3 ? 0.8 : 0), 1.1, 0.14, 1.1, 4, 0.2); } }
    if (kind < 0.13) { for (let q = 0; q < 26; q++) { const x = bx + 11 + R() * 42, z = bz + 11 + R() * 42, h = land(x, z); if (h > 4) tree(R() < 0.6 ? K.oak : K.birch, x, h, z, 0.55 + R() * 0.4); } continue; }
    const lots = kind < 0.30 ? [[0, 0, 1, 1]] : kind < 0.55 ? (kind < 0.42 ? [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] : [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]]) : kind < 0.8 ? [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] : [0, 1, 2].flatMap((q) => [[q / 3, 0, 1 / 3, 0.5], [q / 3, 0.5, 1 / 3, 0.5]]);
    for (const [lx, lz, lw, ld] of lots) {
      const a = lw * 44 - 1.2, b = ld * 44 - 1.2, x = bx + 10 + (lx + lw / 2) * 44, z = bz + 10 + (lz + ld / 2) * 44; if (wet(x - a / 2, z - b / 2) || wet(x + a / 2, z + b / 2) || wet(x + a / 2, z - b / 2) || wet(x - a / 2, z + b / 2)) continue;
      const y = Math.min(land(x, z), h0) - 1, sd = R(), tall = Math.pow(R(), 1.7), H = 11 + R() * 14 + core * (16 + tall * 98) * (lots.length < 3 ? 1.12 : 0.86); tower(x, y, z, a, b, H, sd);
    }
  }
  function tower(x, y, z, a, b, H, sd) {
    const top = (x, y, z, a, b, st) => { box(x, y, z, a + 0.5, 0.55, b + 0.5, 0, sd); for (const [dx, dz, p, q] of [[0, b / 2, a + 0.5, 0.35], [0, -b / 2, a + 0.5, 0.35], [a / 2, 0, 0.35, b + 0.5], [-a / 2, 0, 0.35, b + 0.5]]) box(x + dx, y + 0.5, z + dz, p, 1.0, q, 0, sd); const n = 1 + fl(R() * 4); for (let q = 0; q < n; q++) { const s = 1.4 + R() * 2.4; box(x + (R() - 0.5) * (a - 5), y + 0.5, z + (R() - 0.5) * (b - 5), s, 1 + R() * 1.4, s * (0.6 + R() * 0.6), 4, R()); } if (st !== 2 && a > 9 && R() < 0.5) { const tx = x + (R() - 0.5) * (a - 7), tz = z + (R() - 0.5) * (b - 7); for (const [e, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(tx + e, y + 0.5, tz + f, 0.18, 2.6, 0.18, 4, 0.3); drum(tx, y + 3, tz, 3.4, 3.2, 5, sd); C.push(tx - x0, y + 6.2, tz - z0, 3.8, 1.3, 3.8, 1, 5, sd); } else if (a > 9) box(x + a * 0.2, y + 0.5, z - b * 0.18, 4, 3.4, 3.4, st === 2 ? 4 : st, sd); };
    if (H > 46 && sd < 0.45) { // glass
      box(x, y, z, a, 6.5, b, 8, sd); const q = sd < 0.2 ? 0.86 : 0.94; box(x, y + 6.5, z, a * q, H - 6.5, b * q, 2, sd); if (sd < 0.2) { box(x, y + H, z, a * q * 0.72, H * 0.16, b * q * 0.72, 2, sd); top(x, y + H * 1.16, z, a * q * 0.72, b * q * 0.72, 2); box(x, y + H * 1.16, z, 0.5, 13, 0.5, 4, 0.4); } else top(x, y + H, z, a * q, b * q, 2);
    } else if (H > 40) { // stepped stone
      const st = sd < 0.75 ? 1 : 3; box(x, y, z, a, 6, b, 8, sd); let yy = y + 6, s = 0.97; const n = 3 + fl(R() * 2); for (let q = 0; q < n; q++) { const hh = (H - 6) * (q === 0 ? 0.52 : 0.48 / (n - 1)); box(x, yy, z, a * s, hh, b * s, st, sd); box(x, yy + hh, z, a * s + 0.7, 0.6, b * s + 0.7, 0, sd); yy += hh; s *= 0.74; } s /= 0.74; if (sd < 0.62) { box(x, yy, z, a * s * 0.55, 4, b * s * 0.55, st, sd); C.push(x - x0, yy + 4, z - z0, a * s * 0.5, 13, b * s * 0.5, 1, 10, sd); box(x, yy + 15, z, 0.24, 9, 0.24, 4, 0.5); } else top(x, yy, z, a * s, b * s, st);
    } else { const st = sd < 0.40 ? 3 : sd < 0.75 ? 1 : 6; box(x, y, z, a, 5, b, sd < 0.8 ? 8 : st, sd); box(x, y + 5, z, a, H - 5, b, st, sd); if (H > 22 && R() < 0.4) box(x, y + H * 0.7, z, a + 0.35, 0.4, b + 0.35, 0, sd); if (sd > 0.88) { box(x, y + H, z, a + 0.7, 0.4, b + 0.7, 0, sd); roof(x, y + H + 0.4, z, a + 0.6, Math.min(a, b) * 0.32, b + 0.6, 10, sd); } else top(x, y + H, z, a, b, st); }
  }
  // streets carried over the river
  if (near[2] > 0.35) for (let e = 0; e < 2; e++) for (let q = 0; q < 2; q++) for (let c = 0; c < 16; c++) { const u = c * 8 + 4, v = q * 64, x = x0 + (e ? v : u), z = z0 + (e ? u : v), h = land(x, z); if (h > 5.2 || at.w[2] < 0.5) continue; const gd = ih(e ? i * 2 + q : 0, e ? 0 : j * 2 + q, 61); if (gd > 0.55) continue; const Y = 6.2; box(x, Y, z, e ? 13 : 8.05, 1.0, e ? 8.05 : 13, 11, gd); for (const s of [-6.3, 6.3]) box(x + (e ? s : 0), Y + 1, z + (e ? 0 : s), e ? 0.4 : 8.05, 1.1, e ? 8.05 : 0.4, 0, gd); if (c % 3 === 1) box(x, h - 2, z, e ? 10 : 1.8, Y - h + 2, e ? 1.8 : 10, 0, gd); }

  // hamlets, farms, mills, a light on the headland
  const place = (k, x, y, z, s, t) => P.push(k, x - x0, y, z - z0, s, t);
  const house = (x, z, t, s = 1, st = 6) => { const h = land(x, z); if (h < 2.2 || at.r < 30 || slope(x, z, h) > 0.4) return; const y = h - 1.2, a = 7 * s, b = 10.5 * s, H = 5.4 * s + 1.2, sd = R(), c = Math.cos(t), n = Math.sin(t), o = (u, v) => [x + u * c + v * n, z - u * n + v * c]; box(x, y, z, a, H, b, st, sd, t); roof(x, y + H, z, a + 1, a * 0.52, b + 0.9, sd < 0.6 ? 9 : 10, sd, t); let p = o(a * 0.2, -b * 0.28); box(p[0], y + H, p[1], 0.9, a * 0.52 + 1.1, 0.9, 3, sd, t); if (R() < 0.6) { p = o(a * 0.78, b * 0.16); box(p[0], y, p[1], a * 0.62, H * 0.66, b * 0.5, st, sd, t); roof(p[0], y + H * 0.66, p[1], a * 0.62 + 0.7, a * 0.30, b * 0.5 + 0.7, sd < 0.6 ? 9 : 10, sd, t); } };
  if (near[0] > 0.5) { const q = ih(i, j, 51); if (q < 0.17) { const n = 6 + fl(R() * 7), t0 = R() * PI; for (let e = 0; e < n; e++) { const u = (e - n / 2) * 17 + R() * 5, v = (e % 2 ? 1 : -1) * (12 + R() * 7); house(cx + Math.cos(t0) * u * 0.8 - Math.sin(t0) * v, cz + Math.sin(t0) * u * 0.8 + Math.cos(t0) * v, -t0 + (R() - 0.5) * 0.3 + (R() < 0.3 ? PI / 2 : 0), 0.9 + R() * 0.3, R() < 0.35 ? 0 : 6); }
      const h = land(cx, cz); if (h > 3 && at.r > 40 && R() < 0.7) { box(cx, h - 1, cz, 9, 8.5, 20, 0, 0.3, t0); roof(cx, h + 7.5, cz, 10, 6, 21, 10, 0.3, t0); const X = cx - Math.sin(t0) * -12.5, Z = cz + Math.cos(t0) * 12.5; box(X, h - 1, Z, 5.6, 19, 5.6, 0, 0.3, t0); C.push(X - x0, h + 18, Z - z0, 6.6, 12, 6.6, 1, 10, 0.3); } }
    else if (q < 0.27) { const x = cx + (R() - 0.5) * 60, z = cz + (R() - 0.5) * 60, h = land(x, z); if (h > 6 && at.r > 50) place(0, x, h - 0.4, z, 1.15, R() * 6.28); }
    else if (q < 0.45) { const x = cx + (R() - 0.5) * 50, z = cz + (R() - 0.5) * 50, t = R() * PI, h = land(x, z); if (h > 4 && at.r > 45) { house(x, z, t, 1); const X = x + Math.cos(t) * 21, Z = z - Math.sin(t) * 21, y = land(X, Z) - 1; box(X, y, Z, 10, 7, 18, 5, 0.7, t); roof(X, y + 7, Z, 11, 4.6, 19, 10, 0.7, t); if (R() < 0.6) { drum(X + 11, y, Z + 7, 5, 13, 4, 0.6); C.push(X + 11 - x0, y + 13, Z + 7 - z0, 5.2, 1.6, 5.2, 1, 4, 0.6); } } }
  }
  if (near[5] > 0.5 && ih(i, j, 52) < 0.10 || near[1] > 0.6 && ih(i, j, 53) < 0.10) { const x = cx + (R() - 0.5) * 70, z = cz + (R() - 0.5) * 70; if (land(x, z) < 70) house(x, z, R() * PI, 0.95, 5); }
  if (near[4] > 0.6 && ih(i, j, 54) < 0.34) { let b = null; for (let q = 0; q < 30; q++) { const x = x0 + R() * S, z = z0 + R() * S, h = land(x, z); if (h > 3 && h < 26 && (!b || h > b[1])) b = [x, h, z]; } if (b) place(1, b[0], b[1] - 0.8, b[2], 1.25, R() * 6.28); }
  // stone arches, to fly through
  if ((near[3] > 0.6 && ih(i, j, 55) < 0.42) || (near[4] > 0.6 && ih(i, j, 56) < 0.16)) { const sea = near[4] > near[3]; for (let q = 0; q < 24; q++) { const x = x0 + 20 + R() * 88, z = z0 + 20 + R() * 88, h = land(x, z), sl = slope(x, z, h); if (sea ? h < -1.5 && h > -12 : h > 2 && h < 26 && sl < 0.25) { const s = sea ? 1.0 + R() * 0.7 : 0.9 + R() * 1.0, t = R() * PI; place(sea ? 3 : 2, x, h - 1.5, z, s, t); G.push(x, Math.max(h, 0) + 9.5 * s - (sea ? Math.min(6, -h) * 0.4 : 0), z, 9 * s, t); break; } } }
  const f = (a) => new Float32Array(a), o = { k: 'cell', id, trees: f(T), boxes: f(B), roofs: f(F), drums: f(C), props: f(P), gates: new Float64Array(G), w: Float32Array.from(near) }; postMessage(o, ['trees', 'boxes', 'roofs', 'drums', 'props', 'gates'].map((k) => o[k].buffer));
}
/* grass and flowers for close to: 32 m squares */
function turf({ id, i, j }) {
  let seed = fl(ih(i, j, 78) * 2147483646) + 1; const R = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, x0 = i * 32, z0 = j * 32, T = [], A = [];
  places(x0 + 16, z0 + 16); if (at.w[2] > 0.95 || at.w[4] > 0.99) return postMessage({ k: 'turf', id, t: new Float32Array(0) });
  for (let b = 0; b < 30; b++) for (let a = 0; a < 30; a++) { const x = x0 + (a + R()) * 1.067, z = z0 + (b + R()) * 1.067, q = R(), d = R(), e = R(), h = land(x, z), w = at.w; if (h < 0.35 || at.r < 17) continue; let k = -1, c = R(), g = 0; while (g < 6 && (c -= w[g]) > 0) g++;
    if (g === 0) { const f = field(x, z); if (f.e < 3.4) k = q < 0.8 ? 0 : 3; else if (f.kind < 0.30) k = 1; else if (f.kind < 0.44) k = -1; else k = q < 0.90 ? 0 : 3; } else if (g === 1) k = q < 0.32 ? 0 : q < 0.55 ? 2 : q < 0.58 ? 3 : -1; else if (g === 3) k = q < 0.10 ? 4 : -1; else if (g === 4) k = h > 2.4 && q < 0.6 ? 0 : -1; else if (g === 5) k = h < 62 && q < 0.42 ? (q < 0.36 ? 0 : 3) : -1; else if (g === 6) k = q < 0.55 ? 0 : -1;
    if (k >= 0) T.push(x - x0, h, z - z0, k + d * 0.99, e, g === 6 ? 0.8 : g === 5 ? 0.6 : g === 1 ? 0.35 : 0); }
  const t = new Float32Array(T); postMessage({ k: 'turf', id, t }, [t.buffer]);
}
if (typeof self !== 'undefined' && typeof postMessage === 'function') self.onmessage = (e) => ({ tile, cell, turf })[e.data.k](e.data);
