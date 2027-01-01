// What feathers look like close to, painted once while the land is loading: a coat of
// small overlapping body feathers, the barbs of a flight feather, and for each kind a
// chart of its own colours with the soft, streaky edges that real markings have.
import { c, mix, ss } from './species.js';
const H = new Float32Array(4096); { let s = 90731; for (let i = 0; i < 4096; i++) { s = (s * 48271) % 2147483647; H[i] = s / 2147483647; } }
const h = (a, b = 0) => H[(a * 61 + b * 977 + 4096 * 64) & 4095], by = (v) => (v < 0 ? 0 : v > 1 ? 255 : v * 255);

// r: light and dark, g: where the tip of a feather shows, b and a: which way it slopes
export function coat(n = 512, cells = 8) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / n) * cells, v = (y / n) * cells, r0 = Math.floor(v); let t = 0.3, g = 0, sx = 0, sy = 0;
    // the ones in front lie over the ones behind, like tiles on a roof
    look: for (let r = r0 - 2; r <= r0; r++) { const rr = (r + cells) % cells, off = rr & 1 ? 0.5 : 0; for (let q = Math.floor(u - off) - 1; q <= Math.floor(u - off) + 1; q++) {
      const qq = (q + cells) % cells, id = rr * 31 + qq * 7, b = (v - r - 0.62 * (h(id, 1) - 0.5)) / 2.45; if (b < 0) continue; const a = (u - off - q - 0.5 - 0.40 * (h(id, 2) - 0.5) - (h(id, 3) - 0.5) * 0.55 * b) / 0.92, m = Math.abs(a); if (m > 1) continue;
      const barb = b * 46 + m * 13, k = Math.floor(barb), f = barb - k, fr = h(k + (a > 0 ? 400 : 0), id), bb = b + (fr - 0.5) * 0.055 + m * m * 0.03; if (bb > 0.60 && m > Math.sqrt(Math.max(0, 1 - ((bb - 0.60) / 0.40) ** 2.2))) continue;
      const tip = ss(0.72, 0.98, bb + m * 0.12); t = 0.5 + (h(id, 5) - 0.5) * 0.20 + (fr - 0.5) * 0.15 + (Math.abs(f - 0.5) - 0.25) * 0.10 + (b - 0.74) * 0.62 + 0.06 * tip - 0.10 * Math.exp(-m * 26) * (1 - tip); g = ss(0.76, 0.84, bb) * ss(1.0, 0.94, bb) * ss(0.30, 0.16, m - (bb - 0.84) * 1.2) * ss(0.25, 0.45, h(id, 8)); sx = a * 0.75 + (fr - 0.5) * 0.35; sy = (b - 0.62) * 1.1; break look; } }
    const i = (y * n + x) * 4; d[i] = by(t); d[i + 1] = by(g); d[i + 2] = by(0.5 + sx * 0.5); d[i + 3] = by(0.5 + sy * 0.5);
  }
  return d;
}
// across a flight feather, and along it for as long as you like. r: light and dark, g: slope, b: where the vane has come apart
export function vane(w = 128, n = 256) {
  const d = new Uint8Array(w * n * 4), N = 52;
  for (let y = 0; y < n; y++) for (let x = 0; x < w; x++) { const a = (x / (w - 1)) * 2 - 1, m = Math.abs(a), q = ((y / n) * N - m * 7 + N * 2) % N, k = Math.floor(q), f = q - k, fr = h(k, a > 0 ? 9 : 4), gap = fr > 0.955 ? ss(0.35, 0.8, m) * ss(0.5, 0.1, Math.abs(f - 0.5)) : 0, i = (y * w + x) * 4; d[i] = by(0.5 + (fr - 0.5) * 0.20 + (0.25 - Math.abs(f - 0.5)) * 0.16); d[i + 1] = by(0.5 + (f - 0.5) * 0.5); d[i + 2] = by(gap); d[i + 3] = 255; }
  return d;
}

/* a kind's colours: 128 wide, 256 high. 0-63 round the body from belly to back, face to tail;
   64 coverts from shoulder to wingtip, 80 secondaries, 96 primaries, 112 tail, each from root to tip */
const lin = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)), LUT = new Uint8Array(4097).map((_, i) => lin(i / 4096)), enc = (v) => LUT[v < 0 ? 0 : v > 1 ? 4096 : (v * 4096) | 0];
const soft = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, e = a * a * (3 - 2 * a), f = b * b * (3 - 2 * b); return (h(i, j + s) * (1 - e) + h(i + 1, j + s) * e) * (1 - f) + (h(i, j + 1 + s) * (1 - e) + h(i + 1, j + 1 + s) * e) * f; };
export function chart(sp) {
  const W = 128, N = 256, d = new Uint8Array(W * N * 4), z0 = sp.body[0][0], z1 = sp.body[sp.body.length - 1][0], put = (x, y, k) => { const i = (y * W + x) * 4, l = (k[0] * 0.3 + k[1] * 0.6 + k[2] * 0.1) * 0.14; k = [k[0] * 0.86 + l, k[1] * 0.86 + l, k[2] * 0.86 + l]; d[i] = enc(k[0]); d[i + 1] = enc(k[1]); d[i + 2] = enc(k[2]); d[i + 3] = 255; };
  for (let y = 0; y < N; y++) { const z = z0 + (z1 - z0) * (y / (N - 1)), head = ss(z0 + 0.34, z0 + 0.10, z); for (let x = 0; x < 64; x++) { const th = (x / 63) * Math.PI, n1 = soft(x * 0.75, z * 46, 11) - 0.5, n2 = soft(x * 0.42, z * 24, 37) - 0.5, n3 = soft(x * 1.5, z * 120, 71) - 0.5, e = 1 - 0.72 * head, q = sp.skin(z + (n1 * 0.030 + n3 * 0.012) * e, Math.sin(-Math.PI / 2 + th + (n2 * 0.24 + n3 * 0.05) * e));
      let k = c(q.c); const f = q.f || [0, 0, 0, 0]; if (f[2] > 0.02) { const b = Math.sin(z * 150 + n2 * 5 + Math.cos(th * 9) * 0.5); k = mix(k, k.map((v) => v * 0.22), f[2] * ss(0.35, 0.85, b + n3 * 0.5)); } const g = 1 + n2 * 0.16 * (sp.even ?? 1) + n3 * 0.07; put(x, y, [k[0] * g, k[1] * g, k[2] * g]); } }
  const pale = c('#c6b394');
  for (let y = 0; y < N; y++) { const t = y / (N - 1); for (let x = 0; x < 16; x++) { const u = x / 15, n1 = soft(x * 0.9, t * 40, 5) - 0.5, n3 = soft(x * 3, t * 150, 23) - 0.5, tt = Math.max(0, Math.min(1, t + n3 * 0.025));
      [[64, () => sp.cov(u * 2, tt)], [80, () => sp.sc(u, tt)], [96, () => sp.pri(u, tt)], [112, () => sp.tl(u, tt)]].forEach(([at, fn], i) => { const q = fn(), f = q.f || [0, 0, 0, 0]; let k = c(q.c); if (i && f[2] > 0.02) { const b = Math.sin(t * (i === 3 ? 40 : 46) + u * 5 + n1 * 1.5); k = mix(k, mix(k, pale, 0.5), f[2] * ss(0.25, 0.8, b) * (i === 3 ? 1 : 0.55)); } const g = 1 + n1 * 0.10 + n3 * 0.06; put(at + x, y, [k[0] * g, k[1] * g, k[2] * g]); }); } }
  return d;
}
