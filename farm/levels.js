// The hundred levels: one world of a hundred fields that winds out from the farmhouse through ten
// lands. You spell your way across a field to the blue letter at its gate. That letter is yours for
// good, and your next field starts from it.
import { Farm, hash, noise, isLetter, BUILDINGS, squares, VALUE, START, HAND, MOSTHAND, MEADOW, VALLEY, LAKES, SNOW, WOODS, BLOSSOM, TERRACE, MOOR, GOLD } from './rules.js';
const key = (x, y) => x + ',' + y, VOWEL = /[aeiou]/;

// Each land has a rule of its own, and a word of ten letters, which its ten gates give away one by one.
export const LANDS = [
  { name: 'Home meadow', kind: MEADOW, word: 'strawberry', rule: 'Get to the blue letter by the gate', fresh: [] },
  { name: 'The river', kind: MEADOW, word: 'riverbanks', rule: 'Words can cross water, and letters over it count three times', fresh: ['water'] },
  { name: 'Lavender valley', kind: VALLEY, word: 'bumblebees', rule: 'Every letter here is worth 1 more', fresh: ['bee', 'valley'] },
  { name: 'The old woods', kind: WOODS, word: 'toadstools', rule: 'Good soil hides among the trees', fresh: ['pumpkin', 'soil'] },
  { name: 'Blossom hill', kind: BLOSSOM, word: 'honeycombs', rule: 'Words with the same letter twice pay double', fresh: ['mole', 'twice'] },
  { name: 'The lakes', kind: LAKES, word: 'kingfisher', rule: 'Words can cross water, and letters over it count three times', fresh: ['fish', 'water'] },
  { name: 'The terraces', kind: TERRACE, word: 'waterfalls', rule: 'Words that run downwards pay double', fresh: ['lever', 'down'] },
  { name: 'The moor', kind: MOOR, word: 'blackberry', rule: 'Words that start with a vowel pay triple', fresh: ['fog', 'vowel'] },
  { name: 'The snow', kind: SNOW, word: 'snowflakes', rule: 'Words of five letters or more pay double, and shorter ones nothing', fresh: ['ice', 'five'] },
  { name: 'The golden fields', kind: GOLD, word: 'sunflowers', rule: 'Every crossing counts twice', fresh: ['all', 'cross'] },
];
export const landOf = (n) => LANDS[Math.min(9, Math.floor(n / 10))], gateLetter = (n) => landOf(n).word[n % 10], firstLetter = (n) => n ? gateLetter(n - 1) : 't';
// The ways out of a field: right, down, left, up.
export const WAY = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const HOLE = { x0: -19, x1: -3, y0: -12, y1: -2 };      // the farmhouse and its garden, in the middle of it all

