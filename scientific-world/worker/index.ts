import type { Env } from './env';
import { HttpError, errorResponse, withSecurityHeaders } from './lib/http';
import { clearSearchCache, handlePublicApi } from './routes/public';
import { handleAdminApi } from './routes/admin';
import { handleGo } from './routes/go';
import { renderPage, robots, sitemap } from './routes/seo';

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    try {
      if (path.startsWith('/api/')) {
        const parts = path.slice(5).split('/').filter(Boolean).map(decodeURIComponent);
        const res = parts[0] === 'admin'
          ? await handleAdminApi(req, env, url, parts.slice(1))
          : await handlePublicApi(req, env, url, parts);
        // Admin changes to products or categories should be searchable straight away.
        if (parts[0] === 'admin' && req.method !== 'GET') clearSearchCache();
        return withSecurityHeaders(res);
      }
      if (path.startsWith('/go/')) return withSecurityHeaders(await handleGo(req, env, ctx, decodeURIComponent(path.slice(4)).replace(/\/$/, '')));
      if (path === '/sitemap.xml') return withSecurityHeaders(await sitemap(req, env));
      if (path === '/robots.txt') return withSecurityHeaders(await robots(req, env));

      // Static files (anything with a file extension) are served straight from assets.
      if (/\.[a-z0-9]{2,5}$/i.test(path)) {
        const asset = await env.ASSETS.fetch(req);
        if (asset.status === 404 || (asset.headers.get('Content-Type') || '').includes('text/html')) {
          return withSecurityHeaders(new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } }));
        }
        return asset;
      }
      if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Method not allowed');
      return await renderPage(req, env);
    } catch (err) {
      return withSecurityHeaders(errorResponse(err));
    }
  },
} satisfies ExportedHandler<Env>;
