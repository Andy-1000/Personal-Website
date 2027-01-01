// Checks every puzzle and lists the real words a player can spell that have no drawing.
// Run: node _src/thief/words.mjs [path to an en_US.dic]   Add --write to store the list in thief/puzzles.js.
import fs from 'fs';
const here = new URL('../../thief/', import.meta.url);
const { puzzles } = await import(new URL('puzzles.js', here)); const { moves, solve, isThing, without, met } = await import(new URL('rules.js', here));
const dic = process.argv.slice(2).find(a => a.endsWith('.dic')) || 'C:/Program Files/RStudio/resources/app/resources/dictionaries/en_US.dic';
const real = new Set();
for (const l of fs.readFileSync(dic, 'latin1').split(/\r?\n/)) { const [w, f] = l.split('/'); if (/^[a-z]{2,}$/.test(w)) { real.add(w); if (f?.includes('S')) real.add(w.endsWith('y') ? w.slice(0, -1) + 'ies' : w + (/[sxz]$|[cs]h$/.test(w) ? 'es' : 's')); } }
const undrawn = new Set();
for (const p of puzzles) {
  const seen = new Map([[p.start.join(), p.start]]), list = [p.start]; for (const s of list) for (const m of moves(s)) if (!seen.has(m.next.join())) { seen.set(m.next.join(), m.next); list.push(m.next); }
  const path = solve(p.start, p.goals); const ends = list.filter(s => met(s, p.goals)); const stuck = list.filter(s => !solve(s, p.goals)).length;
  console.log(`${p.name}: ${path.length} moves, ${list.length} states, ${stuck} stuck, first moves: ${moves(p.start).map(m => `${m.letter}>${p.start[m.to]}=${m.next.join('+')}`).join(' | ')}`); console.log('   ', path.map(m => `${m.letter}: ${m.next.join(' ')}`).join(' / '), '| endings', ends.map(e => e.join('+')).join(', '));
  for (const s of list) s.forEach((w, i) => { for (let k = 0; k < w.length; k++) { const l = without(w, k); if (real.has(l) && !isThing(l)) undrawn.add(l); s.forEach((b, j) => { if (j !== i) for (let q = 0; q <= b.length; q++) { const t = b.slice(0, q) + w[k] + b.slice(q); if (real.has(t) && !isThing(t)) undrawn.add(t); } }); } });
}
const words = [...undrawn].sort().join(' '); console.log(undrawn.size, 'real but not drawn:', words);
if (process.argv.includes('--write')) { const f = new URL('puzzles.js', here); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/realWords = new Set\('.*?'/, `realWords = new Set('${words}'`)); }
