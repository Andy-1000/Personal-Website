import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
export default {
  kit: {
    // Ships inside the Jekyll-built website at /shakespeare. Jekyll drops folders
    // that start with "_", so the app directory can't be SvelteKit's default "_app".
    adapter: adapter({ pages: 'build', assets: 'build', strict: true }),
    appDir: 'app',
    // Inline the CSS (about 25 KB) so it doesn't block the first paint.
    inlineStyleThreshold: 64 * 1024,
    paths: { base: '/shakespeare', relative: true },
    alias: { $data: 'src/data', $placeholder: 'data/placeholder' },
    prerender: {
      // The home link and the site's icons live outside this app, on the main
      // site; anything broken inside /shakespeare still fails the build.
      handleHttpError: ({ path, message }) => {
        if (!path.startsWith('/shakespeare')) return;
        throw new Error(message);
      }
    }
  }
};