/* ---- the world ---- */
// A field is { r: [x, y, w, h], a: where you start, z: where the blue letter is, o: which way is out, t: trees, h: hedges, m: good soil, l: wild letters, k: keys, x: what lives there, i: ice, g: fog, lock, n: letters, s: what two and three stars take }
export class World {
  constructor(fields) {
    this.s = 412; this.fields = fields; this.memo = new Map(); const M = 14; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const { r: [x, y, w, h] } of fields) { a = Math.min(a, x); b = Math.max(b, x + w); c = Math.min(c, y); d = Math.max(d, y + h); } this.edge = [a, b, c, d]; this.x0 = a - M; this.y0 = c - M; this.w = b - a + M * 2; this.h = d - c + M * 2;
    this.grid = new Int16Array(this.w * this.h).fill(-1); this.things = new Map(); fields.forEach((f, n) => { const [x, y, w, h] = f.r; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.grid[(y + j - this.y0) * this.w + x + i - this.x0] = n; this.furnish(n); });
    // land beyond the fields belongs to whichever country is nearest
    this.lands = new Uint8Array(this.w * this.h).fill(255); let q = []; for (let i = 0; i < this.grid.length; i++) if (this.grid[i] >= 0) { this.lands[i] = Math.floor(this.grid[i] / 10); q.push(i); } for (let y = HOLE.y0; y < HOLE.y1; y++) for (let x = HOLE.x0; x < HOLE.x1; x++) this.lands[(y - this.y0) * this.w + x - this.x0] = 0;
    while (q.length) { const next = []; for (const i of q) { const x = i % this.w; for (const j of [x > 0 ? i - 1 : -1, x < this.w - 1 ? i + 1 : -1, i - this.w, i + this.w]) if (j >= 0 && j < this.lands.length && this.lands[j] === 255) { this.lands[j] = this.lands[i]; next.push(j); } } q = next; }
    // the river: one line that swings from side to side of the second land, always away from the gates
    this.sig = Math.round(hash(JSON.stringify(fields.map(({ s, ...f }) => ({ ...f, x: (f.x || []).map((v) => v[0] === 'gift' ? v.slice(0, 3) : v) }))).split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7), fields.length, 3) * 1e9);
    this.reach = new Map(); const P = fields.slice(10, 20), at = (f) => { const [dx, dy] = WAY[f.o], [x, y, w, h] = f.r, across = dx ? [x + (dx > 0 ? w : 0), y + (f.z[1] - y < h / 2 ? h - 1.7 : 1.700)] : [x + (f.z[0] - x < w / 2 ? w - 1.7 : 1.7), y + (dy > 0 ? h : 0)]; return [across[0] - .5, across[1] - .5, dx, dy]; }; let from = null; for (const f of P) { const to = at(f); if (!from) { const [x, y, w, h] = f.r, b = fields[9], [dx, dy] = WAY[b.o]; from = dx ? [x - .5 + (dx > 0 ? 1.6 : w - 1.6), y - .5 + (f.a[1] - y < h / 2 ? h - 1.2 : 1.2), dx, dy] : [x - .5 + (f.a[0] - x < w / 2 ? w - 1.2 : 1.2), y - .5 + (dy > 0 ? 1.6 : h - 1.6), dx, dy]; } const L = Math.hypot(to[0] - from[0], to[1] - from[1]) * .52; for (let i = 0; i <= 60; i++) { const t = i / 60, u = 1 - t, B = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], p = [0, 1].map((k) => B[0] * from[k] + B[1] * (from[k] + from[k + 2] * L) + B[2] * (to[k] - to[k + 2] * L) + B[3] * to[k]); for (let j = -3; j < 4; j++) for (let e = -3; e < 4; e++) { const k = key(Math.floor(p[0]) + e, Math.floor(p[1]) + j); let l = this.reach.get(k); if (!l) this.reach.set(k, l = []); l.push(p); } } from = to; }
    this.soft = new Map(); this.pond = 3048;
  }
  furnish(n) { const f = this.fields[n], put = (L, v) => { for (let i = 0; i < (L || []).length; i += 2) this.things.set(key(f.r[0] + L[i], f.r[1] + L[i + 1]), v); }; put(f.t, 'tree'); put(f.h, 'hedge'); put(f.m, 'rich'); this.memo.clear(); }
  plot(x, y) { const i = x - this.x0, j = y - this.y0; return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : this.grid[j * this.w + i]; }
  land(x, y) { const i = Math.max(0, Math.min(this.w - 1, x - this.x0)), j = Math.max(0, Math.min(this.h - 1, y - this.y0)); return this.lands[j * this.w + i]; }
  kind(x, y) { return LANDS[this.land(x, y)].kind; }
  // For painting: the colours of two lands run into each other where they meet.
  country(x, y) { return this.kind(Math.round(x + (noise(x / 3, y / 3, 60) - .5) * 4), Math.round(y + (noise(x / 3 + 50, y / 3, 61) - .5) * 4)); }
  lakes(x, y) { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, m = (i, j) => { const k = key(i, j); let n = this.soft.get(k); if (n === undefined) { n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (this.plot(i + a, j + b) >= 50 && this.plot(i + a, j + b) < 60) n += 1 / 9; this.soft.set(k, n); } return n; }; return (m(X, Y) * (1 - u) + m(X + 1, Y) * u) * (1 - v) + (m(X, Y + 1) * (1 - u) + m(X + 1, Y + 1) * u) * v; }
  field(x, y) {
    const near = this.reach.get(key(Math.floor(x), Math.floor(y))); let f = -9; if (near) { let d = 9; for (const p of near) { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < d) d = q; } f = .86 - Math.sqrt(d) - this.ends(x, y, 2.3, 9, 20) * 1.3; }
    const l = this.lakes(x, y); if (l > .05) { let v = (noise(x / 4.1, y / 4.1, this.s + this.pond) - .58) * 5.2 - (1 - l) * 4; v -= this.ends(x, y, 2.7, 49, 60) * 1.9; f = Math.max(f, v); } return f;
  }
  way(f) { return WAY[f.o]; }
  // What runs along the right or lower side of a square: the land whose hedge or wall it is, or -1. Gates are gaps.
  seam(x, y, down) { const u = down ? x + 1 : x, v = down ? y : y + 1, a = this.plot(x, y), b = this.plot(u, v); if (a === b) return -1; if (!this.gaps) { this.gaps = new Set(); for (const f of this.fields) { const [dx, dy] = WAY[f.o], p = f.z, q = [p[0] + dx, p[1] + dy]; this.gaps.add(key(...p) + '|' + key(...q)).add(key(...q) + '|' + key(...p)); } } if (this.gaps.has(key(x, y) + '|' + key(u, v)) || this.field(x + (down ? .5 : 0), y + (down ? 0 : .5)) > -.1) return -1; return LANDS[Math.floor(Math.min(a < 0 ? 999 : a, b < 0 ? 999 : b) / 10)].kind; }
  // How close a place is to where a field starts or ends, so that the water leaves room there.
  ends(x, y, r, from, to) { const n = this.plot(Math.round(x), Math.round(y)); let v = 0; for (const i of [n - 1, n, n + 1]) { const q = this.fields[i]; if (q && i >= from && i <= to) for (const [a, b] of [q.a, q.z]) v = Math.max(v, r - Math.hypot(x - a, y - b)); } return v; }
  water(x, y) { return this.field(x, y) > 0; }
  yard(x, y) { return x >= -14 && x <= -7 && y >= -9 && y <= -5; }
  rich(x, y) { return this.things.get(key(x, y)) === 'rich' && this.at(x, y) === ''; }
  at(x, y) { const k = key(x, y); let v = this.memo.get(k); if (v === undefined) { const t = this.things.get(k); v = t === 'tree' || t === 'hedge' ? t : this.water(x, y) ? 'water' : this.yard(x, y) ? 'yard' : this.plot(x, y) < 0 && this.wood(x, y) ? 'tree' : ''; this.memo.set(k, v); } return v; }
  // trees all round the outside, and a few about the farmhouse
  wood(x, y) { if (x >= HOLE.x0 && x < HOLE.x1 && y >= HOLE.y0 && y < HOLE.y1) return (x < -15 || x > -5 || y < -10 || y > -4) && hash(x, y, 9) < .16; const [a, b, c, d] = this.edge, out = Math.max(a - x, x - b + 1, c - y, y - d + 1); return hash(x, y, 9) < (out < 2 ? .1 : .2 + .34 * noise(x / 6, y / 6, 15)); }
}
// The layout of 2 January 2027, whose mark was made in another way before.
const SAME = 149426158;
// One field of it, with everything outside shut.
class Patch {
  constructor(world, n) { this.world = world; this.s = world.s; this.n = n; const f = world.fields[n]; this.wilds = new Map([[key(...f.z), gateLetter(n)]]); for (const [x, y, c] of f.l || []) this.wilds.set(key(f.r[0] + x, f.r[1] + y), c); }
  at(x, y) { return this.world.plot(x, y) !== this.n ? 'shut' : this.wilds.get(key(x, y)) || this.world.at(x, y); }
  rich(x, y) { return this.world.plot(x, y) === this.n && this.world.rich(x, y); }
  kind(x, y) { return this.world.kind(x, y); } country(x, y) { return this.world.country(x, y); } field(x, y) { return this.world.field(x, y); } water(x, y) { return this.world.water(x, y); }
}

