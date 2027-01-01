// The farm itself: the land, where words may go, and what a day brings. Nothing here
// touches the screen, so the bot in _src/farm plays by exactly these rules.
export const START = 'aehnt', HOME = 2;            // the five letters you begin with, two of each
const WAYS = 14;                                     // how many openings a farm should always keep
const TAU = Math.PI * 2, key = (x, y) => x + ',' + y;

/* ---- chance that always comes out the same for the same place ---- */
export function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 974634777) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
export function noise(x, y, s) { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(X, Y, s) * (1 - u) + hash(X + 1, Y, s) * u) * (1 - v) + (hash(X, Y + 1, s) * (1 - u) + hash(X + 1, Y + 1, s) * u) * v; }

/* ---- the land ---- */
// Streams run down the land and across it, far enough apart that the start is dry.
export const downStream = (k, y, s) => 11 + 34 * k + 2.6 * Math.sin(y * .13 + k * 2.1 + s) + 1.1 * Math.sin(y * .31 + k + s * 2);
export const crossStream = (k, x, s) => 12 + 34 * k + 2.4 * Math.sin(x * .12 + k * 1.7 + s * 3) + 1.0 * Math.sin(x * .29 + k * 3 + s);
export const WIDE = 1.02;
// How far out each letter starts to grow wild: the handy ones near, the rare ones a long way off.
export const OUT = { r: 0, s: 0, i: 0, l: 0, o: 0, d: 7, p: 7, c: 8, m: 8, u: 9, g: 12, b: 13, y: 13, w: 14, f: 15, k: 19, v: 20, j: 24, x: 25, z: 26, q: 28 };
const COMMON = 'eeeaaaiiooorrrnnnttttsssslllcduumpgh', FIRST = 'rslirsoilo', PATCH = 4;

export class Land {
  constructor(seed) {
    this.s = seed % 997; this.spots = new Map(); this.memo = new Map(); const a0 = hash(1, 2, this.s) * TAU;
    // ten patches round the start, six of them a short word away, so the first new letter is never far
    [...FIRST].forEach((c, i) => { for (let t = 0; t < 60; t++) { const n = (k) => hash(i * 7 + k, t, this.s), up = i % 2 ? 1 : -1, x = i < 6 ? [-3, 0, 3][(i + (this.s % 3)) % 3] + Math.round((n(1) - .5) * (1.4 + t * .1)) : Math.round((i % 4 < 2 ? -1 : 1) * (5 + n(1) * 2)), y = i < 6 ? up * (n(2) < .6 ? 2 : 3) : up * (1 + Math.round(n(2) * 4)); if (Math.abs(y) < 2 || this.look(x, y, '') || [...this.spots.keys()].some((k) => { const [X, Y] = k.split(','); return Math.abs(X - x) < 2 && Math.abs(Y - y) < 2; })) continue; this.spots.set(key(x, y), c); break; } });
  }
  water(x, y) { const k = Math.round((x - 11) / 34), j = Math.round((y - 12) / 34); return Math.abs(x - downStream(k, y, this.s)) < WIDE || Math.abs(y - crossStream(j, x, this.s)) < WIDE; }
  yard(x, y) { return x >= -10 && x <= -7 && y >= -7 && y <= -5; }       // the farmhouse
  tree(x, y) { return Math.hypot(x, y) > 6 && (noise(x / 5.5, y / 5.5, this.s + 7) > .72 ? hash(x, y, this.s + 3) < .55 : hash(x, y, this.s + 3) < .012); }
  // 'water', 'tree', 'yard', or a wild letter, or nothing
  at(x, y) { const k = key(x, y); let v = this.memo.get(k); if (v === undefined) { v = this.look(x, y, k); this.memo.set(k, v); } return v; }
  look(x, y, k) {
    if (this.spots.has(k)) return this.spots.get(k); if (this.water(x, y)) return 'water'; if (this.yard(x, y)) return 'yard'; if (this.tree(x, y)) return 'tree';
    const X = Math.floor(x / PATCH), Y = Math.floor(y / PATCH), r = (n) => hash(X, Y, this.s + n), d = Math.hypot(x, y); if (d < 7 || r(11) > .68 || x - X * PATCH !== Math.floor(r(12) * PATCH) || y - Y * PATCH !== Math.floor(r(13) * PATCH)) return '';
    const near = Object.keys(OUT).filter((c) => OUT[c] <= d && OUT[c] > d - 11); return r(15) < .78 && near.length ? near[Math.floor(r(14) * near.length)] : COMMON[Math.floor(r(14) * COMMON.length)];
  }
}
export const isLetter = (v) => v.length === 1;

