import { hasValidMoq, hasValidPrice, isSafeImageSrc, slugifySku } from './filter';
import type { Category, Product, SiteConfig } from './types';

export function buildCanonicalUrl(siteUrl: string, pathname: string): string {
  const base = siteUrl.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${base}${cleanPath}`;
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function buildOrganizationJsonLd(site: SiteConfig) {
  const url = buildCanonicalUrl(site.siteUrl, '/');
  const cityParts = site.city.split(',').map((s) => s.trim());
  const postalMatch = site.address.match(/\b(\d{6})\b/);
  return {
    '@context': 'https://schema.org',
    '@type': ['Organization', 'WholesaleStore'],
    name: site.brandName,
    legalName: site.legalName,
    url,
    description: site.description,
    email: site.email,
    telephone: site.phoneDisplay,
    address: {
      '@type': 'PostalAddress',
      streetAddress: site.address,
      addressLocality: cityParts[0] || undefined,
      addressRegion: cityParts[1] || undefined,
      postalCode: postalMatch?.[1] || undefined,
      addressCountry: 'IN',
    },
    areaServed: 'IN',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'wholesale sales',
      telephone: site.phoneDisplay,
      areaServed: 'IN',
      availableLanguage: ['English', 'Hindi'],
    },
  };
}

export function buildWebSiteJsonLd(site: SiteConfig) {
  const url = buildCanonicalUrl(site.siteUrl, '/');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: site.brandName,
    url,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${url}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildCatalogItemListJsonLd(site: SiteConfig, products: Product[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${site.brandName} Wholesale Apparel Catalog`,
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: product.name,
      url: buildCanonicalUrl(site.siteUrl, `/products/${slugifySku(product.sku)}/`),
    })),
  };
}

export function buildProductJsonLd(
  site: SiteConfig,
  product: Product,
  category?: Category,
) {
  const productUrl = buildCanonicalUrl(site.siteUrl, `/products/${slugifySku(product.sku)}/`);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    url: productUrl,
    category: category?.name ?? product.category,
    description:
      product.description?.trim() ||
      `${product.name} (${product.sku}) available for B2B wholesale inquiry on WhatsApp.`,
    brand: {
      '@type': 'Brand',
      name: site.brandName,
    },
  };

  if (
    isSafeImageSrc(product.image) &&
    (product.image.startsWith('/images/') || product.image.startsWith('/api/images/'))
  ) {
    schema.image = [buildCanonicalUrl(site.siteUrl, product.image)];
  }

  if (hasValidPrice(product.priceInr)) {
    const offer: Record<string, unknown> = {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'INR',
      price: product.priceInr,
      availability: 'https://schema.org/InStock',
      businessFunction: 'http://purl.org/goodrelations/v1#Sell',
      seller: {
        '@type': 'Organization',
        name: site.brandName,
      },
    };
    if (hasValidMoq(product.moq)) {
      offer.eligibleQuantity = {
        '@type': 'QuantitativeValue',
        minValue: product.moq,
        unitText: product.moqUnit || 'pcs',
      };
    }
    schema.offers = offer;
  }

  return schema;
}

export function buildBreadcrumbJsonLd(
  site: SiteConfig,
  items: Array<{ name: string; path: string }>,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(site.siteUrl, item.path),
    })),
  };
}
