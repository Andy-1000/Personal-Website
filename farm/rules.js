// The farm itself: the land, where words may go, and what a day brings. Nothing here
// touches the screen, so the bot in _src/farm plays by exactly these rules.
const TAU = Math.PI * 2, key = (x, y) => x + ',' + y, CODES = new WeakMap();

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
// Four more that only the hundred levels have.
export const BLOSSOM = 5, TERRACE = 6, MOOR = 7, GOLD = 8;
// How far out each letter starts to grow wild: the handy ones near, the rare ones a long way off.
export const OUT = { u: 0, c: 0, m: 0, p: 0, g: 5, b: 6, y: 7, w: 9, f: 10, k: 14, v: 15, j: 20, x: 21, z: 22, q: 24 };
const COMMON = 'eeeaaaiiooorrrnnnttttsssslllcduumpgh', FIRST = 'cupmgucpbm', PATCH = 4;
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
  // Here and there the soil is good, and oftener in the woods: whatever grows there is worth more.
  rich(x, y) { return hash(x, y, this.s + 41) < (this.kind(x, y) === WOODS ? .085 : .04) && Math.hypot(x, y) > 1.5 && this.at(x, y) === ''; }
  // 'water', 'tree', 'yard', or a wild letter, or nothing
  at(x, y) { const k = key(x, y); let v = this.memo.get(k); if (v === undefined) { v = this.look(x, y, k); this.memo.set(k, v); } return v; }
  look(x, y, k) {
    if (this.spots.has(k)) return this.spots.get(k); if (this.water(x, y)) return 'water'; if (this.yard(x, y)) return 'yard'; if (this.tree(x, y)) return 'tree';
    const X = Math.floor(x / PATCH), Y = Math.floor(y / PATCH), r = (n) => hash(X, Y, this.s + n), d = Math.hypot(x, y), pair = this.kind(x, y) === WOODS; if (d < 7 || r(11) > .52 || y - Y * PATCH !== Math.floor(r(13) * PATCH)) return ''; const i = x - X * PATCH - Math.floor(r(12) * (pair ? PATCH - 1 : PATCH)); if (i !== 0 && !(pair && i === 1) || this.field(x, y) > -.45) return '';
    // in the woods letters grow two by two
    if (pair) { const L = PAIRS.filter((p) => [...p].every((c) => (OUT[c] || 0) <= d)); return L[Math.floor(r(14) * L.length)][i]; }
    const near = Object.keys(OUT).filter((c) => OUT[c] <= d && OUT[c] > d - 11); return r(15) < .78 && near.length ? near[Math.floor(r(14) * near.length)] : COMMON[Math.floor(r(14) * COMMON.length)];
  }
}
export const isLetter = (v) => v.length === 1;

/* ---- what things are worth ---- */
export const VALUE = { a: 1, e: 1, i: 1, o: 1, n: 1, r: 1, t: 1, l: 1, s: 1, u: 2, d: 2, g: 2, b: 3, c: 3, m: 3, p: 3, h: 3, f: 4, v: 4, w: 4, y: 4, k: 5, j: 8, x: 8, q: 10, z: 10 };
export const START = 'eeeeaaatttnnrrssiioolhd*', VOWEL = /[aeiou]/, ABC = 'abcdefghijklmnopqrstuvwxyz';
export const HAND = 7, SWAPS = 3, RICH = 3, WET = 3, ACRE = 3;      // letters in hand; swaps a year; what good soil, water and each square of a field are worth
// The word list comes packed: a capital says how many letters to keep from the word before, and the rest follows.
export function unpack(t) { const out = []; let w = ''; for (const [, k, rest] of t.matchAll(/([A-Z])([a-z]*)/g)) out.push(w = w.slice(0, k.charCodeAt(0) - 65) + rest); return out; }
// The two-letter words most people know.
export const TWO = 'ad ah am an as at aw ax be by do go ha he hi ho if in is it ma me my no of oh on or ow ox pa so to uh up us we yo'.split(' ');
// What you can build carries you across. Each is put up once, over water, trees, hedges or ice. Where it lies beside your words
// it is part of them, so the next word can start anywhere on it. Some bring you something with the first letter planted on them.
// len: how many squares long. level: only in the hundred levels.
export const DOVE = 5, BUILDINGS = {
  plank: { len: 3, name: 'Footbridge', rule: 'Carries you 3 squares' }, dove: { len: 1, name: 'Dovecote', rule: 'Carries one of your letters up to 5 squares away' },
  steps: { len: 4, name: 'Stepping stones', rule: 'Carries you 4 squares, and letters on the stones count three times' }, garden: { len: 3, name: 'Garden walk', rule: 'Carries you 3 squares. The first letter you plant on it brings you a blank' },
  yard: { len: 3, w: 3, h: 3, name: 'Courtyard', rule: 'A whole square of open ground, 3 by 3' }, rope: { len: 5, name: 'Rope bridge', rule: 'Carries you the furthest, 5 squares' },
  rail: { len: 4, level: 1, name: 'Railway', rule: 'Carries you 4 squares. The first letter you plant on it brings 6 more letters' }, market: { len: 3, level: 1, name: 'Market street', rule: 'Carries you 3 squares. The first letter you plant on it earns a star to spend, once in every level' },
  pontoon: { len: 3, level: 1, name: 'Raft', rule: 'Carries you 3 squares. The first letter you plant on it brings you another building' }, castle: { len: 4, level: 1, name: 'Gatehouse', rule: 'Carries you 4 squares. Plant a letter on it, and the gate asks for nothing but its blue letter' },
  // Only on the endless farm: these help the words within three squares, once for each kind.
  well: { w: 1, h: 1, name: 'Well', rule: 'Every word nearby pays half as much again' }, scarecrow: { w: 1, h: 1, name: 'Scarecrow', rule: 'Words of up to four letters nearby pay double' },
  greenhouse: { w: 2, h: 1, name: 'Greenhouse', rule: 'Vowels nearby are worth 2 more' }, windmill: { w: 2, h: 2, name: 'Windmill', rule: 'Words of six letters or more nearby pay triple' },
  dovecote: { w: 1, h: 1, name: 'Dovecote', rule: 'Words with a double letter nearby pay triple' }, forge: { w: 2, h: 1, name: 'Forge', rule: 'Letters worth 4 or more nearby count double' },
  stables: { w: 2, h: 1, name: 'Stables', rule: 'Fields nearby pay four times as much' }, bells: { w: 2, h: 2, name: 'Bell tower', rule: 'Words crossed three times or more nearby pay double' },
  orchard: { w: 2, h: 2, name: 'Orchard', rule: 'Words with three vowels or more nearby pay triple' }, stones: { w: 2, h: 2, name: 'Stone circle', rule: 'Words without an E nearby pay double' },
  barn: { w: 2, h: 2, name: 'Barn', rule: 'One more letter in your hand, for good' },
};
// The squares a building stands on.
export function squares(b) { const t = BUILDINGS[b.k], L = []; if (t.len && !t.w) return Array.from({ length: t.len }, (_, i) => b.d ? [b.x, b.y + i] : [b.x + i, b.y]); for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) L.push([b.x + i, b.y + j]); return L; }
export const bulk = (b) => { const t = BUILDINGS[b.k]; return t.w ? [t.w, t.h] : b.d ? [1, t.len] : [t.len, 1]; };
const WAY4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const NEARBY = 9.5, MOSTHAND = 10;
// What the farm has to be worth, one goal after another without end.
export function goal(n) { const v = 40 * (n + 1) ** 2.35, k = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / k) * k; }

