export interface Env {
  DB: D1Database;
  /** Optional one-time bootstrap secret for POST /api/auth/setup when 0 admins exist. */
  ADMIN_SETUP_KEY?: string;
  /** Optional override for the sole authorized admin email (defaults to alijulfikar40@gmail.com). */
  ADMIN_ALLOWED_EMAIL?: string;
}

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  role: 'admin';
}

export interface FunctionData extends Record<string, unknown> {
  admin?: AuthenticatedAdmin;
  sessionTokenHash?: string;
}
