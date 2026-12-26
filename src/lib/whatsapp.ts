import { formatInr, formatMoq, hasValidMoq, hasValidPrice } from './filter';
import type { Product, SiteConfig } from './types';

export function sanitizeWhatsappNumber(raw: string | undefined | null): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return '';
  return digits;
}

export function buildWhatsappMessage(
  product: Pick<Product, 'name' | 'sku' | 'moq' | 'moqUnit' | 'priceInr' | 'priceUnit' | 'packDetails'>,
  brandName: string,
): string {
  const lines = [
    `Hello ${brandName.trim() || 'Swift Wholesaler'},`,
    `I would like to enquire about this wholesale item:`,
    `• Product: ${product.name.trim()}`,
    `• SKU: ${product.sku.trim()}`,
  ];

  if (hasValidMoq(product.moq)) {
    lines.push(`• MOQ: ${formatMoq(product.moq, product.moqUnit)}`);
  } else {
    lines.push(`• MOQ: Please confirm minimum order quantity`);
  }

  if (hasValidPrice(product.priceInr)) {
    lines.push(`• Listed Rate: ${formatInr(product.priceInr)} / ${product.priceUnit?.trim() || 'pc'}`);
  } else {
    lines.push(`• Rate: Please share your latest wholesale price`);
  }

  if (product.packDetails?.trim()) {
    lines.push(`• Pack: ${product.packDetails.trim()}`);
  }

  lines.push(`Please share availability, size ratio, and dispatch details.`);
  return lines.join('\n');
}

export function buildProductWhatsappUrl(
  product: Pick<Product, 'name' | 'sku' | 'moq' | 'moqUnit' | 'priceInr' | 'priceUnit' | 'packDetails'>,
  config: Pick<SiteConfig, 'whatsappNumber' | 'brandName'>,
): string {
  const number = sanitizeWhatsappNumber(config.whatsappNumber);
  if (!number) return '';
  const text = buildWhatsappMessage(product, config.brandName);
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function buildGeneralWhatsappUrl(
  config: Pick<SiteConfig, 'whatsappNumber' | 'brandName'>,
  customNote?: string,
): string {
  const number = sanitizeWhatsappNumber(config.whatsappNumber);
  if (!number) return '';
  const note = customNote?.trim();
  const message = note
    ? `Hello ${config.brandName.trim() || 'Swift Wholesaler'},\n${note}`
    : `Hello ${config.brandName.trim() || 'Swift Wholesaler'},\nI am interested in wholesale apparel rates, MOQ details, and current stock availability.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
