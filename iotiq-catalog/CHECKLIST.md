# CHECKLIST

Rounds: **R1** first full run · **R2** re-verify each fix + regression · **R3** complete list again from scratch (clean `npm ci`, cold build, empty image cache).
R3 was run twice: the first pass found B16 and stopped; the second pass ran the whole list on the fixed build.
Environment: Linux sandbox, Node 22.23, Chrome 153 (headless, SwiftShader WebGL). Results are copied from the tools' output.

**NOT RUN (sandbox)** means it can't be tested here. It's on the go-live verification list below and is not counted as a pass.

## Functionality

| Check | R1 | R2 | R3 |
|---|---|---|---|
| Build runs clean (no warnings except OWNER TO CONFIRM) | PASS | PASS | PASS (clean install after B16 fix; cold build 39 s, cached ~1 s) |
| Every route opens (53 pages + 404 + sitemap, robots, security.txt) | PASS | PASS | PASS |
| All 39 products: page, 3D viewer, before/after slider, features, benefits, hotspots, call button | PASS | PASS | PASS (test + viewer went live on all 39 in Chrome) |
| Explode, orbit/drag, auto-rotate, slider, hotspots (mouse + keyboard) | PASS | PASS | PASS |
| Touch panels show all 8 module variants | PASS | PASS | PASS |
| Crawler: internal links and assets | PASS (246/246) | PASS | PASS (linkinator 246/246 = 200; static check: 0 broken href/src/srcset) |
| External links (www.iotiq.co.in; tel:) | PASS (fetched OK) | n/a | PASS |
| Owner flow: login → edit product → publish → change on public site | PASS (API + real browser) | PASS | PASS |
| Preview build renders styled under CSP | PASS | PASS | PASS |
| Unpublish hides product and its variant links | PASS | PASS | PASS |

## Browsers and devices

| Check | R1 | R2 | R3 |
|---|---|---|---|
| Chrome (latest) desktop | PASS | PASS | PASS |
| Widths 360 / 768 / 1280 / 1920: no horizontal overflow, no console errors (10 pages each) | PASS | PASS | PASS |
| Mobile emulation (Android Chrome profile, touch) | PASS | PASS | PASS |
| WebGL off: static pixel images, slider works, Three.js not downloaded | PASS | PASS | PASS |
| Reduced motion: static pixel images only, Three.js not downloaded | PASS | PASS | PASS |
| Keyboard: skip link first, visible focus, hotspots operable | PASS | PASS | PASS |
| Safari, Firefox, Edge (latest two), iOS Safari, real Android Chrome | NOT RUN (sandbox) | NOT RUN | NOT RUN → go-live item 9 |

## Security

| Check | R1 | R2 | R3 |
|---|---|---|---|
| Wrong password / wrong TOTP / unknown email: identical message, no session | PASS | PASS | PASS |
| Lockout after 5 failures; rate limit on login | PASS | PASS | PASS |
| TOTP replay refused; backup codes single use | PASS | PASS | PASS |
| Expired session (15 min idle) and session rotation on login | PASS | PASS | PASS |
| Missing or forged CSRF token (forms, multipart, login) | PASS | PASS | PASS |
| Oversized upload (413), SVG, fake extension, corrupt image, external-URI GLB rejected; EXIF stripped; random names; encrypted at rest | PASS | PASS | PASS |
| Logged-out hits on admin routes (GET → login, POST → 401); no registration route | PASS | PASS | PASS |
| Sensitive actions need password + TOTP again | PASS | PASS | PASS |
| No stack traces in error responses | PASS | PASS | PASS |
| No admin link, route name, hostname or secret in any public file | PASS | PASS | PASS |
| Response headers (scripted scanner: CSP without unsafe-inline/eval, HSTS preload, nosniff, frame denial, referrer, permissions, cookies `__Host-` HttpOnly Secure SameSite=Strict, X-Robots-Tag on owner) | PASS | PASS | PASS |
| Online header scanners (Observatory / securityheaders.com) on live hostnames | NOT RUN (no public host yet) | NOT RUN | NOT RUN → go-live item 10 |
| npm audit | PASS (0) | PASS (0) | PASS (0) |

## Speed and cleanliness

