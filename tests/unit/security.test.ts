import { describe, expect, it } from 'vitest';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  detectImageMimeFromMagicBytes,
  hashPassword,
  isAuthorizedAdminEmail,
  isSameOrigin,
  parseCookie,
  SESSION_COOKIE_NAME,
  sha256Hex,
  timingSafeEqualString,
  verifyPassword,
} from '../../functions/_lib/security';
import { validateProductPayload } from '../../functions/_lib/db';

describe('server auth & crypto helpers', () => {
  it('hashes and verifies strong passwords with unique random salts', async () => {
    const hashA = await hashPassword('SuperStrong!2026');
    const hashB = await hashPassword('SuperStrong!2026');
    expect(hashA).toMatch(/^pbkdf2_sha256\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    expect(hashA).not.toBe(hashB);
    expect(await verifyPassword('SuperStrong!2026', hashA)).toBe(true);
    expect(await verifyPassword('WrongPassword!', hashA)).toBe(false);
    expect(await verifyPassword('SuperStrong!2026', 'invalid-format')).toBe(false);
  });

  it('compares strings in constant time and hashes session tokens with SHA-256', async () => {
    expect(timingSafeEqualString('abc123', 'abc123')).toBe(true);
    expect(timingSafeEqualString('abc123', 'abc124')).toBe(false);
    expect(timingSafeEqualString('abc', 'abcd')).toBe(false);

    const h1 = await sha256Hex('token-xyz');
    const h2 = await sha256Hex('token-xyz');
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
  });

  it('sets HttpOnly, SameSite=Lax, and Secure on HTTPS cookies', () => {
    const httpsReq = new Request('https://swiftwholesaler.pages.dev/api/auth/login');
    const cookie = buildSessionCookie(httpsReq, 'tok_abc', 3600);
    expect(cookie).toContain(`${SESSION_COOKIE_NAME}=tok_abc`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Secure');

    const httpReq = new Request('http://127.0.0.1:8788/api/auth/login');
    const localCookie = buildSessionCookie(httpReq, 'tok_abc', 3600);
    expect(localCookie).toContain('HttpOnly');
    expect(localCookie).not.toContain('Secure');

    expect(buildClearSessionCookie(httpsReq)).toContain('Max-Age=0');
    expect(parseCookie(`foo=1; ${SESSION_COOKIE_NAME}=tok_abc; bar=2`, SESSION_COOKIE_NAME)).toBe(
      'tok_abc',
    );
  });

  it('enforces same-origin CSRF checks on Origin header', () => {
    const good = new Request('https://swift.example/api/admin/products', {
      headers: { Origin: 'https://swift.example' },
    });
    const evil = new Request('https://swift.example/api/admin/products', {
      headers: { Origin: 'https://evil.example' },
    });
    const cli = new Request('https://swift.example/api/admin/products');
    expect(isSameOrigin(good)).toBe(true);
    expect(isSameOrigin(evil)).toBe(false);
    expect(isSameOrigin(cli)).toBe(true);
  });

  it('sniffs real image magic bytes and rejects disguised scripts/SVGs', () => {
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const fakeSvg = new TextEncoder().encode('<svg onload=alert(1)></svg>');

    expect(detectImageMimeFromMagicBytes(webp)).toBe('image/webp');
    expect(detectImageMimeFromMagicBytes(png)).toBe('image/png');
    expect(detectImageMimeFromMagicBytes(jpeg)).toBe('image/jpeg');
    expect(detectImageMimeFromMagicBytes(fakeSvg)).toBeNull();
  });

  it('validates product CRUD payloads strictly', () => {
    const ok = validateProductPayload({
      sku: 'SW-TS-900',
      name: 'Heavy Cotton Tee',
      category: 't-shirts',
      moq: 50,
      priceInr: 185,
      imageId: 'img_0123456789abcdef',
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value.slug).toBe('sw-ts-900');
      expect(ok.value.moq).toBe(50);
      expect(ok.value.priceInr).toBe(185);
    }

    const badPrice = validateProductPayload({
      sku: 'SW-1',
      name: 'Item',
      category: 'shirts',
      priceInr: -50,
    });
    expect(badPrice.ok).toBe(false);

    const badPath = validateProductPayload({
      sku: 'SW-1',
      name: 'Item',
      category: 'shirts',
      imagePath: 'javascript:alert(1)',
    });
    expect(badPath.ok).toBe(true);
    if (badPath.ok) expect(badPath.value.imagePath).toBe('');
  });

  it('strictly authorizes only the configured store admin Gmail', () => {
    expect(isAuthorizedAdminEmail('Alijulfikar40@gmail.com')).toBe(true);
    expect(isAuthorizedAdminEmail('  alijulfikar40@gmail.com  ')).toBe(true);
    expect(isAuthorizedAdminEmail('other@gmail.com')).toBe(false);
    expect(isAuthorizedAdminEmail('admin@example.com')).toBe(false);
    expect(isAuthorizedAdminEmail('')).toBe(false);
    expect(isAuthorizedAdminEmail('custom@example.com', 'Custom@Example.com')).toBe(true);
    expect(isAuthorizedAdminEmail('Alijulfikar40@gmail.com', 'other@example.com')).toBe(false);
  });
});
