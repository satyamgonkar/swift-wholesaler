import { describe, expect, it } from 'vitest';
import {
  buildGeneralWhatsappUrl,
  buildProductWhatsappUrl,
  buildWhatsappMessage,
  sanitizeWhatsappNumber,
} from '@/lib/whatsapp';

describe('sanitizeWhatsappNumber', () => {
  it('strips formatting characters and keeps valid E.164 digits', () => {
    expect(sanitizeWhatsappNumber('+91 98765-43210')).toBe('919876543210');
    expect(sanitizeWhatsappNumber('91 (987) 654 3210')).toBe('919876543210');
  });

  it('rejects too short or too long numbers', () => {
    expect(sanitizeWhatsappNumber('12345')).toBe('');
    expect(sanitizeWhatsappNumber('1234567890123456')).toBe('');
    expect(sanitizeWhatsappNumber('')).toBe('');
  });
});

describe('buildProductWhatsappUrl', () => {
  const site = { brandName: 'JK ENTERPRISES', whatsappNumber: '+91 98765-43210' };

  it('encodes product name, SKU, MOQ, INR price, and pack details safely', () => {
    const url = buildProductWhatsappUrl(
      {
        name: 'Cotton & Linen Shirt',
        sku: 'SW-SH-201',
        moq: 24,
        moqUnit: 'pcs',
        priceInr: 390,
        priceUnit: 'pc',
        packDetails: 'Set of 6 (38–44)',
      },
      site,
    );

    expect(url.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    const decoded = decodeURIComponent(url.split('?text=')[1]);
    expect(decoded).toContain('JK ENTERPRISES');
    expect(decoded).toContain('Cotton & Linen Shirt');
    expect(decoded).toContain('SW-SH-201');
    expect(decoded).toContain('24 pcs');
    expect(decoded).toContain('₹390 / pc');
    expect(decoded).toContain('Set of 6 (38–44)');
    expect(url).not.toContain(' ');
    expect(url.split('?text=')[1]).not.toContain('&');
  });

  it('handles unpriced / un-MOQ template items gracefully without fake numbers', () => {
    const msg = buildWhatsappMessage(
      {
        name: 'Crew Neck Tee',
        sku: 'SW-TS-101',
        moq: null,
        moqUnit: 'pcs',
        priceInr: null,
        priceUnit: 'pc',
      },
      '',
    );

    expect(msg).toContain('Hello JK ENTERPRISES,');
    expect(msg).toContain('Please confirm minimum order quantity');
    expect(msg).toContain('Please share your latest wholesale price');
    expect(msg).not.toContain('₹0');
  });

  it('returns empty string when WhatsApp number is invalid', () => {
    expect(
      buildProductWhatsappUrl(
        { name: 'Tee', sku: 'A-1', moq: 10, moqUnit: 'pcs', priceInr: 100, priceUnit: 'pc' },
        { brandName: 'JK ENTERPRISES', whatsappNumber: 'invalid' },
      ),
    ).toBe('');
  });
});

describe('buildGeneralWhatsappUrl', () => {
  it('builds encoded general inquiry URL with optional custom note', () => {
    const url = buildGeneralWhatsappUrl(
      { brandName: 'JK ENTERPRISES', whatsappNumber: '919876543210' },
      'Need 200 pcs quote & catalog PDF.',
    );
    expect(url.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    const decoded = decodeURIComponent(url.split('?text=')[1]);
    expect(decoded).toContain('Need 200 pcs quote & catalog PDF.');
  });
});
