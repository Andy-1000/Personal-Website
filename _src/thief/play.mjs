// Plays every puzzle with real taps (or drags) at several screen sizes at once, checks the layout, and saves pictures.
// Run: node _src/thief/play.mjs <folder for pictures> [WxH,WxH...]
import { launch, open, problems } from './open.mjs'; import fs from 'node:fs';
const out = process.argv[2], sizes = (process.argv[3] || '1440x900,1024x768,820x1180,390x844,360x640,844x390').split(',').map((s) => s.split('x').map(Number)); fs.mkdirSync(out, { recursive: true });
const audit = () => { const bad = [], R = (e) => e.getBoundingClientRect(), W = innerWidth, H = innerHeight, hit = (a, b, m = 1) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
  if (document.documentElement.scrollWidth > W || document.documentElement.scrollHeight > H) bad.push('page scrolls'); const note = R(document.getElementById('note')), foot = R(document.getElementById('foot')); if (foot.bottom > H + 1) bad.push('foot off screen');
  const words = [...document.querySelectorAll('.thing')].map((t) => { const q = [...t.querySelectorAll('.tile')].map(R); return { left: q[0].left, right: q.at(-1).right, top: q[0].top, bottom: q[0].bottom, w: q[0].width, pic: R(t.querySelector('.pic')), name: t.querySelector('.word').textContent }; });
  words.forEach((a, i) => { if (a.left < 0 || a.right > W) bad.push(a.name + ' off the side'); if (a.w < 30) bad.push(a.name + ' tiles ' + a.w.toFixed(0)); if (hit(a, note) || hit(a, foot)) bad.push(a.name + ' under a panel'); if (a.pic.width < 72) bad.push(a.name + ' picture ' + a.pic.width.toFixed(0)); words.forEach((b, j) => { if (i < j && hit(a, b)) bad.push(a.name + ' over ' + b.name); if (i !== j && hit(a, b.pic, 14)) bad.push(a.name + ' over picture ' + b.name); }); });
  return { bad, tile: Math.min(...words.map((w) => w.w)).toFixed(0), pic: Math.min(...words.map((w) => w.pic.width)).toFixed(0) }; };
const b = await launch();
await Promise.all(sizes.flatMap(([W, H]) => [[W, H, 0], [W, H, 4]]).map(async ([W, H, first]) => {
  const p = await open(b, W, H), tag = `${W}x${H}`, drag = W === 1440; let least = [999, 999];
  for (let n = first; n < first + 4; n++) {
    await p.evaluate((q) => window.letterThief.open(q), n); await p.waitForTimeout(250); const path = await p.evaluate(() => window.letterThief.solve());
    for (let s = 0; s <= path.length; s++) {
      if (s < path.length) { const r = await p.evaluate(audit); r.bad.forEach((t) => problems.push(`${tag} puzzle ${n + 1}: ${t}`)); least = [Math.min(least[0], r.tile), Math.min(least[1], r.pic)]; await p.screenshot({ path: `${out}/${tag}-${n + 1}-${s}.png` }); }
      else { await p.waitForFunction(() => window.letterThief.state.won && !window.letterThief.state.busy, null, { timeout: 15000 }); await p.waitForTimeout(450); await p.screenshot({ path: `${out}/${tag}-${n + 1}-end.png` }); break; }
      const m = path[s], tile = p.locator('.thing').nth(m.from).locator('.tile').nth(m.at), to = p.locator('.thing').nth(m.to).locator('.pic');
      if (drag && s % 2) { const a = await tile.boundingBox(), c = await to.boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + 40, a.y - 30, { steps: 4 }); await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 8 }); await p.mouse.up(); } else { await tile.click(); await to.click(); }
      if (await p.evaluate(() => document.getElementById('pick').open)) await p.locator('#opts button', { hasText: new RegExp(`^${m.made.toUpperCase()}$`) }).click();
      await p.waitForFunction((w) => window.letterThief.state.words.join() === w, m.next.join(), { timeout: 9000 }); if (s < path.length - 1) { await p.waitForFunction(() => !window.letterThief.state.busy, null, { timeout: 9000 }); await p.waitForTimeout(300); }
    }
  }
  console.log(tag, `played ${first + 1} to ${first + 4}; smallest letter tile`, least[0], 'px, smallest picture', least[1], 'px');
}));
await b.close(); console.log(problems.length ? [...new Set(problems)].join('\n') : 'no problems');
