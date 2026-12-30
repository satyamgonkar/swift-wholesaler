import type { Env } from '../../_lib/types';
import {
  buildSessionCookie,
  generateSessionToken,
  hashPassword,
  isAuthorizedAdminEmail,
  isSameOrigin,
  jsonResponse,
  SESSION_TTL_SECONDS,
  sha256Hex,
  timingSafeEqualString,
} from '../../_lib/security';

/**
 * One-time admin account bootstrap.
 * Permanently locked (403) once at least 1 admin exists OR when ADMIN_SETUP_KEY is not configured.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: 'Cross-origin request blocked.' }, 403);
  }

  const configuredKey = env.ADMIN_SETUP_KEY?.trim() ?? '';
  if (!configuredKey) {
    return jsonResponse(
      { error: 'First-time web setup is disabled. Create the admin using scripts/hash-password.mjs.' },
      403,
      { 'Cache-Control': 'no-store' },
    );
  }

  const countRow = await env.DB.prepare('SELECT COUNT(*) AS count FROM admins').first<{ count: number }>();
  if ((countRow?.count ?? 0) > 0) {
    return jsonResponse(
      { error: 'Admin account is already configured.' },
      403,
      { 'Cache-Control': 'no-store' },
    );
  }

  let body: { setupKey?: unknown; email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  const suppliedKey = typeof body.setupKey === 'string' ? body.setupKey.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!suppliedKey || !timingSafeEqualString(suppliedKey, configuredKey)) {
    return jsonResponse({ error: 'Invalid setup key.' }, 403, { 'Cache-Control': 'no-store' });
  }
  if (!email.includes('@') || email.length > 160) {
    return jsonResponse({ error: 'Enter a valid admin email.' }, 400);
  }
  if (!isAuthorizedAdminEmail(email, env.ADMIN_ALLOWED_EMAIL)) {
    return jsonResponse(
      { error: 'This email is not authorized for admin access.' },
      403,
      { 'Cache-Control': 'no-store' },
    );
  }
  if (password.length < 10) {
    return jsonResponse({ error: 'Admin password must be at least 10 characters.' }, 400);
  }

  const adminId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);

  await env.DB
    .prepare('INSERT INTO admins (id, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .bind(adminId, email, passwordHash, 'admin')
    .run();

  const rawToken = generateSessionToken();
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const userAgent = (request.headers.get('User-Agent') || '').slice(0, 200);

  await env.DB
    .prepare('INSERT INTO sessions (token_hash, admin_id, expires_at, user_agent) VALUES (?, ?, ?, ?)')
    .bind(tokenHash, adminId, expiresAt, userAgent)
    .run();

  return jsonResponse(
    { authenticated: true, admin: { email, role: 'admin' } },
    201,
    {
      'Set-Cookie': buildSessionCookie(request, rawToken),
      'Cache-Control': 'no-store',
    },
  );
};
