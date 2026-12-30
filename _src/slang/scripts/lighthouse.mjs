// Lighthouse (mobile profile) against a local build, driving the system's Edge.
// Usage: node scripts/lighthouse.mjs <url> <out.json>   (with `npm run preview` running)
// Lighthouse's own launcher can't find Edge's debugging port on Windows, so we
// open Edge ourselves on a fixed port and point Lighthouse at it.
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';

const [url = 'http://localhost:4173/slang/', out = 'test-results/lighthouse.json'] =
	process.argv.slice(2);
const port = 9333;
const browser = await chromium.launch({
	channel: process.env.PW_CHANNEL ?? 'chrome',
	args: [`--remote-debugging-port=${port}`]
});
try {
	const result = await lighthouse(url, {
		port,
		output: 'json',
		logLevel: 'error',
		onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo']
	});
	const { writeFileSync } = await import('node:fs');
	writeFileSync(out, result.report);
	const scores = Object.fromEntries(
		Object.entries(result.lhr.categories).map(([k, v]) => [k, Math.round(v.score * 100)])
	);
	console.log(scores);
	for (const id of [
		'first-contentful-paint',
		'largest-contentful-paint',
		'total-blocking-time',
		'cumulative-layout-shift',
		'speed-index'
	])
		console.log(id, result.lhr.audits[id].displayValue);
} finally {
	await browser.close();
}
