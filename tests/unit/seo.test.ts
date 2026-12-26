import { describe, expect, it } from 'vitest';
import {
  buildCanonicalUrl,
  buildProductJsonLd,
  safeJsonLd,
} from '@/lib/seo';
import { validatePhotoFile } from '@/lib/store';
import type { SiteConfig } from '@/lib/types';

const site: SiteConfig = {
  brandName: 'Swift Wholesaler',
  legalName: 'Swift Wholesaler LLP',
  tagline: 'Direct wholesale',
  description: 'Bulk apparel catalog',
  siteUrl: 'https://swiftwholesaler.example/',
  whatsappNumber: '919876543210',
  phoneDisplay: '+91 98765 43210',
  email: 'sales@swiftwholesaler.example',
  city: 'Surat, Gujarat',
  address: 'Ring Road Market',
  businessHours: 'Mon-Sat 10-7',
  gstin: '24AAAAA0000A1Z5',
  currency: 'INR',
};

describe('SEO helpers', () => {
  it('normalizes canonical URLs without double slashes', () => {
    expect(buildCanonicalUrl('https://swiftwholesaler.example/', '/products/sw-ts-101/')).toBe(
      'https://swiftwholesaler.example/products/sw-ts-101/',
    );
  });

  it('escapes HTML-breaking characters in JSON-LD output', () => {
    const output = safeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(output).not.toContain('</script>');
    expect(output).toContain('\\u003c/script\\u003e');
  });

  it('omits Offer.price when priceInr is null so no fake ₹0 schema is emitted', () => {
    const schema = buildProductJsonLd(site, {
      sku: 'SW-TS-101',
      name: 'Crew Tee',
      category: 't-shirts',
      moq: null,
      moqUnit: 'pcs',
      priceInr: null,
      priceUnit: 'pc',
      image: '',
    });
    expect(schema.offers).toBeUndefined();
    expect(schema.image).toBeUndefined();
  });

  it('includes INR Offer, MOQ eligibleQuantity, and /api/images/ URL when set', () => {
    const schema = buildProductJsonLd(site, {
      sku: 'SW-TS-101',
      name: 'Crew Tee',
      category: 't-shirts',
      moq: 50,
      moqUnit: 'pcs',
      priceInr: 145,
      priceUnit: 'pc',
      image: '/api/images/img_0123456789abcdef',
    });
    expect(schema.image).toEqual(['https://swiftwholesaler.example/api/images/img_0123456789abcdef']);
    expect(schema.offers).toMatchObject({
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: 145,
      eligibleQuantity: {
        '@type': 'QuantitativeValue',
        minValue: 50,
        unitText: 'pcs',
      },
    });
  });
});

describe('Photo upload validation', () => {
  it('validates uploaded image MIME type and max file size', () => {
    expect(validatePhotoFile({ type: 'image/webp', size: 120_000 })).toBeNull();
    expect(validatePhotoFile({ type: 'image/svg+xml', size: 1000 })).toMatch(/JPG, PNG, or WebP/);
    expect(validatePhotoFile({ type: 'image/png', size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
  });
});
