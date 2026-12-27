import type { CategoryIcon } from '@/lib/types';

interface Props {
  icon?: CategoryIcon | string;
  label?: string;
  compact?: boolean;
}

export function resolveCategoryIcon(categorySlug: string): CategoryIcon {
  const s = categorySlug.toLowerCase();
  if (s.includes('tee') || s.includes('t-shirt') || s.includes('tshirt') || s.includes('polo') || s.includes('top')) return 'tshirt';
  if (s.includes('shirt')) return 'shirt';
  if (
    s.includes('denim') ||
    s.includes('jean') ||
    s.includes('trouser') ||
    s.includes('pant') ||
    s.includes('cargo') ||
    s.includes('lower') ||
    s.includes('palazzo') ||
    s.includes('baggy')
  ) return 'trouser';
  if (s.includes('hoodie') || s.includes('fleece') || s.includes('winter') || s.includes('sweat') || s.includes('jacket')) return 'hoodie';
  if (s.includes('kurta') || s.includes('ethnic') || s.includes('dress')) return 'kurta';
  return 'garment';
}

export function GarmentSilhouette({ icon = 'garment', label = 'Photo pending', compact = false }: Props) {
  return (
    <div className="media-placeholder-grid relative flex h-full w-full flex-col items-center justify-center p-5 text-center select-none">
      <div className="pointer-events-none absolute inset-3 rounded-sm border border-dashed border-line-strong/80" />
      <svg
        viewBox="0 0 80 80"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={compact ? 'h-10 w-10 text-ink-subtle/75' : 'h-16 w-16 text-ink-subtle/70'}
        aria-hidden="true"
      >
        {icon === 'tshirt' && (
          <path d="M27 16c3 4 23 4 26 0l13 9-8 12-7-5v33H29V32l-7 5-8-12 13-9Z" />
        )}
        {icon === 'shirt' && (
          <>
            <path d="M30 14l10 8 10-8 13 8-5 40-10-2V30M30 14l-13 8 5 40 10-2V30" />
            <path d="M30 14h20M40 22v42M32 64h16" />
          </>
        )}
        {icon === 'trouser' && (
          <>
            <path d="M24 14h32l4 52H45l-5-31-5 31H20l4-52Z" />
            <path d="M23 23h34M40 14v9" />
          </>
        )}
        {icon === 'hoodie' && (
          <>
            <path d="M28 19c0-6 24-6 24 0l14 10-6 18-7-4v22H27V43l-7 4-6-18 14-10Z" />
            <path d="M30 20c4 5 16 5 20 0M36 24v9M44 24v9M31 49h18l-2 9H33l-2-9Z" />
          </>
        )}
        {icon === 'kurta' && (
          <>
            <path d="M31 15l9 4 9-4 13 10-6 11-6-3v32H30V33l-6 3-6-11 13-10Z" />
            <path d="M40 19v16M30 55v10M50 55v10" />
          </>
        )}
        {icon === 'garment' && (
          <>
            <path d="M40 18a4 4 0 1 1 3 6.6V28l22 14a3 3 0 0 1-1.6 5.5H16.6A3 3 0 0 1 15 42l22-14v-3.4" />
            <path d="M22 48h36v14a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3V48Z" />
          </>
        )}
      </svg>
      {!compact && (
      <span className="mt-3 rounded-sm border border-line bg-surface/94 px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.08em] text-ink-muted uppercase">
        {label}
      </span>
      )}
    </div>
  );
}
