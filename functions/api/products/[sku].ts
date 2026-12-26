import type { Env } from '../../_lib/types';
import { mapProductRow, slugifySku, type DbProductRow } from '../../_lib/db';
import { jsonResponse } from '../../_lib/security';

export const onRequestGet: PagesFunction<Env, 'sku'> = async ({ params, env }) => {
  const paramSku = decodeURIComponent(String(params.sku ?? '')).trim();
  const paramSlug = slugifySku(paramSku);
  if (!paramSku) return jsonResponse({ error: 'SKU is required.' }, 400);

  const row = await env.DB
    .prepare(
      `SELECT sku, slug, name, category, moq, moq_unit, price_inr, price_unit,
              image_id, image_path, pack_details, fabric, sizes, colors_json,
              dispatch, description, tags_json, updated_at
       FROM products
       WHERE sku = ? OR slug = ?`,
    )
    .bind(paramSku, paramSlug)
    .first<DbProductRow>();

  if (!row) {
    return jsonResponse({ error: 'Product not found.' }, 404, { 'Cache-Control': 'no-store' });
  }

  return jsonResponse({ product: mapProductRow(row) }, 200, {
    'Cache-Control': 'public, max-age=15, stale-while-revalidate=60',
  });
};
