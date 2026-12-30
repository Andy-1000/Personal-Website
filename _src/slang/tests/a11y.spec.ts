import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// axe over a page this size, with every table open, takes a while.
test.setTimeout(90_000);

async function axe(page: Page) {
	const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
	const summary = violations.map(
		(v) => `${v.id} (${v.impact}): ${v.nodes.length} × ${v.nodes[0]?.target.join(' ')}`
	);
	expect(summary, summary.join('\n')).toEqual([]);
}

/** Load the page and wait for hydration and the opening animation to finish. */
async function open(page: Page, path = './') {
	await page.goto(path, { waitUntil: 'networkidle' });
	await page.waitForFunction(() => document.querySelector('#quiz .options button') !== null);
	await page.waitForTimeout(4000);
}

async function answerQuiz(page: Page) {
	for (let i = 0; i < 10; i++) await page.click(`#quiz .options button >> nth=${i % 3}`);
}

test('axe: story page, quiz untouched', async ({ page }) => {
	await open(page);
	await axe(page);
});

test('axe: quiz answered, results and explorer card shown', async ({ page }) => {
	await open(page);
	await answerQuiz(page);
	await page.fill('#explorer-input', 'groovy');
	await page.keyboard.press('Enter');
	await expect(page.locator('#explorer .card')).toBeVisible();
	// Open every table view and word list so their contents are scanned too.
	for (const d of await page.locator('details').all())
		await d.evaluate((el) => el.setAttribute('open', ''));
	for (const b of await page.locator('#origins button.more').all()) await b.click();
	await axe(page);
});

test('axe: methodology page', async ({ page }) => {
	await page.goto('./methodology/');
	await axe(page);
});

test('no horizontal scrolling and no console errors', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(String(e)));
	await open(page);
	await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
	await page.waitForTimeout(1500);
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBeLessThanOrEqual(0);
	expect(errors).toEqual([]);
});

test('quiz works from the keyboard alone', async ({ page }) => {
	await open(page);
	await page.locator('#quiz legend').focus();
	for (let i = 0; i < 10; i++) {
		await page.keyboard.press(String((i % 3) + 1));
		await page.waitForTimeout(50);
	}
	await expect(page.locator('#quiz .done')).toBeFocused();
	await expect(page.locator('#age .year')).toHaveText(/^\d{4}$/);
});

test('explorer combobox works from the keyboard', async ({ page }) => {
	await open(page);
	const input = page.locator('#explorer-input');
	await input.focus();
	await page.keyboard.type('riz');
	await expect(input).toHaveAttribute('aria-expanded', 'true');
	await page.keyboard.press('ArrowDown');
	await expect(input).toHaveAttribute('aria-activedescendant', /opt-/);
	await page.keyboard.press('Enter');
	await expect(page.locator('#explorer .card h3')).toHaveText('rizz');
});

test('charts can be read with the arrow keys', async ({ page }) => {
	await open(page);
	const chart = page.locator('#anatomy [role="slider"]').first();
	await chart.focus();
	await page.keyboard.press('End');
	await expect(chart).toHaveAttribute('aria-valuetext', /\d{4}: .*per million/);
	const river = page.locator('#river [role="slider"]');
	await river.focus();
	// Focusing scrolls the river into view, which can change its step; let it settle.
	await page.waitForTimeout(800);
	await page.keyboard.press('ArrowRight');
	await expect(river).toHaveAttribute('aria-valuetext', /, \d{4}, /);
});

test('reduced motion: the river changes step without moving', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await open(page);
	await page
		.locator('#river .step')
		.nth(2)
		.evaluate((el) =>
			window.scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight / 2)
		);
	await page.waitForTimeout(150);
	const dots = page.locator('#river circle.dot');
	const at = () => dots.evaluateAll((els) => els.map((el) => el.getAttribute('cx')).join());
	const first = await at();
	await page.waitForTimeout(600);
	expect(await at()).toBe(first);
});

test('the lifelines chart can be read with the arrow keys', async ({ page }) => {
	await open(page);
	const chart = page.locator('#dying [role="slider"]').first();
	await chart.focus();
	await page.waitForTimeout(800);
	await page.keyboard.press('Home');
	await expect(chart).toHaveAttribute('aria-valuetext', /took off \d{4}/);
});

test('every shipped term has a dated, linked first record and no placeholder data', async () => {
	const { terms } = JSON.parse(readFileSync('src/data/terms.json', 'utf-8')) as {
		terms: {
			id: string;
			att: number | null;
			attSrc: string;
			origin: string[];
			originSrc: string | null;
		}[];
	};
	const undated = terms.filter((t) => !t.att || !/^https:\/\//.test(t.attSrc)).map((t) => t.id);
	expect(undated).toEqual([]);
	const unsourcedOrigins = terms
		.filter((t) => t.origin.some((o) => o !== 'general') && !t.originSrc)
		.map((t) => t.id);
	expect(unsourcedOrigins).toEqual([]);
	expect(JSON.stringify(terms)).not.toMatch(/placeholder/i);
});

test('the subset fonts cover every character the story uses', async () => {
	const covered = new Set(readFileSync('src/lib/fonts/charset.txt', 'utf-8'));
	const used = ['src/lib/copy/story.aml', 'src/data/terms.json', 'src/data/events.json']
		.map((f) => readFileSync(f, 'utf-8'))
		.join('');
	const missing = [...new Set(used)].filter((c) => c.charCodeAt(0) >= 32 && !covered.has(c));
	expect(missing, 'run npm run fonts').toEqual([]);
});

test('clicking or tapping a river dot pins it, and opens it in the explorer', async ({
	page,
	isMobile
}) => {
	await open(page);
	const box = (await page.locator('#river circle.dot').nth(150).boundingBox())!;
	const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
	if (isMobile) await page.touchscreen.tap(x, y);
	else await page.mouse.click(x, y);
	const card = page.locator('#river .tip[role="dialog"]');
	await expect(card).toBeVisible();
	const word = await card.locator('strong').textContent();
	await card.locator('.go').click();
	await expect(page.locator('#explorer .card h3')).toHaveText(word!);
});
