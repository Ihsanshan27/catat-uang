import { errorJson, parseCookies } from './http';
import type { AuthUser, Env } from './types';

export const SESSION_COOKIE_NAME = 'catatuang_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 hari
const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPassword(password: string, saltHex?: string): Promise<{ hash: string; salt: string }> {
  const saltBytes = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const salt = saltHex ?? bytesToHex(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return { hash: bytesToHex(new Uint8Array(derivedBits)), salt };
}

export async function verifyPassword(password: string, expectedHash: string, saltHex: string): Promise<boolean> {
  const { hash } = await hashPassword(password, saltHex);
  return timingSafeEqual(hash, expectedHash);
}

export function buildSessionCookie(token: string, request: Request, maxAge = SESSION_TTL_SECONDS): string {
  const isHttps = request.url.startsWith('https://');
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(request: Request): string {
  return buildSessionCookie('', request, 0);
}

export async function createSession(env: Env, userId: string): Promise<string> {
  const rawToken = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;

  await env.DB.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(tokenHash, userId, expiresAt)
    .run();

  return rawToken;
}

export async function destroySession(env: Env, request: Request): Promise<void> {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(tokenHash).run();
}

export async function getSessionUser(env: Env, request: Request): Promise<AuthUser | null> {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);

  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, s.expires_at
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.id = ?
     LIMIT 1`
  )
    .bind(tokenHash)
    .first<{ id: string; email: string; name: string; expires_at: number }>();

  if (!row) return null;
  if (row.expires_at <= now) {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(tokenHash).run();
    return null;
  }

  return { id: row.id, email: row.email, name: row.name };
}

export async function requireUser(
  env: Env,
  request: Request
): Promise<{ user: AuthUser; response?: undefined } | { user?: undefined; response: Response }> {
  const user = await getSessionUser(env, request);
  if (!user) {
    return { response: errorJson('Sesi berakhir. Silakan masuk kembali.', 401) };
  }
  return { user };
}

export async function seedDefaultUserData(env: Env, userId: string): Promise<void> {
  const defaultWallets = [
    { name: 'Cash', type: 'cash', color: '#14532D' },
    { name: 'Bank', type: 'bank', color: '#334155' },
    { name: 'E-Wallet', type: 'ewallet', color: '#0F766E' },
  ];

  const defaultCategories = [
    { name: 'Gaji', type: 'income', icon: 'Briefcase', color: '#15803D' },
    { name: 'Bonus & Freelance', type: 'income', icon: 'Coins', color: '#16A34A' },
    { name: 'Lainnya (Masuk)', type: 'income', icon: 'ArrowDownLeft', color: '#0F766E' },
    { name: 'Makan & Minum', type: 'expense', icon: 'Utensils', color: '#B91C1C' },
    { name: 'Transportasi', type: 'expense', icon: 'Car', color: '#C2410C' },
    { name: 'Belanja Harian', type: 'expense', icon: 'ShoppingBag', color: '#9A3412' },
    { name: 'Tagihan & Langganan', type: 'expense', icon: 'Receipt', color: '#475569' },
    { name: 'Kesehatan', type: 'expense', icon: 'HeartPulse', color: '#BE123C' },
    { name: 'Hiburan', type: 'expense', icon: 'Gamepad2', color: '#B45309' },
    { name: 'Lainnya (Keluar)', type: 'expense', icon: 'Tag', color: '#5E5E58' },
  ];

  const stmts: D1PreparedStatement[] = [];
  for (const w of defaultWallets) {
    stmts.push(
      env.DB.prepare(
        'INSERT INTO wallets (id, user_id, name, type, initial_balance, color) VALUES (?, ?, ?, ?, 0, ?)'
      ).bind(crypto.randomUUID(), userId, w.name, w.type, w.color)
    );
  }
  for (const c of defaultCategories) {
    stmts.push(
      env.DB.prepare(
        'INSERT INTO categories (id, user_id, name, type, icon, color) VALUES (?, ?, ?, ?, ?, ?)'
      ).bind(crypto.randomUUID(), userId, c.name, c.type, c.icon, c.color)
    );
  }

  await env.DB.batch(stmts);
}
