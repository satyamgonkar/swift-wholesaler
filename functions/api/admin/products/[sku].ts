import type { Env, FunctionData } from '../../../_lib/types';
import { mapProductRow, slugifySku, validateProductPayload, type DbProductRow } from '../../../_lib/db';
import { jsonResponse } from '../../../_lib/security';

export const onRequestPut: PagesFunction<Env, 'sku', FunctionData> = async ({
  request,
  params,
  env,
}) => {
  const paramSku = decodeURIComponent(String(params.sku ?? '')).trim();
  const paramSlug = slugifySku(paramSku);
  if (!paramSku) return jsonResponse({ error: 'SKU parameter missing.' }, 400);

  const existing = await env.DB
    .prepare('SELECT sku, slug, image_id FROM products WHERE sku = ? OR slug = ?')
    .bind(paramSku, paramSlug)
    .first<{ sku: string; slug: string; image_id: string | null }>();

  if (!existing) {
    return jsonResponse({ error: 'Product not found.' }, 404);
  }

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

  // Ensure renamed SKU doesn't collide with another product.
  if (p.sku !== existing.sku) {
    const collision = await env.DB
      .prepare('SELECT sku FROM products WHERE (sku = ? OR slug = ?) AND sku != ?')
      .bind(p.sku, p.slug, existing.sku)
      .first<{ sku: string }>();
    if (collision) {
      return jsonResponse({ error: `SKU "${p.sku}" is already used by another product.` }, 409);
    }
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
      `UPDATE products
       SET sku = ?, slug = ?, name = ?, category = ?, moq = ?, moq_unit = ?,
           price_inr = ?, price_unit = ?, image_id = ?, image_path = ?,
           pack_details = ?, fabric = ?, sizes = ?, colors_json = ?,
           dispatch = ?, description = ?, tags_json = ?, updated_at = datetime('now')
       WHERE sku = ?`,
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
      existing.sku,
    )
    .run();

  // Clean up replaced image if no longer referenced by any product.
  if (existing.image_id && existing.image_id !== p.imageId) {
    const stillUsed = await env.DB
      .prepare('SELECT COUNT(*) AS count FROM products WHERE image_id = ?')
      .bind(existing.image_id)
      .first<{ count: number }>();
    if ((stillUsed?.count ?? 0) === 0) {
      await env.DB.prepare('DELETE FROM product_images WHERE id = ?').bind(existing.image_id).run();
    }
  }

  const updated = await env.DB
    .prepare('SELECT * FROM products WHERE sku = ?')
    .bind(p.sku)
    .first<DbProductRow>();

  return jsonResponse({ product: updated ? mapProductRow(updated) : null }, 200);
};

export const onRequestDelete: PagesFunction<Env, 'sku', FunctionData> = async ({ params, env }) => {
  const paramSku = decodeURIComponent(String(params.sku ?? '')).trim();
  const paramSlug = slugifySku(paramSku);
  if (!paramSku) return jsonResponse({ error: 'SKU parameter missing.' }, 400);

  const existing = await env.DB
    .prepare('SELECT sku, image_id FROM products WHERE sku = ? OR slug = ?')
    .bind(paramSku, paramSlug)
    .first<{ sku: string; image_id: string | null }>();

  if (!existing) {
    return jsonResponse({ error: 'Product not found.' }, 404);
  }

  await env.DB.prepare('DELETE FROM products WHERE sku = ?').bind(existing.sku).run();

  if (existing.image_id) {
    const stillUsed = await env.DB
      .prepare('SELECT COUNT(*) AS count FROM products WHERE image_id = ?')
      .bind(existing.image_id)
      .first<{ count: number }>();
    if ((stillUsed?.count ?? 0) === 0) {
      await env.DB.prepare('DELETE FROM product_images WHERE id = ?').bind(existing.image_id).run();
    }
  }

  return jsonResponse({ deleted: true, sku: existing.sku }, 200);
};
