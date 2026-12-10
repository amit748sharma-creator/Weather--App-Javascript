export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) { super(message); }
}

export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  // Browsers ignore HSTS on plain-http localhost, so this is safe for local dev.
  'Strict-Transport-Security': 'max-age=31536000',
};

export const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self'; connect-src 'self'; " +
  "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests";

export function withSecurityHeaders(res: Response, html = false): Response {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) r.headers.set(k, v);
  if (html) r.headers.set('Content-Security-Policy', CSP);
  return r;
}

export function json(data: unknown, init: ResponseInit & { cache?: string } = {}): Response {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', init.cache ?? 'no-store');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return json({ error: err.message, details: err.details ?? undefined }, { status: err.status });
  }
  console.error('Unhandled error', err);
  return json({ error: 'Internal server error' }, { status: 500 });
}

const MAX_BODY = 2 * 1024 * 1024; // 2 MB

export async function readBodyText(req: Request, max = MAX_BODY): Promise<string> {
  const len = Number(req.headers.get('Content-Length') || '0');
  if (len > max) throw new HttpError(413, 'Request body too large');
  const text = await req.text();
  if (text.length > max) throw new HttpError(413, 'Request body too large');
  return text;
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  const ct = req.headers.get('Content-Type') || '';
  if (!ct.includes('application/json')) throw new HttpError(415, 'Expected application/json');
  const text = await readBodyText(req);
  try {
    const v = JSON.parse(text);
    if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object');
    return v as T;
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

export function clientIp(req: Request): string {
  return req.headers.get('CF-Connecting-IP') || req.headers.get('X-Forwarded-For')?.split(',')[0].trim() || '0.0.0.0';
}
