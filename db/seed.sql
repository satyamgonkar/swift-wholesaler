-- Initial catalog seed: 3 Main Categories (Women, Men, Kids) + 17 Subcategories.
-- ZERO fake images, ZERO fake prices, ZERO fake MOQs.

INSERT OR REPLACE INTO categories (slug, name, description, icon, parent, sort_order) VALUES
  ('women', 'Women', 'Women jackets, tops, dresses, corduroy palazzo, and baggy jeans in wholesale lots.', 'garment', NULL, 1),
  ('men', 'Men', 'Men jackets, lowers, sweaters, jeans, shirts, t-shirts, and cargo pants in bulk sets.', 'shirt', NULL, 2),
  ('kids', 'Kids', 'Kids jackets, sweaters, lowers, jeans, and t-shirts packed in assorted size ratios.', 'tshirt', NULL, 3),

  ('women-jacket', 'Women Jacket', 'Wholesale women jackets.', 'hoodie', 'women', 11),
  ('women-top', 'Women Top', 'Wholesale women tops.', 'tshirt', 'women', 12),
  ('women-dress', 'Women Dress', 'Wholesale women dresses.', 'kurta', 'women', 13),
  ('women-corduroy-palazzo', 'Women Corduroy Palazzo', 'Wholesale women corduroy palazzo sets.', 'trouser', 'women', 14),
  ('women-baggy-jeans', 'Women Baggy Jeans', 'Wholesale women baggy jeans.', 'trouser', 'women', 15),

  ('men-jacket', 'Jacket', 'Wholesale men jackets.', 'hoodie', 'men', 21),
  ('men-lower', 'Lower', 'Wholesale men lowers & trackpants.', 'trouser', 'men', 22),
  ('men-sweater', 'Sweater', 'Wholesale men sweaters.', 'hoodie', 'men', 23),
  ('men-jeans', 'Jeans', 'Wholesale men denim jeans.', 'trouser', 'men', 24),
  ('men-shirt', 'Shirt', 'Wholesale men shirts.', 'shirt', 'men', 25),
  ('men-tshirt', 'T-Shirt', 'Wholesale men t-shirts.', 'tshirt', 'men', 26),
  ('men-cargo-pant', 'Cargo Pant', 'Wholesale men cargo pants.', 'trouser', 'men', 27),

  ('kids-jacket', 'Kids Jacket', 'Wholesale kids jackets.', 'hoodie', 'kids', 31),
  ('kids-sweater', 'Sweater', 'Wholesale kids sweaters.', 'hoodie', 'kids', 32),
  ('kids-lower', 'Lower', 'Wholesale kids lowers.', 'trouser', 'kids', 33),
  ('kids-jeans', 'Jeans', 'Wholesale kids jeans.', 'trouser', 'kids', 34),
  ('kids-tshirt', 'T-Shirt', 'Wholesale kids t-shirts.', 'tshirt', 'kids', 35);

INSERT OR IGNORE INTO site_settings (
  id, brand_name, legal_name, tagline, description, site_url,
  whatsapp_number, phone_display, email, city, address, business_hours, gstin, currency
) VALUES (
  1,
  'Swift Wholesaler',
  'Swift Wholesaler',
  'Direct B2B wholesale apparel catalog with transparent MOQ, ₹/INR rates, and one-tap WhatsApp ordering.',
  'Browse multi-category wholesale garments from Panipat, Haryana, check minimum order quantities (MOQ) and bulk INR rates, and connect directly with Swift Wholesaler on WhatsApp. No buyer account or checkout required.',
  'https://swiftwholesaler.example',
  '919215160786',
  '+91 92151 60786',
  'Alijulfikar40@gmail.com',
  'Panipat, Haryana',
  'Near Salini Gas Godown, Barsat Road, Panipat, Haryana - 132103',
  'Mon–Sat, 10:00 AM – 7:00 PM IST',
  'GSTIN Pending — update in Admin Settings',
  'INR'
);

