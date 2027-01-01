// The title, as brush strokes. Each letter is also a beast.
const L = {
  I: [[[.3, 0], [.28, .5], [.3, 1]]],
  n: [[[.08, .42], [.11, .7], [.08, 1]], [[.1, .64], [.28, .44], [.5, .46], [.58, .7], [.58, 1]]],
  k: [[[.1, 0], [.12, .5], [.08, 1]], [[.56, .42], [.34, .6], [.12, .72]], [[.26, .66], [.44, .86], [.64, 1]]],
  B: [[[.12, 0], [.14, .5], [.1, 1]], [[.1, .03], [.42, -.01], [.6, .2], [.46, .42], [.15, .47]], [[.15, .47], [.56, .5], [.7, .75], [.5, .98], [.1, .99]]],
  e: [[[.13, .71], [.36, .7], [.56, .64], [.48, .45], [.27, .42], [.09, .66], [.18, .95], [.4, 1.01], [.62, .9]]],
  a: [[[.54, .5], [.3, .42], [.08, .68], [.2, .98], [.42, .9], [.55, .55]], [[.57, .43], [.55, .78], [.66, 1]]],
  s: [[[.5, .5], [.3, .42], [.12, .55], [.3, .7], [.5, .83], [.36, 1.01], [.08, .95]]],
  t: [[[.3, .12], [.29, .6], [.34, .93], [.56, .98]], [[.08, .43], [.3, .41], [.54, .4]]],
};
const W = { I: .5, n: .72, k: .7, B: .84, e: .74, a: .78, s: .64, t: .64, ' ': .42 };
const EYE = { I: [.3, .1], n: [.44, .5], k: [.11, .1], B: [.42, .2], e: [.4, .55], a: [.3, .6], s: [.36, .5], t: [.3, .22] };
const smooth = (p) => { const o = [], at = (i) => p[Math.max(0, Math.min(p.length - 1, i))]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 7; k++) { const t = k / 7, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); } o.push(p[p.length - 1]); return o; };
// letters laid out around x, sitting on y, each with its strokes and where its eye goes
export function write(text, x, y, h) {
  const gap = h * 0.02; let w = 0; for (const c of text) w += W[c] * h + gap; let cx = x - w / 2; const out = [];
  for (const c of text) { if (L[c]) out.push({ c, strokes: L[c].map((s) => { const p = smooth(s), n = p.length; return { ink: 0, p: p.map(([a, b], i) => { const t = i / (n - 1), pr = 0.55 + 0.55 * Math.sin(Math.min(1, t * 1.6 + 0.16) * Math.PI * 0.62) - 0.42 * t * t; return [cx + a * h, y - h + b * h, h * 0.105 * pr]; }) }; }), eye: { x: cx + EYE[c][0] * h, y: y - h + EYE[c][1] * h } }); cx += W[c] * h + gap; }
  return out;
}
