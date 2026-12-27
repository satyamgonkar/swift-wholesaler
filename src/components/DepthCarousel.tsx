import { useEffect, useRef, useState } from 'react';
import {
  formatInr,
  formatMoq,
  getProductDetailHref,
  hasValidMoq,
  hasValidPrice,
  isSafeImageSrc,
} from '@/lib/filter';
import { buildProductWhatsappUrl } from '@/lib/whatsapp';
import { GarmentSilhouette, resolveCategoryIcon } from '@/components/GarmentSilhouette';
import type { Category, Product, SiteConfig } from '@/lib/types';

interface Props {
  products: Product[];
  categoryMap: Map<string, Category>;
  site: SiteConfig;
  staticSkus: Set<string>;
  label?: string;
}

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.86 9.86 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.21c-.24.68-1.41 1.3-1.94 1.38-.5.07-1.12.1-1.81-.11-.42-.13-.95-.31-1.64-.61-2.88-1.24-4.76-4.15-4.9-4.34-.14-.19-1.17-1.56-1.17-2.98 0-1.41.74-2.1 1-2.39.26-.29.57-.36.76-.36h.55c.17 0 .41-.07.64.49.24.57.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
  </svg>
);

function getSignedOffset(index: number, activeIndex: number, total: number): number {
  let diff = index - activeIndex;
  if (total >= 3) {
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
  }
  return diff;
}

export default function DepthCarousel({
  products,
  categoryMap,
  site,
  staticSkus,
  label = 'Wholesale items',
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const pointerStartX = useRef<number | null>(null);

  const count = products.length;

  useEffect(() => {
    if (activeIndex >= count) setActiveIndex(0);
  }, [count, activeIndex]);

  if (count === 0) return null;

  const goPrev = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const goNext = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null || count <= 1) return;
    const dx = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (dx <= -48) goNext();
    else if (dx >= 48) goPrev();
  };

  const activeProduct = products[activeIndex] ?? products[0];

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="relative rounded-xl border border-line bg-surface-muted/45 px-3 py-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:px-6 sm:py-8"
    >
      {/* Left Arrow */}
      {count > 1 && (
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous item"
          className="absolute top-1/2 left-2 z-40 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md border border-line-strong bg-surface text-ink shadow-sm transition-[background-color,border-color,transform] duration-150 hover:scale-105 hover:border-brand hover:bg-brand hover:text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:left-4 sm:h-11 sm:w-11"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      )}

      {/* Right Arrow */}
      {count > 1 && (
        <button
          type="button"
          onClick={goNext}
          aria-label="Next item"
          className="absolute top-1/2 right-2 z-40 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md border border-line-strong bg-surface text-ink shadow-sm transition-[background-color,border-color,transform] duration-150 hover:scale-105 hover:border-brand hover:bg-brand hover:text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:right-4 sm:h-11 sm:w-11"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      )}

      {/* 3D Depth Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerStartX.current = null;
        }}
        className="depth-stage relative mx-auto h-[538px] w-full overflow-x-clip select-none sm:h-[548px]"
      >
        {products.map((product, idx) => {
          const offset = getSignedOffset(idx, activeIndex, count);
          const abs = Math.abs(offset);
          const isActive = offset === 0;
          const isVisible = abs <= 2;

          let transform = 'translateX(-50%) translateZ(-300px) scale(0.62)';
          let opacity = 0;
          let zIndex = 0;

          if (isActive) {
            transform = 'translateX(-50%) translateZ(0px) scale(1) rotateY(0deg)';
            opacity = 1;
            zIndex = 30;
          } else if (abs === 1) {
            const dir = offset > 0 ? 1 : -1;
            transform = `translateX(calc(-50% + ${dir * 66}%)) translateZ(-140px) scale(0.84) rotateY(${-dir * 14}deg)`;
            opacity = 0.6;
            zIndex = 20;
          } else if (abs === 2) {
            const dir = offset > 0 ? 1 : -1;
            transform = `translateX(calc(-50% + ${dir * 108}%)) translateZ(-260px) scale(0.70) rotateY(${-dir * 20}deg)`;
            opacity = 0.28;
            zIndex = 10;
          }

          const category = categoryMap.get(product.category);
          const detailHref = getProductDetailHref(product, staticSkus);
          const whatsappUrl = buildProductWhatsappUrl(product, site);
          const hasPhoto = isSafeImageSrc(product.image);
          const hasPrice = hasValidPrice(product.priceInr);
          const hasMoq = hasValidMoq(product.moq);
          const icon = category?.icon ?? resolveCategoryIcon(product.category);

          return (
            <div
              key={product.sku}
              className="depth-card-slot"
              style={{
                transform,
                opacity,
                zIndex,
                pointerEvents: isVisible ? 'auto' : 'none',
              }}
              aria-hidden={!isActive}
            >
              <article
                className={`relative flex flex-col overflow-hidden rounded-lg border bg-surface transition-[border-color,box-shadow] duration-300 ${
                  isActive
                    ? 'border-line-strong shadow-[0_24px_48px_-20px_rgba(20,33,56,0.34)]'
                    : 'border-line shadow-[0_10px_24px_-16px_rgba(20,33,56,0.22)]'
                }`}
              >
                {/* Invisible click-to-focus button covering side depth cards */}
                {!isActive && isVisible && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Bring ${product.name} to front`}
                    onClick={() => setActiveIndex(idx)}
                    className="absolute inset-0 z-20 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
                  />
                )}

                <a
                  href={detailHref}
                  tabIndex={isActive ? 0 : -1}
                  className="relative block aspect-[4/3.65] w-full overflow-hidden border-b border-line bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
                >
                  {hasPhoto ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      width="640"
                      height="584"
                      loading={isActive ? 'eager' : 'lazy'}
                      decoding="async"
                      draggable={false}
                      className="h-full w-full object-cover"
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

                  <h3 className="mt-1.5 font-display text-[15px] leading-snug font-semibold text-ink">
                    <a
                      href={detailHref}
                      tabIndex={isActive ? 0 : -1}
                      className="line-clamp-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      {product.name}
                    </a>
                  </h3>

                  {product.packDetails && (
                    <p className="mt-1 line-clamp-1 text-xs text-ink-muted">{product.packDetails}</p>
                  )}

                  <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-md border border-line bg-canvas p-2.5">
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

                  <div className="mt-3 flex items-center gap-2">
                    {whatsappUrl ? (
                      <a
                        href={whatsappUrl}
                        tabIndex={isActive ? 0 : -1}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-whatsapp px-3 text-xs font-semibold text-white transition-colors duration-150 hover:bg-whatsapp-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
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
                      tabIndex={isActive ? 0 : -1}
                      className="inline-flex h-10 items-center justify-center rounded-md border border-line bg-surface px-3 text-xs font-semibold text-ink transition-[border-color,background-color] duration-150 hover:border-line-strong hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      Details
                    </a>
                  </div>
                </div>
              </article>
            </div>
          );
        })}
      </div>

      {/* Pagination Bar */}
      {count > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
          <span className="font-mono text-[11px] font-semibold text-ink-muted tabular-nums" aria-live="polite">
            {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            <span className="sr-only"> — {activeProduct.name}</span>
          </span>

          <div className="flex items-center gap-1.5" role="group" aria-label="Select carousel item">
            {products.map((product, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={product.sku}
                  type="button"
                  aria-label={`Show item ${idx + 1}: ${product.name}`}
                  aria-pressed={selected}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-[width,background-color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    selected ? 'w-7 bg-brand' : 'w-2 bg-line-strong hover:bg-ochre'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
