// Opens the game in Chrome with its files read straight from disk, so tests can run side by side with no server.
import { chromium } from 'file:///C:/Users/andys/Downloads/Personal/Projects/slang-story/node_modules/playwright/index.mjs'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../farm/', import.meta.url)), TYPE = { html: 'text/html', js: 'text/javascript', txt: 'text/plain', webp: 'image/webp' };
export const launch = () => chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const files = (p) => p.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host.startsWith('fonts.')) return r.continue(); if (!u.pathname.startsWith('/farm/')) return r.fulfill({ status: 204, body: '' }); const f = u.pathname.slice(6) || 'index.html'; if (f === 'empty') return r.fulfill({ body: '<!DOCTYPE html><title>Empty</title>', contentType: 'text/html' }); try { r.fulfill({ body: readFileSync(ROOT + f), contentType: TYPE[f.split('.').pop()] || 'text/plain' }); } catch { r.abort(); } });
// An empty page that can load the game's own modules.
export async function page(b) { const p = await b.newPage(); await files(p); p.on('pageerror', (e) => console.log('!!', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('!!', m.text()); }); await p.goto('http://farm.test/farm/empty'); return p; }
export async function open(b, W = 1600, H = 900, o = {}) {
  const phone = W < 600, ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, ...o, levels: undefined }), p = await ctx.newPage(); p.bad = [];
  const note = (t) => { p.bad.push(t); console.log('!!', t.slice(0, 400)); }; p.on('pageerror', (e) => note(e.message + ' ' + ((e.stack || '').split('\n')[1] || ''))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) note(m.text()); });
  await files(p);
  await p.goto('http://farm.test/farm/' + (o.levels ? '' : '#endless')); await p.waitForFunction(() => window.wordFarm && window.wordFarm.G.ready, null, { timeout: 20000 }); return p;
}
// Plays a farm forward in the page with no clicking, always taking the best planting it finds.
export const grow = (p, seed, years) => p.evaluate(({ seed, years }) => {
  const w = window.wordFarm, f = w.make(seed), L = w.words, put = () => { while (f.picks) { const k = f.choices()[f.builds.length % 3], A = [...f.cells.values()]; let best = null; for (let i = 0; i < 160; i++) { const c = A[(i * 37) % A.length], x = c.x + (i * 5) % 7 - 3, y = c.y + (i * 3) % 7 - 3; if (!f.room(k, x, y)) continue; const g = f.tally(f.cells, [...f.builds, { k, x, y }]).total; if (!best || g > best.g) best = { x, y, g }; } if (!best || !f.raise(k, best.x, best.y, 0, f.hand.find((c) => c !== '*'))) f.picks = 0; } };
  while (f.year <= years) { while (f.hand.length) { let best = null; for (const m of f.moves(L, 1500)) { const j = f.judge(m.laid); if (!j.ok) continue; const s = j.gain + m.laid.length * (4 + f.worth / 40) + j.wild.length * (10 + f.worth / 12); if (!best || s > best.s) best = { m, j, s }; } if (best) { f.plant(best.m.laid, best.j); put(); } else if (!f.swap()) break; } f.harvest(); for (const s of f.stalls().reverse()) { f.buy(s.i); put(); } f.next(); put(); }
  w.farm = f; return { year: f.year, worth: f.worth, years: f.years, words: f.words.length, letters: f.cells.size, builds: f.builds.map((b) => b.k), coins: f.coins, hand: f.hand.length };
}, { seed, years });
