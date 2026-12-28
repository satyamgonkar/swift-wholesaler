import { useEffect, useMemo, useRef, useState } from 'react';
import { getProductDetailHref, isSafeImageSrc, slugifySku } from '@/lib/filter';

export interface HeroGarmentItem {
  sku: string;
  name: string;
  image: string;
  categoryLabel: string;
  fabric?: string;
}

interface Props {
  items: HeroGarmentItem[];
  staticSkus?: string[];
}

function getRingOffset(index: number, activeIndex: number, total: number): number {
  let diff = index - activeIndex;
  if (total >= 3) {
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
  }
  return diff;
}

export default function HeroClothes3D({ items, staticSkus }: Props) {
  const safeItems = useMemo(() => items.filter((item) => isSafeImageSrc(item.image)), [items]);
  const count = safeItems.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  const skuSet = useMemo(
    () => new Set((staticSkus ?? safeItems.map((i) => i.sku)).map((s) => slugifySku(s))),
    [staticSkus, safeItems],
  );

  useEffect(() => {
    if (count <= 1 || paused || hovered) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 2800);
    return () => window.clearInterval(id);
  }, [count, paused, hovered]);

  if (count === 0) return null;

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === ' ' && e.target === e.currentTarget) {
      e.preventDefault();
      setPaused((p) => !p);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 10).toFixed(2)),
      ry: Number((nx * 14).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0 });
  };

  const activeItem = safeItems[activeIndex] ?? safeItems[0];

  return (
    <div
      ref={stageRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="3D surplus garment preview"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerEnter={() => setHovered(true)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className="relative overflow-hidden rounded-xl border border-ink/20 bg-canvas shadow-[0_24px_60px_-34px_rgba(20,33,56,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {/* Subtle architectural grid & circular boutique rack halo */}
      <div className="media-placeholder-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <svg
        viewBox="0 0 460 120"
        className="pointer-events-none absolute top-0 left-0 w-full text-ochre/45"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M-12 72 Q230 -8 472 72"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="4 6"
        />
        <ellipse
          cx="230"
          cy="68"
          rx="168"
          ry="24"
          stroke="currentColor"
          strokeWidth="1"
          opacity="0.55"
        />
      </svg>

      {/* Top micro bar */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-4 pt-3.5 font-mono text-[10px] font-medium tracking-[0.12em] text-ink-subtle uppercase">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-whatsapp" aria-hidden="true" />
          3D Apparel Rack
        </span>
        <span className="tabular-nums">
          {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
        </span>
      </div>

      {/* 3D Orbiting Clothes Stage */}
      <div className="hero-clothes-stage relative mx-auto h-[350px] w-full select-none sm:h-[380px]">
        <div
          className="hero-clothes-rig relative h-full w-full"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          }}
        >
          {/* Pulsing soft ambient floor shadow beneath active garment */}
          <div
            aria-hidden="true"
            className="hero-garment-shadow pointer-events-none absolute bottom-5 left-1/2 h-5 w-44 rounded-full bg-brand/30 blur-md"
          />

          {safeItems.map((item, idx) => {
            const offset = getRingOffset(idx, activeIndex, count);
            const abs = Math.abs(offset);
            const isActive = offset === 0;
            const angleRad = (offset * 2 * Math.PI) / Math.max(count, 1);

            const radiusX = count <= 2 ? 96 : 138;
            const radiusZ = count <= 2 ? 90 : 145;
            const x = Math.round(Math.sin(angleRad) * radiusX);
            const z = Math.round(Math.cos(angleRad) * radiusZ - radiusZ);
            const y = isActive ? -8 : abs === 1 ? 6 : 18;
            const rotY = Math.round(-Math.sin(angleRad) * 26);
            const scale = isActive ? 1 : abs === 1 ? 0.78 : 0.6;
            const opacity = isActive ? 1 : abs === 1 ? 0.74 : 0.34;
            const zIndex = isActive ? 40 : abs === 1 ? 25 : 10;
            const blur = isActive ? 'none' : abs === 1 ? 'blur(0.4px)' : 'blur(1.4px)';

            const href = getProductDetailHref({ sku: item.sku }, skuSet);

            return (
              <div
                key={item.sku}
                className="hero-clothes-slot"
                style={{
                  transform: `translate3d(calc(-50% + ${x}px), calc(-50% + ${y}px), ${z}px) rotateY(${rotY}deg) scale(${scale})`,
                  opacity,
                  zIndex,
                  filter: blur,
                }}
                aria-hidden={!isActive}
              >
                <div
                  className="hero-garment-float"
                  style={{ animationDelay: `${idx * -0.95}s` }}
                >
                  {/* Minimal hanger hook above each floating garment */}
                  <div className="pointer-events-none mx-auto flex w-14 flex-col items-center" aria-hidden="true">
                    <svg viewBox="0 0 56 20" className="h-5 w-14 text-ochre" fill="none">
                      <path
                        d="M28 2.5a3 3 0 1 1 2.2 5V10L50 18.5H6L25.8 10"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  {isActive ? (
                    <a
                      href={href}
                      className="group block overflow-hidden rounded-xl border border-line-strong bg-surface shadow-[0_26px_46px_-22px_rgba(20,33,56,0.5)] transition-[border-color,box-shadow] duration-200 hover:border-ochre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#f3efe7]">
                        <img
                          src={item.image}
                          alt={item.name}
                          width="320"
                          height="400"
                          loading="eager"
                          decoding="async"
                          draggable={false}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        <span className="absolute bottom-2.5 left-2.5 rounded-full border border-line/80 bg-surface/94 px-2.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.08em] text-ink uppercase backdrop-blur-xs">
                          {item.categoryLabel}
                        </span>
                      </div>
                    </a>
                  ) : (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`Inspect ${item.name}`}
                      onClick={() => setActiveIndex(idx)}
                      className="block w-full cursor-pointer overflow-hidden rounded-xl border border-line bg-surface shadow-[0_14px_28px_-18px_rgba(20,33,56,0.34)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <div className="aspect-[4/5] w-full overflow-hidden bg-[#f3efe7]">
                        <img
                          src={item.image}
                          alt={item.name}
                          width="320"
                          height="400"
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Caption + Minimal Pill Controls */}
      <div className="relative z-20 flex items-center justify-between gap-3 border-t border-line bg-surface/94 px-4 py-3 backdrop-blur-xs">
        <div className="min-w-0">
          <p className="truncate font-serif text-xl leading-tight text-ink">
            {activeItem.name}
          </p>
          <p className="mt-0.5 truncate font-mono text-[10px] font-medium tracking-[0.1em] text-ink-subtle uppercase">
            {activeItem.categoryLabel}
            {activeItem.fabric ? ` · ${activeItem.fabric}` : ''}
          </p>
        </div>

        {count > 1 && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous garment"
              className="venom-btn venom-btn-ghost inline-flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              aria-label={paused ? 'Resume 3D rotation' : 'Pause 3D rotation'}
              className="venom-btn venom-btn-toggle inline-flex h-8 items-center rounded-full px-3 font-mono text-[10px] font-semibold uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {paused ? 'Play' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next garment"
              className="venom-btn venom-btn-ghost inline-flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
