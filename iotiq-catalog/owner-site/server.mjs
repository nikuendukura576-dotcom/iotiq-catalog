// Owner site: login-only CMS that saves to SQLite and regenerates the static public site on Publish.
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import sharp from 'sharp';
import QRCode from 'qrcode';
import { z } from 'zod';
import { readFile, rename, rm, stat, mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.mjs';
import { authApi, hashPassword, newTotpSecret, base32, otpauthUrl, writeUserSecrets, checkTotp, token } from './auth.mjs';
import { build } from '../public-site/build.mjs';
import * as V from './views.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = join(HERE, '..');
const SID = '__Host-iotiq_sid', PRE = '__Host-iotiq_pre';
const COOKIE = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' };
const FAIL = 'Sign-in failed. Check your email, password and code, then try again.';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.css': 'text/css', '.xml': 'application/xml', '.txt': 'text/plain' };

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
const text = (max) => z.string().trim().max(max);
const lines = (max, n) => z.string().max(max * n).transform((s) => s.split('\n').map((l) => l.trim()).filter(Boolean)).pipe(z.array(z.string().max(max)).max(n));
const check = z.literal('1').optional().transform(Boolean);
const S = {
  login: z.object({ _csrf: z.string().max(100), email: z.string().trim().max(200), password: z.string().max(200), code: z.string().max(20) }),
  reauth: z.object({ password: z.string().max(200), code: z.string().max(20) }),
  password: z.object({ newPassword: z.string().min(14).max(200), newPassword2: z.string().max(200) }),
  category: z.object({ name: text(60).min(1), slug: slug.optional() }),
  move: z.object({ dir: z.enum(['up', 'down']) }),
  product: z.object({
    name: text(80).min(1), slug, seoTitle: text(43), category: slug, tagline: text(120), whatIs: text(400), history: text(400), textConfirmed: check,
    features: lines(80, 8), benefits: lines(80, 8), variants: lines(100, 12), before: text(200), after: text(200),
    room: z.enum(['living', 'bedroom', 'entrance', 'outdoor', 'utility']), spot: z.enum(['wall', 'ceiling', 'window', 'door', 'table', 'panel', 'tank', 'gate', 'corner']),
    model: z.string().max(1000), published: check,
  }),
  model: z.object({ preset: z.enum(['panel', 'box', 'cube', 'puck', 'meter', 'phone', 'handheld', 'curtain', 'tank', 'gatemotor', 'lock', 'screen', 'camera', 'button', 'siren', 'contact', 'barrier', 'rail']) })
    .catchall(z.union([z.number().min(0).max(40), z.boolean(), z.string().regex(/^#[0-9a-fA-F]{6}$/)])).refine((m) => Object.keys(m).length <= 12),
  settings: z.object({ intro: text(500).min(1), history: text(500).min(1), historyConfirmed: check, tagline: text(120).min(1), badges: lines(40, 4), phone: z.string().trim().regex(/^\+?[0-9 ]{8,20}$/), web: text(80).min(3), zoneLabel: text(60).min(1), address: text(200).min(1) }),
  page: z.object({ title: text(60).min(1), body: text(20000).min(1), confirmed: check }),
  media: z.object({ kind: z.enum(['image', 'glb']) }),
};

export async function buildApp(env = process.env) {
  const DATA = env.DATA_DIR || join(ROOT, 'data');
  await mkdir(DATA, { recursive: true, mode: 0o700 });
  const store = openDb(join(DATA, 'owner.db'), env.DATA_KEY);
  const auth = authApi(store);
  const publicOut = env.PUBLIC_OUT || join(ROOT, 'public-site/dist');
  const previewOut = join(DATA, 'preview'), cacheDir = join(DATA, 'cache');
  const allow = (env.IP_ALLOWLIST || '').split(',').map((s) => s.trim()).filter(Boolean);
  let building = false, previewCsp = '';

  const app = Fastify({ logger: env.NODE_ENV === 'test' ? false : { level: env.NODE_ENV === 'development' ? 'warn' : 'info', redact: ['req.headers.cookie', 'req.headers.authorization'] }, trustProxy: env.TRUST_PROXY || '127.0.0.1', bodyLimit: 64 * 1024 });
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], fontSrc: ["'self'"], objectSrc: ["'none'"], baseUri: ["'none'"], formAction: ["'self'"], frameAncestors: ["'none'"] } },
    hsts: { maxAge: 63072000, includeSubDomains: true, preload: true }, crossOriginEmbedderPolicy: false,
  });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });
  await app.register(cookie);
  await app.register(formbody, { bodyLimit: 64 * 1024 });
  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5, fieldSize: 200, parts: 6 } });

  app.addHook('onRequest', async (req, reply) => {
    reply.header('X-Robots-Tag', 'noindex, nofollow').header('Cache-Control', 'no-store');
    if (env.OWNER_HOST && req.hostname !== env.OWNER_HOST) return reply.code(404).send('Not found');
    if (allow.length && !allow.includes(req.ip)) return reply.code(404).send('Not found');
  });
  app.setErrorHandler((err, req, reply) => {
    req.log.warn({ err: err.message, code: err.code }, 'request error');
    const code = err.statusCode && err.statusCode < 500 ? err.statusCode : 500;
    reply.code(code).type('text/plain').send(code === 413 ? 'Upload too large.' : code === 429 ? 'Too many requests. Wait a minute.' : code < 500 ? 'Bad request.' : 'Something went wrong.');
  });
  app.setNotFoundHandler((req, reply) => reply.code(404).type('text/plain').send('Not found'));

  const ip = (req) => req.ip;
  const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  // Guard: session required; CSRF required on every state-changing request.
  const guard = async (req, reply) => {
    const s = auth.session(req.cookies[SID]);
    if (!s) {
      reply.clearCookie(SID, COOKIE);
      return req.method === 'GET' ? reply.redirect('/login', 303) : reply.code(401).type('text/plain').send('Session expired. Sign in again.');
    }
    req.s = s;
    if (req.method !== 'GET' && !req.isMultipart() && !safeEq(req.body?._csrf, s.csrf)) return reply.code(403).send('Bad request.');
  };
  const html = (reply, body, code = 200) => reply.code(code).type('text/html; charset=utf-8').send(body);
  const parse = (schema, body) => { const r = schema.safeParse(body); if (!r.success) throw Object.assign(new Error('validation'), { statusCode: 400 }); return r.data; };
  const sorted = (k) => store.all(k).sort((a, b) => a.order - b.order);
  const warnings = () => {
    const d = store.snapshot(), w = [];
    for (const p of d.products) if (!p.textConfirmed) w.push(`${p.name}: "What is it" and history are OWNER TO CONFIRM`);
    if (!d.site.historyConfirmed) w.push('Site history is OWNER TO CONFIRM');
    for (const p of d.pages) if (!p.confirmed) w.push(`${p.title} page is OWNER TO CONFIRM`);
    return w;
  };

  // --- static owner assets, robots, security.txt
  const STATIC = { 'admin.css': ['public/admin.css', 'text/css'], 'admin.js': ['public/admin.js', 'text/javascript'], 'logo.png': ['../public-site/src/brand/logo.png', 'image/png'], 'mark.png': ['../public-site/src/brand/mark.png', 'image/png'] };
  for (const [name, [file, type]] of Object.entries(STATIC)) {
    const body = await readFile(join(HERE, file));
    app.get(`/static/${name}`, (req, reply) => reply.type(type).header('Cache-Control', 'private, max-age=3600').send(body));
  }
  app.get('/favicon.ico', (req, reply) => reply.redirect('/static/mark.png', 301));
  app.get('/robots.txt', (req, reply) => reply.type('text/plain').send('User-agent: *\nDisallow: /\n'));
  app.get('/.well-known/security.txt', (req, reply) => reply.type('text/plain').send(`Contact: ${env.PUBLIC_BASE_URL || 'https://catalog.iotiq.co.in'}/contact/\nExpires: ${new Date(Date.now() + 330 * 864e5).toISOString().replace(/\.\d+Z$/, 'Z')}\n`));

  // --- login / logout
  app.get('/login', (req, reply) => {
    const pre = token();
    reply.setCookie(PRE, pre, { ...COOKIE, maxAge: 900 });
    return html(reply, V.login(pre));
  });
  app.post('/login', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const b = S.login.safeParse(req.body);
    const pre = token();
    reply.setCookie(PRE, pre, { ...COOKIE, maxAge: 900 });
    if (!b.success || !safeEq(b.data._csrf, req.cookies[PRE])) return html(reply, V.login(pre, FAIL), 400);
    const user = await auth.login(b.data.email, b.data.password, b.data.code, ip(req));
    if (!user) { store.audit(null, ip(req), 'login.fail'); return html(reply, V.login(pre, FAIL), 401); }
    auth.destroy(req.cookies[SID]); // rotate: never reuse a pre-login session id
    reply.setCookie(SID, auth.createSession(user.id), COOKIE).clearCookie(PRE, COOKIE);
    store.audit(user.id, ip(req), 'login.ok');
    return reply.redirect('/', 303);
  });
  app.post('/logout', { preHandler: guard }, (req, reply) => {
    auth.destroy(req.cookies[SID]);
    store.audit(req.s.user_id, ip(req), 'logout');
    return reply.clearCookie(SID, COOKIE).redirect('/login', 303);
  });

  // --- dashboard, preview, publish
  app.get('/', { preHandler: guard }, (req, reply) => {
    const ps = store.all('product');
    return html(reply, V.dashboard(req.s.csrf, { products: ps.length, published: ps.filter((p) => p.published).length, categories: store.all('category').length, lastPublish: store.meta('lastPublish'), warnings: warnings() }, req.query.m));
  });
  const runBuild = async (outDir) => {
    if (building) throw Object.assign(new Error('busy'), { statusCode: 409 });
    building = true;
    try {
      const data = store.snapshot();
      if (env.PUBLIC_BASE_URL) data.site.baseUrl = env.PUBLIC_BASE_URL.replace(/\/$/, '');
      return await build({ data, readMedia: async (n) => store.getMedia(n), outDir, cacheDir });
    } finally { building = false; }
  };
  app.post('/preview', { preHandler: guard }, async (req, reply) => {
    previewCsp = (await runBuild(previewOut)).csp;
    store.audit(req.s.user_id, ip(req), 'preview');
    return reply.redirect('/preview/', 303);
  });
  app.get('/preview/*', { preHandler: guard }, async (req, reply) => {
    let p = '/' + (req.params['*'] || '');
    if (p.endsWith('/')) p += 'index.html';
    const file = normalize(join(previewOut, p));
    if (!file.startsWith(previewOut + sep)) return reply.code(404).send('Not found');
    const st = await stat(file).catch(() => null);
    if (!st?.isFile()) return previewCsp ? reply.code(404).type('text/plain').send('Not found') : html(reply, V.page('Preview', '<p>No preview yet. Use "Build preview" on the <a href="/">dashboard</a>.</p>', { csrf: req.s.csrf }));
    if (previewCsp) reply.header('Content-Security-Policy', previewCsp.replace("form-action 'none'", "form-action 'self'"));
    return reply.type(TYPES[extname(file)] || 'application/octet-stream').send(await readFile(file));
  });
  // Build the live site into a temp dir, swap it in atomically, optionally push to the CDN.
  const publish = async (log = app.log) => {
    const next = `${publicOut}.next`, prev = `${publicOut}.prev`;
    const r = await runBuild(next);
    await rm(prev, { recursive: true, force: true });
    await rename(publicOut, prev).catch(() => {});
    await rename(next, publicOut);
    await rm(prev, { recursive: true, force: true });
    let msg = `Published ${r.pages} pages.`;
    if (env.PUBLISH_DEPLOY === 'true') {
      try { await new Promise((ok, no) => execFile(join(ROOT, 'scripts/deploy.sh'), ['public', publicOut], { timeout: 300000 }, (e) => (e ? no(e) : ok()))); msg += ' Deployed to CDN.'; }
      catch (e) { log.error({ err: e.message }, 'deploy failed'); msg += ' CDN deploy FAILED: check server logs.'; }
    }
    store.meta('lastPublish', new Date().toISOString());
    return msg;
  };
  app.post('/publish', { preHandler: guard }, async (req, reply) => {
    const msg = await publish(req.log);
    store.audit(req.s.user_id, ip(req), 'publish', msg);
    return reply.redirect(`/?m=${encodeURIComponent(msg)}`, 303);
  });

  // --- categories
  app.get('/categories', { preHandler: guard }, (req, reply) => html(reply, V.categories(req.s.csrf, sorted('category'), req.query.m)));
  app.post('/categories', { preHandler: guard }, (req, reply) => {
    const b = parse(S.category.required({ slug: true }), req.body);
    if (store.get('category', b.slug)) return reply.redirect('/categories?m=That+slug+already+exists', 303);
    store.put('category', b.slug, { slug: b.slug, name: b.name, order: store.all('category').length });
    store.audit(req.s.user_id, ip(req), 'category.add', b.slug);
    return reply.redirect('/categories?m=Category+added', 303);
  });
  const cat = (req, reply) => { const c = store.get('category', req.params.slug); if (!c) reply.code(404).send('Not found'); return c; };
  app.get('/categories/:slug', { preHandler: guard }, (req, reply) => { const c = cat(req, reply); return c && html(reply, V.categoryEdit(req.s.csrf, c)); });
  app.post('/categories/:slug', { preHandler: guard }, (req, reply) => {
    const c = cat(req, reply); if (!c) return;
    store.put('category', c.slug, { ...c, name: parse(S.category, req.body).name });
    store.audit(req.s.user_id, ip(req), 'category.edit', c.slug);
    return reply.redirect('/categories?m=Saved', 303);
  });
  app.post('/categories/:slug/move', { preHandler: guard }, (req, reply) => {
    const { dir } = parse(S.move, req.body), list = sorted('category'), i = list.findIndex((c) => c.slug === req.params.slug), j = dir === 'up' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= list.length) return reply.redirect('/categories', 303);
    [list[i], list[j]] = [list[j], list[i]];
    store.db.transaction(() => list.forEach((c, k) => store.put('category', c.slug, { ...c, order: k })))();
    store.audit(req.s.user_id, ip(req), 'category.reorder', req.params.slug);
    return reply.redirect('/categories?m=Order+saved', 303);
  });

  // --- products
  app.get('/products', { preHandler: guard }, (req, reply) => html(reply, V.products(req.s.csrf, sorted('product'), sorted('category'), req.query.m)));
  const blank = () => ({ name: '', slug: '', seoTitle: '', category: sorted('category')[0]?.slug, tagline: '', whatIs: '', history: '', features: [], benefits: [], variants: [], published: false, textConfirmed: false, scene: { room: 'living', spot: 'wall', before: '', after: '' }, model: null });
  app.get('/products/new', { preHandler: guard }, (req, reply) => html(reply, V.productEdit(req.s.csrf, blank(), sorted('category'), { isNew: true })));
  // Re-show what the owner typed after a validation error (raw strings, not parsed lists).
  const asView = (old, b = {}) => ({ ...(old || blank()), ...b, slug: old?.slug ?? b.slug, scene: { room: b.room, spot: b.spot, before: b.before, after: b.after } });
  const saveProduct = (req, reply, old) => {
    const r = S.product.safeParse(req.body);
    let model;
    try { model = S.model.parse(JSON.parse(r.data?.model ?? '')); } catch { model = null; }
    const cats = sorted('category');
    if (!r.success || !model || !cats.some((c) => c.slug === r.data.category)) {
      return html(reply, V.productEdit(req.s.csrf, asView(old, req.body), cats, { isNew: !old, flash: 'Not saved: please check the fields (lists, 3D settings JSON, category).' }), 400);
    }
    const b = r.data;
    if (b.slug !== old?.slug && store.get('product', b.slug)) return html(reply, V.productEdit(req.s.csrf, asView(old, req.body), cats, { isNew: !old, flash: 'Not saved: that slug is already used.' }), 400);
    const variants = b.variants.map((l) => l.split('|').map((s) => s.trim())).filter(([l, s]) => l && slug.safeParse(s).success).map(([label, s]) => ({ label, slug: s }));
    const p = { ...(old || { image: null, glb: null, order: store.all('product').length }), name: b.name, slug: b.slug, seoTitle: b.seoTitle, category: b.category, tagline: b.tagline, whatIs: b.whatIs, history: b.history, textConfirmed: b.textConfirmed, features: b.features, benefits: b.benefits, variants, published: b.published, model, scene: { room: b.room, spot: b.spot, before: b.before, after: b.after } };
    store.db.transaction(() => { if (old && old.slug !== p.slug) store.del('product', old.slug); store.put('product', p.slug, p); })();
    store.audit(req.s.user_id, ip(req), old ? 'product.edit' : 'product.add', p.slug);
    return reply.redirect(`/products/${p.slug}?m=Saved`, 303);
  };
  app.post('/products/new', { preHandler: guard }, (req, reply) => saveProduct(req, reply, null));
  const prod = (req, reply) => { const p = store.get('product', req.params.slug); if (!p) reply.code(404).send('Not found'); return p; };
  app.get('/products/:slug', { preHandler: guard }, (req, reply) => { const p = prod(req, reply); return p && html(reply, V.productEdit(req.s.csrf, p, sorted('category'), { flash: req.query.m })); });
  app.post('/products/:slug', { preHandler: guard }, (req, reply) => { const p = prod(req, reply); return p && saveProduct(req, reply, p); });

  app.post('/products/:slug/media', { preHandler: guard }, async (req, reply) => {
    const p = prod(req, reply); if (!p) return;
    if (!req.isMultipart()) return reply.code(400).send('Bad request.');
    const part = await req.file();
    if (!part || !safeEq(part.fields._csrf?.value, req.s.csrf)) return reply.code(403).send('Bad request.');
    const buf = await part.toBuffer(); // throws 413 past the 5 MB limit
    const kind = sniff(buf);
    if (!kind || (kind === 'glb' && buf.length > 300 * 1024)) return reply.redirect(`/products/${p.slug}?m=${encodeURIComponent('Rejected: only JPG, PNG, WebP (max 5 MB) or GLB (max 300 KB).')}`, 303);
    const name = `${randomBytes(16).toString('hex')}.${kind === 'glb' ? 'glb' : 'webp'}`;
    let out;
    try {
      out = kind === 'glb' ? checkGlb(buf) : await sharp(buf, { limitInputPixels: 40e6, failOn: 'error' }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer(); // re-encode strips all metadata
    } catch { return reply.redirect(`/products/${p.slug}?m=${encodeURIComponent('Rejected: the file could not be read safely.')}`, 303); }
    store.putMedia(name, out);
    store.put('product', p.slug, { ...p, [kind === 'glb' ? 'glb' : 'image']: name });
    store.audit(req.s.user_id, ip(req), 'media.upload', `${p.slug} ${kind}`);
    return reply.redirect(`/products/${p.slug}?m=Uploaded`, 303);
  });
  app.post('/products/:slug/media/remove', { preHandler: guard }, (req, reply) => {
    const p = prod(req, reply); if (!p) return;
    const { kind } = parse(S.media, req.body);
    store.put('product', p.slug, { ...p, [kind]: null });
    store.audit(req.s.user_id, ip(req), 'media.remove', `${p.slug} ${kind}`);
    return reply.redirect(`/products/${p.slug}?m=Removed`, 303);
  });
  app.get('/media/:name', { preHandler: guard }, (req, reply) => {
    if (!/^[a-z0-9-]+\.webp$/.test(req.params.name)) return reply.code(404).send('Not found');
    const b = store.getMedia(req.params.name);
    return b ? reply.type('image/webp').send(b) : reply.code(404).send('Not found');
  });

  // --- site settings + pages
  app.get('/settings', { preHandler: guard }, (req, reply) => html(reply, V.settings(req.s.csrf, store.get('site', 'site'), store.all('page'), req.query.m)));
  app.post('/settings', { preHandler: guard }, (req, reply) => {
    const b = parse(S.settings, req.body), site = store.get('site', 'site');
    store.put('site', 'site', { ...site, intro: b.intro, history: b.history, historyConfirmed: b.historyConfirmed, tagline: b.tagline, badges: b.badges, contact: { phone: b.phone, web: b.web, zoneLabel: b.zoneLabel, address: b.address } });
    store.audit(req.s.user_id, ip(req), 'settings.edit');
    return reply.redirect('/settings?m=Saved', 303);
  });
  const pg = (req, reply) => { const p = store.get('page', req.params.slug); if (!p) reply.code(404).send('Not found'); return p; };
  app.get('/pages/:slug', { preHandler: guard }, (req, reply) => { const p = pg(req, reply); return p && html(reply, V.pageEdit(req.s.csrf, p)); });
  app.post('/pages/:slug', { preHandler: guard }, (req, reply) => {
    const p = pg(req, reply); if (!p) return;
    store.put('page', p.slug, { ...p, ...parse(S.page, req.body) });
    store.audit(req.s.user_id, ip(req), 'page.edit', p.slug);
    return reply.redirect('/settings?m=Page+saved', 303);
  });

  // --- audit + account (sensitive actions need password + TOTP again)
  app.get('/audit', { preHandler: guard }, (req, reply) => html(reply, V.audit(req.s.csrf, store.db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 300').all())));
  app.get('/account', { preHandler: guard }, (req, reply) => html(reply, V.account(req.s.csrf, req.query.m)));
  const reauth = async (req, reply) => {
    const r = S.reauth.safeParse(req.body);
    if (r.success && await auth.reauth(req.s.user, r.data.password, r.data.code)) return true;
    store.audit(req.s.user_id, ip(req), 'reauth.fail', req.url);
    html(reply, V.account(req.s.csrf, '', 'Confirmation failed. Check your password and code.'), 401);
    return false;
  };
  app.post('/account/password', { preHandler: guard, config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (!(await reauth(req, reply))) return;
    const r = S.password.safeParse(req.body);
    if (!r.success || r.data.newPassword !== r.data.newPassword2) return html(reply, V.account(req.s.csrf, '', 'New passwords must match and be at least 14 characters.'), 400);
    store.db.prepare('UPDATE users SET pw_hash = ? WHERE id = ?').run(await hashPassword(r.data.newPassword), req.s.user_id);
    auth.destroyAll(req.s.user_id);
    store.audit(req.s.user_id, ip(req), 'password.change');
    return reply.clearCookie(SID, COOKIE).redirect('/login', 303);
  });
  app.post('/account/2fa', { preHandler: guard, config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (!(await reauth(req, reply))) return;
    const secret = newTotpSecret();
    auth.setPending(req.s.id_hash, store.c.enc(secret));
    const qr = await QRCode.toString(otpauthUrl(req.s.user.email, secret), { type: 'svg', margin: 1 });
    return html(reply, V.twoFaConfirm(req.s.csrf, `data:image/svg+xml;base64,${Buffer.from(qr).toString('base64')}`, base32(secret)));
  });
  app.post('/account/2fa/confirm', { preHandler: guard, config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, reply) => {
    const pending = req.s.pending_totp && store.c.dec(req.s.pending_totp);
    if (!pending || !checkTotp(pending, String(req.body.code || '').trim(), 0)) return html(reply, V.account(req.s.csrf, '', 'Code did not match. Start again.'), 400);
    const codes = await writeUserSecrets(store, req.s.user_id, pending);
    auth.setPending(req.s.id_hash, null);
    store.audit(req.s.user_id, ip(req), '2fa.regenerate');
    return html(reply, V.backupCodes(req.s.csrf, codes));
  });
  app.post('/account/sessions', { preHandler: guard, config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (!(await reauth(req, reply))) return;
    auth.destroyAll(req.s.user_id);
    store.audit(req.s.user_id, ip(req), 'sessions.revoke_all');
    return reply.clearCookie(SID, COOKIE).redirect('/login', 303);
  });

  setInterval(() => auth.purge(), 60000).unref();
  app.addHook('onClose', async () => store.db.close());
  return { app, store, publish };
}

// Magic-byte check. SVG and anything else is refused.
function sniff(b) {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (b.toString('ascii', 0, 4) === 'glTF') return 'glb';
  return null;
}
// GLB 2.0: declared length must match, first chunk JSON, no external URIs (self-contained only).
function checkGlb(b) {
  if (b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length) throw new Error('bad glb');
  const len = b.readUInt32LE(12);
  if (b.readUInt32LE(16) !== 0x4e4f534a || 20 + len > b.length) throw new Error('bad glb');
  const gltf = JSON.parse(b.toString('utf8', 20, 20 + len));
  for (const k of ['buffers', 'images']) for (const x of gltf[k] || []) if (x.uri) throw new Error('external uri');
  return b;
}


if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.loadEnvFile(); } catch { /* no .env: production reads the systemd EnvironmentFile */ }
  try {
    const { app, store } = await buildApp();
    if (!store.db.prepare('SELECT 1 FROM users').get()) throw new Error('No owner account yet. Run: npm run setup-owner   (or npm run dev for local use)');
    await app.listen({ port: +(process.env.PORT || 3100), host: process.env.BIND || '127.0.0.1' });
  } catch (e) { console.error(e.message); process.exit(1); }
}
