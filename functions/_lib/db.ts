export interface DbCategoryRow {
  slug: string;
  name: string;
  description: string;
  icon: string;
  parent: string | null;
  sort_order: number;
}

export interface DbProductRow {
  sku: string;
  slug: string;
  name: string;
  category: string;
  moq: number | null;
  moq_unit: string;
  price_inr: number | null;
  price_unit: string;
  image_id: string | null;
  image_path: string;
  pack_details: string;
  fabric: string;
  sizes: string;
  colors_json: string;
  dispatch: string;
  description: string;
  tags_json: string;
  updated_at: string;
}

export interface DbSiteRow {
  brand_name: string;
  legal_name: string;
  tagline: string;
  description: string;
  site_url: string;
  whatsapp_number: string;
  phone_display: string;
  email: string;
  city: string;
  address: string;
  business_hours: string;
  gstin: string;
  currency: string;
}

function safeParseStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  } catch {
    return [];
  }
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

export function mapCategoryRow(row: DbCategoryRow) {
  return {
    slug: row.slug,
    name: row.name,
    description: row.description,
    icon: row.icon || 'garment',
    parent: row.parent ?? null,
  };
}

export function mapProductRow(row: DbProductRow) {
  return {
    sku: row.sku,
    name: row.name,
    category: row.category,
    moq: typeof row.moq === 'number' && row.moq > 0 ? row.moq : null,
    moqUnit: row.moq_unit || 'pcs',
    priceInr: typeof row.price_inr === 'number' && row.price_inr > 0 ? row.price_inr : null,
    priceUnit: row.price_unit || 'pc',
    image: row.image_id ? `/api/images/${row.image_id}` : row.image_path || '',
    imageId: row.image_id || null,
    packDetails: row.pack_details || '',
    fabric: row.fabric || '',
    sizes: row.sizes || '',
    colors: safeParseStringArray(row.colors_json),
    dispatch: row.dispatch || '',
    description: row.description || '',
    tags: safeParseStringArray(row.tags_json),
    updatedAt: row.updated_at,
  };
}

export function mapSiteRow(row: DbSiteRow) {
  return {
    brandName: row.brand_name,
    legalName: row.legal_name,
    tagline: row.tagline,
    description: row.description,
    siteUrl: row.site_url,
    whatsappNumber: row.whatsapp_number,
    phoneDisplay: row.phone_display,
    email: row.email,
    city: row.city,
    address: row.address,
    businessHours: row.business_hours,
    gstin: row.gstin,
    currency: 'INR' as const,
  };
}

export async function fetchPublicCatalog(db: D1Database) {
  const [catRes, prodRes, siteRow] = await Promise.all([
    db.prepare('SELECT slug, name, description, icon, parent, sort_order FROM categories ORDER BY sort_order ASC, name ASC').all<DbCategoryRow>(),
    db.prepare(
      `SELECT sku, slug, name, category, moq, moq_unit, price_inr, price_unit,
              image_id, image_path, pack_details, fabric, sizes, colors_json,
              dispatch, description, tags_json, updated_at
       FROM products
       ORDER BY updated_at DESC, sku ASC`,
    ).all<DbProductRow>(),
    db.prepare(
      `SELECT brand_name, legal_name, tagline, description, site_url,
              whatsapp_number, phone_display, email, city, address,
              business_hours, gstin, currency
       FROM site_settings WHERE id = 1`,
    ).first<DbSiteRow>(),
  ]);

  return {
    categories: (catRes.results ?? []).map(mapCategoryRow),
    products: (prodRes.results ?? []).map(mapProductRow),
    site: siteRow ? mapSiteRow(siteRow) : null,
  };
}

export interface ValidatedProductInput {
  sku: string;
  slug: string;
  name: string;
  category: string;
  moq: number | null;
  moqUnit: string;
  priceInr: number | null;
  priceUnit: string;
  imageId: string | null;
  imagePath: string;
  packDetails: string;
  fabric: string;
  sizes: string;
  colors: string[];
  dispatch: string;
  description: string;
  tags: string[];
}

export function validateProductPayload(
  raw: unknown,
): { ok: true; value: ValidatedProductInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid JSON payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const sku = typeof obj.sku === 'string' ? obj.sku.trim().slice(0, 64) : '';
  const slug = slugifySku(sku);
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 140) : '';
  const category = typeof obj.category === 'string' ? obj.category.trim().toLowerCase().slice(0, 64) : '';

  if (!sku || !slug) return { ok: false, error: 'A valid SKU code is required.' };
  if (!name) return { ok: false, error: 'Product name is required.' };
  if (!category) return { ok: false, error: 'Category is required.' };

  let moq: number | null = null;
  if (obj.moq !== null && obj.moq !== undefined && obj.moq !== '') {
    const num = Number(obj.moq);
    if (!Number.isFinite(num) || num <= 0 || num > 1_000_000) {
      return { ok: false, error: 'MOQ must be a positive whole number.' };
    }
    moq = Math.floor(num);
  }

  let priceInr: number | null = null;
  if (obj.priceInr !== null && obj.priceInr !== undefined && obj.priceInr !== '') {
    const num = Number(obj.priceInr);
    if (!Number.isFinite(num) || num <= 0 || num > 10_000_000) {
      return { ok: false, error: 'Price (INR) must be a positive number.' };
    }
    priceInr = Math.round(num * 100) / 100;
  }

  const moqUnit =
    typeof obj.moqUnit === 'string' && obj.moqUnit.trim() ? obj.moqUnit.trim().slice(0, 20) : 'pcs';
  const priceUnit =
    typeof obj.priceUnit === 'string' && obj.priceUnit.trim() ? obj.priceUnit.trim().slice(0, 20) : 'pc';

  const imageId =
    typeof obj.imageId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(obj.imageId.trim())
      ? obj.imageId.trim()
      : null;

  const rawPath = typeof obj.imagePath === 'string' ? obj.imagePath.trim() : '';
  const imagePath =
    !imageId && /^\/images\/[a-zA-Z0-9._-]+$/.test(rawPath) && !rawPath.includes('..')
      ? rawPath
      : '';

  const str = (key: string, max: number) =>
    typeof obj[key] === 'string' ? (obj[key] as string).trim().slice(0, max) : '';

  const arr = (key: string, maxItems: number) =>
    Array.isArray(obj[key])
      ? (obj[key] as unknown[])
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .slice(0, maxItems)
          .map((v) => v.trim().slice(0, 40))
      : [];

  return {
    ok: true,
    value: {
      sku,
      slug,
      name,
      category,
      moq,
      moqUnit,
      priceInr,
      priceUnit,
      imageId,
      imagePath,
      packDetails: str('packDetails', 160),
      fabric: str('fabric', 120),
      sizes: str('sizes', 80),
      colors: arr('colors', 20),
      dispatch: str('dispatch', 120),
      description: str('description', 1000),
      tags: arr('tags', 20),
    },
  };
}
