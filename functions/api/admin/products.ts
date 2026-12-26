import type { Env, FunctionData } from '../../_lib/types';
import { fetchPublicCatalog, mapProductRow, validateProductPayload, type DbProductRow } from '../../_lib/db';
import { jsonResponse } from '../../_lib/security';

export const onRequestGet: PagesFunction<Env, string, FunctionData> = async ({ env }) => {
  const catalog = await fetchPublicCatalog(env.DB);
  return jsonResponse(catalog, 200);
};

export const onRequestPost: PagesFunction<Env, string, FunctionData> = async ({ request, env }) => {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  const parsed = validateProductPayload(raw);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, 400);
  }
  const p = parsed.value;

  const existing = await env.DB
    .prepare('SELECT sku FROM products WHERE sku = ? OR slug = ?')
    .bind(p.sku, p.slug)
    .first<{ sku: string }>();

  if (existing) {
    return jsonResponse(
      { error: `SKU "${p.sku}" already exists. Use a unique SKU code.` },
      409,
    );
  }

  if (p.imageId) {
    const imgRow = await env.DB
      .prepare('SELECT id FROM product_images WHERE id = ?')
      .bind(p.imageId)
      .first<{ id: string }>();
    if (!imgRow) {
      return jsonResponse({ error: 'Referenced uploaded image was not found.' }, 400);
    }
  }

  await env.DB
    .prepare(
      `INSERT INTO products (
        sku, slug, name, category, moq, moq_unit, price_inr, price_unit,
        image_id, image_path, pack_details, fabric, sizes, colors_json,
        dispatch, description, tags_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
    )
    .bind(
      p.sku,
      p.slug,
      p.name,
      p.category,
      p.moq,
      p.moqUnit,
      p.priceInr,
      p.priceUnit,
      p.imageId,
      p.imagePath,
      p.packDetails,
      p.fabric,
      p.sizes,
      JSON.stringify(p.colors),
      p.dispatch,
      p.description,
      JSON.stringify(p.tags),
    )
    .run();

  const created = await env.DB
    .prepare('SELECT * FROM products WHERE sku = ?')
    .bind(p.sku)
    .first<DbProductRow>();

  return jsonResponse(
    { product: created ? mapProductRow(created) : null },
    201,
  );
};
