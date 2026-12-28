import type { Category, FilterCriteria, Product, ProductCompleteness, SortOption } from './types';

const SAFE_RELATIVE_IMAGE = /^\/images\/[a-zA-Z0-9._-]+$/;
const SAFE_API_IMAGE = /^\/api\/images\/img_[a-zA-Z0-9]{16,64}$/;
const SAFE_DATA_IMAGE = /^data:image\/(webp|png|jpeg|jpg);base64,[a-zA-Z0-9+/=]+$/;

export function normalizeText(value: string | undefined | null): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function slugifySku(sku: string): string {
  return sku
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function slugifyCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isSafeImageSrc(src: string | undefined | null): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.includes('..')) return false;
  return (
    SAFE_RELATIVE_IMAGE.test(trimmed) ||
    SAFE_API_IMAGE.test(trimmed) ||
    SAFE_DATA_IMAGE.test(trimmed) ||
    trimmed.startsWith('blob:')
  );
}

export function hasValidPrice(price: number | null | undefined): price is number {
  return typeof price === 'number' && Number.isFinite(price) && price > 0;
}

export function hasValidMoq(moq: number | null | undefined): moq is number {
  return typeof moq === 'number' && Number.isFinite(moq) && moq > 0;
}

export function formatInr(amount: number | null | undefined): string {
  if (!hasValidPrice(amount)) return 'Rate on WhatsApp';
  const hasDecimals = Math.round(amount * 100) % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(amount);
}

export function formatMoq(moq: number | null | undefined, unit = 'pcs'): string {
  if (!hasValidMoq(moq)) return 'On inquiry';
  const cleanUnit = unit.trim() || 'pcs';
  return `${new Intl.NumberFormat('en-IN').format(moq)} ${cleanUnit}`;
}

export function getEstimatedLotValue(product: Pick<Product, 'moq' | 'priceInr'>): number | null {
  if (!hasValidMoq(product.moq) || !hasValidPrice(product.priceInr)) return null;
  return product.moq * product.priceInr;
}

export function getProductCompleteness(product: Product): ProductCompleteness {
  const hasPhoto = isSafeImageSrc(product.image);
  const hasMoq = hasValidMoq(product.moq);
  const hasPrice = hasValidPrice(product.priceInr);
  const missing: Array<'Photo' | 'MOQ' | 'Price'> = [];
  if (!hasPhoto) missing.push('Photo');
  if (!hasMoq) missing.push('MOQ');
  if (!hasPrice) missing.push('Price');
  return {
    hasPhoto,
    hasMoq,
    hasPrice,
    isReady: missing.length === 0,
    missing,
  };
}

export function getProductDetailHref(product: Pick<Product, 'sku'>, staticSkus?: Set<string>): string {
  const slug = slugifySku(product.sku);
  if (!staticSkus || staticSkus.has(slug)) {
    return `/products/${slug}/`;
  }
  return `/product/?sku=${encodeURIComponent(product.sku)}`;
}

