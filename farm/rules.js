// The farm itself: the land, where words may go, and what a day brings. Nothing here
// touches the screen, so the bot in _src/farm plays by exactly these rules.
export const START = 'aehnt', HOME = 3;              // the five letters you begin with, three of each
const WAYS = 14;                                     // how many openings a farm should always keep
export const ROOM = 16, MOST = 6;                    // what the barn holds at first; how many any-letter seeds you can keep
export const LONG = 7, FIELD = 4, THREE = 3;         // what earns a seed: a long word, a closed field, three words crossed at once
const TAU = Math.PI * 2, key = (x, y) => x + ',' + y;

/* ---- chance that always comes out the same for the same place ---- */
export function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 974634777) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
export function noise(x, y, s) { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(X, Y, s) * (1 - u) + hash(X + 1, Y, s) * u) * (1 - v) + (hash(X, Y + 1, s) * (1 - u) + hash(X + 1, Y + 1, s) * u) * v; }

/* ---- the land ---- */
// Streams run down the land and across it, far enough apart that the start is dry.
export const downStream = (k, y, s) => 11 + 34 * k + 2.6 * Math.sin(y * .13 + k * 2.1 + s) + 1.1 * Math.sin(y * .31 + k + s * 2);
export const crossStream = (k, x, s) => 12 + 34 * k + 2.4 * Math.sin(x * .12 + k * 1.7 + s * 3) + 1.0 * Math.sin(x * .29 + k * 3 + s);
const WIDE = 1.02;
// Five kinds of country. Home is meadow; the other four lie around it, and mix for ever beyond.
export const MEADOW = 0, VALLEY = 1, LAKES = 2, SNOW = 3, WOODS = 4, NEAR = 15;
// How far out each letter starts to grow wild: the handy ones near, the rare ones a long way off.
export const OUT = { r: 0, s: 0, i: 0, l: 0, o: 0, d: 7, p: 7, c: 8, m: 8, u: 9, g: 12, b: 13, y: 13, w: 14, f: 15, k: 19, v: 20, j: 24, x: 25, z: 26, q: 28 };
const COMMON = 'eeeaaaiiooorrrnnnttttsssslllcduumpgh', FIRST = 'rslirsoilo', PATCH = 4;
const PAIRS = ['th', 'st', 'er', 'in', 'an', 'ea', 'ar', 'on', 'le', 'oo', 'ee', 'll', 'ch', 'sh', 'nd', 'ng', 'ou', 'pl', 'gr', 'br', 'ow', 'ck', 'wh', 'fl', 'ly', 'kn', 'ev', 'ox', 'ju', 'qu', 'zz'];

