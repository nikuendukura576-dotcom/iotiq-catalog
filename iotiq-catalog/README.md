# IOTIQ CATALOG

Two connected websites:

- **Public catalog** (`public-site/`): static, pre-built HTML/CSS/JS for a CDN. No database, no login, no cookies, no third-party scripts.
- **Owner site** (`owner-site/`): login-only CMS on a separate, non-guessable hostname. Node 20+, Fastify, SQLite. Publish regenerates the public site with the same build script and templates.

## Setup (local)

```bash
npm ci                                   # .npmrc: exact versions, no install scripts (natives are prebuilt)
cp .env.example .env                     # set DATA_KEY=$(openssl rand -hex 32), OWNER_HOST=localhost, DATA_DIR=./data, PUBLIC_OUT=./public-site/dist
set -a; . ./.env; set +a
npm run setup-owner                      # once only: creates the owner, prints the TOTP QR + 10 backup codes, loads seed.json
npm start                                # owner site on http://127.0.0.1:3100 (browse via http://localhost:3100)
npm run build                            # optional: build the public site from seed.json into public-site/dist
npm test                                 # 31 automated tests (security, owner flow, links, SEO, budgets)
```

## Deployment

| Piece | Where | How |
|---|---|---|
| Public site | Cloudflare Pages (CDN: HTTP/3, Brotli, TLS 1.3) | `scripts/deploy.sh public` (wrangler 4.20.0, pinned). Headers come from the generated `_headers` file. |
| Owner site | Small Linux VM behind Cloudflare (proxied, WAF on, optional Cloudflare Access) | `scripts/deploy.sh owner`: installs `deploy/iotiq-owner.service` (systemd, hardened, runs as user `iotiq`) and `deploy/Caddyfile` (TLS 1.3 only, HTTP/3, reverse proxy to 127.0.0.1:3100). |
| Publish | Owner dashboard | Builds to `PUBLIC_OUT.next`, swaps it in atomically, then runs `scripts/deploy.sh public` when `PUBLISH_DEPLOY=true`. |

Backups: copy `$DATA_DIR/owner.db` (content and media are already AES-256-GCM encrypted) plus the `DATA_KEY`. Keep them in separate places. Without the key, the backup cannot be read. Also enable full-disk encryption on the VM.

## Environment variables

