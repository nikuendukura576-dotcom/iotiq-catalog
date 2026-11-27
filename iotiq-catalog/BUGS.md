# BUGS

Every defect found, where it was found, and how it was fixed and re-verified. **Open defects: 0.**

| ID | Found in | Area | Defect | Fix | Re-verified |
|---|---|---|---|---|---|
| B01 | Stage 3 review | Speed | Home HTML was 65.6 KB, over the 60 KB initial budget (full srcset with AVIF+WebP on 39 thumbnails, long file names). | Thumbnails use one 320 px source per format (they never display above ~200 CSS px). Large product image keeps the full srcset. Short hashed names. Home is now 55.2 KB including inline CSS. | R2, R3 (budget test on every page) |
| B02 | Stage 3 review | Layout | Desktop nav invisible: the links were inside a closed `<details>` menu, and CSS cannot show closed details content. | Plain `<nav>` on all sizes. On mobile it wraps to its own row under the logo. No JS. | R2, R3 (screenshots 360–1920) |
| B03 | Stage 3 review | 3D | In the room scene the wall-mounted product sat behind the sofa back and was hidden. | Moved the "wall" anchor to free wall space in both the 3D room and the pixel fallback (same anchor names); reframed the camera. | R2, R3 |
| B04 | Stage 3 review | Layout | Features/Benefits windows stayed narrow with empty space beside them (`auto-fill`). | `auto-fit` + 16 rem minimum, so the two windows share the row. | R2, R3 |
| B05 | R1 Lighthouse | Best practices | Footer mascot stretched (CSS width set, height left at the 128 px attribute). | `height:auto`. | R2 Lighthouse 100 |
| B06 | R1 Lighthouse | Accessibility | "Explode" button: orange text on cream failed WCAG AA contrast. | Outline buttons inside windows use dark orange #9C3D00 (AA pass). | R2 Lighthouse a11y 100 |
| B07 | R1 Lighthouse | SEO | Non-descriptive link text "Learn More" / "Learn more". | Visible label kept as the brief asks, plus a visually hidden "about IOTIQ"; hotspot link now reads "About the IOTIQ Mobile App". | R2 Lighthouse SEO 100 |
| B08 | R1 Lighthouse | Speed | Mobile product page Performance 94 (TBT 290 ms): Three.js was parsed during the load window. | 3D now starts on the visitor's first interaction (move, tap, scroll, key, wheel) or a tap on the stage, and only for stages in view. The pixel poster shows instantly. | R2/R3 mobile perf 99–100; browser test checks 3D does not start before interaction |
| B09 | R1 owner e2e | Owner UI | Slug input `pattern="[a-z0-9-]+"` is an invalid regex under the browser's `v` flag (console error; no client-side check). | Pattern `[a-z0-9]+(-[a-z0-9]+)*`, identical to the server's zod rule. | R2, R3 owner e2e: no console errors |
| B10 | R1 owner e2e | Owner UI | Console 404s: no favicon route, and "No preview yet" returned 404. | `/favicon.ico` → 204. The no-preview state is a normal owner page with a link back. | R2, R3 |
| B11 | R1 harness | Tests | `tests/serve.mjs` started its CLI server on import (wrong "is main" check) and crashed when imported. | Uses `process.argv[1] === fileURLToPath(import.meta.url)`. | R2, R3 |
| B12 | R1 external link check | Content/SEO | Default base URL `https://iotiq.co.in` would point canonical, sitemap and OG at the existing company website (www.iotiq.co.in is live). | Default `https://catalog.iotiq.co.in`, configurable via `PUBLIC_BASE_URL`; flagged as an owner decision. Tests read the base from seed.json. | R2, R3 (no old domain in output) |
| B13 | R1 tests | Tests | SEO length check did not decode `&quot;`, giving a false "description 162 chars" on the Privacy Policy. | Decode all entities before measuring. | R2, R3 |
| B14 | R1 knip | Cleanliness | 11 exports never imported elsewhere. | Removed the `export` keywords (code is used internally). | R2, R3 knip: 0 findings |
| B15 | R2 regression | Tests | `npm test` was `node --test tests/`; Node 22 treats a directory argument as a file, so it ran nothing. | `node --test tests/*.test.mjs`. | R2, R3: 31/31 run |
| B16 | R3 (first pass) | Build | Clean `npm ci` failed: npm runs an implicit `node-gyp rebuild` for better-sqlite3 (it has `binding.gyp`) even though prebuilt binaries ship in the package. Fails on hosts without Node headers or a compiler. | `.npmrc` `ignore-scripts=true` (prebuilt natives load directly; also blocks third-party install scripts) and `save-exact=true`. Round 3 was then restarted from scratch. | R3 (second, full pass) |

Test-harness issues that were not product defects (no change to the site):
- Headless Chrome's password-leak popup blocked the page after login during e2e. Disabled in the harness.
- The browser test counted the 404 page's own "404" console line as an error. The harness now expects it on `/nope/`.
