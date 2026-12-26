# SRS.md — Swift Wholesaler

## 1. Functional Requirements
- **FR-1 Product Display:** Render a responsive catalog of products containing image, title, category, SKU, MOQ, and unit/case price in ₹/INR.
- **FR-2 Search & Category Filter:** Allow users to filter products by category and search by keyword/SKU instantly in the browser without page reloads.
- **FR-3 Direct Connect Link:** Each product card and detail page must generate a sanitized, URL-encoded WhatsApp link (`https://wa.me/<NUMBER>?text=...`) pre-filled with the product name, SKU, and MOQ.
- **FR-4 SEO & Discoverability:** Provide clean URLs, `<title>` and meta descriptions, OpenGraph tags, canonical URLs, `sitemap.xml`, `robots.txt`, and `Organization` / `Product` JSON-LD structured data.
- **FR-5 Easy Content Updates:** Products are managed from a single structured data file (e.g., `src/data/products.json`) so the wholesaler can add/edit items easily without database setup.

## 2. Non-Functional Requirements
- **Performance:** Static pre-rendered HTML/CSS/JS with compressed WebP images for near-instant load times on mobile networks.
- **Usability (UI/UX):** High-contrast typography, clear MOQ/price hierarchy, and one-tap WhatsApp CTA visible on every product view.
- **Hosting:** Zero-cost static hosting (Cloudflare Pages Free).
- **Security:** No server-side user data stored; no payment credentials; safe URL encoding on all outbound WhatsApp links.