| Name | Purpose |
|---|---|
| `DATA_KEY` | **Required.** 64 hex chars (32 bytes). AES-256-GCM key for content, uploads and TOTP secrets. `openssl rand -hex 32` |
| `DATA_DIR` | SQLite DB, preview and image cache (default `./data`) |
| `OWNER_HOST` | Owner hostname; any other Host header gets 404, e.g. `ctl-<random>.iotiq.co.in` |
| `PUBLIC_BASE_URL` | Public catalog URL for canonical, sitemap and OG (default `https://catalog.iotiq.co.in`, **owner to confirm**) |
| `PUBLIC_OUT` | Where Publish writes the live static site |
| `PORT`, `BIND` | Owner site listen address (default `3100`, `127.0.0.1`) |
| `TRUST_PROXY` | Proxy to trust for client IP (default `127.0.0.1`, i.e. Caddy) |
| `IP_ALLOWLIST` | Optional comma-separated client IPs allowed to reach the owner site |
| `PUBLISH_DEPLOY` | `true` = Publish also pushes to Cloudflare Pages |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CF_PAGES_PROJECT` | Pages deploy (token scoped to Pages:Edit only) |

Secrets live only in the environment (`/etc/iotiq/owner.env`, mode 600), never in the repo.

## Layout

```
public-site/build.mjs        one build script (data → static site); used by the CLI and by Publish
public-site/src/templates.mjs one set of templates
public-site/src/pixel.mjs    original pixel art (logo, mascot "Qbit", hero, rooms, icons)
public-site/src/js/scene.js  the one shared Three.js module (all models, before/after, room tour)
public-site/dist/            build output (static site)
owner-site/                  Fastify app: server, auth (Argon2id + TOTP), encrypted SQLite store, views
seed.json, seed-media/       catalogue content and the product photos cropped from the PDF
scripts/                     setup-owner (first run), build, deploy
tests/                       node:test suites + a local static server that applies _headers
docs/                        design system, content/SEO, stage sign-offs, layouts at 360/768/1280
```

## Catalogue fixes (PDF → seed.json)

1. KNX Climate & AC Control: "Premeium Control" → "Premium Control".
2. Smart Energy Meter: "Detect Issues Early" appeared twice; the duplicate was removed (3 benefits).
3. Smart Curtains: "Hands-Free control" → "Hands-Free Control".
4. Video Doorbell: "Know Before the door Opens" → "Know Before The Door Opens".
5. Door Contact Sensors: "Works Where Basic Sensors/ Cctv Fail" → "Works Where Basic Sensors / CCTV Fail".
6. Key Fob: "(868Mhz)" → "(868 MHz)".
7. Panic Button: "One-Press Or Double -Press, Instant Alert." → "One-Press Or Double-Press Instant Alert".
8. KNX Keypads: "One Button, Multiple Action" → "One Button, Multiple Actions".
9. IP Interface & Voice: "One App for Lights, Curtains & Doorbell." → "One App For Lights, Curtains & Doorbell" (stray full stop).
10. Touch panel heading "(18M - 16S, 2Socket" (unclosed bracket) → "Smart Touch Panel (18 Module, 16 Switch, 2 Socket)".
11. Intrusion Curtain Sensor: "Detect Threats Early Before It Happens" → "… Before They Happen".
12. Vibration Sensor: sentence case → Title Case to match every other page ("Detects shocks and impact" → "Detects Shocks And Impact", etc.).
13. Dimming Light Drivers: "Long lasting Drivers" → "Long-Lasting Drivers".
14. Water Automation: "Over Flow Auto Shutoff" → "Overflow Auto Shutoff".
15. Scenes: "Effortless Automated Ambiance" → "Ambience" (matches "Lighting Ambience" on Dimming Light Drivers).
16. Names follow the product pages, not the table of contents. The TOC says "Intrusion Alarm", "Curtain Sensor" and "Boom Barrier Sensor"; the pages say "Intrusion Curtain Sensor" and "Boom Barrier & ANPR".

All other feature and benefit wording is 1:1 with the PDF, and a test checks every line appears on its page. No specs, prices or numbers were invented. "200m", "500m", "7.5°", "10m", "15kg", "under 2 seconds", "300+ icons", "2 to 36 channel" and "16A/6A" are exactly as printed.

## Flagged for the owner

- **Third-party brand marks in catalogue photos:** "SHAT SOLAR" (Dimming Light Drivers), "AUTOZON" (Gate Automation), "onetouch" (Video Door Phone), "AJAX" (Buzzer/Hooter); also check the Video Doorbell faceplate wording. Replace these photos or confirm usage rights.
- **No photo in the PDF:** DALI Dimming Gateway, IP Interface & Voice, KNX Climate & AC Control, KNX Secure. These show an "image coming soon" placeholder until you upload one.
- **Feature/benefit rows look mismatched in the PDF** on several pages (e.g. 3 Module "Backlit Key Icons" beside "Fits Beside Door Frames", Gate "Obstacle Detection" beside "Open Gate From Anywhere"). The site shows features and benefits as two separate lists, so no pairing is implied. Please confirm.
- **OWNER TO CONFIRM** (also listed on the dashboard): the 39 "What is it" and history texts, the site history, the four legal pages (draft, not legal advice; have counsel review for DPDP Act 2023 / IT Act), and the Wired vs Wireless and Technical Snapshot pages. The PDF lists those two but has no content for them, so they hold a short holding text.
- **Domain:** www.iotiq.co.in is your existing website, so the catalog defaults to `catalog.iotiq.co.in`. Change `PUBLIC_BASE_URL` (and `site.baseUrl`) if you want another address.
- **Fonts:** Press Start 2P and VT323 (SIL OFL 1.1, self-hosted, subset; licences in `public-site/src/fonts/`).
