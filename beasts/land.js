// The painted land: one long line of ground, made a stretch at a time as the
// scroll unrolls. y goes down the page, so a hill is a small number.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2;
export const DX = 8, X0 = -4000, GRASS = 0, ROCK = 1, SAND = 2, SNOW = 3, DRUM = 4, METRE = 40;
export const rng = (s) => { s = (s >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const ease = (t) => t * t * (3 - 2 * t);

export const PLACES = {
  hills: { name: 'Soft Hills', hue: 0 }, lake: { name: 'Heron Lake', hue: 1 }, steps: { name: 'Stone Steps', hue: 2 }, gorge: { name: 'Cloud Gorge', hue: 3 },
  snow: { name: 'Paper Snow', hue: 4 }, drums: { name: 'Drum Valley', hue: 5 }, sea: { name: 'The Long Sea', hue: 6 }, peaks: { name: 'Windy Peaks', hue: 7 },
};
const FIRST = ['hills', 'lake', 'steps', 'gorge', 'snow', 'drums', 'sea', 'peaks'];

export class Land {
  constructor(seed = 1) {
    this.r = rng(seed); this.H = []; this.W = []; this.C = []; this.K = []; this.y = 0; this.regions = []; this.things = []; this.props = []; this.bridges = []; this.n = 0; this.hit = { y: 0, m: 0, k: 0, b: null };
    for (let x = X0; x < 700; x += DX) this.put(Math.sin(x / 340) * 5 * clamp(Math.abs(x) / 500 - 0.6, 0, 1), GRASS);
    this.regions.push({ id: 'hills', x0: X0, x1: 700, n: 0 }); this.y = this.H[this.H.length - 1];
  }
  get end() { return X0 + this.H.length * DX; }
  put(y, k, w = NaN, c = NaN) { this.H.push(y); this.K.push(k); this.W.push(w); this.C.push(c); this.y = y; }
  // a smooth run from here to a new height
  run(len, to, k, bump = 0, w, c) { const y0 = this.y, n = Math.max(1, Math.round(len / DX)), p = this.r() * 9; for (let i = 1; i <= n; i++) { const t = i / n, e = Math.sin(t * Math.PI); this.put(y0 + (to - y0) * ease(t) + e * bump * (Math.sin(i * 0.21 + p) * 0.6 + Math.sin(i * 0.083 + p * 2) * 0.9), k, w, c); } }
  flat(len, k, bump = 0, w, c) { this.run(len, this.y, k, bump, w, c); }

  to(x) { while (this.end < x) { const id = this.n < FIRST.length ? FIRST[this.n] : this.next(); const r = { id, x0: this.end, n: this.n, hard: clamp(this.n / 12, 0, 1.6) }; this.n++; this.regions.push(r); this['_' + id](r.hard, r); r.x1 = this.end; this.last = id; this.dress(r); } }
  next() { const ids = Object.keys(PLACES).filter((i) => i !== this.last && i !== this.last2); this.last2 = this.last; return ids[(this.r() * ids.length) | 0]; }
  region(x) { for (let i = this.regions.length - 1; i >= 0; i--) if (x >= this.regions[i].x0) return this.regions[i]; return this.regions[0]; }

  _hills(h) { const R = this.r; for (let i = 0; i < 4; i++) { const up = 50 + R() * 90 + h * 50; this.run(330 + R() * 260, this.y - up, GRASS, 3); if (R() < 0.5) this.flat(90 + R() * 120, GRASS, 2); this.run(300 + R() * 300, this.y + up * (0.7 + R() * 0.5), GRASS, 3); } this.flat(160, GRASS); }
  _lake(h) {
    const R = this.r; for (let i = 0; i < 2; i++) {
      this.flat(140, SAND, 1); const lvl = this.y + 16, deep = 130 + R() * 90 + h * 60, wide = 820 + R() * 300 + h * 700; this.water(wide, lvl, deep); this.run(160, lvl - 26 - R() * 30, SAND, 1); if (!i) { this.run(240, this.y - 40, GRASS, 2); this.run(260, this.y + 40, GRASS, 2); }
    }
  }
  water(wide, lvl, deep) { const n = Math.round(wide / DX), y0 = this.y, p = this.r() * 9; for (let i = 1; i <= n; i++) { const t = i / n, e = Math.min(1, Math.min(t, 1 - t) * wide / 230); const d = (lvl - 16) + (deep + 16) * ease(e) + Math.sin(i * 0.1 + p) * 9 * e; this.put(t < 0.1 ? Math.max(y0, d) : d, SAND, lvl); } }
  _steps(h) {
    const R = this.r; for (let i = 0; i < 2; i++) { const n = 4 + ((R() * 3) | 0); for (let j = 0; j < n; j++) { this.flat(150 + R() * 190, ROCK, 1.2); this.put(this.y - (34 + R() * 46 + h * 46 + (j === n - 1 ? 22 : 0)), ROCK); } this.flat(240, ROCK, 1.2); if (R() < 0.6) { for (let j = 0; j < 3; j++) { this.put(this.y + 50 + R() * 50, ROCK); this.flat(130 + R() * 120, ROCK, 1); } } this.run(360 + R() * 200, this.y + 150 + R() * 70, GRASS, 4); this.flat(150, GRASS, 2); }
  }
  gap(wide, lvl, deep = 420) { const y0 = this.y; this.put(y0 + deep, ROCK, NaN, lvl); for (let x = 0; x < wide - DX * 2; x += DX) this.put(y0 + deep, ROCK, NaN, lvl); }
  _gorge(h, r) {
    const R = this.r; this.flat(160, ROCK, 1); const lvl = this.y + 130; r.lvl = lvl; const n = 6 + Math.round(h * 2);
    for (let i = 0; i < n; i++) { const top = clamp(this.y + (R() - 0.5) * 90, lvl - 210, lvl - 90); this.gap(150 + R() * 150 + h * 170 + i * 14, lvl); this.put(top, ROCK, NaN); this.flat(190 + R() * 200, ROCK, 1.5); }
    this.run(260, this.y - 10, GRASS, 2);
  }
  _snow(h) {
    const R = this.r; this.run(300, this.y - 60, SNOW, 2); for (let i = 0; i < 3; i++) { const up = 110 + R() * 70 + h * 60; this.run(420 + R() * 120, this.y - up, SNOW, 2); this.flat(120, SNOW, 1); this.run(560 + R() * 260, this.y + up * 1.15, SNOW, 2); if (R() < 0.75) { this.run(120, this.y - 34, SNOW); this.put(this.y + 46, SNOW); } this.flat(170, SNOW, 1); }
  }
  _drums(h) {
    const R = this.r; this.flat(160, GRASS, 2); for (let i = 0; i < 6; i++) { const base = this.y, w = 130 + R() * 60; this.put(base - 30 - R() * 24, DRUM); const top = this.y; for (let x = 0; x < w; x += DX) this.put(top, DRUM); this.props.push({ t: 'drum', x: this.end - w / 2, y: top, w: w + DX, h: base - top, s: R() }); if (i % 2) { this.put(base - 70 - R() * 60 - h * 50, ROCK); this.flat(170 + R() * 120, ROCK, 1); } else { this.put(base + 10, GRASS); this.flat(170 + R() * 160, GRASS, 2); } if (this.y < base - 120) this.run(260, this.y + 130, GRASS, 2); }
    this.run(300, this.y + 60, GRASS, 2);
  }
  _sea(h) { const R = this.r; this.flat(160, SAND, 1); const lvl = this.y + 18; this.water(1500 + h * 700, lvl, 250); this.flat(0, SAND); this.run(90, lvl - 24, ROCK, 1); this.flat(200, ROCK, 2); this.run(70, lvl - 10, SAND); this.water(1400 + R() * 500 + h * 700, lvl, 300); this.run(200, lvl - 50, SAND, 1); }
  _peaks(h, r) {
    const R = this.r; r.wind = true; this.flat(120, GRASS, 1); for (let i = 0; i < 3; i++) { const up = 210 + R() * 90 + h * 80; this.run(470 + R() * 90, this.y - up, ROCK, 4); this.flat(150, ROCK, 1); const lvl = this.y + 190; this.gap(210 + R() * 120 + h * 120, lvl); this.put(this.y - 420 + 30, ROCK, NaN); this.flat(120, ROCK, 1); this.run(520 + R() * 150, this.y + up * 0.9, GRASS, 4); this.flat(130, GRASS, 1); }
  }

  /* ink to find, and paints that change what your brush can do */
  dress(r) {
    const R = this.r, hard = r.hard; let x = r.x0 + 180, side = 0; const gap = 330 + hard * 120;
    while (x < r.x1 - 60) { const i = this.i(x), w = this.W[i], c = this.C[i], g = this.H[i]; let y; if (w === w) y = R() < 0.55 ? w - 50 - R() * 50 : Math.min(g - 40, w + 46 + R() * 50); else if (c === c) y = c - 150 - R() * 90; else y = g - (R() < 0.62 ? 46 + R() * 26 : 150 + R() * 110); this.things.push({ t: 'ink', x, y, r: 15, big: R() < 0.14, p: R() * 9 }); if (R() < 0.3) { for (let k = 1; k < 3; k++) { const xx = x + k * 58, j = this.i(xx); this.things.push({ t: 'ink', x: xx, y: Math.min(y - Math.sin(k * 1.1) * 18, (this.H[j] || 1e9) - 40), r: 15, p: R() * 9 }); } } x += gap * (0.6 + R() * 0.9); }
    if (r.n > 0) { const kinds = ['red', 'blue', 'gold']; const k = r.n <= 3 ? ['blue', 'gold', 'red'][r.n - 1] : kinds[(R() * 3) | 0]; for (let t = 0; t < 20; t++) { const px = r.x0 + (0.05 + 0.25 * R()) * (r.x1 - r.x0), i = this.i(px); if (this.W[i] === this.W[i] || this.C[i] === this.C[i] || this.K[i] === DRUM) continue; this.things.push({ t: k, x: px, y: this.H[i] - 62, r: 21, p: R() * 9 }); break; } }
    this.things.sort((a, b) => a.x - b.x);
  }

  i(x) { return clamp(((x - X0) / DX) | 0, 0, this.H.length - 2); }
  // the ground under a point: the land itself, or a bridge that is not above your head
  at(x, y = -1e9) {
    const H = this.H, f = (x - X0) / DX, i = clamp(Math.floor(f), 0, H.length - 2), t = clamp(f - i, 0, 1), o = this.hit; o.y = H[i] + (H[i + 1] - H[i]) * t; o.m = (H[i + 1] - H[i]) / DX; o.k = this.K[i]; o.b = null;
    for (const b of this.bridges) { if (x < b.x0 || x > b.x1) continue; const p = b.p; for (let j = 1; j < p.length; j++) { const a = p[j - 1], c = p[j], l = a[0] < c[0] ? a : c, q = l === a ? c : a; if (x < l[0] || x > q[0] || q[0] - l[0] < 0.01) continue; const k = (x - l[0]) / (q[0] - l[0]), yy = l[1] + (q[1] - l[1]) * k; if (yy < o.y && yy >= y) { o.y = yy; o.m = clamp((q[1] - l[1]) / (q[0] - l[0]), -3, 3); o.k = ROCK; o.b = b; } } }
    return o;
  }
  height(x) { const H = this.H, f = (x - X0) / DX, i = clamp(Math.floor(f), 0, H.length - 2), t = clamp(f - i, 0, 1); return H[i] + (H[i + 1] - H[i]) * t; }
  water_(x) { return this.W[this.i(x)]; }
  cloud(x) { return this.C[this.i(x)]; }
  wave(x, t) { return Math.sin(x * 0.014 + t * 1.5) * 4 + Math.sin(x * 0.031 - t * 2.1) * 2; }
  // forget what has been rolled up
  trim(x) { this.bridges = this.bridges.filter((b) => b.x1 > x); let k = 0; while (k < this.things.length && this.things[k].x < x) k++; if (k > 40) this.things.splice(0, k); k = 0; while (k < this.props.length && this.props[k].x < x - 800) k++; if (k > 40) this.props.splice(0, k); }
}
