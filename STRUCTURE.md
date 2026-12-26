# STRUCTURE.md — Swift Wholesaler

```text
swift-wholesaler/
├── public/
│   ├── images/                    # WebP product photos
│   ├── robots.txt                 # Crawler instructions
│   └── _headers                   # Security & caching headers
├── src/
│   ├── data/
│   │   ├── categories.json        # Category names, slugs, descriptions
│   │   └── products.json          # Products: sku, name, category, moq, priceInr, image
│   ├── lib/
│   │   ├── filter.ts              # Search & category filter helpers
│   │   └── whatsapp.ts            # Pre-filled wa.me link builder
│   ├── components/
│   │   ├── Header.astro           # Brand logo + clean navigation
│   │   ├── SearchAndFilter.tsx    # Search bar + category filter chips
│   │   ├── ProductCard.astro      # Image, title, MOQ, price, WhatsApp button
│   │   └── Footer.astro           # Contact info + business location
│   ├── pages/
│   │   ├── index.astro            # Hero + catalog with search & filters
│   │   ├── products/[sku].astro   # Individual product detail page
│   │   ├── about.astro            # Wholesaler details & trust info
│   │   └── sitemap.xml.ts         # Auto-generated sitemap for Google
│   └── styles/
│       └── global.css
├── tests/
│   └── unit/                      # Tests for filter.ts and whatsapp.ts
├── astro.config.mjs
└── package.json
```
