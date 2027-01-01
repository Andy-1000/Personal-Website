// Plays whole farms with no screen, to see how fast letters come and whether anyone gets stuck.
//   node _src/farm/bot.mjs [farms=6] [days=120] [skill: weak|good] [seed offset]
// The weak player knows everyday words and thinks of a few each day; the good one knows more and looks harder.
import { readFileSync } from 'node:fs'; import { Farm } from '../../farm/rules.js';
const [N = 6, DAYS = 120, who = 'weak'] = process.argv.slice(2), at = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').split(/\s+/).filter(Boolean);
const nouns = at('nouns.txt').filter((w) => w.length > 2), base = at('base.txt'), rnd = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223 | 0) >>> 0) / 4294967296;
const mid = (L) => { const a = [...L].sort((p, q) => p - q); return a.length ? a[a.length >> 1] : NaN; }, marks = [6, 7, 8, 10, 12, 15, 20, 26], out = {}, rest = [], run = [], opts = [], full = [], lens = [], gave = [];
for (const m of marks) out[m] = [];
for (let g = 0; g < +N; g++) {
  const R = rnd(g * 7919 + 17), farm = new Farm(g * 131 + 7 + (+process.argv[5] || 0)), vocab = [...new Set([...nouns, ...base.filter((w) => who === 'good' ? w.length < 9 && R() < .5 : w.length < 6 && R() < .18)])], looks = who === 'good' ? 120 : 18; let rests = 0, dry = 0, worst = 0;
  for (let t = 0; t < +DAYS; t++) {
    const have = new Set([...farm.tamed, ...farm.next().filter((q) => q.far < 7).map((q) => q.c)]), can = vocab.filter((w) => { if (farm.used.has(w)) return false; let miss = 0; const b = { ...farm.barn }; for (const c of w) { if (!have.has(c)) return false; if (b[c] > 0) b[c]--; else miss++; } return miss <= 2; });
    for (let i = can.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [can[i], can[j]] = [can[j], can[i]]; } let best = null, seen = 0;
    for (const w of can) { if (seen >= looks) break; const p = farm.places(w)[0]; if (!p || p.short) continue; seen++; if (!best || p.gain > best.gain) best = p; }
    const q = Math.floor(t / 10); (opts[q] ||= []).push(seen); (full[q] ||= []).push(farm.stored);
    if (best) { const r = farm.plant(best); gave.push(r.got.length); lens.push(best.w.length); dry = 0; } else { rests++; worst = Math.max(worst, ++dry); const id = farm.ripest(); if (id >= 0) farm.rest(id); } farm.sleep(); for (const m of marks) if (farm.tamed.length >= m && out[m][g] === undefined) out[m][g] = farm.day;
  }
  rest.push(rests); run.push(worst); if (!g) { const f = Farm.load(farm.save()); if (f.cells.size !== farm.cells.size || f.stored !== farm.stored || JSON.stringify(f.next()) !== JSON.stringify(farm.next())) console.log('!! a saved farm comes back different'); }
}
const mean = (L) => (L.reduce((a, b) => a + b, 0) / L.length).toFixed(1); console.log(who, 'player,', N, 'farms of', DAYS, 'days'); for (const m of marks) { const L = out[m].filter((v) => v !== undefined); if (L.length) console.log(`  ${String(m).padStart(2)} letters: day ${mid(L)}  (${Math.min(...L)} to ${Math.max(...L)}, ${L.length} of ${N} farms)`); }
console.log('  days spent only gathering:', rest.join(' '), '| longest run:', run.join(' ')); console.log('  words that fit, by ten days:', opts.map(mid).join(' ')); console.log('  letters in the barn:', full.map(mid).join(' ')); console.log('  word length', mean(lens), '| letters gathered per word', mean(gave));
