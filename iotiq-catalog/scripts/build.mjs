// CLI: build the public site from seed.json (dev/CI). The owner site publishes from its database instead.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { build, dirMedia } from '../public-site/build.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const data = JSON.parse(await readFile(join(root, 'seed.json'), 'utf8'));
const r = await build({ data, readMedia: dirMedia(join(root, 'seed-media')), outDir: join(root, 'public-site/dist'), cacheDir: join(root, '.cache/img') });
console.log(`Built ${r.pages} pages. Largest HTML ${r.biggestHtml} B, inline CSS ${r.cssBytes} B.`);
console.log('JS:', r.js);
for (const w of r.warnings.filter((w) => !w.includes('OWNER TO CONFIRM'))) console.warn('WARN', w);
console.log(`${r.warnings.filter((w) => w.includes('OWNER TO CONFIRM')).length} items marked OWNER TO CONFIRM.`);
