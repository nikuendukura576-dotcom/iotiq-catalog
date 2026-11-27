// Owner site: security and end-to-end flow (login → edit → publish → change is live).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, cp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { buildApp } from '../owner-site/server.mjs';
import { createOwner } from '../scripts/setup-owner.mjs';
import { totp } from '../owner-site/auth.mjs';

const EMAIL = 'owner@example.test', PASS = 'correct horse battery staple 9';
const HOST = 'ctl-test.example.test';
let app, store, env, secret, codes, dir;
const code = (offset = 0) => totp(secret, Math.floor(Date.now() / 30000) + offset);
const jar = (res) => Object.fromEntries([res.headers['set-cookie']].flat().filter(Boolean).map((c) => c.split(';')[0].split('=')));
const cookieHeader = (j) => Object.entries(j).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ');
// Distinct client IPs so the per-IP rate limit (10 logins/min) does not throttle the suite itself.
const req = (o) => app.inject({ remoteAddress: `10.9.${randomBytes(1)[0]}.${randomBytes(1)[0]}`, ...o, headers: { host: HOST, ...(o.headers || {}) } });
const form = (o) => new URLSearchParams(o).toString();
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

async function loginForm() {
  const r = await req({ url: '/login' });
  const pre = jar(r)['__Host-iotiq_pre'];
  return { pre, csrf: r.body.match(/name="_csrf" value="([^"]+)"/)[1] };
}
async function login(c = code()) {
  const { pre, csrf } = await loginForm();
  return req({ method: 'POST', url: '/login', headers: { ...FORM, cookie: `__Host-iotiq_pre=${pre}` }, payload: form({ _csrf: csrf, email: EMAIL, password: PASS, code: c }) });
}
async function session() {
  // Replay protection allows each TOTP step once; reset the stored step so helper logins can reuse the current code.
  store.db.prepare('UPDATE users SET totp_step = 0').run();
  const r = await login(code());
  assert.equal(r.statusCode, 303);
  const sid = jar(r)['__Host-iotiq_sid'];
  const dash = await req({ url: '/', headers: { cookie: `__Host-iotiq_sid=${sid}` } });
  return { sid, csrf: dash.body.match(/name="_csrf" value="([^"]+)"/)[1] };
}

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'iotiq-'));
  env = { NODE_ENV: 'test', DATA_KEY: randomBytes(32).toString('hex'), DATA_DIR: dir, OWNER_HOST: HOST, PUBLIC_OUT: join(dir, 'public') };
  ({ secret, codes } = await createOwner(env, EMAIL, PASS));
  await cp(fileURLToPath(new URL('../.cache/img', import.meta.url)), join(dir, 'cache'), { recursive: true }).catch(() => {});
  ({ app, store } = await buildApp(env));
});
after(async () => { await app.close(); await rm(dir, { recursive: true, force: true }); });

test('first-run refuses a second owner and weak passwords', async () => {
  await assert.rejects(createOwner(env, 'x@example.test', 'another long password!'), /already exists/);
  await assert.rejects(createOwner({ ...env, DATA_DIR: join(dir, 'x') }, 'x@example.test', 'short'), /14/);
});

test('no registration route exists', async () => {
  for (const url of ['/register', '/signup', '/users/new']) assert.equal((await req({ url })).statusCode, 404);
});

test('wrong host is 404, responses carry security headers', async () => {
  assert.equal((await app.inject({ url: '/login', headers: { host: 'iotiq.co.in' } })).statusCode, 404);
  const r = await req({ url: '/login' });
  assert.match(r.headers['content-security-policy'], /script-src 'self'/);
  assert.doesNotMatch(r.headers['content-security-policy'], /unsafe-(inline|eval)/);
  assert.match(r.headers['strict-transport-security'], /preload/);
  assert.equal(r.headers['x-robots-tag'], 'noindex, nofollow');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.match(r.headers['set-cookie'], /HttpOnly; Secure; SameSite=Strict/);
});

