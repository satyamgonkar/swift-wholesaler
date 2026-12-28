---
description: Mandatory post-task quality gate requiring unit tests, component tests, integration tests, build checks, and SEO verification after every task.
---

# Post-Task Verification Rule (Always Follow)

After completing **every** feature, UI/UX change, bug fix, data/schema update, or content edit in this repository, you MUST run and pass all five checks before reporting the task complete:

1. **Unit Tests (`npm test`)**
   - Verify search/filter/hierarchy helpers (`filter.ts`), WhatsApp URL encoding (`whatsapp.ts`), SEO/JSON-LD builders (`seo.ts`), and server crypto/validation helpers (`security.ts`).
   - Add or update unit tests whenever behavior or logic changes.

2. **Component Tests (`npm run test:component`)**
   - Render and test interactive React components in `jsdom` with Testing Library (`tests/component/*.test.tsx`): `GarmentSilhouette`, `HeroClothes3D`, `DepthCarousel`, `SearchAndFilter`, `ProductDetailLive`, and `AdminPanel`.
   - Verify rendering fallbacks (no fake photos/prices/MOQs), button accessibility & styling classes, search/category/view-mode interactions, clipboard/WhatsApp links, and admin login/CRUD modal gates.
   - Add or update component tests whenever UI component behavior, states, or controls change.

3. **Type Check & Production Build (`npm run check:functions && npm run build`)**
   - Both Cloudflare Pages Functions (`tsconfig.functions.json`) and Astro (`astro check && astro build`) must pass with `0` errors and `0` warnings.

4. **SEO Optimization Audit (`npm run check:seo`)**
   - Inspect every built HTML page in `dist/`, `sitemap.xml`, `robots.txt`, and `_headers`:
     - Unique `<title>` (20–75 chars) and `<meta name="description">` (50–165 chars) on all public pages.
     - Valid canonical URLs, OpenGraph (`og:title`, `og:description`, `og:url`, `og:type`, `og:locale`, `og:image`), and `twitter:card`.
     - Exactly `1` `<h1>` per indexable page, valid JSON-LD (no fake `price: 0` offers), `alt` + explicit `width`/`height` on `<img>` tags.
     - `noindex` on `/admin/`, `/product/`, and `404.html`; excluded from `sitemap.xml`; no `/admin/` link leaked outside `<footer>`.
   - Fix any new SEO errors introduced by the task before finishing. Keep pre-launch warnings (placeholder `.example` domain, local `localhost:4747` CSP rule) explicitly surfaced until launch.

5. **Integration Tests (`npm run test:integration`)**
   - When the local Cloudflare Pages + D1 server (`http://127.0.0.1:8788`) is running (or when backend/auth/CRUD/API/category/HTML routes changed), run `npm run test:integration` to verify public HTML hygiene, live `/api/catalog` data, `401` auth gates, CSRF `403`, HttpOnly session login, disguised-SVG `415`, real WebP D1 upload + `ETag 304`, full product CRUD + orphan image cleanup, and logout session revocation.
   - Always clean up temporary test records/admins afterward.
   - Never fabricate fake product photos, fake prices, or fake MOQs.

Run `npm run verify` to execute steps 1–4 together, and `npm run test:integration` against `http://127.0.0.1:8788`. Report exact pass/fail counts and any remaining warnings honestly.