/* ---- the letters for a field, drawn from all you own ---- */
// Two in five are vowels, and every blank you own comes along.
export function deal(pool, n, seed) {
  const mix = (L, k) => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(hash(i, seed, k) * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }, take = (L, m, k) => { const out = []; for (let t = 0; out.length < m; t++) out.push(...mix(L, k + t).slice(0, m - out.length)); return out; }, any = pool.filter((c) => c === '*').slice(0, n >> 2), m = n - any.length, v = Math.round(m * .41); return mix([...any, ...take(pool.filter((c) => VOWEL.test(c)), v, 10), ...take(pool.filter((c) => c !== '*' && !VOWEL.test(c)), m - v, 30)], 50);
}

/* ---- what lives on the land ---- */
// Everything here has a place, and some of it moves: [kind, x, y, ...], counted from the corner of its field.
//   gift     plant on it and what is inside is yours: a helper, or a star to spend
//   bee      a word through it pays three times, and then it flies on to its next flower
//   pumpkin  grows by one with every word planted; the letter that lands on it counts that many times
//   mole     nothing grows where it sits, and it digs on with every word; a letter right beside it catches it
//   fish     swims on with every second word; a letter planted on it counts ten times
//   lever    throws open the bars it belongs to, which are the places after its own
export const SEEDLING = 2, GROWN = 9, FISH = 10;
const MOVES = { mole: 1, fish: 2 };

