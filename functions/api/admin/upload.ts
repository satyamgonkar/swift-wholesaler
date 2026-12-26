import type { Env, FunctionData } from '../../_lib/types';
import { detectImageMimeFromMagicBytes, jsonResponse, sha256Hex } from '../../_lib/security';

const MAX_IMAGE_BYTES = 1_500_000; // 1.5 MB (safely below D1's 2 MB max row/BLOB limit).

export const onRequestPost: PagesFunction<Env, string, FunctionData> = async ({ request, env }) => {
  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return jsonResponse({ error: 'Upload must use multipart/form-data with a file field.' }, 400);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ error: 'Could not read uploaded form data.' }, 400);
  }

  const entry = formData.get('file');
  if (!entry || typeof entry === 'string') {
    return jsonResponse({ error: 'Missing image file field.' }, 400);
  }

  const file = entry as File;
  if (file.size <= 0) {
    return jsonResponse({ error: 'Uploaded file is empty.' }, 400);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return jsonResponse(
      { error: 'Optimized image exceeds 1.5 MB limit. Please upload a smaller or WebP image.' },
      413,
    );
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const detectedMime = detectImageMimeFromMagicBytes(bytes);
  if (!detectedMime) {
    return jsonResponse(
      { error: 'Unsupported or invalid image file. Only real WebP, PNG, and JPEG files are allowed.' },
      415,
    );
  }

  const imageId = `img_${crypto.randomUUID().replaceAll('-', '')}`;
  const etag = `"${(await sha256Hex(bytes)).slice(0, 24)}"`;

  await env.DB
    .prepare(
      'INSERT INTO product_images (id, mime_type, data, byte_size, etag) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(imageId, detectedMime, buffer, bytes.byteLength, etag)
    .run();

  return jsonResponse(
    {
      imageId,
      url: `/api/images/${imageId}`,
      mimeType: detectedMime,
      byteSize: bytes.byteLength,
    },
    201,
  );
};
