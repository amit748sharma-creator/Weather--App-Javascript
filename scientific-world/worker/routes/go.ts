import type { Env } from '../env';
import { checkAffiliateUrl } from '../lib/validate';

const BOT_RE = /bot|crawler|spider|crawling|preview|facebookexternalhit|slurp|headless|lighthouse|curl|wget|python-requests/i;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;

function notFound(): Response {
  return new Response('This product link is not available.', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}

/**
 * GET /go/:slug — server-side affiliate redirect with click tracking.
 * The destination always comes from the database, never from the request, so this
 * cannot be used as an open redirect.
 */
export async function handleGo(req: Request, env: Env, ctx: ExecutionContext, slug: string): Promise<Response> {
  if (!['GET', 'HEAD'].includes(req.method)) return new Response('Method not allowed', { status: 405 });
  if (!SLUG_RE.test(slug)) return notFound();

  const row = await env.DB.prepare(
    `SELECT p.id, p.slug, p.affiliate_url, p.category_id, p.network_id, n.allowed_domains, n.is_enabled
     FROM products p LEFT JOIN affiliate_networks n ON n.id = p.network_id
     WHERE p.slug = ? AND p.status = 'published'`,
  ).bind(slug).first<{ id: number; slug: string; affiliate_url: string; category_id: number | null; network_id: number | null; allowed_domains: string | null; is_enabled: number | null }>();

  if (!row || !row.affiliate_url) return notFound();
  const url = new URL(req.url);
  if (row.network_id && row.is_enabled === 0) {
    // Network disabled by the admin: send the visitor to the product page instead.
    return Response.redirect(`${url.origin}/products/${row.slug}`, 302);
  }
  const problem = checkAffiliateUrl(row.affiliate_url, url.hostname, row.allowed_domains ?? '');
  if (problem) {
    console.warn('Blocked invalid affiliate URL for product', row.id, problem);
    return notFound();
  }

  const ua = req.headers.get('User-Agent') || '';
  if (req.method === 'GET' && !BOT_RE.test(ua)) {
    let referrerPath = '';
    const ref = req.headers.get('Referer');
    if (ref) {
      try {
        const r = new URL(ref);
        if (r.origin === url.origin) referrerPath = r.pathname.slice(0, 200);
      } catch { /* ignore malformed referrer */ }
    }
    ctx.waitUntil(
      env.DB.prepare('INSERT INTO product_clicks (product_id, product_slug, category_id, network_id, referrer_path) VALUES (?, ?, ?, ?, ?)')
        .bind(row.id, row.slug, row.category_id, row.network_id, referrerPath).run()
        .catch((e) => console.error('click insert failed', e)),
    );
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: row.affiliate_url,
      'Cache-Control': 'no-store, private',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  });
}
