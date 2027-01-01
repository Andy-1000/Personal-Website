// The board and its rules, with no drawing in it, so bots can play it too (_src/lightbox/bot.mjs).
// Swap two neighbours to make a word. Words stay lit and locked, and words that share a
// letter are joined. Popping clears every lit word; the letters above fall and new ones drop in.
import lists from './words.js';

export const N = 7, SWAPS = 20, LONG = 5;
export const WORTH = { a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1, m: 3, n: 1, o: 1, p: 3, qu: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8, y: 4, z: 10 };
const VOWELS = { a: 30, e: 38, i: 24, o: 25, u: 11 };
const OTHERS = { t: 24, s: 20, r: 22, n: 19, l: 17, d: 15, p: 13, m: 11, b: 11, c: 12, g: 11, h: 9, w: 7, k: 6, f: 7, y: 7, v: 3.5, x: 1.6, j: 1.6, z: 1.6, qu: 1 };
export const TUNE = { vowels: 0.4, luck: 0.06, least: 8 };

const words = new Map();                                     // word -> is it an everyday one?
for (const [n, easy, rest] of lists) for (const [s, e] of [[easy, true], [rest, false]]) for (let i = 0; i < s.length; i += n) words.set(s.substr(i, n), e);
export const isWord = (w) => words.has(w), isEasy = (w) => words.get(w) === true;
const AZ = 'abcdefghijklmnopqrstuvwxyz'.split('');

export class Board {
  constructor(rng = Math.random) { this.rng = rng; this.id = 0; this.g = new Array(N * N).fill(null); this.glows = []; this.left = SWAPS; this.score = 0; this.fill(); }
  tile(ch) { return { id: ++this.id, ch, wild: false }; }
  letter(i) { const t = this.g[i]; return t ? t.ch : ''; }
  worth(t) { return t.wild ? 0 : WORTH[t.ch]; }
  lit(i) { return this.glows.some((g) => g.cells.has(i)); }
  pick(bag) { let sum = 0; for (const k in bag) sum += bag[k]; let x = this.rng() * sum; for (const k in bag) if ((x -= bag[k]) < 0) return k; return 'e'; }
  draw() { let v = 0, n = 0; for (const t of this.g) if (t && t.ch !== '?') { n++; if (VOWELS[t.ch]) v++; } const now = n ? v / n : TUNE.vowels; return this.pick(this.rng() < TUNE.vowels + (TUNE.vowels - now) * 1.6 ? VOWELS : OTHERS); }

  /* finding words */
  line(i, down) { const r = (i / N) | 0, c = i % N; return Array.from({ length: N }, (_, k) => (down ? k * N + c : r * N + k)); }
  // every word on one line that runs through place k (or anywhere, if k is left out)
  read(cells, k = -1) {
    const out = [];
    for (let a = 0; a <= N - 3; a++) for (let b = a + 3; b <= N; b++) {
      if (k >= 0 && (k < a || k >= b)) continue;
      const part = cells.slice(a, b), L = part.map((i) => this.letter(i)), w = L.indexOf('?');
      if (w < 0) { const s = L.join(''); if (words.has(s)) out.push({ cells: part, text: s, easy: words.get(s) }); continue; }
      if (L.indexOf('?', w + 1) >= 0) continue;              // one wild tile to a word
      for (const z of AZ) { L[w] = z; const s = L.join(''); if (words.has(s)) out.push({ cells: part, text: s, easy: words.get(s), wild: part[w], as: z }); }
    }
    return out;
  }
  points(w) { let p = 0; for (const i of w.cells) p += this.worth(this.g[i]); return p; }
  rank(w) { return w.cells.length * 1000 + (w.easy ? 500 : 0) + this.points(w); }
  best(list) { let top = null, t = -1; for (const w of list) { const s = this.rank(w); if (s > t) { t = s; top = w; } } return top; }
  // the longest word each way through the two swapped tiles
  made(a, b) {
    const set = []; let found;
    for (;;) {                                               // a star takes the letter that makes the best word, then the lines are read again
      found = []; for (const i of [a, b]) for (const down of [false, true]) { const cells = this.line(i, down), w = this.best(this.read(cells, cells.indexOf(i))); if (w) { w.down = down; found.push(w); } }
      const star = this.best(found.filter((w) => w.as)); if (!star) break; this.g[star.wild].ch = star.as; set.push(star.wild);
    }
    const keep = found.filter((w, n) => !found.some((v, m) => m !== n && v.down === w.down && w.cells.every((i) => v.cells.includes(i)) && (v.cells.length > w.cells.length || m < n)));
    return { words: keep, set };
  }
  near(a, b) { const d = Math.abs(a - b); return d === N || (d === 1 && ((a / N) | 0) === ((b / N) | 0)); }
  free(a, b) { return this.near(a, b) && this.g[a] && this.g[b] && !this.lit(a) && !this.lit(b); }
  flip(a, b) { const t = this.g[a]; this.g[a] = this.g[b]; this.g[b] = t; }

