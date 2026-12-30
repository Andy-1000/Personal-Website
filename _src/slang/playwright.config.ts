import { defineConfig, devices } from '@playwright/test';

// Tests run against the production build, served the way GitHub Pages will
// serve it (under /slang/). They drive an installed Chrome (or Edge, with
// PW_CHANNEL=msedge), so no browser download is needed.
const channel = process.env.PW_CHANNEL ?? 'chrome';

export default defineConfig({
	testDir: 'tests',
	fullyParallel: true,
	reporter: 'list',
	use: { baseURL: 'http://localhost:4173/slang/', channel },
	webServer: {
		command: 'npm run build && npm run preview -- --port 4173 --strictPort',
		url: 'http://localhost:4173/slang/',
		reuseExistingServer: false,
		timeout: 180_000
	},
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
		{
			name: 'mobile',
			use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, channel }
		},
		{
			name: 'desktop-dark',
			use: { ...devices['Desktop Chrome'], colorScheme: 'dark', channel },
			grep: /axe/
		}
	]
});
