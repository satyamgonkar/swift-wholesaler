import type { Env, FunctionData } from '../../_lib/types';
import { mapSiteRow, type DbSiteRow } from '../../_lib/db';
import { jsonResponse } from '../../_lib/security';

export const onRequestPut: PagesFunction<Env, string, FunctionData> = async ({ request, env }) => {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  const rawNum = typeof body.whatsappNumber === 'string' ? body.whatsappNumber.replace(/\D/g, '') : '';
  if (rawNum && (rawNum.length < 8 || rawNum.length > 15)) {
    return jsonResponse(
      { error: 'WhatsApp number must contain 8–15 digits including country code (e.g. 919876543210).' },
      400,
    );
  }

  const str = (key: string, max: number, fallback = '') =>
    typeof body[key] === 'string' ? (body[key] as string).trim().slice(0, max) : fallback;

  const existing = await env.DB
    .prepare('SELECT * FROM site_settings WHERE id = 1')
    .first<DbSiteRow>();

  const next = {
    brandName: str('brandName', 80, existing?.brand_name ?? 'Swift Wholesaler'),
    legalName: str('legalName', 140, existing?.legal_name ?? ''),
    tagline: str('tagline', 220, existing?.tagline ?? ''),
    description: str('description', 320, existing?.description ?? ''),
    siteUrl: str('siteUrl', 200, existing?.site_url ?? ''),
    whatsappNumber: rawNum || existing?.whatsapp_number || '',
    phoneDisplay: str('phoneDisplay', 60, existing?.phone_display ?? ''),
    email: str('email', 160, existing?.email ?? ''),
    city: str('city', 100, existing?.city ?? ''),
    address: str('address', 220, existing?.address ?? ''),
    businessHours: str('businessHours', 120, existing?.business_hours ?? ''),
    gstin: str('gstin', 60, existing?.gstin ?? ''),
  };

  await env.DB
    .prepare(
      `INSERT INTO site_settings (
        id, brand_name, legal_name, tagline, description, site_url,
        whatsapp_number, phone_display, email, city, address,
        business_hours, gstin, currency, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        brand_name = excluded.brand_name,
        legal_name = excluded.legal_name,
        tagline = excluded.tagline,
        description = excluded.description,
        site_url = excluded.site_url,
        whatsapp_number = excluded.whatsapp_number,
        phone_display = excluded.phone_display,
        email = excluded.email,
        city = excluded.city,
        address = excluded.address,
        business_hours = excluded.business_hours,
        gstin = excluded.gstin,
        updated_at = datetime('now')`,
    )
    .bind(
      next.brandName,
      next.legalName,
      next.tagline,
      next.description,
      next.siteUrl,
      next.whatsappNumber,
      next.phoneDisplay,
      next.email,
      next.city,
      next.address,
      next.businessHours,
      next.gstin,
    )
    .run();

  const updated = await env.DB
    .prepare('SELECT * FROM site_settings WHERE id = 1')
    .first<DbSiteRow>();

  return jsonResponse({ site: updated ? mapSiteRow(updated) : null }, 200);
};
