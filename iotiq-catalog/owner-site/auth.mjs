// Passwords (Argon2id), TOTP (RFC 6238), backup codes, sessions and lockout.
import argon2 from 'argon2';
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const IDLE_MS = 15 * 60 * 1000;
const ABSOLUTE_MS = 8 * 60 * 60 * 1000;
const LOCK_AFTER = 5, LOCK_MS = 15 * 60 * 1000;
const ARGON = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 };
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const hashPassword = (pw) => argon2.hash(pw, ARGON);
const DUMMY = await argon2.hash(randomBytes(16).toString('hex'), ARGON); // equalises timing for unknown emails
const verifyPassword = (hash, pw) => argon2.verify(hash || DUMMY, pw).catch(() => false);

export function base32(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  return bits ? out + B32[(val << (5 - bits)) & 31] : out;
}
export const newTotpSecret = () => randomBytes(20);
export function totp(secret, step) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', secret).update(msg).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
// Returns the matched time step (for replay protection) or 0.
export function checkTotp(secret, code, lastStep, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return 0;
  const step = Math.floor(now / 30000);
  for (const s of [step - 1, step, step + 1]) {
    if (s > lastStep && timingSafeEqual(Buffer.from(totp(secret, s)), Buffer.from(code))) return s;
  }
  return 0;
}
export const otpauthUrl = (email, secret) => `otpauth://totp/IOTIQ%20Owner:${encodeURIComponent(email)}?secret=${base32(secret)}&issuer=IOTIQ%20Owner&algorithm=SHA1&digits=6&period=30`;

async function newBackupCodes() {
  const codes = Array.from({ length: 10 }, () => base32(randomBytes(8)).slice(0, 12).replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3'));
  return { codes, hashes: await Promise.all(codes.map((c) => argon2.hash(c.replace(/-/g, ''), ARGON))) };
}

const sha = (s) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('base64url');

export function authApi(store) {
  const { db } = store;
  const q = {
    user: db.prepare('SELECT * FROM users WHERE email = ?'),
    userById: db.prepare('SELECT * FROM users WHERE id = ?'),
    setStep: db.prepare('UPDATE users SET totp_step = ? WHERE id = ?'),
    codes: db.prepare('SELECT id, code_hash FROM backup_codes WHERE user_id = ? AND used_at IS NULL'),
    useCode: db.prepare('UPDATE backup_codes SET used_at = ? WHERE id = ?'),
    att: db.prepare('SELECT * FROM login_attempts WHERE key = ?'),
    attSet: db.prepare('INSERT OR REPLACE INTO login_attempts (key, fails, locked_until, last) VALUES (?, ?, ?, ?)'),
    attClear: db.prepare('DELETE FROM login_attempts WHERE key = ?'),
    sNew: db.prepare('INSERT INTO sessions (id_hash, user_id, csrf, created_at, last_seen) VALUES (?, ?, ?, ?, ?)'),
    sGet: db.prepare('SELECT * FROM sessions WHERE id_hash = ?'),
    sTouch: db.prepare('UPDATE sessions SET last_seen = ? WHERE id_hash = ?'),
    sDel: db.prepare('DELETE FROM sessions WHERE id_hash = ?'),
    sDelUser: db.prepare('DELETE FROM sessions WHERE user_id = ?'),
    sPending: db.prepare('UPDATE sessions SET pending_totp = ? WHERE id_hash = ?'),
    sPurge: db.prepare('DELETE FROM sessions WHERE last_seen < ? OR created_at < ?'),
  };
  const locked = (key, now) => (q.att.get(key)?.locked_until || 0) > now;
  const fail = (key, now) => {
    const a = q.att.get(key), fails = (a && now - a.last < LOCK_MS ? a.fails : 0) + 1;
    q.attSet.run(key, fails, fails >= LOCK_AFTER ? now + LOCK_MS : 0, now);
  };

  // Second factor: a TOTP code or an unused backup code.
  async function secondFactor(user, code) {
    const secret = store.c.dec(user.totp), clean = String(code).replace(/[\s-]/g, '').toUpperCase();
    const step = checkTotp(secret, clean, user.totp_step);
    if (step) { q.setStep.run(step, user.id); return true; }
    if (clean.length === 12) for (const r of q.codes.all(user.id)) {
      if (await argon2.verify(r.code_hash, clean).catch(() => false)) { q.useCode.run(Date.now(), r.id); return true; }
    }
    return false;
  }

  return {
    secondFactor,
    // Every failure returns null, whatever the cause: no user enumeration.
    async login(email, password, code, ip) {
      const now = Date.now(), ek = `e:${sha(email.toLowerCase())}`, ik = `i:${ip}`;
      const user = q.user.get(email.toLowerCase());
      const pwOk = await verifyPassword(user?.pw_hash, password);
      if (locked(ek, now) || locked(ik, now) || !user || !pwOk || !(await secondFactor(user, code))) {
        fail(ek, now); fail(ik, now);
        return null;
      }
      q.attClear.run(ek); q.attClear.run(ik);
      return user;
    },
    async reauth(user, password, code) {
      return (await verifyPassword(user.pw_hash, password)) && secondFactor(user, code);
    },
    createSession(userId) {
      const id = token(), now = Date.now();
      q.sNew.run(sha(id), userId, token(), now, now);
      return id;
    },
    session(id) {
      if (!id) return null;
      const now = Date.now(), s = q.sGet.get(sha(id));
      if (!s) return null;
      if (now - s.last_seen > IDLE_MS || now - s.created_at > ABSOLUTE_MS) { q.sDel.run(s.id_hash); return null; }
      q.sTouch.run(now, s.id_hash);
      return { ...s, user: q.userById.get(s.user_id) };
    },
    destroy: (id) => id && q.sDel.run(sha(id)),
    destroyAll: (userId) => q.sDelUser.run(userId),
    setPending: (idHash, blob) => q.sPending.run(blob, idHash),
    purge: () => q.sPurge.run(Date.now() - IDLE_MS, Date.now() - ABSOLUTE_MS),
  };
}

// Used by the first-run script and by "Re-generate 2FA".
export async function writeUserSecrets(store, userId, secret) {
  const { codes, hashes } = await newBackupCodes();
  store.db.transaction(() => {
    store.db.prepare('UPDATE users SET totp = ?, totp_step = 0 WHERE id = ?').run(store.c.enc(secret), userId);
    store.db.prepare('DELETE FROM backup_codes WHERE user_id = ?').run(userId);
    const ins = store.db.prepare('INSERT INTO backup_codes (user_id, code_hash) VALUES (?, ?)');
    for (const h of hashes) ins.run(userId, h);
  })();
  return codes;
}