test('wrong password, wrong TOTP and unknown email give the identical error', async () => {
  const bodies = [];
  for (const [email, password, c] of [[EMAIL, 'wrong password here!!', code()], [EMAIL, PASS, '000000'], ['nobody@example.test', PASS, code()]]) {
    const { pre, csrf } = await loginForm();
    const r = await req({ method: 'POST', url: '/login', headers: { ...FORM, cookie: `__Host-iotiq_pre=${pre}` }, payload: form({ _csrf: csrf, email, password, code: c }) });
    assert.equal(r.statusCode, 401);
    assert.equal(r.headers['set-cookie'].includes('iotiq_sid='), false);
    bodies.push(r.body.match(/role="alert">([^<]+)/)[1]);
  }
  assert.equal(new Set(bodies).size, 1);
  store.db.prepare('DELETE FROM login_attempts').run();
});

test('login without the pre-login CSRF token fails', async () => {
  const r = await req({ method: 'POST', url: '/login', headers: FORM, payload: form({ _csrf: 'x', email: EMAIL, password: PASS, code: code() }) });
  assert.equal(r.statusCode, 400);
});

test('lockout after 5 failures blocks even the right credentials, then clears', async () => {
  for (let i = 0; i < 5; i++) {
    const { pre, csrf } = await loginForm();
    await req({ method: 'POST', url: '/login', headers: { ...FORM, cookie: `__Host-iotiq_pre=${pre}` }, payload: form({ _csrf: csrf, email: EMAIL, password: 'nope nope nope nope', code: '123456' }) });
  }
  assert.equal((await login(code())).statusCode, 401);
  store.db.prepare('DELETE FROM login_attempts').run();
});

test('TOTP codes cannot be replayed; backup codes are single use', async () => {
  const c = code();
  assert.equal((await login(c)).statusCode, 303);
  assert.equal((await login(c)).statusCode, 401);
  const b = codes.shift();
  assert.equal((await login(b)).statusCode, 303);
  assert.equal((await login(b)).statusCode, 401);
  store.db.prepare('DELETE FROM login_attempts').run();
});

test('admin routes while logged out: GET redirects to login, POST is refused', async () => {
  for (const url of ['/', '/products', '/categories', '/settings', '/audit', '/account', '/preview/', '/products/retrofits']) {
    const r = await req({ url });
    assert.equal(r.statusCode, 303, url);
    assert.equal(r.headers.location, '/login');
  }
  for (const url of ['/publish', '/products/retrofits', '/settings', '/account/password']) assert.equal((await req({ method: 'POST', url, headers: FORM, payload: '' })).statusCode, 401, url);
});

test('missing or wrong CSRF token is refused', async () => {
  const s = await session();
  const r = await req({ method: 'POST', url: '/settings', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ intro: 'x' }) });
  assert.equal(r.statusCode, 403);
  const r2 = await req({ method: 'POST', url: '/publish', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ _csrf: 'forged' }) });
  assert.equal(r2.statusCode, 403);
});

test('session expires after 15 idle minutes and is rotated on login', async () => {
  const s = await session();
  store.db.prepare('UPDATE sessions SET last_seen = ?').run(Date.now() - 16 * 60 * 1000);
  assert.equal((await req({ url: '/', headers: { cookie: `__Host-iotiq_sid=${s.sid}` } })).statusCode, 303);
  const s2 = await session();
  assert.notEqual(s.sid, s2.sid);
});

test('sensitive actions need password + TOTP again', async () => {
  const s = await session();
  const r = await req({ method: 'POST', url: '/account/sessions', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ _csrf: s.csrf, password: PASS, code: '000000' }) });
  assert.equal(r.statusCode, 401);
  const r2 = await req({ method: 'POST', url: '/account/password', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ _csrf: s.csrf, password: 'wrong wrong wrong!', code: codes[0], newPassword: 'x'.repeat(20), newPassword2: 'x'.repeat(20) }) });
  assert.equal(r2.statusCode, 401);
});