| Check | R1 | R2 | R3 |
|---|---|---|---|
| Lighthouse mobile, Home / Touch Panel 16M / Smart Locks / Water Automation (P/A/BP/SEO) | 100/100/100/92 · 94/96/100/100 · 99/96/100/100 · 97/96/100/92 → FAIL | 100s across all | 100/100/100/100 · 100/100/100/100 · 99/100/100/100 · 100/100/100/100 → PASS |
| Lighthouse desktop, same pages | 100/100/96/92 · 100/96/100/100 · 100/96/96/100 · 100/96/96/92 → FAIL | 100s across all | all 100 → PASS |
| CLS 0 on every audited page | PASS | PASS | PASS |
| Initial HTML+CSS+JS < 60 KB on every page (uncompressed) | FAIL before B01 fix (65.6 KB), then PASS | PASS | PASS (max 56.5 KB; ~9 KB brotli) |
| Three.js lazy and tree-shaken (only after interaction, in view, or tap) | PASS | PASS | PASS (three chunk 118 KB brotli; scene module 3.7 KB; GLTFLoader 12.5 KB only for uploaded .glb) |
| Models < 300 KB | PASS | PASS | PASS (procedural models are code; .glb uploads capped at 300 KB) |
| jscpd duplicate code | PASS (0 clones) | PASS | PASS |
| knip unused code / dependencies | FAIL (11 unused exports) | PASS | PASS (0 findings) |
| TTFB < 100 ms from CDN, HTTP/3, Brotli at edge, TLS 1.3 | NOT RUN (infrastructure) | NOT RUN | NOT RUN → go-live item 11 |

## Owner feedback round (R4: issues reported + audit · R5: complete list rerun from scratch)

| Check | R4 | R5 |
|---|---|---|
| Site opened from a subfolder / project-root server: images, fonts, category + product links, 3D | FAIL (B17, reported) → fixed | PASS (0 broken of 39/6/11 images, 142 URLs crawled, 0 problems) |
| One command shows both sites (`npm run dev`), first-run setup in a real terminal | FAIL (B18, B22) → fixed | PASS (both URLs 200; password hidden) |
| IOTIQ logo in header, footer, favicon, touch icon, OG card, owner site | FAIL (B19) → added | PASS |
| IOTIQ palette across public site, pixel art, 3D, owner site; WCAG AA contrast | FAIL (B20, B27) → applied | PASS (Lighthouse a11y 100; no old colours left) |
| Windows-safe paths | FAIL (B21) → fixed | PASS (code review; Windows itself NOT RUN in sandbox) |
| Production install can Publish | FAIL (B23) → fixed | PASS (54 pages published) |
| Clean `npm ci`, build, 31 automated tests, npm audit, knip, jscpd | n/a | PASS (0 vulnerabilities, 0 unused, 0 clones) |
| Browser suite (widths 360–1920, 3D on all 39, explode, slider, hotspots, keyboard, reduced motion, WebGL off) | n/a | PASS |
| Owner e2e in a real browser (login + TOTP, edit, publish, public change, preview) | n/a | PASS |
| Lighthouse mobile + desktop on Home and 3 products | n/a | PASS: 100/100/100/100 on all 8 runs |

**Open defects: 0.**

## Go-live list (runs only after owner approval)

1. Approve the domain for the public catalog (default `catalog.iotiq.co.in`; www.iotiq.co.in is the existing site).
2. Confirm or edit the 39 "What is it"/history texts, site history, legal pages (with counsel) and the two comparison pages. Tick "confirmed" in the dashboard.
3. Replace or confirm rights for photos showing SHAT SOLAR, AUTOZON, onetouch and AJAX; upload images for the 4 KNX placeholders.
4. **DNS:** catalog host → Cloudflare Pages project; owner host (`ctl-<random>`) → VM, both proxied through Cloudflare.
5. **TLS:** Cloudflare SSL "Full (strict)", minimum TLS 1.3, HSTS (already sent), submit the domain to hstspreload.org.
6. **WAF on** for both hostnames (managed rules, bot fight, rate limiting); add Cloudflare Access (email OTP) or `IP_ALLOWLIST` in front of the owner host.
7. **Owner account:** on the VM run `npm run setup-owner` once, scan the QR, store the 10 backup codes offline.
8. **Backups:** schedule daily `sqlite3 owner.db ".backup"` to off-site storage; keep `DATA_KEY` in a separate secret store; test one restore.
9. Manual browser pass: Safari, Firefox, Edge (latest two), iOS Safari, Android Chrome at 360/768/1280/1920.
10. Run Mozilla Observatory and securityheaders.com on both live hostnames.
11. Check TTFB, HTTP/3 and Brotli from the CDN (e.g. WebPageTest from Mumbai).
12. **Sitemap:** submit `https://<catalog-domain>/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
13. **Uptime monitor** on both hostnames (owner: `/robots.txt`, expects 200).
