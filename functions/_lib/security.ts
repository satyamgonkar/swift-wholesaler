import type { AuthenticatedAdmin } from './types';

export const SESSION_COOKIE_NAME = 'sw_admin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const DEFAULT_ALLOWED_ADMIN_EMAIL = 'alijulfikar40@gmail.com';
const PBKDF2_ITERATIONS = 100_000;
const RATE_LIMIT_MAX_FAILURES = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 min

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const enc = new TextEncoder();
  return timingSafeEqualBytes(enc.encode(a), enc.encode(b));
}

export function isAuthorizedAdminEmail(email: string, configuredAllowed?: string): boolean {
  const allowed = (configuredAllowed?.trim() || DEFAULT_ALLOWED_ADMIN_EMAIL).toLowerCase();
  const normalized = email.trim().toLowerCase();
  if (!normalized || !allowed) return false;
  return timingSafeEqualString(normalized, allowed);
}

export async function sha256Hex(input: string | ArrayBuffer | Uint8Array): Promise<string> {
  const data =
    typeof input === 'string'
      ? new TextEncoder().encode(input)
      : input instanceof Uint8Array
        ? input
        : new Uint8Array(input);
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return toHex(new Uint8Array(digest));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      key,
      256,
    ),
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(derived)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 100_000) return false;
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);
  if (!salt || !expected || salt.length < 8 || expected.length !== 32) return false;

  const saltCopy = new Uint8Array(salt.byteLength);
  saltCopy.set(salt);

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltCopy.buffer, iterations, hash: 'SHA-256' },
      key,
      256,
    ),
  );
  return timingSafeEqualBytes(derived, expected);
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  const entries = header.split(';');
  for (const entry of entries) {
    const idx = entry.indexOf('=');
    if (idx === -1) continue;
    const key = entry.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(entry.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookie(
  request: Request,
  token: string,
  maxAgeSeconds = SESSION_TTL_SECONDS,
): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(request: Request): string {
  return buildSessionCookie(request, '', 0);
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // Non-browser curl/server clients send no Origin; cookies are SameSite=Lax.
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export async function getAuthenticatedSession(
  db: D1Database,
  request: Request,
): Promise<{ admin: AuthenticatedAdmin; tokenHash: string } | null> {
  const rawToken = parseCookie(request.headers.get('Cookie'), SESSION_COOKIE_NAME);
  if (!rawToken || rawToken.length < 20) return null;

  const tokenHash = await sha256Hex(rawToken);
  const now = Date.now();

  const row = await db
    .prepare(
      `SELECT a.id, a.email, a.role, s.expires_at
       FROM sessions s
       INNER JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .bind(tokenHash, now)
    .first<{ id: string; email: string; role: string; expires_at: number }>();

  if (!row || row.role !== 'admin') return null;

  return {
    admin: { id: row.id, email: row.email, role: 'admin' },
    tokenHash,
  };
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'local'
  );
}

export async function checkLoginRateLimit(
  db: D1Database,
  email: string,
  ip: string,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const key = await sha256Hex(`${email.toLowerCase()}|${ip}`);
  const now = Date.now();
  const row = await db
    .prepare('SELECT failed_count, window_start, blocked_until FROM login_attempts WHERE attempt_key = ?')
    .bind(key)
    .first<{ failed_count: number; window_start: number; blocked_until: number }>();

  if (!row) return { allowed: true, retryAfterSeconds: 0 };
  if (row.blocked_until > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((row.blocked_until - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function recordFailedLogin(db: D1Database, email: string, ip: string): Promise<void> {
  const key = await sha256Hex(`${email.toLowerCase()}|${ip}`);
  const now = Date.now();
  const row = await db
    .prepare('SELECT failed_count, window_start FROM login_attempts WHERE attempt_key = ?')
    .bind(key)
    .first<{ failed_count: number; window_start: number }>();

  let nextCount = 1;
  let windowStart = now;
  if (row && now - row.window_start < RATE_LIMIT_WINDOW_MS) {
    nextCount = row.failed_count + 1;
    windowStart = row.window_start;
  }

  const blockedUntil = nextCount >= RATE_LIMIT_MAX_FAILURES ? now + RATE_LIMIT_WINDOW_MS : 0;
  await db
    .prepare(
      `INSERT INTO login_attempts (attempt_key, failed_count, window_start, blocked_until)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(attempt_key) DO UPDATE SET
         failed_count = excluded.failed_count,
         window_start = excluded.window_start,
         blocked_until = excluded.blocked_until`,
    )
    .bind(key, nextCount, windowStart, blockedUntil)
    .run();
}

export async function clearLoginAttempts(db: D1Database, email: string, ip: string): Promise<void> {
  const key = await sha256Hex(`${email.toLowerCase()}|${ip}`);
  await db.prepare('DELETE FROM login_attempts WHERE attempt_key = ?').bind(key).run();
}

export function detectImageMimeFromMagicBytes(
  bytes: Uint8Array,
): 'image/webp' | 'image/png' | 'image/jpeg' | null {
  if (bytes.length < 12) return null;

  // WebP: "RIFF" ???? "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  return null;
}