INSERT OR IGNORE INTO products (
  sku, slug, name, category, moq, moq_unit, price_inr, price_unit,
  image_id, image_path, pack_details, fabric, sizes, colors_json, dispatch, description, tags_json
) VALUES
  ('SW-WM-101', 'sw-wm-101', 'Women Jacket', 'women-jacket', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted lot — update in Admin', 'Confirm on WhatsApp', 'S – XL', '[]', 'Confirm on WhatsApp', 'Wholesale women jacket slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["women","jacket","outerwear","winter"]'),
  ('SW-WM-102', 'sw-wm-102', 'Women Top', 'women-top', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted lot — update in Admin', 'Confirm on WhatsApp', 'S – XL', '[]', 'Confirm on WhatsApp', 'Wholesale women top slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["women","top","tops"]'),
  ('SW-WM-103', 'sw-wm-103', 'Women Dress', 'women-dress', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted lot — update in Admin', 'Confirm on WhatsApp', 'S – XL', '[]', 'Confirm on WhatsApp', 'Wholesale women dress slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["women","dress","western"]'),
  ('SW-WM-104', 'sw-wm-104', 'Women Corduroy Palazzo', 'women-corduroy-palazzo', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted lot — update in Admin', 'Corduroy', 'Free / M – XL', '[]', 'Confirm on WhatsApp', 'Wholesale women corduroy (cotrise) palazzo slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["women","corduroy","cotrise","palazzo","plazzo","bottoms"]'),
  ('SW-WM-105', 'sw-wm-105', 'Women Baggy Jeans', 'women-baggy-jeans', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted waist set — update in Admin', 'Denim', '26 – 34', '[]', 'Confirm on WhatsApp', 'Wholesale women baggy jeans slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["women","baggy","jeans","denim"]'),

  ('SW-MN-201', 'sw-mn-201', 'Men Jacket', 'men-jacket', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted lot — update in Admin', 'Confirm on WhatsApp', 'M – XXL', '[]', 'Confirm on WhatsApp', 'Wholesale men jacket slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["men","mens","jacket","winter"]'),
  ('SW-MN-202', 'sw-mn-202', 'Men Lower', 'men-lower', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted lot — update in Admin', 'Confirm on WhatsApp', 'M – XXL', '[]', 'Confirm on WhatsApp', 'Wholesale men lower / trackpant slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["men","mens","lower","lover","trackpant","jogger"]'),
  ('SW-MN-203', 'sw-mn-203', 'Men Sweater', 'men-sweater', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted lot — update in Admin', 'Confirm on WhatsApp', 'M – XXL', '[]', 'Confirm on WhatsApp', 'Wholesale men sweater slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["men","mens","sweater","winter","knit"]'),
  ('SW-MN-204', 'sw-mn-204', 'Men Jeans', 'men-jeans', NULL, 'pcs', NULL, 'pc', NULL, '', 'Waist-size ratio set — update in Admin', 'Denim', '28 – 36', '[]', 'Confirm on WhatsApp', 'Wholesale men jeans slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["men","mens","jeans","denim"]'),
  ('SW-MN-205', 'sw-mn-205', 'Men Shirt', 'men-shirt', NULL, 'pcs', NULL, 'pc', NULL, '', 'Size set pack — update in Admin', 'Confirm on WhatsApp', 'M – XXL', '[]', 'Confirm on WhatsApp', 'Wholesale men shirt slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["men","mens","shirt","casual","formal"]'),
  ('SW-MN-206', 'sw-mn-206', 'Men T-Shirt', 'men-tshirt', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted color pack — update in Admin', 'Confirm on WhatsApp', 'M – XXL', '[]', 'Confirm on WhatsApp', 'Wholesale men t-shirt slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["men","mens","tshirt","t-shirt","tesert","tee"]'),
  ('SW-MN-207', 'sw-mn-207', 'Men Cargo Pant', 'men-cargo-pant', NULL, 'pcs', NULL, 'pc', NULL, '', 'Waist-size ratio set — update in Admin', 'Confirm on WhatsApp', '28 – 36', '[]', 'Confirm on WhatsApp', 'Wholesale men cargo pant slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["men","mens","cargo","cargo pant","pant","trouser"]'),

  ('SW-KD-301', 'sw-kd-301', 'Kids Jacket', 'kids-jacket', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted age-size set — update in Admin', 'Confirm on WhatsApp', 'Confirm on WhatsApp', '[]', 'Confirm on WhatsApp', 'Wholesale kids jacket slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["kids","jacket","winter"]'),
  ('SW-KD-302', 'sw-kd-302', 'Kids Sweater', 'kids-sweater', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted age-size set — update in Admin', 'Confirm on WhatsApp', 'Confirm on WhatsApp', '[]', 'Confirm on WhatsApp', 'Wholesale kids sweater slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["kids","sweater","winter"]'),
  ('SW-KD-303', 'sw-kd-303', 'Kids Lower', 'kids-lower', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted age-size set — update in Admin', 'Confirm on WhatsApp', 'Confirm on WhatsApp', '[]', 'Confirm on WhatsApp', 'Wholesale kids lower slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["kids","lower","trackpant"]'),
  ('SW-KD-304', 'sw-kd-304', 'Kids Jeans', 'kids-jeans', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted age-size set — update in Admin', 'Denim', 'Confirm on WhatsApp', '[]', 'Confirm on WhatsApp', 'Wholesale kids jeans slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["kids","jeans","jean","denim"]'),
  ('SW-KD-305', 'sw-kd-305', 'Kids T-Shirt', 'kids-tshirt', NULL, 'pcs', NULL, 'pc', NULL, '', 'Assorted age-size set — update in Admin', 'Confirm on WhatsApp', 'Confirm on WhatsApp', '[]', 'Confirm on WhatsApp', 'Wholesale kids t-shirt slot. Sign in as Admin to upload your real photo, MOQ, and ₹/INR rate.', '["kids","tshirt","t-shirt","teset","tee"]');
