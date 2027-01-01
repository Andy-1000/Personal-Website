// Plays a few real swaps at several screen sizes at once and saves pictures. Run: node _src/lightbox/look.mjs <folder> [WxH,...]
import { launch, open, ready, spot, problems } from './open.mjs'; import fs from 'node:fs';
const out = process.argv[2], sizes = (process.argv[3] || '1440x900,390x844,844x390,820x1180').split(',').map((s) => s.split('x').map(Number)); fs.mkdirSync(out, { recursive: true }); const b = await launch();
await Promise.all(sizes.map(async ([W, H]) => {
  const p = await open(b, W, H), tag = `${W}x${H}`, shot = (n) => p.screenshot({ path: `${out}/${tag}-${n}.png` }); await ready(p); await shot('1-start');
  for (let n = 0; n < 4; n++) { const s = await p.evaluate(() => { const l = lightbox.G.B.swaps(true), j = l.filter((x) => x.joins); return (j.length ? j : l).sort((a, b) => b.words[0].cells.length - a.words[0].cells.length)[0]; }); if (!s) break; const [x, y] = await spot(p, s.a), [u, v] = await spot(p, s.b); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + u) / 2, (y + v) / 2, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(120); await ready(p); if (n === 0) await shot('2-first'); }
  await p.waitForTimeout(300); await shot('3-built'); await p.click('#pop'); await p.waitForTimeout(330); await shot('4-popping'); await ready(p); await shot('5-after');
  await p.evaluate(async () => { const L = lightbox; L.G.B.left = 1; const s = L.G.B.swaps(true)[0]; await L.swap(s.a, s.b); }); await p.waitForFunction(() => lightbox.G.over); await p.waitForTimeout(600); await shot('6-end');
  const bad = await p.evaluate(() => { const o = []; if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) o.push('page scrolls'); for (const id of ['nums', 'box', 'lit', 'pop', 'tools', 'again']) { const r = document.getElementById(id).getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) o.push(`${id} off screen ${Math.round(r.top)}-${Math.round(r.bottom)}`); } return o; }); bad.forEach((t) => problems.push(`${tag} ${t}`));
  console.log(tag, 'done, tile', (await spot(p, 0))[2].toFixed(0));
}));
await b.close(); console.log(problems.length ? problems.join('\n') : 'no problems');
