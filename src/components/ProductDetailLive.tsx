import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatInr,
  formatMoq,
  getEstimatedLotValue,
  getProductDetailHref,
  hasValidMoq,
  hasValidPrice,
  isSafeImageSrc,
  normalizeText,
  slugifySku,
} from '@/lib/filter';
import { buildProductWhatsappUrl } from '@/lib/whatsapp';
import { fetchLiveCatalog } from '@/lib/store';
import { GarmentSilhouette, resolveCategoryIcon } from '@/components/GarmentSilhouette';
import type { Category, Product, SiteConfig } from '@/lib/types';

interface Props {
  initialProduct: Product | null;
  initialProducts: Product[];
  initialCategories: Category[];
  initialSite: SiteConfig;
  skuParam?: string;
}

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current" aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.86 9.86 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.21c-.24.68-1.41 1.3-1.94 1.38-.5.07-1.12.1-1.81-.11-.42-.13-.95-.31-1.64-.61-2.88-1.24-4.76-4.15-4.9-4.34-.14-.19-1.17-1.56-1.17-2.98 0-1.41.74-2.1 1-2.39.26-.29.57-.36.76-.36h.55c.17 0 .41-.07.64.49.24.57.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
  </svg>
);

export default function ProductDetailLive({
  initialProduct,
  initialProducts,
  initialCategories,
  initialSite,
  skuParam,
}: Props) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [site, setSite] = useState<SiteConfig>(initialSite);
  const [targetSku, setTargetSku] = useState<string>(skuParam ?? initialProduct?.sku ?? '');
  const [copied, setCopied] = useState(false);
  const [liveLoaded, setLiveLoaded] = useState(false);
  const [fetchDone, setFetchDone] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const staticSkus = useMemo(
    () => new Set(initialProducts.map((p) => slugifySku(p.sku))),
    [initialProducts],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlSku = params.get('sku');
    if (urlSku && !initialProduct) {
      setTargetSku(urlSku);
    }

    let cancelled = false;
    void fetchLiveCatalog().then((live) => {
      if (cancelled) return;
      if (live) {
        setProducts(live.products);
        if (live.categories.length > 0) setCategories(live.categories);
        if (live.site) setSite(live.site);
        setLiveLoaded(true);
      }
      setFetchDone(true);
    });

    return () => {
      cancelled = true;
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, [initialProduct]);

  const product = useMemo(() => {
    const needle = normalizeText(targetSku || initialProduct?.sku || '');
    const slugNeedle = slugifySku(targetSku || initialProduct?.sku || '');
    if (needle) {
      const matched = products.find(
        (p) => normalizeText(p.sku) === needle || slugifySku(p.sku) === slugNeedle,
      );
      if (matched) return matched;
    }
    return liveLoaded ? null : initialProduct;
  }, [products, targetSku, initialProduct, liveLoaded]);

  const category = useMemo(
    () => categories.find((c) => c.slug === product?.category),
    [categories, product],
  );

  const related = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.sku !== product.sku && p.category === product.category)
      .slice(0, 3);
  }, [products, product]);

  const handleCopySku = async () => {
    if (!product || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(product.sku);
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked silently.
    }
  };

  if (!product) {
    if (!fetchDone && !initialProduct) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-ink-muted" aria-live="polite">
          Loading product details…
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <span className="font-mono text-xs font-semibold tracking-[0.14em] text-ochre uppercase">
          Not Found
        </span>
        <h1 className="mt-2 font-serif text-4xl font-normal text-ink">
          Product not available in catalog
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          This wholesale item is no longer available in the active catalog.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <a
            href="/"
            className="inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-canvas transition-colors duration-150 hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Back to Catalog
          </a>
        </div>
      </div>
    );
  }

  const hasPhoto = isSafeImageSrc(product.image);
  const hasPrice = hasValidPrice(product.priceInr);
  const hasMoq = hasValidMoq(product.moq);
  const lotValue = getEstimatedLotValue(product);
  const whatsappUrl = buildProductWhatsappUrl(product, site);
  const icon = category?.icon ?? resolveCategoryIcon(product.category);

  const specs = [
    { label: 'SKU Code', value: product.sku, mono: true, noTranslate: true },
    { label: 'Category', value: category?.name ?? product.category },
    { label: 'Pack Details', value: product.packDetails || 'Confirm on WhatsApp' },
    { label: 'Fabric / Material', value: product.fabric || 'Confirm on WhatsApp' },
    { label: 'Size Range', value: product.sizes || 'Confirm on WhatsApp', noTranslate: Boolean(product.sizes) },
    { label: 'Dispatch Window', value: product.dispatch || 'Confirm on WhatsApp' },
  ];

  return (
    <div className="pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-muted">
        <a href="/" className="transition-colors duration-150 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          Home
        </a>
        <span aria-hidden="true">/</span>
        <a
          href={`/?category=${encodeURIComponent(product.category)}#categories`}
          className="transition-colors duration-150 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {category?.name ?? product.category}
        </a>
        <span aria-hidden="true">/</span>
        <span className="min-w-0 truncate font-medium text-ink">{product.name}</span>
      </nav>

      {/* Main Split */}
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Media Column */}
        <div className="lg:col-span-6">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg border border-line bg-surface-muted">
            {hasPhoto ? (
              <img
                src={product.image}
                alt={product.name}
                width="800"
                height="1000"
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <GarmentSilhouette icon={icon} label="No photo uploaded yet" />
            )}
            <span
              translate="no"
              className="absolute top-4 left-4 rounded-sm border border-line bg-surface/96 px-3 py-1 font-mono text-xs font-semibold text-ink"
            >
              {product.sku}
            </span>
          </div>
        </div>

        {/* Info Column */}
        <div className="flex min-w-0 flex-col lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/?category=${encodeURIComponent(product.category)}#categories`}
              className="rounded-sm border border-line bg-surface px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] text-ochre uppercase transition-colors duration-150 hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {category?.name ?? product.category}
            </a>
            <button
              type="button"
              onClick={handleCopySku}
              className="inline-flex items-center gap-1.5 rounded-sm border border-line bg-canvas px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-muted transition-colors duration-150 hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span translate="no">{copied ? 'SKU Copied' : `Copy SKU: ${product.sku}`}</span>
            </button>
            <span className="sr-only" aria-live="polite">
              {copied ? `Copied ${product.sku} to clipboard` : ''}
            </span>
          </div>

          <h1 className="mt-4 font-serif text-4xl leading-[1.06] font-normal text-ink sm:text-5xl">
            {product.name}
          </h1>

          {product.description && (
            <p className="mt-3.5 text-[15px] leading-relaxed text-ink-muted">
              {product.description}
            </p>
          )}

          {/* Primary B2B Rate & MOQ Ledger Block */}
          <div className="mt-6 rounded-lg border border-line bg-surface p-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="min-w-0">
                <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-ink-subtle uppercase">
                  Wholesale Rate (INR)
                </span>
                {hasPrice ? (
                  <p className="mt-1.5 font-mono text-3xl font-semibold text-ink tabular-nums">
                    {formatInr(product.priceInr)}
                    <span className="ml-1 font-sans text-sm font-normal text-ink-muted">
                      /{product.priceUnit || 'pc'}
                    </span>
                  </p>
                ) : (
                  <p className="mt-1.5 font-serif text-2xl font-normal text-ink-muted">
                    Rate on WhatsApp
                  </p>
                )}
              </div>

              <div className="min-w-0 sm:border-l sm:border-line sm:pl-5">
                <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-ink-subtle uppercase">
                  Minimum Order Qty (MOQ)
                </span>
                {hasMoq ? (
                  <p className="mt-1.5 inline-flex items-center rounded-sm border border-moq-border bg-moq-bg px-3 py-1.5 font-mono text-lg font-semibold text-moq-ink tabular-nums">
                    {formatMoq(product.moq, product.moqUnit)}
                  </p>
                ) : (
                  <p className="mt-1.5 font-serif text-2xl font-normal text-ink-muted">
                    On inquiry
                  </p>
                )}
              </div>
            </div>

            {lotValue !== null && (
              <div className="mt-4 flex items-center justify-between gap-2 rounded-md border border-line bg-canvas px-4 py-2.5 text-sm">
                <span className="text-ink-muted">Estimated MOQ Lot Value</span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {formatInr(lotValue)}
                </span>
              </div>
            )}

            <p className="mt-3 text-xs text-ink-subtle">
              Direct wholesale inquiry only — no online checkout. Confirm GST, size ratio, and transport charges on WhatsApp.
            </p>

            {/* Primary WhatsApp CTA */}
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-whatsapp px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-whatsapp-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <WhatsAppIcon />
                  Order or Enquire on WhatsApp
                </a>
              ) : (
                <span className="inline-flex h-12 flex-1 items-center justify-center rounded-md bg-surface-muted px-6 text-sm font-semibold text-ink-subtle">
                  WhatsApp Unavailable
                </span>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-12 items-center justify-center rounded-md border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:border-line-strong hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand print:hidden"
              >
                Print Spec
              </button>
            </div>
          </div>

          {/* Color Tags */}
          {product.colors && product.colors.length > 0 && (
            <div className="mt-6">
              <h2 className="font-mono text-[10px] font-semibold tracking-[0.14em] text-ink-subtle uppercase">
                Available Colors
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.colors.map((color) => (
                  <span
                    key={color}
                    className="rounded-sm border border-line bg-surface px-3 py-1 text-xs font-medium text-ink"
                  >
                    {color}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Specification Table */}
          <div className="mt-7 overflow-hidden rounded-lg border border-line bg-surface">
            <h2 className="border-b border-line bg-canvas px-4 py-3 font-mono text-[10px] font-semibold tracking-[0.14em] text-ink-subtle uppercase">
              Product Specifications
            </h2>
            <dl className="divide-y divide-line text-sm">
              {specs.map((row) => (
                <div key={row.label} className="grid grid-cols-3 gap-3 px-4 py-3">
                  <dt className="font-medium text-ink-muted">{row.label}</dt>
                  <dd
                    translate={row.noTranslate ? 'no' : undefined}
                    className={`col-span-2 break-words text-ink ${row.mono ? 'font-mono text-xs font-semibold' : 'font-medium'}`}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-line pt-10">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="font-serif text-3xl font-normal text-ink">
              More in {category?.name ?? 'this category'}
            </h2>
            <a
              href={`/?category=${encodeURIComponent(product.category)}#categories`}
              className="shrink-0 text-sm font-semibold text-brand underline underline-offset-4 transition-opacity duration-150 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              View All
            </a>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => {
              const relHref = getProductDetailHref(item, staticSkus);
              const relPhoto = isSafeImageSrc(item.image);
              const relIcon = category?.icon ?? resolveCategoryIcon(item.category);
              return (
                <a
                  key={item.sku}
                  href={relHref}
                  className="group flex min-w-0 items-center gap-4 rounded-lg border border-line bg-surface p-3 transition-[border-color,box-shadow] duration-150 hover:border-line-strong hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-sm border border-line bg-surface-muted">
                    {relPhoto ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        width="64"
                        height="80"
                        className="h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <GarmentSilhouette icon={relIcon} compact />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span translate="no" className="font-mono text-[10px] font-semibold text-ink-subtle">
                      {item.sku}
                    </span>
                    <h3 className="truncate font-display text-sm font-semibold text-ink transition-colors duration-150 group-hover:text-brand">
                      {item.name}
                    </h3>
                    <p className="mt-1 truncate font-mono text-xs text-ink-muted tabular-nums">
                      {hasValidPrice(item.priceInr) ? `${formatInr(item.priceInr)}/${item.priceUnit || 'pc'}` : 'Rate on WhatsApp'}
                      {' · '}
                      {hasValidMoq(item.moq) ? `MOQ ${formatMoq(item.moq, item.moqUnit)}` : 'MOQ inquiry'}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Sticky Mobile WhatsApp CTA with Safe-Area Inset */}
      {whatsappUrl && (
        <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-line bg-surface/96 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden print:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate font-mono text-sm font-semibold text-ink tabular-nums">
                {hasPrice ? `${formatInr(product.priceInr)}/${product.priceUnit || 'pc'}` : 'Rate on WhatsApp'}
              </div>
              <div className="truncate text-[11px] font-medium text-ink-muted">
                {hasMoq ? `MOQ ${formatMoq(product.moq, product.moqUnit)}` : 'MOQ on inquiry'}
              </div>
            </div>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-whatsapp px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-whatsapp-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <WhatsAppIcon />
              WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
