// Takes pictures of the farm at several stages, on a desktop and a phone.
//   node _src/farm/look.mjs <folder for the pictures>
import { launch, open } from './open.mjs'; import { readFileSync } from 'node:fs'; const out = process.argv[2], b = await launch();
const nouns = readFileSync(new URL('nouns.txt', import.meta.url), 'utf8').split(/\s+/).filter((w) => w.length > 2);
const grow = (p, days) => p.evaluate(([nouns, days]) => { const F = window.wordFarm, f = new F.Farm(7); for (let t = 0; t < days; t++) { let best = null; for (const w of nouns) { if (f.used.has(w) || !F.has(w)) continue; const q = f.places(w)[0]; if (q && !q.short && (!best || q.gain > best.gain)) best = q; } if (best) f.plant(best); else f.rest(f.ripest()); f.sleep(); } F.farm = f; return [f.words.length, f.tamed.length]; }, [nouns, days]);
await Promise.all([[1600, 900, 'wide'], [390, 844, 'phone']].map(async ([W, H, n]) => {
  const p = await open(b, W, H), shot = (k) => p.screenshot({ path: `${out}/${n}-${k}.png` }), wait = (t) => p.waitForTimeout(t); await p.evaluate(() => { const F = window.wordFarm; F.farm = new F.Farm(7); }); await wait(500); await shot('1-start');
  for (const c of 'heaten') await p.keyboard.press(c); await wait(250); await p.keyboard.press('Escape'); for (const c of 'heat') await p.keyboard.press(c); await wait(900); await shot('2-planned'); await p.keyboard.press('Enter'); await wait(1900); await shot('3-planted');
  console.log(n, 'day 14:', await grow(p, 14)); await wait(1200); await shot('4-later'); console.log(n, 'day 60:', await grow(p, 60)); await wait(900); await shot('5-much-later'); await p.click('#whole'); await wait(1800); await shot('6-whole');
})); await b.close();
