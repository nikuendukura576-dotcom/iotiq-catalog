// One command for local use (Windows, macOS, Linux):  npm run dev
// 1. Creates .env with a fresh random DATA_KEY if it is missing.
// 2. First run only: asks for the owner email/password and prints the authenticator QR + backup codes.
// 3. Starts the owner site and a local copy of the public site, and prints both links.
import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
process.chdir(ROOT); // relative paths in .env resolve against the project folder
const envFile = join(ROOT, '.env');
if (!existsSync(envFile)) {
  writeFileSync(envFile, `# Local settings created by "npm run dev". Never commit this file.
DATA_KEY=${randomBytes(32).toString('hex')}
DATA_DIR=./data
OWNER_HOST=localhost
PUBLIC_OUT=./public-site/dist
PUBLIC_BASE_URL=https://catalog.iotiq.co.in
PORT=3100
PUBLISH_DEPLOY=false
`, { mode: 0o600 });
  console.log('Created .env with a new encryption key (keep it: without it the local database cannot be read).');
}
process.loadEnvFile(envFile);
process.env.NODE_ENV ||= 'development';

const { buildApp } = await import('../owner-site/server.mjs');
const { serve } = await import('./serve.mjs');
let { app, store, publish } = await buildApp(process.env);
if (!store.db.prepare('SELECT 1 FROM users').get()) {
  await app.close(); // setup writes to the same database file
  const { setupInteractive } = await import('./setup-owner.mjs');
  await setupInteractive(process.env);
  ({ app, store, publish } = await buildApp(process.env));
}
if (!existsSync(join(process.env.PUBLIC_OUT, 'index.html'))) {
  console.log('Building the public site from the database (first time takes about a minute)...');
  console.log(await publish());
}
const port = +process.env.PORT || 3100, previewPort = +process.env.PREVIEW_PORT || 8080;
await app.listen({ port, host: '127.0.0.1' });
await serve(process.env.PUBLIC_OUT, previewPort);
console.log(`
  Public site : http://localhost:${previewPort}/
  Owner site  : http://localhost:${port}/login   (email + password + 6-digit authenticator code)

  Use "localhost" (not 127.0.0.1) for the owner site. Press Ctrl+C to stop.
  Changes appear on the public site after "Publish to live site" on the owner dashboard.
`);
