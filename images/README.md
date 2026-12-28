# Subcategory Product Images

Drop up to **4 real product photos per subcategory** into its matching folder below (JPG, PNG, or WebP — no fake/placeholder photos).

These folders match the exact 17 subcategory slugs in [categories.json](../src/data/categories.json):

## Women (5)
- `women-jacket/` — Women Jacket (up to 4 photos)
- `women-top/` — Women Top (up to 4 photos)
- `women-dress/` — Women Dress (up to 4 photos)
- `women-corduroy-palazzo/` — Women Corduroy Palazzo (up to 4 photos)
- `women-baggy-jeans/` — Women Baggy Jeans (up to 4 photos)

## Men (7)
- `men-jacket/` — Jacket (up to 4 photos)
- `men-lower/` — Lower (up to 4 photos)
- `men-sweater/` — Sweater (up to 4 photos)
- `men-jeans/` — Jeans (up to 4 photos)
- `men-shirt/` — Shirt (up to 4 photos)
- `men-tshirt/` — T-Shirt (up to 4 photos)
- `men-cargo-pant/` — Cargo Pant (up to 4 photos)

## Kids (5)
- `kids-jacket/` — Kids Jacket (up to 4 photos)
- `kids-sweater/` — Sweater (up to 4 photos)
- `kids-lower/` — Lower (up to 4 photos)
- `kids-jeans/` — Jeans (up to 4 photos)
- `kids-tshirt/` — T-Shirt (up to 4 photos)

## Suggested Naming
Name up to 4 images per lot clearly (for example `1.webp`, `2.webp`, `3.webp`, `4.webp` or `<sku>-1.webp` through `<sku>-4.webp`).

> Note: Files inside this root `images/` folder are **staging storage** and are not bundled into `dist/`. Upload live product photos through `/admin/` (stored in Cloudflare D1 as compressed WebP) or place static files in `public/images/` if referenced directly.
