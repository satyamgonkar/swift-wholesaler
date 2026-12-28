import { useEffect, useMemo, useRef, useState } from 'react';
import {
  countByCategory,
  filterProducts,
  formatInr,
  formatMoq,
  getProductDetailHref,
  groupProductsByHierarchy,
  hasValidMoq,
  hasValidPrice,
  isSafeImageSrc,
  slugifySku,
} from '@/lib/filter';
import { buildProductWhatsappUrl } from '@/lib/whatsapp';
import { fetchLiveCatalog } from '@/lib/store';
import { GarmentSilhouette, resolveCategoryIcon } from '@/components/GarmentSilhouette';
import DepthCarousel from '@/components/DepthCarousel';
import type { Category, Product, SiteConfig, SortOption } from '@/lib/types';

interface Props {
  initialProducts: Product[];
  initialCategories: Category[];
  initialSite: SiteConfig;
}

const VALID_SORTS = new Set<SortOption>(['default', 'price-asc', 'price-desc', 'moq-asc', 'name-asc']);
const countFmt = new Intl.NumberFormat('en-IN');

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
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [sort, setSort] = useState<SortOption>('default');
  const [viewMode, setViewMode] = useState<'carousel' | 'table'>('carousel');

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
    const urlSort = params.get('sort') as SortOption | null;
    const urlView = params.get('view');
    if (urlQuery) {
      setQuery(urlQuery);
      setSearchExpanded(true);
    }
    if (urlCategory) setActiveCategory(urlCategory);
    if (urlSort && VALID_SORTS.has(urlSort)) setSort(urlSort);
    if (urlView === 'table' || urlView === 'carousel') setViewMode(urlView);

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
        setSearchExpanded(true);
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Keep full filter state reflected in URL query params
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (query.trim()) params.set('q', query.trim());
    else params.delete('q');
    if (activeCategory !== 'all') params.set('category', activeCategory);
    else params.delete('category');
    if (sort !== 'default') params.set('sort', sort);
    else params.delete('sort');
    if (viewMode !== 'carousel') params.set('view', viewMode);
    else params.delete('view');

    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [query, activeCategory, sort, viewMode]);

  const counts = useMemo(() => countByCategory(products, categories), [products, categories]);

  const filteredProducts = useMemo(
    () => filterProducts(products, { query, category: activeCategory, sort }, categories),
    [products, query, activeCategory, sort, categories],
  );

  const hierarchyGroups = useMemo(
    () => groupProductsByHierarchy(filteredProducts, categories),
    [filteredProducts, categories],
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of categories) map.set(cat.slug, cat);
    return map;
  }, [categories]);

  const mainCategories = useMemo(
    () => categories.filter((cat) => !cat.parent),
    [categories],
  );

  const activeMainSlug = useMemo(() => {
    if (activeCategory === 'all') return null;
    const current = categoryMap.get(activeCategory);
    if (!current) return null;
    return current.parent ?? current.slug;
  }, [activeCategory, categoryMap]);

  const activeSubcategories = useMemo(() => {
    if (!activeMainSlug) return [];
    return categories.filter((cat) => cat.parent === activeMainSlug);
  }, [activeMainSlug, categories]);

  const hasActiveFilters = query.trim().length > 0 || activeCategory !== 'all' || sort !== 'default';

  const clearFilters = () => {
    setQuery('');
    setActiveCategory('all');
    setSort('default');
  };

  return (
    <div id="categories" className="scroll-mt-24">
      {/* Search & Filter Toolbar */}
      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Left-anchored Sort + View Mode Controls */}
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {/* Sort */}
            <div className="flex items-center gap-2">
              <label htmlFor="catalog-sort" className="font-mono text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
                Sort
              </label>
              <select
                id="catalog-sort"
                name="sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                className="h-11 rounded-md border border-line bg-canvas px-3 text-sm font-medium text-ink transition-colors duration-150 hover:border-line-strong focus:border-brand focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand"
              >
                <option value="default">By Category</option>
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
              className="inline-flex h-11 rounded-md border border-line bg-canvas p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode('carousel')}
                aria-pressed={viewMode === 'carousel'}
                className={`inline-flex items-center gap-1.5 rounded-sm px-3 text-xs font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
                  viewMode === 'carousel'
                    ? 'border border-line/90 bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <rect x="6" y="3" width="8" height="14" rx="1" />
                  <path strokeLinecap="round" d="M3 5.5v9M17 5.5v9" />
                </svg>
                Deck
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={`inline-flex items-center gap-1.5 rounded-sm px-3 text-xs font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
                  viewMode === 'table'
                    ? 'border border-line/90 bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <path d="M3 4h14v2H3V4Zm0 5h14v2H3V9Zm0 5h14v2H3v-2Z" />
                </svg>
                Rate List
              </button>
            </div>
          </div>

          {/* Expandable Search Control (expands rightward without shifting Sort/Deck/Rate List) */}
          <div className="flex min-w-0 flex-1 items-center">
            <div
              className={`relative flex h-11 items-center overflow-hidden rounded-md border transition-[width,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:border-brand focus-within:bg-surface focus-within:ring-2 focus-within:ring-brand/20 ${
                searchExpanded || query
                  ? 'w-full border-brand bg-surface shadow-xs'
                  : 'w-full border-line bg-canvas hover:border-line-strong sm:w-[152px]'
              }`}
            >
              <button
                type="button"
                aria-expanded={Boolean(searchExpanded || query)}
                aria-controls="catalog-search"
                aria-label={searchExpanded || query ? 'Focus search input' : 'Expand search bar'}
                onClick={() => {
                  setSearchExpanded(true);
                  window.requestAnimationFrame(() => searchInputRef.current?.focus());
                }}
                className="flex h-full shrink-0 items-center gap-2 pl-3.5 pr-2 text-sm font-medium text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path strokeLinecap="round" d="m20 20-3.5-3.5" />
                </svg>
                {!(searchExpanded || query) && (
                  <span className="whitespace-nowrap">Search</span>
                )}
              </button>

              <label htmlFor="catalog-search" className="sr-only">
                Search products by name, SKU, fabric, or category
              </label>
              <input
                ref={searchInputRef}
                id="catalog-search"
                name="q"
                type="search"
                autoComplete="off"
                spellCheck={false}
                value={query}
                tabIndex={searchExpanded || query ? 0 : -1}
                onFocus={() => setSearchExpanded(true)}
                onBlur={() => {
                  if (!query.trim()) setSearchExpanded(false);
                }}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    if (query) {
                      setQuery('');
                    } else {
                      setSearchExpanded(false);
                      searchInputRef.current?.blur();
                    }
                  }
                }}
                placeholder="Search name, SKU (e.g. SW-MN-207), or fabric…"
                className={`h-full min-w-0 flex-1 bg-transparent pr-16 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none transition-opacity duration-200 ${
                  searchExpanded || query ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              />

              {query ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search query"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-ink-muted transition-colors duration-150 hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
                >
                  Clear
                </button>
              ) : searchExpanded ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearchExpanded(false);
                    searchInputRef.current?.blur();
                  }}
                  aria-label="Collapse search bar"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded px-2 py-1 font-mono text-[10px] font-semibold text-ink-subtle transition-colors duration-150 hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
                >
                  ESC
                </button>
              ) : (
                <kbd
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-sm border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-subtle sm:inline-block"
                >
                  /
                </kbd>
              )}
            </div>
          </div>
        </div>

        {/* Main 3 Category Filter Chips: All, Women, Men, Kids */}
        <div
          className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Filter catalog by main category"
        >
          <button
            type="button"
            aria-pressed={activeCategory === 'all'}
            onClick={() => setActiveCategory('all')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-sm border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
              activeCategory === 'all'
                ? 'border-brand bg-brand text-canvas'
                : 'border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink'
            }`}
          >
            All Categories
            <span
              className={`font-mono text-[10px] tabular-nums ${
                activeCategory === 'all' ? 'text-canvas/80' : 'text-ink-subtle'
              }`}
            >
              {countFmt.format(counts.all ?? 0)}
            </span>
          </button>

          {mainCategories.map((cat) => {
            const selected = activeMainSlug === cat.slug;
            const catCount = counts[cat.slug.toLowerCase()] ?? 0;
            return (
              <button
                key={cat.slug}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveCategory(cat.slug)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-sm border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
                  selected
                    ? 'border-brand bg-brand text-canvas'
                    : 'border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink'
                }`}
              >
                {cat.name}
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    selected ? 'text-canvas/80' : 'text-ink-subtle'
                  }`}
                >
                  {countFmt.format(catCount)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Subcategory Filter Chips (shown when Women, Men, or Kids is selected) */}
        {activeMainSlug && activeSubcategories.length > 0 && (
          <div
            className="no-scrollbar mt-2.5 flex items-center gap-2 overflow-x-auto border-t border-line/70 pt-2.5 pb-0.5"
            role="group"
            aria-label={`Filter ${categoryMap.get(activeMainSlug)?.name ?? ''} subcategories`}
          >
            <button
              type="button"
              aria-pressed={activeCategory === activeMainSlug}
              onClick={() => setActiveCategory(activeMainSlug)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
                activeCategory === activeMainSlug
                  ? 'border-ochre bg-ochre text-white'
                  : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
              }`}
            >
              All {categoryMap.get(activeMainSlug)?.name}
            </button>
            {activeSubcategories.map((sub) => {
              const selected = activeCategory === sub.slug;
              const subCount = counts[sub.slug.toLowerCase()] ?? 0;
              return (
                <button
                  key={sub.slug}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveCategory(sub.slug)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
                    selected
                      ? 'border-ochre bg-ochre text-white'
                      : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {sub.name}
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      selected ? 'text-white/80' : 'text-ink-subtle'
                    }`}
                  >
                    {countFmt.format(subCount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Live Status Row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-muted">
          <p aria-live="polite">
            Showing <strong className="font-mono text-ink tabular-nums">{countFmt.format(filteredProducts.length)}</strong> of{' '}
            <strong className="font-mono text-ink tabular-nums">{countFmt.format(products.length)}</strong> wholesale items
            {activeCategory !== 'all' && categoryMap.get(activeCategory)
              ? ` in ${categoryMap.get(activeCategory)?.name}`
              : ''}
            {query.trim() ? ` matching “${query.trim()}”` : ''}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-sm font-semibold text-brand underline underline-offset-4 transition-opacity duration-150 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Results Area */}
      {products.length === 0 ? (
        <div className="mt-10 rounded-lg border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm border border-line bg-surface-muted text-ink-subtle">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-6 w-6" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h10" />
            </svg>
          </div>
          <h2 className="mt-4 font-serif text-3xl font-normal text-ink">
            No products listed yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            New wholesale apparel items are being prepared. Message our desk on WhatsApp for today’s stock and bulk rates.
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="mt-10 rounded-lg border border-line bg-surface px-6 py-14 text-center">
          <h2 className="font-serif text-2xl font-normal text-ink">No matching wholesale items</h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            Try another SKU, fabric, or category, or reset your active filters.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="venom-btn venom-btn-ghost mt-5 inline-flex h-10 items-center rounded-full px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Clear Search &amp; Filters
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* Compact B2B Rate List View */
        <div className="mt-8 overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas font-mono text-[10px] font-semibold tracking-[0.12em] text-ink-subtle uppercase">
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
                    <tr key={product.sku} className="transition-colors duration-150 hover:bg-canvas/70">
                      <td className="px-4 py-3">
                        <a href={href} className="group flex min-w-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                          <div className="h-14 w-11 shrink-0 overflow-hidden rounded-sm border border-line bg-surface-muted">
                            {hasPhoto ? (
                              <img
                                src={product.image}
                                alt={product.name}
                                width="44"
                                height="56"
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <GarmentSilhouette icon={icon} compact />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-display font-semibold text-ink transition-colors duration-150 group-hover:text-brand">
                              {product.name}
                            </div>
                            <div className="truncate text-xs text-ink-muted">
                              {product.packDetails || product.sizes || 'Open for full specifications'}
                            </div>
                          </div>
                        </a>
                      </td>
                      <td translate="no" className="px-4 py-3 font-mono text-xs font-semibold text-ink-muted whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-ink-muted whitespace-nowrap">
                        {cat?.name ?? product.category}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {hasValidMoq(product.moq) ? (
                          <span className="inline-flex rounded-sm border border-moq-border bg-moq-bg px-2 py-0.5 font-mono text-xs font-semibold text-moq-ink tabular-nums">
                            {formatMoq(product.moq, product.moqUnit)}
                          </span>
                        ) : (
                          <span className="text-xs text-ink-subtle">On inquiry</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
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
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={href}
                            className="venom-btn venom-btn-ghost inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
                          >
                            View
                          </a>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="venom-btn venom-btn-whatsapp inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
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
      ) : sort === 'default' && !query.trim() ? (
        /* 3 Main Categories → Separate Grid (DepthCarousel) for Every Subcategory */
        <div className="mt-12 space-y-20">
          {hierarchyGroups.map(({ category, products: mainItems, subcategories }, sectionIdx) => (
            <section key={category.slug} id={category.slug} className="scroll-mt-24">
              <div className="mb-8 flex flex-col justify-between gap-2 border-b-2 border-line-strong pb-4 sm:flex-row sm:items-end">
                <div className="min-w-0">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-ochre uppercase">
                    Category {String(sectionIdx + 1).padStart(2, '0')}
                  </span>
                  <h2 className="mt-1 font-serif text-3xl leading-tight font-normal text-ink sm:text-5xl">
                    {category.name}
                  </h2>
                  {category.description && (
                    <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">{category.description}</p>
                  )}
                </div>
                <span className="inline-flex shrink-0 items-center self-start rounded-sm border border-line bg-surface px-3 py-1 font-mono text-[11px] font-semibold text-ink-muted tabular-nums sm:self-auto">
                  {countFmt.format(subcategories.length)} {subcategories.length === 1 ? 'subcategory' : 'subcategories'}
                  {' · '}
                  {countFmt.format(mainItems.length)} {mainItems.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              <div
                className={
                  subcategories.length === 1
                    ? 'grid grid-cols-1 gap-8'
                    : 'grid grid-cols-1 items-start gap-8 xl:grid-cols-2'
                }
              >
                {subcategories.map(({ category: subCat, products: items }, subIdx) => (
                  <div
                    key={subCat.slug}
                    id={subCat.slug === category.slug ? undefined : subCat.slug}
                    className="flex min-w-0 scroll-mt-24 flex-col"
                  >
                    <div className="mb-4 flex items-end justify-between gap-3 border-b border-line pb-2.5">
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-ochre uppercase">
                          {String(sectionIdx + 1).padStart(2, '0')}.{String(subIdx + 1).padStart(2, '0')}
                        </span>
                        <h3 className="mt-0.5 font-serif text-2xl leading-tight font-normal text-ink sm:text-[26px]">
                          {subCat.name}
                        </h3>
                        {subCat.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{subCat.description}</p>
                        )}
                      </div>
                      <span className="inline-flex shrink-0 items-center rounded-sm border border-line bg-surface px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-muted tabular-nums">
                        {countFmt.format(items.length)} {items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <DepthCarousel
                      products={items}
                      categoryMap={categoryMap}
                      site={site}
                      staticSkus={staticSkus}
                      label={`${subCat.name} carousel`}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* Flat Filtered / Sorted 3D Depth Carousel */
        <div className="mt-8">
          <DepthCarousel
            products={filteredProducts}
            categoryMap={categoryMap}
            site={site}
            staticSkus={staticSkus}
            label="Filtered wholesale catalog carousel"
          />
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
    <article className="catalog-card-cv group flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_12px_28px_-16px_rgba(20,33,56,0.22)]">
      <a
        href={detailHref}
        className="relative block aspect-[4/5] w-full overflow-hidden border-b border-line bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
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

        <span
          translate="no"
          className="absolute top-3 left-3 rounded-sm border border-line bg-surface/96 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-tight text-ink"
        >
          {product.sku}
        </span>
      </a>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex min-w-0 items-center justify-between gap-2 font-mono text-[10px] font-medium tracking-[0.1em] text-ink-subtle uppercase">
          <span className="min-w-0 truncate">{category?.name ?? product.category}</span>
          {product.sizes && (
            <span translate="no" className="shrink-0 text-ink-muted normal-case">
              {product.sizes}
            </span>
          )}
        </div>

        <h3 className="mt-2 font-display text-[15px] leading-snug font-semibold text-ink transition-colors duration-150 group-hover:text-brand">
          <a href={detailHref} className="line-clamp-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            {product.name}
          </a>
        </h3>

        {product.packDetails && (
          <p className="mt-1 line-clamp-1 text-xs text-ink-muted">{product.packDetails}</p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-md border border-line bg-canvas p-2.5">
          <div className="min-w-0">
            <span className="block font-mono text-[10px] font-medium tracking-[0.08em] text-ink-subtle uppercase">
              Rate (INR)
            </span>
            {hasPrice ? (
              <span className="mt-0.5 block truncate font-mono text-[15px] font-semibold text-ink tabular-nums">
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

          <div className="min-w-0 border-l border-line pl-2.5">
            <span className="block font-mono text-[10px] font-medium tracking-[0.08em] text-ink-subtle uppercase">
              MOQ
            </span>
            {hasMoq ? (
              <span className="mt-0.5 inline-flex max-w-full items-center truncate rounded-sm border border-moq-border bg-moq-bg px-1.5 py-0.5 font-mono text-xs font-semibold text-moq-ink tabular-nums">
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
              className="venom-btn venom-btn-whatsapp inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <WhatsAppIcon />
              WhatsApp
            </a>
          ) : (
            <span className="inline-flex h-10 flex-1 items-center justify-center rounded-md bg-surface-muted px-3 text-xs font-medium text-ink-subtle">
              WhatsApp Unavailable
            </span>
          )}
          <a
            href={detailHref}
            className="venom-btn venom-btn-ghost inline-flex h-10 items-center justify-center rounded-full px-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Details
          </a>
        </div>
      </div>
    </article>
  );
}