async function upload(s, name, buf, type = 'application/octet-stream', csrf = s.csrf) {
  const boundary = '----iotiq' + randomBytes(6).toString('hex');
  const payload = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="_csrf"\r\n\r\n${csrf}\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`),
    buf, Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return req({ method: 'POST', url: '/products/retrofits/media', headers: { 'content-type': `multipart/form-data; boundary=${boundary}`, cookie: `__Host-iotiq_sid=${s.sid}` }, payload });
}

test('uploads: SVG, fake extensions, oversize and missing CSRF are rejected; images are re-encoded without metadata', async () => {
  const s = await session();
  const before = store.get('product', 'retrofits').image;
  const svgR = await upload(s, 'x.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/svg+xml');
  assert.match(decodeURIComponent(svgR.headers.location), /Rejected/);
  const fake = await upload(s, 'evil.png', Buffer.from('<?php system($_GET["c"]); ?>'.padEnd(64)), 'image/png');
  assert.match(decodeURIComponent(fake.headers.location), /Rejected/);
  const corrupt = await upload(s, 'c.jpg', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(200)]), 'image/jpeg');
  assert.match(decodeURIComponent(corrupt.headers.location), /Rejected/);
  const big = await upload(s, 'big.jpg', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(6 * 1024 * 1024)]), 'image/jpeg');
  assert.equal(big.statusCode, 413);
  const noCsrf = await upload(s, 'a.png', await sharp({ create: { width: 8, height: 8, channels: 3, background: '#f00' } }).png().toBuffer(), 'image/png', 'bad');
  assert.equal(noCsrf.statusCode, 403);
  assert.equal(store.get('product', 'retrofits').image, before);

  const withExif = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#0f0' } }).withExif({ IFD0: { Artist: 'secret-gps-owner' } }).jpeg().toBuffer();
  const ok = await upload(s, 'photo.jpg', withExif, 'image/jpeg');
  assert.match(ok.headers.location, /Uploaded/);
  const name = store.get('product', 'retrofits').image;
  assert.match(name, /^[0-9a-f]{32}\.webp$/);
  const stored = store.getMedia(name);
  assert.equal((await sharp(stored).metadata()).format, 'webp');
  assert.equal(stored.includes('secret-gps-owner'), false);
  // Encrypted at rest: the raw DB blob is not the WebP.
  const raw = store.db.prepare('SELECT body FROM media WHERE name = ?').get(name).body;
  assert.equal(raw.toString('ascii', 8, 12) === 'WEBP', false);
});

test('GLB: valid self-contained file accepted; external URI rejected', async () => {
  const s = await session();
  const glb = (json) => {
    let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
    const h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + j.length, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
    return Buffer.concat([h, j]);
  };
  const bad = await upload(s, 'm.glb', glb({ asset: { version: '2.0' }, buffers: [{ uri: 'https://evil.test/x.bin', byteLength: 4 }] }));
  assert.match(decodeURIComponent(bad.headers.location), /Rejected/);
  const good = await upload(s, 'm.glb', glb({ asset: { version: '2.0' }, scenes: [{ nodes: [] }], scene: 0 }));
  assert.match(good.headers.location, /Uploaded/);
  assert.match(store.get('product', 'retrofits').glb, /\.glb$/);
  await req({ method: 'POST', url: '/products/retrofits/media/remove', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ _csrf: s.csrf, kind: 'glb' }) });
  assert.equal(store.get('product', 'retrofits').glb, null);
});

test('invalid product input is not saved (zod validation, output escaped)', async () => {
  const s = await session();
  const p = store.get('product', 'ir-blasters');
  const r = await req({ method: 'POST', url: '/products/ir-blasters', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ _csrf: s.csrf, name: '<script>x</script>', slug: 'Bad Slug!', category: 'nope', model: '{"preset":"evil"}', room: 'living', spot: 'wall' }) });
  assert.equal(r.statusCode, 400);
  assert.equal(r.body.includes('<script>x</script>'), false);
  assert.deepEqual(store.get('product', 'ir-blasters'), p);
});

test('end to end: edit a product, publish, change appears on the public site', async () => {
  const s = await session();
  const p = store.get('product', 'ir-blasters');
  const payload = form({
    _csrf: s.csrf, name: p.name, slug: p.slug, seoTitle: '', category: p.category, tagline: 'QA tagline check 42', whatIs: p.whatIs, history: p.history,
    features: p.features.join('\n'), benefits: p.benefits.join('\n'), variants: '', before: p.scene.before, after: p.scene.after, room: p.scene.room, spot: p.scene.spot, model: JSON.stringify(p.model), published: '1',
  });
  const r = await req({ method: 'POST', url: '/products/ir-blasters', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload });
  assert.equal(r.statusCode, 303);
  const pub = await req({ method: 'POST', url: '/publish', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ _csrf: s.csrf }) });
  assert.equal(pub.statusCode, 303);
  assert.match(decodeURIComponent(pub.headers.location), /Published \d+ pages/);
  const html = await readFile(join(env.PUBLIC_OUT, 'products/ir-blasters/index.html'), 'utf8');
  assert.match(html, /QA tagline check 42/);
  const audit = store.db.prepare("SELECT action FROM audit WHERE action IN ('product.edit','publish')").all().map((x) => x.action);
  assert.deepEqual([...new Set(audit)].sort(), ['product.edit', 'publish']);
}, { timeout: 180000 });

test('unpublish hides a product and its variant links from the public build', async () => {
  const s = await session();
  const p = store.get('product', 'touch-panel-2-module');
  store.put('product', p.slug, { ...p, published: false });
  await req({ method: 'POST', url: '/publish', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ _csrf: s.csrf }) });
  const html = await readFile(join(env.PUBLIC_OUT, 'products/touch-panel-4-module/index.html'), 'utf8');
  assert.equal(html.includes('/products/touch-panel-2-module/'), false);
  await assert.rejects(readFile(join(env.PUBLIC_OUT, 'products/touch-panel-2-module/index.html')));
  store.put('product', p.slug, p);
}, { timeout: 180000 });

test('re-generate 2FA swaps the secret only after a valid new code', async () => {
  const s = await session();
  const ck = { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` };
  const start = await req({ method: 'POST', url: '/account/2fa', headers: ck, payload: form({ _csrf: s.csrf, password: PASS, code: codes.shift() }) });
  assert.equal(start.statusCode, 200);
  const key = start.body.match(/<code>([A-Z2-7]+)<\/code>/)[1];
  const bits = [...key].map((ch) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5, '0')).join('');
  const newSecret = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const bad = await req({ method: 'POST', url: '/account/2fa/confirm', headers: ck, payload: form({ _csrf: s.csrf, code: '000000' }) });
  assert.equal(bad.statusCode, 400);
  const ok = await req({ method: 'POST', url: '/account/2fa/confirm', headers: ck, payload: form({ _csrf: s.csrf, code: totp(newSecret, Math.floor(Date.now() / 30000)) }) });
  assert.equal(ok.statusCode, 200);
  codes = [...ok.body.matchAll(/<code>([A-Z2-7-]{14})<\/code>/g)].map((m) => m[1]);
  assert.equal(codes.length, 10);
  secret = newSecret;
});

test('log out all sessions', async () => {
  const a = await session(), b = await session();
  await req({ method: 'POST', url: '/account/sessions', headers: { ...FORM, cookie: `__Host-iotiq_sid=${a.sid}` }, payload: form({ _csrf: a.csrf, password: PASS, code: codes.shift() }) });
  assert.equal((await req({ url: '/', headers: { cookie: `__Host-iotiq_sid=${b.sid}` } })).statusCode, 303);
});

test('errors never leak stack traces', async () => {
  const s = await session();
  const r = await req({ method: 'POST', url: '/settings', headers: { ...FORM, cookie: `__Host-iotiq_sid=${s.sid}` }, payload: form({ _csrf: s.csrf, intro: '' }) });
  assert.equal(r.statusCode, 400);
  assert.doesNotMatch(r.body, /at .*\.mjs|Error:|zod/i);
});
