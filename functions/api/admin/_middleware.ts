import type { Env, FunctionData } from '../../_lib/types';
import {
  getAuthenticatedSession,
  isAuthorizedAdminEmail,
  isSameOrigin,
  jsonResponse,
} from '../../_lib/security';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const onRequest: PagesFunction<Env, string, FunctionData> = async ({
  request,
  env,
  data,
  next,
}) => {
  if (MUTATING_METHODS.has(request.method) && !isSameOrigin(request)) {
    return jsonResponse(
      { error: 'Cross-origin request blocked.' },
      403,
      { 'Cache-Control': 'no-store' },
    );
  }

  let session;
  try {
    session = await getAuthenticatedSession(env.DB, request);
  } catch {
    return jsonResponse(
      { error: 'Database unavailable. Check D1 binding and schema.' },
      503,
      { 'Cache-Control': 'no-store' },
    );
  }

  if (!session || !isAuthorizedAdminEmail(session.admin.email, env.ADMIN_ALLOWED_EMAIL)) {
    return jsonResponse(
      { error: 'Admin authentication required.' },
      401,
      { 'Cache-Control': 'no-store' },
    );
  }

  data.admin = session.admin;
  data.sessionTokenHash = session.tokenHash;

  const response = await next();
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