/* ---- the farm ---- */
export class Farm {
  constructor(seed = 1, has = () => true, land = null) {
    this.seed = seed; this.has = has; this.land = land || new Land(seed); this.cells = new Map(); this.builds = []; this.own = [...START]; this.level = {}; this.size = HAND; this.coins = 0; this.year = 1; this.goal = 0; this.picks = 0; this.phase = 'plant'; this.bought = 0; this.gone = []; this.shop = []; this.total = 0; this.years = []; this.best = { w: '', pay: 0 }; this.been = [MEADOW]; this.words = []; this.fields = []; this.worth = 0; this.spring();
  }
  cell(x, y) { return this.cells.get(key(x, y)); }
  // Every square with something built on it. Looked up afresh whenever something has been built or taken away.
  get ground() { if (this.laidOut !== this.builds || this.laidN !== this.builds.length) { this.laidOut = this.builds; this.laidN = this.builds.length; this.floor = new Map(); for (const b of this.builds) for (const [x, y] of squares(b)) this.floor.set(key(x, y), b); this.plan = this.builds.map((b) => b.k + b.x + ',' + b.y + (b.d || 0)).join(); } return this.floor; }
  build(x, y) { return this.builds.length ? this.ground.get(key(x, y)) : undefined; }
  // The building a square is part of, if letters can go on it, whatever lies underneath.
  deck(x, y) { const b = this.build(x, y); return b && BUILDINGS[b.k].len ? b : null; }
  // Every square of the buildings that lie beside your words, or beside another that does. A word can start on any of them.
  get joined() {
    const g = this.ground, now = this.cells.size + '|' + this.plan; if (this.ties && this.tiedTo === this.cells && this.tied === now) return this.ties; const L = this.builds.filter((b) => BUILDINGS[b.k].len && b.k !== 'dove'), on = new Set(), out = new Set(); if (g.size) for (let more = true; more;) { more = false; for (const b of L) if (!on.has(b) && squares(b).some(([x, y]) => this.cells.has(key(x, y)) || WAY4.some(([i, j]) => this.cells.has(key(x + i, y + j)) || on.has(g.get(key(x + i, y + j)))))) { on.add(b); more = true; for (const [x, y] of squares(b)) out.add(key(x, y)); } }
    this.tiedTo = this.cells; this.tied = now; return this.ties = out;
  }
  // Has a letter been planted on one of this kind?
  crossed(k) { return this.builds.some((b) => b.k === k && b.on); }
  wild(x, y) { if (this.cells.has(key(x, y))) return ''; const v = this.land.at(x, y); return isLetter(v) ? v : ''; }
  // May a letter go here?
  open(x, y) { if (this.cells.has(key(x, y))) return false; const b = this.build(x, y); if (b) return !!BUILDINGS[b.k].len; const v = this.land.at(x, y); return v === '' || v === 'water'; }
  get kinds() { return [...new Set(this.own)].filter((c) => c !== '*'); }
  value(c) { return c === '*' ? 0 : VALUE[c] + (this.level[c] || 0); }

