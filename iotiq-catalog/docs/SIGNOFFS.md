# Stage sign-offs

1. **Design**: done. Pixel design system, layouts at 360/768/1280 (`docs/layouts/`), original art, storyboards for 11 product types (`docs/DESIGN.md`). Fixed B02–B04.
2. **Content**: done. seed.json with 39 products 1:1 from the PDF, 16 fixes, SEO for 53 pages, legal drafts (`docs/CONTENT.md`).
3. **Tech**: done. Static public site (vanilla ES modules, no cookies or trackers), one build script and one set of templates, one shared Three.js module. Owner site: Fastify + SQLite, Argon2id, mandatory TOTP, 10 hashed backup codes, lockout, rotating 15-minute sessions, CSRF on every write, re-auth for sensitive actions, AES-256-GCM at rest, strict CSP, zod validation, parameterised queries, re-encoded uploads, audit log. Fixed B01.
4. **Testing (Round 1)**: 10 defects logged (B05–B14) in `BUGS.md`.
5. **Recheck (Round 2)**: every fix re-verified on its own; one new defect found and fixed (B15).
6. **Again test (Round 3)**: first pass found B16 (clean install) and stopped; after the fix the whole list was rerun from scratch. All automated and in-sandbox checks pass. Open defects: 0.
7. **Owner feedback round**: you reported broken images and links, couldn't find the owner site, and asked for the logo and the IOTIQ palette. All fixed, plus 7 more issues found in my own audit (B17–B27). R5 reran the complete test list from scratch: all pass, 0 open defects.
8. **Final (Product Owner)**: **waiting for your approval.** Nothing has gone live. `CHECKLIST.md` has the go-live list.
