import type { Env } from '../_lib/types';
import { fetchPublicCatalog } from '../_lib/db';
import { jsonResponse } from '../_lib/security';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const catalog = await fetchPublicCatalog(env.DB);
    return jsonResponse(catalog, 200, {
      'Cache-Control': 'public, max-age=15, stale-while-revalidate=60',
    });
  } catch {
    return jsonResponse(
      { error: 'Catalog database unavailable.' },
      503,
      { 'Cache-Control': 'no-store' },
    );
  }
};
