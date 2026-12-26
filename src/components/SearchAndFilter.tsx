import { useEffect, useMemo, useRef, useState } from 'react';
import {
  countByCategory,
  filterProducts,
  formatInr,
  formatMoq,
  getProductDetailHref,
  groupProductsByCategory,
  hasValidMoq,
  hasValidPrice,
  isSafeImageSrc,
  slugifySku,
} from '@/lib/filter';
import { buildProductWhatsappUrl } from '@/lib/whatsapp';
import { fetchLiveCatalog } from '@/lib/store';
import { GarmentSilhouette, resolveCategoryIcon } from '@/components/GarmentSilhouette';
import type { Category, Product, SiteConfig, SortOption } from '@/lib/types';

interface Props {
  initialProducts: Product[];
  initialCategories: Category[];
  initialSite: SiteConfig;
}

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.86 9.86 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.21c-.24.68-1.41 1.3-1.94 1.38-.5.07-1.12.1-1.81-.11-.42-.13-.95-.31-1.64-.61-2.88-1.24-4.76-4.15-4.9-4.34-.14-.19-1.17-1.56-1.17-2.98 0-1.41.74-2.1 1-2.39.26-.29.57-.36.76-.36h.55c.17 0 .41-.07.64.49.24.57.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
  </svg>
);