export class Land {
  constructor(seed) {
    this.s = seed % 997; this.spots = new Map(); this.memo = new Map(); this.kinds = new Map(); this.deep = new Map(); this.turn = Math.floor(hash(8, 3, this.s) * 6);
    // ten patches round the start, six of them a short word away, so the first new letter is never far
    [...FIRST].forEach((c, i) => { for (let t = 0; t < 60; t++) { const n = (k) => hash(i * 7 + k, t, this.s), up = i % 2 ? 1 : -1, x = i < 6 ? [-3, 0, 3][(i + (this.s % 3)) % 3] + Math.round((n(1) - .5) * (1.4 + t * .1)) : Math.round((i % 4 < 2 ? -1 : 1) * (5 + n(1) * 2)), y = i < 6 ? up * (n(2) < .6 ? 2 : 3) : up * (1 + Math.round(n(2) * 4)); if (Math.abs(y) < 2 || this.look(x, y, '') || [...this.spots.keys()].some((k) => { const [X, Y] = k.split(','); return Math.abs(X - x) < 2 && Math.abs(Y - y) < 2; })) continue; this.spots.set(key(x, y), c); break; } });
  }
  // Which country a place is in. The borders wander.
  country(x, y) { const X = x + (noise(x / 8, y / 8, this.s + 60) - .5) * 11, Y = y + (noise(x / 8 + 50, y / 8, this.s + 61) - .5) * 11, d = Math.hypot(X, Y); if (d < NEAR) return MEADOW; const ring = Math.floor((d - NEAR) / 34), n = 6 + ring * 4, a = (Math.atan2(Y, X) / TAU + 1 + ring * .137) % 1, i = Math.floor(a * n); return ring ? Math.floor(hash(i, ring, this.s + 70) * 5) : [VALLEY, LAKES, MEADOW, SNOW, WOODS, MEADOW][(i + this.turn) % 6]; }
  kind(x, y) { const k = key(x, y); let v = this.kinds.get(k); if (v === undefined) this.kinds.set(k, v = this.country(x, y)); return v; }
  // How much of the ground around a place is lake country, from nought to one, without any steps.
  lakes(x, y) { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, m = (i, j) => { const k = key(i, j); let n = this.deep.get(k); if (n === undefined) { n = 0; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) if (this.kind(i + a, j + b) === LAKES) n += .04; this.deep.set(k, n); } return n; }; return (m(X, Y) * (1 - u) + m(X + 1, Y) * u) * (1 - v) + (m(X, Y + 1) * (1 - u) + m(X + 1, Y + 1) * u) * v; }
  // How far inside the water a place is, in cells. Above nought is wet.
  field(x, y) {
    const k = Math.round((x - 11) / 34), j = Math.round((y - 12) / 34); let f = WIDE - Math.min(Math.abs(x - downStream(k, y, this.s)), Math.abs(y - crossStream(j, x, this.s)));
    if (Math.hypot(x, y) > NEAR - 6) { const l = this.lakes(x, y); if (l > .3) f = Math.max(f, (noise(x / 4.6, y / 4.6, this.s + 80) - .55) * 5 - Math.max(0, .96 - l) * 5.5 - Math.max(0, 8 - Math.hypot(x + 10.5, y + 7)) * 1.2); } return f;
  }
  water(x, y) { return this.field(x, y) > 0; }
  yard(x, y) { return x >= -14 && x <= -7 && y >= -9 && y <= -5; }      // the farmhouse, with room to grow
  tree(x, y) { if (Math.hypot(x, y) <= 6) return false; const k = this.kind(x, y), h = hash(x, y, this.s + 3), n = noise(x / 5.5, y / 5.5, this.s + 7); return k === WOODS ? n > .6 ? h < .5 : h < .045 : k === VALLEY ? h < .05 : k === SNOW ? n > .7 ? h < .45 : h < .03 : n > .72 ? h < .55 : h < .012; }
  // 'water', 'tree', 'yard', or a wild letter, or nothing
  at(x, y) { const k = key(x, y); let v = this.memo.get(k); if (v === undefined) { v = this.look(x, y, k); this.memo.set(k, v); } return v; }
  look(x, y, k) {
    if (this.spots.has(k)) return this.spots.get(k); if (this.water(x, y)) return 'water'; if (this.yard(x, y)) return 'yard'; if (this.tree(x, y)) return 'tree';
    const X = Math.floor(x / PATCH), Y = Math.floor(y / PATCH), r = (n) => hash(X, Y, this.s + n), d = Math.hypot(x, y), pair = this.kind(x, y) === WOODS; if (d < 7 || r(11) > .68 || y - Y * PATCH !== Math.floor(r(13) * PATCH)) return ''; const i = x - X * PATCH - Math.floor(r(12) * (pair ? PATCH - 1 : PATCH)); if (i !== 0 && !(pair && i === 1) || this.field(x, y) > -.45) return '';
    // in the woods letters grow two by two
    if (pair) { const L = PAIRS.filter((p) => [...p].every((c) => (OUT[c] || 0) <= d)); return L[Math.floor(r(14) * L.length)][i]; }
    const near = Object.keys(OUT).filter((c) => OUT[c] <= d && OUT[c] > d - 11); return r(15) < .78 && near.length ? near[Math.floor(r(14) * near.length)] : COMMON[Math.floor(r(14) * COMMON.length)];
  }
}
export const isLetter = (v) => v.length === 1;
const on = (c, n) => String.fromCharCode(97 + (c.charCodeAt(0) - 97 + n) % 26);

