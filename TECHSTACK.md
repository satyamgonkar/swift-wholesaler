# TECHSTACK.md — Swift Wholesaler

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Framework** | Astro (or React + Vite, TypeScript) | Generates pure static HTML/CSS/JS for speed and SEO |
| **Styling** | Tailwind CSS | Clean, mobile-first UI/UX with minimal bundle size |
| **Product Data** | Local `products.json` (or MongoDB Atlas M0 later) | Zero maintenance, instant filtering, $0 cost |
| **Connect Channel** | WhatsApp `wa.me` deep links | Free direct buyer-to-wholesaler messaging |
| **Hosting & CDN** | Cloudflare Pages (Free) | Fast global CDN, free SSL, custom domain support |
| **SEO Tools** | Google Search Console + Google Business Profile | Required for brand-name search indexing and local ranking |
| **Testing** | Vitest | Unit tests for search/filter logic and WhatsApp URL builder |