  /* playing */
  swap(a, b) {
    if (!this.free(a, b) || this.left < 1) return null;
    this.flip(a, b); const { words: made } = this.made(a, b); if (!made.length) { this.flip(a, b); return null; }
    this.left--; const grown = [];
    for (const w of made) {
      const on = this.glows.filter((g) => w.cells.some((i) => g.cells.has(i))), g = { words: [w], made: 1, cells: new Set(w.cells) };
      for (const o of on) { g.words.push(...o.words.filter((v) => !(v.down === w.down && v.cells.every((i) => w.cells.includes(i))))); g.made += o.made; for (const i of o.cells) g.cells.add(i); }
      this.glows = this.glows.filter((o) => !on.includes(o)); this.glows.push(g); grown.push(g); w.joined = on.length;
    }
    return { words: made, glow: grown[grown.length - 1] };
  }
  sum(g) { return g.words.reduce((s, w) => s + this.points(w), 0); }
  value(g) { return this.sum(g) * g.made; }
  total() { return this.glows.reduce((s, g) => s + this.value(g), 0); }
  // letters worth 4 or 5 take out the four beside them, and 8 or 10 all eight around; those can set off others
  blast(start) {
    const gone = new Set(start), waves = []; let edge = [...start];
    while (edge.length) { const next = []; for (const i of edge) { const v = this.worth(this.g[i]); if (v < 4) continue; const r = (i / N) | 0, c = i % N; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { if ((!x && !y) || (v < 8 && x && y)) continue; const R = r + y, C = c + x, j = R * N + C; if (R < 0 || C < 0 || R >= N || C >= N || gone.has(j)) continue; gone.add(j); next.push(j); } } if (next.length) waves.push(next); edge = next; }
    return { gone, waves };
  }
  pop() {
    if (!this.glows.length) return null;
    const glows = this.glows, cells = new Set(glows.flatMap((g) => [...g.cells])), won = this.total(), all = glows.flatMap((g) => g.words);
    return this.clear(cells, all, won, glows);
  }
  clear(cells, all, won, glows) {
    const { gone, waves } = this.blast(cells); let extra = 0; for (const i of gone) if (!cells.has(i)) extra += this.worth(this.g[i]);
    const wilds = Math.min(2, all.filter((w) => w.cells.length >= LONG).length); this.owed = (this.owed || 0) + wilds;
    for (const i of gone) this.g[i] = null; this.glows = []; this.score += won + extra;
    return { cells, waves, gone, words: all, won, extra, glows, wilds };
  }
  // letters fall, new ones arrive, and any everyday word they happen to make comes back as luck
  settle() { this.drop(); this.fill(); while (!this.swaps().length) { this.g.fill(null); this.fill(); } }
  lucky() {
    const all = []; for (let k = 0; k < N; k++) for (const down of [false, true]) { const c = this.line(down ? k : k * N, down); let list = this.read(c).filter((w) => w.easy && !w.as); while (list.length) { const w = this.best(list); w.down = down; all.push(w); list = list.filter((v) => !v.cells.some((i) => w.cells.includes(i))); } }
    if (!all.length) return null; const won = all.reduce((s, w) => s + this.points(w), 0);
    return { words: all, go: () => this.clear(new Set(all.flatMap((w) => w.cells)), all, won, []) };
  }
  drop() { for (let c = 0; c < N; c++) { let to = N - 1; for (let r = N - 1; r >= 0; r--) { const t = this.g[r * N + c]; if (t) { this.g[r * N + c] = null; this.g[to * N + c] = t; to--; } } } }
  fill() {
    const spots = []; this.g.forEach((t, i) => { if (!t) spots.push(i); }); if (!spots.length) return;
    for (const i of spots) this.g[i] = this.tile(this.draw());
    while (this.owed > 0) { const s = spots.filter((i) => !this.g[i].wild); if (!s.length) break; const t = this.g[s[(this.rng() * s.length) | 0]]; t.wild = true; t.ch = '?'; this.owed--; }
    const lucky = this.glows.length === 0 && this.id > N * N && this.rng() < TUNE.luck; let bestSet = null, most = -1;
    for (let go = 0; go < 24; go++) {
      if (go) for (const i of spots) if (!this.g[i].wild) { this.g[i].ch = 'e'; this.g[i].ch = this.draw(); }
      if (!lucky) this.clean(spots); const n = this.swaps(true).length; if (n > most) { most = n; bestSet = spots.map((i) => this.g[i].ch); } if (n >= TUNE.least) break;
    }
    spots.forEach((i, k) => { this.g[i].ch = bestSet[k]; });
  }
  // change new letters that would land as a word straight away
  clean(spots) {
    for (let go = 0; go < 80; go++) {
      let bad = -1;
      for (const i of spots) { if (this.g[i].wild) continue; for (const d of [false, true]) { const c = this.line(i, d); if (this.read(c, c.indexOf(i)).some((w) => !w.as)) bad = i; } if (bad >= 0) break; }
      if (bad < 0) return; this.g[bad].ch = this.draw();
    }
  }
  // every swap that makes a word; with easy, only swaps that make an everyday one
  swaps(easy = false) {
    const out = [];
    for (let a = 0; a < N * N; a++) for (const b of [a + 1, a + N]) {
      if (b >= N * N || !this.free(a, b)) continue; this.flip(a, b); const { words: made, set } = this.made(a, b);
      if (made.length && (!easy || made.some((w) => w.easy))) out.push({ a, b, words: made.map((w) => ({ ...w, pts: this.points(w) })), joins: made.some((w) => w.cells.some((i) => i !== a && i !== b && this.lit(i))) });
      for (const i of set) this.g[i].ch = '?'; this.flip(a, b);
    }
    return out;
  }
}
