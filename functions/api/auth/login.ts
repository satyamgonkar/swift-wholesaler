import type { Env } from '../../_lib/types';
import {
  buildSessionCookie,
  checkLoginRateLimit,
  clearLoginAttempts,
  generateSessionToken,
  getClientIp,
  isAuthorizedAdminEmail,
  isSameOrigin,
  jsonResponse,
  recordFailedLogin,
  SESSION_TTL_SECONDS,
  sha256Hex,
  verifyPassword,
} from '../../_lib/security';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: 'Cross-origin request blocked.' }, 403);
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return jsonResponse({ error: 'Email and password are required.' }, 400);
  }

  const ip = getClientIp(request);
  const limit = await checkLoginRateLimit(env.DB, email, ip);
  if (!limit.allowed) {
    return jsonResponse(
      { error: `Too many failed attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).` },
      429,
      { 'Retry-After': String(limit.retryAfterSeconds), 'Cache-Control': 'no-store' },
    );
  }

  const isAllowedEmail = isAuthorizedAdminEmail(email, env.ADMIN_ALLOWED_EMAIL);
  const admin = isAllowedEmail
    ? await env.DB
        .prepare('SELECT id, email, password_hash, role FROM admins WHERE email = ?')
        .bind(email)
        .first<{ id: string; email: string; password_hash: string; role: string }>()
    : null;

  const isValid =
    isAllowedEmail &&
    admin &&
    admin.role === 'admin' &&
    isAuthorizedAdminEmail(admin.email, env.ADMIN_ALLOWED_EMAIL) &&
    (await verifyPassword(password, admin.password_hash));

  if (!isValid || !admin) {
    await recordFailedLogin(env.DB, email, ip);
    return jsonResponse(
      { error: 'Invalid email or password.' },
      401,
      { 'Cache-Control': 'no-store' },
    );
  }

  await clearLoginAttempts(env.DB, email, ip);

  // Clean up expired sessions opportunistically.
  const now = Date.now();
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run();

  const rawToken = generateSessionToken();
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = now + SESSION_TTL_SECONDS * 1000;
  const userAgent = (request.headers.get('User-Agent') || '').slice(0, 200);

  await env.DB
    .prepare('INSERT INTO sessions (token_hash, admin_id, expires_at, user_agent) VALUES (?, ?, ?, ?)')
    .bind(tokenHash, admin.id, expiresAt, userAgent)
    .run();

  return jsonResponse(
    {
      authenticated: true,
      admin: { id: admin.id, email: admin.email, role: 'admin' },
    },
    200,
    {
      'Set-Cookie': buildSessionCookie(request, rawToken),
      'Cache-Control': 'no-store',
    },
  );
};