export default function SearchAndFilter({
  initialProducts,
  initialCategories,
  initialSite,
}: Props) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [site, setSite] = useState<SiteConfig>(initialSite);

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [sort, setSort] = useState<SortOption>('default');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const searchInputRef = useRef<HTMLInputElement>(null);

  const staticSkus = useMemo(
    () => new Set(initialProducts.map((p) => slugifySku(p.sku))),
    [initialProducts],
  );

  // Sync URL query params + load live published catalog from Cloudflare D1 API
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlQuery = params.get('q');
    const urlCategory = params.get('category');
    if (urlQuery) setQuery(urlQuery);
    if (urlCategory) setActiveCategory(urlCategory);

    let cancelled = false;
    void fetchLiveCatalog().then((live) => {
      if (cancelled || !live) return;
      setProducts(live.products);
      if (live.categories.length > 0) setCategories(live.categories);
      if (live.site) setSite(live.site);
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Keep URL query params cleanly updated without page reload
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (query.trim()) {
      params.set('q', query.trim());
    } else {
      params.delete('q');
    }
    if (activeCategory !== 'all') {
      params.set('category', activeCategory);
    } else {
      params.delete('category');
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [query, activeCategory]);

  const counts = useMemo(() => countByCategory(products), [products]);

  const filteredProducts = useMemo(
    () => filterProducts(products, { query, category: activeCategory, sort }, categories),
    [products, query, activeCategory, sort, categories],
  );

  const grouped = useMemo(
    () => groupProductsByCategory(filteredProducts, categories),
    [filteredProducts, categories],
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of categories) map.set(cat.slug, cat);
    return map;
  }, [categories]);

  const hasActiveFilters = query.trim().length > 0 || activeCategory !== 'all' || sort !== 'default';

  const clearFilters = () => {
    setQuery('');
    setActiveCategory('all');
    setSort('default');
  };

  return (
    <div id="categories" className="scroll-mt-20">
      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(20,24,31,0.03)] sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Search Input */}
          <div className="relative flex-1">
            <label htmlFor="catalog-search" className="sr-only">
              Search products by name, SKU, fabric, or category
            </label>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-subtle"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="m20 20-3.5-3.5" />
            </svg>
            <input
              ref={searchInputRef}
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by product name, SKU (e.g. SW-TS-101), or fabric..."
              className="h-11 w-full rounded-xl border border-line bg-canvas pr-16 pl-10 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:bg-surface focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                Clear
              </button>
            ) : (
              <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-subtle sm:inline-block">
                /
              </kbd>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Sort */}
            <div className="flex items-center gap-2">
              <label htmlFor="catalog-sort" className="text-xs font-semibold text-ink-subtle">
                Sort
              </label>
              <select
                id="catalog-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                className="h-11 rounded-xl border border-line bg-canvas px-3 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
              >
                <option value="default">By category</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="moq-asc">MOQ: Low to High</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>

            {/* View mode toggle */}
            <div
              role="group"
              aria-label="Catalog view mode"
              className="inline-flex h-11 rounded-xl border border-line bg-canvas p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-surface text-ink shadow-xs border border-line/80'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                  <path d="M3 3h6v6H3V3Zm8 0h6v6h-6V3ZM3 11h6v6H3v-6Zm8 0h6v6h-6v-6Z" />
                </svg>
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  viewMode === 'table'
                    ? 'bg-surface text-ink shadow-xs border border-line/80'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                  <path d="M3 4h14v2H3V4Zm0 5h14v2H3V9Zm0 5h14v2H3v-2Z" />
                </svg>
                Rate List
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div
          className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="Filter catalog by category"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            onClick={() => setActiveCategory('all')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeCategory === 'all'
                ? 'border-brand bg-brand text-white'
                : 'border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink'
            }`}
          >
            All Categories
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                activeCategory === 'all' ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-subtle'
              }`}
            >
              {counts.all ?? 0}
            </span>
          </button>

          {categories.map((cat) => {
            const selected = activeCategory === cat.slug;
            const catCount = counts[cat.slug.toLowerCase()] ?? 0;
            return (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveCategory(cat.slug)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selected
                    ? 'border-brand bg-brand text-white'
                    : 'border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink'
                }`}
              >
                {cat.name}
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    selected ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-subtle'
                  }`}
                >
                  {catCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Status Row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/80 pt-3 text-xs text-ink-muted">
          <p aria-live="polite">
            Showing <strong className="font-mono text-ink tabular-nums">{filteredProducts.length}</strong> of{' '}
            <strong className="font-mono text-ink tabular-nums">{products.length}</strong> wholesale items
            {activeCategory !== 'all' && categoryMap.get(activeCategory)
              ? ` in ${categoryMap.get(activeCategory)?.name}`
              : ''}
            {query.trim() ? ` matching “${query.trim()}”` : ''}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-brand underline underline-offset-4 hover:opacity-80"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Results Area */}
      {products.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-ink-subtle">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-7 w-7">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-ink">
            No products listed yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            New wholesale apparel items are being updated. Message us on WhatsApp for today&apos;s stock and bulk rates.
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <h2 className="font-display text-lg font-bold text-ink">No matching wholesale items</h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            Try searching another SKU, fabric, or category, or reset your filters.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 inline-flex h-10 items-center rounded-lg border border-line bg-canvas px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
          >
            Clear search &amp; filters
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* Compact B2B Rate List View */
        <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-[11px] font-bold tracking-wider text-ink-subtle uppercase">
                  <th className="px-4 py-3.5">Product</th>
                  <th className="px-4 py-3.5">SKU</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">MOQ</th>
                  <th className="px-4 py-3.5">Rate (₹/INR)</th>
                  <th className="px-4 py-3.5 text-right">Direct Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredProducts.map((product) => {
                  const cat = categoryMap.get(product.category);
                  const href = getProductDetailHref(product, staticSkus);
                  const waUrl = buildProductWhatsappUrl(product, site);
                  const hasPhoto = isSafeImageSrc(product.image);
                  const icon = cat?.icon ?? resolveCategoryIcon(product.category);

                  return (
                    <tr key={product.sku} className="transition-colors hover:bg-canvas/70">
                      <td className="px-4 py-3">
                        <a href={href} className="flex items-center gap-3 group">
                          <div className="h-14 w-11 shrink-0 overflow-hidden rounded-md border border-line bg-surface-muted">
                            {hasPhoto ? (
                              <img
                                src={product.image}
                                alt={product.name}
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <GarmentSilhouette icon={icon} compact />
                            )}
                          </div>
                          <div>
                            <div className="font-display font-bold text-ink group-hover:text-brand">
                              {product.name}
                            </div>
                            <div className="text-xs text-ink-muted">
                              {product.packDetails || product.sizes || 'Tap for details'}
                            </div>
                          </div>
                        </a>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink-muted">
                        {product.sku}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-ink-muted">
                        {cat?.name ?? product.category}
                      </td>
                      <td className="px-4 py-3">
                        {hasValidMoq(product.moq) ? (
                          <span className="inline-flex rounded border border-moq-border bg-moq-bg px-2 py-0.5 font-mono text-xs font-semibold text-moq-ink tabular-nums">
                            {formatMoq(product.moq, product.moqUnit)}
                          </span>
                        ) : (
                          <span className="text-xs text-ink-subtle">On inquiry</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {hasValidPrice(product.priceInr) ? (
                          <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                            {formatInr(product.priceInr)}
                            <span className="font-sans text-xs font-normal text-ink-muted">
                              /{product.priceUnit || 'pc'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-ink-subtle">On WhatsApp</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={href}
                            className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                          >
                            View
                          </a>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-whatsapp px-3 text-xs font-semibold text-white hover:bg-whatsapp-hover"
                            >
                              <WhatsAppIcon />
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : sort === 'default' && activeCategory === 'all' && !query.trim() ? (
        /* Multi-Category Grouped Grid */
        <div className="mt-10 space-y-14">
          {grouped.map(({ category, products: items }) => (
            <section key={category.slug} id={category.slug} className="scroll-mt-24">
              <div className="mb-5 flex flex-col justify-between gap-2 border-b border-line pb-3 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
                    {category.name}
                  </h2>
                  {category.description && (
                    <p className="mt-1 text-sm text-ink-muted">{category.description}</p>
                  )}
                </div>
                <span className="inline-flex shrink-0 items-center self-start rounded-full border border-line bg-surface px-3 py-1 font-mono text-xs font-semibold text-ink-muted tabular-nums sm:self-auto">
                  {items.length} {items.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((product) => (
                  <CatalogGridCard
                    key={product.sku}
                    product={product}
                    category={category}
                    site={site}
                    staticSkus={staticSkus}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* Flat Filtered / Sorted Grid */
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => (
            <CatalogGridCard
              key={product.sku}
              product={product}
              category={categoryMap.get(product.category)}
              site={site}
              staticSkus={staticSkus}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface CardProps {
  product: Product;
  category?: Category;
  site: SiteConfig;
  staticSkus: Set<string>;
}

export function CatalogGridCard({ product, category, site, staticSkus }: CardProps) {
  const detailHref = getProductDetailHref(product, staticSkus);
  const whatsappUrl = buildProductWhatsappUrl(product, site);
  const hasPhoto = isSafeImageSrc(product.image);
  const hasPrice = hasValidPrice(product.priceInr);
  const hasMoq = hasValidMoq(product.moq);
  const icon = category?.icon ?? resolveCategoryIcon(product.category);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_10px_28px_-14px_rgba(20,24,31,0.18)]">
      <a
        href={detailHref}
        className="relative block aspect-[4/5] w-full overflow-hidden border-b border-line bg-surface-muted"
      >
        {hasPhoto ? (
          <img
            src={product.image}
            alt={product.name}
            width="640"
            height="800"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <GarmentSilhouette icon={icon} label="Photo pending" />
        )}

        <span className="absolute top-3 left-3 rounded-md border border-line bg-surface/95 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-tight text-ink shadow-xs">
          {product.sku}
        </span>
      </a>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
          <span className="truncate">{category?.name ?? product.category}</span>
          {product.sizes && (
            <span className="shrink-0 font-mono text-[10px] font-medium text-ink-muted normal-case">
              {product.sizes}
            </span>
          )}
        </div>

        <h3 className="mt-1.5 font-display text-[15px] leading-snug font-bold text-ink group-hover:text-brand">
          <a href={detailHref} className="line-clamp-2">
            {product.name}
          </a>
        </h3>

        {product.packDetails && (
          <p className="mt-1 line-clamp-1 text-xs text-ink-muted">{product.packDetails}</p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-line bg-canvas p-2.5">
          <div>
            <span className="block text-[10px] font-semibold tracking-wider text-ink-subtle uppercase">
              Rate (INR)
            </span>
            {hasPrice ? (
              <span className="mt-0.5 block font-mono text-[15px] font-semibold text-ink tabular-nums">
                {formatInr(product.priceInr)}
                <span className="font-sans text-[11px] font-normal text-ink-muted">
                  /{product.priceUnit || 'pc'}
                </span>
              </span>
            ) : (
              <span className="mt-0.5 block text-xs font-semibold text-ink-muted">
                On WhatsApp
              </span>
            )}
          </div>

          <div className="border-l border-line pl-2.5">
            <span className="block text-[10px] font-semibold tracking-wider text-ink-subtle uppercase">
              MOQ
            </span>
            {hasMoq ? (
              <span className="mt-0.5 inline-flex items-center rounded border border-moq-border bg-moq-bg px-1.5 py-0.5 font-mono text-xs font-semibold text-moq-ink tabular-nums">
                {formatMoq(product.moq, product.moqUnit)}
              </span>
            ) : (
              <span className="mt-0.5 block text-xs font-semibold text-ink-muted">
                On inquiry
              </span>
            )}
          </div>
        </div>

        <div className="mt-3.5 flex items-center gap-2 pt-0.5">
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-whatsapp px-3 text-xs font-semibold text-white transition-colors hover:bg-whatsapp-hover"
            >
              <WhatsAppIcon />
              WhatsApp
            </a>
          ) : (
            <span className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-surface-muted px-3 text-xs font-medium text-ink-subtle">
              Set WhatsApp #
            </span>
          )}
          <a
            href={detailHref}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface-muted"
          >
            Details
          </a>
        </div>
      </div>
    </article>
  );
}
