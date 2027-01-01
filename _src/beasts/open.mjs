// Opens the game in Chrome with its files read straight from disk, so tests can run side by side with no server.
import { chromium } from 'file:///C:/Users/andys/Downloads/Personal/Projects/slang-story/node_modules/playwright/index.mjs'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../beasts/', import.meta.url)), TYPE = { html: 'text/html', js: 'text/javascript' };
export const URL_ = 'http://beasts.test/beasts/';
export const launch = () => chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
export async function open(b, W = 1600, H = 900, o = {}) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: W < 600 || H < 500 ? 2 : 1, ...o }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('!!', e.message, (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) console.log('!', m.text().slice(0, 400)); });
  await p.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host.startsWith('fonts.')) return r.continue(); if (!u.pathname.startsWith('/beasts/')) return r.fulfill({ status: 204, body: '' }); const f = u.pathname.slice(8) || 'index.html'; try { r.fulfill({ body: readFileSync(ROOT + f), contentType: TYPE[f.split('.').pop()] || 'text/plain' }); } catch { r.abort(); } });
  await p.goto(URL_); await p.waitForFunction(() => window.inkBeasts && window.inkBeasts.pt); return p;
}
