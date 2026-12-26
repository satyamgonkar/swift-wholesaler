-- Initial catalog seed (NO fake images, NO fake prices, NO fake MOQs).
-- Safe to run multiple times (INSERT OR IGNORE).

INSERT OR IGNORE INTO categories (slug, name, description, icon, sort_order) VALUES
  ('t-shirts', 'T-Shirts & Polos', 'Crew necks, oversized cotton tees, and piqué knit polos packed for retail counters.', 'tshirt', 1),
  ('shirts', 'Shirts', 'Everyday casual, linen-blend, and formal woven shirts supplied in assorted size sets.', 'shirt', 2),
  ('denim-trousers', 'Denim & Trousers', 'Stretch denim, twill chinos, and cargo joggers bundled in waist-ratio lots.', 'trouser', 3),
  ('hoodies-fleece', 'Hoodies & Fleece', 'Pullover hoodies, crewneck sweatshirts, and seasonal fleece outerwear.', 'hoodie', 4),
  ('ethnic-kurtas', 'Kurtas & Ethnic', 'Cotton and festive-blend kurtas prepared in color-wise wholesale bundles.', 'kurta', 5);

INSERT OR IGNORE INTO site_settings (
  id, brand_name, legal_name, tagline, description, site_url,
  whatsapp_number, phone_display, email, city, address, business_hours, gstin, currency
) VALUES (
  1,
  'Swift Wholesaler',
  'Swift Wholesaler (Update in Admin Settings)',
  'Direct B2B wholesale apparel catalog with transparent MOQ, ₹/INR rates, and one-tap WhatsApp ordering.',
  'Browse multi-category wholesale garments, check minimum order quantities (MOQ) and bulk INR rates, and connect directly with Swift Wholesaler on WhatsApp. No buyer account or checkout required.',
  'https://swiftwholesaler.example',
  '910000000000',
  '+91 00000 00000 (Placeholder)',
  'sales@swiftwholesaler.example',
  'City, State (Update in Admin Settings)',
  'Warehouse / Market Address — update in Admin Settings',
  'Mon–Sat, 10:00 AM – 7:00 PM IST',
  'GSTIN Pending — update in Admin Settings',
  'INR'
);

INSERT OR IGNORE INTO products (
  sku, slug, name, category, moq, moq_unit, price_inr, price_unit,
  image_id, image_path, pack_details, fabric, sizes, colors_json, dispatch, description, tags_json
) VALUES
  ('SW-TS-101', 'sw-ts-101', 'Combed Cotton Crew Neck Tee', 't-shirts', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted size & color lot — update in Admin', 'Specify GSM & cotton blend', 'S – XXL', '[]', 'Confirm on WhatsApp', 'Template catalog slot for a wholesale crew neck t-shirt. Sign in as Admin to upload your real garment photo, MOQ, INR rate, and fabric specs.', '["tee","crew neck","cotton","tshirt","basics"]'),
  ('SW-TS-102', 'sw-ts-102', 'Oversized Drop-Shoulder Tee', 't-shirts', NULL, 'pcs', NULL, 'pc', NULL, '', 'Color-wise wholesale pack — update in Admin', 'Specify GSM & knit type', 'M – XL', '[]', 'Confirm on WhatsApp', 'Template catalog slot for an oversized drop-shoulder t-shirt. Sign in as Admin to upload photo, MOQ, and wholesale price.', '["oversized","drop shoulder","heavyweight","streetwear"]'),
  ('SW-TS-103', 'sw-ts-103', 'Piqué Knit Collar Polo', 't-shirts', NULL, 'pcs', NULL, 'pc', NULL, '', 'Size-ratio bundle — update in Admin', 'Specify piqué knit weight', 'S – XXL', '[]', 'Confirm on WhatsApp', 'Template catalog slot for a wholesale polo t-shirt. Sign in as Admin to upload your real photo, MOQ, and rate.', '["polo","collar","pique","uniform","corporate"]'),
  ('SW-SH-201', 'sw-sh-201', 'Oxford Button-Down Shirt', 'shirts', NULL, 'pcs', NULL, 'pc', NULL, '', 'Full-sleeve set pack — update in Admin', 'Specify weave & cotton %', '38 – 44', '[]', 'Confirm on WhatsApp', 'Template catalog slot for a woven casual shirt. Sign in as Admin to upload photo, MOQ, and wholesale INR rate.', '["oxford","casual","button down","full sleeve"]'),
  ('SW-DT-301', 'sw-dt-301', 'Stretch Denim Jeans', 'denim-trousers', NULL, 'pcs', NULL, 'pc', NULL, '', 'Waist-size ratio set — update in Admin', 'Specify oz weight & stretch %', '28 – 36', '[]', 'Confirm on WhatsApp', 'Template catalog slot for bulk denim jeans. Sign in as Admin to upload your real photo, MOQ, and wholesale price.', '["jeans","denim","stretch","bottoms"]'),
  ('SW-HW-401', 'sw-hw-401', 'Fleece Pullover Hoodie', 'hoodies-fleece', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted color bundle — update in Admin', 'Specify fleece GSM', 'M – XXL', '[]', 'Confirm on WhatsApp', 'Template catalog slot for wholesale fleece hoodies. Sign in as Admin to upload photo, MOQ, and INR rate.', '["hoodie","fleece","winter","sweatshirt"]'),
  ('SW-KE-501', 'sw-ke-501', 'Straight Cotton Kurta', 'ethnic-kurtas', NULL, 'pcs', NULL, 'pc', NULL, '', 'Set of assorted sizes — update in Admin', 'Specify cotton / blend details', '38 – 44', '[]', 'Confirm on WhatsApp', 'Template catalog slot for wholesale kurtas. Sign in as Admin to upload photo, MOQ, and per-piece rate.', '["kurta","ethnic","cotton","festive"]');
