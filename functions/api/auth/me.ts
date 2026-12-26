import type { Env } from '../../_lib/types';
import { getAuthenticatedSession, jsonResponse } from '../../_lib/security';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const [session, adminCountRow] = await Promise.all([
      getAuthenticatedSession(env.DB, request),
      env.DB.prepare('SELECT COUNT(*) AS count FROM admins').first<{ count: number }>(),
    ]);

    const setupRequired = (adminCountRow?.count ?? 0) === 0;
    const setupEnabled = setupRequired && Boolean(env.ADMIN_SETUP_KEY?.trim());

    if (!session) {
      return jsonResponse(
        { authenticated: false, setupRequired, setupEnabled },
        200,
        { 'Cache-Control': 'no-store' },
      );
    }

    return jsonResponse(
      {
        authenticated: true,
        admin: { email: session.admin.email, role: session.admin.role },
        setupRequired: false,
        setupEnabled: false,
      },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch {
    return jsonResponse(
      { error: 'Database unavailable. Initialize D1 schema (db/schema.sql) first.' },
      503,
      { 'Cache-Control': 'no-store' },
    );
  }
};
