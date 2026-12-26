import type { Env } from '../../_lib/types';
import {
  buildClearSessionCookie,
  isSameOrigin,
  jsonResponse,
  parseCookie,
  SESSION_COOKIE_NAME,
  sha256Hex,
} from '../../_lib/security';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: 'Cross-origin request blocked.' }, 403);
  }

  const rawToken = parseCookie(request.headers.get('Cookie'), SESSION_COOKIE_NAME);
  if (rawToken) {
    const tokenHash = await sha256Hex(rawToken);
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  }

  return jsonResponse(
    { authenticated: false },
    200,
    {
      'Set-Cookie': buildClearSessionCookie(request),
      'Cache-Control': 'no-store',
    },
  );
};
