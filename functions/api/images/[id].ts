import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env, 'id'> = async ({ request, params, env }) => {
  const id = String(params.id ?? '').trim();
  if (!/^img_[a-zA-Z0-9]{16,64}$/.test(id)) {
    return new Response('Not found', { status: 404 });
  }

  const row = await env.DB
    .prepare('SELECT mime_type, data, etag FROM product_images WHERE id = ?')
    .bind(id)
    .first<{ mime_type: string; data: ArrayBuffer | number[]; etag: string }>();

  if (!row) {
    return new Response('Not found', { status: 404 });
  }

  const ifNoneMatch = request.headers.get('If-None-Match');
  if (ifNoneMatch && ifNoneMatch === row.etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: row.etag,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  const bytes = row.data instanceof ArrayBuffer ? row.data : new Uint8Array(row.data).buffer;

  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': row.mime_type,
      'Content-Length': String(bytes.byteLength),
      ETag: row.etag,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
