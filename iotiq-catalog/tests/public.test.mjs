// Public site: build from seed.json, then check links, SEO rules, per-product features and secrecy.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, dirMedia } from '../public-site/build.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const seed = JSON.parse(await readFile(join(ROOT, 'seed.json'), 'utf8'));
const BASE = seed.site.baseUrl, reBase = BASE.replace(/[.]/g, '\\.').replace(/\//g, '\\/');
let out, files, report;
const walk = async (d) => (await Promise.all((await readdir(d, { withFileTypes: true })).map((e) => (e.isDirectory() ? walk(join(d, e.name)) : join(d, e.name))))).flat();
const html = (p) => readFile(join(out, p, 'index.html'), 'utf8');

before(async () => {
  out = await mkdtemp(join(tmpdir(), 'iotiq-pub-'));
  report = await build({ data: structuredClone(seed), readMedia: dirMedia(join(ROOT, 'seed-media')), outDir: out, cacheDir: join(ROOT, '.cache/img') });
  files = (await walk(out)).map((f) => '/' + relative(out, f));
});
after(() => rm(out, { recursive: true, force: true }));

test('build has no warnings other than OWNER TO CONFIRM items', () => {
  assert.deepEqual(report.warnings.filter((w) => !w.includes('OWNER TO CONFIRM')), []);
});

test('every product in seed.json has a page with 3D viewer, before/after slider, features, benefits, hotspots and call button', async () => {
  assert.equal(seed.products.length, 39);
  for (const p of seed.products) {
    const h = await html(`products/${p.slug}`);
    assert.match(h, /data-3d="viewer"/, p.slug);
    assert.match(h, /data-3d="compare"[\s\S]*type="range"/, p.slug);
    assert.match(h, /data-3d="tour"[\s\S]*class="hotspot/, p.slug);
    assert.match(h, /data-act="explode"/, p.slug);
    assert.match(h, /href="tel:\+918984684689"/, p.slug);
    for (const f of [...p.features, ...p.benefits]) assert.ok(h.includes(f.replace(/&/g, '&amp;').replace(/'/g, '&#39;')), `${p.slug}: ${f}`);
    const cfg = JSON.parse(h.match(/<script type="application\/json" id="cfg">(.*?)<\/script>/)[1]);
    assert.equal(cfg.model.preset, p.model.preset);
  }
});

test('touch panels list all 8 module variants', async () => {
  const h = await html('products/touch-panel-8-module');
  for (const l of ['2 Module', '3 Module', '4 Module', '6 Module, 8 Switch', '8 Module', '12 Module', '16 Module', '18 Module']) assert.ok(h.includes(`>${l}</a>`), l);
});

test('zero broken internal links or assets; all internal URLs are relative (site works from any folder)', async () => {
  const set = new Set(files);
  const broken = [];
  for (const f of files.filter((x) => x.endsWith('.html'))) {
    const h = await readFile(join(out, f), 'utf8');
    const urls = [...h.matchAll(/(?:href|src)="([^"#]+)"/g)].map((m) => m[1]);
    for (const [, s] of h.matchAll(/srcset="([^"]+)"/g)) for (const part of s.split(',')) urls.push(part.trim().split(' ')[0]);
    for (const u of urls) {
      if (/^(https?:|tel:|mailto:)/.test(u)) continue;
      if (f !== '/404.html' && u.startsWith('/')) broken.push(`${f}: root-absolute ${u}`);
      let target = new URL(u, `http://site${f}`).pathname;
      if (target.endsWith('/')) target += 'index.html';
      if (!set.has(decodeURIComponent(target))) broken.push(`${f} -> ${u}`);
    }
  }
  assert.deepEqual(broken, []);
});

test('SEO: unique titles < 60, descriptions < 155, one H1, canonical, OG, JSON-LD parses', async () => {
  const titles = new Set(), descs = new Set();
  const pages = files.filter((f) => f.endsWith('index.html'));
  for (const f of pages) {
    const h = await readFile(join(out, f), 'utf8');
    const un = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const t = un(h.match(/<title>(.*?)<\/title>/)[1]), d = un(h.match(/name="description" content="(.*?)"/)[1]);
    assert.ok(t.length < 60 && t.includes('IOTIQ CATALOG'), `${f} title: ${t}`);
    assert.ok(d.length < 155 && d.length > 50, `${f} desc ${d.length}`);
    assert.ok(!titles.has(t), `duplicate title ${t}`); titles.add(t);
    assert.ok(!descs.has(d), `duplicate desc ${f}`); descs.add(d);
    assert.equal((h.match(/<h1[\s>]/g) || []).length, 1, f);
    assert.ok(h.includes(`<link rel="canonical" href="${BASE}/`), f);
    assert.match(h, /property="og:image" content="https:\/\//);
    const types = [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1])['@type']);
    assert.ok(types.includes('Organization'), f);
    if (f !== '/index.html') assert.ok(types.includes('BreadcrumbList'), f);
    if (f.startsWith('/products/')) { assert.ok(types.includes('Product'), f); assert.doesNotMatch(h, /"offers"|"price"/); }
    const levels = [...h.matchAll(/<h([1-3])[\s>]/g)].map((m) => +m[1]);
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] - levels[i - 1] <= 1, `${f}: heading jump h${levels[i - 1]}→h${levels[i]}`);
  }
});

test('every image has alt text and dimensions', async () => {
  for (const f of files.filter((x) => x.endsWith('.html'))) {
    const h = await readFile(join(out, f), 'utf8');
    for (const [img] of h.matchAll(/<img [^>]+>/g)) { assert.match(img, /alt="/, `${f}: ${img}`); assert.match(img, /width="\d+" height="\d+"/, `${f}: ${img}`); }
  }
});

test('sitemap lists every public page and robots points to it', async () => {
  const sm = await readFile(join(out, 'sitemap.xml'), 'utf8');
  const locs = [...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].replace(BASE, ''));
  assert.equal(locs.length, files.filter((f) => f.endsWith('index.html')).length);
  for (const l of locs) assert.ok(files.includes(`${l}index.html`), l);
  assert.ok((await readFile(join(out, 'robots.txt'), 'utf8')).includes(`Sitemap: ${BASE}/sitemap.xml`));
});

test('no admin link, route name, hostname or secret in any public file', async () => {
  const needles = [/\/login\b/, /\/admin/, /owner\.db/, /DATA_KEY/, /OWNER_HOST/, /ctl-/, /__Host-iotiq/, /\/publish\b/, /\/account\b/, /setup-owner/];
  for (const f of files) {
    const body = await readFile(join(out, f), 'latin1');
    for (const n of needles) assert.doesNotMatch(body, n, `${f} matches ${n}`);
  }
});

test('security headers: strict CSP without unsafe-inline/eval; inline style matches its hash', async () => {
  const h = await readFile(join(out, '_headers'), 'utf8');
  assert.match(h, /script-src 'self'/);
  assert.doesNotMatch(h, /unsafe-inline|unsafe-eval/);
  assert.match(h, /Strict-Transport-Security: max-age=63072000; includeSubDomains; preload/);
  const { createHash } = await import('node:crypto');
  for (const p of ['', 'about', 'products/smart-locks']) { // one inline-CSS hash per folder depth
    const css = (await html(p)).match(/<style>(.*?)<\/style>/s)[1];
    assert.ok(h.includes(createHash('sha256').update(css).digest('base64')), p);
  }
  const page = await html('');
  assert.equal((page.match(/<script(?! type="application\/(?:ld\+)?json")[^>]*>/g) || []).every((s) => /src="/.test(s)), true, 'no inline executable scripts');
  assert.doesNotMatch(page, / style="/, 'no inline style attributes');
});

test('initial HTML + CSS + JS under 60 KB on every page (uncompressed)', async () => {
  const main = files.find((f) => /\/assets\/main-.*\.js$/.test(f));
  const mainBytes = (await readFile(join(out, main))).length;
  for (const f of files.filter((x) => x.endsWith('.html'))) {
    const size = (await readFile(join(out, f))).length + mainBytes;
    assert.ok(size < 60 * 1024, `${f}: ${size} bytes`);
  }
});

test('KNX pages without catalogue photos show a placeholder', async () => {
  for (const s of ['dali-dimming-gateway', 'ip-interface-voice', 'knx-climate-ac-control', 'knx-secure']) assert.match(await html(`products/${s}`), /image coming soon/);
});

test('legal pages exist and privacy policy states no cookies / DPDP', async () => {
  const pp = await html('privacy-policy');
  assert.match(pp, /Digital Personal Data Protection Act, 2023/);
  assert.match(pp, /no cookies/);
  for (const s of ['terms', 'disclaimer', 'copyright', 'wired-vs-wireless', 'technical-snapshot']) await html(s);
});
