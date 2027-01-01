// Draws every sample with its bones, to check the rigging by eye: node sheet.mjs out.html
import { writeFileSync } from 'node:fs'; import { makeRig, nameOf } from '../../beasts/rig.js'; import { SAMPLES, draw } from './samples.mjs';
const COL = { leg: '#c0392b', wing: '#2471a3', head: '#d68910', tail: '#1e8449', arm: '#7d3c98', frill: '#909497' }; let h = ''; let tt = 0;
for (const k of Object.keys(SAMPLES)) {
  const d = draw(k), t0 = performance.now(), r = makeRig(d.strokes, d.eye), ms = performance.now() - t0; tt += ms; const S = 260 / Math.max(r.w, r.h, 60), X = (x) => (150 + x * S).toFixed(1), Y = (y) => (150 + y * S).toFixed(1), nm = nameOf(r);
  let s = ''; for (let i = 0; i < r.tris.length; i += 3) s += `<polygon points="${[0, 1, 2].map((q) => { const v = r.verts[r.tris[i + q]]; return X(v.x) + ',' + Y(v.y); }).join(' ')}" fill="#dfe8e0"/>`;
  for (const q of r.strokes) for (let i = 1; i < q.p.length; i++) { const b = q.b[i], c = b.l <= -2 ? '#000' : b.l === -1 ? '#333' : r.spine ? '#1e8449' : COL[r.limbs[b.l].kind]; s += `<line x1="${X(q.p[i - 1][0])}" y1="${Y(q.p[i - 1][1])}" x2="${X(q.p[i][0])}" y2="${Y(q.p[i][1])}" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".75"/>`; }
  for (const l of [...r.limbs, ...(r.spine ? [r.spine] : [])]) s += `<polyline points="${l.chain.map((p) => X(p[0]) + ',' + Y(p[1])).join(' ')}" fill="none" stroke="#000" stroke-width="1.2"/><circle cx="${X(l.chain[0][0])}" cy="${Y(l.chain[0][1])}" r="4" fill="#fff" stroke="#000"/>`;
  for (const p of r.hull) s += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="1.6" fill="magenta"/>`; s += `<circle cx="${X(r.eye.x)}" cy="${Y(r.eye.y)}" r="5" fill="#fff" stroke="red" stroke-width="2"/>`;
  h += `<figure><svg width="300" height="300">${s}</svg><figcaption><b>${k}</b> ${r.move} L${r.legs.length} ${r.limbs.map((l) => l.kind[0]).join('')} w${r.wheels.length}<br>${nm.name} (${nm.kind})<br>m ${r.mass.toFixed(2)} lift ${(r.sail / (r.mass * 5200)).toFixed(2)} fl ${r.float.toFixed(2)} ${ms.toFixed(0)}ms</figcaption></figure>`;
}
writeFileSync(process.argv[2], `<style>body{margin:8px;display:grid;grid-template-columns:repeat(6,1fr);gap:4px;font:14px sans-serif}figure{margin:0;border:1px solid #ccc}</style>${h}`); console.log('ms', tt.toFixed(0));