  /* ---- the seed bag: everything you own, played through once a year ---- */
  spring() { this.bag = [...this.own]; const r = (i) => hash(i, this.year, this.land.s + 500); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(r(i) * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } this.hand = []; this.planted = 0; this.swaps = SWAPS; this.phase = 'plant'; this.draw(); }
  // Draw up to a full hand, and never a hand with no vowel in it while the bag still has one.
  draw() { while (this.hand.length < this.size && this.bag.length) { const last = this.hand.length === this.size - 1, dry = !this.hand.some((c) => VOWEL.test(c) || c === '*'), wet = this.hand.filter((c) => VOWEL.test(c)).length >= this.size - 2; let i = this.bag.length - 1; if (last && dry) { const j = this.bag.findLastIndex((c) => VOWEL.test(c)); if (j >= 0) i = j; } else if (wet) { const j = this.bag.findLastIndex((c) => !VOWEL.test(c)); if (j >= 0) i = j; } this.hand.push(...this.bag.splice(i, 1)); } }
  swap() { if (!this.swaps || !this.bag.length) return false; this.swaps--; const old = this.hand; this.hand = []; this.draw(); for (const c of old) this.bag.splice(Math.floor(hash(this.bag.length, this.swaps + this.planted * 7, this.land.s + this.year) * (this.bag.length + 1)), 0, c); this.draw(); return true; }
  get share() { return this.planted / Math.max(1, this.planted + this.hand.length + this.bag.length); }
  get crop() { return Math.round(this.worth * this.share * (this.share === 1 ? 1.25 : 1)); }