/* ---- the farm ---- */
// How many of each letter it is worth keeping, compared with the others.
const WORTH = { e: 3, a: 2.3, i: 2, o: 2, t: 2, s: 2, r: 2, n: 1.9, l: 1.6, d: 1.4, u: 1.3, c: 1.2, m: 1.2, p: 1.2, h: 1.1, g: 1, b: 1, y: 1, w: 1, f: 1, k: .9, v: .9, j: .6, x: .6, z: .6, q: .6 };
// Every word ripens one letter a day. Plant a new word across it and its ripe letters are yours.
export class Farm {
  constructor(seed = 1) { this.seed = seed; this.land = new Land(seed); this.day = 1; this.cells = new Map(); this.by = {}; this.words = []; this.sown = []; this.used = new Set(); this.tamed = [...START]; this.barn = {}; for (const c of START) this.barn[c] = HOME; this.any = 0; this.fields = 0; this.plots = []; this.shut = new Set(); this.been = new Set([MEADOW]); this.wish = null; this.granted = 0; this.total = 0; this.best = 0; }
  get room() { return ROOM + this.fields; }
  get stored() { let n = 0; for (const c in this.barn) n += this.barn[c]; return n; }
  cell(x, y) { return this.cells.get(key(x, y)); }
  // The wild letter at a place. In the warm valley each one turns into the next every day.
  wild(x, y) { if (this.cells.has(key(x, y))) return ''; const v = this.land.at(x, y); return !isLetter(v) ? '' : this.land.kind(x, y) === VALLEY ? on(v, this.day) : v; }
  // Under snow you can't tell what it is until you have planted close by.
  hidden(x, y) { if (this.land.kind(x, y) !== SNOW) return false; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) if (this.cell(x + i, y + j)) return false; return true; }
  ripe(w) { return Math.min(w.w.length, this.day - w.since); }
  spots(w) { return [...w.w].map((c, i) => ({ x: w.x + (w.d ? 0 : i), y: w.y + (w.d ? i : 0), c, i })); }

  // Can this word go here? d is 0 for across and 1 for down.
  fit(w, x, y, d) {
    const dx = d ? 0 : 1, dy = d ? 1 : 0, n = w.length; if (this.cell(x - dx, y - dy) || this.cell(x + dx * n, y + dy * n)) return null; const need = {}, wild = [], cross = []; let fresh = 0, gives = 0, wet = 0;
    for (let i = 0; i < n; i++) {
      const X = x + dx * i, Y = y + dy * i, c = this.cell(X, Y); if (c) { const o = d ? c.h : c.v; if (c.c !== w[i] || (d ? c.v : c.h) !== undefined) return null; cross.push(o); gives += this.ripe(this.words[o]); continue; }
      const g = this.land.at(X, Y); if (g === 'tree' || g === 'yard' || g === 'water' && (i === 0 || i === n - 1)) return null; if (this.cell(X + dy, Y + dx) || this.cell(X - dy, Y - dx)) return null; if (g === 'water') wet++;
      if (isLetter(g)) { const q = this.wild(X, Y); if (q !== w[i] || this.hidden(X, Y)) return null; wild.push([X, Y, q]); } else need[w[i]] = (need[w[i]] || 0) + 1; fresh++;
    }
    if (!fresh || this.words.length && !cross.length) return null;
    // letters you are out of can come from an any-letter seed, but only letters you have already won
    let short = '', any = 0, lock = ''; for (const c in need) { const k = need[c] - (this.barn[c] || 0); if (k > 0) { if (!this.tamed.includes(c)) lock += c; any += k; short += c; } } if (!lock && any <= this.any) short = ''; else any = 0; return { w, x, y, d, need, wild, cross, short, lock, any, gives, wet };
  }
  // Every place a word could go (with all: also those that would hem the farm in), best first: new letters, then the biggest gathering, then whatever leads towards a new letter.
  places(w, all = false) {
    if (!this.words.length) { const p = this.fit(w, -(w.length >> 1), 0, 0); return p ? [p] : []; } const out = [], seen = new Set();
    for (let i = 0; i < w.length; i++) for (const c of this.by[w[i]] || []) { const d = c.h === undefined ? 0 : c.v === undefined ? 1 : -1; if (d < 0) continue; const x = c.x - (d ? 0 : i), y = c.y - (d ? i : 0), id = x + ',' + y + ',' + d; if (seen.has(id)) continue; seen.add(id); const f = this.fit(w, x, y, d); if (f) out.push(f); }
    const goal = this.next()[0]; for (const p of out) { const ex = p.x + (p.d ? 0 : w.length - 1), ey = p.y + (p.d ? w.length - 1 : 0); p.fresh = p.wild.filter((q) => !this.tamed.includes(q[2])).length; p.gain = p.fresh * 30 + p.wild.length * 4 + p.gives * 2 - p.any * 4 + (p.cross.length >= THREE ? 8 : 0) - (goal ? 1.5 * Math.min(Math.hypot(p.x - goal.x, p.y - goal.y), Math.hypot(ex - goal.x, ey - goal.y)) : 0); }
    out.sort((a, b) => !!a.short - !!b.short || b.gain - a.gain); if (all) return out; return out.filter((p, i) => p.short || i > 5 || this.leavesRoom(p));
  }
  // Could some three-letter word still cross here? Wild letters count as in the way, to be safe.
  way(x, y, d) { const dx = d ? 0 : 1, dy = d ? 1 : 0; for (let b = 0; b < 3; b++) { const X = x - dx * b, Y = y - dy * b; if (this.cell(X - dx, Y - dy) || this.cell(X + dx * 3, Y + dy * 3)) continue; let ok = true; for (let i = 0; i < 3 && ok; i++) { if (i === b) continue; const u = X + dx * i, v = Y + dy * i; if (this.land.at(u, v) !== '' || this.cell(u, v) || this.cell(u + dy, v + dx) || this.cell(u - dy, v - dx)) ok = false; } if (ok) return true; } return false; }
  // Short words can lock together so tightly that nothing could ever cross them. A word may not be planted where it would seal the farm in.
  leavesRoom(p) { if (!this.words.length) return true;
    if (!this.was || this.was.n !== this.words.length) this.was = { n: this.words.length, k: this.words.length ? this.ways(WAYS) : WAYS }; const put = [], over = [], axis = p.d ? 'v' : 'h'; for (let i = 0; i < p.w.length; i++) { const x = p.x + (p.d ? 0 : i), y = p.y + (p.d ? i : 0), c = this.cell(x, y); if (c) { c[axis] = -1; over.push(c); } else { const k = key(x, y); this.cells.set(k, { c: p.w[i], x, y, [axis]: -1 }); put.push(k); } }
    const n = this.ways(WAYS); for (const k of put) this.cells.delete(k); for (const c of over) delete c[axis]; return n >= Math.max(2, Math.min(WAYS, this.was.k));
  }
  ways(want) { let n = 0; const all = [...this.cells.values()]; for (let i = all.length - 1; i >= 0 && n < want; i--) { const c = all[i], d = c.h === undefined ? 0 : c.v === undefined ? 1 : -1; if (d >= 0 && this.way(c.x, c.y, d)) n++; } return n; }
  box(m) { let a = 0, b = 0, c = 0, d = 0; for (const v of this.cells.values()) { if (v.x < a) a = v.x; if (v.x > b) b = v.x; if (v.y < c) c = v.y; if (v.y > d) d = v.y; } return [a - m, b + m, c - m, d + m]; }
  // The wild letters still to win, nearest to the farm first, one of each.
  next() {
    const now = this.words.length + ',' + this.day + ',' + this.sown.length; if (this.seen && this.seen.now === now) return this.seen.L; const R = 13, [a, b, c, d] = this.box(R), w = b - a + 1, h = d - c + 1, from = new Int32Array(w * h).fill(-1), q = []; for (const v of this.cells.size ? this.cells.values() : [{ x: 0, y: 0 }]) { const i = (v.y - c) * w + v.x - a; from[i] = i; q.push(i); }
    const best = {}; for (let n = 0; n < q.length; n++) { const i = q[n], x = i % w, y = (i - x) / w, s = from[i], sx = s % w, far = Math.hypot(x - sx, y - (s - sx) / w); if (far > R) continue; const c2 = this.wild(x + a, y + c); if (c2 && !this.tamed.includes(c2) && (!best[c2] || far < best[c2].far) && !this.hidden(x + a, y + c)) best[c2] = { c: c2, x: x + a, y: y + c, far }; if (x > 0 && from[i - 1] < 0) { from[i - 1] = s; q.push(i - 1); } if (x < w - 1 && from[i + 1] < 0) { from[i + 1] = s; q.push(i + 1); } if (y > 0 && from[i - w] < 0) { from[i - w] = s; q.push(i - w); } if (y < h - 1 && from[i + w] < 0) { from[i + w] = s; q.push(i + w); } }
    this.seen = { now, L: Object.values(best).sort((p, r) => p.far - r.far) }; return this.seen.L;
  }
  // Put a letter in the barn. When the barn is full, it makes room by letting go of whatever there is too much of.
  add(c) {
    const B = this.barn; this.total++; if (this.stored < this.room) { B[c] = (B[c] || 0) + 1; return true; } let m = '', most = 0; for (const k in B) { const v = B[k] / WORTH[k]; if (v > most) { most = v; m = k; } } if (m === c || ((B[c] || 0) + 1) / WORTH[c] >= most) return false; B[m]--; B[c] = (B[c] || 0) + 1; return true;
  }
  lay(id) { const w = this.words[id]; for (const { x, y, c } of this.spots(w)) { let q = this.cell(x, y); if (!q) { this.cells.set(key(x, y), q = { c, x, y, day: w.day }); (this.by[c] ||= []).push(q); } if (w.d) q.v = id; else q.h = id; } this.used.add(w.w); }
  // Take a word's ripe letters; it starts ripening again from the beginning.
  gather(id) { const w = this.words[id], got = this.spots(w).slice(0, this.ripe(w)).map((q) => ({ ...q, kept: this.add(q.c) })); w.since = this.day; return got; }
  ripest() { let b = -1, m = 0; this.words.forEach((w, i) => { const r = this.ripe(w); if (r > m) { m = r; b = i; } }); return b; }
  win(c) { const fresh = !this.tamed.includes(c); if (fresh) this.tamed.push(c); this.add(c); if (fresh) this.add(c); return fresh; }
  earn(n = 1) { const k = Math.min(n, MOST - this.any); this.any += Math.max(0, k); return k > 0; }

  plant(p) {
    for (const c in p.need) { const k = Math.min(p.need[c], this.barn[c] || 0); this.barn[c] = (this.barn[c] || 0) - k; this.any -= p.need[c] - k; }
    const got = p.cross.flatMap((id) => this.gather(id)), won = [], why = []; this.words.push({ w: p.w, x: p.x, y: p.y, d: p.d, day: this.day, since: this.day }); this.lay(this.words.length - 1); this.best = Math.max(this.best, got.length);
    for (const [x, y, c] of p.wild) won.push({ x, y, c, fresh: this.win(c) });
    // closing a ring of words makes a field, and any wild letters inside it are won
    const fields = this.fence().filter((f) => f.fresh >= FIELD); for (const f of fields) { this.fields++; why.push('field'); for (const [x, y] of f.cells) { const c = this.wild(x, y); if (c && f.now.has(key(x, y))) won.push({ x, y, c, fresh: this.win(c), inside: true }); } }
    if (p.w.length >= LONG) why.push('long'); if (p.cross.length >= THREE) why.push('three'); const ok = this.wish && grants(this.wish, p, { won, fields }); if (ok) { why.push('wish'); this.granted++; this.wish = null; } const seeds = why.filter(() => this.earn()).length, lands = []; for (const { x, y } of this.spots(this.words[this.words.length - 1])) { const k = this.land.kind(x, y); if (!this.been.has(k)) { this.been.add(k); lands.push(k); } } return { got, won, fields, why, seeds, lands, wish: ok };
  }
  // Land with words all round it. Returns the pieces that hold newly enclosed ground.
  fence() {
    const [a, b, c, d] = this.box(1), w = b - a + 1, h = d - c + 1, s = new Uint8Array(w * h), q = [0]; for (const v of this.cells.values()) s[(v.y - c) * w + v.x - a] = 2; s[0] = 1; const fill = (q, mark) => { for (let n = 0; n < q.length; n++) { const i = q[n], x = i % w; if (x > 0 && !s[i - 1]) { s[i - 1] = mark; q.push(i - 1); } if (x < w - 1 && !s[i + 1]) { s[i + 1] = mark; q.push(i + 1); } if (i >= w && !s[i - w]) { s[i - w] = mark; q.push(i - w); } if (i < w * (h - 1) && !s[i + w]) { s[i + w] = mark; q.push(i + w); } } return q; }; fill(q, 1);
    const out = [], had = this.shut, all = new Set(); this.plots = []; for (let i = 0; i < s.length; i++) if (!s[i]) { s[i] = 3; const cells = fill([i], 3).map((j) => [j % w + a, Math.floor(j / w) + c]), now = new Set(); for (const [x, y] of cells) { const k = key(x, y); all.add(k); if (!had.has(k)) now.add(k); } const f = { cells, now, fresh: now.size }; this.plots.push(f); if (now.size) out.push(f); } this.shut = all; return out;
  }
  // A day spent only gathering: the wind also seeds a letter close by, so the farm can always grow.
  rest(id) { const got = this.gather(id), sown = this.sow(); return { got, sown }; }
  sow() {
    const reach = Math.max(8, ...[...this.cells.values()].map((v) => Math.hypot(v.x, v.y))), can = Object.keys(OUT).filter((c) => !this.tamed.includes(c) && OUT[c] <= reach), L = can.length ? can : [...COMMON], r = (n) => hash(this.day, n, this.land.s + 50), all = [...this.cells.values()];
    for (let t = 0; t < 300; t++) { const v = all[Math.floor(r(t * 3) * all.length)], far = 2 + Math.floor(r(t * 3 + 1) * (2 + t / 40)), side = r(t * 3 + 2) < .5 ? -far : far, x = v.x + (v.v === undefined ? 0 : side), y = v.y + (v.v === undefined ? side : 0); if (v.h !== undefined && v.v !== undefined || this.land.at(x, y) !== '' || this.land.kind(x, y) === VALLEY) continue; let clear = true; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (this.cell(x + i, y + j) || this.wild(x + i, y + j)) clear = false; if (!clear) continue; const q = { x, y, c: L[Math.floor(r(t + 999) * L.length)] }; this.sown.push(q); this.seed1(q); return q; } return null;
  }
  seed1(q) { this.land.spots.set(key(q.x, q.y), q.c); this.land.memo.set(key(q.x, q.y), q.c); }
  sleep() { this.day++; }

  save() { return JSON.stringify({ v: 2, seed: this.seed, day: this.day, barn: this.barn, tamed: this.tamed.join(''), any: this.any, fields: this.fields, been: [...this.been], wish: this.wish, granted: this.granted, total: this.total, best: this.best, sown: this.sown, words: this.words.map((w) => [w.w, w.x, w.y, w.d, w.day, w.since]) }); }
  static load(t) {
    const o = JSON.parse(t); if (o.v !== 1 && o.v !== 2) return null; const f = new Farm(o.seed); f.day = o.day; f.barn = o.barn; f.tamed = [...o.tamed]; (o.sown || []).forEach((q) => { f.sown.push(q); f.seed1(q); }); o.words.forEach(([w, x, y, d, day, since], id) => { f.words.push({ w, x, y, d, day, since }); f.lay(id); });
    // a farm from the first version may lie where there are trees or buildings now: clear them
    for (const v of f.cells.values()) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const g = f.land.at(v.x + i, v.y + j); if (g === 'tree' && !(i && j) && f.cell(v.x + i, v.y + j) || g === 'yard' && f.cell(v.x + i, v.y + j)) f.land.memo.set(key(v.x + i, v.y + j), ''); }
    f.fence(); f.fields = o.fields ?? f.plots.filter((p) => p.cells.length >= FIELD).length; f.any = o.any ?? 1; f.wish = o.wish || null; f.granted = o.granted || 0; f.total = o.total || f.words.length * 3; if (o.v === 1) while (f.stored > f.room) { let m = '', most = 0; for (const k in f.barn) { const v = f.barn[k] / WORTH[k]; if (v > most) { most = v; m = k; } } f.barn[m]--; } f.best = o.best || 0; for (const k of o.been || []) f.been.add(k); if (!o.been) for (const v of f.cells.values()) f.been.add(f.land.kind(v.x, v.y)); return f;
  }
}