/* ---- one level ---- */
export class Field extends Farm {
  // kit: what the journey so far has given you
  constructor(world, n, kit, has, tries = 0) {
    super(1, has, new Patch(world, n)); const f = world.fields[n]; Object.assign(this, { n, f, world, kit, tries, own: [...kit.pool], level: { ...kit.raise }, size: Math.min(MOSTHAND, HAND + kit.hand), swaps: 9, slots: Math.min(kit.kinds.length, kit.slots), more: 0, won: [], phase: 'plant', hand: [], turn: 0, mixed: 0, mult: new Map(), sweet: new Set(), caught: { bee: 0, pumpkin: 0, mole: 0, fish: 0 } });
    const [X, Y] = f.r, pair = (L) => { const out = []; for (let i = 0; i < L.length; i += 2) out.push([X + L[i], Y + L[i + 1]]); return out; }; this.ice = new Set(pair(f.i || []).map((p) => key(...p))); const gone = kit.gone || [];
    this.folk = (f.x || []).map(([k, ...v], i) => { const P = pair(k === 'gift' ? v.slice(0, 2) : v); return { k, i, s: 0, off: k === 'gift' && gone.includes(i), route: k === 'lever' ? [P[0]] : P, bars: k === 'lever' ? P.slice(1) : null, what: k === 'gift' ? v[2] : null }; });
    this.cells.set(key(...f.a), { c: firstLetter(n), x: f.a[0], y: f.a[1], b: 0 }); this.settle(); this.bag = deal(this.own, f.n + kit.more + Math.min(12, tries * 3), n * 31 + tries * 7 + 5); this.draw(); this.count();
  }
  spring() { this.bag = []; this.hand = []; this.planted = 0; }
  reach() { return 0; }
  hue(c) { return c.x === this.f.z[0] && c.y === this.f.z[1] ? 'blue' : super.hue(c); }
  // Who is where just now, and which bars are still shut.
  settle() { this.here = new Map(); this.bars = new Set(); for (const q of this.folk) if (!q.off) { this.here.set(key(...q.route[q.s]), q); if (q.bars) for (const p of q.bars) this.bars.add(key(...p)); } }
  get size1() { return Math.min(GROWN, SEEDLING + this.turn); }
  who(x, y) { return this.here.get(key(x, y)) || null; }
  times(k) { const v = this.mult.get(k); if (v) return v; const q = this.here.get(k); return !q ? 1 : q.k === 'pumpkin' ? this.size1 : q.k === 'fish' ? FISH : 1; }
  honey(k) { if (this.sweet.has(k)) return true; const q = this.here.get(k); return !!q && q.k === 'bee'; }
  frozen(x, y) { return this.ice.has(key(x, y)) && !this.cells.has(key(x, y)) && !WAY.some(([i, j]) => this.cells.has(key(x + i, y + j))); }
  // Why nothing can grow on a square just now, or ''.
  shut(x, y) { if (!this.here.size && !this.ice.size && !this.bars.size || this.deck(x, y)) return ''; const k = key(x, y), q = this.here.get(k); return this.bars.has(k) ? 'bars' : q && q.k === 'mole' ? 'mole' : this.frozen(x, y) ? 'ice' : ''; }
  open(x, y) { return super.open(x, y) && !this.shut(x, y); }
  get letters() { return this.hand.length + this.bag.length; }
  get keysLeft() { const L = this.f.k || []; let n = 0; for (let i = 0; i < L.length; i += 2) if (!this.cell(this.f.r[0] + L[i], this.f.r[1] + L[i + 1])) n++; return n; }
  get catchLeft() { const k = this.f.lock; return k && k[0] === 'catch' && this.folk.some((q) => q.k === k[2] && !q.off) ? Math.max(0, k[1] - this.caught[k[2]]) : 0; }
  get there() { return this.cells.has(key(...this.f.z)); }
  // what the gate still wants, apart from a word through its letter
  get locked() { const k = this.f.lock; if (!k || this.crossed('castle')) return false; return k[0] === 'keys' ? this.keysLeft > 0 : k[0] === 'catch' ? this.catchLeft > 0 : k[0] === 'worth' ? this.worth < k[1] : k[0] === 'field' ? !this.fields.some((q) => q.cells.length >= k[1]) : false; }
  get opened() { return this.there && !this.locked; }
  get stars() { return this.opened ? 1 + (this.worth >= this.f.s[0] ? 1 : 0) + (this.worth >= this.f.s[1] ? 1 : 0) : 0; }
  // Only a word that runs through the blue letter may touch it, so nobody can wall it in by mistake.
  judge(laid) { const j = super.judge(laid), k = this.f.lock, [X, Y] = this.f.z; if (j.ok && !this.there && !j.wild.some((c) => c.x === X && c.y === Y) && laid.some((c) => Math.abs(c.x - X) + Math.abs(c.y - Y) === 1)) { j.ok = false; j.why = `Only a word that runs through the blue ${gateLetter(this.n).toUpperCase()} can touch it`; } if (j.ok && k && k[0] === 'long' && !this.crossed('castle') && j.wild.some((c) => c.x === this.f.z[0] && c.y === this.f.z[1]) && !j.words.some((r) => r.cells.length >= k[1] && r.cells.some((c) => c.x === this.f.z[0] && c.y === this.f.z[1]))) { j.ok = false; j.why = `This gate only opens for a word of ${k[1]} letters or more`; } return j; }
  plant(laid, j = this.judge(laid)) {
    if (!j.ok) return null; const was = this.opened, keys = this.keysLeft, got = [], fresh = [...laid, ...j.wild], ice = this.ice.size ? [...this.ice].filter((k) => this.frozen(...k.split(',').map(Number))) : [], grown = this.size1;
    const now = new Map(this.here), mult = new Map(this.mult), sweet = new Set(this.sweet); for (const c of fresh) { const k = key(c.x, c.y), q = now.get(k); if (q && q.k !== 'mole') { if (q.k === 'pumpkin') mult.set(k, grown); if (q.k === 'fish') mult.set(k, FISH); if (q.k === 'bee') sweet.add(k); got.push({ k: q.k, i: q.i, x: c.x, y: c.y, what: q.what, n: grown }); } } for (const [k, q] of now) if (q.k === 'mole') { const [x, y] = q.route[q.s]; if (fresh.some((c) => Math.abs(c.x - x) + Math.abs(c.y - y) === 1)) got.push({ k: 'mole', i: q.i, x, y }); }
    this.mult = mult; this.sweet = sweet; const r = super.plant(laid, j); if (!r) return r; if (r.all) this.own.splice(this.own.lastIndexOf('*'), 1); for (const c of r.won) this.won.push(c.x === this.f.z[0] && c.y === this.f.z[1] ? -1 : (this.f.l || []).findIndex(([x, y]) => this.f.r[0] + x === c.x && this.f.r[1] + y === c.y));
    // then everything that moves takes its turn
    this.turn++; r.moved = []; for (const q of this.folk) { if (q.off) continue; const c = got.find((g) => g.i === q.i); if (c && q.k in this.caught) this.caught[q.k]++; if (c && q.k !== 'bee') { q.off = true; continue; } if (!c && !MOVES[q.k]) { if (this.cells.has(key(...q.route[q.s]))) q.off = true; continue; } if (!c && this.turn % MOVES[q.k]) continue; const from = q.route[q.s]; let s = -1; for (let i = 1; i <= q.route.length; i++) { const t = (q.s + i) % q.route.length, [x, y] = q.route[t]; if (!this.cells.has(key(x, y)) && !this.build(x, y) && !(q.k === 'bee' && this.sweet.has(key(x, y)))) { s = t; break; } } if (s < 0) q.off = true; else if (s !== q.s) { q.s = s; r.moved.push({ k: q.k, i: q.i, from, to: q.route[s] }); } } this.settle(); this.count();
    r.opened = !was && this.opened; r.keys = keys - this.keysLeft; r.got = got; r.thaw = ice.map((k) => k.split(',').map(Number)).filter(([x, y]) => !this.frozen(x, y)); r.lands = []; return r;
  }
  /* ---- the helpers: how many you have is kept by the journey ---- */
  // A whole new hand.
  swap() { if (!this.bag.length) return false; this.mixed++; const old = this.hand; this.hand = []; this.draw(); for (const c of old) this.bag.splice(Math.floor(hash(this.bag.length, this.mixed + this.planted * 7, this.n + 41) * (this.bag.length + 1)), 0, c); this.draw(); return true; }
  // Where to head for next: a key or whatever else the gate wants, and otherwise the blue letter. If bars are in the way, the lever first.
  aim(list) {
    if (this.opened) return null; let L = []; const K = this.f.k || [], [X, Y] = this.f.r, lock = this.f.lock && !this.crossed('castle') && this.f.lock[0]; if (lock === 'keys') for (let i = 0; i < K.length; i += 2) if (!this.cell(X + K[i], Y + K[i + 1])) L.push([X + K[i], Y + K[i + 1]]); if (lock === 'catch' && this.catchLeft) for (const q of this.folk) if (!q.off && q.k === this.f.lock[2]) { const p = q.route[q.s]; if (q.k === 'mole') L.push(...WAY.map(([i, j]) => [p[0] + i, p[1] + j]).filter((c) => this.open(...c))); else L.push(p); } if (!L.length) { if (this.there) return null; L.push(this.f.z); }
    const best = (L) => { let b = null; for (const t of L) { const D = this.ways(t); let d = 1e9; for (const q of this.cells.values()) d = Math.min(d, D.get(key(q.x, q.y)) ?? 1e9); for (const q of this.joined) d = Math.min(d, D.get(q) ?? 1e9); if (!b || d < b.d) b = { t, D, d }; } return b; }; let b = best(L); if (b.d === 1e9) { const V = this.folk.filter((q) => q.bars && !q.off).map((q) => q.route[0]); const c = V.length && best(V); if (c && c.d < 1e9) b = c; } b.hooks = this.hooks(list, b.t); b.p = this.promise(b); return b;
  }
  // How far every square is from a place, going round whatever is in the way.
  ways([x, y], over = null) { const memo = this.far ||= new Map(), id = key(x, y) + '|' + this.lay + '|' + this.bars.size; if (!over && memo.has(id)) return memo.get(id); const D = new Map([[key(x, y), 0]]); let q = [[x, y]], n = 0; while (q.length) { const next = []; n++; for (const [a, b] of q) for (const [i, j] of WAY) { const u = a + i, v = b + j, k = key(u, v); if (D.has(k)) continue; const t = this.land.at(u, v); if (!this.deck(u, v) && !(over && over.has(k)) && (this.bars.has(k) || t === 'shut' || t === 'tree' || t === 'hedge' || t === 'yard')) continue; D.set(k, n); next.push([u, v]); } q = next; } if (!over) memo.set(id, D); return D; }
  // Where a building gets you there soonest: every place beside your words is tried, and the one that leaves the fewest squares to go wins.
  suggest(k, goal = null) {
    if (k === 'dove' || !goal || !goal.t) return super.suggest(k, goal); const [X, Y, w, h] = this.f.r, was = Math.min(goal.d, 60), from = new Set([...this.cells.keys(), ...this.joined]); let best = null;
    for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) for (const d of k === 'yard' ? [0] : [0, 1]) {
      const S = squares({ k, x, y, d }); if (!S.some(([a, b]) => WAY.some(([i, j]) => from.has(key(a + i, b + j)))) || !this.room(k, x, y, d)) continue; const over = S.filter((c) => this.shut(...c) || ['tree', 'hedge'].includes(this.land.at(...c))).length, D = over ? this.ways(goal.t, new Set(S.map((c) => key(...c)))) : goal.D; let now = was; for (const s of S) now = Math.min(now, D.get(key(...s)) ?? 99);
      // nearer is better, with room to lay a word across the far end, and no letters alongside to clash with
      const end = S.reduce((m, s) => (D.get(key(...s)) ?? 99) < (D.get(key(...m)) ?? 99) ? s : m), air = WAY.filter(([i, j]) => this.open(end[0] + i, end[1] + j) || this.land.wilds.has(key(end[0] + i, end[1] + j))).length, tight = S.filter(([a, b]) => WAY.some(([i, j]) => this.cells.has(key(a + i, b + j)))).length, v = (was - now) * 1.5 + over * .8 + air * .5 - tight; if (!best || v > best.v) best = { k, x, y, d, v };
    } return best || super.suggest(k, goal);
  }
  // For every letter and every distance from a place: how likely it is that some word could run from that letter through the place.
  hooks(list, [x, y]) {
    const memo = this.hooked ||= new Map(), id = key(x, y) + '|' + this.lay + '|' + this.bars.size; if (memo.has(id)) return memo.get(id); const g = this.land.wilds.get(key(x, y)) || '', T = [0, 1].map(() => Array.from({ length: 15 }, () => new Float64Array(26))), clear = (a, b) => { const t = this.land.at(a, b); return this.deck(a, b) || (t === '' || t === 'water' || isLetter(t)) && !this.bars.has(key(a, b)); }, room = [0, 1].map((d) => [-1, 1].map((e) => { let n = 0; while (n < 7 && clear(x + (d ? 0 : e * (n + 1)), y + (d ? e * (n + 1) : 0))) n++; return n; }));
    const odds = [...'abcdefghijklmnopqrstuvwxyz'].map((c) => 1 - (1 - (this.own.filter((o) => o === c).length + .1) / this.own.length * .9) ** this.size); for (const w of list) { const n = w.length; if (n > 8 || this.f.lock && this.f.lock[0] === 'long' && g && n < this.f.lock[1] && !this.crossed('castle')) continue; let all = 1; for (let i = 0; i < n; i++) all *= odds[w.charCodeAt(i) - 97]; for (let i = 0; i < n; i++) { if (g && w[i] !== g) continue; for (let d = 0; d < 2; d++) if (i <= room[d][0] && n - 1 - i <= room[d][1]) for (let j = 0; j < n; j++) if (j !== i) { const c = w.charCodeAt(j) - 97; T[d][j - i + 7][c] += all / odds[c] / (g ? odds[g.charCodeAt(0) - 97] : 1); } } } memo.set(id, T); return T;
  }
  // How good the chances are of reaching that place with the next word or two, if these letters were laid.
  promise({ t: [x, y], hooks }, laid = []) {
    const on = (a, b) => { const c = this.cell(a, b) || laid.find((q) => q.x === a && q.y === b); return c ? c.c : ''; }, g = this.land.wilds.get(key(x, y)) || ''; let sum = 0; for (const d of [0, 1]) { let part = 0; for (const e of [-1, 1]) for (let n = 1; n < 8; n++) { const c = on(x + (d ? 0 : e * n), y + (d ? e * n : 0)); if (!c) continue; if (n < 2 || !on(x + (d ? 0 : e * (n + 1)), y + (d ? e * (n + 1) : 0))) part += hooks[d][e * n + 7][c.charCodeAt(0) - 97]; else part += .25 * hooks[d][e * n + 7][c.charCodeAt(0) - 97]; break; } const u = on(x - (d ? 1 : 0), y - (d ? 0 : 1)), v = on(x + (d ? 1 : 0), y + (d ? 0 : 1)); if ((u || v) && !(g && this.has(u + g + v))) part *= g ? 0 : .3; sum += part; } return 1 - Math.exp(-sum * 1.6);
  }
  // How far a word would bring you, in round numbers: more is better.
  lean(goal, laid) { let d = 1e9; for (const t of laid) d = Math.min(d, goal.D.get(key(t.x, t.y)) ?? 1e9); const a = laid[0], e = laid[laid.length - 1], [x, y] = goal.t; if (d === 1 && laid.length > 1 && (a.y === e.y ? a.y === y && a.x <= x + 1 && e.x >= x - 1 : a.x === x && a.y <= y + 1 && e.y >= y - 1)) d = 0; const far = (q) => q < 4 ? 3 : q; if (d === 0) return 64; const p = goal.d < 9 || d < 9 ? this.promise(goal, laid) : 0;
    return d === 1 && p < .05 ? -40 : Math.max(-3, far(goal.d) - far(d)) * 4 + (goal.d < 9 || d < 9 ? 46 * (p - goal.p) : 0); }
  // What is built so far, in one word, for remembering ways round.
  get lay() { return this.ground && this.builds.length ? this.plan : ''; }
  // How many buildings you may still put up here, and which of yours are left.
  get spare() { return this.slots + this.more - this.builds.length; }
  kinds4() { const L = this.kit.kinds.filter((k) => !this.builds.some((b) => b.k === k)); return L.length ? L : this.kit.kinds; }
  another() { this.more++; }
  // How many of your buildings these words would be the first to reach.
  over(j) { return this.builds.filter((b) => !b.on && BUILDINGS[b.k].len && squares(b).some(([x, y]) => j.next.has(key(x, y)))).length; }
  raise(k, x, y, d = 0, c = '') { if (this.spare < 1 || !this.room(k, x, y, d) || !this.put(k, x, y, d, c)) return false; this.count(); if (k === 'dove') this.draw(); return true; }
  // Not over anything that lives there, or a key. Ice and bars can be built over. A dove keeps clear of the blue letter.
  room(k, x, y, d = 0) { const Z = this.f.z; if (k === 'dove' && Math.abs(Z[0] - x) + Math.abs(Z[1] - y) < 2) return false; const L = this.f.k || [], [X, Y] = this.f.r; return squares({ k, x, y, d }).every(([a, b]) => { if (this.here.has(key(a, b))) return false; for (let i = 0; i < L.length; i += 2) if (X + L[i] === a && Y + L[i + 1] === b) return false; return true; }) && super.room(k, x, y, d); }
  save() { return JSON.stringify({ turn: this.turn, more: this.more, mixed: this.mixed, mult: [...this.mult], sweet: [...this.sweet], caught: this.caught, folk: this.folk.map((q) => [q.s, q.off ? 1 : 0]), n: this.n, tries: this.tries, cells: [...this.cells.values()].map((c) => [c.c, c.x, c.y, c.b ? 1 : 0]), builds: this.builds, bag: this.bag.join(''), hand: this.hand.join(''), own: this.own.join(''), planted: this.planted, won: this.won, best: this.best }); }
  static load(t, world, kit, has) { const o = JSON.parse(t), f = new Field(world, o.n, kit, has, o.tries); f.cells.clear(); for (const [c, x, y, b] of o.cells) f.cells.set(key(x, y), { c, x, y, b }); for (const k of ['builds', 'planted', 'won', 'best', 'turn', 'mixed', 'caught', 'more']) if (o[k] !== undefined) f[k] = o[k]; f.builds = f.builds.filter((b) => BUILDINGS[b.k].len); f.mult = new Map(o.mult); f.sweet = new Set(o.sweet); f.folk.forEach((q, i) => { q.s = o.folk[i][0]; q.off ||= !!o.folk[i][1]; }); f.settle(); for (const k of ['bag', 'hand', 'own']) f[k] = [...o[k]]; f.count(); return f; }
}

