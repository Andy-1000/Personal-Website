// Opens the game in Chrome with its files read straight from disk, so tests can run side by side with no server.
import { chromium } from 'file:///C:/Users/andys/Downloads/Personal/Projects/slang-story/node_modules/playwright/index.mjs'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../farm/', import.meta.url)), TYPE = { html: 'text/html', js: 'text/javascript', txt: 'text/plain' };
export const launch = () => chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
export async function open(b, W = 1600, H = 900, o = {}) {
  const phone = W < 600, ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, ...o }), p = await ctx.newPage(); p.bad = [];
  const note = (t) => { p.bad.push(t); console.log('!!', t.slice(0, 400)); }; p.on('pageerror', (e) => note(e.message + ' ' + ((e.stack || '').split('\n')[1] || ''))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) note(m.text()); });
  await p.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host.startsWith('fonts.')) return r.continue(); if (!u.pathname.startsWith('/farm/')) return r.fulfill({ status: 204, body: '' }); const f = u.pathname.slice(6) || 'index.html'; try { r.fulfill({ body: readFileSync(ROOT + f), contentType: TYPE[f.split('.').pop()] || 'text/plain' }); } catch { r.abort(); } });
  await p.goto('http://farm.test/farm/'); await p.waitForFunction(() => window.wordFarm && window.wordFarm.G.ready, null, { timeout: 20000 }); return p;
}
