#!/usr/bin/env node
/**
 * Generate a real PBKDF2-SHA256 admin password hash and SQL INSERT statement
 * compatible with Cloudflare D1 + Web Crypto API.
 *
 * Usage:
 *   node scripts/hash-password.mjs admin@yourdomain.com "YourStrongPassword123!"
 */
import { randomBytes, randomUUID, webcrypto } from 'node:crypto';

const [emailArg, passwordArg] = process.argv.slice(2);
if (!emailArg || !passwordArg) {
  console.error('Usage: node scripts/hash-password.mjs <admin-email> <strong-password>');
  process.exit(1);
}

const email = emailArg.trim().toLowerCase();
if (!email.includes('@')) {
  console.error('Error: Please provide a valid email address.');
  process.exit(1);
}
if (passwordArg.length < 10) {
  console.error('Error: Admin password must be at least 10 characters long.');
  process.exit(1);
}

const ITERATIONS = 100_000;
const salt = randomBytes(16);
const keyMaterial = await webcrypto.subtle.importKey(
  'raw',
  new TextEncoder().encode(passwordArg),
  'PBKDF2',
  false,
  ['deriveBits'],
);
const derived = new Uint8Array(
  await webcrypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256,
  ),
);

const toHex = (buf) => Array.from(buf).map((b) => b.toString(16).padStart(2, '0')).join('');
const passwordHash = `pbkdf2_sha256$${ITERATIONS}$${toHex(salt)}$${toHex(derived)}`;
const adminId = randomUUID();
const escapedEmail = email.replaceAll("'", "''");

console.log('\n-- Run against LOCAL D1:');
console.log(
  `npx wrangler d1 execute swift-wholesaler-db --local --command "INSERT INTO admins (id, email, password_hash, role) VALUES ('${adminId}', '${escapedEmail}', '${passwordHash}', 'admin') ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash;"`,
);
console.log('\n-- Run against REMOTE Cloudflare D1 (production):');
console.log(
  `npx wrangler d1 execute swift-wholesaler-db --remote --command "INSERT INTO admins (id, email, password_hash, role) VALUES ('${adminId}', '${escapedEmail}', '${passwordHash}', 'admin') ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash;"`,
);
console.log('');
