// One small build script: data in, static public site out. Used by the CLI and by the owner site's Publish.
import { mkdir, rm, writeFile, readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import sharp from 'sharp';
import * as T from './src/templates.mjs';
import { heroRows, roomRows, rgba, SPRITES, SPOTS } from './src/pixel.mjs';

const SRC = join(dirname(fileURLToPath(import.meta.url)), 'src');
const cssHash = (html) => createHash('sha256').update(html.match(/<style>(.*?)<\/style>/s)[1]).digest('base64');
const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);
const exists = (p) => access(p).then(() => true, () => false);
const ROOMS = ['living', 'bedroom', 'entrance', 'outdoor', 'utility'];
// Pages are written with this token in every internal URL, then each page swaps it for its own
// relative prefix (./ or ../../). The site then works from any folder or server, not only a domain root.
const TOKEN = '@@/';
const relPrefix = (path) => (path.split('/').length - 2 > 0 ? '../'.repeat(path.split('/').length - 2) : './');
const GREEN = '#11271C';

async function pixelPng(rows, scale = 1) {
  const { buf, w, h } = rgba(rows);
  return sharp(buf, { raw: { width: w, height: h, channels: 4 } }).resize(w * scale, h * scale, { kernel: 'nearest' }).png({ compressionLevel: 9, palette: true }).toBuffer();
}