export function filterProducts(
  products: Product[],
  criteria: FilterCriteria = {},
  categories: Category[] = [],
): Product[] {
  const query = normalizeText(criteria.query);
  const tokens = query ? query.split(' ').filter(Boolean) : [];
  const activeCategory = normalizeText(criteria.category);
  const sort: SortOption = criteria.sort ?? 'default';

  const categoryMap = new Map<string, Category>();
  const childSlugsByParent = new Map<string, Set<string>>();
  for (const cat of categories) {
    const slug = normalizeText(cat.slug);
    categoryMap.set(slug, cat);
    if (cat.parent) {
      const parentSlug = normalizeText(cat.parent);
      if (!childSlugsByParent.has(parentSlug)) {
        childSlugsByParent.set(parentSlug, new Set());
      }
      childSlugsByParent.get(parentSlug)!.add(slug);
    }
  }

  const allowedCategorySlugs =
    activeCategory && activeCategory !== 'all'
      ? new Set([activeCategory, ...(childSlugsByParent.get(activeCategory) ?? [])])
      : null;

  const filtered = products.filter((product) => {
    const productCat = normalizeText(product.category);
    if (allowedCategorySlugs && !allowedCategorySlugs.has(productCat)) {
      return false;
    }

    if (tokens.length === 0) return true;

    const catObj = categoryMap.get(productCat);
    const parentObj = catObj?.parent ? categoryMap.get(normalizeText(catObj.parent)) : undefined;

    const haystack = [
      product.sku,
      product.name,
      productCat,
      catObj?.name ?? '',
      parentObj?.name ?? '',
      parentObj?.slug ?? '',
      product.fabric ?? '',
      product.packDetails ?? '',
      product.sizes ?? '',
      product.description ?? '',
      ...(product.colors ?? []),
      ...(product.tags ?? []),
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });

  if (sort === 'default') return filtered;

  return [...filtered].sort((a, b) => {
    if (sort === 'name-asc') {
      return a.name.localeCompare(b.name, 'en-IN', { sensitivity: 'base' });
    }

    if (sort === 'price-asc') {
      const ap = hasValidPrice(a.priceInr) ? a.priceInr : Number.POSITIVE_INFINITY;
      const bp = hasValidPrice(b.priceInr) ? b.priceInr : Number.POSITIVE_INFINITY;
      return ap === bp ? a.name.localeCompare(b.name) : ap - bp;
    }

    if (sort === 'price-desc') {
      const ap = hasValidPrice(a.priceInr) ? a.priceInr : Number.NEGATIVE_INFINITY;
      const bp = hasValidPrice(b.priceInr) ? b.priceInr : Number.NEGATIVE_INFINITY;
      return ap === bp ? a.name.localeCompare(b.name) : bp - ap;
    }

    if (sort === 'moq-asc') {
      const am = hasValidMoq(a.moq) ? a.moq : Number.POSITIVE_INFINITY;
      const bm = hasValidMoq(b.moq) ? b.moq : Number.POSITIVE_INFINITY;
      return am === bm ? a.name.localeCompare(b.name) : am - bm;
    }

    return 0;
  });
}

export function countByCategory(products: Product[], categories: Category[] = []): Record<string, number> {
  const counts: Record<string, number> = { all: products.length };
  const parentBySlug = new Map<string, string>();
  for (const cat of categories) {
    if (cat.parent) {
      parentBySlug.set(normalizeText(cat.slug), normalizeText(cat.parent));
    }
  }
  for (const product of products) {
    const key = normalizeText(product.category);
    counts[key] = (counts[key] ?? 0) + 1;
    const parent = parentBySlug.get(key);
    if (parent) {
      counts[parent] = (counts[parent] ?? 0) + 1;
    }
  }
  return counts;
}

export function groupProductsByCategory(
  products: Product[],
  categories: Category[],
): Array<{ category: Category; products: Product[] }> {
  const topLevel = categories.filter((c) => !c.parent);
  const hasHierarchy = categories.some((c) => Boolean(c.parent));

  if (hasHierarchy && topLevel.length > 0) {
    const parentBySlug = new Map<string, string>();
    for (const cat of categories) {
      const slug = normalizeText(cat.slug);
      parentBySlug.set(slug, cat.parent ? normalizeText(cat.parent) : slug);
    }

    const topSlugs = new Set(topLevel.map((c) => normalizeText(c.slug)));
    const grouped = topLevel
      .map((category) => {
        const target = normalizeText(category.slug);
        return {
          category,
          products: products.filter((p) => parentBySlug.get(normalizeText(p.category)) === target),
        };
      })
      .filter((entry) => entry.products.length > 0);

    const uncategorized = products.filter((p) => {
      const resolved = parentBySlug.get(normalizeText(p.category));
      return !resolved || !topSlugs.has(resolved);
    });
    if (uncategorized.length > 0) {
      grouped.push({
        category: {
          slug: 'other',
          name: 'Other Wholesale Lots',
          description: 'Additional garments added directly from the catalog manager.',
          icon: 'garment',
          parent: null,
        },
        products: uncategorized,
      });
    }
    return grouped;
  }

  const knownSlugs = new Set(categories.map((c) => normalizeText(c.slug)));
  const grouped = categories
    .map((category) => ({
      category,
      products: products.filter((p) => normalizeText(p.category) === normalizeText(category.slug)),
    }))
    .filter((entry) => entry.products.length > 0);

  const uncategorized = products.filter((p) => !knownSlugs.has(normalizeText(p.category)));
  if (uncategorized.length > 0) {
    grouped.push({
      category: {
        slug: 'other',
        name: 'Other Wholesale Lots',
        description: 'Additional garments added directly from the catalog manager.',
        icon: 'garment',
      },
      products: uncategorized,
    });
  }

  return grouped;
}

export interface CategoryHierarchyGroup {
  category: Category;
  products: Product[];
  subcategories: Array<{ category: Category; products: Product[] }>;
}

export function groupProductsByHierarchy(
  products: Product[],
  categories: Category[],
): CategoryHierarchyGroup[] {
  const topLevel = categories.filter((c) => !c.parent);
  const hasHierarchy = categories.some((c) => Boolean(c.parent));

  if (!hasHierarchy || topLevel.length === 0) {
    return groupProductsByCategory(products, categories).map(({ category, products: items }) => ({
      category,
      products: items,
      subcategories: [{ category, products: items }],
    }));
  }

  const topSlugs = new Set(topLevel.map((c) => normalizeText(c.slug)));
  const childByParent = new Map<string, Category[]>();
  const knownSlugs = new Set<string>();

  for (const cat of categories) {
    const slug = normalizeText(cat.slug);
    knownSlugs.add(slug);
    if (cat.parent) {
      const parentSlug = normalizeText(cat.parent);
      if (!childByParent.has(parentSlug)) childByParent.set(parentSlug, []);
      childByParent.get(parentSlug)!.push(cat);
    }
  }

  const groups: CategoryHierarchyGroup[] = [];

  for (const parent of topLevel) {
    const parentSlug = normalizeText(parent.slug);
    const children = childByParent.get(parentSlug) ?? [];
    const subGroups: Array<{ category: Category; products: Product[] }> = [];

    // Include products placed directly on the parent slug so nothing is dropped.
    const directProducts = products.filter((p) => normalizeText(p.category) === parentSlug);
    if (directProducts.length > 0) {
      subGroups.push({ category: parent, products: directProducts });
    }

    for (const child of children) {
      const childSlug = normalizeText(child.slug);
      const childProducts = products.filter((p) => normalizeText(p.category) === childSlug);
      if (childProducts.length > 0) {
        subGroups.push({ category: child, products: childProducts });
      }
    }

    const totalProducts = subGroups.flatMap((g) => g.products);
    if (totalProducts.length > 0) {
      groups.push({
        category: parent,
        products: totalProducts,
        subcategories: subGroups,
      });
    }
  }

  const uncategorized = products.filter((p) => {
    const key = normalizeText(p.category);
    if (topSlugs.has(key)) return false;
    return !knownSlugs.has(key);
  });

  if (uncategorized.length > 0) {
    const otherCategory: Category = {
      slug: 'other',
      name: 'Other Wholesale Lots',
      description: 'Additional garments added directly from the catalog manager.',
      icon: 'garment',
      parent: null,
    };
    groups.push({
      category: otherCategory,
      products: uncategorized,
      subcategories: [{ category: otherCategory, products: uncategorized }],
    });
  }

  return groups;
}
