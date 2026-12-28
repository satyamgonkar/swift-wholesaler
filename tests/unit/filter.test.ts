import { describe, expect, it } from 'vitest';
import {
  countByCategory,
  filterProducts,
  formatInr,
  formatMoq,
  getEstimatedLotValue,
  getProductCompleteness,
  getProductDetailHref,
  groupProductsByCategory,
  groupProductsByHierarchy,
  isSafeImageSrc,
  slugifyCategory,
  slugifySku,
} from '@/lib/filter';
import type { Category, Product } from '@/lib/types';

const categories: Category[] = [
  { slug: 't-shirts', name: 'T-Shirts & Polos', description: 'Tees' },
  { slug: 'shirts', name: 'Shirts', description: 'Woven shirts' },
  { slug: 'denim-trousers', name: 'Denim & Trousers', description: 'Bottoms' },
];

const products: Product[] = [
  {
    sku: 'SW-TS-101',
    name: 'Combed Cotton Crew Tee',
    category: 't-shirts',
    moq: 50,
    moqUnit: 'pcs',
    priceInr: 145,
    priceUnit: 'pc',
    image: '/images/sw-ts-101.webp',
    fabric: '180 GSM Combed Cotton',
    packDetails: 'Pack of 10 pcs',
    tags: ['basics', 'crew'],
  },
  {
    sku: 'SW-TS-102',
    name: 'Oversized Heavyweight Tee',
    category: 't-shirts',
    moq: null,
    moqUnit: 'pcs',
    priceInr: null,
    priceUnit: 'pc',
    image: '',
    fabric: '240 GSM French Terry',
    tags: ['streetwear'],
  },
  {
    sku: 'SW-SH-201',
    name: 'Oxford Button-Down Shirt',
    category: 'shirts',
    moq: 24,
    moqUnit: 'pcs',
    priceInr: 390,
    priceUnit: 'pc',
    image: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4',
    fabric: 'Oxford Weave Cotton',
  },
  {
    sku: 'SW-DT-301',
    name: 'Stretch Denim Jeans',
    category: 'denim-trousers',
    moq: 20,
    moqUnit: 'pcs',
    priceInr: 540,
    priceUnit: 'pc',
    image: '',
    fabric: '12 oz Stretch Denim',
  },
];

describe('filterProducts', () => {
  it('returns all products when no filters are supplied', () => {
    expect(filterProducts(products, {}, categories)).toHaveLength(4);
  });

  it('filters by exact category slug', () => {
    const result = filterProducts(products, { category: 't-shirts' }, categories);
    expect(result.map((p) => p.sku)).toEqual(['SW-TS-101', 'SW-TS-102']);
  });

  it('searches by SKU case-insensitively', () => {
    const result = filterProducts(products, { query: 'sw-sh-201' }, categories);
    expect(result.map((p) => p.sku)).toEqual(['SW-SH-201']);
  });

  it('matches multi-token queries across name, fabric, and category name', () => {
    const result = filterProducts(products, { query: '240 tee' }, categories);
    expect(result.map((p) => p.sku)).toEqual(['SW-TS-102']);
  });

  it('combines search and category filter', () => {
    const result = filterProducts(
      products,
      { category: 't-shirts', query: 'cotton' },
      categories,
    );
    expect(result.map((p) => p.sku)).toEqual(['SW-TS-101']);
  });

  it('sorts priced items before unpriced items on price-asc', () => {
    const result = filterProducts(products, { sort: 'price-asc' }, categories);
    expect(result.map((p) => p.sku)).toEqual(['SW-TS-101', 'SW-SH-201', 'SW-DT-301', 'SW-TS-102']);
  });

  it('sorts priced items highest first on price-desc with nulls last', () => {
    const result = filterProducts(products, { sort: 'price-desc' }, categories);
    expect(result.map((p) => p.sku)).toEqual(['SW-DT-301', 'SW-SH-201', 'SW-TS-101', 'SW-TS-102']);
  });

  it('sorts by MOQ ascending with null MOQs last', () => {
    const result = filterProducts(products, { sort: 'moq-asc' }, categories);
    expect(result.map((p) => p.sku)).toEqual(['SW-DT-301', 'SW-SH-201', 'SW-TS-101', 'SW-TS-102']);
  });
});

