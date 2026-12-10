import type { Env } from '../env';
import { HttpError, clientIp } from './http';
import { randomToken, sha256Hex, timingSafeEqualStr } from './crypto';

export const SESSION_COOKIE = 'sw_session';
const SESSION_DAYS = 7;

export interface AdminSession { adminId: number; email: string; name: string; csrf: string; sessionId: string }

export function parseCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.get('Cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function sessionCookie(req: Request, value: string, maxAge: number): string {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export async function createSession(env: Env, adminId: number): Promise<{ token: string; csrf: string }> {
  const token = randomToken(32);
  const csrf = randomToken(24);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  await env.DB.prepare('INSERT INTO sessions (id, admin_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(token), adminId, csrf, expires).run();
  // Opportunistic cleanup of expired sessions.
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(new Date().toISOString()).run();
  return { token, csrf };
}

export async function getSession(req: Request, env: Env): Promise<AdminSession | null> {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const id = await sha256Hex(token);
  const row = await env.DB.prepare(
    'SELECT s.id, s.csrf_token, s.expires_at, a.id AS admin_id, a.email, a.name FROM sessions s JOIN admins a ON a.id = s.admin_id WHERE s.id = ?',
  ).bind(id).first<{ id: string; csrf_token: string; expires_at: string; admin_id: number; email: string; name: string }>();
  if (!row) return null;
  if (row.expires_at < new Date().toISOString()) {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(id).run();
    return null;
  }
  return { adminId: row.admin_id, email: row.email, name: row.name, csrf: row.csrf_token, sessionId: row.id };
}

/** Same-origin check for state-changing requests (defence in depth alongside the CSRF token). */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get('Origin');
  const self = new URL(req.url).origin;
  if (origin && origin !== self) throw new HttpError(403, 'Cross-origin request blocked');
  const site = req.headers.get('Sec-Fetch-Site');
  if (site && !['same-origin', 'none'].includes(site)) throw new HttpError(403, 'Cross-site request blocked');
}

export async function requireAdmin(req: Request, env: Env): Promise<AdminSession> {
  const s = await getSession(req, env);
  if (!s) throw new HttpError(401, 'Authentication required');
  if (!['GET', 'HEAD'].includes(req.method)) {
    assertSameOrigin(req);
    const header = req.headers.get('X-CSRF-Token') || '';
    if (!header || !timingSafeEqualStr(header, s.csrf)) throw new HttpError(403, 'Invalid or missing CSRF token');
  }
  return s;
}

// ---------- rate limiting (D1-backed, privacy-conscious: IPs are salted+hashed) ----------
export async function ipKey(req: Request, env: Env, prefix: string): Promise<string> {
  const salt = env.IP_HASH_SALT || 'scientific-world-default-salt';
  return `${prefix}:${(await sha256Hex(salt + '|' + clientIp(req))).slice(0, 32)}`;
}

export async function countRecent(env: Env, key: string, minutes: number): Promise<number> {
  const since = new Date(Date.now() - minutes * 60_000).toISOString();
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM rate_limit_events WHERE key = ? AND created_at >= ?').bind(key, since).first<{ n: number }>();
  return r?.n ?? 0;
}

export async function recordEvent(env: Env, key: string) {
  await env.DB.prepare('INSERT INTO rate_limit_events (key) VALUES (?)').bind(key).run();
  if (Math.random() < 0.05) {
    await env.DB.prepare('DELETE FROM rate_limit_events WHERE created_at < ?').bind(new Date(Date.now() - 2 * 86400_000).toISOString()).run();
  }
}