  /* ---- what the farm is worth ---- */
  // Each word pays the value of its letters, times the words that cross it, times whatever stands nearby.
  tally(cells = this.cells, builds = this.builds) {
    const land = this.land, stones = new Set(); for (const b of builds) if (b.k === 'steps') for (const [x, y] of squares(b)) stones.add(key(x, y));
    const B = builds.filter((b) => !BUILDINGS[b.k].len).map((b) => ({ k: b.k, x0: b.x, y0: b.y, x1: b.x + BUILDINGS[b.k].w - 1, y1: b.y + BUILDINGS[b.k].h - 1 })), far = (b, x0, y0, x1, y1) => { const dx = Math.max(b.x0 - x1, x0 - b.x1, 0), dy = Math.max(b.y0 - y1, y0 - b.y1, 0); return dx * dx + dy * dy; }, V = new Map(), words = [], K = (x, y) => cells.get(key(x, y));
    const val = (c) => { const k = key(c.x, c.y); let v = V.get(k); if (v !== undefined) return v; v = c.b ? 0 : this.value(c.c); if (v && land.kind(c.x, c.y) === VALLEY) v++; if (B.length && v) { const vowel = VOWEL.test(c.c); let add = 0, by = 1; for (const b of B) { if (b.k === 'greenhouse' && vowel && !add && far(b, c.x, c.y, c.x, c.y) <= NEARBY) add = 2; if (b.k === 'forge' && v >= 4 && far(b, c.x, c.y, c.x, c.y) <= NEARBY) by = 2; } v = (v + add) * by; } const t = this.times ? this.times(k) : 1; if (t > 1) v *= t; else if (land.at(c.x, c.y) === 'water') v *= WET; else if (land.rich(c.x, c.y)) v *= RICH; if (stones.size && stones.has(k)) v *= 3; V.set(k, v); return v; };
    for (const c of cells.values()) for (const d of [0, 1]) { const dx = d ? 0 : 1, dy = d ? 1 : 0; if (K(c.x - dx, c.y - dy) || !K(c.x + dx, c.y + dy)) continue; let w = '', sum = 0, cross = 0, x = c.x, y = c.y, q = c; const at = []; while (q) { w += q.c; sum += val(q); at.push(q); if (K(x + dy, y + dx) || K(x - dy, y - dx)) cross++; x += dx; y += dy; q = K(x, y); }
      const n = w.length, X = c.x + dx * (n - 1), Y = c.y + dy * (n - 1); let by = 1, got = ''; for (const b of B) { if (got.includes(b.k) || far(b, c.x, c.y, X, Y) > NEARBY) continue; got += b.k + ' '; if (b.k === 'well') by *= 1.5; else if (b.k === 'scarecrow') { if (n < 5) by *= 2; } else if (b.k === 'windmill') { if (n > 5) by *= 3; } else if (b.k === 'dovecote') { if (/(.)\1/.test(w)) by *= 3; } else if (b.k === 'bells') { if (cross > 2) by *= 2; } else if (b.k === 'orchard') { if (w.replace(/[^aeiou]/g, '').length > 2) by *= 3; } else if (b.k === 'stones') { if (!w.includes('e')) by *= 2; } } const here = land.kind(at[n >> 1].x, at[n >> 1].y); if (here === SNOW) by *= n > 4 ? 2 : 0; else if (here === BLOSSOM) { if (/(.).*\1/.test(w)) by *= 2; } else if (here === TERRACE) { if (d) by *= 2; } else if (here === MOOR) { if (VOWEL.test(w[0])) by *= 3; } else if (here === GOLD) cross *= 2; if (this.honey && at.some((q) => this.honey(key(q.x, q.y)))) by *= 3; words.push({ w, x: c.x, y: c.y, d, n, sum, cross: Math.max(1, cross), by, pay: Math.round(sum * Math.max(1, cross) * by) }); }
    // the same word twice pays only once, where it pays best
    const top = new Map(); for (const w of words) { const o = top.get(w.w); if (!o) top.set(w.w, w); else { const [a, b] = o.pay >= w.pay ? [o, w] : [w, o]; b.twin = true; b.pay = 0; top.set(w.w, a); } }
    const fields = this.fence(cells); for (const f of fields) { let by = 1; for (const b of B) if (b.k === 'stables' && f.cells.some(([x, y]) => far(b, x, y, x, y) <= NEARBY)) by = 4; f.pay = f.cells.length * ACRE * by; } let total = 0; for (const w of words) total += w.pay; for (const f of fields) total += f.pay; return { total, words, fields };
  }
  // Land with words all round it.
  fence(cells) {
    if (cells.size < 8) return []; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const v of cells.values()) { a = Math.min(a, v.x); b = Math.max(b, v.x); c = Math.min(c, v.y); d = Math.max(d, v.y); } a--; b++; c--; d++; const w = b - a + 1, h = d - c + 1, s = new Uint8Array(w * h); for (const v of cells.values()) s[(v.y - c) * w + v.x - a] = 2;
    const fill = (i) => { const q = [i]; s[i] = 1; for (let n = 0; n < q.length; n++) { const i = q[n], x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < s.length && !s[j]) { s[j] = 1; q.push(j); } } return q; }; fill(0); const out = []; for (let i = 0; i < s.length; i++) if (!s[i]) out.push({ cells: fill(i).map((j) => [j % w + a, Math.floor(j / w) + c]) }); return out;
  }
  count() { const t = this.tally(); this.worth = t.total; this.words = t.words; this.fields = t.fields; for (const w of this.words) if (w.pay > this.best.pay) this.best = { w: w.w, pay: w.pay }; return t; }
  box(m = 0) { let a = 0, b = 0, c = 0, d = 0; const see = (x, y) => { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; }; for (const v of this.cells.values()) see(v.x, v.y); for (const v of this.builds) see(v.x + 1, v.y + 1); return [a - m, b + m, c - m, d + m]; }

  /* ---- planting ---- */
  // Look at letters laid on the land: [{x, y, c, b}], b for a blank. Says which words they make, and whether they may be planted.
  // A wild letter joins in wherever that makes a word.
  // Wild letters are white when you have that letter already, red when you don't.
  hue(c) { return this.own.includes(c.c) ? 'white' : 'red'; }
  // A letter growing right at the end of one of these words that doesn't join in, and why not.
  missed(j) {
    for (const r of j.words) for (const s of [-1, 1]) { const e = s < 0 ? r.cells[0] : r.cells[r.cells.length - 1], x = e.x + (r.d ? 0 : s), y = e.y + (r.d ? s : 0), v = this.wild(x, y); if (!v || j.wild.some((c) => c.x === x && c.y === y) || this.cells.has(key(x, y))) continue; const w = s < 0 ? v + r.w : r.w + v, L = `The ${this.hue({ c: v, x, y })} ${v.toUpperCase()}`; return this.has(w) ? `${L} can’t join ${r.w.toUpperCase()}, because of the letters next to it` : `${L} stays put, because ${w.toUpperCase()} isn’t a word`; } return '';
  }
  judge(laid) {
    // wild letters that merely touch a word join it when that makes a longer one, but never at the cost of the word itself
    const all = this.weigh(laid); if (all.ok || !all.extra || !all.extra.length) return all; for (const c of all.extra) { const r = this.weigh(laid, new Set([key(c.x, c.y)])); if (r.ok) return r; } const bare = this.weigh(laid, true); return bare.ok || all.words.some((r) => !r.ok) ? bare : all;
  }
  weigh(laid, leave = null) {
    const out = { ok: false, why: '', words: [], wild: [], gain: 0 }; if (!laid.length) return out; const put = new Map(laid.map((t) => [key(t.x, t.y), t])), solid = (x, y) => put.get(key(x, y)) || this.cells.get(key(x, y)), wild = (x, y) => { const c = this.wild(x, y); return c && !put.has(key(x, y)) ? { x, y, c, wild: true } : null; }, seen = new Set();
    const line = (x, y, d, a = 0, b = 0, join = true) => { // the word through a place, reaching at least from a to b
      const dx = d ? 0 : 1, dy = d ? 1 : 0, S = (i) => solid(x + dx * i, y + dy * i), W = (i) => wild(x + dx * i, y + dy * i), ends = (p, s, to) => { while (s * p < s * to || S(p + s)) { p += s; if (!S(p) && !W(p)) return null; } const L = [p]; if (join) for (let k = 0; k < 3 && W(p + s) && !(leave && (leave === true || leave.has(key(x + dx * (p + s), y + dy * (p + s))))); k++) { p += s; while (S(p + s)) p += s; L.push(p); } return L; }, A = ends(0, -1, a), B = ends(0, 1, b); if (!A || !B) return { gap: true }; let core = null, best = null;
      for (const p of A) for (const q of B) { const cells = []; for (let i = p; i <= q; i++) cells.push(S(i) || W(i)); const r = { cells, w: cells.map((c) => c.c).join(''), d, more: cells.filter((c, i) => c.wild && (i + p < A[0] || i + p > B[0])) }; core ||= r; if (cells.length > 1 && this.has(r.w) && (!best || cells.length > best.cells.length)) best = r; } if (best) { best.ok = true; return best; } return core.cells.length > 1 ? core : null; };
    const take = (r) => { if (!r || r.gap) return; const id = r.cells[0].x + ',' + r.cells[0].y + ',' + r.d; if (seen.has(id)) return; seen.add(id); out.words.push(r); }, X = laid.map((t) => t.x), Y = laid.map((t) => t.y), flat = new Set(Y).size === 1, tall = new Set(X).size === 1; if (!flat && !tall) { out.why = 'Keep to one line'; return out; }
    for (const d of laid.length === 1 ? [0, 1] : [flat ? 0 : 1]) { const p = laid[0], L = laid.map((t) => d ? t.y - p.y : t.x - p.x), r = line(p.x, p.y, d, Math.min(...L), Math.max(...L)); if (r && r.gap) { out.why = 'There’s a gap in it'; return out; } take(r); if (laid.length > 1) for (const t of laid) take(line(t.x, t.y, 1 - d)); }
    for (const r of [...out.words]) if (r.ok) for (const c of r.cells) if (c.wild && !put.has(key(c.x, c.y))) { put.set(key(c.x, c.y), c); out.wild.push(c); } out.extra = out.words.flatMap((r) => r.more || []); for (const c of out.wild) for (const d of [0, 1]) take(line(c.x, c.y, d, 0, 0, false));
    if (!out.words.length) { out.why = ''; return out; } const bad = out.words.find((r) => !r.ok); if (bad) { const c = bad.cells.find((c) => c.wild || out.wild.includes(c)); out.why = `${bad.w.toUpperCase()} isn’t a word` + (c ? `. The ${this.hue(c)} ${c.c.toUpperCase()} is part of it` : ''); return out; } if (out.words.some((r) => [r.cells[0], r.cells[r.cells.length - 1]].some((c) => this.land.at(c.x, c.y) === 'water' && !this.deck(c.x, c.y)))) { out.why = 'A word must begin and end on land'; return out; } if (this.cells.size && !out.words.some((r) => r.cells.some((c) => this.cells.has(key(c.x, c.y)))) && !(this.builds.length && laid.some((t) => this.joined.has(key(t.x, t.y))))) { out.why = out.wild.length ? `The ${this.hue(out.wild[0])} ${out.wild[0].c.toUpperCase()} isn’t planted yet. Your word has to touch one of yours too` : this.builds.length ? 'It has to touch a word you’ve planted, or start on a building beside one' : 'It has to touch a word you’ve planted'; return out; }
    const next = new Map(this.cells); for (const t of [...laid, ...out.wild]) next.set(key(t.x, t.y), { c: t.c, x: t.x, y: t.y, b: t.b ? 1 : 0 }); out.ok = true; out.next = next; out.after = this.tally(next); out.gain = out.after.total - this.worth; return out;
  }
  // Plant what has been laid. Letters come out of the hand; wild letters join the bag for good.
  plant(laid, j = this.judge(laid)) {
    if (!j.ok) return null; for (const t of laid) { const i = this.hand.indexOf(t.b ? '*' : t.c); if (i < 0) return null; this.hand.splice(i, 1); } const had = new Set(this.own), was = this.fields.reduce((n, f) => n + (f.cells.length > 3 ? 1 : 0), 0); this.cells = j.next; this.planted += laid.length; const won = j.wild.map((c) => ({ ...c, fresh: !had.has(c.c) }));
    for (const c of won) { this.own.push(c.c); this.bag.splice(Math.floor(hash(c.x, c.y, this.land.s + 9) * (this.bag.length + 1)), 0, c.c); } const all = laid.length >= HAND; if (all) { this.own.push('*'); this.bag.push('*'); } this.count(); const across = this.cross(); this.draw(); this.reach();
    const lands = []; for (const t of laid) { const k = this.land.kind(t.x, t.y); if (!this.been.includes(k)) { this.been.push(k); lands.push(k); } } return { won, all, lands, across, gain: j.gain, field: this.fields.reduce((n, f) => n + (f.cells.length > 3 ? 1 : 0), 0) > was };
  }

  // Buildings that have just had their first letter planted on them, and what they bring.
  cross() { const L = []; for (const b of this.builds) if (!b.on && BUILDINGS[b.k].len && squares(b).some(([x, y]) => this.cells.has(key(x, y)))) { b.on = 1; L.push(b); if (b.k === 'garden') this.hand.push('*'); else if (b.k === 'rail') this.bag.unshift(...this.extra(6)); else if (b.k === 'pontoon') this.another(); } return L; }
  extra(n) { const L = this.own.filter((c) => c !== '*'), r = (i) => hash(i, this.planted, this.land.s + 610); return Array.from({ length: n }, (_, i) => { const P = L.filter((c) => VOWEL.test(c) === i % 5 < 2); return P[Math.floor(r(i) * P.length)] || L[0]; }); }
  another() { this.picks++; }

  /* ---- the year's end ---- */
  harvest() { const pay = this.crop, full = this.share === 1; this.coins += pay; this.total += pay; this.years.push(pay); this.phase = 'market'; this.gone = []; this.shop = this.goods(); return { pay, full }; }
  // The farm's worth only ever grows. Each time it passes a goal you may put up a building.
  reach() { let n = 0; while (this.picks < 3 && this.worth >= goal(this.goal)) { this.goal++; this.picks++; n++; } return n; }
  // Three buildings to choose from, always the same three until one is taken. The first is always one that gets you across something.
  choices() { const K = Object.keys(BUILDINGS).filter((k) => !BUILDINGS[k].level && (k !== 'barn' || this.size < MOSTHAND)), r = (n) => hash(n, this.builds.length, this.land.s + 600), L = []; if (!this.builds.length) return ['plank', 'well', 'scarecrow']; for (let t = 0; L.length < 3 && t < 90; t++) { const k = K[Math.floor(r(t) * K.length)]; if (!L.includes(k) && !!BUILDINGS[k].len === !L.length) L.push(k); } return L; }
  // Most can lie over water, trees and hedges, but not over letters, or anything else that is built. A dove needs an open square
  // within reach, with no letter beside it. The older kinds need clear ground.
  room(k, x, y, d = 0) {
    if (k === 'dove') { if (!this.open(x, y) || this.build(x, y) || WAY4.some(([i, j]) => this.cells.has(key(x + i, y + j)))) return false; for (const c of this.cells.values()) if (Math.hypot(c.x - x, c.y - y) <= DOVE) return true; return false; }
    const over = !!BUILDINGS[k].len; return squares({ k, x, y, d }).every(([a, b]) => { const v = this.land.at(a, b); return (v === '' || over && (v === 'water' || v === 'tree' || v === 'hedge')) && !this.cells.has(key(a, b)) && !this.build(a, b); });
  }
  raise(k, x, y, d = 0, c = '') { if (!this.picks || !this.room(k, x, y, d) || !this.put(k, x, y, d, c)) return false; this.picks--; this.count(); if (k === 'barn') this.size = Math.min(MOSTHAND, this.size + 1); if (k === 'barn' || k === 'dove') this.draw(); this.reach(); return true; }
  // A dove takes the letter c out of the hand and plants it where it lands.
  put(k, x, y, d, c) { const b = { k, x, y, d }; if (k === 'dove') { const i = this.hand.indexOf(c); if (i < 0 || c === '*') return false; this.hand.splice(i, 1); this.cells = new Map(this.cells).set(key(x, y), { c, x, y, b: 0 }); this.planted++; b.on = 1; } this.builds.push(b); return true; }
  // A good place for one: in line with a letter you have planted, over what is in the way, and towards where you are going.
  suggest(k, goal = null) {
    const t = BUILDINGS[k], n = t.len, D = goal && goal.D, at = (x, y) => D ? D.get(key(x, y)) ?? 99 : 0; let best = null;
    if (k === 'dove') { const seen = new Set(); for (const c of this.cells.values()) for (let j = -DOVE; j <= DOVE; j++) for (let i = -DOVE; i <= DOVE; i++) { const x = c.x + i, y = c.y + j, id = key(x, y); if (seen.has(id)) continue; seen.add(id); if (!this.room(k, x, y)) continue; const e = at(x, y), free = WAY4.filter(([a, b]) => this.open(x + a, y + b) && this.open(x + a * 2, y + b * 2)).length, v = (D ? Math.min(goal.d - Math.max(e, 2), 14) * 1.4 : 0) + free * .7 + hash(x, y, 78); if (free > 1 && (!best || v > best.v)) best = { k, x, y, d: 0, v: v - 3 }; } return best; }
    for (const c of this.cells.values()) for (const [i, j] of WAY4) {
      const d = j ? 1 : 0; if (this.cells.has(key(c.x + i, c.y + j)) || this.cells.has(key(c.x - i, c.y - j))) continue; const b = k === 'yard' ? { k, d: 0, x: c.x + (i > 0 ? 1 : i < 0 ? -3 : -1), y: c.y + (j > 0 ? 1 : j < 0 ? -3 : -1) } : { k, d, x: c.x + (i > 0 ? 1 : i < 0 ? -n : 0), y: c.y + (j > 0 ? 1 : j < 0 ? -n : 0) }; if (!this.room(k, b.x, b.y, d)) continue;
      let v = hash(c.x, c.y * 4 + i + j * 2, 77); for (let m = 1; m <= n; m++) { const x = c.x + i * m, y = c.y + j * m, g = this.land.at(x, y); if (g !== '' || this.shut && this.shut(x, y)) v += g === 'water' ? 1 : 1.6; if (this.cells.has(key(x + j, y + i)) || this.cells.has(key(x - j, y - i))) v -= 5; if (!this.land.wilds && this.wild(x + j, y + i) + this.wild(x - j, y - i)) v -= 1; }
      const ex = c.x + i * n, ey = c.y + j * n; if (this.cells.has(key(ex + i, ey + j))) v -= 3; if (D) { const e = Math.min(at(ex, ey), ...WAY4.map(([p, q]) => at(ex + p, ey + q) + 1)); v += Math.min(14, goal.d - e) * 1.4; if (e > goal.d) v -= 4; } if (!best || v > best.v) best = { ...b, v }; } return best;
  }
  // The market after each harvest: letters for the bag, better seed, which makes every letter of a kind worth more, and a building. What is for sale is settled when the market opens.
  goods() {
    const r = (n) => hash(n, this.year, this.land.s + 700), pool = 'eeeaaiiooounnrrttsslldducgmpbhfyw' + (this.year > 3 ? 'kvbmpcgfyw' : '') + (this.year > 7 ? 'jxqzkv' : ''), L = [], mine = new Set(this.own), names = [], news = [...'cumpgbywfkvjxzq'].slice(0, 5 + this.year).filter((c) => !mine.has(c)); if (news.length) names.push(news[Math.floor(r(90) * Math.min(4, news.length))]); for (let t = 0; names.length < (this.year % 3 === 2 ? 2 : 3) && t < 40; t++) { const c = pool[Math.floor(r(t) * pool.length)]; if (!names.includes(c)) names.push(c); } for (const c of names) L.push({ k: 'letter', c }); if (this.year % 3 === 2) L.push({ k: 'letter', c: '*' });
    const on = {}; for (const c of this.cells.values()) if (!c.b) on[c.c] = (on[c.c] || 0) + 1; const many = Object.keys(on).sort((a, b) => on[b] - on[a]).slice(0, 12), two = []; for (let t = 50; two.length < Math.min(2, many.length) && t < 90; t++) { const c = many[Math.floor(r(t) * many.length)]; if (!two.includes(c)) two.push(c); } for (const c of two) L.push({ k: 'raise', c }); L.push({ k: 'build', c: '' }); return L;
  }
  price(s) { const n = this.builds.length + this.picks + 1, v = s.k === 'build' ? 30 * n * n : (s.k === 'raise' ? 12 : s.c === '*' ? 14 : 6 + VALUE[s.c] * 2) * (1 + this.bought / 2.5) ** 2; return v < 100 ? Math.round(v) : Math.round(v / 10) * 10; }
  stalls() { return this.shop.map((s, i) => ({ ...s, i, price: this.price(s), sold: this.gone.includes(i) })); }
  buy(i) { const s = this.stalls()[i]; if (this.phase !== 'market' || !s || s.sold || s.price > this.coins) return false; this.coins -= s.price; this.gone.push(i); if (s.k === 'build') this.picks++; else { this.bought++; if (s.k === 'letter') this.own.push(s.c); else { this.level[s.c] = (this.level[s.c] || 0) + 1; this.count(); } } return s; }
  next() { this.year++; this.gone = []; this.spring(); this.reach(); }

  /* ---- finding words, for hints and for the bot ---- */
  // Every way to plant any of these words with what is in hand: a list of laid letters.
  // near: only look within these squares [left, right, top, bottom].
  moves(list, most = 4000, near = null) {
    const have = {}; let any = 0; for (const c of this.hand) if (c === '*') any++; else have[c] = (have[c] || 0) + 1; const out = [], code = (c) => c.charCodeAt(0) - 97, left = new Int8Array(26); for (const c in have) left[code(c)] = have[c];
    if (!this.cells.size) { for (const w of list) { const h = { ...have }; let a = any; const x0 = -(w.length >> 1), laid = []; let ok = true; for (let i = 0; i < w.length && ok; i++) { const c = w[i]; if (h[c] > 0) { h[c]--; laid.push({ x: x0 + i, y: 0, c }); } else if (a-- > 0) laid.push({ x: x0 + i, y: 0, c, b: 1 }); else ok = false; } if (ok) out.push({ w, laid }); } return out; }
    // what each word needs beyond the hand has to come from the line it lies along
    let codes = CODES.get(list); if (!codes) CODES.set(list, codes = list.map((w) => Int8Array.from(w, code)));
    const words = [], n = new Int8Array(26); let all = 0; for (const c of this.cells.values()) all |= 1 << code(c.c); if (this.land.wilds) for (const c of this.land.wilds.values()) all |= 1 << code(c); else all = -1; for (let i = 0; i < list.length; i++) { const L = codes[i]; n.fill(0); let short = 0, mask = 0; for (let j = 0; j < L.length; j++) { const c = L[j]; if (++n[c] > left[c]) { short++; mask |= 1 << c; } } if (short - any < L.length && (any || !(mask & ~all))) words.push([list[i], L, short - any, mask]); }
    for (const d of [0, 1]) {
      const span = new Map(), grow = (k, p) => { const s = span.get(k); if (!s) span.set(k, [p, p]); else { if (p < s[0]) s[0] = p; if (p > s[1]) s[1] = p; } }; for (const c of this.cells.values()) for (let j = -1; j < 2; j++) grow((d ? c.x : c.y) + j, d ? c.y : c.x); const ties = this.builds.length ? this.joined : null; if (ties) for (const k of ties) { const [x, y] = k.split(',').map(Number); grow(d ? x : y, d ? y : x); }
      for (const [k, [a, b]] of span) { if (near && (k < near[d ? 0 : 2] || k > near[d ? 1 : 3])) continue; const lo = near ? Math.max(a - 8, near[d ? 2 : 0]) : a - 8, n = (near ? Math.min(b + 8, near[d ? 3 : 1]) : b + 8) - lo + 1; if (n < 4) continue; const fix = new Int8Array(n).fill(-1), wild = new Int8Array(n).fill(-1), shut = new Uint8Array(n), mask = new Int32Array(n).fill(-1), touch = new Uint8Array(n); for (let i = 0; i < n; i++) { const x = d ? k : lo + i, y = d ? lo + i : k, c = this.cell(x, y); if (c) { fix[i] = code(c.c); touch[i] = 1; continue; } const v = this.wild(x, y); if (v) { wild[i] = code(v); continue; } if (!this.open(x, y)) { shut[i] = 1; continue; } if (ties && ties.has(key(x, y))) touch[i] = 1; const dx = d ? 1 : 0, dy = d ? 0 : 1; let u = '', v2 = ''; for (let q = this.cell(x - dx, y - dy), t = 1; q; q = this.cell(x - dx * ++t, y - dy * t)) u = q.c + u; for (let q = this.cell(x + dx, y + dy), t = 1; q; q = this.cell(x + dx * ++t, y + dy * t)) v2 += q.c; if (u || v2) { touch[i] = 1; let m = 0; for (let c = 0; c < 26; c++) if (this.has(u + ABC[c] + v2)) m |= 1 << c; mask[i] = m; } }
        let here = 0, many = 0; for (let i = 0; i < n; i++) { const c = fix[i] >= 0 ? fix[i] : wild[i]; if (c >= 0) { here |= 1 << c; many++; } }
        for (const [w, L, short, need] of words) {
          if (short > many || !any && need & ~here) continue; const len = L.length; for (let s = 1; s + len < n; s++) {
            if (fix[s - 1] >= 0 || fix[s + len] >= 0) continue; let a = any, used = 0, on = 0, i = 0; for (; i < len; i++) { const p = s + i, c = L[i]; if (touch[p]) on = 1; if (fix[p] >= 0) { if (fix[p] !== c) break; continue; } if (wild[p] >= 0) { if (wild[p] !== c) break; continue; } if (shut[p] || !(mask[p] >> c & 1)) break; if (left[c] <= 0) { if (!a) break; a--; } left[c]--; used++; }
            const ok = i === len && used && on; for (let j = 0; j < i; j++) { const p = s + j; if (fix[p] < 0 && wild[p] < 0) left[L[j]]++; } if (!ok) continue;
            const laid = []; for (let j = 0; j < len; j++) { const p = s + j; if (fix[p] >= 0 || wild[p] >= 0) continue; const t = { x: d ? k : lo + p, y: d ? lo + p : k, c: w[j] }; if (left[L[j]]-- <= 0) t.b = 1; laid.push(t); } for (const t of laid) left[code(t.c)]++; out.push({ w, laid }); if (out.length >= most) return out;
          }
        }
      }
    } return out;
  }
  // The wild letters you don't have yet, nearest to the farm first, one of each.
  wanted() {
    const now = this.cells.size + ',' + this.own.length; if (this.seen && this.seen.now === now) return this.seen.L; const R = 13, [a, b, c, d] = this.box(R), w = b - a + 1, h = d - c + 1, from = new Int32Array(w * h).fill(-1), q = [], kinds = new Set(this.own); for (const v of this.cells.size ? this.cells.values() : [{ x: 0, y: 0 }]) { const i = (v.y - c) * w + v.x - a; from[i] = i; q.push(i); } const best = {};
    for (let n = 0; n < q.length; n++) { const i = q[n], x = i % w, y = (i - x) / w, s = from[i], sx = s % w, far = Math.hypot(x - sx, y - (s - sx) / w); if (far > R) continue; const v = this.wild(x + a, y + c); if (v && !kinds.has(v) && (!best[v] || far < best[v].far)) best[v] = { c: v, x: x + a, y: y + c, far }; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < from.length && from[j] < 0) { from[j] = s; q.push(j); } } this.seen = { now, L: Object.values(best).sort((p, r) => p.far - r.far) }; return this.seen.L;
  }

  save() { const o = { v: 3 }; for (const k of ['seed', 'level', 'size', 'coins', 'year', 'goal', 'picks', 'phase', 'bought', 'gone', 'shop', 'total', 'years', 'best', 'been', 'builds', 'planted', 'swaps']) o[k] = this[k]; for (const k of ['own', 'bag', 'hand']) o[k] = this[k].join(''); o.cells = [...this.cells.values()].map((c) => [c.c, c.x, c.y, c.b ? 1 : 0]); return JSON.stringify(o); }
  static load(t, has) { const o = JSON.parse(t); if (o.v !== 3) return null; const f = new Farm(o.seed, has); for (const k in o) if (!['v', 'own', 'bag', 'hand', 'cells'].includes(k)) f[k] = o[k]; for (const k of ['own', 'bag', 'hand']) f[k] = [...o[k]]; for (const [c, x, y, b] of o.cells) f.cells.set(key(x, y), { c, x, y, b }); f.count(); return f; }
}
