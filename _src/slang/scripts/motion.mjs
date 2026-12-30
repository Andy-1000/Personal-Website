// Film the river's moves for review: node scripts/motion.mjs <outDir> [width] [height]
// Scrolls to each river step and takes a strip of frames through the move.
// Also reports the fastest any on-screen dot moves (NOSHOT=1 skips the frames).
import { chromium } from '@playwright/test';

const [out = 'test-results/motion', w = '1280', h = '800'] = process.argv.slice(2);
const url = process.env.URL ?? 'http://localhost:4174/slang/';
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

// Record every dot's on-screen centre each frame, for the largest jump between frames.
await page.evaluate(() => {
	window.__track = [];
	const loop = () => {
		const f = document.querySelector('#river .frame').getBoundingClientRect();
		const pts = [...document.querySelectorAll('#river circle.dot')].map((c) => {
			if (getComputedStyle(c).display === 'none') return null;
			const b = c.getBoundingClientRect();
			const p = [b.x + b.width / 2, b.y + b.height / 2];
			// Only dots inside the chart's frame count; the rest are masked out.
			return p[0] >= f.left && p[0] <= f.right && p[1] >= f.top && p[1] <= f.bottom ? p : null;
		});
		window.__track.push({ t: performance.now(), pts });
		window.__raf = requestAnimationFrame(loop);
	};
	loop();
});

const phone = +w < 960;
const steps = await page.$$('#river .step');
let n = 0;
for (let i = 1; i < steps.length; i++) {
	await page.evaluate(() => (window.__track = []));
	await steps[i].evaluate((el, phone) => {
		const y = el.getBoundingClientRect().top + window.scrollY - innerHeight * (phone ? 0.7 : 0.5);
		window.scrollTo(0, y);
	}, phone);
	let waited = 0;
	for (const t of [0, 150, 350, 600, 1300]) {
		await page.waitForTimeout(t - waited);
		waited = t;
		if (!process.env.NOSHOT)
			await page.screenshot({ path: `${out}/${String(n).padStart(2, '0')}-step${i}-${t}ms.png` });
	}
	n++;
	const jump = await page.evaluate(() => {
		// Speed in px per 16.7 ms frame, so a slow screenshot doesn't read as a jump.
		let worst = 0;
		const tr = window.__track;
		for (let f = 1; f < tr.length; f++) {
			const dt = Math.max(1, tr[f].t - tr[f - 1].t) / (1000 / 60);
			tr[f].pts.forEach((p, i) => {
				const q = tr[f - 1].pts[i];
				if (p && q) worst = Math.max(worst, Math.hypot(p[0] - q[0], p[1] - q[1]) / dt);
			});
		}
		return { frames: tr.length, worst: Math.round(worst) };
	});
	console.log(`step ${i}: ${jump.frames} frames, fastest dot ${jump.worst}px per 60 Hz frame`);
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
