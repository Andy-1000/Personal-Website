import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// The story ships as andysansness.com/slang. That site is built by GitHub
// Pages' legacy Jekyll pipeline, which silently drops any folder whose name
// starts with an underscore, so SvelteKit's default `_app` directory would
// vanish on deploy: hence appDir 'app'. BASE_PATH='' gives a root-relative
// build for local previews.
const base = process.env.BASE_PATH ?? '/slang';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	compilerOptions: { runes: true },
	kit: {
		adapter: adapter({ pages: 'build', assets: 'build', fallback: undefined, strict: true }),
		appDir: 'app',
		alias: { $data: 'src/data' },
		paths: { base, relative: true },
		prerender: { handleHttpError: 'fail' },
		// Inline all CSS: one request fewer before first paint on slow phones.
		inlineStyleThreshold: Infinity
	}
};

export default config;
