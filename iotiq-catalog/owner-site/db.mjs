// SQLite store. All content and media are encrypted at rest with AES-256-GCM (key from DATA_KEY).
import Database from 'better-sqlite3';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function crypto(keyHex) {
  if (!/^[0-9a-f]{64}$/i.test(keyHex || '')) throw new Error('DATA_KEY must be 64 hex characters (32 bytes). Generate: openssl rand -hex 32');
  const key = Buffer.from(keyHex, 'hex');
  const enc = (buf) => {
    const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([c.update(buf), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), ct]);
  };
  const dec = (blob) => {
    const d = createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12));
    d.setAuthTag(blob.subarray(12, 28));
    return Buffer.concat([d.update(blob.subarray(28)), d.final()]);
  };
  return { enc, dec, encJson: (o) => enc(Buffer.from(JSON.stringify(o))), decJson: (b) => JSON.parse(dec(b).toString()) };
}

export function openDb(file, keyHex) {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, totp BLOB NOT NULL, totp_step INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS backup_codes (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, code_hash TEXT NOT NULL, used_at INTEGER);
CREATE TABLE IF NOT EXISTS sessions (id_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, csrf TEXT NOT NULL, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL, pending_totp BLOB);
CREATE TABLE IF NOT EXISTS login_attempts (key TEXT PRIMARY KEY, fails INTEGER NOT NULL, locked_until INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS content (kind TEXT NOT NULL, key TEXT NOT NULL, body BLOB NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (kind, key));
CREATE TABLE IF NOT EXISTS media (name TEXT PRIMARY KEY, body BLOB NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, user_id INTEGER, ip TEXT, action TEXT NOT NULL, detail TEXT);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  const c = crypto(keyHex);
  const q = {
    put: db.prepare('INSERT INTO content (kind, key, body, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(kind, key) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at'),
    get: db.prepare('SELECT body FROM content WHERE kind = ? AND key = ?'),
    all: db.prepare('SELECT body FROM content WHERE kind = ?'),
    del: db.prepare('DELETE FROM content WHERE kind = ? AND key = ?'),
    mediaPut: db.prepare('INSERT OR REPLACE INTO media (name, body, created_at) VALUES (?, ?, ?)'),
    mediaGet: db.prepare('SELECT body FROM media WHERE name = ?'),
    audit: db.prepare('INSERT INTO audit (ts, user_id, ip, action, detail) VALUES (?, ?, ?, ?, ?)'),
    metaGet: db.prepare('SELECT value FROM meta WHERE key = ?'),
    metaSet: db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)'),
  };
  const store = {
    db, c,
    put: (kind, key, obj) => q.put.run(kind, key, c.encJson(obj), Date.now()),
    get: (kind, key) => { const r = q.get.get(kind, key); return r ? c.decJson(r.body) : null; },
    all: (kind) => q.all.all(kind).map((r) => c.decJson(r.body)),
    del: (kind, key) => q.del.run(kind, key),
    putMedia: (name, buf) => q.mediaPut.run(name, c.enc(buf), Date.now()),
    getMedia: (name) => { const r = q.mediaGet.get(name); return r ? c.dec(r.body) : null; },
    audit: (userId, ip, action, detail = '') => q.audit.run(Date.now(), userId, ip, action, String(detail).slice(0, 500)),
    meta: (k, v) => (v === undefined ? q.metaGet.get(k)?.value : q.metaSet.run(k, String(v))),
    // Full data object in the shape the public build expects.
    snapshot: () => ({ site: store.get('site', 'site'), categories: store.all('category'), products: store.all('product'), pages: store.all('page') }),
    isEmpty: () => !q.get.get('site', 'site'),
  };
  return store;
}

// Load seed.json + seed media into an empty store (first run).
export function importSeed(store, seed, readSeedMedia) {
  store.db.transaction(() => {
    store.put('site', 'site', seed.site);
    for (const x of seed.categories) store.put('category', x.slug, x);
    for (const x of seed.products) store.put('product', x.slug, x);
    for (const x of seed.pages) store.put('page', x.slug, x);
  })();
  for (const p of seed.products) if (p.image) { const b = readSeedMedia(p.image); if (b) store.putMedia(p.image, b); }
}
