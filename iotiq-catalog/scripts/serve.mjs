// Serve a built public site locally with the same headers as _headers (Cloudflare Pages format).
// Used by `npm run dev`, `npm run preview` and the tests.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync } from 'node:zlib';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.glb': 'model/gltf-binary' };

export async function serve(dir, port = 0) {
  dir = resolve(dir);
  const rules = [];
  for (const line of (await readFile(join(dir, '_headers'), 'utf8')).split('\n')) {
    if (line && !line.startsWith(' ')) rules.push({ path: line.trim(), h: [] });
    else if (line.trim()) { const i = line.indexOf(':'); rules.at(-1).h.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  }
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(dir, path));
    let status = 200, body;
    try { if (!file.startsWith(dir + sep) || (await stat(file)).isDirectory()) throw 0; body = await readFile(file); }
    catch { status = 404; body = await readFile(join(dir, '404.html')); path = '/404.html'; }
    for (const r of rules) if (r.path === '/*' || (r.path.endsWith('*') && path.startsWith(r.path.slice(0, -1)))) for (const [k, v] of r.h) res.setHeader(k, v);
    res.setHeader('Content-Type', TYPES[extname(path)] || 'application/octet-stream');
    if (/br/.test(req.headers['accept-encoding'] || '') && /html|js|css|svg|xml|txt/.test(extname(path))) { body = brotliCompressSync(body); res.setHeader('Content-Encoding', 'br'); }
    res.writeHead(status).end(body);
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await serve(process.argv[2] || 'public-site/dist', +process.argv[3] || 8080);
  console.log(`Public site: http://localhost:${s.address().port}/`);
}
