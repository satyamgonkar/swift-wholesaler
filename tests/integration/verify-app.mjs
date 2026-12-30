import { execSync } from 'node:child_process';
import { randomBytes, randomUUID, webcrypto } from 'node:crypto';
import assert from 'node:assert/strict';

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:8788';
const intruderEmail = 'integration-check@swiftwholesaler.local';
const intruderPassword = randomBytes(16).toString('base64url') + '!A1';
const authorizedTestEmail = process.env.TEST_ADMIN_EMAIL || '';
const authorizedTestPassword = process.env.TEST_ADMIN_PASSWORD || '';

// Quick reachability check so test fails cleanly with instructions if server isn't started
try {
  const ping = await fetch(`${BASE}/api/catalog`);
  if (!ping.ok) throw new Error(`HTTP ${ping.status}`);
} catch (err) {
  console.error(`Error: Cannot reach ${BASE}/api/catalog (${err instanceof Error ? err.message : err}).`);
  console.error('Start the local Pages + D1 server first: npm run dev:pages');
  process.exit(1);
}

// Create temporary admin row directly in local D1
const salt = randomBytes(16);
const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(intruderPassword), 'PBKDF2', false, ['deriveBits']);
const derived = new Uint8Array(await webcrypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' }, key, 256));
const hex = (b) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
const hash = `pbkdf2_sha256$100000$${hex(salt)}$${hex(derived)}`;
const adminId = randomUUID();

const runSql = (sql) =>
  execSync(`npx wrangler d1 execute swift-wholesaler-db --local --command "${sql}"`, {
    stdio: 'pipe',
    encoding: 'utf8',
  });

runSql(`INSERT INTO admins (id, email, password_hash, role) VALUES ('${adminId}', '${intruderEmail}', '${hash}', 'admin');`);

try {
  // 1. Public HTML hygiene & SEO markers
  const homeHtml = await (await fetch(`${BASE}/`)).text();
  const aboutHtml = await (await fetch(`${BASE}/about/`)).text();
  assert.ok(!homeHtml.split('</header>')[0].includes('/admin/'), 'Header must NOT contain /admin/ link');
  assert.ok(!aboutHtml.split('<footer')[0].includes('/admin/'), 'About main must NOT contain /admin/ link');
  assert.ok(homeHtml.split('<footer')[1].includes('Admin Login'), 'Footer must contain tiny Admin Login link');
  assert.ok(/surplus/i.test(homeHtml) && /thrift/i.test(homeHtml), 'Home HTML should clearly describe thrift & surplus clothes');
  assert.ok(homeHtml.includes('og:image'), 'Home HTML should include og:image meta tag');
  console.log('✓ 1. Public HTML link hygiene & SEO markers verified');

  // 2. Branded OG card served cleanly
  const ogRes = await fetch(`${BASE}/og-card.png`);
  assert.equal(ogRes.status, 200);
  assert.ok((ogRes.headers.get('Content-Type') || '').includes('image/png'));
  console.log('✓ 2. /og-card.png served with HTTP 200 image/png');

  // 3. Public catalog exposes Women/Men/Kids hierarchy + real contact details
  const pubCatRes = await fetch(`${BASE}/api/catalog`);
  assert.equal(pubCatRes.status, 200);
  const pubCat = await pubCatRes.json();
  const mainSlugs = pubCat.categories.filter((c) => !c.parent).map((c) => c.slug);
  assert.deepEqual(mainSlugs, ['women', 'men', 'kids']);
  assert.ok(pubCat.categories.length >= 20, 'Expected 3 main + 17 subcategories');
  assert.equal(pubCat.site?.whatsappNumber, '919215160786');
  assert.ok(
    pubCat.products.every(
      (p) =>
        p.image === '' ||
        p.image.startsWith('/api/images/') ||
        /^\/images\/[a-zA-Z0-9._-]+$/.test(p.image),
    ),
    'All catalog image URLs must be empty, D1 /api/images/, or safe static /images/ files',
  );
  console.log('✓ 3. GET /api/catalog returns Women/Men/Kids hierarchy & real contact info');

  // 4. Protected admin CRUD rejects unauthenticated callers
  assert.equal((await fetch(`${BASE}/api/admin/products`)).status, 401);
  assert.equal((await fetch(`${BASE}/api/admin/products`, { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await fetch(`${BASE}/api/admin/upload`, { method: 'POST' })).status, 401);
  assert.equal((await fetch(`${BASE}/api/admin/site`, { method: 'PUT', body: '{}' })).status, 401);
  console.log('✓ 4. Unauthenticated /api/admin/* calls blocked with 401');

  // 5. Unauthorized Gmail (even with valid D1 hash), wrong password & cross-origin CSRF rejected
  const blockedEmailLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify({ email: intruderEmail, password: intruderPassword }),
  });
  assert.equal(blockedEmailLogin.status, 401, 'Non-authorized Gmail MUST be rejected even with matching hash');

  const badLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify({ email: 'Alijulfikar40@gmail.com', password: 'wrong-password-123' }),
  });
  assert.equal(badLogin.status, 401);

  const csrfLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    body: JSON.stringify({ email: 'Alijulfikar40@gmail.com', password: 'wrong-password-123' }),
  });
  assert.equal(csrfLogin.status, 403);
  console.log('✓ 5. Unauthorized email (401), wrong password (401) & cross-origin CSRF (403) blocked');

  if (!authorizedTestEmail || !authorizedTestPassword) {
    console.log('↷ 6–9. Set TEST_ADMIN_EMAIL & TEST_ADMIN_PASSWORD in env to run authenticated CRUD/upload checks against the authorized admin.');
    console.log('\n✓ All 5 unauthenticated & allowlist security checks passed.');
  } else {
    // 6. Valid login issues HttpOnly session cookie
    const goodLogin = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: BASE },
      body: JSON.stringify({ email: authorizedTestEmail, password: authorizedTestPassword }),
    });
  assert.equal(goodLogin.status, 200);
  const setCookie = goodLogin.headers.get('Set-Cookie') ?? '';
  assert.ok(setCookie.includes('sw_admin_session=') && setCookie.includes('HttpOnly') && setCookie.includes('SameSite=Lax'));
  const cookiePair = setCookie.split(';')[0];

  const me = await (await fetch(`${BASE}/api/auth/me`, { headers: { Cookie: cookiePair } })).json();
  assert.equal(me.authenticated, true);
  assert.equal(me.admin.email, authorizedTestEmail.trim().toLowerCase());
  console.log('✓ 6. Admin login issued HttpOnly SameSite=Lax cookie & /api/auth/me verified');

  // 7. Disguised SVG rejected (415) & real WebP uploaded to D1 (201)
  const fakeFd = new FormData();
  fakeFd.append('file', new Blob(['<svg onload=alert(1)></svg>'], { type: 'image/webp' }), 'fake.webp');
  assert.equal(
    (await fetch(`${BASE}/api/admin/upload`, { method: 'POST', headers: { Cookie: cookiePair, Origin: BASE }, body: fakeFd })).status,
    415,
  );

  const realWebp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00,
    0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c,
    0x0d, 0x00, 0x00, 0x00, 0x2f, 0x00, 0x00, 0x00,
    0x10, 0x07, 0x10, 0x11, 0x11, 0x88, 0x88, 0xfe, 0x07, 0x00,
  ]);
  const goodFd = new FormData();
  goodFd.append('file', new Blob([realWebp], { type: 'image/webp' }), 'int.webp');
  const goodUpload = await fetch(`${BASE}/api/admin/upload`, {
    method: 'POST',
    headers: { Cookie: cookiePair, Origin: BASE },
    body: goodFd,
  });
  assert.equal(goodUpload.status, 201);
  const { imageId, url: imageUrl } = await goodUpload.json();

  const imgRes = await fetch(`${BASE}${imageUrl}`);
  assert.equal(imgRes.status, 200);
  assert.equal(imgRes.headers.get('Content-Type'), 'image/webp');
  assert.equal((await fetch(`${BASE}${imageUrl}`, { headers: { 'If-None-Match': imgRes.headers.get('ETag') } })).status, 304);
  console.log('✓ 7. Disguised SVG blocked (415) & real WebP stored/served with ETag 304');

  // 8. Full Product CRUD lifecycle + orphan image cleanup
  const sku = 'SW-INT-999';
  const createRes = await fetch(`${BASE}/api/admin/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookiePair, Origin: BASE },
    body: JSON.stringify({
      sku,
      name: 'Integration Test Surplus Jacket',
      category: 'men-jacket',
      moq: 30,
      moqUnit: 'pcs',
      priceInr: 450,
      priceUnit: 'pc',
      imageId,
    }),
  });
  assert.equal(createRes.status, 201);

  const pubAfterCreate = await (await fetch(`${BASE}/api/catalog`)).json();
  const created = pubAfterCreate.products.find((p) => p.sku === sku);
  assert.ok(created && created.priceInr === 450 && created.moq === 30 && created.image === imageUrl);

  const updateRes = await fetch(`${BASE}/api/admin/products/${sku}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookiePair, Origin: BASE },
    body: JSON.stringify({
      sku,
      name: 'Integration Test Surplus Jacket Updated',
      category: 'men-jacket',
      moq: 50,
      moqUnit: 'pcs',
      priceInr: 425,
      priceUnit: 'pc',
      imageId,
    }),
  });
  assert.equal(updateRes.status, 200);
  assert.equal((await updateRes.json()).product.priceInr, 425);

  assert.equal(
    (await fetch(`${BASE}/api/admin/products/${sku}`, { method: 'DELETE', headers: { Cookie: cookiePair, Origin: BASE } })).status,
    200,
  );
  assert.equal((await fetch(`${BASE}${imageUrl}`)).status, 404);
  console.log('✓ 8. Full Product CRUD (POST/GET/PUT/DELETE) & orphan image cleanup passed');

  // 9. Logout revokes server session immediately
  assert.equal(
    (await fetch(`${BASE}/api/auth/logout`, { method: 'POST', headers: { Cookie: cookiePair, Origin: BASE } })).status,
    200,
  );
  assert.equal((await fetch(`${BASE}/api/admin/products`, { headers: { Cookie: cookiePair } })).status, 401);
  console.log('✓ 9. Logout revoked session cookie (old cookie returns 401)');

    console.log('\n✓ All 9 integration checks passed.');
  }
} finally {
  runSql(`DELETE FROM admins WHERE id = '${adminId}';`);
  runSql(`DELETE FROM login_attempts;`);
}
