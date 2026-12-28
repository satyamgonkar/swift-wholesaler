# JK ENTERPRISES

Fast B2B wholesale thrift & surplus apparel catalog deployed **100% free on Cloudflare (Pages + Pages Functions + D1 SQLite)** — **no credit card required** (compressed WebP photos are stored in D1 instead of R2).

## Architecture
- **Buyers / Public Users:** No login, no cart, no payment gateway. Browse the 3 main categories (**Women**, **Men**, **Kids**) with every subcategory in its own 3D `DepthCarousel` grid, search SKUs/names/aliases, inspect the interactive `HeroClothes3D` rack, check MOQ & ₹/INR prices, and tap direct WhatsApp (`wa.me`) connect links.
- **Verified Admin (`/admin/`):** Hidden from header/hero (only a tiny `Admin Login` link in the Footer). Requires real server-side **Email + Password** authentication (`PBKDF2-SHA256` 100k iterations, constant-time verify, `HttpOnly` SHA-256-hashed session cookies stored in D1, login rate limiting, same-origin CSRF checks). Every `/api/admin/**` CRUD and image-upload endpoint returns `401 Unauthorized` unless verified.
- **Catalog Preview Status:** 68 slots (4 per subcategory across 17 subcategories) with 13 AI-generated WebP preview photos and 55 `"Photo pending"` silhouettes. Prices and MOQs remain strictly blank (`null`) until uploaded via `/admin/`.

## Local Setup & Testing (Full Stack with Local D1)

```bash
npm install
npm run db:init:local                 # Create D1 schema & seed categories/slots
npm run hash:admin -- admin@example.com "YourStrongPassword123!"
# Run the printed "--local" wrangler command to create your verified admin account
npm run dev:pages                     # Builds Astro + starts Cloudflare Pages + D1 on http://127.0.0.1:8788
```

Quality checks (all 5 gates):
```bash
npm test                 # Unit tests (filter, WhatsApp, SEO, server crypto/security)
npm run test:component   # React component tests (jsdom + Testing Library)
npm run check:functions  # Type-check Cloudflare Pages Functions
npm run build            # astro check && astro build
npm run check:seo        # Static HTML, OpenGraph/Twitter, sitemap, robots & header audit
npm run verify           # Runs unit + component + check:functions + build + check:seo
npm run test:integration # End-to-end tests against http://127.0.0.1:8788
```

## Deploying 100% Free to Cloudflare Pages + D1

1. Sign up free at https://dash.cloudflare.com (no credit card needed for Pages + D1).
2. Log in with Wrangler and create the free D1 database:
   ```bash
   npx wrangler login
   npx wrangler d1 create swift-wholesaler-db
   ```
3. Paste the returned `database_id` into [wrangler.toml](./wrangler.toml).
4. Initialize remote schema and seed data:
   ```bash
   npm run db:init:remote
   ```
5. Create your production admin account:
   ```bash
   npm run hash:admin -- admin@yourdomain.com "YourStrongPassword123!"
   # Run the printed "--remote" wrangler command
   ```
   *(Alternatively, set an `ADMIN_SETUP_KEY` secret in Cloudflare Pages Environment Variables to use the one-time web setup screen — it permanently locks once 1 admin exists.)*
6. Build and deploy (remove `http://localhost:4747 http://127.0.0.1:4747` from `public/_headers` before live deploy):
   ```bash
   npm run build
   npx wrangler pages deploy dist --project-name=swift-wholesaler
   ```
   (Or connect your GitHub repo to Cloudflare Pages with build command `npm run build` and output dir `dist`, and attach the D1 binding `DB` → `swift-wholesaler-db` under **Settings → Functions → D1 database bindings**.)

7. Update your real domain in `astro.config.mjs`, `src/data/site.json`, and `public/robots.txt`, and verify WhatsApp/contact details inside **Admin → Business & WhatsApp Settings**.

## Specs
See [PRD.md](./PRD.md), [SRS.md](./SRS.md), [TECHSTACK.md](./TECHSTACK.md), and [STRUCTURE.md](./STRUCTURE.md).
