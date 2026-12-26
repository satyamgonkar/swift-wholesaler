import type { Env, FunctionData } from '../../_lib/types';
import { slugifyCategory } from '../../_lib/db';
import { jsonResponse } from '../../_lib/security';

export const onRequestPost: PagesFunction<Env, string, FunctionData> = async ({ request, env }) => {
  let body: { name?: unknown; description?: unknown; icon?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 200) : '';
  const allowedIcons = new Set(['tshirt', 'shirt', 'trouser', 'hoodie', 'kurta', 'garment']);
  const icon =
    typeof body.icon === 'string' && allowedIcons.has(body.icon) ? body.icon : 'garment';

  const slug = slugifyCategory(name);
  if (!name || !slug) {
    return jsonResponse({ error: 'Category name is required.' }, 400);
  }

  const existing = await env.DB
    .prepare('SELECT slug, name, description, icon FROM categories WHERE slug = ?')
    .bind(slug)
    .first<{ slug: string; name: string; description: string; icon: string }>();

  if (existing) {
    return jsonResponse({ category: existing }, 200);
  }

  const maxOrder = await env.DB
    .prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories')
    .first<{ m: number }>();

  await env.DB
    .prepare(
      'INSERT INTO categories (slug, name, description, icon, sort_order) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(slug, name, description, icon, (maxOrder?.m ?? 0) + 1)
    .run();

  return jsonResponse(
    { category: { slug, name, description, icon } },
    201,
  );
};
