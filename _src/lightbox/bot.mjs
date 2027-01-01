// Plays the board without drawing it, to see how often words turn up and whether building beats popping at once.
// Run: node _src/lightbox/bot.mjs [games per player]
import { Board, TUNE } from '../../lightbox/rules.js';
const games = +process.argv[2] || 60; for (const a of process.argv.slice(3)) { const [k, v] = a.split('='); TUNE[k] = +v; }
const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// eye: how likely the player is to notice each everyday swap; rarer words are seen a fifth as often
const players = { 'pops each word': { build: 0, eye: 0.3 }, 'pops at two': { build: 2, eye: 0.3 }, 'pops at three': { build: 3, eye: 0.3 }, 'builds all it can': { build: 99, eye: 0.3 }, 'builds, sharp eye': { build: 99, eye: 0.8 }, 'builds, weak eye': { build: 99, eye: 0.12 } };
const avg = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1), pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * p)];
const start = { all: [], easy: [], len: {} }, t0 = Date.now(); let worst = 0;
for (const [name, p] of Object.entries(players)) {
  const S = { score: [], made: [], pops: [], luck: [], gone: [], wild: 0, stuck: 0, long: 0, words: 0, top: [], most: 0, built: 0, blown: 0, fluke: 0 };
  for (let n = 0; n < games; n++) {
    const rng = seeded(n * 7919 + 13), b = new Board(rng); let top = 0, pops = 0;
    const pop = () => { const r = b.pop(); if (!r) return; pops++; top = Math.max(top, r.won); S.made.push(Math.max(...r.glows.map((g) => g.made))); S.most = Math.max(S.most, S.made.at(-1)); let gone = r.gone.size, w = 0; S.wild += r.wilds; S.built += r.won; S.blown += r.extra; const t = performance.now(); b.settle(); for (let l; (l = b.lucky()); ) { w++; const c = l.go(); S.fluke += c.won + c.extra; gone += c.gone.size; b.settle(); if (w > 30) throw Error('endless luck'); } worst = Math.max(worst, performance.now() - t); S.luck.push(w); S.gone.push(gone); if (b.g.some((x) => !x)) throw Error('hole'); };
    while (b.left > 0) {
      const all = b.swaps(), easy = all.filter((s) => s.words.some((w) => w.easy)); if (!b.glows.length) { start.all.push(all.length); start.easy.push(easy.length); for (const s of easy) { const L = Math.max(...s.words.map((w) => w.cells.length)); start.len[L] = (start.len[L] || 0) + 1; } }
      const seen = all.filter((s) => rng() < (s.words.some((w) => w.easy) ? p.eye : p.eye / 5)), worth = (s) => s.words.reduce((t, w) => t + w.pts + w.cells.length * 2, 0) + rng();
      const big = b.glows.length ? Math.max(...b.glows.map((g) => g.made)) : 0, joins = seen.filter((s) => s.joins);
      if (big && (big >= p.build || (!joins.length && p.build))) { if (!joins.length) S.stuck++; pop(); continue; } if (big && !p.build) { pop(); continue; }
      const from = joins.length ? joins : seen.length ? seen : all; if (!from.length) { if (big) { pop(); continue; } throw Error('no swaps at all'); }
      const s = from.reduce((x, y) => (worth(y) > worth(x) ? y : x)); const r = b.swap(s.a, s.b); S.words += r.words.length; S.long += r.words.filter((w) => w.cells.length >= 5).length;
    }
    pop(); S.score.push(b.score); S.pops.push(pops); S.top.push(top);
  }
  console.log(`${name.padEnd(18)} score ${avg(S.score).toFixed(0).padStart(5)} (${pct(S.score, 0.1)}-${pct(S.score, 0.9)})  from words ${(S.built / games).toFixed(0)}, blasts ${(S.blown / games).toFixed(0)}, luck ${(S.fluke / games).toFixed(0)}  pops ${avg(S.pops).toFixed(1)}  words per build ${avg(S.made).toFixed(1)}, most ${S.most}  best pop ${avg(S.top).toFixed(0)}  lucky waves per pop ${avg(S.luck).toFixed(2)}  cleared per pop ${avg(S.gone).toFixed(0)}  long words per game ${(S.long / games).toFixed(1)}`);
}
console.log(`fresh board: ${avg(start.all).toFixed(0)} swaps make a word, ${avg(start.easy).toFixed(0)} an everyday one (fewest ${Math.min(...start.easy)}); longest word lengths`, start.len, `slowest settle ${worst.toFixed(0)} ms, took ${((Date.now() - t0) / 1000).toFixed(0)} s`);