export async function build({ data, readMedia, outDir, cacheDir }) {
  const warnings = [];
  await rm(outDir, { recursive: true, force: true });
  const A = join(outDir, 'assets');
  await mkdir(A, { recursive: true });
  if (cacheDir) await mkdir(cacheDir, { recursive: true });
  const put = async (name, buf) => { const n = name.replace('#', hash(buf)); await writeFile(join(A, n), buf); return `${TOKEN}assets/${n}`; };

  // JS: tree-shaken, minified, hashed; Three.js lives in a lazy chunk.
  const js = await esbuild.build({ entryPoints: [join(SRC, 'js/main.js')], bundle: true, splitting: true, format: 'esm', minify: true, target: 'es2020', outdir: A, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', metafile: true, legalComments: 'none', logLevel: 'silent' });
  const mainOut = Object.keys(js.metafile.outputs).find((o) => js.metafile.outputs[o].entryPoint);
  const jsBytes = Object.fromEntries(Object.entries(js.metafile.outputs).map(([k, v]) => [k.split('/').pop(), v.bytes]));

  const a = {
    mainJs: `${TOKEN}assets/${mainOut.split('/').pop()}`,
    logo: await put('logo-#.png', await sharp(join(SRC, 'brand/logo.png')).resize(360).png({ compressionLevel: 9, palette: true }).toBuffer()),
    fontDisplay: await put('display-#.woff2', await readFile(join(SRC, 'fonts/display.woff2'))),
    fontBody: await put('body-#.woff2', await readFile(join(SRC, 'fonts/body.woff2'))),
    hero: await put('hero-#.png', await pixelPng(heroRows())),
    mascot: await put('mascot-#.png', await pixelPng(SPRITES.mascot)),
    placeholder: await put('placeholder-#.png', await pixelPng(SPRITES.box)),
    rooms: {},
  };
  for (const r of ROOMS) a.rooms[r] = { before: await put(`room-${r}-b-#.png`, await pixelPng(roomRows(r, 'before'))), after: await put(`room-${r}-a-#.png`, await pixelPng(roomRows(r, 'after'))) };
  const spots = Object.entries(SPOTS).map(([k, [x, y]]) => `.s-${k}{left:${((x / 64) * 100).toFixed(1)}%;top:${((y / 40) * 100).toFixed(1)}%}`).join('');
  a.css = (await readFile(join(SRC, 'styles.css'), 'utf8')).replace('__FONT_DISPLAY__', a.fontDisplay).replace('__FONT_BODY__', a.fontBody).replace('__SPOTS__', spots)
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').trim();
  const styleHashes = new Set(); // one per relative prefix (the inline CSS carries the font URLs)

  // Brand images from the IOTIQ logo: OG card, favicon and touch icon (O-mark on forest green).
  const logoBig = await sharp(join(SRC, 'brand/logo.png')).resize(720).toBuffer();
  a.og = await put('og-#.png', await sharp({ create: { width: 1200, height: 630, channels: 4, background: GREEN } })
    .composite([{ input: logoBig, left: 240, top: 120 }, { input: await pixelPng(heroRows(), 6), left: 468, top: 330 }]).png().toBuffer());
  const mark = (size, pad) => sharp(join(SRC, 'brand/mark.png')).resize(size - 2 * pad).extend({ top: pad, bottom: pad, left: pad, right: pad, background: GREEN }).flatten({ background: GREEN }).png().toBuffer();
  await writeFile(join(outDir, 'favicon.png'), await mark(48, 4));
  await writeFile(join(outDir, 'apple-touch-icon.png'), await mark(180, 22));

  // Product media: AVIF + WebP at two sizes, plus an instant pixel poster. Cached by content hash.
  const imgs = new Map();
  const cached = async (key, make) => {
    const p = cacheDir && join(cacheDir, key);
    if (p && await exists(p)) return readFile(p);
    const buf = await make();
    if (p) await writeFile(p, buf);
    return buf;
  };
  const products = data.products.filter((p) => p.published).sort((x, y) => x.order - y.order);
  const live = new Set(products.map((p) => p.slug));
  for (const p of products) p.variants = (p.variants || []).filter((v) => live.has(v.slug)); // never link to hidden or missing products
  for (const p of products) {
    if (p.image) {
      const src = await readMedia(p.image);
      if (!src) { warnings.push(`${p.slug}: image ${p.image} missing`); continue; }
      const h = hash(src), out = {};
      for (const w of [320, 640]) for (const f of ['webp', 'avif']) {
        const buf = await cached(`${h}-${w}.${f}`, () => sharp(src).resize(w, w, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' })[f]({ quality: f === 'avif' ? 55 : 78 }).toBuffer());
        out[f + w] = await put(`p-#.${f}`, buf);
      }
      out.poster = await put(`px-#.png`, await cached(`${h}-px.png`, () => sharp(src).resize(40, 40, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' }).png({ palette: true, colours: 32 }).toBuffer()));
      imgs.set(p.slug, out);
    }
    if (p.glb) {
      const buf = await readMedia(p.glb);
      p.glbUrl = buf ? await put(`${p.slug}-#.glb`, buf) : null;
    }
  }

  const cats = data.categories.sort((x, y) => x.order - y.order).map((c) => ({ ...c, products: products.filter((p) => p.category === c.slug) }));
  const site = data.site, pages = data.pages;
  const orgLd = { '@context': 'https://schema.org', '@type': 'Organization', name: 'IOTIQ', url: site.baseUrl, logo: `${site.baseUrl}/apple-touch-icon.png`, telephone: site.contact.phone, parentOrganization: { '@type': 'Organization', name: 'ACS Technologies Limited' }, address: { '@type': 'PostalAddress', streetAddress: "Level 6, Pardha's Picasa, Madhapur", addressLocality: 'Hyderabad', addressRegion: 'Telangana', postalCode: '500081', addressCountry: 'IN' } };
  const ctx = { site, a, base: TOKEN, cats, pages, orgLd, img: (p) => imgs.get(p.slug), abs: (p) => `${site.baseUrl}/${p.replace(TOKEN, '')}` };

  const out = [['/', T.home(ctx)], ['/categories/', T.categoryIndex(ctx)], ['/about/', T.about(ctx)], ['/contact/', T.contact(ctx)]];
  for (const c of cats) out.push([`/categories/${c.slug}/`, T.category(ctx, c)]);
  for (const c of cats) for (const p of c.products) {
    const related = c.products.filter((r) => r !== p && !(p.variants.length && p.variants.some((v) => v.slug === r.slug))).slice(0, 4);
    out.push([`/products/${p.slug}/`, T.product(ctx, p, c, related.length ? related : c.products.filter((r) => r !== p).slice(0, 4))]);
  }
  for (const pg of pages) out.push([`/${pg.slug}/`, T.contentPage(ctx, pg)]);

  let biggest = 0;
  for (const [path, html] of out) {
    const title = html.match(/<title>(.*?)<\/title>/)[1], desc = html.match(/name="description" content="(.*?)"/)[1];
    const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    if (unesc(title).length >= 60) warnings.push(`${path}: title ${unesc(title).length} chars`);
    if (unesc(desc).length >= 155) warnings.push(`${path}: description ${unesc(desc).length} chars`);
    if ((html.match(/<h1[\s>]/g) || []).length !== 1) warnings.push(`${path}: not exactly one h1`);
    const rel = relPrefix(path), page = html.replaceAll(TOKEN, rel);
    styleHashes.add(cssHash(page));
    biggest = Math.max(biggest, Buffer.byteLength(page));
    await mkdir(join(outDir, path), { recursive: true });
    await writeFile(join(outDir, path, 'index.html'), page);
  }
  // 404 is served at any depth by the CDN, so it keeps root-absolute URLs.
  const nf = T.notFound(ctx).replaceAll(TOKEN, '/').replace('<meta name="description"', '<meta name="robots" content="noindex"><meta name="description"');
  styleHashes.add(cssHash(nf));
  await writeFile(join(outDir, '404.html'), nf);
  for (const p of products) if (!p.textConfirmed) warnings.push(`${p.slug}: "What is it" and history are OWNER TO CONFIRM`);
  if (!site.historyConfirmed) warnings.push('site history is OWNER TO CONFIRM');
  for (const pg of pages) if (!pg.confirmed) warnings.push(`/${pg.slug}/: OWNER TO CONFIRM`);

  const today = new Date().toISOString().slice(0, 10);
  await writeFile(join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${out.map(([p]) => `<url><loc>${site.baseUrl}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  await writeFile(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
  await mkdir(join(outDir, '.well-known'), { recursive: true });
  const expires = new Date(Date.now() + 330 * 864e5).toISOString().replace(/\.\d+Z$/, 'Z');
  await writeFile(join(outDir, '.well-known/security.txt'), `Contact: ${site.baseUrl}/contact/\nContact: tel:${site.contact.phone.replace(/\s/g, '')}\nExpires: ${expires}\nPreferred-Languages: en\nCanonical: ${site.baseUrl}/.well-known/security.txt\n`);
  const csp = `default-src 'none'; script-src 'self'; style-src ${[...styleHashes].map((h) => `'sha256-${h}'`).join(' ')}; img-src 'self' blob:; font-src 'self'; connect-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests`;
  await writeFile(join(outDir, '_headers'), `/*\n  Content-Security-Policy: ${csp}\n  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()\n  Cross-Origin-Opener-Policy: same-origin\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
  return { pages: out.length + 1, warnings, csp, biggestHtml: biggest, cssBytes: a.css.length, js: jsBytes };
}

// Reads a seed or upload file from a plain directory (CLI and tests).
export const dirMedia = (dir) => async (name) => readFile(join(dir, name)).catch(() => null);
