import { slugifySku } from './filter';
import type { Category, Product, SiteConfig } from './types';

export interface CompressedPhotoResult {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  suggestedFilename: string;
}

const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB source image

export function validatePhotoFile(file: Pick<File, 'type' | 'size'>): string | null {
  if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
    return 'Please upload a JPG, PNG, or WebP image.';
  }
  if (file.size <= 0) {
    return 'The selected image file is empty.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Image must be 10 MB or smaller.';
  }
  return null;
}

export async function compressImageToWebpBlob(
  file: File,
  sku: string,
  maxWidth = 800,
  maxHeight = 1000,
  quality = 0.82,
): Promise<CompressedPhotoResult> {
  const validationError = validatePhotoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the uploaded image.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser canvas is unavailable for image optimization.');

    ctx.fillStyle = '#F3F1EC';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const toBlob = (type: string, q: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, q));

    let mimeType = 'image/webp';
    let blob = await toBlob('image/webp', quality);
    if (!blob || blob.type !== 'image/webp') {
      mimeType = 'image/jpeg';
      blob = await toBlob('image/jpeg', quality);
    }
    if (!blob) {
      throw new Error('Could not compress image.');
    }

    const extension = mimeType === 'image/webp' ? 'webp' : 'jpg';
    const safeSku = slugifySku(sku) || 'product';
    const previewUrl = URL.createObjectURL(blob);

    return {
      blob,
      previewUrl,
      width,
      height,
      sizeBytes: blob.size,
      mimeType,
      suggestedFilename: `${safeSku}.${extension}`,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function fetchLiveCatalog(): Promise<{
  products: Product[];
  categories: Category[];
  site: SiteConfig | null;
} | null> {
  try {
    const res = await fetch('/api/catalog', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      products?: Product[];
      categories?: Category[];
      site?: SiteConfig | null;
    };
    if (!Array.isArray(data.products) || !Array.isArray(data.categories)) return null;
    return {
      products: data.products,
      categories: data.categories,
      site: data.site ?? null,
    };
  } catch {
    return null;
  }
}
