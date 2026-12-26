# PRD.md — Swift Wholesaler

## 1. Vision & Goal
Build a fast, clean, static B2B wholesale catalog website where business buyers can browse products, filter by category, search SKUs/names, check **MOQ** and **prices (₹/INR)**, and tap a **WhatsApp connect link** to buy directly from the wholesaler.

## 2. Target Users
- **Retailers & Business Buyers:** Need to quickly find products, check minimum order quantities and rates, and message the wholesaler without creating an account.
- **Wholesaler / Owner:** Needs a simple way to list multiple products with MOQ and price, and receive direct buyer leads on WhatsApp.

## 3. Core Scope (v1)
| Feature | Description |
| :--- | :--- |
| **Multi-Category Catalog** | Clean grid listing all wholesale products grouped by category |
| **Search & Filters** | Instant client-side search by name/SKU and filter by category |
| **Product Details** | Shows product image, name, SKU, **MOQ**, **price (₹/INR)**, and pack details |
| **Direct WhatsApp Connect** | Pre-filled `wa.me` link per product so buyers message the wholesaler directly |
| **Top-of-Search SEO** | Semantic HTML, brand metadata, sitemap, `robots.txt`, and JSON-LD schema |

## 4. Non-Goals (Strictly Excluded)
- No shopping cart or checkout.
- No payment gateway (UPI/cards/netbanking).
- No buyer login or account creation.
