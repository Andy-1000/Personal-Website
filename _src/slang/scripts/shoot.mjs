// Screenshot helper for design review: node scripts/shoot.mjs <outDir> [width] [height] [scheme]
// Scrolls through the page and captures each section and scrollytelling step.
// Uses the system's Edge, so no browser download is needed.
import { chromium } from '@playwright/test';

const [out = 'test-results/shots', w = '1280', h = '800', scheme = 'light'] = process.argv.slice(2);
const url = process.env.URL ?? 'http://localhost:5181/slang/';
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage({
	viewport: { width: +w, height: +h },
	colorScheme: scheme,
	reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference'
});
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(3500);

const targets = process.env.ONLY ? process.env.ONLY.split(',') : null;
let n = 0;
const shot = async (name) => {
	await page.waitForTimeout(+(process.env.WAIT ?? 900));
	await page.screenshot({ path: `${out}/${String(n++).padStart(2, '0')}-${name}.png` });
};
await shot('hook');
if (process.env.QUIZ) {
	// Answer the quiz (use, ironic, never in turn) so the results section renders.
	for (let i = 0; i < 10; i++) await page.click(`#quiz .options button >> nth=${i % 3}`);
}
const sections = await page.$$eval('main section[id]', (els) => els.map((e) => e.id));
for (const id of sections) {
	if (targets && !targets.includes(id)) continue;
	const steps = await page.$$(`#${id} .step`);
	if (steps.length) {
		for (let i = 0; i < steps.length; i++) {
			await steps[i].evaluate((el) =>
				window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - innerHeight * (innerWidth < 960 ? 0.7 : 0.55))
			);
			await shot(`${id}-step${i + 1}`);
		}
	} else {
		const top = await page.$eval(`#${id}`, (el) => el.getBoundingClientRect().top + window.scrollY);
		const height = await page.$eval(`#${id}`, (el) => el.getBoundingClientRect().height);
		for (let y = 0; y < height; y += +h * 0.9) {
			await page.evaluate((v) => window.scrollTo(0, v), top + y);
			await shot(`${id}-${Math.round(y / (+h * 0.9))}`);
		}
	}
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