/* ---- wishes: one small thing to aim for at a time ---- */
const INSIDE = ['ear', 'hen', 'tea', 'ant', 'rat', 'owl', 'pea', 'oat', 'ham', 'ash', 'art', 'ten', 'air', 'pin', 'end', 'all', 'old', 'ice', 'row', 'our', 'eat', 'lid', 'man', 'car', 'ink', 'one', 'pan', 'rest', 'rain', 'and'], vowels = (w) => w.replace(/[^aeiou]/g, '').length;
export const WISHES = {
  end: { args: ['y', 'ed', 'er', 'ing', 'al', 'le', 'st', 'th', 'ness', 'ly', 'ch', 'o', 'a', 'et', 'on', 'ar'], is: (w, a) => w.length > a.length + 1 && w.endsWith(a) }, begin: { args: ['st', 'th', 'sh', 'ch', 'un', 're', 'in', 'pl', 'tr', 'br', 'o', 'u', 'i', 'wh', 'ca', 'pa'], is: (w, a) => w.startsWith(a) }, inside: { args: INSIDE, is: (w, a) => w.length > a.length && w.includes(a) },
  twin: { is: (w) => /(.)\1/.test(w) }, same: { is: (w) => w[0] === w[w.length - 1] }, noe: { is: (w) => w.length > 4 && !/[e]/.test(w) }, lone: { is: (w) => w.length > 4 && vowels(w) === 1 && !w.includes('y') }, rich: { is: (w) => vowels(w) > 2 }, order: { is: (w) => w.length > 3 && [...w].every((c, i) => !i || c > w[i - 1]) }, apart: { is: (w) => w.length > 5 && new Set(w).size === w.length }, mirror: { is: (w) => w === [...w].reverse().join('') },
  size: { args: [5, 6, 7], is: (w, a) => w.length === a },
  two: { act: (p) => p.cross.length > 1 }, field: { act: (p, r) => r.fields.length > 0 }, stream: { act: (p) => p.wet > 0 }, white: { act: (p, r) => r.won.length > 1 },
};
export function grants(q, p, r) { const t = WISHES[q.k]; return t.is ? t.is(p.w, q.a) : t.act(p, r); }
// Choose the next wish: the first two teach, and after that only things this farm can really do. easy is a list of everyday words.
export function wishFor(farm, easy) {
  const n = farm.granted, r = (k) => hash(farm.day * 7 + k, n, farm.land.s + 90); if (n === 0) return { k: 'two', day: farm.day }; if (n === 1) return { k: 'field', day: farm.day }; const have = new Set(farm.tamed), L = easy.filter((w) => !farm.used.has(w) && [...w].every((c) => have.has(c)));
  const wet = [...farm.cells.values()].some((v) => farm.land.at(v.x + 3, v.y) === 'water' || farm.land.at(v.x - 3, v.y) === 'water' || farm.land.at(v.x, v.y + 3) === 'water' || farm.land.at(v.x, v.y - 3) === 'water'), names = Object.keys(WISHES);
  for (let t = 0; t < 60; t++) { const k = names[Math.floor(r(t) * names.length)], w = WISHES[k], a = w.args ? w.args[Math.floor(r(t + 100) * w.args.length)] : undefined; if (farm.last && farm.last === k) continue; if (w.act ? k !== 'stream' || wet : L.filter((x) => w.is(x, a)).length >= (L.length > 200 ? 5 : 3)) { farm.last = k; return { k, a, day: farm.day }; } } return { k: 'two', day: farm.day };
}
