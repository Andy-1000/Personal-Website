import { marked } from 'marked';
import raw from '../../../METHODOLOGY.md?raw';

// Rendered once, at build time: METHODOLOGY.md is the single source, and the
// project's repository is private, so readers get it as a page instead.
export const csr = false;
// Built as methodology/index.html: GitHub Pages resolves /methodology to a folder.
export const trailingSlash = 'always';

export function load() {
	const html = marked.parse(raw, { async: false }) as string;
	const title = raw.match(/^# (.+)$/m)?.[1] ?? 'Methodology';
	return { html, title };
}