/* ---- the journey: what you have done, and what it has given you ---- */
// After these levels the prize is a building.
export const BUILDAT = [2, 7, 13, 21, 28, 35, 43, 51, 59, 67];
const KINDS = ['plank', 'dove', 'steps', 'garden', 'yard', 'rope', 'rail', 'market', 'pontoon', 'castle'], RARE = 'ucpbmgywfkvjxzq';
// How many of each helper you start with.
export const FIRST = { hint: 3, fresh: 3, undo: 3 };
export const slotsAt = (n) => n < 3 ? 0 : n < 30 ? 1 : n < 60 ? 2 : 3;
// What earlier journeys were given under other names: buildings that stood by themselves, and a way to swap one letter.
const ONCE = { scarecrow: 'plank', well: 'steps', greenhouse: 'garden', windmill: 'rope', dovecote: 'dove', stones: 'yard', bells: 'rail', orchard: 'market', forge: 'pontoon', stables: 'castle' }, now = ([t, v]) => t === 'build' ? [t, ONCE[v] || v] : t === 'swaps' || t === 'help' && v === 'swap' ? ['help', 'fresh'] : [t, v];
export class Journey {
  constructor() { this.at = 0; this.plots = []; this.cards = []; this.tries = 0; this.cur = null; this.old = null; this.due = null; this.tools = { ...FIRST }; this.purse = 0; this.gifts = {}; this.taught = false; this.met = []; }
  /* the helpers: you start with a few, find some in the fields, and buy more with the stars you win */
  use(k) { if (!(this.tools[k] > 0)) return false; this.tools[k]--; return true; }
  buy(k) { if (this.purse < 1 || !(k in FIRST)) return false; this.purse--; this.tools[k]++; return true; }
  // A gift picked up in a field. Each one is given only once, however often the level is played.
  gift(n, i, what) { if (!(what in FIRST)) what = 'star'; const L = this.gifts[n] ||= []; if (L.includes(i)) return false; L.push(i); if (what === 'star') this.purse++; else this.tools[what]++; return true; }
  // Everything you carry into level n.
  kit(n = this.at) {
    const k = { pool: [...START], raise: {}, hand: 0, more: 0, kinds: [], slots: slotsAt(n), gone: this.gifts[n] || [] }, { fields } = this; this.plots.forEach((p, i) => { if (p) for (const g of p.g) { const q = g < 0 ? gateLetter(i) : fields[i].l && fields[i].l[g] && fields[i].l[g][2]; if (q) k.pool.push(q); } });
    for (const c of this.cards) { const [t, v] = c; if (t === 'raise') k.raise[v] = (k.raise[v] || 0) + 1; else if (t === 'vowels') for (const a of 'aeiou') k.raise[a] = (k.raise[a] || 0) + 1; else if (t === 'rares') for (const a of 'bcfghjkmpqvwxyz') k.raise[a] = (k.raise[a] || 0) + 1; else if (t === 'letter') k.pool.push(...v); else if (t === 'build') k.kinds.push(v); else if (t === 'more') k.more += 2; else if (t === 'hand') k.hand++; } return k;
  }
  // Three prizes to choose from after level n.
  offer(n) {
    const k = this.kit(), r = (i) => hash(n, i, 811), many = (t) => this.cards.filter((c) => c[0] === t).length, L = [], add = (c) => { if (!L.some((q) => q.join() === c.join())) L.push(c); }; if (BUILDAT.includes(n)) { const left = KINDS.filter((v) => !k.kinds.includes(v)); for (let i = 0; L.length < Math.min(3, left.length); i++) add(['build', left[Math.min(left.length - 1, Math.floor(r(i) * Math.min(5, left.length)))]]); if (L.length > 2) return L; }
    const big = n % 10 === 9, common = [...'earstinolducmpbghwy'].filter((c) => k.pool.includes(c)), up = (i) => ['raise', common[Math.floor(r(i) ** 1.5 * common.length)]], special = []; if (many('hand') < 3 && big) special.push(['hand', 0]); if (k.pool.filter((c) => c === '*').length < 4) special.push(['letter', '*']); if (many('more') < 5) special.push(['more', 0]); special.push(['help', ['hint', 'fresh', 'undo'][Math.floor(r(9) * 3)]]);
    if (big) { if (many('hand') < 3) add(['hand', 0]); add(['vowels', 0]); add(['rares', 0]); for (const c of special) add(c); } if (L.length > 2) return L.slice(0, 3); add(up(1)); const fresh = [...RARE].filter((c) => !k.pool.includes(c)).slice(0, 4); if (fresh.length && r(2) < .8) add(['letter', fresh[Math.floor(r(3) * fresh.length)]]); else add(['letter', ['ss', 'er', 'st', 'in', 'ed', 'al', 'ou', 'ch'][Math.floor(r(5) * 8)]]); if (special.length && r(6) < .8) add(special[Math.floor(r(7) * special.length)]); for (let i = 20; L.length < 3 && i < 90; i++) add(up(i)); return L.slice(0, 3);
  }
  field(has, n = this.at) { return new Field(this.world, n, this.kit(n), has, n === this.at ? this.tries : 0); }
  // A field is finished: keep it if it is the best you have done there. Gives how many prizes you have earned.
  finish(f) {
    const old = this.plots[f.n], first = !old, g = [...new Set([...(old ? old.g : []), ...f.won])], better = first || f.stars > old.s || f.stars === old.s && f.worth > old.w, was = old ? old.s : 0; if (better) this.plots[f.n] = { c: [...f.cells.values()].map((c) => [c.c, c.x, c.y, c.b ? 1 : 0]), b: f.builds, w: f.worth, s: f.stars, g }; else old.g = g; const won = Math.max(0, f.stars - was); this.purse += won; if (f.n === this.at) { this.at++; this.tries = 0; this.cur = null; } else this.old = null;
    const picks = (first ? 1 : 0) + (f.stars === 3 && was < 3 ? 1 : 0); this.due = picks ? { n: f.n, picks, again: !first, offer: this.offer(first ? f.n : f.n + 200) } : null; return { picks, first, better, won };
  }
  take(i) { const d = this.due; if (!d || !d.offer[i]) return false; this.cards.push(d.offer[i]); if (d.offer[i][0] === 'help') this.tools[d.offer[i][1]] += 3; d.offer.splice(i, 1); if (--d.picks <= 0 || !d.offer.length) this.due = null; return true; }
  get stars() { return this.plots.reduce((n, p) => n + (p ? p.s : 0), 0); }
  get worth() { return this.plots.reduce((n, p) => n + (p ? p.w : 0), 0); }
  save() { return JSON.stringify({ v: 2, sig: this.world.sig, tools: this.tools, purse: this.purse, gifts: this.gifts, taught: this.taught, met: this.met, at: this.at, plots: this.plots, cards: this.cards, tries: this.tries, cur: this.cur, old: this.old, due: this.due }); }
  static load(t, world) { const j = new Journey(); j.world = world; if (t) { const o = JSON.parse(t); if (o.v === 1 || o.v === 2) Object.assign(j, { at: o.at, plots: o.plots, cards: o.cards, tries: o.tries, cur: o.cur, old: o.old || null, due: o.due });
      // from before there were helpers: every star you have won is there to spend
      if (o.v === 1) { j.purse = j.stars; for (const c of j.cards) if (c[0] === 'swaps') j.tools.fresh += 3; } else if (o.v === 2) Object.assign(j, { tools: { ...FIRST, ...o.tools }, purse: o.purse, gifts: o.gifts || {}, taught: !!o.taught, met: o.met || [] });
      // swaps are gone: each one left is a star to spend on something else
      if (j.tools.swap !== undefined) { j.purse += j.tools.swap; delete j.tools.swap; j.met = j.met.filter((k) => k !== 'builds'); } j.cards = (j.cards || []).map(now); if (j.due) j.due.offer = j.due.offer.map(now);
      // the fields have been laid out afresh since: keep the stars and letters, and let the words go
      for (const p of j.plots) if (p) p.b = p.b.filter((b) => BUILDINGS[b.k].len); const same = o.sig === world.sig || o.sig === 471856339 && world.sig === SAME; if (!same) { j.cur = j.old = null; for (const p of j.plots) if (p) { p.c = []; p.b = []; } }
      // stars take fewer points than they once did: whatever your best already earns is yours
      if (same) j.plots.forEach((p, n) => { const f = world.fields[n]; if (!p || !f) return; const s = 1 + (p.w >= f.s[0] ? 1 : 0) + (p.w >= f.s[1] ? 1 : 0); if (s > p.s) { j.purse += s - p.s; j.risen = (j.risen || 0) + s - p.s; p.s = s; } }); } return j; }
  get fields() { return this.world.fields; }
}
