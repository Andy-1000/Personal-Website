// Opens the real page, draws a sample with the mouse, dots the eye, and photographs the run.
// node play.mjs <outdir> <sample> [times,comma] [WxH]
import { launch, open } from './open.mjs'; import { SAMPLES } from './samples.mjs';
const [,, out, name = 'dog', times = '0.3,1,2,5,10', size = '1600x900'] = process.argv, [W, H] = size.split('x').map(Number);
const b = await launch(), p = await open(b, W, H);
 await p.waitForTimeout(600); const ok = await p.evaluate(() => !!window.inkBeasts); if (!ok) { console.log('no game'); await b.close(); process.exit(1); }
const run = (s) => p.evaluate(async (s) => { const g = window.inkBeasts; g.G.manual = true; for (let i = 0; i < s * 60; i++) { g.G.dt = 1 / 60; g.step(1 / 60); if (i % 4 === 3) { g.render(1 / 60); } if (i % 60 === 59) await new Promise((r) => setTimeout(r, 4)); } g.tick(1 / 60); g.pt.gl.finish(); return { x: g.hero && g.hero.x, roll: g.G.roll, state: g.G.state, ink: g.G.ink, d: g.G.dist, herd: g.herd.length, place: g.G.place }; }, s);
const snap = async (n) => { await p.evaluate(() => { const g = window.inkBeasts; g.render(1 / 60); }); await p.screenshot({ path: `${out}/${name}-${n}.png` }); };
await run(2.4); await snap('title');
const S = Math.min(W / 1600, H / 900) * 1.9 * (W < 600 ? 2 : 1), [list, eye] = SAMPLES[name](), cx = W / 2, cy = H * 0.66; await p.evaluate(() => { window.inkBeasts.G.manual = false; });
for (const s of list) { const q = s.filter((_, i) => i % 2 === 0 || i === s.length - 1).map(([x, y]) => [cx + x * S, cy + y * S]); await p.mouse.move(...q[0]); await p.mouse.down(); for (const a of q.slice(1)) await p.mouse.move(...a); await p.mouse.up(); }
await p.waitForTimeout(1300); await p.evaluate(() => { window.inkBeasts.G.manual = true; }); await snap('drawn'); await p.mouse.click(cx + eye[0] * S, cy + eye[1] * S);
let t = 0; for (const q of times.split(',').map(Number)) { const st = await run(q - t); t = q; await snap(String(q).padStart(3, '0')); console.log(q + 's', JSON.stringify(st)); }
await b.close();
