// Opens the game in Chrome with its files read straight from disk, so tests can run side by side with no server.
import { chromium } from 'file:///C:/Users/andys/Downloads/Personal/Projects/slang-story/node_modules/playwright/index.mjs'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../lightbox/', import.meta.url)), TYPE = { html: 'text/html', js: 'text/javascript' };
export const launch = () => chromium.launch({ channel: 'chrome' });
export const problems = [];
export async function open(b, W, H, o = {}) {
  const phone = Math.min(W, H) < 600, ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, ...o }), p = await ctx.newPage(), tag = `${W}x${H}`; p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => problems.push(`${tag} ${e.message} ${(e.stack || '').split('\n')[1]}`)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_/.test(m.text())) problems.push(`${tag} ${m.text().slice(0, 300)}`); });
  await p.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host.startsWith('fonts.')) return r.continue(); if (!u.pathname.startsWith('/lightbox/')) return r.fulfill({ status: 204, body: '' }); const f = u.pathname.slice(10) || 'index.html'; try { r.fulfill({ body: readFileSync(ROOT + f), contentType: TYPE[f.split('.').pop()] || 'text/plain' }); } catch { r.abort(); } });
  await p.goto('http://lightbox.test/lightbox/'); await p.waitForFunction(() => window.lightbox); await p.evaluate(() => document.fonts.ready); return p;
}
export const ready = (p) => p.waitForFunction(() => !window.lightbox.G.busy);
// where a letter sits on the screen
export const spot = (p, i) => p.evaluate((n) => { const q = document.getElementById('tiles').getBoundingClientRect(), s = q.width / 7; return [q.left + ((n % 7) + 0.5) * s, q.top + (((n / 7) | 0) + 0.5) * s, s]; }, i);
