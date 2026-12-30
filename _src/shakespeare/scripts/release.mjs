// Copy the static build into the website root as shakespeare/.
// Run `npm run build` first. This only copies files: committing them
// is a separate, deliberate step (commit the shakespeare/ path only).
import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const build = resolve('build');
const target = resolve(process.env.SITE_DIR ?? '../..', 'shakespeare');

if (!existsSync(resolve(build, 'index.html'))) {
	console.error('No build/index.html: run `npm run build` first.');
	process.exit(1);
}
if (!existsSync(resolve(target, '..', 'CNAME'))) {
	console.error(`${resolve(target, '..')} does not look like the website repo (no CNAME).`);
	process.exit(1);
}
rmSync(target, { recursive: true, force: true });
cpSync(build, target, { recursive: true });
console.log(`Copied build/ to ${target}`);
