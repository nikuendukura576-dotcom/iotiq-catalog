// First-run: creates the ONE owner account, prints the TOTP QR and 10 backup codes once,
// and loads seed.json into the encrypted database. There is no registration route and no default password.
import { createInterface } from 'node:readline/promises';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import QRCode from 'qrcode';
import { openDb, importSeed } from '../owner-site/db.mjs';
import { hashPassword, newTotpSecret, otpauthUrl, base32, writeUserSecrets } from '../owner-site/auth.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

export async function createOwner(env, email, password) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email.');
  if (password.length < 14) throw new Error('Password must be at least 14 characters.');
  const dataDir = env.DATA_DIR || join(ROOT, 'data');
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const store = openDb(join(dataDir, 'owner.db'), env.DATA_KEY);
  try {
    if (store.db.prepare('SELECT 1 FROM users').get()) throw new Error('An owner account already exists. This script only runs once.');
    if (store.isEmpty()) importSeed(store, JSON.parse(readFileSync(join(ROOT, 'seed.json'), 'utf8')), (n) => { try { return readFileSync(join(ROOT, 'seed-media', n)); } catch { return null; } });
    const secret = newTotpSecret();
    const { lastInsertRowid: id } = store.db.prepare('INSERT INTO users (email, pw_hash, totp, created_at) VALUES (?, ?, ?, ?)').run(email.toLowerCase(), await hashPassword(password), store.c.enc(secret), Date.now());
    const codes = await writeUserSecrets(store, id, secret);
    store.audit(id, 'cli', 'owner.create');
    return { secret, codes };
  } finally { store.db.close(); }
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const email = (await rl.question('Owner email: ')).trim();
  // Hide the password while typing.
  const ask = async (q) => { rl._writeToOutput = (s) => rl.output.write(s.includes(q) ? s : '*'); const a = await rl.question(q); rl._writeToOutput = (s) => rl.output.write(s); rl.output.write('\n'); return a; };
  const password = await ask('Password (min 14 characters): ');
  if (password !== await ask('Repeat password: ')) { console.error('Passwords do not match.'); process.exit(1); }
  rl.close();
  try {
    const { secret, codes } = await createOwner(process.env, email, password);
    const url = otpauthUrl(email, secret);
    console.log('\nScan this QR code in your authenticator app (shown once):\n');
    console.log(await QRCode.toString(url, { type: 'terminal', small: true }));
    console.log(`Manual key: ${base32(secret)}\n\nBackup codes (single use, shown once, store them safely):\n${codes.map((c, i) => `${String(i + 1).padStart(2)}. ${c}`).join('\n')}\n`);
    console.log('Done. Clear your terminal scrollback after saving these.');
  } catch (e) { console.error(e.message); process.exit(1); }
}
