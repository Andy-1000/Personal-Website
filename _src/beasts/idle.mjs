// What someone sees who does nothing at first: node idle.mjs <out-prefix> [WxH]
import { launch, open } from './open.mjs'; const [,, out, size = '1280x720'] = process.argv, [W, H] = size.split('x').map(Number); const b = await launch(), p = await open(b, W, H);
for (const t of [1500, 3200, 2400, 1800]) { await p.waitForTimeout(t); await p.screenshot({ path: `${out}-${t}.png` }); } await b.close();