describe('formatters and helpers', () => {
  it('formats Indian currency cleanly and handles null', () => {
    expect(formatInr(1250)).toBe('₹1,250');
    expect(formatInr(145.5)).toBe('₹145.50');
    expect(formatInr(null)).toBe('Rate on WhatsApp');
    expect(formatInr(0)).toBe('Rate on WhatsApp');
  });

  it('formats MOQ and lot value safely', () => {
    expect(formatMoq(50, 'pcs')).toBe('50 pcs');
    expect(formatMoq(null, 'pcs')).toBe('On inquiry');
    expect(getEstimatedLotValue({ moq: 50, priceInr: 145 })).toBe(7250);
    expect(getEstimatedLotValue({ moq: null, priceInr: 145 })).toBeNull();
  });

  it('computes completeness accurately', () => {
    expect(getProductCompleteness(products[0]).isReady).toBe(true);
    expect(getProductCompleteness(products[1]).missing).toEqual(['Photo', 'MOQ', 'Price']);
    expect(getProductCompleteness(products[3]).missing).toEqual(['Photo']);
  });

  it('validates safe image sources and blocks XSS/traversal', () => {
    expect(isSafeImageSrc('/images/sw-ts-101.webp')).toBe(true);
    expect(isSafeImageSrc('/api/images/img_0123456789abcdef')).toBe(true);
    expect(isSafeImageSrc('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(true);
    expect(isSafeImageSrc('blob:http://localhost:4321/abc-123')).toBe(true);
    expect(isSafeImageSrc('javascript:alert(1)')).toBe(false);
    expect(isSafeImageSrc('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isSafeImageSrc('/images/../secret.webp')).toBe(false);
    expect(isSafeImageSrc('https://evil.example/a.jpg')).toBe(false);
    expect(isSafeImageSrc('')).toBe(false);
  });

  it('generates clean slugs, hrefs, counts, and groups', () => {
    expect(slugifySku('SW-TS-101')).toBe('sw-ts-101');
    expect(slugifyCategory('T-Shirts & Polos')).toBe('t-shirts-and-polos');
    expect(getProductDetailHref({ sku: 'SW-TS-101' }, new Set(['sw-ts-101']))).toBe('/products/sw-ts-101/');
    expect(getProductDetailHref({ sku: 'NEW-99' }, new Set(['sw-ts-101']))).toBe('/product/?sku=NEW-99');

    expect(countByCategory(products)).toEqual({
      all: 4,
      't-shirts': 2,
      shirts: 1,
      'denim-trousers': 1,
    });

    const grouped = groupProductsByCategory(
      [...products, { sku: 'X-1', name: 'Custom Cap', category: 'caps', moq: null, moqUnit: 'pcs', priceInr: null, priceUnit: 'pc', image: '' }],
      categories,
    );
    expect(grouped.map((g) => g.category.slug)).toEqual(['t-shirts', 'shirts', 'denim-trousers', 'other']);
  });

  it('supports 3-tier main category rollup (Women / Men / Kids) and subcategory filtering', () => {
    const hierarchy: Category[] = [
      { slug: 'women', name: 'Women', description: '', parent: null },
      { slug: 'men', name: 'Men', description: '', parent: null },
      { slug: 'women-jacket', name: 'Women Jacket', description: '', parent: 'women' },
      { slug: 'women-corduroy-palazzo', name: 'Women Corduroy Palazzo', description: '', parent: 'women' },
      { slug: 'men-cargo-pant', name: 'Cargo Pant', description: '', parent: 'men' },
    ];
    const items: Product[] = [
      { sku: 'W1', name: 'Women Jacket', category: 'women-jacket', moq: null, moqUnit: 'pcs', priceInr: null, priceUnit: 'pc', image: '' },
      { sku: 'W2', name: 'Women Corduroy Palazzo', category: 'women-corduroy-palazzo', moq: null, moqUnit: 'pcs', priceInr: null, priceUnit: 'pc', image: '' },
      { sku: 'M1', name: 'Men Cargo Pant', category: 'men-cargo-pant', moq: null, moqUnit: 'pcs', priceInr: null, priceUnit: 'pc', image: '' },
    ];

    expect(filterProducts(items, { category: 'women' }, hierarchy).map((p) => p.sku)).toEqual(['W1', 'W2']);
    expect(filterProducts(items, { category: 'women-corduroy-palazzo' }, hierarchy).map((p) => p.sku)).toEqual(['W2']);
    expect(countByCategory(items, hierarchy)).toMatchObject({
      all: 3,
      women: 2,
      men: 1,
      'women-jacket': 1,
      'women-corduroy-palazzo': 1,
      'men-cargo-pant': 1,
    });
    expect(groupProductsByCategory(items, hierarchy).map((g) => g.category.slug)).toEqual(['women', 'men']);

    const nested = groupProductsByHierarchy(
      [...items, { sku: 'X1', name: 'Other Lot', category: 'misc', moq: null, moqUnit: 'pcs', priceInr: null, priceUnit: 'pc', image: '' }],
      hierarchy,
    );
    expect(nested.map((g) => g.category.slug)).toEqual(['women', 'men', 'other']);
    expect(nested[0].subcategories.map((s) => s.category.slug)).toEqual([
      'women-jacket',
      'women-corduroy-palazzo',
    ]);
    expect(nested[1].subcategories.map((s) => s.category.slug)).toEqual(['men-cargo-pant']);
  });
});
