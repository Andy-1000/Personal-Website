// Serve build/ under /slang/ with gzip, as GitHub Pages does, so Lighthouse
// measures what readers will get. Usage: node scripts/serve-gzip.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize } from 'node:path';

const port = Number(process.argv[2] ?? 4174);
const root = new URL('../build/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const types = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.woff2': 'font/woff2'
};
createServer(async (req, res) => {
	const url = new URL(req.url ?? '/', 'http://x');
	if (!url.pathname.startsWith('/slang')) return res.writeHead(404).end();
	let path = normalize(join(root, decodeURIComponent(url.pathname.slice('/slang'.length))));
	try {
		if ((await stat(path)).isDirectory()) path = join(path, 'index.html');
	} catch {
		path += '.html';
	}
	try {
		let body = await readFile(path);
		const type = types[extname(path)] ?? 'application/octet-stream';
		const headers = { 'content-type': type, 'cache-control': 'max-age=600' };
		if (
			/text|javascript|json|svg/.test(type) &&
			/gzip/.test(req.headers['accept-encoding'] ?? '')
		) {
			body = gzipSync(body);
			headers['content-encoding'] = 'gzip';
		}
		res.writeHead(200, headers).end(body);
	} catch {
		res.writeHead(404).end('not found');
	}
}).listen(port, () => console.log(`http://localhost:${port}/slang/`));