/* ---- the farm ---- */
// Every word ripens one letter a day. Plant a new word across it and its ripe letters are yours.
export class Farm {
  constructor(seed = 1) { this.seed = seed; this.land = new Land(seed); this.day = 1; this.cells = new Map(); this.by = {}; this.words = []; this.sown = []; this.used = new Set(); this.tamed = [...START]; this.barn = {}; for (const c of START) this.barn[c] = HOME; }
  get stored() { let n = 0; for (const c in this.barn) n += this.barn[c]; return n; }
  cell(x, y) { return this.cells.get(key(x, y)); }
  wild(x, y) { if (this.cells.has(key(x, y))) return ''; const v = this.land.at(x, y); return isLetter(v) ? v : ''; }
  ripe(w) { return Math.min(w.w.length, this.day - w.since); }
  spots(w) { return [...w.w].map((c, i) => ({ x: w.x + (w.d ? 0 : i), y: w.y + (w.d ? i : 0), c, i })); }

  // Can this word go here? d is 0 for across and 1 for down.
  fit(w, x, y, d) {
    const dx = d ? 0 : 1, dy = d ? 1 : 0, n = w.length; if (this.cell(x - dx, y - dy) || this.cell(x + dx * n, y + dy * n)) return null; const need = {}, wild = [], cross = []; let fresh = 0, gives = 0;
    for (let i = 0; i < n; i++) {
      const X = x + dx * i, Y = y + dy * i, c = this.cell(X, Y); if (c) { const o = d ? c.h : c.v; if (c.c !== w[i] || (d ? c.v : c.h) !== undefined) return null; cross.push(o); gives += this.ripe(this.words[o]); continue; }
      const g = this.land.at(X, Y); if (g === 'tree' || g === 'yard' || g === 'water' && (i === 0 || i === n - 1)) return null; if (this.cell(X + dy, Y + dx) || this.cell(X - dy, Y - dx)) return null;
      if (isLetter(g)) { if (g !== w[i]) return null; wild.push([X, Y, g]); } else need[w[i]] = (need[w[i]] || 0) + 1; fresh++;
    }
    if (!fresh || this.words.length && !cross.length) return null; let short = ''; for (const c in need) if (need[c] > (this.barn[c] || 0)) short += c; return { w, x, y, d, need, wild, cross, short, gives };
  }
  // Every place a word could go (with all: also those that would hem the farm in, marked tight), best first: new letters, then the biggest gathering, then whatever leads towards a new letter.
  places(w, all = false) {
    if (!this.words.length) { const p = this.fit(w, -(w.length >> 1), 0, 0); return p ? [p] : []; } const out = [], seen = new Set();
    for (let i = 0; i < w.length; i++) for (const c of this.by[w[i]] || []) { const d = c.h === undefined ? 0 : c.v === undefined ? 1 : -1; if (d < 0) continue; const x = c.x - (d ? 0 : i), y = c.y - (d ? i : 0), id = x + ',' + y + ',' + d; if (seen.has(id)) continue; seen.add(id); const f = this.fit(w, x, y, d); if (f) out.push(f); }
    const goal = this.next()[0]; for (const p of out) { const ex = p.x + (p.d ? 0 : w.length - 1), ey = p.y + (p.d ? w.length - 1 : 0); p.fresh = p.wild.filter((q) => !this.tamed.includes(q[2])).length; p.gain = p.fresh * 30 + p.wild.length * 4 + p.gives * 2 - (goal ? 1.5 * Math.min(Math.hypot(p.x - goal.x, p.y - goal.y), Math.hypot(ex - goal.x, ey - goal.y)) : 0); }
    out.sort((a, b) => !!a.short - !!b.short || b.gain - a.gain); if (all) { for (const p of out) p.tight = !p.short && !this.leavesRoom(p); return out; } return out.filter((p, i) => p.short || i > 5 || this.leavesRoom(p));
  }
  // Could some three-letter word still cross here? Wild letters count as in the way, to be safe.
  way(x, y, d) { const dx = d ? 0 : 1, dy = d ? 1 : 0; for (let b = 0; b < 3; b++) { const X = x - dx * b, Y = y - dy * b; if (this.cell(X - dx, Y - dy) || this.cell(X + dx * 3, Y + dy * 3)) continue; let ok = true; for (let i = 0; i < 3 && ok; i++) { if (i === b) continue; const u = X + dx * i, v = Y + dy * i; if (this.land.at(u, v) !== '' || this.cell(u, v) || this.cell(u + dy, v + dx) || this.cell(u - dy, v - dx)) ok = false; } if (ok) return true; } return false; }
  // Short words can lock together so tightly that nothing could ever cross them. A word may not be planted where it would seal the farm in.
  leavesRoom(p) {
    if (!this.was || this.was.n !== this.words.length) this.was = { n: this.words.length, k: this.words.length ? this.ways(WAYS) : WAYS }; const put = [], over = []; for (let i = 0; i < p.w.length; i++) { const x = p.x + (p.d ? 0 : i), y = p.y + (p.d ? i : 0), c = this.cell(x, y), axis = p.d ? 'v' : 'h'; if (c) { c[axis] = -1; over.push(c); } else { const k = key(x, y); this.cells.set(k, { c: p.w[i], x, y, [axis]: -1 }); put.push(k); } }
    const n = this.ways(WAYS); for (const k of put) this.cells.delete(k); for (const c of over) delete c[p.d ? 'v' : 'h']; return n >= Math.max(2, Math.min(WAYS, this.was.k));
  }
  ways(want) { let n = 0; const all = [...this.cells.values()]; for (let i = all.length - 1; i >= 0 && n < want; i--) { const c = all[i], d = c.h === undefined ? 0 : c.v === undefined ? 1 : -1; if (d >= 0 && this.way(c.x, c.y, d)) n++; } return n; }
  // The wild letters still to tame, nearest to the farm first, one of each.
  next() {
    if (this.seen && this.seen.n === this.words.length) return this.seen.L; let a = -7, b = 7, c = -7, d = 7; for (const v of this.cells.values()) { a = Math.min(a, v.x - 12); b = Math.max(b, v.x + 12); c = Math.min(c, v.y - 12); d = Math.max(d, v.y + 12); } const best = {}, all = [...this.cells.values()];
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const q = this.wild(x, y); if (!q || this.tamed.includes(q)) continue; let m = all.length ? 1e9 : Math.hypot(x, y); for (const v of all) { const e = Math.hypot(v.x - x, v.y - y); if (e < m) m = e; } if (!best[q] || m < best[q].far) best[q] = { c: q, x, y, far: m }; }
    this.seen = { n: this.words.length, L: Object.values(best).sort((p, q) => p.far - q.far) }; return this.seen.L;
  }
  add(c, n = 1) { this.barn[c] = (this.barn[c] || 0) + n; }
  lay(id) { const w = this.words[id]; for (const { x, y, c } of this.spots(w)) { let q = this.cell(x, y); if (!q) { this.cells.set(key(x, y), q = { c, x, y, day: w.day }); (this.by[c] ||= []).push(q); } if (w.d) q.v = id; else q.h = id; } this.used.add(w.w); }
  // Take a word's ripe letters; it starts ripening again from the beginning.
  gather(id) { const w = this.words[id], got = this.spots(w).slice(0, this.ripe(w)); for (const q of got) this.add(q.c); w.since = this.day; return got; }
  ripest() { let b = -1, m = 0; this.words.forEach((w, i) => { const r = this.ripe(w); if (r > m) { m = r; b = i; } }); return b; }
  plant(p) {
    for (const c in p.need) this.barn[c] -= p.need[c]; const got = p.cross.flatMap((id) => this.gather(id)), won = []; this.words.push({ w: p.w, x: p.x, y: p.y, d: p.d, day: this.day, since: this.day }); this.lay(this.words.length - 1);
    for (const [x, y, c] of p.wild) { const fresh = !this.tamed.includes(c); if (fresh) this.tamed.push(c); this.add(c, fresh ? 2 : 1); won.push({ x, y, c, fresh }); } return { got, won };
  }
  // A day spent only gathering: the wind also seeds a letter close by, so the farm can always grow.
  rest(id) { const got = this.gather(id), sown = this.sow(); return { got, sown }; }
  sow() {
    const reach = Math.max(8, ...[...this.cells.values()].map((v) => Math.hypot(v.x, v.y))), can = Object.keys(OUT).filter((c) => !this.tamed.includes(c) && OUT[c] <= reach), L = can.length ? can : [...COMMON], r = (n) => hash(this.day, n, this.land.s + 50), all = [...this.cells.values()];
    for (let t = 0; t < 300; t++) { const v = all[Math.floor(r(t * 3) * all.length)], far = 2 + Math.floor(r(t * 3 + 1) * (2 + t / 40)), side = r(t * 3 + 2) < .5 ? -far : far, x = v.x + (v.v === undefined ? 0 : side), y = v.y + (v.v === undefined ? side : 0); if (v.h !== undefined && v.v !== undefined || this.land.at(x, y) !== '') continue; let clear = true; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (this.cell(x + i, y + j) || this.wild(x + i, y + j)) clear = false; if (!clear) continue; const q = { x, y, c: L[Math.floor(r(t + 999) * L.length)] }; this.sown.push(q); this.seed1(q); this.seen = null; return q; } return null;
  }
  seed1(q) { this.land.spots.set(key(q.x, q.y), q.c); this.land.memo.set(key(q.x, q.y), q.c); }
  sleep() { this.day++; }

  save() { return JSON.stringify({ v: 1, seed: this.seed, day: this.day, barn: this.barn, tamed: this.tamed.join(''), sown: this.sown, words: this.words.map((w) => [w.w, w.x, w.y, w.d, w.day, w.since]) }); }
  static load(t) { const o = JSON.parse(t); if (o.v !== 1) return null; const f = new Farm(o.seed); f.day = o.day; f.barn = o.barn; f.tamed = [...o.tamed]; (o.sown || []).forEach((q) => { f.sown.push(q); f.seed1(q); }); o.words.forEach(([w, x, y, d, day, since], id) => { f.words.push({ w, x, y, d, day, since }); f.lay(id); }); return f; }
}
