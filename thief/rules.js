// The rules, with no screen: a word is a thing if it has a drawing, or is a plain plural of one.
import { things } from './art.js';
const NOT_PLURAL = new Set(['mice']);
const has = (w) => Object.hasOwn(things, w);
export const single = (w) => !has(w) && w.length > 2 && w.endsWith('s') && has(w.slice(0, -1)) && !NOT_PLURAL.has(w.slice(0, -1)) && !/(s|x|z|ch|sh)$/.test(w.slice(0, -1)) ? w.slice(0, -1) : null;
export const isThing = (w) => has(w) || !!single(w);
export const without = (w, i) => w.slice(0, i) + w.slice(i + 1);
export const fits = (w, c) => [...new Set([...Array(w.length + 1)].map((_, i) => w.slice(0, i) + c + w.slice(i)))].filter(isThing);
export const met = (words, goals) => goals.every((g) => words.includes(g.word));
export function moves(words) {
  const out = [];
  words.forEach((a, i) => { for (let k = 0; k < a.length; k++) { const left = without(a, k); if (!isThing(left)) continue; words.forEach((b, j) => { if (j !== i) for (const made of fits(b, a[k])) { const next = words.slice(); next[i] = left; next[j] = made; out.push({ from: i, at: k, letter: a[k], to: j, made, next }); } }); } });
  return out;
}
// Fewest moves from here to the wishes, as a list of moves.
export function solve(words, goals) {
  const seen = new Set([words.join()]); let edge = [{ words, path: [] }];
  while (edge.length) {
    const next = [];
    for (const e of edge) { if (met(e.words, goals)) return e.path; for (const m of moves(e.words)) { const k = m.next.join(); if (!seen.has(k)) { seen.add(k); next.push({ words: m.next, path: [...e.path, m] }); } } }
    edge = next;
  }
  return null;
}
